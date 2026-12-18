"""
Suratdan so'zlar: menyu yoki yo'l belgisidagi ingliz so'zlarni lokal OCR bilan topish.

Maxfiylik va xavfsizlik:
- Rasm faqat xotirada qayta ishlanadi: diskka yozilmaydi, tashqi AI yoki bulut
  xizmatiga yuborilmaydi. OCR serverdagi `tesseract` binarisi orqali bajariladi.
- Tesseract yo'q bo'lsa xato emas: `ocr_available=False` qaytadi va o'quvchi
  so'zni qo'lda kiritadi (qo'lda kiritish OCR'ni almashtirmaydi).
"""

from __future__ import annotations

import asyncio
import base64
import binascii
import io
import re
import shutil

from PIL import Image

MAX_IMAGE_BYTES = 5 * 1024 * 1024
MAX_IMAGE_SIDE = 2400  # OCR uchun juda katta rasm kerak emas; tezlik uchun kichraytiramiz.
MAX_WORDS = 30
OCR_TIMEOUT = 20.0
ALLOWED_FORMATS = frozenset({"JPEG", "PNG", "WEBP"})

_DATA_URL_PREFIX = re.compile(r"^data:image/[a-z0-9.+-]+;base64,", re.IGNORECASE)
# Harflar, ixtiyoriy apostrof yoki defis bilan (caesar's, self-service).
# Qo'shni harf/raqam bilan yopishgan bo'laklar (café -> caf, 2for) tashlanadi.
_WORD_RE = re.compile(r"(?<!\w)[A-Za-z]+(?:['’-][A-Za-z]+)*(?!\w)")
_VOWEL_RE = re.compile(r"[aeiouy]")

# Juda ko'p uchraydigan funksional so'zlar: ular o'rganish uchun foydali emas.
_STOPWORDS = frozenset({
    "and", "are", "all", "any", "but", "can", "for", "from", "had", "has",
    "have", "her", "his", "its", "not", "our", "out", "per", "the", "their",
    "them", "they", "this", "that", "these", "those", "was", "were", "will",
    "with", "you", "your", "into", "only", "also", "each", "may",
    "tel", "www", "com", "http", "https", "open", "closed",
})


class PhotoWordsError(Exception):
    """Foydalanuvchiga ko'rsatiladigan xato (HTTP status + o'zbekcha xabar)."""

    def __init__(self, status_code: int, message: str) -> None:
        super().__init__(message)
        self.status_code = status_code
        self.message = message


def ocr_available() -> bool:
    """Tesseract binarisi PATH'da bormi."""
    return shutil.which("tesseract") is not None


def clean_candidate_words(text: str, *, limit: int = MAX_WORDS) -> list[str]:
    """OCR matnidan ingliz so'z nomzodlarini ajratadi (sof funksiya, OCR talab qilmaydi).

    Kichik harf, takrorsiz, tartib saqlangan; 3 harfdan qisqa, stopword va unli
    harfsiz (OCR shovqini) so'zlar tashlanadi.
    """
    seen: set[str] = set()
    words: list[str] = []
    for match in _WORD_RE.finditer(text or ""):
        word = match.group(0).replace("’", "'").lower()
        if len(word) < 3 or len(word) > 40:
            continue
        if word in _STOPWORDS or not _VOWEL_RE.search(word):
            continue
        if word in seen:
            continue
        seen.add(word)
        words.append(word)
        if len(words) >= limit:
            break
    return words


def decode_image(image_base64: str) -> bytes:
    """Base64 (ixtiyoriy data: URL prefiksi bilan) ni baytga aylantiradi, hajmini tekshiradi."""
    payload = _DATA_URL_PREFIX.sub("", image_base64.strip(), count=1)
    # base64 hajmi ~4/3 baravar: undan kattasini darhol rad etamiz.
    if len(payload) > (MAX_IMAGE_BYTES * 4) // 3 + 8:
        raise PhotoWordsError(413, "Rasm juda katta. 5 MB dan kichik rasm yuboring.")
    try:
        raw = base64.b64decode(payload, validate=True)
    except (binascii.Error, ValueError):
        raise PhotoWordsError(400, "Rasm ma'lumoti noto'g'ri.") from None
    if not raw:
        raise PhotoWordsError(400, "Rasm ma'lumoti bo'sh.")
    if len(raw) > MAX_IMAGE_BYTES:
        raise PhotoWordsError(413, "Rasm juda katta. 5 MB dan kichik rasm yuboring.")
    return raw


def normalize_image(raw: bytes) -> bytes:
    """Rasmni tekshiradi va OCR uchun kulrang PNG'ga aylantiradi.

    PNG qayta kodlash EXIF/GPS kabi metama'lumotni ham olib tashlaydi.
    """
    not_image = PhotoWordsError(415, "Bu fayl rasm emas. JPG, PNG yoki WEBP yuboring.")
    try:
        with Image.open(io.BytesIO(raw)) as probe:
            probe.verify()  # verify() obyektni yaroqsiz qiladi: qayta ochamiz.
        with Image.open(io.BytesIO(raw)) as img:
            if img.format not in ALLOWED_FORMATS:
                raise not_image
            gray = img.convert("L")
    except PhotoWordsError:
        raise
    except (OSError, SyntaxError, ValueError, Image.DecompressionBombError):
        raise not_image from None

    if max(gray.size) > MAX_IMAGE_SIDE:
        gray.thumbnail((MAX_IMAGE_SIDE, MAX_IMAGE_SIDE))
    out = io.BytesIO()
    gray.save(out, format="PNG")
    return out.getvalue()


async def run_tesseract(png: bytes, binary: str) -> str:
    """Tesseract'ni stdin/stdout orqali ishga tushiradi (diskka fayl yozilmaydi)."""
    try:
        proc = await asyncio.create_subprocess_exec(
            binary, "stdin", "stdout", "-l", "eng", "--psm", "11",
            stdin=asyncio.subprocess.PIPE,
            stdout=asyncio.subprocess.PIPE,
            stderr=asyncio.subprocess.DEVNULL,
        )
    except OSError:
        raise PhotoWordsError(503, _OCR_FAILED) from None
    try:
        out, _ = await asyncio.wait_for(proc.communicate(png), OCR_TIMEOUT)
    except asyncio.TimeoutError:
        proc.kill()
        await proc.wait()
        raise PhotoWordsError(503, _OCR_FAILED) from None
    if proc.returncode != 0:
        raise PhotoWordsError(503, _OCR_FAILED)
    return out.decode("utf-8", errors="replace")


_OCR_FAILED = "Rasmni o'qishda xatolik bo'ldi. So'zni qo'lda kiriting."


async def read_words(image_base64: str, mime: str | None = None) -> tuple[bool, list[str]]:
    """Rasmdan so'zlarni o'qiydi.

    Returns:
        (ocr_available, words). OCR yo'q bo'lsa (False, []).
    Raises:
        PhotoWordsError: rasm noto'g'ri, juda katta yoki OCR ishlamadi.
    """
    if mime is not None and not mime.lower().startswith("image/"):
        raise PhotoWordsError(415, "Bu fayl rasm emas. JPG, PNG yoki WEBP yuboring.")
    raw = decode_image(image_base64)
    png = normalize_image(raw)
    binary = shutil.which("tesseract")
    if binary is None:
        return False, []
    text = await run_tesseract(png, binary)
    return True, clean_candidate_words(text)
