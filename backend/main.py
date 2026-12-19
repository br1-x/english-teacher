"""
SelfENG — Local AI English Tutor
=========================================

FastAPI ilovasining kirish nuqtasi.

Vazifalari:
  1. API routerlarini ulash (/api/ai, /api/voice)
  2. React ilovasini / manzilida tarqatish
  3. Ollama va Whisper'ni ishga tushirishda tayyorlash (warm-up)
  4. Health-check — tizim holatini bitta joyda ko'rsatish

Ishga tushirish (lokal):
    uvicorn main:app --reload --port 8000

Ishga tushirish (Docker):
    docker compose up -d --build
"""

from __future__ import annotations

import asyncio
import json
import logging
import mimetypes
from contextlib import asynccontextmanager
from functools import lru_cache
from html import escape as html_escape
from collections.abc import AsyncIterator
from pathlib import Path
from typing import Any

from fastapi import FastAPI, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import (
    FileResponse,
    HTMLResponse,
    RedirectResponse,
    JSONResponse,
    PlainTextResponse,
)
from sqlalchemy import text

from config import settings
from database import SessionLocal, dispose_db, init_db
from routers import ai as ai_router
from routers import reading_bank as reading_bank_router
from routers import reading_extras as reading_extras_router
from routers import word_games as word_games_router
from routers import coach as coach_router
from routers import content as content_router
from routers import onboarding as onboarding_router
from routers import progress as progress_router
from routers import voice as voice_router
from routers import writing as writing_router
from routers import grammar as grammar_router
from routers import grammar_review as grammar_review_router
from routers import auth as auth_router
from routers import admin as admin_router
from routers import achievements as achievements_router
from routers import gamification as gamification_router
from routers import mock as mock_router
from routers import economy as economy_router
from routers import bot as bot_router
from routers import speaking as speaking_router
from routers import speaking_mock as speaking_mock_router
from routers import speaking_practice as speaking_practice_router
from routers import writing_extras as writing_extras_router
from routers import picture_game as picture_game_router
from routers import insights as insights_router
from routers import drill_reports as drill_reports_router
from routers import grammar_stories as grammar_stories_router
from deps import get_current_user
from fastapi import Depends
from services import stt
from services.grammar_pregenerate import pregenerate_missing
from services.grammar_curated import seed_curated
from services import test_pool
from services.ollama_client import ollama

# =============================================================================
#  Logging
# =============================================================================
logging.basicConfig(
    level=getattr(logging, settings.log_level.upper(), logging.INFO),
    format="%(asctime)s | %(levelname)-8s | %(name)s | %(message)s",
    datefmt="%H:%M:%S",
)
logger = logging.getLogger("selfeng")


# =============================================================================
#  Fon vazifalari (startup)
# =============================================================================


async def _prepare_ollama() -> None:
    """
    LLM serveri (Mistral, Groq yoki Ollama) va model tayyorligini tekshiradi.
    """
    health = await ollama.health()

    if ollama.is_remote:
        if health["reachable"] and health["model_available"]:
            logger.info("%s API tayyor: model=%s", ollama.provider_label, settings.active_model)
        else:
            logger.error("%s API yoki model tayyor emas: %s", ollama.provider_label, health.get("error") or settings.active_model)
        return

    if not health["reachable"]:
        logger.error(
            "Ollama serveriga ulanib bo'lmadi (%s). "
            "`docker compose ps` bilan holatni tekshiring.",
            settings.ollama_base_url,
        )
        return

    if health["model_available"]:
        logger.info("Model tayyor: %s", settings.ollama_model)
        return

    logger.warning(
        "Model topilmadi: %s. Mavjudlar: %s",
        settings.ollama_model,
        ", ".join(health["available_models"]) or "(yo'q)",
    )

    if not settings.auto_pull_model:
        logger.warning(
            "AUTO_PULL_MODEL=false — qo'lda yuklang:\n"
            "  docker compose exec ollama ollama pull %s",
            settings.ollama_model,
        )
        return

    # --- Avtomatik yuklab olish (uzoq davom etadi: ~4.7 GB) ---
    logger.info("Model yuklab olinmoqda: %s (bir necha daqiqa ketishi mumkin)...", settings.ollama_model)
    last_logged = -1
    try:
        async for update in ollama.pull_model():
            total, completed = update.get("total"), update.get("completed")
            if total and completed:
                percent = int(completed / total * 100)
                # Har 10% da bir marta log yozamiz (log'ni to'ldirmaslik uchun).
                if percent // 10 > last_logged:
                    last_logged = percent // 10
                    logger.info("  yuklanmoqda... %d%%", percent)
            elif update.get("status"):
                logger.debug("  %s", update["status"])
        logger.info("Model muvaffaqiyatli yuklandi: %s", settings.ollama_model)
    except Exception as exc:  # noqa: BLE001
        logger.error("Modelni yuklab bo'lmadi: %s", exc)


