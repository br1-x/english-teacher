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
            "Map — joy qanday oʼzgargani: oldin va keyin (passive, past simple).",
            "Process — bosqichlar ketma-ketligi: first, then, after that, finally.",
            "Mixed — ikki grafik birga: ularni bogʼlab, bitta umumiy manzara bilan yozing.",
          ],
          note: "General Training'da Task 1 — diagramma emas, xat (letter) yoziladi. Bu boʼlim faqat Academic uchun.",
        },
        {
          title: "Tuzilma — 4 paragraf",
          table: {
            head: ["Paragraf", "Nima yoziladi"],
            rows: [
              ["1. Introduction", "Savolni paraphrase qiling: nima, qayerda, qachon. 1–2 gap."],
              ["2. Overview", "2 ta eng asosiy tendensiya yoki farq. Raqamsiz. Eng muhim paragraf."],
              ["3. Body 1", "Birinchi guruh maʼlumot — raqamlar bilan, solishtirib."],
              ["4. Body 2", "Ikkinchi guruh maʼlumot — raqamlar bilan, solishtirib."],
            ],
          },
          note: "Task 1 da odatda conclusion yozilmaydi — overview uning vazifasini bajaradi.",
        },
        {
          title: "Vaqt taqsimoti",
          table: {
            head: ["Bosqich", "Vaqt", "Nima qilasiz"],
            rows: [
              ["Tahlil", "≈ 3 daqiqa", "Eng katta, eng kichik, boshlangʼich va oxirgi nuqtalarni belgilang."],
              ["Yozish", "≈ 15 daqiqa", "Introduction, overview, 2 ta body paragraf."],
              ["Tekshirish", "≈ 2 daqiqa", "Soʼz sonini, zamonlarni va raqamlarni tekshiring."],
            ],
          },
          note: "Tavsiya etilgan vaqt rasmiy qoida emas, lekin 20 daqiqada tugatish uchun foydali reja.",
        },
        {
          title: "Tendensiya va solishtirish iboralari",
          examples: [
            { en: "rose sharply / increased dramatically", uz: "keskin oshdi" },
            { en: "a gradual decline / fell steadily", uz: "asta-sekin pasaydi" },
            { en: "peaked at 45% in 2010", uz: "2010-yilda 45% bilan choʼqqiga chiqdi" },
            { en: "fluctuated around 20", uz: "20 atrofida oʼzgarib turdi" },
            { en: "remained stable / levelled off", uz: "barqaror qoldi" },
            { en: "twice as many as / the highest proportion of", uz: "ikki baravar koʼp / eng katta ulush" },
            { en: "whereas / while", uz: "…, holbuki… (ikki narsani qarama-qarshi qoʼyish)" },
          ],
          note: "Bir xil feʼlni takrorlamang: rose, increased, went up, climbed kabi shakllarni almashtirib ishlating.",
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
      lesson: [
        {
          mood: "wave",
          say: "Salom! Bugun Task 1 ni birga oʼrganamiz — grafikni soʼz bilan chizishni.",
          title: "Task 1 nima?",
          body: "Academic Task 1 da sizga grafik, jadval, xarita yoki jarayon chizmasi beriladi. Siz uni oʼz soʼzlaringiz bilan tasvirlaysiz: asosiy tendensiyalar, eng katta va eng kichik qiymatlar, muhim farqlar.",
        },
        {
          mood: "teach",
          say: "Avval qoidalarni bilib olaylik: vaqt va soʼz soni.",
          title: "Vaqt va hajm",
          points: [
            "Kamida 150 soʼz — 170–190 soʼz eng qulay hajm.",
            "≈ 20 daqiqa: 3 daqiqa tahlil, 15 daqiqa yozish, 2 daqiqa tekshirish.",
            "Task 1 Writing ballining taxminan 1/3 qismini beradi.",
            "Fikr bildirilmaydi: faqat maʼlumotni xolis tasvirlaysiz.",
          ],
        },
        {
          mood: "thinking",
          say: "Kichik tekshiruv!",
          check: {
            question: "Task 1 uchun minimal soʼz soni va tavsiya etilgan vaqt qancha?",
            options: ["150 soʼz, ≈20 daqiqa", "250 soʼz, ≈40 daqiqa", "100 soʼz, ≈15 daqiqa"],
            answer: "150 soʼz, ≈20 daqiqa",
            explain: "Task 1 — kamida 150 soʼz va taxminan 20 daqiqa. 250 soʼz va 40 daqiqa — Task 2 uchun.",
          },
        },
        {
          mood: "point",
          say: "Imtihonda shu turlardan biri chiqadi. Har birining oʼz tili bor.",
          title: "Diagramma turlari",
          points: [
            "Line graph — vaqt boʼyicha oʼzgarish (oʼsish, pasayish, choʼqqi).",
            "Bar va pie chart — kategoriyalarni solishtirish, ulushlar.",
            "Table — koʼp raqam: eng muhimlarini tanlab olasiz.",
            "Map — joy qanday oʼzgargani (oldin va keyin).",
            "Process — bosqichlar ketma-ketligi (tabiiy yoki ishlab chiqarish jarayoni).",
            "Mixed — ikki xil grafik birga: ularni bogʼlab yozasiz.",
          ],
        },
        {
          mood: "teach",
          say: "Endi eng ishonchli reja: 4 ta paragraf.",
          title: "Paragraf rejasi",
          body: "Task 1 da conclusion odatda yozilmaydi — overview uning vazifasini bajaradi.",
          points: [
            "1. Introduction — savolni paraphrase qiling (1–2 gap).",
            "2. Overview — 2 ta eng asosiy tendensiya, raqamsiz.",
            "3. Body 1 — birinchi guruh maʼlumot, raqamlar bilan.",
            "4. Body 2 — ikkinchi guruh maʼlumot, raqamlar bilan.",
          ],
        },
        {
          mood: "write",
          say: "Eng muhim gap — overview. Bitta namunani birga koʼramiz.",
          title: "Namuna: overview",
          examples: [
            {
              en: "Overall, sales of all three products increased, with laptops remaining the most popular.",
              uz: "Ikki asosiy fikr: hammasida oʼsish, laptop esa hamon birinchi. Raqam yoʼq.",
            },
          ],
        },
        {
          mood: "oops",
          say: "Eng qimmat xato — overview'siz faqat raqam yozish.",
          title: "Xato: overview yoʼq",
          mistake: {
            wrong: "In 2000 it was 10, in 2001 it was 12, in 2002 it was 15…",
            right: "Overall, the figure rose steadily from 10 in 2000 to 25 in 2010.",
            why: "Overview boʼlmasa, Task Achievement balli odatda past boʼladi. Raqamlarni tanlab, umumiy manzara bilan birga bering.",
          },
        },
        {
          mood: "thinking",
          say: "Qaysi gap overview uchun eng mos?",
          check: {
            question: "Qaysi gap yaxshi overview?",
            options: [
              "Overall, sales of all three products increased, with laptops remaining the most popular.",
              "In 2005, laptop sales were 20 million and tablet sales were 5 million.",
              "I think laptops are better than tablets.",
            ],
            answer: "Overall, sales of all three products increased, with laptops remaining the most popular.",
            explain: "Overview umumiy tendensiyani raqamsiz beradi. Ikkinchisi body uchun tafsilot, uchinchisi shaxsiy fikr — Task 1 da kerak emas.",
          },
        },
      ],
      mistakes: [
        {
          title: "Overview yoʼq",
          wrong: "(Faqat yillar boʼyicha raqamlar ketma-ket)",
          right: "Overall, sales rose in all regions, with Asia growing fastest.",
          why: "Overview Task Achievement uchun asosiy talab. Usiz ball odatda oshmaydi.",
          tip: "«Overall, …» bilan alohida paragraf yozing — introduction'dan keyin darhol.",
        },
        {
          title: "Savolni koʼchirib yozish",
          wrong: "The bar chart shows the number of students in four universities.",
          right: "The bar chart compares how many students were enrolled at four universities.",
          why: "Savoldan aynan koʼchirilgan soʼzlar soʼz soniga kirmaydi va LR ballini oshirmaydi.",
          tip: "Kamida 2–3 ta soʼzni almashtiring: shows → compares, the number of → how many.",
        },
        {
          title: "Shaxsiy fikr bildirish",
          wrong: "I think the government should reduce pollution.",
          right: "Pollution levels fell by a third over the period.",
          why: "Task 1 da faqat maʼlumot tasvirlanadi. Fikr va taxminlar TA ballini tushiradi.",
          tip: "«I think», «should», «because» soʼzlari Task 1 da odatda kerak emas.",
        },
        {
          title: "Hamma raqamni sanab chiqish",
          wrong: "In 2000 it was 10, in 2001 it was 12, in 2002 it was 15…",
          right: "The figure rose steadily from 10 in 2000 to 25 in 2010.",
          why: "Eng muhim maʼlumotni tanlash kerak. Ketma-ket roʼyxat yuqori ballga olib kelmaydi.",
          tip: "Boshlangʼich, choʼqqi, eng past va oxirgi nuqtalarni tanlang.",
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
            { en: "Do the advantages outweigh the disadvantages?", uz: "Advantages / Disadvantages — qaysi biri ogʼirroq ekanini ayting." },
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
          title: "Vaqt taqsimoti",
          table: {
            head: ["Bosqich", "Vaqt", "Nima qilasiz"],
            rows: [
              ["Reja", "≈ 5 daqiqa", "Savolni tahlil qiling: mavzu, fikr, topshiriq. Paragraflarni belgilang."],
              ["Yozish", "≈ 30 daqiqa", "Introduction, 2 ta body, conclusion. Har paragrafda bitta asosiy fikr."],
              ["Tekshirish", "≈ 5 daqiqa", "Soʼz sonini, artikllarni, zamonlarni va spellingni tekshiring."],
            ],
          },
          note: "Essay'ni 40 daqiqada tugatish uchun rejani yozishni kech qoldirmang.",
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
      lesson: [
        {
          mood: "wave",
          say: "Salom! Endi Writing'ning eng muhim qismi — Task 2 essay.",
          title: "Task 2 nima?",
          body: "Sizga bitta mavzu va savol beriladi. Siz aniq pozitsiya bildirasiz va uni tushuntirish hamda misollar bilan himoya qilasiz.",
        },
        {
          mood: "teach",
          say: "Task 2 — ballning katta qismi, shuning uchun vaqtni toʼgʼri taqsimlang.",
          title: "Vaqt va hajm",
          points: [
            "Kamida 250 soʼz — 270–300 soʼz eng qulay.",
            "≈ 40 daqiqa: 5 daqiqa reja, 30 daqiqa yozish, 5 daqiqa tekshirish.",
            "Task 2 Task 1 dan ikki baravar ogʼir: Writing ballining taxminan 2/3 qismi.",
            "Shuning uchun koʼpchilik Task 2 ni Task 1 dan oldin yozadi.",
          ],
        },
        {
          mood: "thinking",
          say: "Tekshiramiz!",
          check: {
            question: "Task 2 Writing ballining qancha qismini beradi?",
            options: ["Taxminan 2/3", "Taxminan 1/3", "Yarmini"],
            answer: "Taxminan 2/3",
            explain: "Task 2 Task 1 dan ikki baravar ogʼir hisoblanadi, shuning uchun unga koʼproq vaqt (≈40 daqiqa) ajratiladi.",
          },
        },
        {
          mood: "point",
          say: "Yozishdan oldin savolni tahlil qiling — 3 ta narsani toping.",
          title: "Savolni tahlil qilish",
          points: [
            "Mavzu: nima haqida? (masalan, university education)",
            "Aniq fikr: savol nima deyapti? (should be free for everyone)",
            "Topshiriq: nima soʼralyapti? (agree/disagree, discuss, causes + solutions…)",
            "Savolda 2 ta savol boʼlsa — ikkalasiga ham javob bering.",
          ],
          examples: [
            {
              en: "Some people think that university education should be free for everyone. To what extent do you agree or disagree?",
              uz: "Mavzu — universitet taʼlimi; fikr — bepul boʼlishi kerak; topshiriq — qanchalik rozi ekaningiz.",
            },
          ],
        },
        {
          mood: "write",
          say: "Thesis — introduction'ning oxirgi gapi. U butun essay yoʼnalishini aytadi.",
          title: "Thesis: opinion va discussion",
          examples: [
            {
              en: "I largely agree that tertiary education should be funded by the state, as this would widen access and benefit society as a whole.",
              uz: "Opinion: pozitsiya + 2 ta sabab — body paragraflar rejasi.",
            },
            {
              en: "While some argue that online learning is more convenient, I believe classroom teaching remains more effective, and this essay will discuss both views.",
              uz: "Discussion: ikkala qarash va sizning tomoningiz aniq.",
            },
          ],
        },
        {
          mood: "thinking",
          say: "Qaysi thesis savolga mos?",
          check: {
            question: "Savol: «Discuss both views and give your opinion.» Qaysi thesis toʼgʼri?",
            options: [
              "While some believe online learning is better, I would argue that classroom teaching remains more effective.",
              "Online learning is very popular nowadays.",
              "There are many advantages of online learning.",
            ],
            answer: "While some believe online learning is better, I would argue that classroom teaching remains more effective.",
            explain: "Discussion turida ikkala qarash va sizning pozitsiyangiz kerak. Boshqa ikkisida pozitsiya yoʼq.",
          },
        },
        {
          mood: "oops",
          say: "Eng koʼp uchraydigan xato — pozitsiya noaniq.",
          title: "Xato: aniq pozitsiya yoʼq",
          mistake: {
            wrong: "There are many advantages and disadvantages of this.",
            right: "I strongly believe that the benefits of this policy outweigh its drawbacks.",
            why: "Opinion savolida pozitsiya boʼlmasa, Task Response balli past boʼlib qoladi. Uni introduction'da ayting va essay oxirigacha saqlang.",
          },
        },
        {
          mood: "celebrate",
          say: "Ajoyib! Endi essay rejasi sizning qoʼlingizda.",
          title: "Xulosa",
          points: [
            "Body paragraf: topic sentence → tushuntirish → misol → bogʼlash.",
            "Conclusion: pozitsiyani takrorlang, yangi dalil qoʼshmang.",
            "Bogʼlovchilar — har gapga emas, oʼrinli joyda.",
            "250+ soʼz, ≈40 daqiqa, oxirida 5 daqiqa tekshiruv.",
          ],
        },
      ],
      mistakes: [
        {
          title: "Pozitsiya noaniq",
          wrong: "This topic has both good and bad sides.",
          right: "I firmly believe that the advantages of this trend outweigh the disadvantages.",
          why: "Opinion savollarida aniq pozitsiya talab qilinadi. Usiz Task Response odatda yuqori boʼlmaydi.",
          tip: "Pozitsiyani intro'da ayting va conclusion'da xuddi shuni takrorlang.",
        },
        {
          title: "Savolning bir qismiga javob bermaslik",
          wrong: "(Faqat sabablar yozilgan, yechim yoʼq)",
          right: "(Body 1 — sabablar, Body 2 — yechimlar)",
          why: "Savolda ikki qism boʼlsa, ikkalasiga ham javob kerak. Bittasi tushib qolsa, Task Response keskin pasayadi.",
          tip: "Savoldagi har bir «what / why / how» ni belgilab, har biriga paragraf ajrating.",
        },
        {
          title: "Soʼz soni kam",
          why: "250 soʼzdan kam boʼlsa fikrlar yetarlicha rivojlanmaydi va Task Response balli tushadi.",
          tip: "270–300 soʼzni maqsad qiling: intro ~50, har body ~90, conclusion ~40.",
        },
        {
          title: "Yodlangan shablonlar",
          wrong: "In this day and age, it is a controversial issue that has sparked heated debate.",
          right: "Many people believe that cities should ban private cars from their centres.",
          why: "Examiner shablonlarni taniydi: ular soʼz soniga kirmaydi va lexical resource ga yordam bermaydi.",
          tip: "Intro'ni savolning paraphrase'i bilan boshlang.",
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
      summary: "Examiner javobni 4 mezon boʼyicha baholaydi. Band 5, 6 va 7 orasidagi farq nimada.",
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
          note: "Bu tavsiflar umumiy yoʼnalish. Rasmiy band tavsiflari IELTS saytida toʼliq berilgan.",
        },
        {
          title: "Ball qanday hisoblanadi",
          text: "Har bir task 4 mezon boʼyicha 0–9 oraligʼida baholanadi. Task 2 Task 1 dan ikki baravar ogʼir hisoblanadi. Umumiy Writing ball yarim ball aniqligida beriladi.",
          note: "Aniq formula IELTS tomonidan eʼlon qilinmagan. Quyidagi hisob faqat taxminiy tushuncha uchun.",
        },
        {
          title: "Mezonlarni oshirish",
          items: [
            "TR: savoldagi har bir qismga javob bering; pozitsiyani intro'da ayting va oxirigacha saqlang.",
            "CC: har paragrafga bitta markaziy fikr; topic sentence bilan boshlang; bogʼlovchini oʼrinli ishlating.",
            "LR: collocation daftari tuting (raise awareness, pose a threat, widen access); takrorlarni sinonim bilan almashtiring.",
            "GRA: turli tuzilmalarni (relative clause, conditional, passive) toʼgʼri ishlating; tugagach xatolarni tekshiring.",
          ],
        },
        {
          title: "Oʼz essayingizni tekshiring",
          table: {
            head: ["Mezon", "Tekshirish savoli"],
            rows: [
              ["TR / TA", "Savolning har bir qismiga javob bordimi? Pozitsiya yoki overview aniqmi?"],
              ["CC", "Har paragrafda bitta fikr bormi? Gaplar mantiqan ulanganmi?"],
              ["LR", "Bir xil soʼz takrorlanmayaptimi? Collocation toʼgʼri ishlatilganmi?"],
              ["GRA", "Gaplarning qanchasi xatosiz? Artikl va feʼl shakllari toʼgʼrimi?"],
            ],
          },
        },
      ],
      lesson: [
        {
          mood: "wave",
          say: "Salom! Examiner qanday baho qoʼyishini bilsangiz, nimaga eʼtibor berishni bilasiz.",
          title: "Baholash qanday ishlaydi",
          body: "Har bir task 4 ta mezon boʼyicha baholanadi. Mezonlar teng — har biri 25%. Task 2 natijasi Task 1 dan ikki baravar koʼproq taʼsir qiladi.",
        },
        {
          mood: "teach",
          say: "Birinchi mezon — savolga qanchalik toʼliq javob berdingiz.",
          title: "TA / TR",
          points: [
            "Task 1 (TA): overview, asosiy xususiyatlar, toʼgʼri raqamlar, fikrsiz.",
            "Task 2 (TR): barcha qismlarga javob, aniq pozitsiya, rivojlangan va misolli fikrlar.",
            "Soʼz soni kam boʼlsa, aynan shu mezon ham tushishi mumkin.",
          ],
        },
        {
          mood: "thinking",
          say: "Tekshiramiz!",
          check: {
            question: "Har bir mezon umumiy ballning qancha qismini tashkil qiladi?",
            options: ["25%", "50%", "10%"],
            answer: "25%",
            explain: "4 ta mezon teng ogʼirlikda: TA/TR, CC, LR, GRA — har biri 25%.",
          },
        },
        {
          mood: "teach",
          say: "Uchinchi mezon — soʼz boyligi.",
          title: "LR — Lexical Resource",
          points: [
            "Mavzuga oid aniq soʼzlar va collocation (widen access, tackle a problem).",
            "Paraphrase: bir xil soʼzni takrorlamaslik.",
            "Spelling va soʼz shakli (economy / economic / economical).",
            "Kam uchraydigan soʼzlar — faqat maʼnosini aniq bilsangiz.",
          ],
          mistake: {
            wrong: "This phenomenon exacerbates the amelioration of society.",
            right: "This trend makes social problems worse.",
            why: "Notoʼgʼri ishlatilgan «katta» soʼz LR ni tushiradi va matnni tushunarsiz qiladi.",
          },
        },
        {
          mood: "teach",
          say: "Toʼrtinchi mezon — grammatika.",
          title: "GRA — Grammatical Range and Accuracy",
          points: [
            "Range: oddiy va murakkab gaplar aralash (relative clause, conditional, passive).",
            "Accuracy: xatosiz gaplar ulushi qanchalik koʼp.",
            "Punktuatsiya ham shu yerda baholanadi.",
          ],
        },
        {
          mood: "thinking",
          say: "Qaysi mezon?",
          check: {
            question: "«Essay'da bir xil soʼz koʼp takrorlangan» — bu qaysi mezonga taʼsir qiladi?",
            options: ["LR", "TR", "GRA"],
            answer: "LR",
            explain: "Soʼzlarni takrorlash va paraphrase qilmaslik Lexical Resource ballini tushiradi.",
          },
        },
        {
          mood: "point",
          say: "Ball qanday hisoblanadi?",
          title: "Umumiy ball",
          body: "Taxminiy hisob: Task 1 va Task 2 ballari olinadi, Task 2 ikki baravar ogʼirlik bilan hisoblanadi va yaqin yarim ballga yaxlitlanadi. IELTS aniq formulani eʼlon qilmagan.",
          examples: [
            {
              en: "Task 1 = 6.0, Task 2 = 7.0 → (6.0 + 7.0 × 2) ÷ 3 ≈ 6.67 → 6.5",
              uz: "Task 2 dagi har yarim ball umumiy natijaga koʼproq taʼsir qiladi.",
            },
          ],
        },
        {
          mood: "thinking",
          say: "Hisoblab koʼring.",
          check: {
            question: "Task 1 = 7.0, Task 2 = 6.0. Writing taxminan qancha boʼladi?",
            options: ["6.5", "7.0", "6.0"],
            answer: "6.5",
            explain: "(7.0 + 6.0 × 2) ÷ 3 ≈ 6.33 → yaqin yarim ballga yaxlitlanib 6.5. Task 2 ogʼirroq boʼlgani uchun natija unga yaqinroq.",
          },
        },
      ],
      mistakes: [
        {
          title: "Faqat grammatikaga eʼtibor berish",
          why: "Grammatika — 4 mezondan bittasi (25%). Pozitsiyasiz yoki rejasiz xatosiz essay ham yuqori ball olmaydi.",
          tip: "Avval TR va CC: savolga javob va reja. Keyin LR va GRA.",
        },
        {
          title: "Maʼnosini bilmagan «katta» soʼzlar",
          wrong: "This phenomenon exacerbates the amelioration of society.",
          right: "This trend makes social problems worse.",
          why: "Notoʼgʼri ishlatilgan soʼz LR ni tushiradi va matnni tushunarsiz qiladi.",
          tip: "Aniq collocation'larni oʼrganing: make progress, raise awareness, pose a threat.",
        },
        {
          title: "Mexanik bogʼlovchilar",
          wrong: "Firstly, … Secondly, … Moreover, … Furthermore, …",
          why: "Har gap boshida bogʼlovchi — CC uchun Band 6 belgisi.",
          tip: "Referencing ishlating: this, such, these, the former.",
        },
        {
          title: "Paragraflarga ajratmaslik",
          why: "Bitta uzun blok CC ni keskin pasaytiradi, chunki fikrlar ajralmaydi.",
          tip: "Har paragrafni alohida boshlang va paragraflar orasida boʼsh qator qoldiring.",
        },
      ],
      prompts: [
        "Task Response bilan Task Achievement farqi nima?",
        "LR ballini qanday oshiraman?",
        "Band 7 uchun nima yetarli?",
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
          text: "Overview boʼlmasa, TA balli odatda past boʼladi. Har doim «Overall, …» bilan alohida paragraf yozing.",
        },
        {
          title: "Savolni koʼchirib yozish",
          text: "Savoldan aynan olingan soʼzlar hisobga olinmaydi. Paraphrase qiling: «shows» → «illustrates», «the number of» → «how many».",
        },
        {
          title: "Soʼz soni kam",
          text: "150 yoki 250 dan kam boʼlsa, ball tushishi mumkin. Mashqda soʼzlarni sanang va 170–190 (Task 1) yoki 270–300 (Task 2) ga intiling.",
        },
        {
          title: "Yodlangan shablonlar",
          text: "«In this day and age, it is a controversial issue that…» kabi tayyor gaplarni examiner taniydi va ular hisobga olinmaydi.",
        },
        {
          title: "Norasmiy til",
          examples: [
            { en: "kids → children", uz: "Soʼzlashuv soʼzi oʼrniga akademik soʼz." },
            { en: "a lot of → a large number of / a significant amount of", uz: "Miqdor iboralari akademik uslubda." },
            { en: "don't → do not", uz: "Qisqartmalar (don't, can't) ishlatilmaydi." },
            { en: "I think → I would argue that", uz: "Fikrni yumshoq va rasmiy bildirish." },
          ],
        },
        {
          title: "Grammatika",
          examples: [
            { en: "✗ Government should… → ✓ The government should…", uz: "Artikl tushib qolishi — eng koʼp uchraydigan xato." },
            { en: "✗ People has → ✓ People have", uz: "Subject–verb agreement: «people» koʼplik." },
            { en: "✗ Technology is useful, it saves time. → ✓ …useful because it saves time.", uz: "Run-on: ikki mustaqil gap vergul bilan ulanmaydi." },
          ],
        },
      ],
      lesson: [
        {
          mood: "wave",
          say: "Salom! Bu boʼlimda ball yoʼqotadigan xatolarni birga koʼramiz.",
          title: "Xatolar nega muhim?",
          body: "Koʼpchilik xatolar bir necha daqiqada tuzatiladi. Lekin ular har safar examiner nazaridan chetda qolmaydi — shuning uchun ularni oldindan bilish kerak.",
        },
        {
          mood: "oops",
          say: "Birinchi xato — overview'ni tashlab ketish.",
          title: "Xato: overview yoʼq",
          mistake: {
            wrong: "In 2000 it was 10, in 2001 it was 12, in 2002 it was 15…",
            right: "Overall, the figure rose steadily from 10 in 2000 to 25 in 2010.",
            why: "Overview yoʼq boʼlsa, TA ballini tushiradi. Raqamlar esa umumiy manzaradan keyin keladi.",
          },
        },
        {
          mood: "thinking",
          say: "Overview qanday boshlanadi?",
          check: {
            question: "Task 1 da overview'ni qaysi ibora bilan boshlash odatiy?",
            options: ["Overall, …", "In conclusion, …", "I think …"],
            answer: "Overall, …",
            explain: "«Overall» umumiy manzarani beradi. «In conclusion» Task 1 da kerak emas, «I think» esa shaxsiy fikr.",
          },
        },
        {
          mood: "oops",
          say: "Shablon gaplar examiner'ni aldamaydi.",
          title: "Xato: yodlangan shablon",
          mistake: {
            wrong: "In this day and age, it is a highly controversial issue that has sparked heated debate.",
            right: "Many people argue that university education should be free for all students.",
            why: "Har qanday mavzuga mos keladigan tayyor gaplar hisobga olinmaydi va LR ga foyda bermaydi. Mavzuga oid aniq gap yozing.",
          },
        },
        {
          mood: "teach",
          say: "Soʼzlashuv uslubi ham ball yoʼqotadi.",
          title: "Akademik uslub",
          examples: [
            { en: "kids → children", uz: "Soʼzlashuv soʼzi oʼrniga akademik soʼz." },
            { en: "don't → do not", uz: "Qisqartmalar ishlatilmaydi." },
            { en: "a lot of → a significant amount of", uz: "Miqdor iboralari rasmiy boʼlishi kerak." },
          ],
        },
        {
          mood: "oops",
          say: "Artikl xatosi — oʼzbek tilida yoʼq, shuning uchun eng koʼp uchraydi.",
          title: "Xato: artikl tushib qolishi",
          mistake: {
            wrong: "Government should invest more in education.",
            right: "The government should invest more in education.",
            why: "Aniq institutlar (the government, the internet) artikl bilan keladi. Bu GRA ballini tushiradi.",
          },
        },
        {
          mood: "thinking",
          say: "Qaysi gap toʼgʼri?",
          check: {
            question: "Qaysi gap toʼgʼri?",
            options: [
              "People have different opinions about this.",
              "People has different opinions about this.",
              "People is different about this.",
            ],
            answer: "People have different opinions about this.",
            explain: "«People» koʼplik ot, shuning uchun feʼl «have» boʼladi. «Has» yoki «is» birlik uchun.",
          },
        },
        {
          mood: "celebrate",
          say: "Barakalla! Endi xatolarni oʼzingiz topa olasiz.",
          title: "Xulosa",
          points: [
            "Overview — «Overall, …» bilan, raqamsiz.",
            "Savolni paraphrase qiling; shablon gaplar yozmang.",
            "Qisqartmalar va soʼzlashuv soʼzlarini akademik soʼzlar bilan almashtiring.",
            "Artikl va subject–verb agreement'ni oxirida tekshiring.",
          ],
        },
      ],
      mistakes: [
        {
          title: "Tekshirishga vaqt qoldirmaslik",
          why: "Artikl, -s va spelling xatolarining koʼpi oxirgi daqiqalarda topiladi.",
          tip: "Ikkala task uchun ham 2–5 daqiqa tekshirishga vaqt rejalashtiring.",
        },
        {
          title: "Task 1 ga koʼp vaqt sarflash",
          why: "Task 2 ikki baravar ogʼir. Task 1 da 30 daqiqa ketsa, essay chala qoladi.",
          tip: "Task 1 — ≈20 daqiqa, Task 2 — ≈40 daqiqa.",
        },
        {
          title: "Bir xil soʼzni takrorlash",
          wrong: "Education is important. Education helps people. Education is the key.",
          right: "Education is vital, as it equips people with skills that help them throughout their lives.",
          why: "Takrorlash LR ni pasaytiradi va matnni zerikarli qiladi.",
          tip: "Sinonim va referencing ishlating: education → learning, it, this.",
        },
      ],
      prompts: [
        "Mening essay'imdagi xatolarni qanday topaman?",
        "Shablon gaplar oʼrniga nima yozay?",
        "Run-on gapni qanday tuzataman?",
      ],
    },
  ],
}
