"""
Ovozli suhbat uchun matnni tayyorlash (Phase 1).

Ikki vazifa:

  1. `strip_for_speech(text)` — Markdown belgilarini olib tashlaydi.
     Model javobida **qalin**, `kod`, [havola](url) bo'ladi. TTS ularni
     o'qib yuborsa, eshitilgan matn xunuk bo'ladi ("yulduzcha yulduzcha").

  2. `SentenceBuffer` — OQIM kelayotgan matnni gaplarga bo'ladi.
     Butun javobni kutmasdan, birinchi gap tayyor bo'lishi bilan uni
     sintez qilib o'ynatish uchun kerak. 7B model butun javobni yozib
     bo'lishini kutish bir necha soniya — bu esa ovozli suhbatdagi eng
     katta kechikish manbai.

  3. `guess_language(text)` — TTS uchun ovoz tanlash. Repetitor
     o'zbekcha tushuntiradi, lekin misol gaplar inglizcha bo'ladi,
     shuning uchun HAR BIR gap uchun tilni alohida aniqlash kerak.
"""

from __future__ import annotations

import re

# =============================================================================
#  Markdown tozalash
# =============================================================================

# [[TEST]] bloklari — `TestStreamParser` ularni ajratib oladi, LEKIN JSON
# buzuq bo'lsa xom matn PROSE sifatida yuboriladi (kontrakt shunday:
# "content must never silently disappear"). Ovozda JSON o'qib
# berilmasligi uchun himoya sifatida bu yerda ham olib tashlaymiz.
_TEST_BLOCK_RE = re.compile(r"\[\[TEST\]\].*?(?:\[\[/TEST\]\]|$)", re.DOTALL)
# Kod bloklari — ovozda umuman o'qilmaydi (ingliz tili repetitori uchun
# kod deyarli uchramaydi, lekin model ba'zan misol sifatida yozadi).
_FENCE_RE = re.compile(r"```.*?```", re.DOTALL)
_LINK_RE = re.compile(r"\[([^\]]*)\]\([^)]*\)")
_INLINE_CODE_RE = re.compile(r"`([^`]*)`")
_HEADING_RE = re.compile(r"^\s{0,3}#{1,6}\s*", re.MULTILINE)
_QUOTE_RE = re.compile(r"^\s{0,3}>\s?", re.MULTILINE)
_BULLET_RE = re.compile(r"^\s{0,3}[-*+]\s+", re.MULTILINE)
_EMPHASIS_RE = re.compile(r"(\*{1,3}|_{1,3}|~~)")
_SPACES_RE = re.compile(r"[ \t]+")


def strip_for_speech(text: str) -> str:
    """
    Matnni ovozga tayyorlaydi: Markdown va [[TEST]] bloklarini olib tashlaydi.

    Diqqat: bu funksiya BAZA uchun emas — bazaga xom matn yoziladi.
    Faqat TTS'ga yuboriladigan nusxa tozalanadi.
    """
    if not text:
        return ""

    out = _TEST_BLOCK_RE.sub(" ", text)
    out = _FENCE_RE.sub(" ", out)
    # [matn](havola) -> matn (havola manzilini o'qishning ma'nosi yo'q).
    out = _LINK_RE.sub(r"\1", out)
    out = _INLINE_CODE_RE.sub(r"\1", out)
    out = _HEADING_RE.sub("", out)
    out = _QUOTE_RE.sub("", out)
    out = _BULLET_RE.sub("", out)
    out = _EMPHASIS_RE.sub("", out)
    out = _SPACES_RE.sub(" ", out)

    # Qator uzilishini SAQLAYMIZ — TTS uchun bu tabiiy pauza, va
    # `SentenceBuffer` uchun gap chegarasi bo'lib xizmat qiladi.
    lines = [line.strip() for line in out.splitlines()]
    return "\n".join(line for line in lines if line).strip()


# =============================================================================
#  Oqimni gaplarga bo'lish
# =============================================================================

# Gap oxiri belgilari. Ingliz va o'zbek matnida uchraydiganlari.
_SENTENCE_END = ".!?…"
# Yangi gap shu belgilar bilan boshlanishi mumkin (qo'shtirnoq, tire, qavs).
_OPENERS = "\"'“”‘’(—–"