# =============================================================================
#  Lifespan — ishga tushish va to'xtash
# =============================================================================


async def _pregenerate_content() -> None:
    """Qo'lda yozilgan darslar, keyin grammar darslari, keyin test pooli — provayderga bitta navbat bilan."""
    await seed_curated(SessionLocal)  # never raises; runs before AI so curated rows are never regenerated
    await pregenerate_missing(SessionLocal)
    await test_pool.pregenerate(SessionLocal)


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    """Ilova ishga tushganda va to'xtaganda bajariladigan amallar."""
    # --- STARTUP ---
    settings.ensure_directories()
    logger.info("=" * 68)
    logger.info("  %s v%s", settings.app_name, settings.app_version)
    logger.info("  O'quvchi     : %s", settings.student_name)
    logger.info("  LLM          : %s (%s)", settings.active_model, settings.llm_provider)
    logger.info("  Whisper      : %s (%s/%s)", settings.whisper_model,
                settings.whisper_device, settings.whisper_compute_type)
    logger.info("=" * 68)

    # Baza jadvallarini yaratamiz. Bu TEZ ish (SQLite, bir necha ms) —
    # shuning uchun fonda emas, shu yerda bajaramiz: birinchi so'rov
    # baza tayyor bo'lmagan holatga tushmasligi kerak.
    await init_db()

    # Ikkala og'ir vazifani parallel, fonda ishga tushiramiz.
    # API shu bilan bir vaqtda javob bera boshlaydi.
    background: list[asyncio.Task[Any]] = [
        asyncio.create_task(_prepare_ollama()),
        asyncio.create_task(stt.warm_up()),
        asyncio.create_task(_pregenerate_content()),
    ]
    if settings.telegram_bot_token:
        from services.telegram_bot import run_bot
        background.append(asyncio.create_task(run_bot(settings.telegram_bot_token)))
    app.state.background_tasks = background

    yield  # <-- ilova shu yerda ishlaydi

    # --- SHUTDOWN ---
    for task in background:
        if not task.done():
            task.cancel()
    # Bekor qilingan vazifalar to'liq yopilishini kutamiz.
    await asyncio.gather(*background, return_exceptions=True)
    await dispose_db()
    logger.info("Ilova to'xtatildi.")


# =============================================================================
#  Ilova
# =============================================================================

app = FastAPI(
    title=settings.app_name,
    version=settings.app_version,
    description=(
        "Shaxsiy ingliz tili va IELTS o‘quv ilovasi. "
        "Profil, AI diagnostikasi, bosqichli grammatika va kundalik mashqlar."
    ),
    lifespan=lifespan,
)

# --- CORS ---
# Lokal ishlatishda "*" qulay. Internetga chiqarsangiz — aniq domen yozing.
app.add_middleware(
    CORSMiddleware,
    allow_origins=[origin for origin in settings.cors_origin_list if origin != '*'],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["X-TTS-Cache", "X-TTS-Voice"],
)


