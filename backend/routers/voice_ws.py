"""
/ws/voice — uzluksiz ovozli suhbat (Phase 1).

Nega WebSocket, nega REST emas?
    REST variantida har bir almashinuv uchta alohida so'rov: yuklash (STT),
    so'rash (LLM), yuklab olish (TTS). Har biri o'z TLS/HTTP sarlavhalari
    bilan keladi va foydalanuvchi tugma bosishga majbur. Bu yerda bitta
    ochiq kanal bor: audio bo'laklari, model javobi va sintez qilingan
    ovoz hammasi shu kanaldan oqadi.

Nega gaplab yuboriladi?
    Butun javobni kutish 7B modelda bir necha soniya. Shuning uchun matn
    oqimi gaplarga bo'linadi va HAR BIR GAP tayyor bo'lishi bilan
    sintez qilinib yuboriladi — foydalanuvchi birinchi gapni ikkinchisi
    hali yozilayotganda eshitadi. Kechikish sezilarli kamayadi.

Protokol (JSON matn kadrlari + ikkilik audio kadrlar)::

    mijoz -> {"type": "audio_start", "mime": "audio/webm;codecs=opus"}
    mijoz -> <ikkilik audio bo'laklari>
    mijoz -> {"type": "audio_end"}          # gap tugadi
    mijoz -> {"type": "text", "text": "..."}  # yozilgan xabar (ixtiyoriy)
    mijoz -> {"type": "interrupt"}          # barge-in
    mijoz -> {"type": "ping"}

    server -> {"type": "ready", "conversation_id": 12, ...}
    server -> {"type": "final", "text": "...", "language": "en"}
    server -> {"type": "text", "delta": "..."}          # model matni
    server -> {"type": "test", "payload": {...}}        # [[TEST]] kontrakti
    server -> {"type": "audio_start", "text": "..."}
    server -> <ikkilik MP3 bo'laklari>
    server -> {"type": "audio_end"}
    server -> {"type": "done", "text": "...", "interrupted": false}
    server -> {"type": "error", "detail": "..."}

=== SESSIYA BOSHQARUVI (muhim) ===
`Depends(get_session)` bilan kelgan sessiya bu yerda umuman yo'q —
WebSocket uzoq yashaydi, so'rov sessiyasi esa yo'q. Shuning uchun har
bir amal uchun `SessionLocal()` dan yangi sessiya ochamiz. Bu — ai.py
dagi oqimli endpoint bilan bir xil qoida.
"""

from __future__ import annotations

import asyncio
import json
import logging
import tempfile
from pathlib import Path
from typing import Any

from fastapi import APIRouter, WebSocket, WebSocketDisconnect

from config import settings
from crud import (
    add_message,
    build_learning_context,
    get_history,
    get_or_create_conversation,
    get_or_create_user,
    touch_activity,
)
from database import SessionLocal
from models import Conversation, User
from prompts import TestStreamParser, build_system_prompt, parse_test_json
from services import stt, tts
from services.ollama_client import OllamaError, ollama
from services.speech_text import SentenceBuffer, guess_language

logger = logging.getLogger(__name__)
router = APIRouter(tags=["voice"])

# `ChatRequest.mode` bilan bir xil bo'lishi shart (schemas.py).
VALID_MODES = frozenset(
    {"chat", "reading", "listening", "speaking", "vocabulary", "test"}
)

# Brauzer `MediaRecorder` odatda webm/opus beradi. Bu jadval mime turini
# vaqtinchalik fayl kengaytmasiga o'giradi — Whisper (PyAV) kontentni
# o'zi aniqlaydi, kengaytma faqat fayl nomi uchun.
# Eslatma: `routers/voice.py` dagi yuklash yo'lida ham xuddi shunday
# jadval bor; ikkalasi bir xil to'plamni qamraydi.
_SUFFIX_BY_MIME: dict[str, str] = {
    "audio/webm": ".webm",
    "video/webm": ".webm",
    "audio/ogg": ".ogg",
    "audio/wav": ".wav",
    "audio/x-wav": ".wav",
    "audio/mpeg": ".mp3",
    "audio/mp4": ".m4a",
    "audio/opus": ".opus",
    "audio/flac": ".flac",
}


