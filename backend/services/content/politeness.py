"""
Murojaat odobi (politeness) — Phase 2.3.

Uch talab va ularning sababi:

1. **Single-flight.** Bir xil URL uchun bir vaqtda bitta so'rov ketadi.
   Ikki so'rov bir xil sahifani so'rasa, ikkinchisi birinchisining
   natijasini kutadi. Sabab: saytga ortiqcha yuk tushmasin va IP
   bloklanmasin.

2. **>= 1 so'rov/sekund.** Ketma-ket so'rovlar orasida kamida
   `content_min_request_interval` (standart 1.0s) pauza. Pauza
   `_gate` qulfi ostida o'tadi, ya'ni butun jarayon bo'ylab global
   cheklov — parallellik yo'q. Bitta o'quvchi uchun bu to'g'ri:
   tezlik muhim emas, odoblilik muhim.

3. **Cache-first.** Avval diskdagi xom nusxa tekshiriladi, keyin
   tarmoqqa chiqiladi. Sahifa qayta kerak bo'lsa (masalan extract
   mantiqi o'zgargach) saytga qayta murojaat qilinmaydi.

Xom HTML keshlanadi (tayyor matn emas) — shunda ajratib olish
qoidalari o'zgarsa, keshni tashlamasdan qayta ishlash mumkin.
"""

from __future__ import annotations

import asyncio
import hashlib
import json
import logging
import time
from dataclasses import dataclass
from pathlib import Path

import httpx

from config import settings

logger = logging.getLogger(__name__)


class FetchError(RuntimeError):
    """Sahifani yuklab bo'lmadi (tarmoq yoki HTTP xatosi)."""


@dataclass(slots=True)
class FetchResult:
    """Yuklangan sahifa."""

    url: str
    text: str          # xom HTML
    status_code: int
    from_cache: bool


def _cache_file(url: str) -> Path:
    """
    URL uchun kesh fayli.

    URL fayl nomiga sig'maydi (uzun, `/` va `?` bor), shuning uchun
    sha256 hash ishlatamiz — `tts.py` dagi bilan bir xil yondashuv.
    """
    digest = hashlib.sha256(url.encode("utf-8")).hexdigest()[:32]
    return settings.content_cache_dir / f"{digest}.json"


