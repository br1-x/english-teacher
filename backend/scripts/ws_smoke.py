"""
/ws/voice kanalini tekshirish (Phase 1 — smoke test).

Nega alohida skript? `pytest` faqat SOF mantiqni qamraydi
(`speech_text.py`). WebSocket kanalining o'zi — bootstrap, model oqimi,
gap-gap TTS — hech qachon sinalmagan edi. Bu skript uni HAQIQIY
serverga ulanib tekshiradi.

Nima qamraladi:
    ready -> matn yuborish -> model oqimi -> gaplarga bo'lish -> TTS

Nima QAMRALMAYDI: STT (audio yuborish alohida audio fayl talab qiladi).

Ishlatilishi (konteyner ichida):
    docker compose exec backend python scripts/ws_smoke.py

Chiqish kodi: 0 — muvaffaqiyat, 1 — xato.
"""

from __future__ import annotations

import asyncio
import json
import sys

import websockets

URL = "ws://localhost:8000/ws/voice?mode=speaking"
PROMPT = "Present Perfect nima? Juda qisqa tushuntir."
HELLO_TIMEOUT = 30.0
REPLY_TIMEOUT = 300.0  # 7B model CPU'da sekin; TTS ham bulutga boradi


async def main() -> int:
    text_parts: list[str] = []
    sentences: list[str] = []
    audio_bytes = 0
    audio_chunks = 0
    has_test = False
    errors: list[str] = []

    try:
        async with websockets.connect(URL, max_size=None) as ws:
            # --- 1) Bootstrap ---
            raw = await asyncio.wait_for(ws.recv(), timeout=HELLO_TIMEOUT)
            if isinstance(raw, (bytes, bytearray)):
                print(f"XATO: 'ready' o'rniga ikkilik kadr keldi ({len(raw)} bayt)")
                return 1
            hello = json.loads(raw)
            if hello.get("type") != "ready":
                print(f"XATO: 'ready' kutilgan edi, keldi: {hello.get('type')!r}")
                print(json.dumps(hello, ensure_ascii=False, indent=2))
                return 1
            print(
                f"✓ ready — conversation_id={hello.get('conversation_id')}, "
                f"model={hello.get('model')}, barge_in={hello.get('barge_in')}"
            )

            # --- 2) Matn yuboramiz (STT'ni chetlab o'tamiz) ---
            await ws.send(json.dumps({"type": "text", "text": PROMPT}))
            print(f"→ yuborildi: {PROMPT!r}\n")

            # --- 3) Hodisalarni yig'amiz ---
            while True:
                raw = await asyncio.wait_for(ws.recv(), timeout=REPLY_TIMEOUT)

                if isinstance(raw, (bytes, bytearray)):
                    audio_bytes += len(raw)
                    audio_chunks += 1
                    continue

                event = json.loads(raw)
                kind = event.get("type")

                if kind == "text":
                    delta = event.get("delta", "")
                    text_parts.append(delta)
                    print(delta, end="", flush=True)
                elif kind == "audio_start":
                    sentences.append(event.get("text", ""))
                elif kind == "test":
                    has_test = True
                elif kind == "error":
                    errors.append(str(event.get("detail")))
                elif kind == "done":
                    break

    except asyncio.TimeoutError:
        print(f"\n\nXATO: javob kutish vaqti tugadi ({REPLY_TIMEOUT}s).")
        return 1
    except OSError as exc:
        print(f"XATO: ulanib bo'lmadi ({URL}): {exc}")
        print("Server ishlayaptimi? `docker compose ps` bilan tekshiring.")
        return 1

    # --- 4) Hisobot ---
    full = "".join(text_parts).strip()
    print("\n")
    print("=" * 60)
    print(f"  Matn uzunligi   : {len(full)} belgi")
    print(f"  Gaplar (TTS)    : {len(sentences)}")
    print(f"  Audio           : {audio_chunks} bo'lak, {audio_bytes} bayt")
    test_label = "bor" if has_test else "yo'q"
    print(f"  Test yuklamasi  : {test_label}")
    print("=" * 60)

    ok = True

    if not full:
        print("✗ Matn bo'sh — model javob bermadi.")
        ok = False
    else:
        print("✓ Model matni keldi.")

    if not sentences:
        print("✗ Hech qanday gap sintez qilinmadi — bo'linish ishlamadi.")
        ok = False
    else:
        print("✓ Gaplarga bo'lindi.")
        for i, s in enumerate(sentences[:3], 1):
            print(f"    {i}. {s[:70]}{'...' if len(s) > 70 else ''}")

    if audio_bytes == 0:
        # Bu halokatli emas: TTS bulutga boradi va internetsiz ishlamaydi.
        print("⚠ Audio kelmadi — edge-tts internetni talab qiladi.")
        print("  Matn yetib kelgan bo'lsa, kanalning o'zi ishlayapti.")
    else:
        print("✓ Audio (MP3) keldi.")

    if errors:
        print(f"✗ Xato hodisalari: {errors}")
        ok = False

    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
