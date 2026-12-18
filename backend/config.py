"""
Markazlashtirilgan konfiguratsiya.

Barcha sozlamalar muhit o'zgaruvchilaridan (environment) yoki `.env` faylidan
o'qiladi. Kod ichida hech qayerda "sehrli raqam" qolmasligi uchun — barcha
tunable qiymatlar shu yerda.

Ishlatilishi:
    from config import settings
    print(settings.ollama_model)
"""

from __future__ import annotations

from functools import lru_cache
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Ilova sozlamalari. Har bir maydon ENV o'zgaruvchisi orqali almashadi."""

    model_config = SettingsConfigDict(
        env_file=(".env", "../.env"),
        env_file_encoding="utf-8",
        extra="ignore",  # .env dagi notanish kalitlar xato bermasin
        case_sensitive=False,
    )

    # ------------------------------------------------------------------ Ilova
    app_name: str = "SelfENG — Local AI English Tutor"
    app_version: str = "0.3.0"
    student_name: str = "O‘quvchi"  # AI shu ism bilan murojaat qiladi
    # Boshlang'ich daraja (yangi o'quvchi yaratilganda ishlatiladi).
    student_level: str = "A1"
    log_level: str = "INFO"
    vocabulary_image_min_similarity: float = 0.23
    # Suratdan so'zlar (lokal tesseract OCR). Sukut: o'chiq; backend image'da tesseract yo'q.
    photo_words_enabled: bool = False

    # ------------------------------------------------------------- LLM Provayder
    # "groq", "mistral", "openrouter", "dahl", "intern" yoki "ollama".
    llm_provider: str = "groq"
    # Used when the main provider fails or rate-limits (e.g. "groq"); empty = off.
    llm_fallback_provider: str = ""
    groq_api_key: str = ""
    groq_model: str = "qwen/qwen3.8-27b"
    groq_base_url: str = "https://api.groq.com/openai/v1"
    mistral_api_key: str = ""
    mistral_model: str = "mistral-large-2512"
    mistral_base_url: str = "https://api.mistral.ai/v1"
    openrouter_api_key: str = ""
    openrouter_model: str = "openrouter/free"
    openrouter_base_url: str = "https://openrouter.ai/api/v1"
    dahl_api_key: str = ""
    dahl_model: str = "MiniMaxAI/MiniMax-M2.7"
    dahl_base_url: str = "https://inference.dahl.global/v1"
    intern_api_key: str = ""
    intern_model: str = "deepseek-v4.1-flash-1017"
    intern_base_url: str = "https://discovery-api.intern-ai.org.cn/v1"
    intern_thinking_enabled: bool = False

    # ----------------------------------------------------------------- Ollama
    ollama_base_url: str = "http://ollama:11434"
    ollama_model: str = "qwen2.5:7b-instruct"
    # 7B model CPU'da sekin javob beradi — timeout saxiy bo'lsin.
    ollama_timeout: float = 300.0
    ollama_temperature: float = 0.6
    ollama_num_ctx: int = 8192
    ollama_keep_alive: str = "30m"
    # Ilova ishga tushganda model yo'q bo'lsa, avtomatik yuklab olish.
    auto_pull_model: bool = False
    # LLM'ga yuboriladigan suhbat tarixi uzunligi (xabar soni).
    # Kattaroq = ko'proq kontekst, lekin sekinroq va ko'proq token.
    history_limit: int = 16

    @property
    def active_model(self) -> str:
        """Hozirgi faol model nomi (provayderga qarab)."""
        if self.llm_provider.lower() == "intern":
            return self.intern_model
        if self.llm_provider.lower() == "dahl":
            return self.dahl_model
        if self.llm_provider.lower() == "openrouter":
            return self.openrouter_model
        if self.llm_provider.lower() == "mistral":
            return self.mistral_model
        if self.llm_provider.lower() == "groq":
            return self.groq_model
        return self.ollama_model

    # ---------------------------------------------------------------- Whisper
    whisper_model: str = "small"
    whisper_device: str = "cpu"
    whisper_compute_type: str = "int8"
    # Bo'sh qiymat = tilni avtomatik aniqlash.
    whisper_language: str | None = None
    # Speech-to-text backend: "groq" (hosted Whisper via GROQ_API_KEY, falls back to the local
    # model on errors or rate limits) or "local" (faster-whisper in this container only).
    stt_provider: str = "groq"
    groq_stt_model: str = "whisper-large-v3-turbo"
    groq_stt_timeout: float = 60.0

    # ---------------------------------------------------------------- edge-tts
    tts_voice_uz: str = "uz-UZ-SardorNeural"
    tts_voice_en: str = "en-GB-SoniaNeural"

    # ------------------------------------------- Kontent (scraper, Phase 2.1-2.3)
    # Saytga murojaat qilganda o'zimizni tanishtiramiz. Yashirin scraper
    # sayt egalari uchun muammo va bloklanishga olib keladi — shuning uchun
    # User-Agent aniq va aloqa manzili ko'rsatilgan bo'lishi kerak.
    content_user_agent: str = (
        "SelfENG/0.4 (shaxsiy ta'lim loyihasi; "
        "bitta o'quvchi uchun IELTS repetitori)"
    )
    # >= 1 so'rov/sekund: ketma-ket so'rovlar orasidagi eng qisqa pauza.
    content_min_request_interval: float = 1.0
    content_timeout: float = 30.0
    vocabulary_image_user_agent: str = "SelfENG/0.4 (educational app)"
    # Keshdagi maqola shu kundan keyin eskirgan hisoblanadi.
    content_cache_ttl_days: int = 30
    # Ajratilgan matn bundan qisqa bo'lsa — extraction muvaffaqiyatsiz
    # hisoblanadi va keyingi qatlamga (trafilatura) o'tamiz.
    content_min_body_chars: int = 400
    # Reading mashqi uchun eng kam so'z soni. `content_min_body_chars` dan
    # FARQLI maqsad: u "ajratish ishladimi?" ni, bu esa "bu haqiqatan
    # READING MATNIMI?" ni tekshiradi. IELTS matni ~700-900 soz; 179 so'zlik
    # "Answer Key" sahifasi birinchisidan o'tib ketgan edi (jonli tekshiruv).
    content_min_passage_words: int = 250

    # ------------------------------------------------------------------ Yo'llar
    data_dir: Path = Path("/app/data")
    media_dir: Path = Path("/app/data/media")
    tts_cache_dir: Path = Path("/app/data/tts_cache")
    # Yuklab olingan sahifalarning xom (raw) nusxasi. Maqsad — matnni qayta
    # ajratish uchun saytga qayta murojaat qilmaslik (2.3 "cache-first").
    content_cache_dir: Path = Path("/app/data/content_cache")
    # React SPA'ning yig'ilgan nusxasi (Phase 0.4 dan boshlab).
    # DIQQAT: ataylab /app dan TASHQARIDA — docker-compose `./backend:/app` ni
    # bind-mount qiladi va u /app/web_dist ni ko'rinmas qilib qo'yardi.
    # Dockerfile SPA'ni shu yerga ko'chiradi.
    web_dist_dir: Path = Path("/web_dist")

    # ------------------------------------------------------------------- Baza
    # 4 ta slash: SQLAlchemy sintaksisi + absolyut yo'l (/app/data/tutor.db).
    database_url: str = "sqlite+aiosqlite:////app/data/tutor.db"

    # ------------------------------------------------------------------- CORS
    # Vergul bilan ajratilgan ro'yxat. "*" — hammasi (lokal ishlatish uchun OK).
    cors_origins: str = ""
    auth_cookie_secure: bool = False  # Set true behind HTTPS.
    auth_session_days: int = 7
    # Tests and local setups may keep the web form; production signs up through the Telegram bot.
    web_registration: bool = True

    # --------------------------------------------------------------- Telegram
    # @selfengapp: sign-up (channel subscription + own Uzbek phone), /reset and the hidden admin /status.
    # The bot polls only when the token is set; run a single backend worker.
    telegram_bot_token: str = ""
    telegram_bot_username: str = "selfengapp"
    telegram_channel: str = "@IELTSwithSelf"
    # Comma separated Telegram user/chat IDs allowed to use /status.
    telegram_admin_ids: str = ""
    public_site_url: str = "https://selfeng.app"
    # Bot growth scheduler (services/bot_growth.py); it runs only together with the bot (token set).
    # Private messages: evening reminder (Tashkent hour) and the Sunday weekly report. Opt-out: /eslatma.
    telegram_reminders_enabled: bool = True
    telegram_weekly_report_enabled: bool = True
    telegram_reminder_hour: int = 19
    # Channel posts stay OFF unless enabled on the server (the bot must be a channel admin).
    telegram_channel_word_enabled: bool = False
    telegram_channel_word_hour: int = 8
    telegram_channel_top_enabled: bool = False
    telegram_channel_top_hour: int = 10
    # XP both learners get once the invited friend has studied on this many distinct days.
    referral_reward_xp: int = 100
    referral_active_days: int = 7

    # ------------------------------------------------------------------ Admin
    # Vergul bilan ajratilgan email ro'yxati. Bu email bilan tizimga kirgan
    # foydalanuvchilar is_admin=True bilan avtomatik belgilanmaydi —
    # admin belgisi ADMIN_EMAILS ro'yxati YOKI is_admin=True ustuniga qarab
    # tekshiriladi. ADMIN_EMAILS faqat is_admin ustunisiz ishlash uchun
    # zaxira variant (masalan: birinchi ishga tushirishda).
    admin_emails: str = ""

    @property
    def admin_email_list(self) -> list[str]:
        """Kichik harflarga o'girilgan admin email ro'yxati."""
        return [e.strip().lower() for e in self.admin_emails.split(",") if e.strip()]

    # ====================================================================
    #  Hisoblanadigan (computed) maydonlar
    # ====================================================================

    @property
    def cors_origin_list(self) -> list[str]:
        """CORS uchun ro'yxat ko'rinishi."""
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]

    @property
    def language_hint(self) -> str | None:
        """Whisper uchun til kodi. Bo'sh string -> None (avto-aniqlash)."""
        value = (self.whisper_language or "").strip()
        return value or None

    def ensure_directories(self) -> None:
        """Kerakli papkalar mavjudligini kafolatlaydi (idempotent)."""
        for path in (
            self.data_dir,
            self.media_dir,
            self.tts_cache_dir,
            self.content_cache_dir,
        ):
            path.mkdir(parents=True, exist_ok=True)


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    """Sozlamalarni bir marta o'qib, keshlab qaytaradi."""
    return Settings()


# Modul darajasidagi qulaylik uchun yagona nusxa.
settings = get_settings()
