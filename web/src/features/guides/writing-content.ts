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
      lesson: [
        {
          "mood": "wave",
          "say": "Salom! Bugun Task 1 ni birga oʼrganamiz — grafikni soʼz bilan chizishni.",
          "title": "Task 1 nima?",
          "body": "Academic Task 1 da sizga grafik, jadval, xarita yoki jarayon chizmasi beriladi. Siz uni oʼz soʼzlaringiz bilan tasvirlaysiz: asosiy tendensiyalar, eng katta va eng kichik qiymatlar, muhim farqlar."
        },
        {
          "mood": "teach",
          "say": "Avval qoidalarni bilib olaylik: vaqt va soʼz soni.",
          "title": "Vaqt va hajm",
          "points": [
            "Kamida 150 soʼz — 170–190 soʼz eng qulay hajm.",
            "≈ 20 daqiqa: 3 daqiqa tahlil, 15 daqiqa yozish, 2 daqiqa tekshirish.",
            "Task 1 umumiy Writing ballining taxminan 1/3 qismini beradi.",
            "Fikr bildirilmaydi: faqat maʼlumotni xolis tasvirlaysiz."
          ]
        },
        {
          "mood": "point",
          "say": "Imtihonda shu turlardan biri chiqadi. Har birining oʼz tili bor.",
          "title": "Diagramma turlari",
          "points": [
            "Line graph — vaqt boʼyicha oʼzgarish (oʼsish, pasayish, choʼqqi).",
            "Bar chart va pie chart — kategoriyalarni solishtirish, ulushlar.",
            "Table — koʼp raqam: eng muhimlarini tanlab olasiz.",
            "Map — joy qanday oʼzgargani (oldin va keyin).",
            "Process — bosqichlar ketma-ketligi (tabiiy yoki ishlab chiqarish jarayoni).",
            "Mixed — ikki xil grafik birga: ularni bogʼlab yozasiz."
          ]
        },
        {
          "mood": "thinking",
          "say": "Kichik tekshiruv!",
          "check": {
            "question": "Task 1 uchun minimal soʼz soni va tavsiya etilgan vaqt qancha?",
            "options": [
              "150 soʼz, ≈20 daqiqa",
              "250 soʼz, ≈40 daqiqa",
              "100 soʼz, ≈15 daqiqa"
            ],
            "answer": "150 soʼz, ≈20 daqiqa",
            "explain": "Task 1 — kamida 150 soʼz va taxminan 20 daqiqa. 250 soʼz va 40 daqiqa — Task 2 uchun."
          }
        },
        {
          "mood": "teach",
          "say": "Examiner sizning ishingizni 4 ta mezon boʼyicha baholaydi.",
          "title": "Qanday baholanadi?",
          "points": [
            "TA — Task Achievement: overview bormi, asosiy maʼlumotlar tanlanganmi, raqamlar toʼgʼrimi.",
            "CC — Coherence and Cohesion: paragraflar mantiqiy, bogʼlovchilar oʼrinli.",
            "LR — Lexical Resource: tendensiya va solishtirish soʼzlari xilma-xil va aniq.",
            "GRA — Grammatical Range and Accuracy: turli gap tuzilmalari, xatolar kam."
          ]
        },
        {
          "mood": "idea",
          "say": "Band 6 va 7 orasidagi farq — koʼpincha overview va tanlovda.",
          "title": "Band 6 va Band 7",
          "points": [
            "Band 6: overview bor, lekin noaniq; baʼzi tafsilotlar keraksiz yoki yetishmaydi.",
            "Band 7: aniq overview, eng muhim xususiyatlar ajratilgan va raqamlar bilan solishtirilgan.",
            "Band 7 uchun hamma raqamni sanab chiqish shart emas — toʼgʼrilarini tanlash kerak."
          ]
        },
        {
          "mood": "teach",
          "say": "Endi eng ishonchli reja: 4 ta paragraf.",
          "title": "Paragraf rejasi",
          "body": "Task 1 da conclusion yozilmaydi — overview uning vazifasini bajaradi.",
          "points": [
            "1. Introduction — savolni paraphrase qiling (1–2 gap).",
            "2. Overview — 2 ta eng asosiy tendensiya, raqamsiz.",
            "3. Body 1 — birinchi guruh maʼlumot, raqamlar bilan.",
            "4. Body 2 — ikkinchi guruh maʼlumot, raqamlar bilan."
          ]
        },
        {
          "mood": "thinking",
          "say": "Qani, overview haqida oʼylab koʼring.",
          "check": {
            "question": "Overview paragrafida nima boʼlishi kerak?",
            "options": [
              "Asosiy tendensiyalar, raqamsiz",
              "Barcha raqamlar ketma-ket",
              "Sizning shaxsiy fikringiz"
            ],
            "answer": "Asosiy tendensiyalar, raqamsiz",
            "explain": "Overview umumiy manzarani beradi: eng katta oʼzgarish yoki farq. Aniq raqamlar body paragraflarga qoladi, fikr esa Task 1 da umuman kerak emas."
          }
        },
        {
          "mood": "write",
          "say": "Keling, bitta javobni birga quramiz. Savol bu:",
          "title": "Namuna: savol",
          "body": "The line graph shows the percentage of households with internet access in three countries (the UK, Brazil and Mexico) between 2000 and 2020.",
          "examples": [
            {
              "en": "Introduction: The line graph illustrates the proportion of homes that had access to the internet in the UK, Brazil and Mexico over a twenty-year period starting in 2000.",
              "uz": "«shows» → «illustrates», «percentage of households» → «proportion of homes»: savolni oʼz soʼzlarimiz bilan yozdik."
            }
          ]
        },
        {
          "mood": "write",
          "say": "Endi eng muhim gap — overview.",
          "title": "Namuna: overview",
          "examples": [
            {
              "en": "Overall, internet access rose considerably in all three countries, and the UK had the highest figure throughout the period.",
              "uz": "Ikki asosiy fikr: hammasida oʼsish + UK doim birinchi. Raqam yoʼq."
            }
          ]
        },
        {
          "mood": "write",
          "say": "Body 1 — aniq raqamlar va solishtirish.",
          "title": "Namuna: Body 1",
          "examples": [
            {
              "en": "In 2000, around 25% of British households were online, compared with just 10% in Brazil and 5% in Mexico.",
              "uz": "Boshlangʼich nuqta: uchala davlat solishtirildi."
            },
            {
              "en": "By 2010, the UK figure had more than doubled to approximately 60%.",
              "uz": "«had more than doubled» — past perfect: 2010-yilgacha boʼlgan oʼzgarish."
            }
          ]
        },
        {
          "mood": "write",
          "say": "Body 2 — qolgan ikki davlat va yakuniy nuqta.",
          "title": "Namuna: Body 2",
          "examples": [
            {
              "en": "Brazil and Mexico followed a similar upward trend, although their growth was slower until 2010.",
              "uz": "«although» bilan farqni koʼrsatdik."
            },
            {
              "en": "By 2020, access had reached about 90% in the UK, while it stood at roughly 70% in Brazil and 65% in Mexico.",
              "uz": "«while» — ikki maʼlumotni solishtirish; «roughly», «about» — taxminiy raqam."
            }
          ]
        },
        {
          "mood": "thinking",
          "say": "Qaysi gap overview uchun eng mos?",
          "check": {
            "question": "Qaysi gap yaxshi overview?",
            "options": [
              "Overall, sales of all three products increased, with laptops remaining the most popular.",
              "In 2005, laptop sales were 20 million and tablet sales were 5 million.",
              "I think laptops are better than tablets."
            ],
            "answer": "Overall, sales of all three products increased, with laptops remaining the most popular.",
            "explain": "Birinchi gap umumiy tendensiya va asosiy farqni raqamsiz beradi. Ikkinchisi — body uchun tafsilot, uchinchisi — fikr, Task 1 da kerak emas."
          }
        },
        {
          "mood": "teach",
          "say": "Tendensiyani bitta soʼz bilan emas, turlicha ifodalang.",
          "title": "Tendensiya tili",
          "body": "Ikki xil tuzilma ishlating: feʼl + ravish (rose sharply) va sifat + ot (a sharp rise). Bu LR va GRA ballini oshiradi.",
          "examples": [
            {
              "en": "rose sharply / increased dramatically",
              "uz": "keskin oshdi"
            },
            {
              "en": "a gradual decline / fell steadily",
              "uz": "asta-sekin pasayish"
            },
            {
              "en": "peaked at 45% in 2010",
              "uz": "2010-yilda 45% bilan choʼqqiga chiqdi"
            },
            {
              "en": "fluctuated around 20",
              "uz": "20 atrofida oʼzgarib turdi"
            },
            {
              "en": "remained stable / levelled off",
              "uz": "barqaror qoldi"
            },
            {
              "en": "hit a low of 5%",
              "uz": "eng past nuqta — 5%"
            }
          ]
        },
        {
          "mood": "teach",
          "say": "Solishtirish — Task 1 ning yuragi.",
          "title": "Solishtirish tili",
          "examples": [
            {
              "en": "twice as many as / three times as high as",
              "uz": "ikki baravar koʼp / uch baravar yuqori"
            },
            {
              "en": "the highest proportion of",
              "uz": "eng katta ulush"
            },
            {
              "en": "slightly lower than / considerably higher than",
              "uz": "biroz past / ancha yuqori"
            },
            {
              "en": "whereas / while",
              "uz": "…, holbuki (qarama-qarshi qoʼyish)"
            },
            {
              "en": "accounted for a quarter of",
              "uz": "chorak qismini tashkil qildi"
            }
          ]
        },
        {
          "mood": "point",
          "say": "Process chizmasi boshqacha: vaqt emas, bosqichlar.",
          "title": "Process tili",
          "points": [
            "Passive voice: «The leaves are collected and then dried.»",
            "Ketma-ketlik: First, Next, After that, Once…, Finally.",
            "Bosqichlar sonini overview'da ayting: «The process consists of six stages.»",
            "Jarayon boshi va oxirini ham overview'da nomlang."
          ],
          "examples": [
            {
              "en": "Once the clay has been shaped, it is fired in a kiln.",
              "uz": "«Once … has been …» — bir bosqich tugagach keyingisi."
            }
          ]
        },
        {
          "mood": "point",
          "say": "Map'da esa «oldin va keyin»ni solishtiramiz.",
          "title": "Map tili",
          "points": [
            "Oʼtgan zamon passive: «The park was replaced by a car park.»",
            "Present perfect (bugungi holat bilan): «A new road has been built.»",
            "Joylashuv: to the north of, next to, opposite, in the south-east corner.",
            "Overview: eng katta oʼzgarishlar — «the area became more urban»."
          ]
        },
        {
          "mood": "thinking",
          "say": "Process gapini toʼgʼri tanlang.",
          "check": {
            "question": "Process diagramma uchun qaysi gap toʼgʼri?",
            "options": [
              "The beans are roasted and then ground into powder.",
              "The beans roast and then they grinding.",
              "I believe the beans should be roasted."
            ],
            "answer": "The beans are roasted and then ground into powder.",
            "explain": "Process'da odatda present simple passive ishlatiladi: are roasted, (are) ground. Uchinchi gap — fikr, Task 1 ga mos emas."
          }
        },
        {
          "mood": "idea",
          "say": "Bogʼlovchilar foydali, lekin har gapga emas.",
          "title": "Bogʼlovchilar: toʼgʼri va haddan tashqari",
          "body": "Referencing ham bogʼlaydi: «this figure», «the latter», «it» — bir xil soʼzni takrorlashdan saqlaydi.",
          "examples": [
            {
              "en": "✓ In contrast, Mexico started from a much lower base.",
              "uz": "Bitta aniq bogʼlovchi — gaplar orasidagi munosabat koʼrinadi."
            },
            {
              "en": "✗ Furthermore, moreover, the figure also increased.",
              "uz": "Ikkitasi bir gapda — mexanik, CC ballini tushiradi."
            }
          ]
        },
        {
          "mood": "oops",
          "say": "Eng qimmat xato — overview'siz yozish.",
          "title": "Xato: overview yoʼq",
          "mistake": {
            "wrong": "(Faqat raqamlar: In 2000… In 2005… In 2010…)",
            "right": "Overall, X rose steadily, while Y declined over the period.",
            "why": "Overview boʼlmasa, TA balli odatda 5 dan oshmaydi. Uni alohida paragraf qilib yozing."
          }
        },
        {
          "mood": "oops",
          "say": "Task 1 da fikr bildirish — ham xato.",
          "title": "Xato: shaxsiy fikr",
          "mistake": {
            "wrong": "I think this increase is very good for the country.",
            "right": "This increase was the most significant change in the period.",
            "why": "Task 1 maʼlumotni tasvirlaydi. Sabab yoki baho berish TA ballini pasaytiradi."
          }
        },
        {
          "mood": "oops",
          "say": "Savolni aynan koʼchirish va hamma raqamni sanash ham ball bermaydi.",
          "title": "Xato: koʼchirish va sanab chiqish",
          "mistake": {
            "wrong": "The line graph shows the percentage of households with internet access…",
            "right": "The line graph illustrates the proportion of homes that could go online…",
            "why": "Savoldan aynan olingan soʼzlar hisobga olinmaydi. Raqamlarni esa tanlab, solishtirib bering — roʼyxat qilib emas."
          }
        },
        {
          "mood": "thinking",
          "say": "Oxirgi tekshiruv!",
          "check": {
            "question": "Task 1 javobi uchun qaysi tuzilma eng toʼgʼri?",
            "options": [
              "Introduction, overview, 2 ta body paragraf",
              "Introduction, 3 ta body, conclusion bilan fikr",
              "Faqat bitta uzun paragraf"
            ],
            "answer": "Introduction, overview, 2 ta body paragraf",
            "explain": "Task 1 ga conclusion va fikr kerak emas: overview ularning oʼrnida. Paragraflarga ajratish CC uchun muhim."
          }
        },
        {
          "mood": "celebrate",
          "say": "Zoʼr! Task 1 rejasi endi sizda bor.",
          "title": "Xulosa",
          "points": [
            "Savolni paraphrase qiling.",
            "Overview — 2 ta asosiy fikr, raqamsiz.",
            "Body'da raqamlarni tanlab, solishtirib bering.",
            "Tendensiya tilini turlicha ishlating, fikr bildirmang.",
            "150+ soʼz, ≈20 daqiqa — va oxirida 2 daqiqa tekshiruv."
          ]
        }
      ],
      mistakes: [
        {
          "title": "Overview yoʼq",
          "wrong": "(Faqat yillar boʼyicha raqamlar ketma-ket)",
          "right": "Overall, sales rose in all regions, with Asia growing fastest.",
          "why": "Overview Task Achievement uchun asosiy talab. Usiz TA odatda Band 5 dan oshmaydi.",
          "tip": "«Overall, …» bilan alohida paragraf yozing — introduction'dan keyin darhol."
        },
        {
          "title": "Savolni koʼchirib yozish",
          "wrong": "The bar chart shows the number of students in four universities.",
          "right": "The bar chart compares how many students were enrolled at four universities.",
          "why": "Savoldan aynan koʼchirilgan soʼzlar soʼz soniga kirmaydi va LR ballini oshirmaydi.",
          "tip": "Kamida 2–3 ta soʼzni almashtiring: shows → compares, number of → how many."
        },
        {
          "title": "Shaxsiy fikr bildirish",
          "wrong": "I think the government should reduce pollution.",
          "right": "Pollution levels fell by a third over the period.",
          "why": "Task 1 da faqat maʼlumot tasvirlanadi. Fikr va taxminlar TA ballini tushiradi.",
          "tip": "«I think», «should», «because» soʼzlari Task 1 da odatda kerak emas."
        },
        {
          "title": "Soʼz soni kam",
          "why": "150 soʼzdan kam boʼlsa, TA balli pasayadi.",
          "tip": "Mashqda soʼzlarni sanang: qoʼlda yozganda 1 qator ≈ 10 soʼz. 170–190 soʼzni maqsad qiling."
        },
        {
          "title": "Hamma raqamni sanab chiqish",
          "wrong": "In 2000 it was 10, in 2001 it was 12, in 2002 it was 15…",
          "right": "The figure rose steadily from 10 in 2000 to 25 in 2010.",
          "why": "Band 7 uchun eng muhim maʼlumotni tanlash kerak. Roʼyxat — Band 5 belgisi.",
          "tip": "Boshlangʼich, choʼqqi, eng past va oxirgi nuqtalarni tanlang."
        },
        {
          "title": "Notoʼgʼri zamon",
          "wrong": "In 1990, the population increases to 5 million.",
          "right": "In 1990, the population increased to 5 million.",
          "why": "Oʼtgan yillar haqida past simple, kelajak prognozi haqida «is expected to / is predicted to» ishlatiladi.",
          "tip": "Grafikdagi yillarga qarang: oʼtmish, hozir yoki prognozmi?"
        },
        {
          "title": "Norasmiy til",
          "wrong": "Sales went up a lot and then kind of dropped.",
          "right": "Sales rose sharply before falling slightly.",
          "why": "Akademik uslub talab qilinadi. Soʼzlashuv iboralari va qisqartmalar (didn't) LR ballini tushiradi.",
          "tip": "a lot → significantly, went up → increased, didn't → did not."
        },
        {
          "title": "Artikl xatolari",
          "wrong": "Number of tourists rose in the July.",
          "right": "The number of tourists rose in July.",
          "why": "«the number of», «the percentage of» artikl bilan keladi; oy nomlari esa artiklsiz.",
          "tip": "the number of + koʼplik ot + birlik feʼl: The number of cars was…"
        },
        {
          "title": "Subject–verb agreement",
          "wrong": "The number of students were higher in 2010.",
          "right": "The number of students was higher in 2010.",
          "why": "Ega «the number», ya'ni birlik. «A number of students were…» esa toʼgʼri, chunki maʼnosi «bir nechta talaba».",
          "tip": "Egani toping: «the percentage / the number / the amount» — birlik."
        },
        {
          "title": "Run-on gaplar",
          "wrong": "Car use rose, bus use fell, train use stayed the same.",
          "right": "Car use rose, whereas bus use fell and train use remained the same.",
          "why": "Vergul bilan ulangan mustaqil gaplar grammatik xato hisoblanadi (GRA).",
          "tip": "whereas, while, and, but bilan bogʼlang yoki nuqta qoʼying."
        },
        {
          "title": "Bir xil soʼzni takrorlash",
          "wrong": "Sales increased in May. Prices increased in June. Profits increased in July.",
          "right": "Sales increased in May, followed by a rise in prices in June and a jump in profits in July.",
          "why": "Bitta feʼlni takrorlash LR ballini tushiradi.",
          "tip": "Fe'l (rose) va ot (a rise) shakllarini almashtirib ishlating, sinonimlardan foydalaning."
        }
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
      lesson: [
        {
          "mood": "wave",
          "say": "Salom! Endi Writing'ning eng muhim qismi — Task 2 essay.",
          "title": "Task 2 nima?",
          "body": "Sizga bitta mavzu va savol beriladi. Siz aniq pozitsiya bildirasiz va uni tushuntirish hamda misollar bilan himoya qilasiz."
        },
        {
          "mood": "teach",
          "say": "Task 2 — ballning katta qismi, shuning uchun vaqtni toʼgʼri taqsimlang.",
          "title": "Vaqt va hajm",
          "points": [
            "Kamida 250 soʼz — 270–300 soʼz eng qulay.",
            "≈ 40 daqiqa: 5 daqiqa reja, 30 daqiqa yozish, 5 daqiqa tekshirish.",
            "Task 2 ikki baravar ogʼir: Writing ballining taxminan 2/3 qismi.",
            "Shuning uchun imtihonda koʼpchilik Task 2 dan boshlaydi."
          ]
        },
        {
          "mood": "teach",
          "say": "Baholash mezonlari Task 1 bilan deyarli bir xil, faqat birinchisi boshqacha.",
          "title": "Qanday baholanadi?",
          "points": [
            "TR — Task Response: savolning barcha qismiga javob, aniq pozitsiya, rivojlangan fikrlar.",
            "CC — Coherence and Cohesion: har paragrafda bitta markaziy fikr, mantiqiy oqim.",
            "LR — Lexical Resource: mavzuga oid soʼzlar, collocation, paraphrase.",
            "GRA — Grammatical Range and Accuracy: murakkab gaplar xilma-xil va asosan xatosiz."
          ]
        },
        {
          "mood": "thinking",
          "say": "Tekshiramiz!",
          "check": {
            "question": "Task 2 Writing ballining qancha qismini beradi?",
            "options": [
              "Taxminan 2/3",
              "Taxminan 1/3",
              "Yarmini"
            ],
            "answer": "Taxminan 2/3",
            "explain": "Task 2 Task 1 dan ikki baravar ogʼir hisoblanadi, shuning uchun unga koʼproq vaqt (≈40 daqiqa) ajratiladi."
          }
        },
        {
          "mood": "point",
          "say": "Yozishdan oldin savolni tahlil qiling — 3 ta narsani toping.",
          "title": "Savolni tahlil qilish",
          "points": [
            "Mavzu: nima haqida? (masalan, university education)",
            "Aniq fikr: savol nima deyapti? (should be free for everyone)",
            "Topshiriq: nima soʼralyapti? (agree/disagree, discuss, causes + solutions…)",
            "Savolda 2 ta savol boʼlsa — ikkalasiga ham javob bering."
          ],
          "examples": [
            {
              "en": "Some people think that university education should be free for everyone. To what extent do you agree or disagree?",
              "uz": "Mavzu — universitet taʼlimi; fikr — bepul boʼlishi kerak; topshiriq — qanchalik rozi ekaningiz."
            }
          ]
        },
        {
          "mood": "teach",
          "say": "Savol turi javob tuzilmasini belgilaydi. Mana 5 ta asosiy tur.",
          "title": "Essay turlari",
          "examples": [
            {
              "en": "To what extent do you agree or disagree?",
              "uz": "Opinion — bitta aniq pozitsiya."
            },
            {
              "en": "Discuss both views and give your opinion.",
              "uz": "Discussion — ikkala qarash + oʼz fikringiz."
            },
            {
              "en": "Do the advantages outweigh the disadvantages?",
              "uz": "Advantages / Disadvantages — qaysi biri ogʼirroq."
            },
            {
              "en": "What are the causes and what solutions can you suggest?",
              "uz": "Problem – Solution — sabablar va yechimlar."
            },
            {
              "en": "Why is this happening? Is it a positive or negative development?",
              "uz": "Two-part — ikkala savolga alohida javob."
            }
          ]
        },
        {
          "mood": "write",
          "say": "Thesis — introduction'ning oxirgi gapi. U butun essay yoʼnalishini aytadi.",
          "title": "Thesis: opinion va discussion",
          "examples": [
            {
              "en": "I largely agree that tertiary education should be funded by the state, as this would widen access and benefit society as a whole.",
              "uz": "Opinion: pozitsiya + 2 ta sabab — body paragraflar rejasi."
            },
            {
              "en": "While some argue that…, I believe that…, and this essay will discuss both views.",
              "uz": "Discussion: ikkala qarash va sizning tomoningiz aniq."
            }
          ]
        },
        {
          "mood": "write",
          "say": "Qolgan turlar uchun ham thesis aniq boʼlishi kerak.",
          "title": "Thesis: boshqa turlar",
          "examples": [
            {
              "en": "Although remote work has some drawbacks, I believe its advantages clearly outweigh them.",
              "uz": "Advantages/Disadvantages: qaysi tomon ogʼirroq — aniq aytildi."
            },
            {
              "en": "This problem is mainly caused by…, and it could be tackled by…",
              "uz": "Problem–Solution: sabab va yechim birga."
            },
            {
              "en": "This trend is largely driven by…, and I consider it a positive development.",
              "uz": "Two-part: ikkala savolga qisqa javob."
            }
          ]
        },
        {
          "mood": "thinking",
          "say": "Qaysi thesis savolga mos?",
          "check": {
            "question": "Savol: «Discuss both views and give your opinion.» Qaysi thesis toʼgʼri?",
            "options": [
              "While some believe online learning is better, I would argue that classroom teaching remains more effective.",
              "Online learning is very popular nowadays.",
              "There are many advantages of online learning."
            ],
            "answer": "While some believe online learning is better, I would argue that classroom teaching remains more effective.",
            "explain": "Discussion turida ikkala qarash va sizning pozitsiyangiz kerak. Boshqa ikkisida pozitsiya yoʼq."
          }
        },
        {
          "mood": "teach",
          "say": "Ishonchli reja — 4 paragraf.",
          "title": "Paragraf rejasi",
          "body": "Har body paragrafda bitta asosiy fikr: uni chuqur rivojlantirish koʼp fikrni yuzaki yozishdan yaxshiroq.",
          "points": [
            "Introduction — mavzuni paraphrase + thesis (2–3 gap).",
            "Body 1 — birinchi asosiy fikr.",
            "Body 2 — ikkinchi asosiy fikr (yoki qarama-qarshi qarash).",
            "Conclusion — pozitsiyani qisqa takrorlash, yangi fikrsiz."
          ]
        },
        {
          "mood": "write",
          "say": "Body paragraf topic sentence bilan boshlanadi.",
          "title": "Topic sentence",
          "examples": [
            {
              "en": "The main reason why free university education is beneficial is that it gives every talented student an equal chance.",
              "uz": "Paragrafning bosh fikri birinchi gapda: oʼquvchi nima haqida oʼqishini biladi."
            }
          ]
        },
        {
          "mood": "write",
          "say": "Keyin fikrni tushuntirib, misol bilan isbotlaymiz.",
          "title": "Tushuntirish va misol",
          "points": [
            "Explain — nima uchun bu muhim? Natijasi nima?",
            "Example — aniq, ishonarli misol (davlat, vaziyat, umumiy bilim).",
            "Link — paragrafni thesis'ga qaytaring."
          ],
          "examples": [
            {
              "en": "For example, in Germany, where tuition is free, students from low-income families are far more likely to complete a degree.",
              "uz": "Aniq misol: davlat va natija bor. «Everyone knows…» kabi umumiy gaplar emas."
            }
          ]
        },
        {
          "mood": "write",
          "say": "Conclusion — qisqa va aniq.",
          "title": "Conclusion",
          "examples": [
            {
              "en": "In conclusion, I firmly believe that making university free would create a fairer and more productive society.",
              "uz": "Pozitsiya takrorlandi, boshqa soʼzlar bilan. Yangi dalil qoʼshilmadi."
            }
          ]
        },
        {
          "mood": "thinking",
          "say": "Conclusion haqida tekshiruv.",
          "check": {
            "question": "Conclusion'da nima qilmaslik kerak?",
            "options": [
              "Yangi dalil yoki misol qoʼshish",
              "Pozitsiyani qayta aytish",
              "Asosiy fikrlarni qisqa eslatish"
            ],
            "answer": "Yangi dalil yoki misol qoʼshish",
            "explain": "Conclusion faqat xulosa qiladi. Yangi fikr bu yerda rivojlantirilmaydi, shuning uchun TR va CC ga zarar qiladi."
          }
        },
        {
          "mood": "write",
          "say": "Keling, qisqa namunani bosqichma-bosqich quramiz. Introduction:",
          "title": "Namuna: introduction",
          "examples": [
            {
              "en": "It is often argued that higher education should be provided free of charge to all students. I largely agree with this view, as it would widen access and benefit society as a whole.",
              "uz": "1-gap — paraphrase, 2-gap — thesis va ikki sabab."
            }
          ]
        },
        {
          "mood": "write",
          "say": "Endi body paragrafni toʼliq yozamiz.",
          "title": "Namuna: Body 1",
          "examples": [
            {
              "en": "The main advantage of free tuition is that it gives every talented young person an equal opportunity. When fees are high, many capable students from poorer families simply cannot afford to study, regardless of their ability. In Germany, for instance, where university is free, students from low-income households are far more likely to earn a degree. Removing fees would therefore ensure that ability, not wealth, decides who studies.",
              "uz": "Topic sentence → tushuntirish → misol → thesis'ga bogʼlash."
            }
          ]
        },
        {
          "mood": "idea",
          "say": "Bogʼlovchilar fikrlarni ulaydi — lekin ularni har gap boshiga qoʼymang.",
          "title": "Bogʼlovchilar: toʼgʼri va haddan tashqari",
          "body": "Gaplarni «this», «such», «these students» kabi referencing bilan ham bogʼlash mumkin.",
          "examples": [
            {
              "en": "✓ However, this policy would place a heavy burden on public budgets.",
              "uz": "Aniq qarama-qarshilik — bitta bogʼlovchi yetarli."
            },
            {
              "en": "✗ Firstly, moreover, in addition, students also benefit.",
              "uz": "Uchta bogʼlovchi ketma-ket — mexanik, CC ballini tushiradi."
            }
          ]
        },
        {
          "mood": "idea",
          "say": "Band 6 dan 7 ga oʼtish — fikrni chuqurroq rivojlantirishda.",
          "title": "Band 6 va Band 7",
          "points": [
            "Band 6: barcha qismlarga javob bor, lekin baʼzi fikrlar yuzaki yoki umumiy.",
            "Band 7: aniq pozitsiya butun essay boʼyicha saqlanadi, har fikr tushuntirilgan va misol bilan isbotlangan.",
            "Band 7 LR: aniq collocation (widen access, place a burden on), kam uchraydigan soʼzlar.",
            "Band 7 GRA: koʼp gaplar xatosiz, murakkab tuzilmalar (relative clauses, conditionals)."
          ]
        },
        {
          "mood": "thinking",
          "say": "Qaysi misol eng kuchli?",
          "check": {
            "question": "Body paragraf uchun qaysi misol eng ishonarli?",
            "options": [
              "In Finland, where teachers need a master's degree, school results are among the best in the world.",
              "Everyone knows that teachers are important.",
              "Teachers are very very important for students."
            ],
            "answer": "In Finland, where teachers need a master's degree, school results are among the best in the world.",
            "explain": "Yaxshi misol aniq: joy, fakt va natija bor. «Everyone knows» — dalil emas, takror soʼzlar esa LR ni tushiradi."
          }
        },
        {
          "mood": "oops",
          "say": "Eng koʼp uchraydigan xato — pozitsiya noaniq.",
          "title": "Xato: aniq pozitsiya yoʼq",
          "mistake": {
            "wrong": "There are many advantages and disadvantages of this.",
            "right": "I strongly believe that the benefits of this policy outweigh its drawbacks.",
            "why": "Opinion savolida pozitsiya boʼlmasa, TR Band 5 dan oshishi qiyin. Uni intro'da ayting va oxirigacha saqlang."
          }
        },
        {
          "mood": "oops",
          "say": "Yodlangan shablon gaplar examiner'ni aldamaydi.",
          "title": "Xato: yodlangan shablon",
          "mistake": {
            "wrong": "In this day and age, it is a highly controversial issue that has sparked heated debate.",
            "right": "Many people argue that university education should be free for all students.",
            "why": "Har qanday mavzuga mos keladigan tayyor gaplar hisobga olinmaydi va LR ga foyda bermaydi. Mavzuga oid aniq gap yozing."
          }
        },
        {
          "mood": "oops",
          "say": "Soʼzlashuv uslubi va run-on gaplar ham ball yeydi.",
          "title": "Xato: norasmiy til va run-on",
          "mistake": {
            "wrong": "Kids don't study enough, they play games all day.",
            "right": "Children do not study enough because they spend too much time playing games.",
            "why": "Qisqartmalar (don't) va soʼzlashuv (kids) akademik emas. Ikki gap vergul bilan ulanmaydi — because, and yoki nuqta kerak."
          }
        },
        {
          "mood": "celebrate",
          "say": "Ajoyib! Endi essay rejasi sizning qoʼlingizda.",
          "title": "Xulosa",
          "points": [
            "Savolni tahlil qiling: mavzu, fikr, topshiriq.",
            "Thesis'da aniq pozitsiya va ikki sabab.",
            "Har body: topic sentence → tushuntirish → misol → bogʼlash.",
            "Conclusion — pozitsiya, yangi fikrsiz.",
            "250+ soʼz, ≈40 daqiqa, oxirida 5 daqiqa tekshiruv."
          ]
        }
      ],
      mistakes: [
        {
          "title": "Pozitsiya noaniq",
          "wrong": "This topic has both good and bad sides.",
          "right": "I firmly believe that the advantages of this trend outweigh the disadvantages.",
          "why": "Opinion savollarida aniq pozitsiya talab qilinadi. Usiz TR odatda Band 5 da qoladi.",
          "tip": "Pozitsiyani intro'da ayting va conclusion'da xuddi shuni takrorlang."
        },
        {
          "title": "Savolning bir qismiga javob bermaslik",
          "wrong": "(Faqat sabablar yozilgan, yechim yoʼq)",
          "right": "(Body 1 — sabablar, Body 2 — yechimlar)",
          "why": "Savolda ikki qism boʼlsa, ikkalasiga ham javob kerak. Bittasi tushib qolsa, TR keskin pasayadi.",
          "tip": "Savoldagi har bir «what / why / how» ni belgilab, har biriga paragraf ajrating."
        },
        {
          "title": "Mavzudan chetga chiqish",
          "wrong": "(Savol universitet narxi haqida, essay esa maktab formasi haqida)",
          "why": "Mavzuga aloqasi boʼlmagan fikrlar hisobga olinmaydi. Butunlay boshqa mavzu — juda past ball.",
          "tip": "Har paragrafdan keyin oʼzingizdan soʼrang: «Bu savolga javob beryaptimi?»"
        },
        {
          "title": "Soʼz soni kam",
          "why": "250 soʼzdan kam boʼlsa TR balli pasayadi, chunki fikrlar yetarlicha rivojlanmaydi.",
          "tip": "270–300 soʼzni maqsad qiling: intro ~50, har body ~90, conclusion ~40."
        },
        {
          "title": "Yodlangan shablonlar",
          "wrong": "In this day and age, it is a controversial issue that has sparked heated debate.",
          "right": "Many people believe that cities should ban private cars from their centres.",
          "why": "Examiner shablonlarni taniydi: ular soʼz soniga kirmaydi va LR ga yordam bermaydi.",
          "tip": "Intro'ni savolning paraphrase'i bilan boshlang."
        },
        {
          "title": "Savolni koʼchirib yozish",
          "wrong": "Some people think that university education should be free for everyone.",
          "right": "It is often argued that higher education should be provided free of charge.",
          "why": "Aynan koʼchirilgan soʼzlar hisobga olinmaydi.",
          "tip": "Sinonim va boshqa tuzilma ishlating: should be free → should be provided free of charge."
        },
        {
          "title": "Norasmiy til",
          "wrong": "Kids don't study enough and stuff like that.",
          "right": "Children do not devote enough time to their studies.",
          "why": "Qisqartmalar, «stuff», «kids», «a lot of» akademik uslubga mos emas.",
          "tip": "don't → do not, kids → children, a lot of → a great deal of / many."
        },
        {
          "title": "Artikllar",
          "wrong": "Government should invest more in education.",
          "right": "The government should invest more in education.",
          "why": "Aniq institutlar (the government, the internet) artikl bilan keladi. Bu oʼzbek tilida yoʼqligi uchun eng koʼp uchraydigan xato.",
          "tip": "Birlikdagi sanaladigan ot artiklsiz qolmaydi: a / an / the kerak."
        },
        {
          "title": "Subject–verb agreement",
          "wrong": "People has different opinions about this.",
          "right": "People have different opinions about this.",
          "why": "«People» koʼplik, shuning uchun «have». Bunday xatolar GRA ballini tushiradi.",
          "tip": "Tekshirishda har bir egani topib, feʼlni unga moslang: everyone is, people are."
        },
        {
          "title": "Run-on gaplar",
          "wrong": "Technology is useful, it saves a lot of time.",
          "right": "Technology is useful because it saves a great deal of time.",
          "why": "Ikki mustaqil gapni vergul bilan ulash grammatik xato.",
          "tip": "because, which, and, but bilan ulang yoki nuqta qoʼying."
        },
        {
          "title": "Bir xil soʼzni takrorlash",
          "wrong": "Education is important. Education helps people. Education is the key.",
          "right": "Education is vital, as it equips people with skills that help them throughout their lives.",
          "why": "Takrorlash LR ni pasaytiradi va matnni zerikarli qiladi.",
          "tip": "Sinonim va referencing ishlating: education → learning, it, this."
        },
        {
          "title": "Conclusion'da yangi fikr",
          "wrong": "In conclusion, … Also, the internet has made studying easier.",
          "right": "In conclusion, I believe free tuition would create a fairer society.",
          "why": "Conclusion'da yangi dalil rivojlantirilmaydi — bu tuzilmani buzadi (CC).",
          "tip": "Faqat pozitsiya va asosiy fikrlarni qisqa takrorlang."
        }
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
      lesson: [
        {
          "mood": "wave",
          "say": "Salom! Examiner qanday baho qoʼyishini bilsangiz, nimaga eʼtibor berishni bilasiz.",
          "title": "Baholash qanday ishlaydi",
          "body": "Har bir task 4 ta mezon boʼyicha 0–9 oraligʼida baholanadi. Har mezon teng — 25%. Task 2 natijasi Task 1 dan ikki baravar koʼproq taʼsir qiladi."
        },
        {
          "mood": "teach",
          "say": "Birinchi mezon — savolga qanchalik toʼliq javob berdingiz.",
          "title": "TA / TR",
          "points": [
            "Task 1 (TA): overview, asosiy xususiyatlar, toʼgʼri raqamlar, fikrsiz.",
            "Task 2 (TR): barcha qismlarga javob, aniq pozitsiya, rivojlangan va misolli fikrlar.",
            "Soʼz soni kam boʼlsa, aynan shu mezon tushadi."
          ]
        },
        {
          "mood": "teach",
          "say": "Ikkinchi mezon — matn qanchalik oson oʼqiladi.",
          "title": "CC — Coherence and Cohesion",
          "points": [
            "Paragraflar: har birida bitta markaziy fikr.",
            "Mantiqiy tartib: fikrlar bir-biridan kelib chiqadi.",
            "Bogʼlovchilar oʼrinli va meʼyorida.",
            "Referencing: this, these, the former, it."
          ]
        },
        {
          "mood": "thinking",
          "say": "Tekshiramiz!",
          "check": {
            "question": "Har bir mezon umumiy ballning qancha qismini tashkil qiladi?",
            "options": [
              "25%",
              "50%",
              "10%"
            ],
            "answer": "25%",
            "explain": "4 ta mezon teng ogʼirlikda: TA/TR, CC, LR, GRA — har biri 25%."
          }
        },
        {
          "mood": "teach",
          "say": "Uchinchi mezon — soʼz boyligi.",
          "title": "LR — Lexical Resource",
          "points": [
            "Mavzuga oid aniq soʼzlar va collocation (widen access, tackle a problem).",
            "Paraphrase: bir xil soʼzni takrorlamaslik.",
            "Spelling va soʼz shakli (economy / economic / economical).",
            "Kam uchraydigan soʼzlar — faqat maʼnosini aniq bilsangiz."
          ]
        },
        {
          "mood": "teach",
          "say": "Toʼrtinchi mezon — grammatika.",
          "title": "GRA — Grammatical Range and Accuracy",
          "points": [
            "Range: oddiy va murakkab gaplar aralash (relative clause, conditional, passive).",
            "Accuracy: xatosiz gaplar ulushi qanchalik koʼp.",
            "Punktuatsiya ham shu yerda baholanadi."
          ]
        },
        {
          "mood": "idea",
          "say": "Band 5, 6 va 7 orasidagi farqni bir qarashda koʼring.",
          "title": "Band 6 va Band 7",
          "points": [
            "TR: Band 6 — javob bor, baʼzi fikrlar yuzaki; Band 7 — fikrlar kengaytirilgan va dalillangan.",
            "CC: Band 6 — mantiqiy, lekin bogʼlanish mexanik; Band 7 — silliq oqim.",
            "LR: Band 6 — yetarli, xatolar bor; Band 7 — moslashuvchan, collocation bilan.",
            "GRA: Band 6 — xatolar tushunishga xalaqit bermaydi; Band 7 — koʼp gaplar xatosiz."
          ]
        },
        {
          "mood": "thinking",
          "say": "Qaysi mezon?",
          "check": {
            "question": "«Essay'da bir xil soʼz koʼp takrorlangan» — bu qaysi mezonga taʼsir qiladi?",
            "options": [
              "LR",
              "TR",
              "GRA"
            ],
            "answer": "LR",
            "explain": "Soʼzlarni takrorlash va paraphrase qilmaslik Lexical Resource ballini tushiradi."
          }
        },
        {
          "mood": "point",
          "say": "Ball qanday hisoblanadi?",
          "title": "Umumiy ball",
          "body": "Har task uchun 4 mezonning oʼrtachasi olinadi, keyin Task 2 ikki baravar ogʼirlik bilan qoʼshiladi va eng yaqin yarim ballga yaxlitlanadi. (Bu taxminiy hisob: IELTS aniq formulani eʼlon qilmagan.)",
          "examples": [
            {
              "en": "Task 1 = 6.0, Task 2 = 7.0 → (6.0 + 7.0 × 2) ÷ 3 ≈ 6.67 → 6.5",
              "uz": "Task 2 dagi har yarim ball umumiy natijaga koʼproq taʼsir qiladi."
            }
          ]
        },
        {
          "mood": "thinking",
          "say": "Hisoblab koʼring.",
          "check": {
            "question": "Task 1 = 7.0, Task 2 = 6.0. Writing taxminan qancha boʼladi?",
            "options": [
              "6.5",
              "7.0",
              "6.0"
            ],
            "answer": "6.5",
            "explain": "(7.0 + 6.0 × 2) ÷ 3 ≈ 6.33 → yaqin yarim ballga yaxlitlanib 6.5. Task 2 ogʼirroq boʼlgani uchun natija unga yaqinroq."
          }
        },
        {
          "mood": "idea",
          "say": "Endi har mezon boʼyicha ballni qanday oshirishni koʼramiz. Avval TR.",
          "title": "TR ni oshirish",
          "points": [
            "Savoldagi har bir qismni belgilang va har biriga javob bering.",
            "Pozitsiyani intro'da ayting va oxirigacha oʼzgartirmang.",
            "Har asosiy fikrni «nega?» va «masalan?» savollari bilan kengaytiring."
          ]
        },
        {
          "mood": "idea",
          "say": "CC va LR uchun amaliy odatlar.",
          "title": "CC va LR ni oshirish",
          "points": [
            "Yozishdan oldin 2 daqiqalik reja: har paragrafga bitta fikr.",
            "Har paragraf topic sentence bilan boshlansin.",
            "Mavzular boʼyicha collocation daftari tuting: raise awareness, pose a threat, widen access.",
            "Tekshirishda takrorlangan soʼzlarni sinonim yoki referencing bilan almashtiring."
          ]
        },
        {
          "mood": "write",
          "say": "GRA uchun — xilma-xil, lekin ishonchli tuzilmalar.",
          "title": "GRA ni oshirish",
          "body": "Murakkab tuzilmani faqat toʼgʼri ishlata olsangiz qoʼllang: xatoli murakkab gapdan xatosiz oddiy gap yaxshiroq.",
          "examples": [
            {
              "en": "Students who cannot afford fees often leave education early.",
              "uz": "Relative clause — maʼlumotni bitta gapga jamlaydi."
            },
            {
              "en": "If tuition were free, more young people would study.",
              "uz": "Second conditional — taxminiy natija."
            },
            {
              "en": "New schools have been built in rural areas.",
              "uz": "Passive — kim qilgani muhim boʼlmaganda."
            }
          ]
        },
        {
          "mood": "thinking",
          "say": "Oxirgi tekshiruv!",
          "check": {
            "question": "Qaysi odat GRA ballini oshirishga eng koʼp yordam beradi?",
            "options": [
              "Turli tuzilmalarni toʼgʼri ishlatib, oxirida xatolarni tekshirish",
              "Har gapni iloji boricha uzun qilish",
              "Faqat oddiy gaplar yozish"
            ],
            "answer": "Turli tuzilmalarni toʼgʼri ishlatib, oxirida xatolarni tekshirish",
            "explain": "GRA ham xilma-xillikni (range), ham aniqlikni (accuracy) baholaydi. Uzun, lekin xatoli gaplar ballni tushiradi."
          }
        },
        {
          "mood": "oops",
          "say": "Koʼp oʼquvchilar «murakkab soʼz = yuqori ball» deb oʼylaydi.",
          "title": "Xato: maʼnosini bilmagan soʼz",
          "mistake": {
            "wrong": "The government should ameliorate the conundrum of traffic.",
            "right": "The government should tackle the problem of traffic congestion.",
            "why": "Notoʼgʼri ishlatilgan «katta» soʼz LR ni pasaytiradi. Aniq collocation murakkab soʼzdan qimmatroq."
          }
        },
        {
          "mood": "oops",
          "say": "Bogʼlovchilarni koʼpaytirish CC ni oshirmaydi.",
          "title": "Xato: mexanik bogʼlovchilar",
          "mistake": {
            "wrong": "Firstly, … Secondly, … Thirdly, … Moreover, … Furthermore, …",
            "right": "The main reason is… This also means that… However, …",
            "why": "Har gap boshidagi bogʼlovchi Band 6 belgisi. Band 7 da fikrlar mantiqan va referencing bilan ulanadi."
          }
        },
        {
          "mood": "celebrate",
          "say": "Barakalla! Endi examiner koʼzi bilan oʼz ishingizni tekshira olasiz.",
          "title": "Xulosa",
          "points": [
            "4 mezon: TA/TR, CC, LR, GRA — har biri 25%.",
            "Task 2 ikki baravar ogʼir.",
            "Band 7: rivojlangan fikr, silliq oqim, aniq collocation, koʼp xatosiz gaplar.",
            "Yozib boʼlgach, har mezon boʼyicha bir martadan tekshiring."
          ]
        }
      ],
      mistakes: [
        {
          "title": "Faqat grammatikaga eʼtibor berish",
          "why": "Grammatika — 4 mezondan bittasi (25%). Pozitsiyasiz yoki rejasiz xatosiz essay ham Band 6 dan oshmaydi.",
          "tip": "Avval TR va CC: savolga javob va reja. Keyin LR va GRA."
        },
        {
          "title": "Maʼnosini bilmagan «katta» soʼzlar",
          "wrong": "This phenomenon exacerbates the amelioration of society.",
          "right": "This trend makes social problems worse.",
          "why": "Notoʼgʼri ishlatilgan soʼz LR ni tushiradi va matnni tushunarsiz qiladi.",
          "tip": "Aniq collocation'larni oʼrganing: make progress, raise awareness, pose a threat."
        },
        {
          "title": "Mexanik bogʼlovchilar",
          "wrong": "Firstly, … Secondly, … Moreover, … Furthermore, …",
          "why": "Har gap boshida bogʼlovchi — CC uchun Band 6 belgisi.",
          "tip": "Referencing ishlating: this, such, these, the former."
        },
        {
          "title": "Paragraflarga ajratmaslik",
          "why": "Bitta uzun blok CC ni keskin pasaytiradi — paragraf yoʼqligi Band 5 belgisi.",
          "tip": "Paragraflar orasida boʼsh qator qoldiring."
        },
        {
          "title": "Task 1 ga koʼp vaqt sarflash",
          "why": "Task 2 ikki baravar ogʼir. Task 1 da 30 daqiqa ketsa, essay chala qoladi.",
          "tip": "Task 1 — 20 daqiqa, Task 2 — 40 daqiqa. Koʼpchilik Task 2 dan boshlaydi."
        },
        {
          "title": "Tekshirishga vaqt qoldirmaslik",
          "why": "Artikl, -s va spelling xatolarining koʼpi oxirgi 3–5 daqiqada topiladi.",
          "tip": "Ikkala task uchun ham tekshirishga vaqt rejalashtiring."
        }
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
