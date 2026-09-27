# 🎓 Easy Vocabulary — Local AI English Tutor

> **Doniyor** uchun shaxsiy IELTS repetitori. To'liq lokal ishlaydi, ma'lumotlar
> hech qayerga ketmaydi. Maqsad: **Band 7+**.

---

## Holat (Steps)

| # | Bosqich | Holat |
|---|---------|-------|
| 1 | Loyiha strukturasi + Docker Compose | ✅ Tayyor |
| 2 | Backend: FastAPI + Ollama + STT/TTS | ✅ Tayyor |
| 3 | Baza sxemasi (`models.py`) + taraqqiyot API | ✅ Tayyor |
| 4 | System Prompt (to'liq versiya) | ✅ Tayyor |
| 5 | Frontend (`index.html`, `app.js`) | ✅ Tayyor |

---

## Tez boshlash

```bash
# 1) Sozlamalar
cp .env.example .env

# 2) Konteynerlarni ko'tarish
docker compose up -d --build

# 3) Modelni yuklab olish (~4.7 GB, bir marta)
docker compose exec ollama ollama pull qwen2.5:7b-instruct

# 4) Ochish
#    http://localhost:8000        <- UI
#    http://localhost:8000/docs   <- interaktiv API hujjati
```

> **Birinchi ishga tushirish sekin.** Whisper modeli (~500 MB) va LLM (~4.7 GB)
> yuklab olinadi. Keyingi safar tez ishga tushadi.

---

## Arxitektura

```
┌──────────────────────────────────────────────────────────────┐
│  Brauzer  (HTML + Tailwind + Vanilla JS)                     │
└───────────────────────────┬──────────────────────────────────┘
                            │  HTTP / NDJSON stream
┌───────────────────────────▼──────────────────────────────────┐
│  FastAPI  (backend)                                          │
│                                                              │
│   /api/ai/…     ──►  ollama_client  ──►  Ollama REST API     │
│   /api/voice/stt ──►  faster-whisper (Whisper, lokal)        │
│   /api/voice/tts ──►  edge-tts       (Microsoft bulut)       │
│                                                              │
│   prompts/system_prompt.py  ──►  repetitor "miyasi"          │
│   schemas.py                ──►  API shartnomasi             │
└───────────────────────────┬──────────────────────────────────┘
                            │
        ┌───────────────────┴───────────────────┐
        ▼                                       ▼
   Ollama (qwen2.5:7b-instruct)          SQLite (Step 3)
   Docker volume: ev_ollama_models       ./data/tutor.db
```

### Fayl strukturasi

```
easy-vocablary/
├── docker-compose.yml          # Ollama + backend
├── .env.example                # Sozlamalar namunasi
│
├── backend/
│   ├── Dockerfile
│   ├── requirements.txt
│   ├── main.py                 # FastAPI ilovasi, lifespan, health
│   ├── config.py               # Barcha sozlamalar (pydantic-settings)
│   ├── schemas.py              # API kirish/chiqish shartnomalari
│   ├── database.py             # SQLite (async, WAL rejimi)
│   ├── models.py               # 8 jadval (SQLAlchemy 2.0)
│   ├── crud.py                 # Barcha baza amallari + SRS + tahlil
│   ├── deps.py                 # get_current_user
│   │
│   ├── services/
│   │   ├── ollama_client.py    # Ollama async klient (chat/generate/pull)
│   │   ├── stt.py              # faster-whisper (nutq -> matn)
│   │   └── tts.py              # edge-tts (matn -> ovoz) + kesh
│   │
│   ├── routers/
│   │   ├── ai.py               # /api/ai — suhbat, test, system-prompt
│   │   ├── voice.py            # /api/voice — STT, TTS
│   │   └── progress.py         # /api/progress — taraqqiyot, lug'at, reja
│   │
│   └── prompts/
│       └── system_prompt.py    # Repetitor prompti + JSON stream parser
│
├── frontend/
│   ├── index.html              # Tuzilma, Tailwind konfiguratsiyasi, uslublar
│   └── app.js                  # Chat, test UI, ovoz, taraqqiyot paneli
│
└── data/                       # SQLite, audio, TTS kesh (git'ga tushmaydi)
```

---

## API

### `POST /api/ai/chat/stream` — repetitor bilan suhbat

**So'rov:**
```json
{
  "messages": [{"role": "user", "content": "Present Perfect ni tushuntir"}],
  "level": "B2",
  "weak_areas": ["articles", "prepositions"]
}
```

**Javob** — NDJSON oqimi (har qatorda bitta JSON):

```json
{"type": "start", "model": "qwen2.5:7b-instruct"}
{"type": "text",  "delta": "Salom, Doniyor! "}
{"type": "text",  "delta": "Present Perfect — ..."}
{"type": "test",  "data": {"type": "quiz", "questions": [...]}}
{"type": "done",  "text": "<to'liq matn>"}
{"type": "error", "message": "..."}
```

Frontend `type` maydoniga qarab ish tutadi:
- `text` → chat oynasiga harfma-harf qo'shadi
- `test` → interaktiv test UI'ni chizadi (radio / drag-drop / fill-blank)
- `error` → ogohlantirish ko'rsatadi

### Boshqa endpointlar

| Metod | Yo'l | Vazifasi |
|-------|------|----------|
| `POST` | `/api/ai/chat` | Oqimsiz suhbat (test/CLI uchun) |
| `GET` | `/api/ai/health` | Ollama holati + model bormi |
| `GET` | `/api/ai/models` | Modellar ro'yxati |
| `POST` | `/api/ai/models/pull` | Modelni yuklab olish (progress oqimi) |
| `GET` | `/api/ai/system-prompt` | AI olayotgan tayyor promptni ko'rish (debug) |
| `POST` | `/api/voice/stt` | Audio → matn (multipart) |
| `POST` | `/api/voice/tts` | Matn → MP3 |
| `GET` | `/api/voice/voices` | Mavjud ovozlar |
| `DELETE` | `/api/voice/tts/cache` | Ovoz keshini tozalash |
| `GET` | `/api/health` | Umumiy tizim holati |

### Taraqqiyot API (`/api/progress`)

| Metod | Yo'l | Vazifasi |
|-------|------|----------|
| `GET` | `/summary` | Dashboard: band, streak, statistika |
| `GET` | `/skills` | Ko'nikmalar bo'yicha aniqlik % |
| `GET` | `/weak-areas` | Zaif tomonlar (hisoblangan) |
| `GET` | `/context` | AI ko'radigan to'liq kontekst |
| `GET` | `/tests` | Testlar tarixi |
| `POST` | `/tests` | Test natijasini saqlash |
| `GET` | `/mistakes` | Xatolar jurnali |
| `GET` | `/vocabulary` | Lug'at banki |
| `GET` | `/vocabulary/due` | Takrorlash kerak bo'lgan so'zlar |
| `POST` | `/vocabulary` | So'z qo'shish |
| `POST` | `/vocabulary/{id}/review` | SRS takrorlash (quality 0-5) |
| `GET` | `/plan` | 10 kunlik reja |
| `POST` | `/plan/{day}/complete` | Kunni yakunlash |
| `GET` | `/conversations` | Oldingi darslar |
| `GET` | `/conversations/{id}` | Suhbat tarixini tiklash |

---

## Test JSON shartnomasi

Model testni **markerlar orasida** chiqaradi — shunda uni oddiy matndan
ishonchli ajratish mumkin:

```
[[TEST]]
{
  "type": "quiz",
  "title": "Present Perfect Practice",
  "skill": "grammar",
  "difficulty": "B2",
  "questions": [
    {
      "id": 1,
      "kind": "multiple_choice",
      "prompt": "She has been living here ___ 2019.",
      "options": ["for", "since", "from", "during"],
      "answer": "since",
      "explanation_uz": "'since' — aniq vaqt nuqtasidan boshlab."
    },
    {
      "id": 2,
      "kind": "fill_blank",
      "prompt": "I ___ (go) to London last summer.",
      "answer": "went",
      "explanation_uz": "Aniq o'tgan vaqt -> Past Simple."
    },
    {
      "id": 3,
      "kind": "drag_drop",
      "prompt": "Match each word with its meaning.",
      "items":   [{"id": "i1", "text": "ubiquitous"},
                  {"id": "i2", "text": "meticulous"}],
      "targets": [{"id": "t1", "label": "very careful and precise"},
                  {"id": "t2", "label": "found everywhere"}],
      "answer":  {"i1": "t2", "i2": "t1"},
      "explanation_uz": "'ubiquitous' — hamma joyda uchraydigan."
    }
  ]
}
[[/TEST]]
```

**`kind` turlari:**

| kind | UI komponenti | `answer` formati |
|------|---------------|------------------|
| `multiple_choice` | Radio tugmalar | `"since"` (option matni) |
| `fill_blank` | Matn maydoni | `"went"` |
| `drag_drop` | Sudrab tashlash | `{"i1": "t2"}` (item → target) |
| `true_false` | T/F tugmalari | `true` yoki `false` |
| `short_answer` | Textarea | kalit so'zlar ro'yxati |

**Nega `[[TEST]]` marker, ```json kod bloki emas?**
Model ```json bloklarini oddiy tushuntirish maqsadida ham ishlatadi — ularni
ajratib bo'lmaydi. `[[TEST]]` esa noyob, shuning uchun ishonchli.
Backend buzilgan JSON'ni avtomatik tuzatishga ham urinadi
(`prompts/system_prompt.py` → `_repair_json`).

---

## Frontend

Ikkita fayl, hech qanday build qadamisiz: `index.html` (tuzilma) +
`app.js` (mantiq). Tailwind Play CDN orqali ulanadi.

### Ekran tuzilishi

```
┌────────────────────────────────────────────────────────────┐
│ 🎓 Easy Vocabulary   Salom, Doniyor [B1] [5.5→7.0]  ● Tayyor│
├──────────────┬─────────────────────────────────────────────┤
│ TARAQQIYOT   │  ┌──────────────┬────────────────────────┐  │
│  7  3  42    │  │ O'qish matni │  Chat                  │  │
│  kun test so'z│  │ (co-pilot)   │  ┌──────────────────┐  │  │
│              │  │              │  │ AI javobi        │  │  │
│ KO'NIKMALAR  │  │  The Decline │  └──────────────────┘  │  │
│  ▓▓▓░░ 62%   │  │  of Urban    │  ┌──────────────────┐  │  │
│              │  │  Bees...     │  │ 📝 Test          │  │  │
│ INTENSIV REJA│  │              │  │  ○ since         │  │  │
│  ✅ 1-kun    │  │              │  │  ○ for           │  │  │
│  ▶️ 2-kun    │  │              │  │  [Tekshirish]    │  │  │
│              │  └──────────────┴──└──────────────────┘──┘  │
│ ZAIF TOMONLAR│  [🎤] [Xabar yozing…            ] [➤]       │
└──────────────┴─────────────────────────────────────────────┘
```

### Test qanday chiziladi

Frontend JSON'ni **parse qilmaydi** — backend uni ajratib, alohida
`{"type":"test"}` hodisasi sifatida yuboradi. Frontend faqat `kind`
maydoniga qarab komponent tanlaydi:

| `kind` | JS funksiya | Ko'rinish |
|--------|-------------|-----------|
| `multiple_choice` | `renderMultipleChoice` | Radio tugmalar (A/B/C/D) |
| `fill_blank` | `renderFillBlank` | Bitta qatorli maydon |
| `true_false` | `renderTrueFalse` | ✓ / ✗ tugmalari |
| `short_answer` | `renderShortAnswer` | Ko'p qatorli maydon |
| `drag_drop` | `renderDragDrop` | Sudrash **yoki** bosish |

> **Nega drag&drop'da bosish ham bor?** HTML5 `dragstart` hodisalari
> telefon brauzerlarida ishlamaydi. Shuning uchun so'zni bosib tanlab,
> keyin ma'no ustiga bosish ham mumkin — ikkala usul bir xil ishlaydi.

Baholash ikki bosqichda: **darhol** brauzerda (o'quvchi shu zahoti
✓/✗ va izohni ko'radi), so'ng `/api/progress/tests` ga yuborilib
bazaga yoziladi va ko'nikma statistikasi yangilanadi.

Tekshirish mantig'i ikki tomonda **bir xil** (`app.js` → `checkAnswer`,
`crud.py` → `check_answer`) — shu sababli ekrandagi natija bilan
bazadagi natija hech qachon ajralib ketmaydi.

### Ovoz

- **Gapirish** — mikrofon tugmasi → `MediaRecorder` → `webm/opus` →
  `POST /api/voice/stt` → matn chatga yuboriladi
- **Tinglash** — har bir AI javobidagi «🔊 Tinglash» → `POST /api/voice/tts`
  → MP3 ijro etiladi (natija brauzerda keshlanadi)
- Til avtomatik aniqlanadi (o'zbekcha so'z belgilariga qarab), shunga
  mos ovoz tanlanadi. O'zgartirish: `app.js` → `CONFIG.voiceUz` / `voiceEn`

> Mikrofon faqat `localhost` yoki HTTPS'da ishlaydi — bu brauzer
> xavfsizlik talabi, ilova sozlamasi emas.

### Reading Co-pilot

«Reading co-pilot ochish» tugmasi chap panelni ochadi. Uchta tayyor
IELTS matni bor (internetsiz ishlaydi), yoki o'z matningizni
qo'yishingiz mumkin. Matn ochiq turganda har bir xabar AI'ga
`extra_context` sifatida yuboriladi — AI matnni ko'rib turadi va
qiyin so'zlarni shu kontekstda tushuntiradi.

---

## Ma'lumotlar bazasi (SQLite)

```
users ─────┬──► conversations ──► messages
           │
           ├──► test_results ──► test_answers
           │
           ├──► vocabulary          (SRS / oraliq takrorlash)
           ├──► skill_stats         (zaif tomonlarni kuzatish)
           └──► study_plan          (10 kunlik intensiv reja)
```

**Dizayn qarorlari:**

- **"Zaif tomonlar" alohida jadval emas** — `skill_stats.accuracy` dan
  hisoblanadi. Ma'lumot ikki joyda saqlansa, ular vaqt o'tib ajralib ketadi.
- **Xatolar jurnali ham alohida jadval emas** — `test_answers` dan
  `is_correct = 0` bo'yicha olinadi.
- **WAL rejimi** — chat oqimi ketayotganda progress yozilishiga imkon beradi.
  Busiz "database is locked" xatolari chiqardi.
- **`PRAGMA foreign_keys=ON`** — SQLite'da bu STANDART bo'yicha o'chiq.
  Yoqmasak, `ON DELETE CASCADE` ishlamaydi.

**Interval takrorlash (SRS):** `vocabulary` jadvali SM-2 algoritmining
yengillashtirilgan variantidan foydalanadi. Har so'zning `ease`
(qiyinlik koeffitsienti), `interval_days` va `due_at` maydonlari bor.
Doniyor so'zni qanchalik oson eslasa — keyingi takrorlash shunchalik
uzoq kelajakka suriladi (1 → 3 → ~7 → ~17 kun...). Bu uning
"advanced vocabulary retention" zaif tomoniga qaratilgan.

**Moslashuvchan qiyinlik:** `skill_stats.current_difficulty` ketma-ket
3 marta 85%+ natijadan keyin oshadi (B1 → B2), 50% dan past natijadan
keyin tushadi. Shunday qilib mashqlar doim kuchsiz zonada qoladi —
o'rganish eng samarali bo'lgan joyda.

---

## System Prompt arxitekturasi

Prompt uch qatlamdan yig'iladi (`prompts/system_prompt.py`):

| Qatlam | Mazmuni | O'zgaradimi |
|--------|---------|-------------|
| **[1] Statik yadro** | Rol, til siyosati, o'qitish metodikasi, test shartnomasi | Yo'q |
| **[2] O'quvchi profili** | Doniyor: B1, maqsad Band 7+, zaif tomonlari | Kamdan-kam |
| **[3] Dinamik holat** | Bugungi reja, statistika, takrorlash so'zlari, oxirgi testlar | Har so'rovda |

**Nega uch qatlam?** Birinchi qatlam o'zgarmas — Ollama uni keshda
saqlashi mumkin (tezroq). Uchinchi qatlam har safar yangi — shuning uchun
AI har darsni Doniyorning HOZIRGI holatidan boshlaydi, noldan emas.

**Zaif tomonlarga qaratilgan maxsus ko'rsatmalar** — prompt shunchaki
"speaking fluency zaif" deb aytmaydi, balki aniq harakat beradi:

```
SPEAKING FLUENCY — ravonlik yetishmaydi.
    → Uzun javob talab qil: 'Kamida 3 ta gapda aytib ber'.
    → To'xtab qolsa — 'Davom et, men eshityapman' deb undash.
    → Grammatikani vaqtincha chetga sur, ravonlikka ustuvorlik ber.
```

**Promptni ko'rish:** `GET /api/ai/system-prompt` — AI aslida nima
o'qiyotganini va Doniyorning qanday ma'lumotlari tushayotganini
tekshirish mumkin.

---

## Ovoz (Voice)

### STT — `faster-whisper`
- Lokal, internetsiz ishlaydi
- Audio dekodlash PyAV orqali → tizim `ffmpeg`i **shart emas**
- Brauzer `MediaRecorder` beradigan `webm/opus`ni to'g'ridan-to'g'ri o'qiydi

Aniqlikni oshirish uchun `.env` da:
```bash
WHISPER_MODEL=medium        # ancha aniq, CPU'da ~3x sekin
WHISPER_COMPUTE_TYPE=float32  # yana biroz aniqroq
```

### TTS — `edge-tts`

> ⚠️ **Muhim:** `edge-tts` **to'liq lokal emas** — u Microsoft'ning bepul bulut
> endpoint'iga murojaat qiladi. API kalit kerak emas, lekin **internet kerak**.
> O'zbek ovozi (`uz-UZ-SardorNeural`) borligi uchun tanlandi.

Natijalar `data/tts_cache/` da keshlanadi — bir xil matn qayta so'ralsa,
bulutga murojaat qilinmaydi.

**100% offline kerak bo'lsa:** `services/tts.py` dagi `synthesize()` ni
`piper-tts` bilan almashtiring. Qolgan kod o'zgarmaydi.

---

## Foydali buyruqlar

```bash
# Loglarni kuzatish
docker compose logs -f backend

# Ollama'dagi modellar
docker compose exec ollama ollama list

# Backend konteyneriga kirish
docker compose exec backend bash

# TTS keshini tozalash
curl -X DELETE http://localhost:8000/api/voice/tts/cache

# Suhbatni sinash (CLI)
curl -X POST http://localhost:8000/api/ai/chat \
  -H 'Content-Type: application/json' \
  -d '{"messages":[{"role":"user","content":"Present Perfect nima?"}]}'
```

### GPU (NVIDIA) ishlatish

`docker-compose.yml` dagi `ollama` servisida `deploy:` bloki izohga olingan.
Uni oching va qayta ishga tushiring:

```bash
docker compose up -d
docker compose exec ollama nvidia-smi   # GPU ko'rinyaptimi?
```

---

## Muammolar va yechimlar

| Muammo | Yechim |
|--------|--------|
| `Ollama serveriga ulanib bo'lmadi` | `docker compose ps` — ollama `healthy`mi? |
| Model topilmadi | `docker compose exec ollama ollama pull qwen2.5:7b-instruct` |
| Ovoz yaratilmadi | `edge-tts` internet talab qiladi — ulanishni tekshiring |
| Whisper juda sekin | `WHISPER_MODEL=base` yoki `WHISPER_COMPUTE_TYPE=int8` |
| RAM yetmayapti | `WHISPER_MODEL=tiny`, `OLLAMA_MAX_LOADED_MODELS=1` |
| Javoblar juda sekin (CPU) | GPU blokini oching yoki kichikroq model: `qwen2.5:3b-instruct` |

---

## Litsenziya

Shaxsiy ta'lim loyihasi.