# --- Global xato ushlagich ---
@app.exception_handler(Exception)
async def unhandled_exception_handler(request: Request, exc: Exception) -> JSONResponse:
    """Kutilmagan xatolar API'ni yiqitmasin — JSON qaytaramiz."""
    logger.exception("Ishlanmagan xato: %s %s", request.method, request.url.path)
    return JSONResponse(
        status_code=500,
        content={"detail": "Ichki server xatosi. Keyinroq qayta urinib ko‘ring."},
        headers={**_security_headers(), 'Cache-Control': 'no-store'},
    )


# Theme detection runs from /theme-boot.js, so no inline script needs a CSP hash.
mimetypes.add_type("application/manifest+json", ".webmanifest")
mimetypes.add_type("font/woff2", ".woff2")

# Unhashed but rarely-changing public files: cache for a week, revalidate after.
_LONG_CACHE_DIRS = ("fonts/", "vocab-images/", "icons/")


def _security_headers(*, is_secure: bool = False) -> dict[str, str]:
    headers: dict[str, str] = {
        "X-Content-Type-Options": "nosniff",
        "X-Frame-Options": "DENY",
        "Referrer-Policy": "strict-origin-when-cross-origin",
        "Content-Security-Policy": (
            "default-src 'self'; "
            "script-src 'self' 'wasm-unsafe-eval'; "
            "style-src 'self' 'unsafe-inline'; "
            "img-src 'self' data: blob: https://upload.wikimedia.org https://thumb.wikimedia.org https://new-api.wisdomedu.uz; "
            "media-src 'self' blob: https://new-api.wisdomedu.uz; "
            "connect-src 'self'; "
            "font-src 'self'; "
            "worker-src 'self' blob:; "
            "manifest-src 'self'; "
            "object-src 'none'; "
            "frame-ancestors 'none'; "
            "base-uri 'self'; "
            "form-action 'self'"
        ),
        "Permissions-Policy": "camera=(), geolocation=(), payment=(), microphone=(self)",
    }
    if is_secure:
        headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains"
    return headers


def _request_is_secure(request: Request) -> bool:
    return (
        settings.auth_cookie_secure
        or request.url.scheme == "https"
        or request.headers.get("x-forwarded-proto", "").lower() == "https"
    )


@app.middleware("http")
async def auth_request_guard(request: Request, call_next):
    # A custom header requires a CORS preflight: cross-site forms cannot forge it.
    if request.url.path.startswith("/api/") and request.method not in {"GET", "HEAD", "OPTIONS"}:
        if request.headers.get("X-SelfENG-Request") != "1":
            response = JSONResponse(status_code=403, content={"detail": "So‘rov tasdiqlanmadi."})
        else:
            response = await call_next(request)
    else:
        response = await call_next(request)
    response.headers.update(_security_headers(is_secure=_request_is_secure(request)))
    # Routes that serve immutable media (TTS, listening audio, images) set their own policy.
    if request.url.path.startswith("/api/") and "cache-control" not in response.headers:
        response.headers["Cache-Control"] = "no-store"
    return response


