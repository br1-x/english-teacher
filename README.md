# 🎓 Easy Vocabulary — Local AI English Tutor

> Har kim o‘z kompyuterida ishga tushiradigan ingliz tili va IELTS o‘quv ilovasi.
> Birinchi kirishda ism, maqsad ball, kunlik vaqt va taxminiy A1–C1 darajasi
> so‘raladi. Profil va natijalar mahalliy SQLite bazasida saqlanadi.
>
> AI uchun Ollama, Groq yoki Mistral tanlanadi. Groq/Mistral ishlatilganda
> so‘rovlar tanlangan provayderga, talaffuz va listening audiosi uchun matn
> Microsoft TTS xizmatiga yuboriladi.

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

## Mistral AI ulash

Mistral chat, Writing, Reading va Vocabulary uchun bitta umumiy klient
orqali ishlaydi. `.env` faylida quyidagilarni sozlang:

```dotenv
LLM_PROVIDER=mistral
MISTRAL_API_KEY=
MISTRAL_MODEL=mistral-large-2512
MISTRAL_BASE_URL=https://api.mistral.ai/v1
```

`MISTRAL_API_KEY` maydoniga Mistral hisobingizdagi API kalitini yozing.
Large 3 (`mistral-large-2512`) rasmiy hujjatda 2026-10-31 dan eskirgan;
yangi Large 4 uchun `MISTRAL_MODEL=mistral-large-4` ishlatiladi.
Model hisobingizda mavjudligini tekshiring:
[Mistral modellari](https://docs.mistral.ai/models/mistral-large-3-25-12),
[hisob limitlari](https://docs.mistral.ai/admin/billing-usage/usage-limits).

`.env` o'zgargach konteyner muhitini yangilash uchun:

```bash
docker compose up -d --build --no-deps backend
```

`GET /api/ai/health` javobida `provider: "mistral"` va tanlangan model
ko'rinadi. Kalit kiritilmasa aniq xato chiqadi; provayder yashirincha
Ollama yoki Groq'ga almashmaydi. Groq'ga qaytish: `LLM_PROVIDER=groq`.

---

## Tez boshlash

Docker va Docker Compose o‘rnatilgan bo‘lishi kerak. Har bir foydalanuvchi
alohida nusxani o‘z kompyuterida ishga tushiradi; bu versiya umumiy internet
sayti uchun akkaunt va login tizimini taqdim etmaydi.

```bash
cp .env.example .env
```

`.env` ichida provayderni sozlang. Masalan, `LLM_PROVIDER=groq` va o‘zingizning
`GROQ_API_KEY` qiymatingizni kiriting. So‘ng:

```bash
docker compose up -d --build backend
# Oching: http://localhost:8000/app/
```

Ollama bilan ishlatish uchun `.env` da `LLM_PROVIDER=ollama` tanlang:

```bash
docker compose --profile ollama up -d --build
docker compose exec ollama ollama pull qwen2.5:7b-instruct
```

Saytni birinchi ochganda profil yaratiladi, keyin A1–C1 darajasi tanlanadi.
AI barcha darajalarda, A1 da ham, **20 ta Grammar + 5 ta Reading + 5 yoki 10 ta
Listening** savoli yaratadi. Listening uchun original matn va unga mos audio
birga tayyorlanadi. Imtihon sanasi ixtiyoriy. Test qoralamasi sahifa
yangilanganda tiklanadi; natija va shaxsiy reja serverda saqlanadi.

Mavjud o‘rnatishda **Profil** sahifasidan qayta diagnostika topshirish mumkin.
Bunda eski so‘zlar, testlar va grammatika natijalari o‘chirilmaydi.
`.env`, `data/`, API kalitlar va haqiqiy o‘quvchi bazasini tarqatmang;
repoda ular `.gitignore` bilan chiqarilgan.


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

`docker-compose.yml` dagi `ollama` servisida `deploy:` bloki STANDART bo'yicha
izohga olingan. Uni oching va qayta ishga tushiring:

```bash
# 1) docker-compose.yml da deploy: blokini izohdan chiqaring
# 2) Qayta ishga tushiring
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

### Avtomatik kunlik lug‘at darsi

`/app/vocabulary` sahifasi kuniga 20 ta so‘zni avtomatik bankka qo‘shadi va
quyidagi tartibda mashq qildiradi: Yandex Images rasmi → IPA va audio talaffuzni
oxirigacha tinglash → so‘zni yozish → namunaviy gapni Monkeytype kabi
harfma-harf yozish → mustaqil gap tuzish va AI bilan tekshirish.
Yozish mashqlarida joylash/paste bloklangan, xatolar harfma-harf ko‘rsatiladi.
Kunlik hisob faqat barcha bosqichlar va to‘g‘ri mustaqil gapdan keyin oshadi.

Dars va bajarilgan so‘zlar `daily_vocabulary` jadvalida saqlanadi (migratsiya
`0007`); sahifa yangilanishi hisobni o‘chirmaydi. Kun Asia/Tashkent vaqti bilan
almashadi. Birinchi dars uchun 20 ta tayyor so‘z mavjud; keyingi darslar
bankdagi o‘rganilmagan/takrorlash muddati kelgan so‘zlar va darajaga mos AI
so‘zlaridan to‘ldiriladi. AI ishlamasa tayyor yoki mavjud so‘zlar ishlatiladi.
Yandex bloklansa yoki rasm yuklanmasa, qayta qidirish/asl qidiruvni ochish mumkin.

- `POST /api/progress/vocabulary/daily` — bugungi darsni tayyorlash yoki tiklash.
- `POST /api/progress/vocabulary/daily/{id}/complete` — yozilgan so‘z, namunaviy
  gap va mustaqil gapni tekshirib, natijani bir marta saqlash.
- `/app/vocabulary?tab=review` — mavjud SRS takrorlash bo‘limi.

### Bosqichli grammatika va Reading

- **Grammar:** A1–C1 bo‘yicha 87 mavzu, jumladan 12 zamon, artikllar,
  modallar, shart gaplar, passive, reported speech va akademik tuzilmalar.
  Har dars: qoida → misollar → serverda baholanadigan 5 savol. Kamida
  80% bilan o‘tilgan mavzular “O‘rganilganlar” qismiga tushadi.
- **Reading:** asosiy rejim AI yaratadigan original matn va savollar;
  bo‘sh kesh yoki tashqi sayt mavjudligiga bog‘liq emas. A1–C1 tanlanadi.
  Saqlangan maqola va IELTS Extremes URL rejimlari ham mavjud.
- Diagnostika va grammatika javob kalitlari `learning_attempts` jadvalida
  qoladi; frontendga sinovdan oldin yuborilmaydi. Grammatika natijalari
  `grammar_progress` jadvalida, foydalanuvchi va mavzu bo‘yicha saqlanadi.
- Sxema migratsiyasi hozir `0009`. Ilova ishga tushganda migratsiyalar
  avtomatik bajariladi; ma’lum eski `create_all` bazalari ham taniladi.

Tekshirish:

```bash
npm --prefix web run build
docker compose exec -T backend pytest -q
```

### Maqsad muddati va shaxsiy vazifalar

Profilning birinchi qadamida `IELTS olish` yoki `Ingliz tilini o‘rganish`,
maqsad ball/daraja, **necha kun** (masalan, 20 yoki 30) va kunlik vaqt
so‘raladi. Diagnostikadan keyin reja aynan shu muddat, o‘lchangan daraja va
zaif tomonlarga qarab tuziladi. Har kun/hafta uchun Grammar mavzu ID’lari,
Vocabulary mavzusi, kunlik 20–30 ta so‘z va daqiqalar taqsimoti saqlanadi.
O‘zlashtirilgan grammatika mavzulari yangi vazifalardan chiqariladi.
Profil → **Maqsad va muddatni o‘zgartirish** orqali qayta diagnostikasiz ham
reja yangilanadi.

### Ma’noga mos rasm tanlash

Rasm qidiruvi [hz01/Text-to-Image-Retrieval](https://github.com/hz01/Text-to-Image-Retrieval)
loyihasidagi CLIP embedding va cosine similarity usuliga moslashtirilgan.
Matn so‘zi bilan birga uning inglizcha ma’nosi ham ishlatiladi. Yandex’dan
bir nechta nomzod olinib, CLIP bilan saralanadi; juda past moslikdagi surat
ko‘rsatilmaydi. Tanlangan JPEG va vektorlar mahalliy diskda keshlanadi.

Birinchi rasm qidiruvida taxminan 154 MB hajmli CPU/ONNX modeli avtomatik
`data/clip_models/` ga yuklanadi. Keyingi qidiruvlarda qayta yuklanmaydi.
Mahalliy rasmlaringizni `data/vocabulary_dataset/` papkasiga joylashtirsangiz,
ular ham saralashga qo‘shiladi. Litsenziya va manba izohlari `third_party/` da.
Docker tashqarisida ishlatsangiz, asosiy bog‘liqliklarga qo‘shimcha ravishda:

```bash
pip install -r backend/requirements-images.txt
```

### IELTS Listening va vaqtli transcript

Section sarlavhalari, manbadagi mavzu va ko‘rsatmalar, matn ichidagi javob
kataklari, multiple choice, bir nechta variant tanlash va savollar navigatsiyasi
IELTS qog‘ozi uslubida chiziladi. Audio boshidan, ±10 soniya va turli tezliklarda
ijro etiladi. Yakunlash natijasi serverda tekshiriladi va bir urinish ikki marta
hisoblanmaydi.

Transcript tayyorlash test ochilganda fonda boshlanadi, matn **test
yakunlangandan keyin** ochiladi. Whisper’ning haqiqiy `start/end` vaqt belgilari
saqlanadi. Yon paneldagi vaqt yoki javobning topilgan parchasi bosilsa, audio
aynan shu oraliqdan ijro etiladi. Aniq javob va faqat mazmunga yaqin parcha
alohida belgilanadi; vaqtlar taxmin qilinmaydi.

Sxema `0009` ga o‘sdi. Ilova ishga tushganda Alembic migratsiyasi avtomatik
bajariladi; yangi o‘rnatish va ma’lum eski `create_all` bazalari qo‘llanadi.
