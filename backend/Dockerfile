# =============================================================================
#  Backend obrazi — FastAPI + Whisper (faster-whisper) + edge-tts
# =============================================================================
FROM python:3.11-slim

# - PYTHONUNBUFFERED: loglar darhol chiqadi (docker logs uchun muhim)
# - PYTHONDONTWRITEBYTECODE: keraksiz .pyc fayllar yozilmaydi
# - PIP_NO_CACHE_DIR: obraz hajmini kichraytiradi
ENV PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1

WORKDIR /app

# curl — healthcheck uchun. Boshqa og'ir paket shart emas:
# faster-whisper audio dekodlashni o'zi bilan keladigan PyAV (ffmpeg libs)
# orqali bajaradi, shuning uchun tizim ffmpeg'i talab qilinmaydi.
RUN apt-get update \
    && apt-get install -y --no-install-recommends curl \
    && rm -rf /var/lib/apt/lists/*

# Avval faqat requirements — Docker layer keshi ishlashi uchun.
# (Kod o'zgarsa, qayta pip install bo'lmaydi.)
COPY requirements.txt .
RUN pip install -r requirements.txt

# Keyin kod.
COPY . .

# SQLite bazasi, audio fayllar va TTS keshi shu yerda saqlanadi
# (docker-compose'da ./data ga bog'langan).
RUN mkdir -p /app/data/media /app/data/tts_cache

EXPOSE 8000

# --host 0.0.0.0 — konteyner tashqarisidan ulanishingiz uchun shart.
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000"]