class SentenceBuffer:
    """
    Oqim bo'laklarini yig'ib, TAYYOR gaplarni qaytaradi.

    Ishlatilishi::

        buf = SentenceBuffer()
        for delta in stream:
            for sentence in buf.feed(delta):
                await speak(sentence)
        for sentence in buf.flush():
            await speak(sentence)

    Nega shunchaki `text.split(".")` emas?
      - "3.14" va "e.g." / "h.k." — gap oxiri emas
      - Oqim bo'lak-bo'lak keladi, gap ikki bo'lakka bo'linishi mumkin
      - Juda qisqa bo'laklarni ("Ha.") alohida sintez qilish samarasiz
    """

    def __init__(self, min_chars: int = 12, max_chars: int = 240) -> None:
        self._buf = ""
        self._min_chars = min_chars
        # Tinish belgisisiz juda uzun matn kelsa ham to'xtab qolmaslik
        # uchun majburiy bo'lish chegarasi.
        self._max_chars = max_chars

    def feed(self, delta: str) -> list[str]:
        """Yangi bo'lakni qo'shadi va tayyor gaplar ro'yxatini qaytaradi."""
        self._buf += delta
        ready: list[str] = []

        while (cut := self._find_cut()) is not None:
            chunk, self._buf = self._buf[:cut], self._buf[cut:]
            cleaned = strip_for_speech(chunk)
            if cleaned:
                ready.append(cleaned)

        # Tinish belgisisiz uzun matn — bo'shliq bo'yicha majburan bo'lamiz.
        while len(self._buf) > self._max_chars:
            cut = self._buf.rfind(" ", 0, self._max_chars)
            if cut <= 0:
                cut = self._max_chars
            chunk, self._buf = self._buf[:cut], self._buf[cut:]
            cleaned = strip_for_speech(chunk)
            if cleaned:
                ready.append(cleaned)

        return ready

    def flush(self) -> list[str]:
        """Oqim tugagach buferda qolganini qaytaradi."""
        cleaned = strip_for_speech(self._buf)
        self._buf = ""
        return [cleaned] if cleaned else []

    # ------------------------------------------------------------- ichki
    def _find_cut(self) -> int | None:
        """
        Kesish nuqtasini topadi (shu indeksgacha bo'lgan qism — bitta gap).

        `None` — hozircha tayyor gap yo'q, yana ma'lumot kutiladi.
        """
        buf = self._buf

        for i, char in enumerate(buf):
            if char not in _SENTENCE_END:
                continue

            # 1) Darhol raqam/harf kelsa — bu gap oxiri emas:
            #    "3.14" (o'nlik kasr), "e.g." / "h.k." (qisqartma).
            if i + 1 < len(buf) and (buf[i + 1].isdigit() or buf[i + 1].isalpha()):
                continue

            # 2) Belgidan keyingi bo'shliqni o'tkazib yuboramiz.
            end = i + 1
            while end < len(buf) and buf[end].isspace():
                end += 1

            # 3) Davomi hali kelmagan — kutamiz (oxirida `flush()` chiqaradi).
            if end >= len(buf):
                return None

            # 4) Juda qisqa bo'lak ("Ha.", "Ok.") — keyingi gapga qo'shamiz.
            if len(buf[:end].strip()) < self._min_chars:
                continue

            # 5) Yangi gap katta harf yoki qo'shtirnoq bilan boshlanishi shart.
            if buf[end].isupper() or buf[end] in _OPENERS:
                return end

        return None


# =============================================================================
#  Tilni aniqlash (TTS ovozi uchun)
# =============================================================================

# Apostrofning bir necha ko'rinishi bor — OS/klaviaturaga qarab
# ' (U+0027), ’ (U+2019), ʻ (U+02BB) kelishi mumkin.
_UZ_LETTER_PAIRS = ("o'", "g'", "o’", "g’", "oʻ", "gʻ")

# O'zbekcha so'zlar — ingliz tilida UCHRAMAYDIGANLari tanlangan.
# "ham" (inglizcha "ham") va "gap" (inglizcha "gap") ataylab yo'q.
_COMMON_UZ_WORDS = frozenset({
    "va", "bu", "uchun", "bilan", "emas", "kerak", "lekin", "chunki",
    "juda", "yaxshi", "savol", "javob", "grammatika", "to'g'ri", "xato",
    "misol", "endi", "yana", "faqat", "haqida", "bo'ladi", "qilish",
    "ayting", "yozing", "tinglang", "o'qing", "tushuntirish", "so'z",
})


def guess_language(text: str) -> str:
    """
    Gap qaysi tilda — "uz" yoki "en"?

    Bu ANIQ aniqlagich emas, balki TTS uchun ovoz tanlashga yordam
    beruvchi evristika. Repetitor o'zbekcha tushuntiradi, lekin misol
    gaplar inglizcha bo'ladi — shuning uchun gap-darajasida ishlaydi.
    """
    if not text:
        return "en"

    lowered = text.lower()
    if any(pair in lowered for pair in _UZ_LETTER_PAIRS):
        return "uz"

    words = {w.strip(".,!?;:()\"'") for w in lowered.split()}
    if words & _COMMON_UZ_WORDS:
        return "uz"

    return "en"
