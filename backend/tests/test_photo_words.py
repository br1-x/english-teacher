"""Suratdan so'zlar: OCR matnini tozalash, bayroq, OCR yo'q yo'li, auth va takrorlash.

Rasm hech qachon diskka yozilmaydi; testlar ham rasmni xotirada yaratadi.
Haqiqiy tesseract testi faqat binari o'rnatilgan muhitda ishlaydi (Docker
image'da tesseract yo'q, shuning uchun u o'tkazib yuboriladi).
"""

from __future__ import annotations

import asyncio
import base64
import datetime as dt
import io
import shutil

import httpx
import pytest
from PIL import Image, ImageDraw, ImageFont
from sqlalchemy import select
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine

import crud
from config import settings
from crud import get_due_vocabulary
from database import Base, get_session
from main import app
from models import Vocabulary
from routers import auth
from services import photo_words
from services.photo_words import PhotoWordsError, clean_candidate_words
from services.study_clock import study_day


def png_base64(text: str | None = None) -> str:
    """Oq fonda (ixtiyoriy) matnli PNG, base64 holatida."""
    img = Image.new("RGB", (900, 300), "white")
    if text:
        font = ImageFont.load_default(size=96)
        ImageDraw.Draw(img).text((40, 90), text, fill="black", font=font)
    buf = io.BytesIO()
    img.save(buf, "PNG")
    return base64.b64encode(buf.getvalue()).decode()


# =============================================================================
#  Sof funksiya: so'zlarni tozalash (OCR talab qilmaydi)
# =============================================================================


def test_clean_candidate_words_keeps_english_words_and_drops_noise() -> None:
    text = "PIZZA MENU\nSoup & Salad, the Caesar’s 2 for $10\nSelf-service café ll hmm\nSoup again"

    assert clean_candidate_words(text) == [
        "pizza", "menu", "soup", "salad", "caesar's", "self-service", "again",
    ]


def test_clean_candidate_words_is_capped_and_deduplicated() -> None:
    letters = "abcdefghijklmnopqrstuvwxyz"
    text = " ".join(f"{letters[i % 26]}{letters[i // 26]}ix" for i in range(40)) + " aix aix"
    words = clean_candidate_words(text)

    assert len(words) == 30
    assert len(set(words)) == len(words)


def test_clean_candidate_words_handles_empty_text() -> None:
    assert clean_candidate_words("") == []
    assert clean_candidate_words("   \n  ") == []


def test_decode_rejects_invalid_base64_and_oversized_payload() -> None:
    with pytest.raises(PhotoWordsError) as bad:
        photo_words.decode_image("not base64 !!!")
    assert bad.value.status_code == 400

    too_big = base64.b64encode(b"\x00" * (photo_words.MAX_IMAGE_BYTES + 1)).decode()
    with pytest.raises(PhotoWordsError) as big:
        photo_words.decode_image(too_big)
    assert big.value.status_code == 413


def test_normalize_rejects_non_image_bytes() -> None:
    with pytest.raises(PhotoWordsError) as err:
        photo_words.normalize_image(b"hello, this is not an image")
    assert err.value.status_code == 415


# =============================================================================
#  HTTP: bayroq, auth, OCR yo'qligi
# =============================================================================


@pytest.fixture(autouse=True)
def reset_login_attempts():
    auth._attempts.clear()
    yield
    auth._attempts.clear()


async def register(client: httpx.AsyncClient, username: str = "learner") -> int:
    response = await client.post(
        "/api/auth/register",
        json={"username": username, "password": "correct horse battery", "name": "Learner"},
    )
    assert response.status_code == 201
    return response.json()["id"]


class _Client:
    """Test uchun async client va sessiya fabrikasi (test_auth.py dagi naqshga o'xshash)."""

    def __init__(self, tmp_path) -> None:
        self.tmp_path = tmp_path

    async def __aenter__(self):
        self.engine = create_async_engine("sqlite+aiosqlite:///" + str(self.tmp_path / "photo.db"))
        async with self.engine.begin() as conn:
            await conn.run_sync(Base.metadata.create_all)
        self.factory = async_sessionmaker(self.engine, expire_on_commit=False)

        async def session_dependency():
            async with self.factory() as session:
                yield session

        app.dependency_overrides[get_session] = session_dependency
        transport = httpx.ASGITransport(app=app)
        self.http = httpx.AsyncClient(
            transport=transport, base_url="http://test", headers={"X-SelfENG-Request": "1"}
        )
        await self.http.__aenter__()
        return self.http, self.factory

    async def __aexit__(self, *exc) -> None:
        await self.http.__aexit__(*exc)
        app.dependency_overrides.clear()
        await self.engine.dispose()


def test_disabled_flag_blocks_upload_and_reports_status(tmp_path, monkeypatch) -> None:
    monkeypatch.setattr(settings, "photo_words_enabled", False)

    async def run() -> None:
        async with _Client(tmp_path) as (client, _):
            await register(client)
            status = await client.get("/api/progress/photo-words/status")
            assert status.status_code == 200
            assert status.json()["enabled"] is False

            upload = await client.post(
                "/api/progress/photo-words", json={"image_base64": png_base64("PIZZA MENU")}
            )
            assert upload.status_code == 403

    asyncio.run(run())


