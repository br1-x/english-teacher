"""
Easy Vocabulary — Local AI English Tutor
=========================================

FastAPI ilovasining kirish nuqtasi.

Vazifalari:
  1. API routerlarini ulash (/api/ai, /api/voice)
  2. Frontend statik fayllarini tarqatish (Step 5'da to'ldiriladi)
  3. Ollama va Whisper'ni ishga tushirishda tayyorlash (warm-up)
  4. Health-check — tizim holatini bitta joyda ko'rsatish

Ishga tushirish (lokal):
    uvicorn main:app --reload --port 8000

Ishga tushirish (Docker):
    docker compose up -d --build
"""

from __future__ import annotations

import asyncio
import logging
from contextlib import asynccontextmanager
from collections.abc import AsyncIterator
from typing import Any

from fastapi import FastAPI, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import (
    FileResponse,
    HTMLResponse,
    JSONResponse,
    PlainTextResponse,
)
from fastapi.staticfiles import StaticFiles
from sqlalchemy import text

from config import settings
from database import SessionLocal, dispose_db, init_db
from routers import ai as ai_router
from routers import coach as coach_router
from routers import content as content_router
from routers import onboarding as onboarding_router
from routers import progress as progress_router
from routers import voice as voice_router
from routers import voice_ws as voice_ws_router
from routers import writing as writing_router
from routers import grammar as grammar_router
from services import stt
from services.ollama_client import ollama

# =============================================================================
#  Logging
# =============================================================================
logging.basicConfig(
    level=getattr(logging, settings.log_level.upper(), logging.INFO),
    format="%(asctime)s | %(levelname)-8s | %(name)s | %(message)s",
    datefmt="%H:%M:%S",
)
logger = logging.getLogger("easy_vocabulary")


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
    ]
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
    allow_origins=settings.cors_origin_list,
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
        content={"detail": f"Ichki xato: {type(exc).__name__}: {exc}"},
    )


# --- Routerlar ---
app.include_router(ai_router.router)
app.include_router(voice_router.router)
app.include_router(progress_router.router)
# Test paytida yordam (hint) — Reading/Listening uchun.
app.include_router(coach_router.router)
# Kontent (scraper + Reading/Listening generatsiyasi) — Phase 2.
app.include_router(content_router.router)
# Writing (vazifa matni + yozma ish tahlili) — Phase 3.1.
app.include_router(writing_router.router)
# Onboarding + diagnostika (birinchi ishga tushirish) — Phase 3.3.
app.include_router(onboarding_router.router)
app.include_router(grammar_router.router)
# Ovozli WebSocket (/ws/voice) — alohida router, chunki REST emas.
app.include_router(voice_ws_router.router)


# =============================================================================
#  Health check
# =============================================================================


@app.get("/api/health", tags=["system"], summary="Tizim holati")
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
    except Exception as exc:  # noqa: BLE001
        db_error = f"{type(exc).__name__}: {exc}"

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
#  React SPA (Phase 0.4) — /app ostida
# =============================================================================
#  Eski UI ("/") bilan YONMA-YON ishlaydi. Phase 4'da modullar birma-bir
#  ko'chiriladi va eski UI o'chiriladi. Hech qachon "big-bang" almashtirish.

_web_dist = settings.web_dist_dir
_web_root = _web_dist.resolve()
_web_index = _web_dist / "index.html"
_web_ready = _web_index.exists()