def _avg_confidence(segments: list[dict[str, Any]]) -> float | None:
    """Segmentlardagi ishonch darajalarining o'rtachasi (bo'lmasa None)."""
    values = [s["confidence"] for s in segments if isinstance(s.get("confidence"), (int, float))]
    if not values:
        return None
    return round(sum(values) / len(values), 3)


class VoiceSession:
    """
    Bitta WebSocket ulanishining holati.

    Bir vaqtda faqat BITTA tur (turn) ishlaydi. Foydalanuvchi AI
    gapirib turganda gapira boshlasa yoki `interrupt` yuborsa, joriy
    tur bekor qilinadi — bu "barge-in" deb ataladi.
    """

    def __init__(
        self,
        websocket: WebSocket,
        *,
        conversation_id: int | None = None,
        mode: str = "speaking",
    ) -> None:
        self._ws = websocket
        self._conversation_id = conversation_id
        self._mode = mode if mode in VALID_MODES else "speaking"

        # Joriy gap uchun audio bo'laklari.
        self._audio = bytearray()
        self._suffix = ".webm"

        self._turn: asyncio.Task[None] | None = None
        self._user_id: int | None = None

        # Starlette WebSocket'ga bir vaqtda bir nechta vazifadan yozib
        # bo'lmaydi. Ovoz bo'laklari va JSON hodisalari aralashib
        # ketmasligi uchun barcha yozishlar shu qulf ostida.
        self._send_lock = asyncio.Lock()

    # ===================================================================
    #  Asosiy tsikl
    # ===================================================================

    async def run(self) -> None:
        """Ulanishni qabul qiladi va buyruqlar tsiklini yuritadi."""
        await self._ws.accept()
        try:
            await self._bootstrap()

            while True:
                message = await self._ws.receive()
                if message["type"] == "websocket.disconnect":
                    break

                if (data := message.get("bytes")) is not None:
                    await self._on_audio(data)
                    continue

                if (text := message.get("text")) is not None:
                    await self._on_command(text)

        except WebSocketDisconnect:
            logger.debug("Ovozli ulanish uzildi (conversation_id=%s)", self._conversation_id)
        except Exception:  # noqa: BLE001
            logger.exception("Ovozli ulanishda kutilmagan xato")
        finally:
            await self._cancel_turn()

    async def _bootstrap(self) -> None:
        """O'quvchi va suhbatni tayyorlaydi, `ready` hodisasini yuboradi."""
        async with SessionLocal() as session:
            # Eslatma: hozircha BITTA o'quvchi (settings.student_name) —
            # `deps.get_current_user` bilan bir xil mantiq. Birinchi
            # ishga tushirishdagi onboarding (Phase 3) qo'shilganda shu
            # joy `get_single_user` ga o'tadi, boshqa hech narsa
            # o'zgarmaydi.
            user = await get_or_create_user(session, settings.student_name)
            self._user_id = user.id
            conversation = await get_or_create_conversation(
                session,
                user,
                conversation_id=self._conversation_id,
                mode=self._mode,
            )
            self._conversation_id = conversation.id

        await self._send_json(
            {
                "type": "ready",
                "conversation_id": self._conversation_id,
                "model": settings.active_model,
                "mode": self._mode,
                "barge_in": settings.voice_barge_in_enabled,
            }
        )

    # ===================================================================
    #  Kiruvchi hodisalar
    # ===================================================================

    async def _on_audio(self, data: bytes) -> None:
        """Ikkilik audio bo'lagini buferga qo'shadi."""
        # Barge-in: foydalanuvchi AI gapirib turganda gapira boshladi.
        if settings.voice_barge_in_enabled:
            await self._cancel_turn(reason="user_spoke")

        self._audio.extend(data)

        if len(self._audio) > settings.voice_ws_max_audio_bytes:
            # REST yo'lida bu 413 bo'lardi. Oqimda kod qaytarib
            # bo'lmaydi, shuning uchun buferni tozalab, xato yuboramiz —
            # keyingi gap toza boshlanadi.
            self._audio.clear()
            await self._send_json(
                {
                    "type": "error",
                    "detail": (
                        "Audio juda katta "
                        f"(>{settings.voice_ws_max_audio_bytes // 1024 // 1024} MB) — "
                        "bu gap tashlab yuborildi."
                    ),
                }
            )

    async def _on_command(self, raw: str) -> None:
        """Matn kadrini (JSON buyruq) bajaradi."""
        try:
            payload = json.loads(raw)
        except json.JSONDecodeError:
            await self._send_json({"type": "error", "detail": "JSON o'qilmadi."})
            return

        if not isinstance(payload, dict):
            await self._send_json({"type": "error", "detail": "Buyruq obyekt bo'lishi kerak."})
            return

        kind = payload.get("type")

        if kind == "audio_start":
            if settings.voice_barge_in_enabled:
                await self._cancel_turn(reason="user_spoke")
            self._audio.clear()
            mime = str(payload.get("mime", "")).split(";")[0].strip().lower()
            self._suffix = _SUFFIX_BY_MIME.get(mime, ".webm")

        elif kind == "audio_end":
            audio = bytes(self._audio)
            self._audio.clear()
            if not audio:
                await self._send_json({"type": "done", "reason": "empty_audio"})
                return
            await self._start_turn(self._run_audio_turn(audio))

        elif kind == "text":
            text = str(payload.get("text", "")).strip()
            if text:
                await self._start_turn(self._run_text_turn(text))

        elif kind == "interrupt":
            await self._cancel_turn(reason="interrupt")

        elif kind == "ping":
            await self._send_json({"type": "pong"})

        else:
            await self._send_json(
                {"type": "error", "detail": f"Noma'lum buyruq: {kind!r}"}
            )

    # ===================================================================
    #  Turlar (turn) boshqaruvi
    # ===================================================================

    async def _start_turn(self, coro: Any) -> None:
        """
        Yangi turnni fonda boshlaydi.

        Avvalgi turn hali ishlab turgan bo'lsa — AVVAL bekor qilinadi.
        Bu shart: ikkita oqim bir vaqtda bitta soketga yozsa, audio
        bo'laklari (audio_start / MP3 / audio_end) aralashib ketadi va
        mijozda ikkita javob ustma-ust o'qiladi. `audio_start` odatda
        o'zi bekor qiladi, lekin `text` yoki `audio_end` to'g'ridan-to'g'ri
        kelishi mumkin.
        """
        await self._cancel_turn(reason="superseded")
        self._turn = asyncio.create_task(self._guard_turn(coro))

    async def _guard_turn(self, coro: Any) -> None:
        """
        Turn ichidagi kutilmagan xatolarni ushlaydi.

        Bu o'ram bo'lmasa, turn ichida ko'tarilgan xato hech qachon
        `await` qilinmagan vazifa ichida qolib ketardi ("Task exception
        was never retrieved") — foydalanuvchi esa jimgina javob kutib
        o'tirardi. Xatoni mijozga aniq yetkazamiz.
        """
        try:
            await coro
        except asyncio.CancelledError:
            raise
        except Exception as exc:  # noqa: BLE001
            logger.exception("Ovozli turda kutilmagan xato")
            try:
                await self._send_json(
                    {"type": "error", "detail": f"Kutilmagan xato: {exc}"}
                )
            except Exception:  # noqa: BLE001 — ulanish allaqachon yopilgan
                pass

    async def _cancel_turn(self, *, reason: str | None = None) -> None:
        """
        Joriy turnni bekor qiladi va tugashini kutadi.

        `reason` berilgan bo'lsa, mijozga `done` hodisasi yuboriladi —
        aks holda interfeys "AI hali ham gapiryapti" holatida qolib
        ketardi.
        """
        task = self._turn
        if task is None or task.done():
            self._turn = None
            return

        task.cancel()
        try:
            await task
        except asyncio.CancelledError:
            pass
        except Exception as exc:  # noqa: BLE001
            logger.warning("Turnni bekor qilishda xato: %s", exc)
        self._turn = None

        if reason:
            await self._send_json({"type": "done", "reason": reason, "interrupted": True})

    # ===================================================================
    #  Turnlar
    # ===================================================================

    async def _run_audio_turn(self, audio: bytes) -> None:
        """Ovozni matnga aylantiradi va javob oqimini boshlaydi."""
        path = await asyncio.to_thread(self._spill_audio, audio)
        try:
            result = await stt.transcribe(path)
        except stt.STTError as exc:
            await self._send_json({"type": "error", "detail": str(exc)})
            return
        finally:
            Path(path).unlink(missing_ok=True)

        segments = result.get("segments") or []
        confidence = _avg_confidence(segments)
        text = (result.get("text") or "").strip()

        await self._send_json(
            {
                "type": "final",
                "text": text,
                "language": result.get("language"),
                "duration": result.get("duration"),
                "confidence": confidence,
            }
        )

        if not text:
            # Xato emas — jimjitlik yoki tushunarsiz ovoz.
            await self._send_json({"type": "done", "reason": "empty_transcript"})
            return

        await self._stream_reply(text, is_voice=True, confidence=confidence)

    async def _run_text_turn(self, text: str) -> None:
        """Yozilgan matnni ovozli kanal orqali yuboradi (interfeys uchun)."""
        await self._stream_reply(text, is_voice=False, confidence=None)

    def _spill_audio(self, audio: bytes) -> Path:
        """Audio bo'laklarini vaqtinchalik faylga yozadi (Whisper yo'l kutadi)."""
        with tempfile.NamedTemporaryFile(
            dir=settings.media_dir, suffix=self._suffix, delete=False
        ) as tmp:
            tmp.write(audio)
            return Path(tmp.name)

    # ===================================================================
    #  Javob oqimi
    # ===================================================================

    async def _stream_reply(
        self, user_text: str, *, is_voice: bool, confidence: float | None
    ) -> None:
        """
        Xabarni saqlaydi, kontekstni yig'adi va javobni oqim sifatida
        yuboradi. Har bir tayyor gap darhol ovozga aylantiriladi.
        """
        if self._user_id is None:
            await self._send_json({"type": "error", "detail": "O'quvchi topilmadi."})
            return

        # --- 1) Saqlash va kontekst (yangi sessiya) ---
        try:
            async with SessionLocal() as session:
                user = await session.get(User, self._user_id)
                if user is None:
                    await self._send_json({"type": "error", "detail": "O'quvchi topilmadi."})
                    return

                await touch_activity(session, user)
                conversation = await get_or_create_conversation(
                    session,
                    user,
                    conversation_id=self._conversation_id,
                    mode=self._mode,
                )
                self._conversation_id = conversation.id

                await add_message(
                    session,
                    conversation,
                    role="user",
                    content=user_text,
                    is_voice=is_voice,
                    transcript_confidence=confidence,
                )

                history = await get_history(
                    session, conversation.id, limit=settings.history_limit
                )
                context = await build_learning_context(session, user)
                system_prompt = build_system_prompt(
                    student_name=user.name,
                    weak_areas=context.get("weak_areas"),
                    level=context.get("level") or user.level,
                    context=context,
                )
        except Exception as exc:  # noqa: BLE001
            logger.exception("Kontekstni yig'ishda xato")
            await self._send_json({"type": "error", "detail": f"Kontekst xatosi: {exc}"})
            return

        messages: list[dict[str, str]] = [
            {"role": "system", "content": system_prompt},
            *history,
        ]

        # --- 2) Oqim ---
        parser = TestStreamParser()
        sentences = SentenceBuffer(
            min_chars=settings.tts_sentence_min_chars,
            max_chars=settings.tts_sentence_max_chars,
        )
        prose: list[str] = []
        test_payload: dict[str, Any] | None = None

        try:
            async for delta in ollama.chat_stream(messages):
                for kind, value in parser.feed(delta):
                    if kind == "text":
                        prose.append(value)
                        await self._send_json({"type": "text", "delta": value})
                        for sentence in sentences.feed(value):
                            await self._speak(sentence)
                    else:
                        payload = parse_test_json(value)
                        if payload:
                            test_payload = payload
                            await self._send_json({"type": "test", "payload": payload})
                        else:
                            # JSON buzuq — hech narsa yo'qolmasin (kontrakt).
                            logger.warning("Test JSON buzuq, matn sifatida yuborilmoqda.")
                            prose.append(value)
                            await self._send_json({"type": "text", "delta": value})
                            for sentence in sentences.feed(value):
                                await self._speak(sentence)

            # Buferda qolgan narsalar + oxirgi chala gap.
            for kind, value in parser.flush():
                if kind == "text":
                    prose.append(value)
                    await self._send_json({"type": "text", "delta": value})
                    for sentence in sentences.feed(value):
                        await self._speak(sentence)
                else:
                    payload = parse_test_json(value)
                    if payload:
                        test_payload = payload
                        await self._send_json({"type": "test", "payload": payload})

            for sentence in sentences.flush():
                await self._speak(sentence)

        except OllamaError as exc:
            logger.error("Ovozli suhbatda Ollama xatosi: %s", exc)
            await self._send_json({"type": "error", "detail": str(exc)})
            return
        except asyncio.CancelledError:
            # Barge-in. Foydalanuvchi eshitgan qismini saqlab qo'yamiz —
            # tarixda "javobsiz user xabari" qolib ketmasligi uchun.
            # (To'liq bo'lmagan javobni belgilash uchun alohida ustun
            # kerak edi — bu migratsiya talab qiladi, hozircha yo'q.)
            await self._persist_assistant("".join(prose).strip(), test_payload)
            raise
        except Exception as exc:  # noqa: BLE001
            logger.exception("Ovozli javob oqimida kutilmagan xato")
            await self._send_json({"type": "error", "detail": f"Kutilmagan xato: {exc}"})
            return

        # --- 3) Saqlash va yakun ---
        full_text = "".join(prose).strip()
        message_id = await self._persist_assistant(full_text, test_payload)

        await self._send_json(
            {
                "type": "done",
                "text": full_text,
                "message_id": message_id,
                "has_test": test_payload is not None,
                "interrupted": False,
            }
        )

    async def _persist_assistant(
        self, text: str, test_payload: dict[str, Any] | None
    ) -> int | None:
        """Assistant javobini bazaga yozadi. Xato bo'lsa — None."""
        if not text and test_payload is None:
            return None
        try:
            async with SessionLocal() as session:
                conversation = await session.get(Conversation, self._conversation_id)
                if conversation is None:
                    return None
                saved = await add_message(
                    session,
                    conversation,
                    role="assistant",
                    content=text,
                    has_test=test_payload is not None,
                    test_payload=test_payload,
                )
                return saved.id
        except Exception as exc:  # noqa: BLE001
            # Saqlash xatosi oqimni buzmaydi — o'quvchi javobni eshitdi.
            logger.error("Assistant xabarini saqlab bo'lmadi: %s", exc)
            return None

    # ===================================================================
    #  Ovoz sintezi
    # ===================================================================

    async def _speak(self, sentence: str) -> None:
        """
        Bitta gapni sintez qilib, mijozga yuboradi.

        Gap-darajasida ishlashning ikki foydasi bor:
          1. Kechikish — birinchi gap keyingilarini kutmaydi
          2. Kesh — `tts.synthesize` matn bo'yicha keshlaydi, takroriy
             gaplar (masalan "Yaxshi.") bulutga qayta murojaat qilmaydi
        """
        try:
            audio, _media_type, _from_cache = await tts.synthesize(
                sentence, lang=guess_language(sentence)
            )
        except tts.TTSError as exc:
            # Ovoz chiqmasa ham matn yetib boradi — bu halokatli emas.
            logger.warning("TTS xatosi (gap o'qilmaydi): %s", exc)
            return

        await self._send_json({"type": "audio_start", "text": sentence, "format": "mp3"})
        await self._send_bytes(audio)
        await self._send_json({"type": "audio_end"})

    # ===================================================================
    #  Yuborish
    # ===================================================================

    async def _send_json(self, payload: dict[str, Any]) -> None:
        """JSON hodisasini yuboradi (qulf ostida)."""
        async with self._send_lock:
            await self._ws.send_text(json.dumps(payload, ensure_ascii=False))

    async def _send_bytes(self, data: bytes) -> None:
        """Ikkilik (MP3) bo'lakni yuboradi (qulf ostida)."""
        async with self._send_lock:
            await self._ws.send_bytes(data)


# =============================================================================
#  Endpoint
# =============================================================================


@router.websocket("/ws/voice")
async def voice_socket(
    websocket: WebSocket,
    conversation_id: int | None = None,
    mode: str = "speaking",
) -> None:
    """
    Uzluksiz ovozli suhbat kanali.

    Query parametrlari:
        conversation_id — mavjud suhbatni davom ettirish (ixtiyoriy)
        mode            — chat | reading | listening | speaking | ...
    """
    session = VoiceSession(websocket, conversation_id=conversation_id, mode=mode)
    await session.run()