# --- Routerlar ---
app.include_router(auth_router.router)
app.include_router(ai_router.router, dependencies=[Depends(get_current_user)])
app.include_router(voice_router.router, dependencies=[Depends(get_current_user)])
app.include_router(progress_router.router, dependencies=[Depends(get_current_user)])
# Test paytida yordam (hint) — Reading/Listening uchun.
app.include_router(coach_router.router, dependencies=[Depends(get_current_user)])
# Kontent (scraper + Reading/Listening generatsiyasi) — Phase 2.
app.include_router(content_router.router, dependencies=[Depends(get_current_user)])
# Writing (vazifa matni + yozma ish tahlili) — Phase 3.1.
app.include_router(writing_router.router, dependencies=[Depends(get_current_user)])
# Onboarding + diagnostika (birinchi ishga tushirish) — Phase 3.3.
app.include_router(onboarding_router.router, dependencies=[Depends(get_current_user)])
app.include_router(grammar_review_router.router, dependencies=[Depends(get_current_user)])
app.include_router(grammar_router.router, dependencies=[Depends(get_current_user)])
# Admin panel — require_admin dependency o'z ichida auth tekshiradi
app.include_router(admin_router.router)
app.include_router(achievements_router.router, dependencies=[Depends(get_current_user)])
app.include_router(gamification_router.router, dependencies=[Depends(get_current_user)])
app.include_router(mock_router.router, dependencies=[Depends(get_current_user)])
app.include_router(economy_router.router, dependencies=[Depends(get_current_user)])
app.include_router(bot_router.router, dependencies=[Depends(get_current_user)])
app.include_router(speaking_router.router, dependencies=[Depends(get_current_user)])
app.include_router(speaking_mock_router.router, dependencies=[Depends(get_current_user)])
app.include_router(speaking_practice_router.router, dependencies=[Depends(get_current_user)])
app.include_router(writing_extras_router.router, dependencies=[Depends(get_current_user)])
app.include_router(picture_game_router.router, dependencies=[Depends(get_current_user)])
app.include_router(reading_bank_router.router, dependencies=[Depends(get_current_user)])
app.include_router(reading_extras_router.router, dependencies=[Depends(get_current_user)])
app.include_router(word_games_router.router, dependencies=[Depends(get_current_user)])
app.include_router(insights_router.router, dependencies=[Depends(get_current_user)])
# Drill reports (learner) and the admin drill quality review; each route checks its own auth.
app.include_router(drill_reports_router.router)
app.include_router(grammar_stories_router.router)


# =============================================================================
#  Health check
# =============================================================================


@app.get('/api/live', tags=['system'], summary='Application and database readiness')
async def live() -> JSONResponse:
    # Container probes must not consume AI quota or wait for external providers.
    try:
        async with SessionLocal() as session:
            await session.execute(text('SELECT 1'))
    except Exception:
        logger.exception('Readiness database check failed')
        return JSONResponse(status_code=503, content={'status': 'unavailable'})
    return JSONResponse(content={'status': 'ok'})


@app.get("/api/health", tags=["system"], summary="Tizim holati", dependencies=[Depends(get_current_user)])
async def health() -> dict[str, Any]:
    """
    Butun tizim holatini bitta so'rovda ko'rsatadi.
    Frontend buni sahifa yuklanganda chaqiradi va holat indikatorini chizadi.
    """
    ollama_health = await ollama.health()
    whisper_ok = stt.is_loaded()

    # --- Baza ---
    db_ok = False
    db_error: str | None = None
    try:
        async with SessionLocal() as session:
            await session.execute(text("SELECT 1"))
        db_ok = True
    except Exception:  # noqa: BLE001
        logger.exception('Health database check failed')
        db_error = 'Database unavailable'

    # Ollama ishlamasa yoki model yo'q bo'lsa — "degraded".
    healthy = ollama_health["reachable"] and ollama_health["model_available"]

    return {
        "status": "ok" if healthy else "degraded",
        "app": settings.app_name,
        "version": settings.app_version,
        "student_name": settings.student_name,
        "ollama": ollama_health,
        "whisper": {
            "loaded": whisper_ok,
            "model": settings.whisper_model,
            "device": settings.whisper_device,
        },
        "database": {"connected": db_ok, "error": db_error},
    }


# =============================================================================
#  React SPA — asosiy / manzilida
# =============================================================================
#  API marshrutlari yuqorida ro‘yxatdan o‘tadi; qolgan sahifalarni React ochadi.

_web_dist = settings.web_dist_dir
_web_root = _web_dist.resolve()
_web_index = _web_dist / "index.html"
_web_ready = _web_index.exists()