def _serve_spa(path: str) -> Response:
    """
    Statik faylni yoki (topilmasa) index.html'ni qaytaradi.

    Ikkinchi holat React Router uchun shart: /app/reading kabi klient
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
        if candidate.is_relative_to(_web_root) and candidate.is_file():
            # Vite fayl nomlariga hash qo'yadi (app-a1b2c3.js) — ularni
            # abadiy keshlash xavfsiz. Qolganlari (favicon va h.k.) yo'q.
            cache = (
                "public, max-age=31536000, immutable"
                if path.startswith("assets/")
                else "no-cache"
            )
            return FileResponse(candidate, headers={"Cache-Control": cache})

    # index.html keshlanmasin — aks holda yangi build ko'rinmay qoladi.
    return FileResponse(_web_index, headers={"Cache-Control": "no-cache"})


# Ikkita alohida yo'l: bitta umumiy funksiyada `path` ni standart qiymat
# bilan qoldirsak, FastAPI uni /app uchun *query parametri* deb hisoblab,
# `?path=...` orqali chaqirishga yo'l qo'yardi.
#
# Yo'llar HAR DOIM ro'yxatga olinadi — SPA yig'ilmagan bo'lsa ham. Shunda
# xato tushunarli 503 bo'ladi, sirli 404 emas.
@app.get("/app/", include_in_schema=False)
async def spa_root() -> Response:
    return _serve_spa("")


@app.get("/app/{path:path}", include_in_schema=False)
async def spa_path(path: str) -> Response:
    return _serve_spa(path)


# /app (oxirgi slashsiz) -> 307 -> /app/  (Starlette redirect_slashes)

if _web_ready:
    logger.info("React SPA ulandi: %s -> /app", _web_dist)
else:
    logger.error(
        "SPA topilmadi: %s mavjud emas — /app 503 qaytaradi. "
        "Dockerfile uni /web_dist ga ko'chirishi kerak edi.",
        _web_index,
    )


# =============================================================================
#  Eski frontend (statik fayllar)
# =============================================================================
#  DIQQAT: bu blok ENG OXIRIDA turishi shart — aks holda "/" mount'i
#  /api/... yo'llarini "yutib" qo'yadi. FastAPI'da routerlar mount'dan
#  oldin tekshiriladi, shuning uchun tartib muhim.

_index_file = settings.frontend_dir / "index.html"

if _index_file.exists():
    # Step 5 bajarilgan — haqiqiy UI'ni tarqatamiz.
    app.mount(
        "/",
        StaticFiles(directory=str(settings.frontend_dir), html=True),
        name="frontend",
    )
    logger.info("Frontend ulandi: %s", settings.frontend_dir)
else:
    # Step 5 hali bajarilmagan — vaqtinchalik sahifa ko'rsatamiz.
    logger.warning(
        "index.html topilmadi (%s). Vaqtinchalik sahifa ko'rsatiladi.",
        _index_file,
    )

    @app.get("/", response_class=HTMLResponse, include_in_schema=False)
    async def placeholder() -> str:
        return f"""<!DOCTYPE html>
<html lang="uz">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>{settings.app_name}</title>
  <style>
    body {{
      margin: 0; min-height: 100vh; display: grid; place-items: center;
      background: #0f172a; color: #e2e8f0;
      font-family: ui-sans-serif, system-ui, -apple-system, sans-serif;
    }}
    .card {{
      max-width: 640px; padding: 2.5rem; border-radius: 1rem;
      background: #1e293b; border: 1px solid #334155;
    }}
    h1 {{ margin: 0 0 .5rem; font-size: 1.6rem; }}
    .muted {{ color: #94a3b8; }}
    code {{
      background: #0f172a; padding: .15rem .45rem; border-radius: .3rem;
      color: #7dd3fc; font-size: .9em;
    }}
    ul {{ line-height: 1.9; }}
    a {{ color: #7dd3fc; }}
  </style>
</head>
<body>
  <div class="card">
    <h1>🎓 {settings.app_name}</h1>
    <p class="muted">Backend ishlayapti. Frontend hali yaratilmagan (Step 5).</p>
    <p><strong>Salom, {settings.student_name}!</strong> Quyidagilarni tekshirib ko'ring:</p>
    <ul>
      <li><a href="/docs">/docs</a> — interaktiv API hujjati</li>
      <li><a href="/api/health">/api/health</a> — tizim holati</li>
      <li><a href="/api/ai/health">/api/ai/health</a> — Ollama holati</li>
      <li><a href="/api/voice/voices">/api/voice/voices</a> — mavjud ovozlar</li>
    </ul>
    <p class="muted">Model: <code>{settings.ollama_model}</code></p>
  </div>
</body>
</html>"""