def test_requires_login(tmp_path, monkeypatch) -> None:
    monkeypatch.setattr(settings, "photo_words_enabled", True)

    async def run() -> None:
        async with _Client(tmp_path) as (client, _):
            assert (await client.get("/api/progress/photo-words/status")).status_code == 401
            upload = await client.post(
                "/api/progress/photo-words", json={"image_base64": png_base64("PIZZA MENU")}
            )
            assert upload.status_code == 401

    asyncio.run(run())


def test_missing_tesseract_returns_manual_fallback(tmp_path, monkeypatch) -> None:
    monkeypatch.setattr(settings, "photo_words_enabled", True)
    monkeypatch.setattr(photo_words.shutil, "which", lambda name: None)

    async def run() -> None:
        async with _Client(tmp_path) as (client, _):
            await register(client)
            status = await client.get("/api/progress/photo-words/status")
            assert status.json() == {"enabled": True, "ocr_available": False}

            upload = await client.post(
                "/api/progress/photo-words", json={"image_base64": png_base64("PIZZA MENU")}
            )
            assert upload.status_code == 200
            assert upload.json() == {"ocr_available": False, "words": []}

    asyncio.run(run())


def test_rejects_non_image_mime_and_bytes(tmp_path, monkeypatch) -> None:
    monkeypatch.setattr(settings, "photo_words_enabled", True)

    async def run() -> None:
        async with _Client(tmp_path) as (client, _):
            await register(client)
            wrong_mime = await client.post(
                "/api/progress/photo-words",
                json={"image_base64": png_base64("PIZZA"), "mime": "text/plain"},
            )
            assert wrong_mime.status_code == 415

            not_image = await client.post(
                "/api/progress/photo-words",
                json={"image_base64": base64.b64encode(b"plain text").decode()},
            )
            assert not_image.status_code == 415

    asyncio.run(run())


def test_pipeline_returns_cleaned_words_from_ocr_output(tmp_path, monkeypatch) -> None:
    """OCR chiqishi qayta ishlanib, so'z ro'yxati qaytishini tekshiradi (tesseract kerak emas)."""
    monkeypatch.setattr(settings, "photo_words_enabled", True)
    monkeypatch.setattr(photo_words.shutil, "which", lambda name: "/usr/bin/tesseract")

    async def fake_tesseract(png: bytes, binary: str) -> str:
        assert png[:8] == b"\x89PNG\r\n\x1a\n"  # Qayta kodlangan PNG yuboriladi.
        return "PIZZA MENU\nSoup and Salad"

    monkeypatch.setattr(photo_words, "run_tesseract", fake_tesseract)

    async def run() -> None:
        async with _Client(tmp_path) as (client, _):
            await register(client)
            upload = await client.post(
                "/api/progress/photo-words", json={"image_base64": png_base64("PIZZA MENU")}
            )
            assert upload.status_code == 200
            assert upload.json() == {"ocr_available": True, "words": ["pizza", "menu", "soup", "salad"]}

    asyncio.run(run())


@pytest.mark.skipif(shutil.which("tesseract") is None, reason="tesseract OCR binary is not installed")
def test_real_tesseract_reads_synthetic_menu(tmp_path, monkeypatch) -> None:
    monkeypatch.setattr(settings, "photo_words_enabled", True)

    async def run() -> None:
        async with _Client(tmp_path) as (client, _):
            await register(client)
            upload = await client.post(
                "/api/progress/photo-words", json={"image_base64": png_base64("PIZZA MENU")}
            )
            assert upload.status_code == 200
            body = upload.json()
            assert body["ocr_available"] is True
            assert "menu" in body["words"]

    asyncio.run(run())


# =============================================================================
#  Saqlash va takrorlash: mavjud yo'l bilan (source="photo")
# =============================================================================


def test_photo_word_saved_today_is_due_tomorrow(tmp_path, monkeypatch) -> None:
    """Suratdan saqlangan so'z mavjud SRS qoidasi bilan ishlaydi: bugun yaratiladi,
    takrorlanmaguncha keyingi kunlarda ham navbatda turadi."""
    monkeypatch.setattr(settings, "photo_words_enabled", True)
    today = study_day()

    async def run() -> None:
        async with _Client(tmp_path) as (client, factory):
            user_id = await register(client)
            added = await client.post(
                "/api/progress/vocabulary", json={"word": "Pizza", "source": "photo"}
            )
            assert added.status_code == 200
            assert added.json()["word"] == "pizza"

            async with factory() as session:
                card = (await session.execute(
                    select(Vocabulary).where(Vocabulary.user_id == user_id, Vocabulary.word == "pizza")
                )).scalar_one()
                assert card.source == "photo"
                assert card.due_at == today

                due_today = await get_due_vocabulary(session, user_id)
                assert "pizza" in [c.word for c in due_today]

                monkeypatch.setattr(crud, "study_day", lambda: today + dt.timedelta(days=1))
                due_tomorrow = await get_due_vocabulary(session, user_id)
                assert "pizza" in [c.word for c in due_tomorrow]

    asyncio.run(run())