def _serve_spa(path: str) -> Response:
    """
    Statik faylni yoki (topilmasa) index.html'ni qaytaradi.

    Ikkinchi holat React Router uchun shart: /reading kabi klient
    marshrutlari serverda fayl emas, lekin yangilanganda (F5) 404
    bo'lmasligi kerak.
    """
    if not _web_ready:
        # Ataylab 404 EMAS, 503 + aniq matn. Ilgari bu holat jimgina eski
        # UI mount'iga tushib, sababsiz 404 berardi — nosozlikni topish
        # qiyin bo'lardi. SPA yig'ilmagan bo'lsa, buni darhol aytamiz.
        return PlainTextResponse(
            "SPA topilmadi.\n"
            f"Kutilgan fayl : {_web_index}\n"
            f"web_dist_dir  : {_web_dist}\n"
            f"Papka mavjudmi: {_web_dist.is_dir()}\n\n"
            "Dockerfile SPA'ni /web_dist ga ko'chiradi. Qayta yig'ing:\n"
            "    docker compose up -d --build backend\n"
            "Ishlab chiqish uchun:  cd web && npm run dev   (:5173)\n",
            status_code=503,
            media_type="text/plain; charset=utf-8",
        )

    if path:
        candidate = (_web_root / path).resolve()
        # Yo'l chetlanishidan himoya: "../../etc/passwd" kabi so'rovlar
        # web_dist ichidan chiqib ketmasligi shart.
        if not candidate.is_relative_to(_web_root):
            return JSONResponse(status_code=404, content={"detail": "Not Found"})
        if candidate.is_file():
            # Vite fayl nomlariga hash qo'yadi (app-a1b2c3.js) — ularni
            # abadiy keshlash xavfsiz. Qolganlari (favicon va h.k.) yo'q.
            if path.startswith("assets/"):
                cache = "public, max-age=31536000, immutable"
            elif path.startswith(_LONG_CACHE_DIRS):
                cache = "public, max-age=604800, stale-while-revalidate=86400"
            else:
                cache = "no-cache"
            headers = {"Cache-Control": cache}
            if path == "sw.js":
                headers["Service-Worker-Allowed"] = "/"
            return FileResponse(candidate, headers=headers)
        if path.startswith(('assets/', *_LONG_CACHE_DIRS)) or candidate.suffix in {
            '.js', '.css', '.svg', '.png', '.jpg', '.jpeg', '.webp', '.ico', '.map',
            '.woff', '.woff2', '.json', '.webmanifest',
        }:
            return JSONResponse(status_code=404, content={"detail": "Not Found"})

        # Prerendered pages (e.g. /download/ -> download/index.html) are served as plain HTML for crawlers.
        if candidate.is_dir() and (candidate / "index.html").is_file():
            return FileResponse(candidate / "index.html", headers={"Cache-Control": "no-cache"})

    # index.html keshlanmasin — aks holda yangi build ko'rinmay qoladi.
    return HTMLResponse(_seo_index_html(path), headers={"Cache-Control": "no-cache"})


_SEO_HOME_CANONICAL = '<link rel="canonical" href="https://selfeng.app/" />'
_SEO_HOME_OG_URL = '<meta property="og:url" content="https://selfeng.app/" />'
_SEO_HOME_TITLE = "<title>SelfENG — Learn English, every day</title>"


@lru_cache(maxsize=1)
def _guest_topic_titles() -> dict[str, str]:
    """/free/<id> sahifalari uchun sarlavha: grammatika mavzulari va shadowing to'plamlari."""
    titles: dict[str, str] = {}
    sources = (
        ("offline/grammar/index.json", ""),
        ("offline/shadowing/index.json", "shadow-"),
    )
    for rel, prefix in sources:
        try:
            rows = json.loads((_web_dist / rel).read_text(encoding="utf-8"))
        except (OSError, ValueError):
            continue
        if isinstance(rows, list):
            for row in rows:
                if isinstance(row, dict) and row.get("id") and row.get("title"):
                    titles[prefix + str(row["id"])] = str(row["title"])
    return titles


