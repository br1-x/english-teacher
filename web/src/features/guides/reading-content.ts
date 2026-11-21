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
          title: "Umumiy",
          text: "Passage 1 odatda tasviriy matn: biror ixtiro tarixi, hayvon yoki oʼsimlik, shahar, sport turi. Fikr-mulohazadan koʼra faktlar koʼp: sana, raqam, ism, joy.",
          note: "PASSAGE 1 ⇒ facts · description",
        },
        {
          title: "Koʼp chiqadigan savol turlari",
          tags: ["True / False / Not Given", "note completion", "table completion", "sentence completion", "short answer"],
        },
        {
          title: "Strategiya",
          items: [
            "Avval savollarni oʼqing va kalit soʼzlarni belgilang: ism, sana, raqam, katta harf bilan yozilgan soʼzlar.",
            "Completion savollari matn tartibida keladi: 1-savol javobi 2-savoldan oldin joylashgan.",
            "Javobni matndan aynan koʼchiring: spelling ham, koʼplik shakli ham matndagidek boʼlsin.",
            "Bu passage'ga 17 daqiqadan koʼp sarflamang: keyingi passage'lar qiyinroq va vaqt kerak boʼladi.",
          ],
        },
        {
          title: "Misol",
          examples: [
            { en: "Text: The first bicycles, built in the 1810s, had no pedals. → Q: Early bicycles were moved by ____.", uz: "Pedal yoʼq edi, demak keyingi gapda javob bor: «riders pushed with their feet» → feet. Javob matndan aynan olinadi." },
          ],
        },
      ],
      prompts: [
        "Passage 1 da completion savollarini qanday tez topaman?",
        "Javobni matndan koʼchirganda qanday xato qilinadi?",
        "Passage 1 uchun kunlik qanday mashq qilay?",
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
          title: "Umumiy",
          text: "Passage 2 koʼpincha biror muammo, loyiha yoki tadqiqotni tushuntiradi. Paragraflar A, B, C… harflari bilan belgilanadi, chunki matching savollari aynan paragraflarga tayanadi.",
          note: "PASSAGE 2 ⇒ paragraphs A–G · matching",
        },
        {
          title: "Koʼp chiqadigan savol turlari",
          tags: ["matching headings", "matching information", "matching features", "multiple choice", "summary completion"],
        },
        {
          title: "Matching headings",
          text: "Har paragrafga mos sarlavhani tanlaysiz. Sarlavha paragrafning ASOSIY gʼoyasi, bitta detali emas.",
          items: [
            "Avval paragrafni oʼqing (birinchi va oxirgi gap, keyin oʼrtasini koʼz bilan oʼtkazing), keyin sarlavhalarga qarang.",
            "Paragrafda tilga olingan, lekin asosiy boʼlmagan detal haqidagi sarlavha distractor boʼladi.",
            "Ishonchingiz komil boʼlgan sarlavhalarni roʼyxatdan oʼchirib boring.",
            "Bu tur matn tartibida emas: alohida, odatda birinchi navbatda bajariladi.",
          ],
        },
        {
          title: "Matching information",
          text: "«Which paragraph contains…?» Bu savollar tartibsiz keladi va baʼzi paragraflar ishlatilmaydi yoki ikki marta ishlatiladi. Uni boshqa savollardan keyin, matnni yaxshi tanib olganda bajaring.",
        },
        {
          title: "Maslahatlar",
          tone: "tip",
          items: [
            "Matching features'da (olim ↔ fikr) avval matndagi barcha ismlarni belgilab chiqing.",
            "«NB You may use any letter more than once» yozuvi boʼlsa, bitta javob bir necha marta toʼgʼri boʼlishi mumkin.",
            "Summary completion'da soʼzlar roʼyxati (box) berilsa, javob grammatik jihatdan ham mos boʼlishi kerak.",
          ],
        },
      ],
      prompts: [
        "Matching headings savolida qanday adashmaslik kerak?",
        "Matching information'ni nega oxirida qilish kerak?",
        "Passage 2 da vaqtni qanday tejayman?",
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
          title: "Umumiy",
          text: "Passage 3 koʼpincha argumentli matn: muallif biror nazariyani tahlil qiladi, boshqa olimlarning fikrlarini keltiradi va oʼz pozitsiyasini bildiradi. Psixologiya, falsafa, til, ilm-fan tarixi koʼp uchraydi.",
          note: "PASSAGE 3 ⇒ argument · writer's views",
        },
        {
          title: "Koʼp chiqadigan savol turlari",
          tags: ["Yes / No / Not Given", "multiple choice", "matching sentence endings", "summary completion (box)", "matching features"],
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
          title: "Multiple choice",
          items: [
            "Savol tartib bilan keladi. Avval savol oʼzagini (stem) oʼqing, variantlarni keyin.",
            "Har bir variantni matn bilan solishtiring: «toʼgʼri, lekin savolga javob emas» variant eng xavfli distractor.",
            "«The writer's main purpose is…» savoli odatda oxirgi savol: butun matn haqida oʼylang.",
          ],
        },
        {
          title: "Maslahatlar",
          tone: "tip",
          items: [
            "Muallif fikrini bildiruvchi soʼzlarni belgilang: however, I would argue, it seems unlikely, arguably.",
            "Bir savolga 2 daqiqadan koʼp vaqt ketsa, taxminiy javob yozib, keyingisiga oʼting.",
            "Passage 3 uchun eng koʼp vaqt qoldiring: 1 va 2 ni tezroq yeching.",
          ],
        },
      ],
      prompts: [
        "Yes/No/Not Given va True/False/Not Given farqi nima?",
        "Muallif fikrini qanday aniqlayman?",
        "Passage 3 ga vaqt yetmasa nima qilay?",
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
            "Notoʼgʼri javob uchun ball olinmaydi: hech bir savolni boʼsh qoldirmang.",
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
            "Savol turlari bir xil, lekin General Training'da bir xil band uchun koʼproq toʼgʼri javob kerak.",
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
    },
    {
      id: "skimming",
      label: "Skimming va scanning",
      eyebrow: "Tez oʼqish usullari",
      summary: "Butun matnni sekin oʼqishga vaqt yetmaydi. Skimming umumiy gʼoyani, scanning esa aniq soʼzni tez topish uchun.",
      accent: "violet",
      facts: [
        { label: "Skimming", value: "2–3 daqiqa" },
        { label: "Scanning", value: "Har savolga ≈ 30 soniya" },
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
          text: "Savoldagi oʼzgarmaydigan kalit soʼzni matndan koʼz bilan qidirasiz, matnni oʼqimaysiz:",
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
      ],
      prompts: [
        "Skimming va scanning farqi nima?",
        "Topic sentence nima va uni qanday topaman?",
        "Matnni oʼqimasdan javob topish mumkinmi?",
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
      ],
      prompts: [
        "False va Not Given ni qanday ajrataman?",
        "Matching sentence endings'ni qanday yechaman?",
        "Summary completion'da box boʼlsa nima qilay?",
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
            "Yangi sinonimlarni lugʼatga saqlang: Reading matnida soʼzni bosing, keyin «Lugʼatga».",
            "Kuniga 10 ta akademik soʼzni sinonimlari bilan takrorlang.",
          ],
        },
      ],
      prompts: [
        "Paraphrase'ni tez tanish uchun nima qilay?",
        "Readingda koʼp chiqadigan akademik soʼzlar roʼyxatini bering",
        "«Significant» soʼzining sinonimlari qaysilar?",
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
    },
  ],
}
