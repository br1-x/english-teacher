import type { Guide } from "./types.ts"

export const READING_GUIDE: Guide = {
  id: "reading",
  title: "IELTS Reading",
  eyebrow: "Qoʼllanma",
  intro: "3 ta passage, 40 ta savol, 60 daqiqa. Har bir passage qanday tuzilganini, savol turlarini, vaqtni qanday taqsimlashni va koʼp uchraydigan xatolarni shu yerda oʼrganing.",
  prompts: [
    "False va Not Given farqini qanday ajrataman?",
    "Readingda 7.0 olish uchun nechta toʼgʼri javob kerak?",
    "Matching headings savolini qanday tez yechaman?",
  ],
  sections: [
    {
      id: "passage-1",
      label: "Passage 1",
      eyebrow: "Faktlar · tasviriy matn",
      summary: "Eng oson passage: biror narsa, joy, tarix yoki jarayon haqida faktlarga boy matn. Javoblar koʼpincha matnda deyarli aynan bor.",
      accent: "emerald",
      facts: [
        { label: "Savollar", value: "≈ 13 ta (1–13)" },
        { label: "Hajm", value: "≈ 700–900 soʼz" },
        { label: "Daraja", value: "B1 · B2" },
        { label: "Vaqt", value: "≈ 17 daqiqa" },
      ],
      blocks: [
        {
          title: "Passage 1 nima",
          text: "Passage 1 odatda tasviriy matn: biror ixtiro tarixi, hayvon yoki oʼsimlik, shahar, sport turi. Fikr-mulohazadan koʼra faktlar koʼp: sana, raqam, ism, joy. Savollar ham shu faktlarni tekshiradi, shuning uchun javob odatda matnda aniq yozilgan boʼladi.",
          tags: ["True / False / Not Given", "note completion", "table completion", "sentence completion", "short answer"],
          note: "PASSAGE 1 ⇒ facts · description",
        },
        {
          title: "Strategiya: qadamma-qadam",
          items: [
            "1-qadam: Savollarni oʼqing va kalit soʼzlarni belgilang: ism, sana, raqam, katta harf bilan yozilgan soʼzlar.",
            "2-qadam: Kalit soʼzni matndan koʼz bilan qidiring (scanning). Butun matnni sekin oʼqimang.",
            "3-qadam: Topgan joyingizda faqat atrofidagi 2–3 gapni oʼqing va javobni shu yerdan oling.",
            "4-qadam: Completion savollari matn tartibida keladi: 1-savol javobi 2-savoldan oldin joylashgan. Shu tartib qidiruvni qisqartiradi.",
            "5-qadam: Javobni matndan aynan koʼchiring: spelling ham, koʼplik shakli ham matndagidek boʼlsin.",
            "6-qadam: Passage 1 ga ≈ 17 daqiqadan koʼp sarflamang, keyingi passage'lar qiyinroq.",
          ],
        },
        {
          title: "Misol",
          examples: [
            { en: "Text: The first bicycles, built in the 1810s, had no pedals. Riders pushed themselves along with their feet. → Q: Early bicycles were moved by ____.", uz: "Savoldagi kalit soʼz «early bicycles». Matnda «riders pushed … with their feet» bor, demak javob: feet. Javob matndan aynan olinadi, «with» yoki «their» qoʼshilmaydi." },
          ],
        },
        {
          title: "Tuzoqlar",
          tone: "warn",
          items: [
            "Oʼz bilimingizga tayanish: «hamma biladi» deb javob yozsangiz, matnda boʼlmasa ball olinmaydi.",
            "True va False ni aralashtirish: matn aksini aytsa FALSE, umuman aytmasa NOT GIVEN.",
            "Spelling xatosi: matndagi soʼzning bitta harfi notoʼgʼri boʼlsa javob xato hisoblanadi.",
            "Soʼz chegarasidan oshish: «NO MORE THAN TWO WORDS» boʼlsa, uchinchi soʼz javobni buzadi.",
          ],
        },
        {
          title: "Band tip",
          tone: "tip",
          text: "Passage 1 ning maqsadi — eng kam xato bilan deyarli hamma javobni olish. Bu passage'dagi xatolar yuqori bandga oʼtishda eng arzon ball yoʼqotish boʼladi (ehtimol). Tezlik va aniqlik birga kerak: avval tez, keyin matn bilan tekshirib chiqing.",
        },
      ],
      prompts: [
        "Passage 1 da completion savollarini qanday tez topaman?",
        "Javobni matndan koʼchirganda qanday xato qilinadi?",
        "Passage 1 uchun kunlik qanday mashq qilay?",
      ],
      lesson: [
        {
          mood: "wave",
          title: "Passage 1 bilan tanishamiz",
          say: "Salom! Reading'ning birinchi matni — eng oson va eng tez yechiladigani.",
          body: "Passage 1 odatda tasviriy, faktlarga boy matn: ixtiro tarixi, hayvon yoki oʼsimlik, shahar, sport turi.",
          points: [
            "≈ 13 savol (1–13)",
            "≈ 700–900 soʼz",
            "Daraja: B1 · B2",
            "Tavsiya vaqti: ≈ 17 daqiqa",
          ],
        },
        {
          mood: "teach",
          title: "Reading formati",
          say: "Avval umumiy qoidani eslaylik.",
          points: [
            "3 ta matn, 40 ta savol, 60 daqiqa",
            "Paper testda javoblarni varaqaga koʼchirish ham shu 60 daqiqa ichida",
            "Notoʼgʼri javob uchun ball kamaytirilmaydi, shuning uchun boʼsh qoldirmang",
            "Passage 1 da savol turlari: TFNG, note, table, sentence completion, short answer",
          ],
        },
        {
          mood: "point",
          title: "Tekshiramiz",
          say: "Keling, tekshirib koʼramiz!",
          check: {
            question: "Reading'da paper testda javoblarni varaqaga koʼchirish uchun qoʼshimcha vaqt beriladimi?",
            options: [
              "Ha, 10 daqiqa",
              "Yoʼq",
              "Faqat computer testda",
            ],
            answer: "Yoʼq",
            explain: "Reading 60 daqiqa ichida javob varaqasini ham toʼldirasiz. Listening'dagidek qoʼshimcha 10 daqiqa yoʼq.",
          },
        },
        {
          mood: "teach",
          title: "True / False / Not Given",
          say: "Bu savol faktni matn bilan solishtiradi.",
          examples: [
            { en: "Text: The museum opened in 1998. → Q: The museum opened in the 1980s.", uz: "Matn aksini aytadi → FALSE" },
            { en: "Text: The museum opened in 1998. → Q: The museum was popular when it opened.", uz: "Matnda yoʼq → NOT GIVEN" },
            { en: "Text: Visitor numbers doubled in the first year. → Q: More people came over time.", uz: "Paraphrase → TRUE" },
          ],
        },
        {
          mood: "oops",
          say: "Ehtiyot boʼling — bu xato juda koʼp uchraydi!",
          mistake: {
            wrong: "Oʼz bilimimga koʼra bu toʼgʼri → TRUE",
            right: "Faqat matnga tayanish → NOT GIVEN",
            why: "Javob faqat matnda yozilganiga asoslanadi, umumiy bilimga emas.",
          },
        },
        {
          mood: "point",
          title: "Kuchli soʼz",
          say: "Qani, bilimingizni sinaymiz!",
          check: {
            question: "Matn: «Some species migrate in winter.» Savol: «All species migrate in winter.»",
            options: [
              "TRUE",
              "FALSE",
              "NOT GIVEN",
            ],
            answer: "FALSE",
            explain: "some va all bir xil emas: matn «hammasi» emas, «baʼzilari» deydi, shuning uchun savol aksini aytadi.",
          },
        },
        {
          mood: "teach",
          title: "Completion savollari",
          say: "Note va table completion da javob matndan aynan olinadi.",
          body: "Completion savollari matn tartibida keladi: 3-savol javobi 2 va 4-savol javoblari orasida boʼladi.",
          examples: [
            { en: "Notes: The first bicycles had no ____.", uz: "Matn: «The first bicycles, built in the 1810s, had no pedals.» Javob: pedals" },
          ],
        },
        {
          mood: "celebrate",
          title: "Xulosa",
          say: "Barakalla! Passage 1 ni tez va aniq yechishni bilasiz.",
          points: [
            "Faktlarga boy matn, ≈ 13 savol",
            "TFNG: qarshi gap → FALSE, yoʼq → NOT GIVEN",
            "Completion javobini matndan aynan koʼchiring",
            "Scanning bilan kalit soʼzni toping",
            "≈ 17 daqiqada tugating",
          ],
        },
      ],
      mistakes: [
        {
          title: "Javobni notoʼgʼri koʼchirish",
          wrong: "enviroment",
          right: "environment",
          why: "Matndan koʼchirilgan soʼzda bitta harf xatosi ham javobni xato qiladi.",
          tip: "Javobni yozgach, matndagi soʼz bilan harfma-harf solishtiring.",
        },
        {
          title: "Koʼplik shaklini oʼzgartirish",
          wrong: "pedal",
          right: "pedals",
          why: "Matndagi shakl aynan saqlanadi.",
          tip: "Boʼshliq oldidagi soʼz (a / many / several) shaklni koʼrsatadi.",
        },
        {
          title: "Oʼz bilimiga tayanish",
          wrong: "Hamma biladi → TRUE",
          right: "Matnda yoʼq → NOT GIVEN",
          why: "IELTS faqat matnni tekshiradi.",
          tip: "Har javob uchun matndan dalil gapni toping.",
        },
        {
          title: "FALSE va NOT GIVEN ni adashtirish",
          wrong: "Maʼlumot yoʼq → FALSE",
          right: "Maʼlumot yoʼq → NOT GIVEN",
          why: "FALSE uchun matn aksini aytishi kerak.",
          tip: "«Matnda bunga qarshi gap bormi?» deb soʼrang.",
        },
      ],
    },
    {
      id: "passage-2",
      label: "Passage 2",
      eyebrow: "Ish · jamiyat · tushuntirish",
      summary: "Oʼrta qiyinlikdagi matn: muammo va yechim, tadqiqot natijalari, biror sohaning rivojlanishi. Paragraflar harflar bilan belgilanadi (A, B, C…).",
      accent: "sky",
      facts: [
        { label: "Savollar", value: "≈ 13 ta (14–26)" },
        { label: "Hajm", value: "≈ 800–1000 soʼz" },
        { label: "Daraja", value: "B2" },
        { label: "Vaqt", value: "≈ 20 daqiqa" },
      ],
      blocks: [
        {
          title: "Passage 2 nima",
          text: "Passage 2 koʼpincha biror muammo, loyiha yoki tadqiqotni tushuntiradi. Paragraflar A, B, C… harflari bilan belgilanadi, chunki matching savollari aynan paragraflarga tayanadi.",
          tags: ["matching headings", "matching information", "matching features", "multiple choice", "summary completion"],
          note: "PASSAGE 2 ⇒ paragraphs A–G · matching",
        },
        {
          title: "Matching headings",
          text: "Har paragrafga mos sarlavhani tanlaysiz. Sarlavha paragrafning ASOSIY gʼoyasi, bitta detali emas. Odatda sarlavhalar paragraflardan koʼp boʼladi (ehtimol bittasi ortiqcha), va misol uchun berilgan sarlavha qayta ishlatilmaydi.",
          items: [
            "Paragrafning birinchi va oxirgi gapini oʼqing, oʼrtasini koʼz bilan oʼtkazing.",
            "Paragrafni bitta gap bilan oʼzingiz xulosa qiling, keyin sarlavhalarga qarang.",
            "Ishonchingiz komil boʼlgan sarlavhani roʼyxatdan chizib tashlang.",
          ],
        },
        {
          title: "Matching information va matching features",
          text: "«Which paragraph contains…?» (matching information) savollari tartibsiz keladi va baʼzi paragraflar ishlatilmaydi yoki bir necha marta ishlatiladi. Matching features'da (olim ↔ fikr) avval matndagi barcha ismlarni belgilab chiqing.",
          examples: [
            { en: "NB You may use any letter more than once.", uz: "Bitta olim yoki paragraf bir nechta fikrga mos kelishi mumkin. Bu qatorni oʼqimaslik ball yoʼqotadi." },
          ],
        },
        {
          title: "Strategiya: qadamma-qadam",
          items: [
            "1-qadam: Passage'ni 2–3 daqiqada skimming qiling: har paragraf uchun 3–4 soʼzli izoh yozing.",
            "2-qadam: Matching headings'ni yeching: avval ravshan sarlavhalar, keyin qolganlari.",
            "3-qadam: Summary completion'ga oʼting: box dagi soʼzni gapga ham maʼno, ham grammatika jihatidan mos qilib tanlang.",
            "4-qadam: Matching information ni oxirida yeching: matnni yaxshi tanib olganingizda qidirish osonroq.",
          ],
        },
        {
          title: "Tuzoqlar",
          tone: "warn",
          items: [
            "Detal haqidagi sarlavha: paragrafda eslatilgan bitta narsa tuzoq boʼladi, asosiy gʼoyani qidiring.",
            "Bir xil soʼzga ilinish: sarlavha va paragrafda bir xil soʼz boʼlishi javob degani emas. Maʼno boʼyicha moslang.",
            "«NB» qatorini oʼqimaslik: harfni qayta ishlatish mumkinligini unutmang.",
          ],
        },
        {
          title: "Band tip",
          tone: "tip",
          text: "Passage 2 da matching savollari butun testdagi ballning katta qismini tashkil qiladi. Bu yerda 1–2 ta xatoga yoʼl qoʼyish mumkin, lekin matching headings ni chala yechib qoʼymang — har bir toʼgʼri sarlavha alohida ball (ehtimol).",
        },
      ],
      prompts: [
        "Matching headings savolida qanday adashmaslik kerak?",
        "Matching information'ni nega oxirida qilish kerak?",
        "Passage 2 da vaqtni qanday tejayman?",
      ],
      lesson: [
        {
          mood: "wave",
          title: "Passage 2",
          say: "Endi Passage 2 — oʼrta qiyinlikdagi matn.",
          body: "Odatda muammo va yechim, tadqiqot natijalari yoki biror sohaning rivojlanishi haqida. Paragraflar A, B, C... harflari bilan belgilanadi.",
          points: [
            "≈ 13 savol (14–26)",
            "≈ 800–1000 soʼz",
            "Daraja: B2",
            "Tavsiya vaqti: ≈ 20 daqiqa",
          ],
        },
        {
          mood: "teach",
          title: "Savol turlari",
          say: "Passage 2 da matching savollari koʼp.",
          points: [
            "Matching headings: paragrafga sarlavha",
            "Matching information: maʼlumot qaysi paragrafda",
            "Matching features: fikr ↔ olim yoki narsa",
            "Multiple choice va summary completion",
          ],
        },
        {
          mood: "read",
          title: "Matching headings",
          say: "Sarlavha paragrafning ASOSIY gʼoyasi, bitta detali emas.",
          body: "Paragrafning birinchi va oxirgi gapini oʼqing, oʼrtasini koʼz bilan oʼtkazing. Keyin sarlavhalarga qarang.",
          examples: [
            { en: "Paragraph about why a project failed, mentioning cost once.", uz: "«High costs» emas, «Reasons for failure» — asosiy gʼoya." },
          ],
        },
        {
          mood: "point",
          title: "Tekshiramiz",
          say: "Keling, tekshirib koʼramiz!",
          check: {
            question: "Matching headings da sarlavha nimani aks ettiradi?",
            options: [
              "Paragrafdagi birinchi raqamni",
              "Paragrafning asosiy gʼoyasini",
              "Paragrafdagi eng uzun gapni",
            ],
            answer: "Paragrafning asosiy gʼoyasini",
            explain: "Bitta detal haqidagi sarlavha odatda tuzoq boʼladi. Sarlavha butun paragrafni qamrab olishi kerak.",
          },
        },
        {
          mood: "oops",
          say: "Ehtiyot boʼling — bu xato juda koʼp uchraydi!",
          mistake: {
            wrong: "Paragrafda «cost» soʼzi bor → «The cost of the project»",
            right: "Asosiy gʼoya → «Why the project was abandoned»",
            why: "Bitta soʼz mos kelgani sarlavha toʼgʼri degani emas.",
          },
        },
        {
          mood: "teach",
          title: "Matching information",
          say: "«Which paragraph contains...?» — bu tartibsiz savol.",
          body: "Javoblar matn tartibida emas, baʼzi paragraflar ishlatilmaydi yoki ikki marta ishlatiladi. Uni boshqa savollardan keyin, matnni yaxshi tanib olganda bajaring.",
        },
        {
          mood: "idea",
          title: "Paraphrase",
          say: "Matching variantlari matnda boshqa soʼzlar bilan yozilgan.",
          examples: [
            { en: "Q: a solution to the problem → Text: one way to tackle this issue", uz: "solution = way to tackle; problem = issue" },
            { en: "Q: an unexpected result → Text: the findings surprised researchers", uz: "unexpected = surprised" },
          ],
        },
        {
          mood: "celebrate",
          title: "Xulosa",
          say: "Ajoyib! Passage 2 ning tuzoqlarini endi bilasiz.",
          points: [
            "Paragraflar A–G, matching savollari koʼp",
            "Sarlavha — asosiy gʼoya, detal emas",
            "Matching information ni oxirida yeching",
            "«NB» koʼrsatmasini oʼqing",
            "≈ 20 daqiqa",
          ],
        },
      ],
      mistakes: [
        {
          title: "Detal haqidagi sarlavhani tanlash",
          wrong: "Paragrafda eslatilgan bitta narsa",
          right: "Paragrafning asosiy gʼoyasi",
          why: "Sarlavhalar roʼyxatida detallarga mos tuzoqlar ataylab qoʼyiladi.",
          tip: "Paragrafni bitta gap bilan oʼzingiz xulosa qiling, keyin sarlavhani qidiring.",
        },
        {
          title: "«NB» qatorini oʼqimaslik",
          wrong: "Harfni faqat bir marta ishlatish",
          right: "NB boʼlsa, qayta ishlatish",
          why: "Bitta olim yoki paragraf bir nechta fikrga mos kelishi mumkin.",
          tip: "Koʼrsatmani har doim toʼliq oʼqing.",
        },
        {
          title: "Matching information ni birinchi yechish",
          wrong: "Butun matnni har savol uchun qayta oʼqish",
          right: "Boshqa savollardan keyin yechish",
          why: "Bu savollar tartibsiz, koʼp vaqt oladi.",
          tip: "Paragraflar yoniga qisqa izoh yozib boring.",
        },
        {
          title: "Summary da grammatikani tekshirmaslik",
          wrong: "Maʼnosi mos, lekin feʼl shakli notoʼgʼri soʼz",
          right: "Gapga toʼliq mos soʼz",
          why: "Box dagi bir nechta soʼz maʼnoga yaqin boʼladi, faqat bittasi grammatik toʼgʼri.",
          tip: "Tayyor gapni ovoz chiqarmasdan oʼqib koʼring.",
        },
      ],
    },
    {
      id: "passage-3",
      label: "Passage 3",
      eyebrow: "Akademik · argument · eng qiyin",
      summary: "Eng uzun va eng qiyin passage: muallif fikri, bahsli gʼoyalar, mavhum akademik til. Paraphrase eng kuchli shu yerda.",
      accent: "rose",
      facts: [
        { label: "Savollar", value: "≈ 14 ta (27–40)" },
        { label: "Hajm", value: "≈ 900–1100 soʼz" },
        { label: "Daraja", value: "B2 · C1" },
        { label: "Vaqt", value: "≈ 23 daqiqa" },
      ],
      blocks: [
        {
          title: "Passage 3 nima",
          text: "Passage 3 koʼpincha argumentli matn: muallif biror nazariyani tahlil qiladi, boshqa olimlarning fikrlarini keltiradi va oʼz pozitsiyasini bildiradi. Psixologiya, falsafa, til, ilm-fan tarixi koʼp uchraydi.",
          tags: ["Yes / No / Not Given", "multiple choice", "matching sentence endings", "summary completion (box)", "matching features"],
          note: "PASSAGE 3 ⇒ argument · writer's views",
        },
        {
          title: "Yes / No / Not Given",
          text: "Bu yerda faktlar emas, MUALLIFNING FIKRI tekshiriladi. «Yes» — muallif shunday hisoblaydi, «No» — muallif aksini hisoblaydi, «Not Given» — muallif bu haqda fikr bildirmagan.",
          examples: [
            { en: "Text: It would be a mistake to assume that technology alone can solve this problem. → Q: Technology is the only solution to the problem.", uz: "Muallif buni xato deb hisoblaydi → NO." },
            { en: "Text: Many researchers believe the theory is outdated. → Q: The writer believes the theory is outdated.", uz: "Bu tadqiqotchilar fikri, muallifniki emas → NOT GIVEN." },
          ],
        },
        {
          title: "Multiple choice va matching sentence endings",
          items: [
            "Multiple choice: avval savol oʼzagini (stem) oʼqing, variantlarni keyin. Har variantni matn bilan solishtiring.",
            "«The writer's main purpose is…» savoli odatda butun matn haqida: oxirgi paragrafni ham, birinchisini ham hisobga oling.",
            "Matching sentence endings: gap boshidagi kalit soʼzni matndan topib, maʼno va grammatika jihatidan mos oxirini tanlang.",
          ],
        },
        {
          title: "Strategiya: qadamma-qadam",
          items: [
            "1-qadam: Muallif ovozini belgilang: however, I would argue, it seems unlikely, arguably kabi soʼzlarni tagiga chizing.",
            "2-qadam: YNNG savollarida muallifning egasini tekshiring: «many researchers believe» — bu muallif emas.",
            "3-qadam: MCQ da ikki variant qolsa, matndagi aniq dalilga qarang.",
            "4-qadam: Bir savolga 2 daqiqadan koʼp sarflasangiz, taxminiy javob yozib keyingisiga oʼting.",
          ],
        },
        {
          title: "Tuzoqlar",
          tone: "warn",
          items: [
            "Boshqalar fikrini muallifniki deb olish: «claim», «believe», «argue» oldidagi egani tekshiring.",
            "Toʼgʼri, lekin keraksiz variant: MCQ distractorlari koʼpincha matnda haqiqatan yozilgan boʼladi.",
            "Hedging soʼzlarini eʼtiborsiz qoldirish: may, might, seems, arguably fikrning kuchini oʼzgartiradi.",
          ],
        },
        {
          title: "Band tip",
          tone: "tip",
          text: "Passage 3 ga eng koʼp vaqt qoldiring, lekin uni tugatish shart emas: 1 va 2 ni tezroq yechsangiz, 3 uchun vaqt yetadi (ehtimol). Yuqori bandga tushmaydigan asosiy sabab — Passage 3 da «ishonchli» deb taxmin qilib qoʼyilgan javoblar.",
        },
      ],
      prompts: [
        "Yes/No/Not Given va True/False/Not Given farqi nima?",
        "Muallif fikrini qanday aniqlayman?",
        "Passage 3 ga vaqt yetmasa nima qilay?",
      ],
      lesson: [
        {
          mood: "wave",
          title: "Passage 3 — eng qiyin matn",
          say: "Passage 3 ga keldik — eng uzun va eng qiyin matn. Birga yengamiz!",
          body: "Koʼpincha argumentli matn: muallif nazariyani tahlil qiladi, olimlar fikrini keltiradi va oʼz pozitsiyasini bildiradi.",
          points: [
            "≈ 14 savol (27–40)",
            "≈ 900–1100 soʼz",
            "Daraja: B2 · C1",
            "Tavsiya vaqti: ≈ 23 daqiqa",
          ],
        },
        {
          mood: "read",
          title: "Yes / No / Not Given",
          say: "TFNG faktni, YNNG esa MUALLIFNING FIKRINI tekshiradi.",
          points: [
            "YES — muallif shunday hisoblaydi",
            "NO — muallif aksini hisoblaydi",
            "NOT GIVEN — muallif bu haqda fikr bildirmagan",
          ],
        },
        {
          mood: "point",
          title: "Tekshiramiz",
          say: "Keling, tekshirib koʼramiz!",
          check: {
            question: "Yes/No/Not Given nimani tekshiradi?",
            options: [
              "Faktlarni",
              "Muallifning fikrini",
              "Grammatikani",
            ],
            answer: "Muallifning fikrini",
            explain: "YNNG muallifning qarashlari haqida. Fakt haqidagi savollar TFNG da tekshiriladi.",
          },
        },
        {
          mood: "teach",
          title: "Boshqalar fikri va muallif fikri",
          say: "Eng katta tuzoq — boshqalarning fikrini muallifniki deb oʼylash.",
          examples: [
            { en: "Text: Many researchers believe the theory is outdated. → Q: The writer believes the theory is outdated.", uz: "Bu tadqiqotchilar fikri → NOT GIVEN" },
            { en: "Text: It would be a mistake to assume technology alone can solve this. → Q: Technology is the only solution.", uz: "Muallif rad etadi → NO" },
          ],
        },
        {
          mood: "oops",
          say: "Ehtiyot boʼling — bu xato juda koʼp uchraydi!",
          mistake: {
            wrong: "«Many researchers believe X» → Writer believes X: YES",
            right: "→ NOT GIVEN (muallif oʼz fikrini aytmagan)",
            why: "Boshqalar fikri muallif fikri emas.",
          },
        },
        {
          mood: "point",
          title: "Kichik sinov",
          say: "Qani, bilimingizni sinaymiz!",
          check: {
            question: "Matn: «Critics claim the plan is too costly.» Savol: «The writer thinks the plan is too costly.»",
            options: [
              "YES",
              "NO",
              "NOT GIVEN",
            ],
            answer: "NOT GIVEN",
            explain: "Bu tanqidchilar fikri, muallifniki emas. Muallif oʼz fikrini bildirmagan.",
          },
        },
        {
          mood: "celebrate",
          title: "Xulosa",
          say: "Zoʼr! Endi eng qiyin matn ham sizga qoʼrqinchli emas.",
          points: [
            "Argumentli matn, ≈ 14 savol",
            "YNNG — muallif fikri",
            "Boshqalar fikri ≠ muallif fikri",
            "MCQ da toʼgʼri, lekin keraksiz variantlardan saqlaning",
            "≈ 23 daqiqa qoldiring",
          ],
        },
      ],
      mistakes: [
        {
          title: "Boshqalar fikrini muallifniki deb olish",
          wrong: "Researchers believe X → YES",
          right: "→ NOT GIVEN",
          why: "YNNG faqat muallifning oʼz qarashini tekshiradi.",
          tip: "«claim», «believe», «argue» oldidagi egani tekshiring.",
        },
        {
          title: "NO va NOT GIVEN ni adashtirish",
          wrong: "Fikr bildirilmagan → NO",
          right: "→ NOT GIVEN",
          why: "NO uchun muallif aksini aytishi kerak.",
          tip: "Matnda muallifning qarshi gapini toping.",
        },
        {
          title: "Hedging soʼzlarini eʼtiborsiz qoldirish",
          wrong: "«may» = «definitely»",
          right: "«may» — ehtimol",
          why: "may, might, seems, arguably fikrning kuchini oʼzgartiradi.",
          tip: "Savoldagi va matndagi ishonch darajasini solishtiring.",
        },
        {
          title: "Vaqt yetmay qolishi",
          wrong: "Passage 1 ga ortiqcha vaqt",
          right: "Passage 3 ga ≈ 23 daqiqa",
          why: "Eng qiyin matn oxirida keladi.",
          tip: "17 / 20 / 23 daqiqa rejasiga amal qiling.",
        },
      ],
    },
  ],
  extras: [
    {
      id: "overview",
      label: "Umumiy maʼlumot",
      eyebrow: "Imtihon formati",
      summary: "Vaqt, passage'lar, javoblarni koʼchirish, Academic va General Training farqi va ball jadvali.",
      accent: "brand",
      facts: [
        { label: "Savollar", value: "40 ta" },
        { label: "Vaqt", value: "60 daqiqa" },
        { label: "Passage", value: "3 ta" },
        { label: "Har savol", value: "1 ball" },
      ],
      blocks: [
        {
          title: "Format",
          items: [
            "60 daqiqa ichida 3 ta matn va 40 ta savol.",
            "Listening'dan farqli oʼlaroq, javoblarni koʼchirish uchun qoʼshimcha vaqt berilmaydi: paper testda javob varaqasini shu 60 daqiqa ichida toʼldirasiz.",
            "Computer testda javobni darhol ekranga yozasiz va matnni highlight qilishingiz mumkin.",
            "Notoʼgʼri javob uchun ball kamaytirilmaydi: hech bir savolni boʼsh qoldirmang.",
          ],
        },
        {
          title: "Vaqt rejasi",
          table: {
            head: ["Passage", "Vaqt", "Nima uchun"],
            rows: [
              ["Passage 1", "≈ 17 daqiqa", "Eng oson, tez yeching"],
              ["Passage 2", "≈ 20 daqiqa", "Matching savollari vaqt oladi"],
              ["Passage 3", "≈ 23 daqiqa", "Eng qiyin, eng koʼp vaqt"],
            ],
          },
          note: "Jami 60 daqiqa: 17 + 20 + 23. Taxminiy reja, oʼzingizga moslang.",
        },
        {
          title: "Soʼz chegarasi",
          text: "«NO MORE THAN TWO WORDS» boʼlsa, 3 ta soʼz yozgan javob xato hisoblanadi, hatto maʼnosi toʼgʼri boʼlsa ham. «ONE WORD AND/OR A NUMBER» boʼlsa, «15 kilometres» toʼgʼri, «about 15 kilometres» xato.",
        },
        {
          title: "Academic va General Training",
          items: [
            "Academic: 3 ta uzun akademik matn (jurnal, kitob, gazetadan).",
            "General Training: Section 1 kundalik qisqa matnlar (eʼlon, reklama), Section 2 ish bilan bogʼliq matnlar, Section 3 bitta uzunroq umumiy matn.",
            "Savol turlari oʼxshash, lekin band boʼyicha ball jadvali farq qiladi (ehtimol General Training da bir xil band uchun koʼproq toʼgʼri javob kerak).",
          ],
        },
        {
          title: "Ball jadvali (Academic, taxminiy)",
          table: {
            head: ["Toʼgʼri javob", "Band"],
            rows: [
              ["39–40", "9.0"],
              ["37–38", "8.5"],
              ["35–36", "8.0"],
              ["33–34", "7.5"],
              ["30–32", "7.0"],
              ["27–29", "6.5"],
              ["23–26", "6.0"],
              ["19–22", "5.5"],
              ["15–18", "5.0"],
              ["13–14", "4.5"],
              ["10–12", "4.0"],
            ],
          },
          note: "Jadval testdan testga biroz oʼzgaradi: bu taxminiy qiymatlar.",
        },
      ],
      prompts: [
        "Readingda vaqtni qanday taqsimlayman?",
        "General Training va Academic Reading farqi nima?",
        "Javob varaqasini qachon toʼldirish kerak?",
      ],
      lesson: [
        {
          mood: "wave",
          title: "Imtihon formati",
          say: "Salom! Avval Reading imtihonining umumiy tuzilishini koʼrib chiqamiz.",
          body: "Reading 60 daqiqa davom etadi: 3 ta matn va 40 ta savol. Har bir toʼgʼri javob 1 ball.",
          points: [
            "3 ta matn, 40 ta savol",
            "60 daqiqa, javob koʼchirish ham ichida",
            "Har bir toʼgʼri javob 1 ball",
          ],
        },
        {
          mood: "timer",
          title: "Vaqt rejasi",
          say: "Vaqtni boshqarish — Reading'ning asosiy koʼnikmasi.",
          points: [
            "Passage 1: ≈ 17 daqiqa",
            "Passage 2: ≈ 20 daqiqa",
            "Passage 3: ≈ 23 daqiqa",
          ],
          mistake: {
            wrong: "Passage 1 ga 25 daqiqa sarflash",
            right: "≈ 17 daqiqada tugatish",
            why: "Passage 2 va 3 qiyinroq, ularga koʼproq vaqt kerak.",
          },
        },
        {
          mood: "point",
          title: "Tekshiramiz",
          say: "Keling, tekshirib koʼramiz!",
          check: {
            question: "Paper testda javob varaqasini qachon toʼldirasiz?",
            options: [
              "Testdan keyin 10 daqiqa ichida",
              "Shu 60 daqiqa ichida",
              "Faqat oxirgi passage dan keyin",
            ],
            answer: "Shu 60 daqiqa ichida",
            explain: "Reading da qoʼshimcha koʼchirish vaqti yoʼq. Varaqani passage tugagach toʼldirib boring.",
          },
        },
        {
          mood: "teach",
          title: "Soʼz chegarasi",
          say: "Soʼz chegarasi — eng oddiy, lekin eng koʼp xato qilinadigan qoida.",
          examples: [
            { en: "NO MORE THAN TWO WORDS → «a large wooden frame» (3 soʼz)", uz: "Xato: uchta soʼz boʼldi." },
            { en: "ONE WORD AND/OR A NUMBER → «15 kilometres»", uz: "Toʼgʼri: bitta soʼz va raqam." },
          ],
        },
        {
          mood: "idea",
          title: "Academic yoki General Training",
          say: "Savol turlari oʼxshash, lekin matnlar farq qiladi.",
          points: [
            "Academic: 3 ta uzun akademik matn",
            "General Training: kundalik va ish matnlari, Section 3 — bitta uzun matn",
            "Har ikkisida ham 40 ta savol va 60 daqiqa",
          ],
        },
        {
          mood: "celebrate",
          title: "Xulosa",
          say: "Barakalla! Imtihon formatini endi bilasiz.",
          points: [
            "60 daqiqa, 3 passage, 40 savol",
            "Javobni koʼchirish uchun vaqt alohida berilmaydi",
            "Soʼz chegarasiga qatʼiy amal qiling",
            "Vaqtni 17 / 20 / 23 daqiqa boʼyicha rejalashtiring",
          ],
        },
      ],
      mistakes: [
        {
          title: "Javob varaqasini oxirida toʼldirish",
          wrong: "Hamma javobni testdan keyin koʼchirish",
          right: "Har passage tugaganda varaqaga yozish",
          why: "Paper testda vaqt tugab, varaqa boʼsh qolishi mumkin.",
          tip: "Har passage tugaganda 1–2 daqiqa ajrating.",
        },
        {
          title: "Soʼz chegarasini eʼtiborsiz qoldirish",
          wrong: "«about 15 kilometres» (3 soʼz)",
          right: "«15 kilometres» (ONE WORD AND/OR A NUMBER)",
          why: "Koʼrsatilgan chegara oshsa, toʼgʼri maʼno ham xato hisoblanadi.",
          tip: "Savoldagi «NO MORE THAN…» yoki «ONE WORD…» ni tagiga chizing.",
        },
        {
          title: "Vaqtni notoʼgʼri rejalashtirish",
          wrong: "Passage 1 ga 25 daqiqa",
          right: "≈ 17 daqiqa",
          why: "Oxirgi matnlarga vaqt yetmay qoladi.",
          tip: "Har passage oxirida soatga qarang.",
        },
        {
          title: "Academic va General Training ni adashtirish",
          wrong: "General Training da Academic matnlari",
          right: "General Training da kundalik va ish matnlari",
          why: "Matn turi imtihon turiga qarab farq qiladi.",
          tip: "Oʼz imtihon turingizni tekshirib, shu turdagi matnlar bilan mashq qiling.",
        },
      ],
    },
    {
      id: "skimming",
      label: "Skimming va scanning",
      eyebrow: "Tez oʼqish usullari",
      summary: "Butun matnni sekin oʼqishga vaqt yetmaydi. Skimming umumiy gʼoyani, scanning esa aniq soʼzni tez topish uchun.",
      accent: "violet",
      facts: [
        { label: "Skimming", value: "2–3 daqiqa" },
        { label: "Scanning", value: "Har savolga ≈ 30 soniya (taxminiy)" },
        { label: "Detal", value: "Faqat kerakli 2–3 gap" },
      ],
      blocks: [
        {
          title: "Skimming: umumiy gʼoya",
          items: [
            "Sarlavha, kichik sarlavha va rasm izohlarini oʼqing.",
            "Har paragrafning birinchi gapini (topic sentence) va oxirgi gapini oʼqing.",
            "Har paragraf yoniga 2–3 soʼzli izoh yozing: «A: history», «B: problems», «C: solutions».",
            "Butun matnga 2–3 daqiqadan koʼp sarflamang.",
          ],
        },
        {
          title: "Scanning: aniq soʼzni topish",
          text: "Savoldagi oʼzgarmaydigan kalit soʼzni matndan koʼz bilan qidirasiz, matnni oʼqimaysiz. Eng yaxshi kalit soʼzlar:",
          tags: ["ismlar", "sanalar", "raqamlar", "foizlar", "katta harfli soʼzlar", "ilmiy atamalar"],
        },
        {
          title: "Detailed reading",
          text: "Kalit soʼzni topgach, faqat uning atrofidagi 2–3 gapni diqqat bilan oʼqing: javob shu yerda. Butun paragrafni qayta oʼqish vaqt yoʼqotadi.",
        },
        {
          title: "Savollar tartibi",
          items: [
            "Matn tartibida: TFNG, YNNG, completion (koʼpchilik), multiple choice, matching sentence endings.",
            "Tartibsiz: matching headings, matching information, matching features.",
            "Tartibli savollarda 5-savol javobi 4 va 6-savol javoblari orasida joylashadi: bu qidiruvni qisqartiradi.",
          ],
        },
        {
          title: "Tuzoqlar",
          tone: "warn",
          items: [
            "Hamma soʼzni oʼqishga urinish: vaqt tugaydi va asosiy gʼoya ham esda qolmaydi.",
            "Scanning da faqat aynan bir xil soʼzni qidirish: javob sinonim bilan yozilgan boʼlishi mumkin.",
          ],
        },
        {
          title: "Band tip",
          tone: "tip",
          text: "Skimming va scanning Passage 2 va 3 da eng katta vaqtni tejaydi. Mashq qilishda har bir paragraf uchun 3–4 soʼzli izoh yozish odatini shakllantiring (ehtimol bu ogʼzaki ham yaxshi ishlaydi).",
        },
      ],
      prompts: [
        "Skimming va scanning farqi nima?",
        "Topic sentence nima va uni qanday topaman?",
        "Matnni oʼqimasdan javob topish mumkinmi?",
      ],
      lesson: [
        {
          mood: "wave",
          title: "Tez oʼqish",
          say: "Salom! Bugun matnni sekin oʼqimasdan qanday tez ishlashni oʼrganamiz.",
          body: "Reading'da vaqt eng katta muammo. Ikki asosiy usul bor: skimming va scanning.",
        },
        {
          mood: "read",
          title: "Skimming",
          say: "Skimming — matnning umumiy gʼoyasini tez olish.",
          points: [
            "Sarlavha va kichik sarlavhalarni oʼqing",
            "Har paragrafning birinchi va oxirgi gapini oʼqing",
            "Har paragraf uchun 2–3 soʼzli izoh yozing",
          ],
        },
        {
          mood: "search",
          title: "Scanning",
          say: "Scanning — aniq soʼzni koʼz bilan qidirish.",
          body: "Savoldagi ism, sana yoki raqamni matnda qidiring. Topgach, faqat atrofidagi 2–3 gapni oʼqing.",
          examples: [
            { en: "Q: What year did the museum open? → Scan: 1998", uz: "Raqam topildi — uning atrofidagi gapni oʼqing." },
          ],
        },
        {
          mood: "point",
          title: "Tekshiramiz",
          say: "Keling, tekshirib koʼramiz!",
          check: {
            question: "Scanning da nimani qidirasiz?",
            options: [
              "Butun matnning har bir gapini",
              "Oʼzgarmaydigan kalit soʼzni",
              "Muallifning fikrini",
            ],
            answer: "Oʼzgarmaydigan kalit soʼzni",
            explain: "Scanning da ism, sana yoki raqam kabi oʼzgarmas soʼz qidiriladi, matn oʼqilmaydi.",
          },
        },
        {
          mood: "oops",
          say: "Oops! Koʼpchilik shu yerda vaqtni boy beradi.",
          mistake: {
            wrong: "Butun paragrafni har savol uchun qayta oʼqish",
            right: "Kalit soʼzni topib, faqat atrofidagi 2–3 gapni oʼqish",
            why: "Butun paragrafni takror oʼqish vaqtni tugatadi.",
          },
        },
        {
          mood: "idea",
          title: "Tartib",
          say: "Savollar tartibini ham ishlating.",
          points: [
            "Matn tartibidagi savollarda javoblar ham shu tartibda",
            "Tartibsiz savollar (matching) oxirida",
            "Oldingi javob qayerda boʼlsa, keyingisi undan keyin keladi",
          ],
        },
        {
          mood: "celebrate",
          title: "Xulosa",
          say: "Zoʼr! Tez oʼqishning ikki usulini bilasiz.",
          points: [
            "Skimming — umumiy gʼoya, 2–3 daqiqa",
            "Scanning — kalit soʼzni koʼz bilan qidirish",
            "Detal — faqat kerakli 2–3 gap",
          ],
        },
      ],
      mistakes: [
        {
          title: "Matnni soʼzma-soʼz oʼqish",
          wrong: "Birinchi paragrafdan oxirigacha sekin oʼqish",
          right: "Skimming, keyin scanning",
          why: "Vaqt tugaydi, asosiy gʼoya ham esda qolmaydi.",
          tip: "Savollarni oʼqib, kalit soʼzni tanlang.",
        },
        {
          title: "Faqat aynan bir xil soʼzni qidirish",
          wrong: "Savoldagi «early» soʼzini matndan qidirish",
          right: "Sinonim «first» soʼzini qidirish",
          why: "Matnda soʼzlar sinonim bilan almashtirilgan boʼladi.",
          tip: "Har kalit soʼz uchun 2 ta sinonim xayolga keltiring.",
        },
        {
          title: "Detaldan keyin paragrafni qayta oʼqish",
          wrong: "Javob topgach, butun paragrafni yana oʼqish",
          right: "Faqat 2–3 gapni oʼqish",
          why: "Keraksiz takror oʼqish vaqt olib ketadi.",
          tip: "Javob topilgach, darhol keyingi savolga oʼting.",
        },
      ],
    },
    {
      id: "question-types",
      label: "Savol turlari",
      eyebrow: "11 xil savol turi",
      summary: "Har bir savol turi nimani tekshirishi, qanday yechilishi va matn tartibida keladimi, shu yerda.",
      accent: "amber",
      blocks: [
        {
          title: "Umumiy jadval",
          table: {
            head: ["Savol turi", "Nima qilasiz", "Tartib"],
            rows: [
              ["True / False / Not Given", "Faktni matn bilan solishtirasiz", "Ha"],
              ["Yes / No / Not Given", "Muallif fikrini solishtirasiz", "Ha"],
              ["Matching headings", "Paragrafga sarlavha tanlaysiz", "Yoʼq"],
              ["Matching information", "Maʼlumot qaysi paragrafda", "Yoʼq"],
              ["Matching features", "Fikrni odam yoki narsaga bogʼlaysiz", "Yoʼq"],
              ["Matching sentence endings", "Gap boshini oxiri bilan ulaysiz", "Ha"],
              ["Multiple choice", "A–D dan tanlaysiz", "Ha"],
              ["Sentence completion", "Gapni matndagi soʼz bilan toʼldirasiz", "Ha"],
              ["Summary / note / table", "Qisqa matnni toʼldirasiz", "Koʼpincha"],
              ["Diagram label", "Rasm qismlarini nomlaysiz", "Koʼpincha"],
              ["Short answer", "Savolga qisqa javob", "Ha"],
            ],
          },
        },
        {
          title: "False va Not Given farqi",
          text: "Eng koʼp ball yoʼqotiladigan joy. FALSE: matn aksini aytadi. NOT GIVEN: matnda bu haqda maʼlumot yoʼq yoki tasdiqlash uchun yetarli emas.",
          examples: [
            { en: "Text: The museum opened in 1998. → Q: The museum opened in the 1980s.", uz: "Matn aksini aytadi → FALSE." },
            { en: "Text: The museum opened in 1998. → Q: The museum was popular when it opened.", uz: "Mashhurligi haqida hech narsa yoʼq → NOT GIVEN." },
            { en: "Text: Visitor numbers doubled in its first year. → Q: The museum attracted more visitors over time.", uz: "Oshgani aytilgan → TRUE (paraphrase)." },
          ],
          note: "Oʼz bilimingizni ishlatmang: faqat matnda yozilgan narsaga tayaning.",
        },
        {
          title: "Kuchli soʼzlarga eʼtibor",
          tone: "warn",
          text: "Savoldagi «all, always, never, only, most, some» kabi soʼzlar javobni butunlay oʼzgartiradi:",
          examples: [
            { en: "Text: Some species migrate in winter. → Q: All species migrate in winter.", uz: "some ≠ all → FALSE." },
            { en: "Text: The drug is usually effective. → Q: The drug always works.", uz: "usually ≠ always → FALSE." },
          ],
        },
        {
          title: "Completion savollari",
          items: [
            "Javob matndan aynan olinadi, oʼz soʼzingiz bilan yozmang.",
            "Boʼshliq oldi va keyingi soʼzlarga qarab soʼz turkumini taxmin qiling: noun, verb, adjective, raqam.",
            "Summary'da soʼzlar roʼyxati (box) berilsa, roʼyxatdagi soʼzni tanlaysiz va u matndagidan farq qilishi mumkin.",
            "Tayyor gapni oʼqib koʼring: grammatik jihatdan toʼgʼri chiqishi kerak.",
          ],
        },
        {
          title: "Strategiya: savol turiga qarab",
          items: [
            "Tartibli savollar (TFNG, completion, MCQ): matn tartibida, 2–3 daqiqa har biriga.",
            "Tartibsiz savollar (matching): oxirida, paragraflar izohi bilan.",
            "Yes/No/Not Given: muallifning ovozini tekshiring, faktni emas.",
          ],
        },
        {
          title: "Band tip",
          tone: "tip",
          text: "Har bir savol turini bir martadan koʼp mashq qiling: tur oʼzi maslahat beradi. Eng koʼp ball yoʼqotadigan tur — TFNG (ehtimol), shuning uchun uni alohida takrorlang.",
        },
      ],
      prompts: [
        "False va Not Given ni qanday ajrataman?",
        "Matching sentence endings'ni qanday yechaman?",
        "Summary completion'da box boʼlsa nima qilay?",
      ],
      lesson: [
        {
          mood: "wave",
          title: "11 xil savol turi",
          say: "Salom! Reading'da 11 xil savol turi uchraydi. Ularni bitta-bitta tanishtiraman.",
          body: "Har bir tur nimani tekshirishini bilsangiz, javob tezroq topiladi.",
        },
        {
          mood: "teach",
          title: "Savol turlari",
          say: "Eng koʼp uchraydiganlari shular:",
          points: [
            "True / False / Not Given — fakt",
            "Yes / No / Not Given — muallif fikri",
            "Matching — paragraf yoki odam bilan bogʼlash",
            "Completion — matndagi soʼz bilan toʼldirish",
          ],
        },
        {
          mood: "point",
          title: "Tekshiramiz",
          say: "Keling, tekshirib koʼramiz!",
          check: {
            question: "Yes/No/Not Given savoli nimani tekshiradi?",
            options: [
              "Muallifning fikrini",
              "Faktni",
              "Grammatikani",
            ],
            answer: "Muallifning fikrini",
            explain: "YNNG da muallif bu fikrga qoʼshiladimi yoki yoʼqmi, shuni tekshirasiz.",
          },
        },
        {
          mood: "teach",
          title: "False va Not Given",
          say: "Eng koʼp ball yoʼqotiladigan joy shu.",
          body: "FALSE — matn aksini aytadi. NOT GIVEN — matnda bu haqda maʼlumot yoʼq.",
          examples: [
            { en: "Text: The museum opened in 1998. → Q: The museum opened in the 1980s.", uz: "FALSE" },
            { en: "Text: The museum opened in 1998. → Q: The museum was popular when it opened.", uz: "NOT GIVEN" },
          ],
        },
        {
          mood: "oops",
          say: "Ehtiyot boʼling — bu xato juda koʼp uchraydi!",
          mistake: {
            wrong: "Matnda yoʼq savol → FALSE",
            right: "Matnda yoʼq savol → NOT GIVEN",
            why: "FALSE uchun matn aksini aytishi kerak.",
          },
        },
        {
          mood: "point",
          title: "Kuchli soʼz",
          say: "Qani, bilimingizni sinaymiz!",
          check: {
            question: "Matn: «The drug is usually effective.» Savol: «The drug always works.»",
            options: [
              "TRUE",
              "FALSE",
              "NOT GIVEN",
            ],
            answer: "FALSE",
            explain: "usually va always farq qiladi. «Odatda» va «har doim» bir xil emas.",
          },
        },
        {
          mood: "celebrate",
          title: "Xulosa",
          say: "Zoʼr! Savol turlarini endi tanib olasiz.",
          points: [
            "Har bir turda nima tekshirilishini biling",
            "FALSE va NOT GIVEN ni ajrating",
            "Kuchli soʼzlarni tagiga chizing",
          ],
        },
      ],
      mistakes: [
        {
          title: "Kuchli soʼzni eʼtiborsiz qoldirish",
          wrong: "some = all",
          right: "some ≠ all",
          why: "all, always, only, never kabi soʼzlar javobni oʼzgartiradi.",
          tip: "Savoldagi kuchli soʼzlarni tagiga chizing.",
        },
        {
          title: "Completion da oʼz soʼzingizni yozish",
          wrong: "Matnda «pedals» deyilgan, siz «bicycle wheels» yozdingiz",
          right: "Matndagi aynan soʼz: pedals",
          why: "Completion javobi matndan aynan olinadi.",
          tip: "Javobni yozishdan oldin matndagi soʼzni koʼrib chiqing.",
        },
        {
          title: "Summary box dagi maʼnosi yaqin, lekin notoʼgʼri soʼz",
          wrong: "Sinonimga oʼxshash soʼz",
          right: "Kontekstga aniq mos soʼz",
          why: "Box da ataylab yaqin maʼnoli soʼzlar beriladi.",
          tip: "Matndagi tegishli gapni toping va solishtiring.",
        },
      ],
    },
    {
      id: "paraphrase",
      label: "Sinonim va paraphrase",
      eyebrow: "Savol ↔ matn",
      summary: "Savoldagi soʼzlar matnda deyarli hech qachon aynan takrorlanmaydi. Sinonimni tanish, Reading'dagi eng muhim koʼnikma.",
      accent: "sky",
      blocks: [
        {
          title: "Qanday paraphrase qilinadi",
          examples: [
            { en: "Q: Scientists were surprised by the results. → Text: The findings came as a shock to the research team.", uz: "scientists → research team; surprised → came as a shock; results → findings." },
            { en: "Q: The project was abandoned because of cost. → Text: Rising expenses eventually forced organisers to give up the scheme.", uz: "abandoned → give up; because of cost → rising expenses; project → scheme." },
            { en: "Q: Few people knew about the discovery. → Text: The discovery remained largely unknown.", uz: "few people knew → largely unknown." },
          ],
        },
        {
          title: "Koʼp uchraydigan juftliklar",
          table: {
            head: ["Savolda", "Matnda", "Maʼnosi"],
            rows: [
              ["show", "demonstrate, indicate, reveal", "koʼrsatmoq"],
              ["cause", "lead to, result in, trigger", "sabab boʼlmoq"],
              ["increase", "rise, growth, surge, expand", "oshish"],
              ["reduce", "decline, cut, diminish, curb", "kamaytirmoq"],
              ["important", "significant, crucial, key", "muhim"],
              ["difficult", "challenging, complex, demanding", "qiyin"],
              ["old", "ancient, traditional, long-established", "eski"],
              ["help", "facilitate, support, contribute to", "yordam bermoq"],
              ["prove", "confirm, verify, establish", "isbotlamoq"],
              ["disagree", "dispute, challenge, reject", "rozi boʼlmaslik"],
              ["unusual", "rare, uncommon, exceptional", "gʼayrioddiy"],
              ["at the same time", "simultaneously, concurrently", "bir vaqtda"],
            ],
          },
        },
        {
          title: "Aynan bir xil soʼz tuzogʼi",
          tone: "warn",
          text: "Savoldagi soʼz matnda aynan uchrasa, bu har doim ham javob joyi emas. Koʼpincha bu distractor: toʼgʼri javob boshqa joyda, sinonim bilan aytilgan boʼladi.",
        },
        {
          title: "Qanday mashq qilish",
          tone: "tip",
          items: [
            "Har bir testdan keyin savol ↔ matn juftliklarini yozib chiqing.",
            "Yangi sinonimlarni alohida daftarga yoki lugʼatga yozib boring.",
            "Kuniga 10 ta akademik soʼzni sinonimlari bilan takrorlang.",
          ],
        },
        {
          title: "Band tip",
          tone: "tip",
          text: "Paraphrase'ni tanishning eng yaxshi yoʼli — har bir xato javobdan keyin «qaysi soʼz almashtirilgan?» deb savol berish. Bu odat Passage 2 va 3 dagi matching va YNNG savollarida eng koʼp foyda beradi (ehtimol).",
        },
      ],
      prompts: [
        "Paraphrase'ni tez tanish uchun nima qilay?",
        "Readingda koʼp chiqadigan akademik soʼzlar roʼyxatini bering",
        "«Significant» soʼzining sinonimlari qaysilar?",
      ],
      lesson: [
        {
          mood: "wave",
          title: "Paraphrase",
          say: "Salom! Reading'ning eng muhim koʼnikmasi — sinonimni tanish.",
          body: "Savoldagi soʼzlar matnda deyarli hech qachon aynan takrorlanmaydi.",
        },
        {
          mood: "teach",
          title: "Qanday paraphrase qilinadi",
          say: "Savoldagi soʼz oʼrniga matnda sinonim keladi.",
          examples: [
            { en: "Q: Scientists were surprised → Text: The findings came as a shock", uz: "surprised = came as a shock" },
          ],
        },
        {
          mood: "point",
          title: "Tekshiramiz",
          say: "Keling, tekshirib koʼramiz!",
          check: {
            question: "«significant» soʼzining maʼnosi qaysi?",
            options: [
              "Muhim",
              "Kichik",
              "Eski",
            ],
            answer: "Muhim",
            explain: "significant, important, crucial bir xil maʼnoga yaqin. Ular savolda va matnda almashinib keladi.",
          },
        },
        {
          mood: "oops",
          say: "Bu tuzoqqa tushmang!",
          mistake: {
            wrong: "Savoldagi «early» soʼzini matndan qidirish",
            right: "«first» yoki «initial» kabi sinonimni qidirish",
            why: "Matnda soʼz aynan chiqmasligi mumkin.",
          },
        },
        {
          mood: "idea",
          title: "Juftliklar",
          say: "Eng koʼp uchraydigan juftliklarni eslab qoling.",
          points: [
            "show → demonstrate, indicate",
            "cause → lead to, result in",
            "reduce → decline, cut",
          ],
        },
        {
          mood: "celebrate",
          title: "Xulosa",
          say: "Zoʼr! Paraphrase endi sizga tanish.",
          points: [
            "Savol ↔ matn juftliklarini izlang",
            "Aynan takror soʼz — ehtiyot boʼling",
            "Har kuni 10 ta soʼz takrorlang",
          ],
        },
      ],
      mistakes: [
        {
          title: "Aynan takror soʼzga ishonish",
          wrong: "Savoldagi soʼz matnda bor, demak javob shu",
          right: "Sinonimni qidirish",
          why: "Aynan takror soʼz koʼpincha distractor boʼladi.",
          tip: "Toʼgʼri javob boshqa joyda, sinonim bilan boʼlishi mumkin.",
        },
        {
          title: "Sinonimni bilmaslik",
          wrong: "«significant» → kichik",
          right: "«significant» → muhim",
          why: "Sinonim bilmasangiz, matnni tushunish qiyin boʼladi.",
          tip: "Har kuni 10 ta akademik soʼzni sinonimlari bilan takrorlang.",
        },
        {
          title: "Paraphrase ni fakt deb oʼylash",
          wrong: "Matnda boshqa soʼz bilan aytilgan → FALSE",
          right: "Matnda boshqa soʼz bilan aytilgan → TRUE",
          why: "Paraphrase maʼnoni oʼzgartirmaydi, faqat soʼzni.",
          tip: "Maʼno bir xilmi, shuni tekshiring.",
        },
      ],
    },
    {
      id: "mistakes",
      label: "Koʼp uchraydigan xatolar",
      eyebrow: "Ball yoʼqotadigan odatlar",
      summary: "Bilib turib ball yoʼqotadigan xatolar: vaqt, Not Given, soʼz chegarasi, oʼz bilimiga tayanish.",
      accent: "rose",
      blocks: [
        {
          title: "Butun matnni sekin oʼqish",
          text: "Har soʼzni tushunishga urinish vaqtni tugatadi. Avval savollarni oʼqing, keyin kerakli joyni qidiring.",
        },
        {
          title: "Oʼz bilimiga tayanish",
          text: "Matnda yozilmagan, lekin siz «bilgan» faktni javob qilib olish. Agar matnda yoʼq boʼlsa, javob NOT GIVEN.",
        },
        {
          title: "False va Not Given aralashishi",
          text: "Matn aksini aytsa FALSE, umuman aytmasa NOT GIVEN. Ikkalasini farqlash uchun «matnda bunga qarshi gap bormi?» deb soʼrang.",
        },
        {
          title: "Soʼz chegarasi va spelling",
          items: [
            "«ONE WORD ONLY» boʼlsa, ikki soʼz yozilgan javob xato.",
            "Soʼzni matndan notoʼgʼri koʼchirish: «enviroment» yoki koʼplik -s ni tushirib qoldirish.",
            "Artikl qoʼshib soʼz chegarasidan oshish: «the river» oʼrniga «river» yetarli boʼlishi mumkin.",
          ],
        },
        {
          title: "Bitta savolda qotib qolish",
          text: "Bir savolga 2 daqiqadan koʼp ketsa, taxmin qilib keyingisiga oʼting. Oxirida vaqt qolsa qaytasiz.",
        },
        {
          title: "Javob varaqasiga koʼchirmaslik",
          tone: "warn",
          text: "Paper testda qoʼshimcha vaqt yoʼq. Javoblarni har passage tugaganda varaqaga yozing, oxiriga qoldirmang.",
        },
      ],
      prompts: [
        "Not Given xatolaridan qanday qutulaman?",
        "Readingda vaqt yetmayapti, nima qilay?",
        "Javobni matndan koʼchirganda qanday xatolar boʼladi?",
      ],
      lesson: [
        {
          mood: "wave",
          title: "Xatolar",
          say: "Salom! Bu boʼlimda Reading'da eng koʼp ball yoʼqotiladigan xatolarni koʼramiz.",
          body: "Bu xatolar bilim yetishmasligidan emas, odatlardan kelib chiqadi. Ularni tuzatish oson.",
        },
        {
          mood: "oops",
          title: "Oʼz bilimiga tayanish",
          say: "Bu eng koʼp uchraydigan xato.",
          mistake: {
            wrong: "Hamma biladi → TRUE",
            right: "Matnda yoʼq → NOT GIVEN",
            why: "IELTS faqat matnni tekshiradi.",
          },
        },
        {
          mood: "point",
          title: "Tekshiramiz",
          say: "Keling, tekshirib koʼramiz!",
          check: {
            question: "Matnda yoʼq boʼlsa, javob qaysi boʼladi?",
            options: [
              "TRUE",
              "FALSE",
              "NOT GIVEN",
            ],
            answer: "NOT GIVEN",
            explain: "Matnda yoʼq boʼlsa, faqat NOT GIVEN toʼgʼri javob boʼladi.",
          },
        },
        {
          mood: "timer",
          title: "Bitta savolda qotib qolish",
          say: "Vaqtni nazorat qiling.",
          body: "Bir savolga 2 daqiqadan koʼp ketsa, taxmin qilib keyingisiga oʼting. Oxirida vaqt qolsa, qaytasiz.",
        },
        {
          mood: "point",
          title: "Kichik sinov",
          say: "Qani, bilimingizni sinaymiz!",
          check: {
            question: "Savolga 2 daqiqadan koʼp ketsa nima qilasiz?",
            options: [
              "Shu savolda qolaman",
              "Taxmin qilib keyingisiga oʼtaman",
              "Passage ni boshidan oʼqiyman",
            ],
            answer: "Taxmin qilib keyingisiga oʼtaman",
            explain: "Vaqt boshqa savollarga ham kerak. Oxirida vaqt qolsa, qaytasiz.",
          },
        },
        {
          mood: "celebrate",
          title: "Xulosa",
          say: "Barakalla! Endi bu xatolardan qochishni bilasiz.",
          points: [
            "Matnda boʼlmasa NOT GIVEN",
            "Soʼz chegarasiga qatʼiy amal qiling",
            "Har passage tugaganda javobni varaqaga yozing",
            "Bitta savolga 2 daqiqadan koʼp ketmasin",
          ],
        },
      ],
      mistakes: [
        {
          title: "Oʼz bilimiga tayanish",
          wrong: "Hamma biladi → TRUE",
          right: "Matnda yoʼq → NOT GIVEN",
          why: "IELTS faqat matnni tekshiradi.",
          tip: "Har javob uchun matndan dalil gapni toping.",
        },
        {
          title: "Soʼz chegarasidan oshish",
          wrong: "the wooden frame (ONE WORD)",
          right: "frame",
          why: "Chegaradan oshgan javob xato.",
          tip: "Artiklni olib tashlang, faqat kerakli soʼzni yozing.",
        },
        {
          title: "Javob varaqasini oxirida toʼldirish",
          wrong: "Hamma javobni oxirida koʼchirish",
          right: "Har passage tugaganda koʼchirish",
          why: "Vaqt tugasa, varaqa boʼsh qolishi mumkin.",
          tip: "Har passage oxirida 1–2 daqiqa ajrating.",
        },
        {
          title: "Bitta savolda qotib qolish",
          wrong: "Qiyin savolda 5 daqiqa qolib ketish",
          right: "Taxmin qilib, keyingisiga oʼtish",
          why: "Oxirgi savollar ham bir xil ball beradi.",
          tip: "2 daqiqa qoidasiga amal qiling.",
        },
      ],
    },
  ],
}