def _seo_index_html(path: str) -> str:
    """
    index.html'ni har bir manzil uchun to'g'rilaydi: canonical va og:url shu sahifaning
    o'z manzili bo'lsin (aks holda Google barcha /free/... sahifalarni bosh sahifaning
    nusxasi deb hisoblaydi), /free/... sahifalarda esa sarlavha mavzuning nomi bo'lsin.
    """
    html = _web_index.read_text(encoding="utf-8")
    clean = "/" + path.strip("/")
    if clean == "/":
        return html
    url = f"https://selfeng.app{clean}"
    html = html.replace(_SEO_HOME_CANONICAL, f'<link rel="canonical" href="{url}" />', 1)
    html = html.replace(_SEO_HOME_OG_URL, f'<meta property="og:url" content="{url}" />', 1)
    if clean.startswith("/free/"):
        slug = clean.removeprefix("/free/")
        title = _guest_topic_titles().get(slug)
        if title:
            html = html.replace(
                _SEO_HOME_TITLE,
                f"<title>{html_escape(title)} — SelfENG</title>",
                1,
            )
    return html


def _legacy_spa_redirect(request: Request, path: str = '') -> RedirectResponse:
    from urllib.parse import quote
    target = '/' + quote(path.lstrip('/'), safe='/')
    if request.url.query:
        target += '?' + request.url.query
    return RedirectResponse(target, status_code=308)


@app.get("/app", include_in_schema=False)
@app.get("/app/", include_in_schema=False)
async def legacy_spa_root(request: Request) -> RedirectResponse:
    return _legacy_spa_redirect(request)


@app.get("/app/{path:path}", include_in_schema=False)
async def legacy_spa_path(request: Request, path: str) -> RedirectResponse:
    return _legacy_spa_redirect(request, path)


# Android App Links: lets duel invite links open the installed app (release signing key).
_ASSET_LINKS = [{
    "relation": ["delegate_permission/common.handle_all_urls"],
    "target": {"namespace": "android_app", "package_name": "uz.selfeng.app",
               "sha256_cert_fingerprints": ["F7:C3:3B:62:B4:C4:A6:58:7D:6D:66:60:85:AC:80:3C:A7:1A:9F:46:1E:8E:BB:AB:FB:7D:C8:FE:4E:98:76:20"]},
}]


@app.api_route("/.well-known/assetlinks.json", methods=["GET", "HEAD"], include_in_schema=False)
async def asset_links() -> JSONResponse:
    return JSONResponse(_ASSET_LINKS, headers={"Cache-Control": "public, max-age=3600"})


@app.api_route("/selfeng.apk", methods=["GET", "HEAD"], include_in_schema=False)
async def download_apk() -> Response:
    apk = Path("/app/frontend/selfeng.apk")
    if not apk.is_file():
        return JSONResponse(status_code=404, content={"detail": "APK not found"})
    return FileResponse(
        apk,
        media_type="application/vnd.android.package-archive",
        filename="selfeng.apk",
    )


@app.api_route("/", methods=["GET", "HEAD"], include_in_schema=False)
async def home() -> Response:
    return _serve_spa("")


@app.api_route("/{path:path}", methods=["GET", "HEAD"], include_in_schema=False)
async def spa_path(path: str) -> Response:
    if path.split('/', 1)[0] == 'api':
        return JSONResponse(status_code=404, content={"detail": "Not Found"})
    return _serve_spa(path)

if _web_ready:
    logger.info("React SPA ulandi: %s -> /", _web_dist)
else:
    logger.error(
        "SPA topilmadi: %s mavjud emas — sahifalar 503 qaytaradi. "
        "Dockerfile uni /web_dist ga ko'chirishi kerak edi.",
        _web_index,
    )
