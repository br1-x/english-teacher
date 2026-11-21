import type { Guide } from "./types.ts"

export const WRITING_GUIDE: Guide = {
  id: "writing",
  title: "IELTS Writing",
  eyebrow: "Qoʼllanma",
  intro: "2 ta topshiriq, 60 daqiqa. Task 1 — diagramma tahlili (150+ soʼz), Task 2 — essay (250+ soʼz). Task 2 ballning ikki baravar koʼp qismini beradi.",
  prompts: [
    "Task 1 ga qancha, Task 2 ga qancha vaqt ajratay?",
    "Writing'da 6.5 dan 7.0 ga qanday chiqaman?",
    "Overview nima va uni qanday yozaman?",
  ],
  sections: [
    {
      id: "task-1",
      label: "Task 1 — Diagramma",
      eyebrow: "Academic · 150+ soʼz · ≈20 daqiqa",
      summary: "Grafik, jadval, xarita yoki jarayonni oʼz soʼzlaringiz bilan tasvirlaysiz. Fikr bildirilmaydi — faqat maʼlumot va asosiy tendensiyalar.",
      accent: "sky",
      facts: [
        { label: "Soʼz", value: "kamida 150" },
        { label: "Vaqt", value: "≈ 20 daqiqa" },
        { label: "Ball ulushi", value: "1/3" },
        { label: "Uslub", value: "Rasmiy, fikrsiz" },
      ],
      blocks: [
        {
          title: "Diagramma turlari",
          tags: ["line graph", "bar chart", "pie chart", "table", "map", "process", "mixed (2 ta grafik)"],
          items: [
            "Line graph — vaqt boʼyicha oʼzgarish: oʼsish, pasayish, choʼqqi.",
            "Bar / pie chart — kategoriyalarni solishtirish, ulushlar (%).",
            "Table — koʼp raqam: eng katta va eng kichik farqlarni tanlang, hammasini emas.",
            "Map — joy qanday oʼzgargani: passive voice (was built, was replaced).",
            "Process — bosqichlar ketma-ketligi: first, then, after that, finally.",
          ],
          note: "General Training'da Task 1 — diagramma emas, xat (letter) yoziladi.",
        },
        {
          title: "Tuzilma — 4 paragraf",
          table: {
            head: ["Paragraf", "Nima yoziladi"],
            rows: [
              ["1. Introduction", "Savolni paraphrase qiling: nima, qayerda, qachon. 1–2 gap."],
              ["2. Overview", "2 ta eng asosiy tendensiya yoki farq. Raqamsiz! Eng muhim paragraf."],
              ["3. Body 1", "Birinchi guruh maʼlumot — raqamlar bilan, solishtirib."],
              ["4. Body 2", "Ikkinchi guruh maʼlumot — raqamlar bilan, solishtirib."],
            ],
          },
          note: "Task 1 da conclusion kerak emas — overview uning oʼrnini bosadi.",
        },
        {
          title: "Tendensiya iboralari",
          examples: [
            { en: "rose sharply / increased dramatically", uz: "keskin oshdi" },
            { en: "a gradual decline", uz: "asta-sekin pasayish" },
            { en: "peaked at 45% in 2010", uz: "2010-yilda 45% bilan choʼqqiga chiqdi" },
            { en: "fluctuated around 20", uz: "20 atrofida oʼzgarib turdi" },
            { en: "remained stable / levelled off", uz: "barqaror qoldi" },
            { en: "hit a low of 5%", uz: "eng past nuqta — 5%" },
          ],
        },
        {
          title: "Solishtirish iboralari",
          examples: [
            { en: "twice as many as", uz: "ikki baravar koʼp (sanaladigan)" },
            { en: "the highest proportion of", uz: "eng katta ulush" },
            { en: "slightly lower than", uz: "biroz pastroq" },
            { en: "whereas / while", uz: "…, holbuki… (ikki narsani qarama-qarshi qoʼyish)" },
            { en: "accounted for a quarter of", uz: "chorak qismini tashkil qildi" },
          ],
        },
        {
          title: "Mini namuna",
          text: "Savol: The line graph shows the percentage of households with internet access in three countries between 2000 and 2020.",
          examples: [
            { en: "The line graph illustrates the proportion of homes that had access to the internet in three nations over a twenty-year period from 2000.", uz: "Introduction — savol oʼz soʼzlarimiz bilan, raqamsiz." },
            { en: "Overall, internet access rose in all three countries, and the UK had the highest figure throughout the period.", uz: "Overview — 2 ta asosiy fikr, raqamsiz." },
            { en: "In 2000, around 25% of British households were online, compared with just 10% in Mexico.", uz: "Body — aniq raqamlar va solishtirish." },
          ],
        },
      ],
      prompts: [
        "Overview'ni qanday yozaman? Misol bering",
        "Process diagramma uchun qanday iboralar kerak?",
        "Table'da raqam juda koʼp boʼlsa qaysilarini tanlayman?",
      ],
    },
    {
      id: "task-2",
      label: "Task 2 — Essay",
      eyebrow: "250+ soʼz · ≈40 daqiqa",
      summary: "Berilgan mavzu boʼyicha fikr bildirasiz va uni dalillaysiz. Ball ulushi Task 1 dan ikki baravar koʼp.",
      accent: "emerald",
      facts: [
        { label: "Soʼz", value: "kamida 250" },
        { label: "Vaqt", value: "≈ 40 daqiqa" },
        { label: "Ball ulushi", value: "2/3" },
        { label: "Paragraf", value: "4–5 ta" },
      ],
      blocks: [
        {
          title: "Essay turlari",
          examples: [
            { en: "To what extent do you agree or disagree?", uz: "Opinion — aniq pozitsiya tanlang va oxirigacha saqlang." },
            { en: "Discuss both views and give your opinion.", uz: "Discussion — ikkala tomon + oʼz fikringiz." },
            { en: "Do the advantages outweigh the disadvantages?", uz: "Advantages / Disadvantages — qaysi biri koʼproq ekanini ayting." },
            { en: "What are the causes of this problem and what solutions can you suggest?", uz: "Problem – Solution — sabablar va yechimlar." },
            { en: "Why is this happening? Is this a positive or negative development?", uz: "Two-part question — ikkala savolga ham javob bering." },
          ],
        },
        {
          title: "Tuzilma",
          table: {
            head: ["Paragraf", "Nima yoziladi"],
            rows: [
              ["Introduction", "Mavzuni paraphrase + aniq pozitsiya (thesis). 2–3 gap."],
              ["Body 1", "Topic sentence → tushuntirish → misol → bogʼlash."],
              ["Body 2", "Ikkinchi asosiy fikr, xuddi shu tuzilmada."],
              ["Conclusion", "Pozitsiyani qisqa takrorlang. Yangi fikr qoʼshmang."],
            ],
          },
        },
        {
          title: "Namuna reja",
          text: "Savol: Some people think that university education should be free for everyone. To what extent do you agree or disagree?",
          items: [
            "Intro: Paraphrase + «I largely agree that tertiary education should be funded by the state».",
            "Body 1: Teng imkoniyat — kambagʼal oilalar farzandlari ham oʼqiy oladi (misol: Germaniya).",
            "Body 2: Jamiyatga foyda — malakali mutaxassislar, yuqori soliq tushumi.",
            "Body 3 (ixtiyoriy): Qarshi fikr — byudjet yuki; lekin cheklangan grantlar bilan hal qilinadi.",
            "Conclusion: Pozitsiyani tasdiqlash.",
          ],
          note: "Har body paragrafda BITTA asosiy fikr boʼlsin — koʼp fikrni yuzaki yozgandan koʼra bittasini chuqur rivojlantirish yaxshiroq.",
        },
        {
          title: "Foydali bogʼlovchilar",
          examples: [
            { en: "Firstly, … Furthermore, … Finally, …", uz: "Fikrlarni ketma-ket berish" },
            { en: "However, / On the other hand, / Nevertheless,", uz: "Qarama-qarshi fikr" },
            { en: "For instance, / A clear example of this is…", uz: "Misol keltirish" },
            { en: "As a result, / Consequently,", uz: "Natija" },
            { en: "In conclusion, / To sum up,", uz: "Xulosa" },
          ],
          note: "Bogʼlovchini har gap boshiga qoʼymang — haddan tashqari koʼp ishlatish CC ballini tushiradi.",
        },
      ],
      prompts: [
        "Opinion essay'da qaysi tomonni tanlash yaxshiroq?",
        "Body paragrafni qanday rivojlantiraman? Misol bering",
        "Essay'ni 40 daqiqada qanday rejalashtiraman?",
      ],
    },
  ],
  extras: [
    {
      id: "criteria",
      label: "Baholash mezonlari",
      eyebrow: "4 ta mezon · har biri 25%",
      summary: "Examiner essay'ni 4 mezon boʼyicha baholaydi. Band 5, 6 va 7 orasidagi farq nimada.",
      accent: "amber",
      blocks: [
        {
          title: "4 ta mezon",
          table: {
            head: ["Mezon", "Nimani tekshiradi"],
            rows: [
              ["TA / TR", "Task Achievement (Task 1) / Task Response (Task 2): savolga toʼliq javob berildimi, overview yoki aniq pozitsiya bormi."],
              ["CC", "Coherence and Cohesion: mantiqiy tartib, paragraflar, bogʼlovchilar, referencing (this, they)."],
              ["LR", "Lexical Resource: soʼz boyligi, collocation, paraphrase, spelling."],
              ["GRA", "Grammatical Range and Accuracy: murakkab gaplar xilma-xilligi va xatosizligi."],
            ],
          },
        },
        {
          title: "Band 5 · 6 · 7 farqi",
          table: {
            head: ["", "Band 5", "Band 6", "Band 7"],
            rows: [
              ["TR", "Javob qisman, fikrlar rivojlanmagan", "Barcha qismlarga javob, lekin baʼzi fikrlar yuzaki", "Aniq pozitsiya, fikrlar kengaytirilgan va dalillangan"],
              ["CC", "Tartib bor, bogʼlovchilar mexanik", "Mantiqiy, lekin bogʼlanish baʼzan noqulay", "Silliq oqim, har paragrafda aniq markaziy fikr"],
              ["LR", "Cheklangan, takrorlar, spelling xatolari", "Yetarli, baʼzi noodatiy soʼzlar, xatolar bor", "Moslashuvchan, collocation va kam uchraydigan soʼzlar"],
              ["GRA", "Murakkab gaplar kam, xatolar koʼp", "Oddiy va murakkab aralash, xatolar tushunishga xalaqit bermaydi", "Turli murakkab tuzilmalar, koʼp gaplar xatosiz"],
            ],
          },
          note: "Umumiy ball — 4 mezonning oʼrtachasi. Task 2 ballning 2/3, Task 1 esa 1/3 qismini beradi.",
        },
      ],
      prompts: [
        "Task Response bilan Task Achievement farqi nima?",
        "LR ballini qanday oshiraman?",
      ],
    },
    {
      id: "mistakes",
      label: "Koʼp uchraydigan xatolar",
      eyebrow: "Ball yoʼqotmaslik uchun",
      summary: "Writing'da eng koʼp ball yoʼqotiladigan xatolar va ularni qanday tuzatish.",
      accent: "rose",
      blocks: [
        {
          title: "Task 1 da overview yoʼq",
          tone: "warn",
          text: "Overview boʼlmasa, TA ball odatda 5 dan oshmaydi. Har doim «Overall, …» bilan alohida paragraf yozing.",
        },
        {
          title: "Savolni koʼchirib yozish",
          text: "Savoldan aynan olingan soʼzlar hisobga olinmaydi. Paraphrase qiling: «shows» → «illustrates», «the number of» → «how many».",
        },
        {
          title: "Soʼz soni kam",
          text: "150 / 250 dan kam boʼlsa, TA/TR balli tushadi. Mashqda soʼzlarni sanang — 1 qator ≈ 10 soʼz.",
        },
        {
          title: "Yodlangan shablonlar",
          text: "«In this day and age, it is a controversial issue that…» kabi tayyor gaplarni examiner taniydi va ular hisobga olinmaydi.",
        },
        {
          title: "Norasmiy til",
          examples: [
            { en: "kids → children", uz: "" },
            { en: "a lot of → a large number of / a significant amount of", uz: "" },
            { en: "don't → do not", uz: "Qisqartmalar (don't, can't) ishlatilmaydi." },
            { en: "I think → I would argue that", uz: "" },
          ],
        },
        {
          title: "Grammatika",
          examples: [
            { en: "✗ Government should… → ✓ The government should…", uz: "Artikl tushib qolishi — eng koʼp xato." },
            { en: "✗ People has → ✓ People have", uz: "Subject–verb agreement." },
            { en: "✗ Technology is useful, it saves time. → ✓ …useful because it saves time.", uz: "Run-on: ikki gap vergul bilan ulanmaydi." },
          ],
        },
        {
          title: "Mavzudan chetga chiqish",
          text: "Savolning har bir qismiga javob bering. «Why» va «Is it positive» soʼralgan boʼlsa, ikkalasiga ham alohida paragraf ajrating.",
        },
      ],
      prompts: [
        "Mening essay'imdagi xatolarni qanday topaman?",
        "Shablon gaplar oʼrniga nima yozay?",
      ],
    },
  ],
}
