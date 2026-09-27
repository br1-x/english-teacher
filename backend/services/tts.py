"""
TTS (Text-to-Speech) — matnni ovozga aylantirish.

`edge-tts` ishlatiladi: Microsoft Edge'ning neural ovoz texnologiyasi.
  + O'zbek ovozi bor (uz-UZ-SardorNeural / uz-UZ-MadinaNeural)
  + Bepul, API kalit kerak emas
  + Ovoz tabiiy, IELTS tinglash mashqlari uchun mos
  - TO'LIQ OFFLINE EMAS: Microsoft bulut endpoint'iga murojaat qiladi,
    shuning uchun internet kerak.

  >> 100% offline kerak bo'lsa: `piper-tts` ga almashtiring.
     Bu holda `synthesize()` funksiyasi o'zgartiriladi, qolgan kod tegmaydi.

Natijalar diskda keshlanadi — bir xil matn qayta so'ralsa, bulutga
murojaat qilinmaydi (tez va internetsiz ham ishlaydi).
"""

from __future__ import annotations

import hashlib
import logging
from pathlib import Path

import edge_tts

from config import settings

logger = logging.getLogger(__name__)


class TTSError(RuntimeError):
    """Ovoz sintezidagi xatolik."""


# -----------------------------------------------------------------------------
#  Tanlangan ovozlar (IELTS uchun foydali)
# -----------------------------------------------------------------------------
AVAILABLE_VOICES: list[dict[str, str]] = [
    # --- O'zbekcha: tushuntirishlar uchun ---
    {"id": "uz-UZ-SardorNeural", "label": "Sardor (o'zbek, erkak)", "lang": "uz"},
    {"id": "uz-UZ-MadinaNeural", "label": "Madina (o'zbek, ayol)", "lang": "uz"},
    # --- Inglizcha: IELTS Listening uchun turli aksentlar ---
    {"id": "en-GB-SoniaNeural", "label": "Sonia (British, ayol)", "lang": "en"},
    {"id": "en-GB-RyanNeural", "label": "Ryan (British, erkak)", "lang": "en"},
    {"id": "en-US-AriaNeural", "label": "Aria (American, ayol)", "lang": "en"},
    {"id": "en-US-GuyNeural", "label": "Guy (American, erkak)", "lang": "en"},
    {"id": "en-AU-NatashaNeural", "label": "Natasha (Australian, ayol)", "lang": "en"},
    {"id": "en-IN-NeerjaNeural", "label": "Neerja (Indian, ayol)", "lang": "en"},
]

# Til kodi -> standart ovoz
_DEFAULT_BY_LANG: dict[str, str] = {
    "uz": settings.tts_voice_uz,
    "en": settings.tts_voice_en,
}


def resolve_voice(voice: str | None, lang: str | None) -> str:
    """
    Ovozni aniqlaydi. Ustuvorlik:
      1. Foydalanuvchi aniq ko'rsatgan ovoz
      2. Tilga mos standart ovoz (uz -> Sardor, en -> Sonia)
      3. Inglizcha standart
    """
    if voice and voice.strip():
        return voice.strip()
    if lang and lang.strip():
        # "en-US" -> "en"
        base = lang.strip().lower().split("-")[0]
        if base in _DEFAULT_BY_LANG:
            return _DEFAULT_BY_LANG[base]
    return settings.tts_voice_en


def _cache_path(text: str, voice: str, rate: str, volume: str, pitch: str) -> Path:
    """Kesh fayli yo'li — barcha parametrlar hash'ga kiradi."""
    key = f"{text}|{voice}|{rate}|{volume}|{pitch}".encode("utf-8")
    digest = hashlib.sha256(key).hexdigest()[:32]
    return settings.tts_cache_dir / f"{digest}.mp3"


async def synthesize(
    text: str,
    *,
    voice: str | None = None,
    lang: str | None = None,
    rate: str = "+0%",
    volume: str = "+0%",
    pitch: str = "+0Hz",
) -> tuple[bytes, str, bool]:
    """
    Matnni MP3 ovozga aylantiradi.

    Args:
        text:   O'qiladigan matn.
        voice:  Ovoz ID (masalan "en-GB-SoniaNeural"). None -> tilga qarab.
        lang:   "en" / "uz" — standart ovozni tanlash uchun.
        rate:   Tezlik, masalan "+0%", "-20%" (sekin = tinglashga oson).
        volume: Balandlik, masalan "+0%".
        pitch:  Ohang, masalan "+0Hz".

    Returns:
        (audio_bytes, content_type, from_cache)
    """
    clean = (text or "").strip()
    if not clean:
        raise TTSError("Bo'sh matnni ovozga aylantirib bo'lmaydi.")

    # edge-tts juda uzun matnni bitta so'rovda yaxshi ko'tarmaydi.
    # Repetitor javoblari odatda qisqa, lekin himoya sifatida cheklaymiz.
    if len(clean) > 5000:
        clean = clean[:5000] + "..."

    chosen_voice = resolve_voice(voice, lang)
    cache_file = _cache_path(clean, chosen_voice, rate, volume, pitch)

    # --- 1) Keshdan ---
    if cache_file.exists() and cache_file.stat().st_size > 0:
        logger.debug("TTS keshdan olindi: %s", cache_file.name)
        return cache_file.read_bytes(), "audio/mpeg", True

    # --- 2) Bulutdan sintez ---
    try:
        communicate = edge_tts.Communicate(
            clean, chosen_voice, rate=rate, volume=volume, pitch=pitch
        )
        buffer = bytearray()
        async for chunk in communicate.stream():
            if chunk.get("type") == "audio" and chunk.get("data"):
                buffer.extend(chunk["data"])
    except Exception as exc:  # noqa: BLE001 — tarmoq xatolari har xil bo'ladi
        logger.error("edge-tts xatosi (ovoz=%s): %s", chosen_voice, exc)
        raise TTSError(
            "Ovoz yaratilmadi. edge-tts internet talab qiladi — "
            f"ulanishni tekshiring. Xato: {type(exc).__name__}: {exc}"
        ) from exc

    if not buffer:
        raise TTSError("edge-tts bo'sh audio qaytardi.")

    audio = bytes(buffer)

    # --- 3) Keshga yozamiz (atomar: avval .tmp, keyin rename) ---
    try:
        settings.tts_cache_dir.mkdir(parents=True, exist_ok=True)
        tmp_file = cache_file.with_suffix(".mp3.tmp")
        tmp_file.write_bytes(audio)
        tmp_file.replace(cache_file)
    except OSError as exc:
        # Kesh yozilmasa ham davom etamiz — bu funksionallikni buzmaydi.
        logger.warning("TTS keshini yozib bo'lmadi: %s", exc)

    return audio, "audio/mpeg", False


def clear_cache() -> int:
    """TTS keshini tozalaydi. O'chirilgan fayllar sonini qaytaradi."""
    count = 0
    if settings.tts_cache_dir.exists():
        for f in settings.tts_cache_dir.glob("*.mp3*"):
            try:
                f.unlink()
                count += 1
            except OSError:
                pass
    return count