class PoliteFetcher:
    """Odobli HTTP yuklovchi. Yagona nusxa — `fetcher`."""

    def __init__(
        self,
        *,
        user_agent: str | None = None,
        min_interval: float | None = None,
        timeout: float | None = None,
        cache_ttl_days: int | None = None,
    ) -> None:
        self.user_agent = user_agent or settings.content_user_agent
        self.min_interval = (
            min_interval if min_interval is not None else settings.content_min_request_interval
        )
        self.timeout = timeout or settings.content_timeout
        ttl_days = cache_ttl_days if cache_ttl_days is not None else settings.content_cache_ttl_days
        self.cache_ttl_seconds = ttl_days * 86_400

        # Butun jarayon bo'ylab yagona "darvoza": so'rov + pauza shu qulf
        # ostida bajariladi, shuning uchun ikkita so'rov hech qachon
        # bir vaqtda ketmaydi.
        self._gate = asyncio.Lock()
        self._last_request_at: float | None = None
        self._inflight: dict[str, asyncio.Task[FetchResult]] = {}
        # Ikkilik fayllar (MP3) uchun alohida single-flight: ular HTML
        # keshiga yozilmaydi, shuning uchun turi ham boshqa.
        self._inflight_binary: dict[str, asyncio.Task[bytes]] = {}

    # ------------------------------------------------------------- Sarlavhalar
    def headers(self, *, binary: bool = False) -> dict[str, str]:
        """
        O'zimizni tanishtiradigan sarlavhalar.

        `binary=True` — audio uchun. `Accept` ni o'zgartirmasak, ba'zi
        serverlar HTML qaytaradi va biz uni MP3 deb saqlab qo'yardik.
        """
        accept = (
            "audio/mpeg,audio/*;q=0.9,*/*;q=0.5"
            if binary
            else "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8"
        )
        return {
            "User-Agent": self.user_agent,
            "Accept": accept,
            "Accept-Language": "en-GB,en;q=0.9,uz;q=0.8",
        }

    # --------------------------------------------------------------- Kesh
    def _read_cache(self, url: str) -> FetchResult | None:
        path = _cache_file(url)
        if not path.is_file():
            return None

        # TTL <= 0 — kesh butunlay o'chirilgan (har safar qayta yuklaymiz).
        # `content_cache_ttl_days=0` shu ma'noni beradi. Ilgari bu shart
        # teskari edi: 0 "hech qachon eskirmaydi" degani bo'lib qolardi.
        if self.cache_ttl_seconds <= 0:
            return None

        age = time.time() - path.stat().st_mtime
        if age > self.cache_ttl_seconds:
            logger.debug("Kesh eskirgan (%.0f kun): %s", age / 86400, url)
            return None

        try:
            data = json.loads(path.read_text("utf-8"))
        except (OSError, json.JSONDecodeError) as exc:
            # Buzilgan kesh — qayta yuklaymiz, bu xato emas.
            logger.warning("Keshni o'qib bo'lmadi (%s): %s", path.name, exc)
            return None

        text = data.get("text")
        if not isinstance(text, str) or not text:
            return None

        return FetchResult(
            url=url,
            text=text,
            status_code=int(data.get("status_code", 200)),
            from_cache=True,
        )

    def _write_cache(self, result: FetchResult) -> None:
        try:
            settings.content_cache_dir.mkdir(parents=True, exist_ok=True)
            path = _cache_file(result.url)
            # Atomar yozish: avval .tmp, keyin rename — yarim yozilgan
            # kesh fayli hech qachon o'qilmaydi.
            tmp = path.with_suffix(".json.tmp")
            tmp.write_text(
                json.dumps(
                    {
                        "url": result.url,
                        "status_code": result.status_code,
                        "text": result.text,
                    },
                    ensure_ascii=False,
                ),
                "utf-8",
            )
            tmp.replace(path)
        except OSError as exc:
            # Kesh yozilmasa ham ishlashda davom etamiz.
            logger.warning("Keshni yozib bo'lmadi: %s", exc)

    def clear_cache(self) -> int:
        """Keshni tozalaydi. O'chirilgan fayllar sonini qaytaradi."""
        count = 0
        if settings.content_cache_dir.exists():
            for f in settings.content_cache_dir.glob("*.json*"):
                try:
                    f.unlink()
                    count += 1
                except OSError:
                    pass
        return count

    # ------------------------------------------------------------- Yuklash
    async def _request(self, url: str) -> tuple[int, str]:
        """
        Haqiqiy HTTP so'rovi. `(status_code, html)` qaytaradi.

        Alohida metod — testlar shuni almashtirib, tarmoqqa chiqmasdan
        butun oqimni tekshirishi mumkin.
        """
        async with httpx.AsyncClient(
            timeout=self.timeout,
            headers=self.headers(),
            follow_redirects=True,
        ) as client:
            resp = await client.get(url)
        return resp.status_code, resp.text

    async def _wait_for_slot(self) -> None:
        """
        Pauza. `_gate` qulfi ostida chaqiriladi — shuning uchun
        `_last_request_at` ni poyga holatisiz o'qiy/o'zgartiramiz.
        """
        loop = asyncio.get_running_loop()
        if self._last_request_at is not None:
            wait = self.min_interval - (loop.time() - self._last_request_at)
            if wait > 0:
                await asyncio.sleep(wait)

    async def _fetch_network(self, url: str) -> FetchResult:
        async with self._gate:
            await self._wait_for_slot()
            logger.info("Sahifa yuklanmoqda: %s", url)
            try:
                status, text = await self._request(url)
            except httpx.RequestError as exc:
                raise FetchError(f"Sahifani yuklab bo'lmadi ({url}): {exc}") from exc
            finally:
                # Muvaffaqiyatsiz urinish ham "so'rov" hisoblanadi —
                # keyingi urinish ham pauza kutishi kerak.
                self._last_request_at = asyncio.get_running_loop().time()

        if status >= 400:
            raise FetchError(f"Sayt {status} kodini qaytardi: {url}")

        result = FetchResult(url=url, text=text, status_code=status, from_cache=False)
        self._write_cache(result)
        return result

    async def fetch(self, url: str, *, force_refresh: bool = False) -> FetchResult:
        """
        Sahifani oladi: avval kesh, keyin (single-flight) tarmoq.

        `force_refresh=True` — keshni chetlab o'tadi (qo'lda yangilash uchun).
        """
        if not force_refresh:
            cached = self._read_cache(url)
            if cached is not None:
                logger.debug("Keshdan olindi: %s", url)
                return cached

        # --- Single-flight ---
        # Bir xil URL uchun vazifa allaqachon ketayotgan bo'lsa — uni
        # kutamiz. `shield` muhim: kutayotgan so'rov bekor qilinsa ham
        # umumiy vazifa o'lmaydi, natija keshga yozilib qoladi.
        existing = self._inflight.get(url)
        if existing is not None:
            logger.debug("Single-flight: mavjud so'rov kutilmoqda — %s", url)
            return await asyncio.shield(existing)

        task: asyncio.Task[FetchResult] = asyncio.create_task(self._fetch_network(url))
        self._inflight[url] = task
        try:
            return await asyncio.shield(task)
        finally:
            self._inflight.pop(url, None)

    # ---------------------------------------------------------- Ikkilik fayl
    async def _fetch_bytes_network(self, url: str) -> bytes:
        """MP3 ni yuklaydi. HTML keshiga yozmaydi — faylni chaqiruvchi saqlaydi."""
        async with self._gate:
            await self._wait_for_slot()
            logger.info("Fayl yuklanmoqda: %s", url)
            try:
                async with httpx.AsyncClient(
                    timeout=self.timeout,
                    headers=self.headers(binary=True),
                    follow_redirects=True,
                ) as client:
                    resp = await client.get(url)
            except httpx.RequestError as exc:
                raise FetchError(f"Faylni yuklab bo'lmadi ({url}): {exc}") from exc
            finally:
                self._last_request_at = asyncio.get_running_loop().time()

        if resp.status_code >= 400:
            raise FetchError(f"Sayt {resp.status_code} kodini qaytardi: {url}")

        data = resp.content
        if not data:
            raise FetchError(f"Fayl bo'sh keldi: {url}")

        # Ba'zi serverlar xato sahifasini 200 bilan qaytaradi. MP3 ning
        # birinchi baytlari ("ID3" yoki frame sinxronizatsiyasi 0xFF 0xEx)
        # bo'lmasa — bu audio emas, va uni saqlash keyin "o'ynalmaydigan
        # fayl" ko'rinishida chiqadi.
        if len(data) < 1024 or not _looks_like_mp3(data[:3]):
            raise FetchError(
                f"Javob MP3 ga o'xshamaydi ({len(data)} bayt): {url}"
            )

        return data

    async def fetch_bytes(self, url: str) -> bytes:
        """
        Ikkilik faylni oladi (audio). Kesh YO'Q — buni chaqiruvchi
        hal qiladi, chunki fayl diskda alohida saqlanadi.

        Odoblilik qoidalari baribir amal qiladi: pauza va single-flight.
        """
        existing = self._inflight_binary.get(url)
        if existing is not None:
            logger.debug("Single-flight: mavjud fayl so'rovi kutilmoqda — %s", url)
            return await asyncio.shield(existing)

        task: asyncio.Task[bytes] = asyncio.create_task(self._fetch_bytes_network(url))
        self._inflight_binary[url] = task
        try:
            return await asyncio.shield(task)
        finally:
            self._inflight_binary.pop(url, None)


def _looks_like_mp3(head: bytes) -> bool:
    """Fayl boshidagi baytlar MP3 ekanini ko'rsatadimi."""
    if head[:3] == b"ID3":
        return True
    # MP3 frame sinxronizatsiyasi: 11 ta bir bit.
    return len(head) >= 2 and head[0] == 0xFF and (head[1] & 0xE0) == 0xE0


# Yagona umumiy nusxa.
fetcher = PoliteFetcher()
