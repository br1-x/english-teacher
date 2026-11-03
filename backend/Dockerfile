# =============================================================================
#  1-bosqich — React SPA yig'ish (node)
#  Natija keyingi bosqichga /web_dist sifatida ko'chiriladi.
# =============================================================================
FROM node:22-alpine AS web-builder

WORKDIR /web

# Avval faqat manifest — kod o'zgarganda npm qatlami keshda qoladi.
COPY web/package.json ./

# package-lock.json hali commit qilinmagan bo'lsa `npm ci` ishlamaydi
# (u qulf faylini talab qiladi). Shuning uchun shartli: qulf paydo
# bo'lgach avtomatik ravishda takrorlanadigan `npm ci` ga o'tadi.
COPY web/package-lock.json* ./
RUN if [ -f package-lock.json ]; then npm ci; else npm install; fi

COPY web/ ./
RUN npm run build


# =============================================================================
#  2-bosqich — Backend obrazi: FastAPI + Whisper (faster-whisper) + edge-tts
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
COPY backend/requirements.txt .
RUN pip install -r requirements.txt

# Semantik rasm qidiruvining yengil CPU bog‘liqliklari alohida keshlanadi.
COPY backend/requirements-images.txt .
RUN pip install -r requirements-images.txt

# Keyin kod. Build konteksti endi reponing ILDIZI (docker-compose.yml ga
# qarang) — chunki node bosqichi web/ ni ham ko'rishi kerak.
COPY backend/ .
COPY third_party/ /usr/share/easy-vocabulary/third_party/

# SPA'ni /web_dist ga joylashtiramiz — /app dan TASHQARIDA.
# Sabab: docker-compose `./backend:/app` ni bind-mount qiladi va u
# /app/web_dist ni ko'rinmas qilib qo'yardi (mount obrazdagi hamma
# narsani yashirib turadi). config.py dagi web_dist_dir ham shunga mos.
COPY --from=web-builder /web/dist /web_dist

# SQLite bazasi, audio fayllar va TTS keshi shu yerda saqlanadi
# (docker-compose'da ./data ga bog'langan).
RUN mkdir -p /app/data/media /app/data/tts_cache

EXPOSE 8000

# --host 0.0.0.0 — konteyner tashqarisidan ulanishingiz uchun shart.
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000"]
