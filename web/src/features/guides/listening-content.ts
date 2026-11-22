import type { Guide } from "./types.ts"

export const LISTENING_GUIDE: Guide = {
  id: "listening",
  title: "IELTS Listening",
  eyebrow: "Qoʼllanma",
  intro: "4 ta section, 40 ta savol, taxminan 30 daqiqa. Har bir section qanday tuzilganini, qaysi savol turlari chiqishini va koʼp uchraydigan xatolarni shu yerda oʼrganing.",
  prompts: [
    "Section 1 va Section 4 ning farqi nima?",
    "Listeningda 6.5 olish uchun nechta toʼgʼri javob kerak?",
    "Audioni bir marta eshitganda qanday qilib savoldan adashmaslik mumkin?",
  ],
  sections: [
    {
      id: "section-1",
      label: "Section 1",
      eyebrow: "Kundalik suhbat · service",
      summary: "Ikki kishi orasidagi kundalik suhbat: buyurtma, roʼyxatdan oʼtish, maʼlumot soʼrash. Eng oson section — asosan spelling va raqamlar.",
      accent: "emerald",
      facts: [
        { label: "Savollar", value: "10 ta (1–10)" },
        { label: "Spikerlar", value: "2 kishi" },
        { label: "Daraja", value: "A1 · A2 · B1" },
        { label: "Tartib", value: "Ketma-ket" },
      ],
      blocks: [
        {
          title: "Umumiy",
          text: "There are 10 questions in listening section 1. Mavzu deyarli har doim xizmat bilan bogʼliq: mehmonxona bron qilish, kursga yozilish, ijaraga uy, sport klubi, sugʼurta, sayohat agentligi.",
          note: "SECTION 1 ⇒ service",
        },
        {
          title: "SPELLING",
          text: "Spiker soʼzni harfma-harf aytadi yoki raqamni oʼqiydi — siz uni xatosiz yozishingiz kerak.",
          tags: ["names", "surnames", "address", "post codes", "number", "price", "email", "time", "date of birth", "month of birth", "year of birth", "years", "date"],
        },
        {
          title: "TEXT / INFORMATION",
          text: "Tushirib qoldirilgan joylarga mos keladigan toʼgʼri soʼzni topishimiz kerak boʼladi ⇒ A1, A2, B1. Odatda form, note yoki table completion: «Name: ____», «Room type: ____», «Cost per night: £____».",
        },
        {
          title: "Savol turlari",
          items: [
            "Form completion — anketa toʼldirish (eng koʼp)",
            "Note / table completion — qisqa yozuvlar yoki jadval",
            "Baʼzan multiple choice yoki sentence completion",
          ],
        },
        {
          title: "Maslahatlar",
          tone: "tip",
          items: [
            "Audio boshlanishidan oldin savollarni oʼqib, har bir boʼshliqqa nima kerakligini belgilang: ism, raqam, sana yoki soʼz?",
            "Harflarni eshitayotganda katta harf bilan yozing — A/E/I aralashib ketmaydi.",
            "Spiker aytgan narsasini toʼgʼrilashi mumkin («Sorry, it's 15, not 50») — oxirgi variantni yozing.",
            "Raqamlarni raqam bilan yozing (15, £7.50) — soʼz bilan yozish vaqt oladi va xato koʼpayadi.",
          ],
        },
      ],
      prompts: [
        "Section 1 da ismni spelling qilganda qaysi harflar koʼp adashtiriladi?",
        "Postcodeni qanday yozish kerak?",
        "Section 1 uchun kunlik qanday mashq qilay?",
      ],
      lesson: [
        {
          "mood": "wave",
          "title": "Section 1 bilan tanishamiz",
          "say": "Salom! Bugun Listening'ning eng oson qismi — Section 1 ni birga oʼrganamiz.",
          "body": "Section 1 — ikki kishi orasidagi kundalik suhbat. Odatda biri xizmat koʼrsatadi (mehmonxona xodimi, kurs administratori), ikkinchisi maʼlumot soʼraydi yoki roʼyxatdan oʼtadi.",
          "points": [
            "10 ta savol (1–10)",
            "2 ta spiker",
            "Daraja: A1 · A2 · B1",
            "Savollar audiodagi tartib bilan keladi"
          ]
        },
        {
          "mood": "teach",
          "title": "Mavzu deyarli doim — service",
          "say": "Eslab qoling: SECTION 1 ⇒ service!",
          "body": "Mehmonxona bron qilish, sport klubiga aʼzo boʼlish, uy ijarasi, kursga yozilish, sugʼurta, sayohat agentligi — hammasi xizmat bilan bogʼliq vaziyatlar.",
          "examples": [
            {
              "en": "I'd like to book a double room for three nights.",
              "uz": "Uch kechaga ikki kishilik xona bron qilmoqchiman."
            },
            {
              "en": "Could I have your surname, please?",
              "uz": "Familiyangizni ayta olasizmi?"
            }
          ]
        },
        {
          "mood": "listen",
          "title": "Vaqt qanday taqsimlanadi",
          "say": "Audio faqat bir marta eshittiriladi, shuning uchun vaqtni bilish muhim.",
          "points": [
            "Audio boshlanishidan oldin savollarni oʼqish uchun qisqa vaqt beriladi",
            "Section oʼrtasida yana qisqa tanaffus boʼladi",
            "Paper testda oxirida javoblarni koʼchirish uchun 10 daqiqa beriladi",
            "Computer testda javobni darhol yozasiz, oxirida 2 daqiqa tekshirish vaqti bor"
          ]
        },
        {
          "mood": "point",
          "check": {
            "question": "Section 1 da odatda nechta spiker boʼladi?",
            "options": [
              "1 ta",
              "2 ta",
              "4 ta"
            ],
            "answer": "2 ta",
            "explain": "Section 1 — ikki kishi orasidagi kundalik suhbat."
          },
          "say": "Keling, tekshirib koʼramiz!"
        },
        {
          "mood": "teach",
          "title": "Asosiy savol turi: form completion",
          "say": "Section 1 da eng koʼp anketa yoki jadval toʼldirasiz.",
          "body": "Sizga «Name: ____», «Date of arrival: ____», «Cost: £____» kabi boʼsh joylar beriladi. Spiker shu maʼlumotni aytadi, siz yozasiz.",
          "examples": [
            {
              "en": "Name: Sarah ________",
              "uz": "Boʼshliqqa familiya keladi — odatda harfma-harf aytiladi."
            },
            {
              "en": "Total cost: £ ________",
              "uz": "£ belgisi bor — javob raqam boʼladi."
            }
          ]
        },
        {
          "mood": "idea",
          "title": "Oldindan javob turini taxmin qiling",
          "say": "Audio boshlanmasdan har bir boʼshliqqa qanday maʼlumot kerakligini belgilang.",
          "points": [
            "Ism yoki familiya → harflar",
            "Telefon yoki postcode → raqam va harf aralash",
            "Sana yoki kun → oy nomi, raqam",
            "Narx → raqam va valyuta"
          ]
        },
        {
          "mood": "listen",
          "title": "SPELLING — Section 1 ning yuragi",
          "say": "Spiker soʼzni harfma-harf aytadi. Siz uni xatosiz yozishingiz kerak.",
          "body": "Spelling qilinadigan narsalar: names, surnames, address, post codes, email, date of birth, month, year, price, time.",
          "examples": [
            {
              "en": "That's Johnson — J-O-H-N-S-O-N.",
              "uz": "Harflarni eshitib, bosh harf bilan yozing."
            },
            {
              "en": "The postcode is CB2 7QT.",
              "uz": "Harf va raqamlarni aralashtirib yubormang."
            }
          ]
        },
        {
          "mood": "point",
          "check": {
            "question": "«Total cost: £____» boʼshligʼiga nima keladi?",
            "options": [
              "ism",
              "raqam (narx)",
              "kun nomi"
            ],
            "answer": "raqam (narx)",
            "explain": "£ belgisi javob narx ekanini bildiradi."
          },
          "say": "Qani, bilimingizni sinaymiz!"
        },
        {
          "mood": "teach",
          "title": "Raqamlar va «double»",
          "say": "Telefon raqamlarida inglizlar «double» va «oh» deydi.",
          "examples": [
            {
              "en": "Double five, oh, seven.",
              "uz": "= 5507 (double five = 55, oh = 0)"
            },
            {
              "en": "Thirteen... no, thirty.",
              "uz": "13 va 30 ni urgʼu farqlaydi: thirTEEN / THIRty."
            }
          ]
        },
        {
          "mood": "surprised",
          "title": "Spiker fikrini oʼzgartiradi!",
          "say": "Diqqat: Section 1 da spiker koʼpincha avval xato aytib, keyin toʼgʼrilaydi.",
          "examples": [
            {
              "en": "It's on the 15th... sorry, I mean the 16th.",
              "uz": "Javob — 16th. Oxirgi aytilgan variantni yozing."
            },
            {
              "en": "We were going to stay four nights, but now it's just three.",
              "uz": "Javob — three."
            }
          ]
        },
        {
          "mood": "oops",
          "mistake": {
            "wrong": "Names: jonson",
            "right": "Names: Johnson",
            "why": "Ism va familiya katta harf bilan, aytilgan harflar boʼyicha aynan yoziladi. Bitta harf xato boʼlsa ham javob xato."
          },
          "say": "Ehtiyot boʼling — bu xato juda koʼp uchraydi!"
        },
        {
          "mood": "point",
          "check": {
            "question": "«It's 50 pounds... oh sorry, 15 pounds» — qaysi javob toʼgʼri?",
            "options": [
              "50",
              "15",
              "65"
            ],
            "answer": "15",
            "explain": "Spiker toʼgʼrilagandan keyingi oxirgi variant javob boʼladi."
          },
          "say": "Kichik savol — tez javob bering!"
        },
        {
          "mood": "teach",
          "title": "Soʼz chegarasi (word limit)",
          "say": "Koʼrsatmadagi soʼz chegarasini doim tagiga chizing!",
          "body": "«ONE WORD AND/OR A NUMBER» boʼlsa, «12 May» toʼgʼri, «on 12 May» esa xato. Chegaradan oshsa, javob toʼgʼri boʼlsa ham ball berilmaydi.",
          "examples": [
            {
              "en": "Write ONE WORD AND/OR A NUMBER.",
              "uz": "Bitta soʼz, yoki raqam, yoki bitta soʼz + raqam."
            }
          ]
        },
        {
          "mood": "oops",
          "mistake": {
            "wrong": "Room type: a double room",
            "right": "Room type: double",
            "why": "Koʼrsatma ONE WORD boʼlsa, artikl va qoʼshimcha soʼzlar chegarani buzadi."
          },
          "say": "Oops! Koʼpchilik shu yerda ball yoʼqotadi."
        },
        {
          "mood": "oops",
          "mistake": {
            "wrong": "Number of children: 2 child",
            "right": "Number of children: 2 children",
            "why": "Koʼplik shakli muhim. Raqam 1 dan katta boʼlsa, ot koʼplikda yoziladi."
          },
          "say": "Bu tuzoqqa tushmang!"
        },
        {
          "mood": "idea",
          "title": "Paraphrase Section 1 da ham bor",
          "say": "Savoldagi soʼz audioda boshqacha aytilishi mumkin.",
          "examples": [
            {
              "en": "Q: Preferred day → Audio: Thursday would suit me best.",
              "uz": "preferred → would suit me best"
            },
            {
              "en": "Q: Reason for calling → Audio: I'm ringing because...",
              "uz": "calling = ringing (British English)"
            }
          ]
        },
        {
          "mood": "point",
          "check": {
            "question": "Koʼrsatma ONE WORD ONLY. Qaysi javob toʼgʼri?",
            "options": [
              "the park",
              "park",
              "a big park"
            ],
            "answer": "park",
            "explain": "Faqat bitta soʼz yoziladi, artiklsiz."
          },
          "say": "Esingizda qoldimi? Tekshiramiz!"
        },
        {
          "mood": "celebrate",
          "title": "Xulosa",
          "say": "Barakalla! Section 1 ni oʼzlashtirdingiz.",
          "points": [
            "Mavzu — service, 2 spiker, 10 savol",
            "Oldindan javob turini taxmin qiling",
            "Harflarni bosh harf bilan, raqamlarni raqam bilan yozing",
            "Toʼgʼrilangan oxirgi variantni yozing",
            "Soʼz chegarasi va koʼplikni tekshiring"
          ]
        }
      ],
      mistakes: [
        {
          "title": "Ism yoki manzilni xato yozish",
          "wrong": "Mr Smyth → Smith",
          "right": "Smyth (aytilgan harflar boʼyicha)",
          "why": "Spelling qilingan soʼz aynan aytilgan harflar bilan yozilishi shart.",
          "tip": "Harflarni eshitayotganda katta harf bilan yozing — A/E/I aralashmaydi."
        },
        {
          "title": "13 va 30 ni adashtirish",
          "wrong": "13",
          "right": "30",
          "why": "-teen soʼzlarida urgʼu oxirida (thirTEEN), -ty soʼzlarida boshida (THIRty).",
          "tip": "Urgʼuga quloq soling, kontekstni ham tekshiring (narx, yosh, sana)."
        },
        {
          "title": "Toʼgʼrilanishni eshitmay qolish",
          "wrong": "15th",
          "right": "16th",
          "why": "Spiker «sorry», «actually», «I mean» deb oldingi gapini toʼgʼrilaydi.",
          "tip": "Bu soʼzlarni eshitsangiz, javobni hali yozmang — oxirgisini kuting."
        },
        {
          "title": "Koʼplik -s ni tushirib qoldirish",
          "wrong": "3 bedroom",
          "right": "3 bedrooms",
          "why": "Grammatik jihatdan notoʼgʼri javob xato hisoblanadi.",
          "tip": "Raqamdan keyingi otni har doim tekshiring."
        },
        {
          "title": "Soʼz chegarasidan oshish",
          "wrong": "a swimming pool (ONE WORD)",
          "right": "pool",
          "why": "Chegaradan oshgan javob toʼgʼri maʼnoda boʼlsa ham 0 ball.",
          "tip": "Koʼrsatmani audio boshlanishidan oldin belgilang."
        },
        {
          "title": "«Double» va «oh» ni tushunmaslik",
          "wrong": "5 07",
          "right": "5507",
          "why": "«Double five» = 55, «oh» = 0.",
          "tip": "Telefon raqamlarini guruh-guruh qilib yozing."
        },
        {
          "title": "Email belgilarini notoʼgʼri yozish",
          "wrong": "anna dot lee at mail dot com",
          "right": "anna.lee@mail.com",
          "why": "«dot» = . , «at» = @, «underscore» = _, «dash» = -.",
          "tip": "Belgilarni soʼz bilan emas, belgi bilan yozing."
        },
        {
          "title": "Keyingi savolni oʼtkazib yuborish",
          "wrong": "Bitta javobni kutib, keyingisini ham boy berish",
          "right": "Keyingi savolning kalit soʼzini kuzatish",
          "why": "Savollar ketma-ket keladi, audio kutmaydi.",
          "tip": "Bir vaqtda ikki savolni kuzating."
        }
      ],
    },
    {
      id: "section-2",
      label: "Section 2",
      eyebrow: "Monolog · kundalik mavzu",
      summary: "Bitta spiker kundalik ijtimoiy mavzuda gapiradi: ekskursiya, bino yoki parkdagi joylar, radio eʼloni, tadbir haqida maʼlumot.",
      accent: "sky",
      facts: [
        { label: "Savollar", value: "10 ta (11–20)" },
        { label: "Spikerlar", value: "1 kishi (baʼzan qisqa kirish bilan)" },
        { label: "Daraja", value: "A2 · B1 · B2" },
        { label: "Tartib", value: "Ketma-ket" },
      ],
      blocks: [
        {
          title: "Umumiy",
          text: "There are 10 questions in listening section 2. Bitta odam maʼlumot beradi: muzey gidi, festival tashkilotchisi, yangi sport markazi menejeri, radio boshlovchisi.",
          note: "SECTION 2 ⇒ tour · facilities · radio",
        },
        {
          title: "Savol turlari",
          tags: ["map / plan labelling", "multiple choice", "matching", "note completion", "sentence completion"],
        },
        {
          title: "MAP / PLAN",
          text: "Xarita yoki bino rejasi beriladi, siz joylarni A–H harflari bilan belgilaysiz. Spiker yoʼnalish beradi: «Go past the reception, and the café is on your left, opposite the shop».",
          examples: [
            { en: "opposite", uz: "roʼparasida" },
            { en: "next to / beside", uz: "yonida" },
            { en: "at the far end of the corridor", uz: "yoʼlakning oxirida" },
            { en: "to the left of the entrance", uz: "kirishning chap tomonida" },
            { en: "in the north-east corner", uz: "shimoli-sharqiy burchakda" },
          ],
        },
        {
          title: "Maslahatlar",
          tone: "tip",
          items: [
            "Xaritada avval «Siz shu yerdasiz» (You are here) va kirishni toping — yoʼnalishlar shundan boshlanadi.",
            "Multiple choice'da hamma variant audioda tilga olinishi mumkin — qaysi biri savolga aniq javob ekanini tinglang.",
            "Matching'da variantlar koʼp boʼlsa, har birining kalit soʼzini oldindan tagiga chizing.",
            "Soʼzlar paraphrase qilinadi: savolda «cheap», audioda «it won't cost much».",
          ],
        },
      ],
      prompts: [
        "Map labelling'da yoʼnalishlarni qanday kuzatib boraman?",
        "Section 2 multiple choice'da distractor nima?",
        "Section 2 dagi koʼp uchraydigan soʼzlar roʼyxatini bering",
      ],
      lesson: [
        {
          "mood": "wave",
          "title": "Section 2 — monolog",
          "say": "Endi Section 2! Bu safar faqat bitta odam gapiradi.",
          "body": "Bitta spiker kundalik ijtimoiy mavzuda maʼlumot beradi: muzey gidi, festival tashkilotchisi, yangi sport markazi menejeri, radio eʼloni.",
          "points": [
            "10 ta savol (11–20)",
            "1 spiker (baʼzan qisqa kirish bilan)",
            "Daraja: A2 · B1 · B2",
            "Savollar tartib bilan keladi"
          ]
        },
        {
          "mood": "teach",
          "title": "Savol turlari",
          "say": "Section 2 da savollar xilma-xil boʼladi.",
          "points": [
            "Map / plan labelling — xarita yoki bino rejasi",
            "Multiple choice — A, B, C dan tanlash",
            "Matching — roʼyxatni moslash",
            "Note / sentence completion"
          ]
        },
        {
          "mood": "listen",
          "title": "Map labelling qanday ishlaydi",
          "say": "Xaritada joylarni harflar bilan belgilaysiz.",
          "body": "Avval «You are here» va kirish joyini toping. Spiker yoʼnalishni aynan shu nuqtadan boshlab aytadi.",
          "examples": [
            {
              "en": "Go past the reception and the café is on your left.",
              "uz": "Qabulxonadan oʼting, kafe chap tomonda."
            },
            {
              "en": "The gift shop is opposite the main entrance.",
              "uz": "Sovgʼa doʼkoni asosiy kirishning roʼparasida."
            }
          ]
        },
        {
          "mood": "point",
          "check": {
            "question": "Section 2 da nechta spiker asosiy gapiradi?",
            "options": [
              "1 ta",
              "2 ta",
              "3–4 ta"
            ],
            "answer": "1 ta",
            "explain": "Section 2 — monolog, bitta spiker."
          },
          "say": "Keling, tekshirib koʼramiz!"
        },
        {
          "mood": "teach",
          "title": "Yoʼnalish soʼzlari",
          "say": "Bu soʼzlarni bilmasangiz, xaritada adashasiz.",
          "examples": [
            {
              "en": "opposite",
              "uz": "roʼparasida"
            },
            {
              "en": "next to / beside",
              "uz": "yonida"
            },
            {
              "en": "at the far end of",
              "uz": "oxirida"
            },
            {
              "en": "in the north-east corner",
              "uz": "shimoli-sharqiy burchakda"
            },
            {
              "en": "turn left / bear right",
              "uz": "chapga burilish / oʼngga ogʼish"
            }
          ]
        },
        {
          "mood": "idea",
          "title": "Xaritani oldindan oʼrganing",
          "say": "Audio boshlanishidan oldin xaritani tez koʼzdan kechiring.",
          "points": [
            "Kirish va «You are here» ni toping",
            "Yoʼlak, zinapoya, daraxt kabi belgilarni nomlang",
            "Shimol (N) qayerdaligini tekshiring",
            "Savollardagi joy nomlarini tagiga chizing"
          ]
        },
        {
          "mood": "oops",
          "mistake": {
            "wrong": "Spiker «on your left» dedi — siz xaritada oʼz chapingizga qaradingiz",
            "right": "Yoʼnalishni spiker turgan joydan hisoblash",
            "why": "Chap/oʼng spiker yurayotgan yoʼnalishga nisbatan aytiladi, qogʼozga nisbatan emas."
          },
          "say": "Ehtiyot boʼling — bu xato juda koʼp uchraydi!"
        },
        {
          "mood": "point",
          "check": {
            "question": "«opposite the entrance» nimani bildiradi?",
            "options": [
              "kirish yonida",
              "kirish roʼparasida",
              "kirish orqasida"
            ],
            "answer": "kirish roʼparasida",
            "explain": "opposite = roʼparasida."
          },
          "say": "Qani, bilimingizni sinaymiz!"
        },
        {
          "mood": "teach",
          "title": "Multiple choice va distractorlar",
          "say": "Section 2 da hamma variant audioda tilga olinishi mumkin!",
          "body": "Distractor — audioda aytilgan, lekin javob boʼlmagan variant. Spiker uni rad etadi yoki «but», «however» bilan oʼzgartiradi.",
          "examples": [
            {
              "en": "Many people think the tour lasts an hour, but in fact it takes ninety minutes.",
              "uz": "«an hour» — distractor. Javob: 90 minutes."
            }
          ]
        },
        {
          "mood": "oops",
          "mistake": {
            "wrong": "Birinchi eshitilgan variantni tanlash",
            "right": "Butun gapni eshitib, rad etilgan variantni chiqarib tashlash",
            "why": "Spiker koʼpincha avval xato variantni aytadi, keyin uni rad etadi."
          },
          "say": "Oops! Koʼpchilik shu yerda ball yoʼqotadi."
        },
        {
          "mood": "teach",
          "title": "Matching savollari",
          "say": "Matching da roʼyxatdagi variantlar paraphrase bilan aytiladi.",
          "examples": [
            {
              "en": "Option: suitable for children → Audio: kids will love it.",
              "uz": "suitable for children = kids will love it"
            },
            {
              "en": "Option: free of charge → Audio: you won't have to pay anything.",
              "uz": "free = won't have to pay"
            }
          ]
        },
        {
          "mood": "point",
          "check": {
            "question": "«Some say it's closed on Mondays, but actually it opens every day.» Muzey dushanba kuni:",
            "options": [
              "yopiq",
              "ochiq",
              "faqat ertalab ochiq"
            ],
            "answer": "ochiq",
            "explain": "«but actually» oldingi fikrni rad etadi."
          },
          "say": "Kichik savol — tez javob bering!"
        },
        {
          "mood": "idea",
          "title": "Signal soʼzlar",
          "say": "Bu soʼzlar keyingi savolga oʼtganingizni bildiradi.",
          "examples": [
            {
              "en": "Moving on to the facilities...",
              "uz": "Yangi qism — keyingi savollar"
            },
            {
              "en": "Now, let me tell you about...",
              "uz": "Yangi mavzu boshlanmoqda"
            }
          ]
        },
        {
          "mood": "oops",
          "mistake": {
            "wrong": "Bitta savolda qotib qolish",
            "right": "Keyingi savolning kalit soʼziga oʼtish",
            "why": "Audio kutmaydi. Bitta javobni boy bersangiz ham, qolganlarini saqlab qoling."
          },
          "say": "Bu tuzoqqa tushmang!"
        },
        {
          "mood": "point",
          "check": {
            "question": "Map labelling da birinchi nima qilish kerak?",
            "options": [
              "Javoblarni taxmin qilib yozish",
              "«You are here» va kirishni topish",
              "Savollarni oʼtkazib yuborish"
            ],
            "answer": "«You are here» va kirishni topish",
            "explain": "Spiker yoʼnalishlarni shu nuqtadan boshlab aytadi."
          },
          "say": "Esingizda qoldimi? Tekshiramiz!"
        },
        {
          "mood": "celebrate",
          "title": "Xulosa",
          "say": "Ajoyib! Section 2 sirlari endi sizda.",
          "points": [
            "1 spiker, ijtimoiy mavzu",
            "Xaritani oldindan oʼrganing",
            "Chap/oʼng spiker yoʼnalishiga nisbatan",
            "Distractorlarni «but / actually» orqali taning",
            "Matching da paraphrase kuting"
          ]
        }
      ],
      mistakes: [
        {
          "title": "Chap va oʼngni adashtirish",
          "wrong": "Oʼz chapingizga qarash",
          "right": "Spiker yurgan yoʼnalishga nisbatan",
          "why": "Yoʼnalish yurayotgan odam nuqtai nazaridan aytiladi.",
          "tip": "Barmogʼingiz bilan xaritada spiker yoʼlini kuzatib boring."
        },
        {
          "title": "Distractorga ilinish",
          "wrong": "Birinchi aytilgan variant",
          "right": "Rad etilmagan, tasdiqlangan variant",
          "why": "Section 2 da hamma variantlar odatda tilga olinadi.",
          "tip": "«but», «however», «actually», «not any more» soʼzlariga eʼtibor bering."
        },
        {
          "title": "Xaritani oldindan koʼrmaslik",
          "wrong": "Audio boshlangach xaritani oʼrganish",
          "right": "Tayyorgarlik vaqtida belgilarni nomlab olish",
          "why": "Audio paytida xaritani tushunishga vaqt yetmaydi.",
          "tip": "Kirish, zinapoya va kompas belgilarini oldindan toping."
        },
        {
          "title": "Paraphrase ni tanimaslik",
          "wrong": "Variantdagi soʼzni aynan kutish",
          "right": "Maʼno boʼyicha moslash",
          "why": "Matching variantlari audioda boshqa soʼzlar bilan aytiladi.",
          "tip": "Har bir variantning 1–2 sinonimini oldindan oʼylang."
        },
        {
          "title": "Ikkala javobni «Choose TWO» da boshqa joyga yozish",
          "wrong": "Ikki harfni bitta katakka",
          "right": "Har bir harf alohida katakka",
          "why": "Har bir harf alohida savol hisoblanadi.",
          "tip": "Tartibi muhim emas, lekin ikkala javob ham yozilishi kerak."
        },
        {
          "title": "Signal soʼzlarni oʼtkazib yuborish",
          "wrong": "Qaysi savolda ekaningizni yoʼqotish",
          "right": "«Moving on to...» da keyingi savolga oʼtish",
          "why": "Monologda tanaffus kam, joyni yoʼqotish oson.",
          "tip": "Har bir savol oldiga uning kalit soʼzini yozib qoʼying."
        }
      ],
    },
    {
      id: "section-3",
      label: "Section 3",
      eyebrow: "Akademik suhbat · 2–4 kishi",
      summary: "Talabalar oʼzaro yoki tutor bilan kurs ishi, loyiha, tadqiqot haqida muhokama qiladi. Fikrlar oʼzgaradi, rozilik va norozilik koʼp.",
      accent: "amber",
      facts: [
        { label: "Savollar", value: "10 ta (21–30)" },
        { label: "Spikerlar", value: "2–4 kishi" },
        { label: "Daraja", value: "B1 · B2 · C1" },
        { label: "Tartib", value: "Ketma-ket" },
      ],
      blocks: [
        {
          title: "Umumiy",
          text: "There are 10 questions in listening section 3. Akademik kontekst: assignment, presentation, research method, kurs tanlash. Spikerlar bir-birining gapini boʼlib, fikrini oʼzgartiradi.",
          note: "SECTION 3 ⇒ university · discussion",
        },
        {
          title: "Savol turlari",
          tags: ["multiple choice", "choose TWO letters", "matching (opinions)", "flow-chart completion", "sentence completion"],
        },
        {
          title: "Kimning fikri?",
          text: "Matching savollarida kim nima deyotganini ajratish kerak. Rozilik va norozilik iboralarini taniy oling:",
          examples: [
            { en: "I couldn't agree more.", uz: "Butunlay qoʼshilaman — rozi." },
            { en: "I'm not so sure about that.", uz: "Bunga ishonchim komil emas — rozi emas." },
            { en: "That's a fair point, but…", uz: "Toʼgʼri gap, lekin… — qisman rozi, keyin eʼtiroz." },
            { en: "Actually, I've changed my mind.", uz: "Aslida fikrimni oʼzgartirdim — oldingi fikr javob emas." },
          ],
        },
        {
          title: "Paraphrase misollari",
          text: "Section 3 da savoldagi fikr audioda boshqa soʼzlar bilan aytiladi:",
          examples: [
            { en: "Q: The tutor thinks the topic is too broad. → Audio: You might want to narrow it down a bit.", uz: "too broad → narrow it down: tutor mavzuni toraytirishni maslahat beryapti.", speak: "You might want to narrow it down a bit." },
            { en: "Q: The questionnaire was poorly designed. → Audio: Some of the questions were really confusing.", uz: "poorly designed → confusing questions.", speak: "Some of the questions were really confusing." },
          ],
          note: "Batafsil: «Sinonim va paraphrase» boʼlimi.",
        },
        {
          title: "Maslahatlar",
          tone: "tip",
          items: [
            "Paraphrase eng qiyin shu yerda: savoldagi soʼz audioda deyarli hech qachon aynan takrorlanmaydi.",
            "«Choose TWO» savollarida ikkala harf alohida ball beradi — bittasini bilsangiz ham yozing.",
            "Tutor aytgan fikr koʼpincha yakuniy qaror boʼladi — talaba fikri esa oʼzgarishi mumkin.",
            "Savollar orasidagi pauzada keyingi 2–3 savolni oʼqing, oldingisiga qaytmang.",
          ],
        },
      ],
      prompts: [
        "Section 3 da kim rozi, kim rozi emasligini qanday ajrataman?",
        "Choose TWO letters savolini qanday yechish kerak?",
        "Section 3 uchun akademik soʼzlar bering",
      ],
      lesson: [
        {
          "mood": "wave",
          "title": "Section 3 — akademik suhbat",
          "say": "Section 3 ga xush kelibsiz! Endi universitetga oʼtamiz.",
          "body": "2–4 kishi — odatda talabalar yoki talaba va tutor — kurs ishi, loyiha, tadqiqot yoki taqdimot haqida muhokama qiladi.",
          "points": [
            "10 ta savol (21–30)",
            "2–4 spiker",
            "Daraja: B1 · B2 · C1",
            "Savollar tartib bilan keladi"
          ]
        },
        {
          "mood": "teach",
          "title": "Savol turlari",
          "say": "Section 3 da fikr va qarorlar haqida savollar koʼp.",
          "points": [
            "Multiple choice (bitta yoki «Choose TWO letters»)",
            "Matching — kim nima deydi, qaysi fikr",
            "Flow-chart yoki sentence completion"
          ]
        },
        {
          "mood": "listen",
          "title": "Kimning fikri?",
          "say": "Eng muhimi — kim nima deganini ajratish.",
          "body": "Spikerlar bir-birining gapini boʼladi, rozi boʼladi yoki eʼtiroz bildiradi. Javob koʼpincha yakuniy kelishuvda boʼladi.",
          "examples": [
            {
              "en": "I couldn't agree more.",
              "uz": "Butunlay roziman."
            },
            {
              "en": "I'm not so sure about that.",
              "uz": "Bunga ishonchim komil emas."
            },
            {
              "en": "That's a fair point, but...",
              "uz": "Toʼgʼri gap, lekin... — qisman rozi"
            }
          ]
        },
        {
          "mood": "point",
          "check": {
            "question": "«I'm not so sure about that» nimani bildiradi?",
            "options": [
              "rozilik",
              "shubha / norozilik",
              "savol"
            ],
            "answer": "shubha / norozilik",
            "explain": "Spiker oldingi fikrga qoʼshilmayapti."
          },
          "say": "Keling, tekshirib koʼramiz!"
        },
        {
          "mood": "surprised",
          "title": "Fikr oʼzgaradi!",
          "say": "Section 3 da talabalar fikrini tez-tez oʼzgartiradi.",
          "examples": [
            {
              "en": "At first I wanted to do a survey, but now I think interviews would be better.",
              "uz": "Yakuniy qaror — interviews."
            },
            {
              "en": "Actually, I've changed my mind.",
              "uz": "Oldingi fikr endi javob emas."
            }
          ]
        },
        {
          "mood": "oops",
          "mistake": {
            "wrong": "Birinchi aytilgan reja — survey",
            "right": "Yakuniy qaror — interviews",
            "why": "Savol «what do they decide» deb soʼrasa, oxirgi qaror javob boʼladi."
          },
          "say": "Ehtiyot boʼling — bu xato juda koʼp uchraydi!"
        },
        {
          "mood": "teach",
          "title": "Tutor va talaba",
          "say": "Tutor fikri koʼpincha yakuniy boʼladi.",
          "body": "Tutor maslahat beradi: «Why not...?», «You might want to...», «I'd suggest...». Talabalar odatda shu maslahatga qoʼshiladi.",
          "examples": [
            {
              "en": "You might want to narrow your topic down a bit.",
              "uz": "Tutor mavzuni toraytirishni maslahat beryapti."
            }
          ]
        },
        {
          "mood": "point",
          "check": {
            "question": "«At first we planned a survey, but in the end we chose interviews.» Ular nimani tanladi?",
            "options": [
              "survey",
              "interviews",
              "ikkalasini"
            ],
            "answer": "interviews",
            "explain": "«in the end» — yakuniy qaror."
          },
          "say": "Qani, bilimingizni sinaymiz!"
        },
        {
          "mood": "teach",
          "title": "Choose TWO letters",
          "say": "Bu savolda ikki harf alohida ball beradi.",
          "body": "Beshta variantdan ikkitasini tanlaysiz. Audioda odatda uchta-toʼrttasi tilga olinadi, lekin faqat ikkitasi savolga aniq mos keladi.",
          "points": [
            "Har bir harf — alohida ball",
            "Bittasini bilsangiz ham yozing",
            "Tartib muhim emas"
          ]
        },
        {
          "mood": "idea",
          "title": "Paraphrase eng kuchli shu yerda",
          "say": "Savoldagi soʼz audioda deyarli hech qachon aynan aytilmaydi.",
          "examples": [
            {
              "en": "Q: The data collection was boring. → Audio: Gathering all those figures was pretty tedious.",
              "uz": "boring = tedious; data collection = gathering figures"
            },
            {
              "en": "Q: They need more visuals. → Audio: It's lacking images and charts.",
              "uz": "need more = lacking"
            }
          ]
        },
        {
          "mood": "oops",
          "mistake": {
            "wrong": "Talaba A ning fikrini talaba B ga yozish",
            "right": "Har spikerning ismini va fikrini belgilab borish",
            "why": "Matching da kim gapirgani muhim. Ovoz va ismga eʼtibor bering."
          },
          "say": "Oops! Koʼpchilik shu yerda ball yoʼqotadi."
        },
        {
          "mood": "point",
          "check": {
            "question": "«tedious» soʼzining maʼnosi:",
            "options": [
              "qiziqarli",
              "zerikarli",
              "qiyin"
            ],
            "answer": "zerikarli",
            "explain": "tedious = boring."
          },
          "say": "Kichik savol — tez javob bering!"
        },
        {
          "mood": "idea",
          "title": "Strategiya",
          "say": "Section 3 uchun mening maslahatlarim:",
          "points": [
            "Tayyorgarlikda spikerlar ismini va savollardagi fikr soʼzlarini belgilang",
            "Bir vaqtda 2 savolni kuzating",
            "«but», «actually», «in the end» soʼzlarida diqqatni oshiring",
            "Audio tugagach, notoʼgʼri variantlarni chiqarib tashlang"
          ]
        },
        {
          "mood": "oops",
          "mistake": {
            "wrong": "Audioda aynan eshitilgan soʼz bor variantni tanlash",
            "right": "Maʼno boʼyicha toʼgʼri variantni tanlash",
            "why": "Aynan takrorlangan soʼz koʼpincha distractor boʼladi."
          },
          "say": "Bu tuzoqqa tushmang!"
        },
        {
          "mood": "celebrate",
          "title": "Xulosa",
          "say": "Zoʼr! Section 3 ham qoʼlingizda.",
          "points": [
            "2–4 spiker, akademik mavzu",
            "Kim nima deganini ajrating",
            "Yakuniy qaror muhim, birinchi fikr emas",
            "Tutor maslahati koʼpincha yakuniy",
            "Paraphrase va distractorlarga tayyor turing"
          ]
        }
      ],
      mistakes: [
        {
          "title": "Kim gapirganini adashtirish",
          "wrong": "Fikrni boshqa spikerga bogʼlash",
          "right": "Ism va ovoz boʼyicha belgilash",
          "why": "Matching savollarida kim gapirgani javobni belgilaydi.",
          "tip": "Spikerlar ismini savol yoniga yozib qoʼying."
        },
        {
          "title": "Oʼzgargan fikrni eʼtiborsiz qoldirish",
          "wrong": "Birinchi fikr",
          "right": "Yakuniy qaror",
          "why": "Talabalar muhokama davomida fikrini oʼzgartiradi.",
          "tip": "«Actually», «on second thoughts», «in the end» signallarini kuting."
        },
        {
          "title": "Aynan eshitilgan soʼzga ishonish",
          "wrong": "Audioda takrorlangan variant",
          "right": "Paraphrase qilingan toʼgʼri variant",
          "why": "Aynan takrorlangan soʼz koʼpincha tuzoq.",
          "tip": "Har variant uchun «bu nima demoqchi?» deb oʼylang."
        },
        {
          "title": "Choose TWO da bittasini yozmaslik",
          "wrong": "Faqat bitta harf",
          "right": "Ikki harf",
          "why": "Har bir harf alohida ball beradi.",
          "tip": "Ishonchsiz boʼlsangiz ham ikkinchi harfni taxmin qiling."
        },
        {
          "title": "Rozilik va norozilikni farqlamaslik",
          "wrong": "«That's a fair point, but...» = rozi",
          "right": "Qisman rozi, keyin eʼtiroz",
          "why": "«but» dan keyingi qism asosiy fikr.",
          "tip": "Rozilik iboralarini roʼyxat qilib yodlang."
        },
        {
          "title": "Tutor maslahatini eʼtiborsiz qoldirish",
          "wrong": "Talabaning dastlabki rejasi",
          "right": "Tutor tavsiya qilgan reja",
          "why": "Tutor fikri odatda yakuniy qarorga aylanadi.",
          "tip": "«Why not...?», «I'd suggest...» iboralariga eʼtibor bering."
        },
        {
          "title": "Akademik soʼzlarni bilmaslik",
          "wrong": "methodology, sample, findings ni tushunmaslik",
          "right": "Akademik soʼz boyligini oshirish",
          "why": "Section 3 universitet muhitida boʼladi.",
          "tip": "assignment, deadline, data, survey, presentation soʼzlarini oʼrganing."
        }
      ],
    },
    {
      id: "section-4",
      label: "Section 4",
      eyebrow: "Akademik maʼruza · monolog",
      summary: "Bitta spiker akademik mavzuda maʼruza oʼqiydi. Oʼrtada tanaffus yoʼq, savollarning aksariyati gap-fill. Eng qiyin section.",
      accent: "rose",
      facts: [
        { label: "Savollar", value: "10 ta (31–40)" },
        { label: "Spikerlar", value: "1 kishi (lektor)" },
        { label: "Daraja", value: "B2 · C1" },
        { label: "Tartib", value: "Ketma-ket, tanaffussiz" },
      ],
      blocks: [
        {
          title: "Umumiy",
          text: "There are 10 questions in listening section 4. Maʼruza: tarix, biologiya, texnologiya, psixologiya, ekologiya. Oʼrtada toʼxtash yoʼq — 10 ta savolni avvaldan oʼqib olasiz.",
          note: "SECTION 4 ⇒ lecture · no break",
        },
        {
          title: "Savol turlari",
          tags: ["note completion", "summary completion", "sentence completion", "table completion", "baʼzan multiple choice"],
        },
        {
          title: "Maʼruza tuzilishi",
          text: "Lektor rejasini oldindan aytadi — shu signal soʼzlar keyingi savolga oʼtayotganingizni bildiradi:",
          examples: [
            { en: "First of all, I'd like to look at…", uz: "Birinchi qism boshlanyapti." },
            { en: "Moving on to…", uz: "Keyingi mavzuga oʼtyapti — keyingi savollar." },
            { en: "The main reason for this was…", uz: "Sabab aytiladi — koʼpincha javob shu yerda." },
            { en: "To sum up…", uz: "Xulosa — oxirgi savollar." },
          ],
        },
        {
          title: "Paraphrase misollari",
          text: "Note completion'da boʼshliq atrofidagi soʼzlar audioda sinonim bilan aytiladi:",
          examples: [
            { en: "Notes: The species is threatened by ____. → Audio: The biggest danger these birds face is habitat loss.", uz: "threatened by → the biggest danger. Javob: habitat loss.", speak: "The biggest danger these birds face is habitat loss." },
            { en: "Notes: The method was first used in ____. → Audio: This technique was originally developed in Japan.", uz: "first used → originally developed. Javob: Japan.", speak: "This technique was originally developed in Japan." },
          ],
          note: "Batafsil: «Sinonim va paraphrase» boʼlimi.",
        },
        {
          title: "Maslahatlar",
          tone: "tip",
          items: [
            "Boʼshliq oldi va keyingi soʼzlarga qarab soʼz turkumini taxmin qiling: noun, verb yoki adjective?",
            "Javob deyarli har doim audiodagi soʼzning aynan oʼzi — lekin atrofidagi gap paraphrase boʼladi.",
            "Bitta javobni eshitmay qolsangiz, darhol keyingisiga oʼting — maʼruza kutib turmaydi.",
            "Akademik soʼzlarning spellingiga eʼtibor bering: environment, government, temperature.",
          ],
        },
      ],
      prompts: [
        "Section 4 da bitta javobni eshitmay qolsam nima qilay?",
        "Section 4 da koʼp chiqadigan mavzular qaysilar?",
        "Gap-fill savolida soʼz turkumini qanday taxmin qilaman?",
      ],
      lesson: [
        {
          "mood": "wave",
          "title": "Section 4 — maʼruza",
          "say": "Va nihoyat — Section 4, eng qiyin qism. Lekin qoʼrqmang!",
          "body": "Bitta lektor akademik mavzuda maʼruza oʼqiydi: tarix, biologiya, texnologiya, psixologiya, ekologiya.",
          "points": [
            "10 ta savol (31–40)",
            "1 spiker (lektor)",
            "Daraja: B2 · C1",
            "Oʼrtada tanaffus yoʼq"
          ]
        },
        {
          "mood": "teach",
          "title": "Tanaffussiz!",
          "say": "Section 4 da oʼrtada toʼxtash yoʼq — 10 savolni oldindan oʼqib olasiz.",
          "body": "Shuning uchun tayyorgarlik vaqtida barcha savollarni koʼzdan kechirish va kalit soʼzlarni belgilash juda muhim."
        },
        {
          "mood": "teach",
          "title": "Savol turlari",
          "say": "Bu yerda asosan gap-fill boʼladi.",
          "points": [
            "Note completion — eng koʼp uchraydi",
            "Summary completion",
            "Sentence yoki table completion",
            "Baʼzan multiple choice"
          ]
        },
        {
          "mood": "point",
          "check": {
            "question": "Section 4 ning oʼziga xos jihati:",
            "options": [
              "Ikki spiker suhbati",
              "Oʼrtada tanaffus yoʼq",
              "Faqat xarita savollari"
            ],
            "answer": "Oʼrtada tanaffus yoʼq",
            "explain": "Lektor 10 savolni toʼxtamasdan qamrab oladi."
          },
          "say": "Keling, tekshirib koʼramiz!"
        },
        {
          "mood": "listen",
          "title": "Maʼruza tuzilishi",
          "say": "Lektor rejasini signal soʼzlar bilan aytadi.",
          "examples": [
            {
              "en": "First of all, I'd like to look at...",
              "uz": "Birinchi qism boshlanmoqda"
            },
            {
              "en": "Moving on to...",
              "uz": "Keyingi qism — keyingi savollar"
            },
            {
              "en": "The main reason for this was...",
              "uz": "Sabab — koʼpincha javob shu yerda"
            },
            {
              "en": "To sum up...",
              "uz": "Xulosa — oxirgi savollar"
            }
          ]
        },
        {
          "mood": "idea",
          "title": "Signallar joyingizni saqlaydi",
          "say": "Notes dagi sarlavhalar maʼruza qismlariga mos keladi.",
          "body": "Agar notes da «History», «Causes», «Effects» sarlavhalari boʼlsa, lektor ham shu tartibda gapiradi. «Moving on to the effects» desa — «Effects» qismiga oʼting."
        },
        {
          "mood": "oops",
          "mistake": {
            "wrong": "Bitta javobni kutib, keyingi 3 tasini boy berish",
            "right": "Darhol keyingi savolga oʼtish",
            "why": "Maʼruza kutmaydi. Bitta javob yoʼqolsa, keyingi signalni qidiring."
          },
          "say": "Ehtiyot boʼling — bu xato juda koʼp uchraydi!"
        },
        {
          "mood": "point",
          "check": {
            "question": "«Moving on to...» iborasi nimani bildiradi?",
            "options": [
              "Maʼruza tugadi",
              "Keyingi qismga oʼtilmoqda",
              "Misol keltirilmoqda"
            ],
            "answer": "Keyingi qismga oʼtilmoqda",
            "explain": "Bu signal keyingi savollar guruhiga oʼtganingizni bildiradi."
          },
          "say": "Qani, bilimingizni sinaymiz!"
        },
        {
          "mood": "teach",
          "title": "Soʼz turkumini taxmin qilish",
          "say": "Boʼshliq atrofidagi soʼzlar javob turini aytib beradi.",
          "examples": [
            {
              "en": "The plant was used as a ____ by early settlers.",
              "uz": "«a» dan keyin — sanaladigan ot (masalan medicine)."
            },
            {
              "en": "Numbers fell because of ____.",
              "uz": "«because of» dan keyin — ot (masalan pollution)."
            }
          ]
        },
        {
          "mood": "idea",
          "title": "Javob soʼzi aynan, atrofi paraphrase",
          "say": "Gap-fill da javob odatda audiodagi soʼzning aynan oʼzi.",
          "examples": [
            {
              "en": "Notes: Population fell because of ____. → Audio: The decline was largely due to pollution.",
              "uz": "fell = decline; because of = due to. Javob: pollution."
            }
          ]
        },
        {
          "mood": "oops",
          "mistake": {
            "wrong": "enviroment",
            "right": "environment",
            "why": "Akademik soʼzlarda spelling xatosi javobni xato qiladi."
          },
          "say": "Oops! Koʼpchilik shu yerda ball yoʼqotadi."
        },
        {
          "mood": "point",
          "check": {
            "question": "«The decline was largely due to pollution.» «Numbers fell because of ____» ga javob:",
            "options": [
              "decline",
              "pollution",
              "largely"
            ],
            "answer": "pollution",
            "explain": "decline = fell, due to = because of; javob — pollution."
          },
          "say": "Kichik savol — tez javob bering!"
        },
        {
          "mood": "oops",
          "mistake": {
            "wrong": "Notes dagi soʼzlarni audioda aynan kutish",
            "right": "Sinonimlarni kutish",
            "why": "Notes paraphrase qilingan, faqat javob soʼzi aynan aytiladi."
          },
          "say": "Bu tuzoqqa tushmang!"
        },
        {
          "mood": "idea",
          "title": "Strategiya",
          "say": "Section 4 uchun reja:",
          "points": [
            "Tayyorgarlikda barcha 10 savolni oʼqing va sarlavhalarni belgilang",
            "Har boʼshliq uchun soʼz turkumini yozib qoʼying",
            "Signal soʼzlar bilan joyingizni kuzating",
            "Oxirida spelling va koʼplikni tekshiring"
          ]
        },
        {
          "mood": "celebrate",
          "title": "Xulosa",
          "say": "Tabriklayman! Endi Section 4 ham sizga tanish.",
          "points": [
            "1 lektor, akademik mavzu, tanaffussiz",
            "Asosan note/summary completion",
            "Signal soʼzlar — xaritangiz",
            "Javob soʼzi aynan, atrofi paraphrase",
            "Spellingga eʼtibor bering"
          ]
        }
      ],
      mistakes: [
        {
          "title": "Joyni yoʼqotish",
          "wrong": "Bitta savolda qotib qolish",
          "right": "Keyingi sarlavha yoki signalni qidirish",
          "why": "Tanaffus yoʼq, maʼruza davom etadi.",
          "tip": "Notes dagi sarlavhalarni barmogʼingiz bilan kuzating."
        },
        {
          "title": "Signal soʼzlarni eshitmaslik",
          "wrong": "«Moving on...» dan keyin eski savolda qolish",
          "right": "Yangi qismga oʼtish",
          "why": "Signal yangi savollar guruhini bildiradi.",
          "tip": "First, Next, Moving on, Finally, To sum up ni yodlang."
        },
        {
          "title": "Akademik soʼzlarda spelling",
          "wrong": "goverment, temprature",
          "right": "government, temperature",
          "why": "Bitta harf xatosi — 0 ball.",
          "tip": "IELTS da koʼp uchraydigan 100 ta akademik soʼz spellingini mashq qiling."
        },
        {
          "title": "Soʼz turkumini hisobga olmaslik",
          "wrong": "Numbers fell because of polluted.",
          "right": "Numbers fell because of pollution.",
          "why": "Javob gapga grammatik jihatdan mos kelishi kerak.",
          "tip": "Boʼshliqdan oldin va keyingi soʼzga qarang."
        },
        {
          "title": "Soʼz chegarasidan oshish",
          "wrong": "the pollution of rivers (TWO WORDS)",
          "right": "river pollution",
          "why": "Chegaradan oshgan javob xato.",
          "tip": "Ortiqcha artikl va predloglarni olib tashlang."
        },
        {
          "title": "Paraphrase ni tanimaslik",
          "wrong": "Notes dagi soʼzni aynan kutish",
          "right": "Sinonimni eshitish",
          "why": "Section 4 da atrofdagi gap deyarli doim paraphrase.",
          "tip": "cause = lead to, result in; rise = increase, growth."
        },
        {
          "title": "Koʼplikni tushirib qoldirish",
          "wrong": "seed",
          "right": "seeds",
          "why": "Lektor koʼplikda aytsa, koʼplikda yoziladi.",
          "tip": "Oxirgi «s» tovushiga quloq soling."
        }
      ],
    },
  ],
  extras: [
    {
      id: "analysis",
      label: "Savolni tahlil qilish",
      eyebrow: "Audio boshlanishidan oldin",
      summary: "Javobni eshitishdan oldin topishga tayyorlanish: koʼrsatma, kalit soʼzlar, javob turi va sinonimlarni oldindan taxmin qilish.",
      accent: "violet",
      facts: [
        { label: "Tayyorgarlik", value: "Har section oldidan ≈ 30 soniya" },
        { label: "Tekshirish", value: "Section oxirida ≈ 30 soniya" },
        { label: "Qoida", value: "Oʼqing → belgilang → taxmin qiling" },
      ],
      blocks: [
        {
          title: "5 qadamlik tahlil",
          items: [
            "1. Koʼrsatmani oʼqing: «NO MORE THAN TWO WORDS AND/OR A NUMBER», «Choose TWO letters». Soʼz chegarasini belgilab qoʼying.",
            "2. Sarlavha va mavzuni oʼqing: kim gapiradi, qayerda, nima haqida? Bu kontekstni oldindan beradi.",
            "3. Har savoldagi kalit soʼzlarni belgilang (highlight): ism, sana, joy, raqam va asosiy fikr soʼzlari.",
            "4. Javob turini taxmin qiling: ism? raqam? sana? noun yoki verb? birlik yoki koʼplik?",
            "5. Fikr soʼzlarining sinonimini oʼylab qoʼying: audioda aynan oʼsha soʼz kamdan-kam aytiladi.",
          ],
        },
        {
          title: "Javob turini taxmin qilish",
          text: "Boʼshliq oldi va keyingi soʼzlar javobning grammatik turini aytib beradi:",
          examples: [
            { en: "The hotel is located near the ____.", uz: "«the» dan keyin noun keladi (joy nomi): station, beach, river." },
            { en: "Cost per person: £____", uz: "£ belgisi bor, demak javob raqam (narx): 45, 12.50." },
            { en: "Students must ____ their forms by Friday.", uz: "«must» dan keyin feʼl asosiy shaklda: submit, return." },
            { en: "The museum is closed on ____.", uz: "Kun yoki sana: Mondays, 25 December." },
            { en: "The main problem was the lack of ____.", uz: "«of» dan keyin noun, koʼpincha sanalmaydigan: funding, space, time." },
          ],
        },
        {
          title: "Qaysi soʼzni belgilash kerak?",
          text: "Ikki xil kalit soʼz bor. Audioda oʼzgarmaydigan soʼzlar (ism, raqam, sana, joy nomi) sizga «hozir shu savol» deb signal beradi. Fikr soʼzlari (cheap, popular, problem) esa paraphrase qilinadi, ularning sinonimini kuting.",
          note: "Listening mashqida savol matnini bosib turing va suring: kalit soʼzlar sariq rangda belgilanadi.",
        },
        {
          title: "Audio paytida",
          tone: "tip",
          items: [
            "Savollar tartib bilan keladi, shuning uchun bir vaqtda 2 savolni kuzating: hozirgi va keyingisi.",
            "Javobni eshitgan zahoti qisqa yozing, toʼliq va toza yozishni tekshirish vaqtiga qoldiring.",
            "Spiker «but», «actually», «sorry», «in fact» desa, javob oʼzgaryapti: diqqat qiling.",
            "Bitta javobni oʼtkazib yuborsangiz, keyingi savolning kalit soʼzini qidiring, orqaga qaytmang.",
          ],
        },
        {
          title: "Oxirgi 30 soniya",
          items: [
            "Spelling va koʼplik (-s) ni tekshiring.",
            "Soʼz chegarasini tekshiring: «TWO WORDS» boʼlsa, 3 ta soʼz xato hisoblanadi.",
            "Javob gap ichiga grammatik jihatdan mos tushishini tekshiring.",
            "Boʼsh qoldirmang: notoʼgʼri javob uchun ball olinmaydi, taxmin esa ball olib kelishi mumkin.",
          ],
        },
      ],
      prompts: [
        "Savolni 30 soniyada qanday tahlil qilaman?",
        "Gap-fill da javob turini qanday taxmin qilaman?",
        "Qaysi soʼzlarni highlight qilish kerak?",
      ],
    },
    {
      id: "paraphrase",
      label: "Sinonim va paraphrase",
      eyebrow: "Section 3 · Section 4",
      summary: "Savoldagi soʼz audioda boshqa soʼz bilan aytiladi. Section 3 va 4 da eng koʼp ball shu yerda yoʼqotiladi.",
      accent: "sky",
      facts: [
        { label: "Eng koʼp", value: "Section 3 va 4" },
        { label: "Savol turlari", value: "MCQ, matching, summary" },
        { label: "Qoida", value: "Maʼno bir xil, soʼz boshqa" },
      ],
      blocks: [
        {
          title: "Paraphrase nima?",
          text: "Savol qogʼozidagi gap audioda boshqa soʼzlar bilan aytiladi: sinonim, boshqa soʼz turkumi (noun ↔ verb), inkor orqali yoki butun gapni qayta tuzib. Section 1 da javob deyarli aynan eshitiladi, Section 3–4 da esa deyarli har doim paraphrase boʼladi.",
          examples: [
            { en: "Q: The course is too expensive. → Audio: I just can't afford the fees.", uz: "expensive → can't afford: gap butunlay qayta tuzilgan.", speak: "I just can't afford the fees." },
            { en: "Q: Numbers have increased. → Audio: There's been a significant rise.", uz: "increase (verb) → rise (noun): soʼz turkumi oʼzgardi.", speak: "There's been a significant rise." },
            { en: "Q: It is not difficult. → Audio: It's fairly straightforward.", uz: "not difficult → straightforward: inkor oʼrniga sinonim.", speak: "It's fairly straightforward." },
          ],
        },
        {
          title: "Koʼp uchraydigan sinonimlar",
          table: {
            head: ["Savolda", "Audioda", "Maʼnosi"],
            rows: [
              ["important", "crucial, vital, essential, key", "muhim"],
              ["problem", "issue, difficulty, drawback, challenge", "muammo"],
              ["advantage", "benefit, upside, plus", "afzallik"],
              ["increase", "rise, grow, go up, climb", "oshish"],
              ["decrease", "fall, drop, decline, go down", "kamayish"],
              ["cheap", "inexpensive, affordable, low-cost", "arzon"],
              ["expensive", "costly, pricey, can't afford", "qimmat"],
              ["difficult", "challenging, tough, demanding", "qiyin"],
              ["easy", "straightforward, simple, manageable", "oson"],
              ["help", "assist, support, aid", "yordam bermoq"],
              ["show", "demonstrate, illustrate, reveal", "koʼrsatmoq"],
              ["use", "employ, utilise, make use of", "foydalanmoq"],
              ["change", "alter, modify, adapt", "oʼzgartirmoq"],
              ["enough", "sufficient, adequate", "yetarli"],
              ["about (raqam)", "approximately, roughly, around", "taxminan"],
              ["start", "begin, launch, set up, commence", "boshlamoq"],
              ["need", "require, call for", "kerak boʼlmoq"],
              ["choose", "select, opt for, decide on", "tanlamoq"],
              ["money", "funding, budget, finance", "pul, mablagʼ"],
              ["old", "ancient, historic, traditional", "eski"],
              ["new", "recent, modern, latest", "yangi"],
              ["often", "frequently, regularly, commonly", "tez-tez"],
            ],
          },
        },
        {
          title: "Section 4 maʼruza iboralari",
          table: {
            head: ["Savolda", "Audioda", "Maʼnosi"],
            rows: [
              ["research shows", "studies indicate, evidence suggests, findings reveal", "tadqiqot koʼrsatadi"],
              ["because", "due to, owing to, as a result of", "sababli"],
              ["so", "therefore, consequently, as a result", "shuning uchun"],
              ["cause", "lead to, result in, give rise to", "sabab boʼlmoq"],
              ["at first", "initially, originally", "dastlab"],
              ["nowadays", "currently, at present", "hozirgi kunda"],
              ["rare", "uncommon, scarce", "kam uchraydigan"],
              ["harmful", "damaging, detrimental", "zararli"],
              ["people", "individuals, the public, the population", "odamlar"],
              ["most", "the majority of, the bulk of", "koʼpchilik"],
            ],
          },
        },
        {
          title: "Section 3: fikr paraphrase qilinadi",
          examples: [
            { en: "Q: The student found the data collection boring. → Audio: Honestly, gathering all those figures was pretty tedious.", uz: "found boring → pretty tedious; data collection → gathering figures.", speak: "Honestly, gathering all those figures was pretty tedious." },
            { en: "Q: The tutor suggests reducing the sample size. → Audio: Why not cut down the number of participants?", uz: "suggests → Why not…; reduce → cut down; sample size → number of participants.", speak: "Why not cut down the number of participants?" },
            { en: "Q: They agree the presentation needs more visuals. → Audio: We both feel it's lacking images and charts.", uz: "needs more → lacking; visuals → images and charts.", speak: "We both feel it's lacking images and charts." },
          ],
        },
        {
          title: "Section 4: gap-fill atrofi paraphrase",
          examples: [
            { en: "Notes: Early settlers used the plant as a ____. → Audio: The first people to live there relied on it mainly as a medicine.", uz: "early settlers → the first people to live there; used as → relied on it as. Javob: medicine.", speak: "The first people to live there relied on it mainly as a medicine." },
            { en: "Notes: Population fell because of ____. → Audio: The decline was largely due to pollution.", uz: "fell → decline; because of → due to. Javob: pollution.", speak: "The decline was largely due to pollution." },
          ],
          note: "Qoida: boʼshliq atrofidagi gap paraphrase qilinadi, lekin javob soʼzi odatda audioda aynan aytilgan shaklda yoziladi.",
        },
        {
          title: "Aynan oʼsha soʼz eshitilsa, ehtiyot boʼling",
          tone: "warn",
          text: "Savoldagi soʼz audioda aynan takrorlansa, bu koʼpincha chalgʼituvchi variant (distractor) boʼladi. Toʼgʼri javob odatda sinonim bilan aytiladi.",
          examples: [
            { en: "Options: A the library · B the café · C the lab. Audio: I thought about the library, but it's always packed, so let's meet in the café.", uz: "«library» aynan aytildi, lekin rad etildi. Javob: B.", speak: "I thought about the library, but it's always packed, so let's meet in the café." },
          ],
        },
        {
          title: "Qanday mashq qilish",
          tone: "tip",
          items: [
            "Har bir Listening testidan keyin transcript'ni oching va savol ↔ audio juftliklarini toping.",
            "Yangi sinonim juftliklarini lugʼatga saqlang: transcript'da soʼzni bosing, keyin «Lugʼatga».",
            "Haftada bitta Section 4 maʼruzasini transcript bilan tinglab, signal soʼzlarni belgilang.",
          ],
        },
      ],
      prompts: [
        "Section 3 da paraphrase'ni qanday tanib olaman?",
        "«Increase» soʼzining sinonimlarini misollar bilan bering",
        "Distractor bilan toʼgʼri javobni qanday ajrataman?",
      ],
    },
    {
      id: "overview",
      label: "Umumiy maʼlumot",
      eyebrow: "Imtihon formati",
      summary: "Vaqt, audio necha marta eshitiladi, javoblarni koʼchirish va ball jadvali.",
      accent: "brand",
      facts: [
        { label: "Savollar", value: "40 ta" },
        { label: "Vaqt", value: "≈ 30 daqiqa" },
        { label: "Audio", value: "Faqat 1 marta" },
        { label: "Har savol", value: "1 ball" },
      ],
      blocks: [
        {
          title: "Format",
          items: [
            "4 ta section, har birida 10 ta savol. Qiyinlik Section 1 dan 4 ga qarab oshadi.",
            "Audio faqat bir marta eshittiriladi — qayta tinglash yoʼq.",
            "Har section oldidan savollarni oʼqish uchun vaqt beriladi.",
            "Academic va General Training uchun Listening bir xil.",
          ],
        },
        {
          title: "Javoblarni koʼchirish",
          table: {
            head: ["Format", "Qoʼshimcha vaqt"],
            rows: [
              ["Qogʼozda (paper-based)", "10 daqiqa — javoblarni answer sheet'ga koʼchirish"],
              ["Kompyuterda (computer-delivered)", "2 daqiqa — javoblarni tekshirish"],
            ],
          },
          note: "Kompyuterda javobni darhol ekranga yozasiz — koʼchirish vaqti yoʼq, shuning uchun spellingni shu zahoti tekshiring.",
        },
        {
          title: "Soʼz chegarasi",
          text: "Topshiriqda nechta soʼz yozish mumkinligi aytiladi. Chegaradan oshsangiz, javob notoʼgʼri hisoblanadi.",
          examples: [
            { en: "ONE WORD ONLY", uz: "Faqat bitta soʼz." },
            { en: "ONE WORD AND/OR A NUMBER", uz: "Bitta soʼz, yoki raqam, yoki ikkalasi (masalan: 3 rooms)." },
            { en: "NO MORE THAN TWO WORDS AND/OR A NUMBER", uz: "Koʼpi bilan 2 ta soʼz va/yoki bitta raqam (masalan: river bank, 25 May)." },
          ],
          note: "Raqam (15, 2024) bir raqam hisoblanadi. Defis bilan yozilgan soʼz (part-time) bitta soʼz.",
        },
        {
          title: "Ball jadvali (taxminiy)",
          table: {
            head: ["Toʼgʼri javob", "Band"],
            rows: [
              ["39–40", "9.0"], ["37–38", "8.5"], ["35–36", "8.0"], ["32–34", "7.5"],
              ["30–31", "7.0"], ["26–29", "6.5"], ["23–25", "6.0"], ["18–22", "5.5"],
              ["16–17", "5.0"], ["13–15", "4.5"], ["10–12", "4.0"],
            ],
          },
          note: "Jadval testdan testga biroz farq qilishi mumkin — bu rasmiy namunaviy chegaralar.",
        },
      ],
      prompts: [
        "Listeningda 7.0 olish uchun nechta toʼgʼri javob kerak?",
        "Paper va computer IELTS listening farqi nima?",
      ],
    },
    {
      id: "letters",
      label: "Harflar va talaffuz",
      eyebrow: "Section 1 spelling",
      summary: "Harflar qanday aytiladi va qanday yoziladi: chalkashadigan harflar, double/triple, postcode, telefon, sana, email va narxlar.",
      accent: "violet",
      blocks: [
        {
          title: "Chalkashadigan harflar",
          text: "Oʼzbek tilida soʼzlovchilar eng koʼp shu juftlarni adashtiradi. 🔊 tugmasini bosib eshiting:",
          examples: [
            { en: "A · E · I", uz: "A — «ey», E — «ii», I — «ay». A va I ni koʼp almashtirishadi.", speak: "A. E. I." },
            { en: "G · J", uz: "G — «jii», J — «jey». Teskari eshitiladi!", speak: "G. J." },
            { en: "B · P · V", uz: "B — «bii», P — «pii», V — «vii». Lablarga eʼtibor.", speak: "B. P. V." },
            { en: "M · N", uz: "M — «em», N — «en».", speak: "M. N." },
            { en: "S · F", uz: "S — «es», F — «ef».", speak: "S. F." },
            { en: "Y · I", uz: "Y — «uay», I — «ay».", speak: "Y. I." },
            { en: "H · R · W", uz: "H — «eych», R — «aa», W — «dabl-yu».", speak: "H. R. W." },
            { en: "Q · U · K", uz: "Q — «kyu», U — «yu», K — «key».", speak: "Q. U. K." },
            { en: "Z", uz: "British — «zed», American — «zii».", speak: "Z" },
          ],
        },
        {
          title: "Double, triple va «oh»",
          examples: [
            { en: "double L → LL", uz: "«Phillips — P, H, I, double L, I, P, S» ⇒ PHILLIPS", speak: "Phillips. P, H, I, double L, I, P, S." },
            { en: "triple seven → 777", uz: "Telefon raqamida bir xil 3 ta raqam.", speak: "My number is oh seven, triple seven, four two one." },
            { en: "oh → 0", uz: "Raqamlarda «oh» — nol. «zero» ham deyiladi.", speak: "Oh seven nine one." },
          ],
        },
        {
          title: "Postcode va telefon",
          examples: [
            { en: "CB2 1TN", uz: "«C, B, two, one, T, N» — harflar va raqamlar aralash. Katta harf bilan yozing.", speak: "The postcode is C B two, one T N." },
            { en: "SW1A 2AA", uz: "Britaniya postcode'lari 2 qism: hudud + koʼcha.", speak: "S W one A, two double A." },
            { en: "07700 900461", uz: "Telefon raqami guruhlab aytiladi — pauzalarni tinglang.", speak: "oh seven seven double oh, nine double oh, four six one." },
          ],
        },
        {
          title: "Raqamlar: 13 yoki 30?",
          text: "-teen soʼzlarida urgʼu oxirida, -ty soʼzlarida boshida:",
          examples: [
            { en: "thirTEEN (13) · THIRty (30)", uz: "Urgʼu qayerda — shunga qarab ajrating.", speak: "thirteen. thirty." },
            { en: "fourTEEN (14) · FORty (40)", uz: "FORTY — «u» harfisiz yoziladi!", speak: "fourteen. forty." },
            { en: "fifTEEN (15) · FIFty (50)", uz: "", speak: "fifteen. fifty." },
          ],
        },
        {
          title: "Sana va oylar",
          examples: [
            { en: "the twenty-first of March → 21 March", uz: "21 March, 21st March yoki March 21 — hammasi qabul qilinadi.", speak: "The twenty-first of March." },
            { en: "nineteen ninety-eight → 1998", uz: "Yillar ikki qismga boʼlib aytiladi.", speak: "Nineteen ninety-eight." },
            { en: "two thousand and five → 2005", uz: "", speak: "Two thousand and five." },
          ],
          note: "Oylar spellingi: February, April, August, September, October — harfni tushirib qoldirmang. Wednesday ham koʼp xato yoziladi.",
        },
        {
          title: "Email va belgilar",
          examples: [
            { en: "@ — at", uz: "", speak: "at" },
            { en: ". — dot", uz: "", speak: "dot" },
            { en: "_ — underscore", uz: "", speak: "underscore" },
            { en: "- — dash / hyphen", uz: "", speak: "dash" },
            { en: "jsmith_92@mail.com", uz: "«J, smith, underscore, nine two, at, mail dot com». «all one word» — boʼsh joysiz, «lower case» — kichik harflar.", speak: "J smith, underscore, nine two, at mail dot com." },
          ],
        },
        {
          title: "Narxlar",
          examples: [
            { en: "£12.50", uz: "«twelve pounds fifty» — 12.50 deb yozing.", speak: "twelve pounds fifty" },
            { en: "$5.99", uz: "«five ninety-nine».", speak: "five ninety-nine" },
            { en: "75p", uz: "«seventy-five pence».", speak: "seventy-five pence" },
          ],
          note: "Agar boʼshliq oldida £ belgisi bor boʼlsa, faqat raqamni yozing.",
        },
      ],
      prompts: [
        "G va J harflarini qanday farqlay olaman?",
        "Email manzilni spelling qilganda nimalarga eʼtibor beraman?",
        "13 va 30 ni eshitganda qanday ajrataman?",
      ],
    },
    {
      id: "mistakes",
      label: "Koʼp uchraydigan xatolar",
      eyebrow: "Ball yoʼqotmaslik uchun",
      summary: "Bilib turib ball yoʼqotadigan xatolar: spelling, koʼplik, soʼz chegarasi, chalgʼituvchi javoblar.",
      accent: "rose",
      blocks: [
        {
          title: "Spelling",
          tone: "warn",
          text: "Spelling xato boʼlsa, javob toʼliq notoʼgʼri. British va American spelling ikkalasi qabul qilinadi (colour/color).",
          examples: [
            { en: "accommodation", uz: "double C, double M" },
            { en: "necessary", uz: "bitta C, double S" },
            { en: "environment", uz: "N harfi tushib qoladi" },
            { en: "library", uz: "R harfini unutmang" },
          ],
        },
        {
          title: "Koʼplik (-s)",
          text: "«two ticket» emas — «two tickets». Spiker -s ni sekin aytadi, savoldagi gapga qarab tekshiring.",
        },
        {
          title: "Soʼz chegarasidan oshish",
          text: "«NO MORE THAN TWO WORDS» boʼlsa, «the old bridge» — 3 ta soʼz, notoʼgʼri. Artikl ham soʼz hisoblanadi.",
        },
        {
          title: "Chalgʼituvchi javoblar (distractors)",
          text: "Spiker birinchi aytganini oʼzi toʼgʼrilaydi. Oxirgi, tasdiqlangan variantni yozing:",
          examples: [
            { en: "\"It's on Tuesday — actually, no, it's been moved to Thursday.\"", uz: "Javob: Thursday" },
            { en: "\"We were going to take the train, but in the end we drove.\"", uz: "Javob: car / drove" },
            { en: "\"The fee is £40 — oh sorry, that's last year's. It's £45 now.\"", uz: "Javob: 45" },
          ],
        },
        {
          title: "Keyingi savolni oʼtkazib yuborish",
          text: "Bitta javobni kutib qolsangiz, keyingi 2–3 tasini ham eshitmay qolasiz. Eshitmagan joyni boʼsh qoldirib, darhol davom eting — oxirida taxmin bilan toʼldiring.",
        },
        {
          title: "Bosh harflar va birliklar",
          items: [
            "Ism, shahar, oy nomlarini katta harf bilan yozish xavfsiz. Hammasini KATTA HARF bilan yozish ham mumkin.",
            "Boʼshliqdan keyin «km» yoki «kg» yozilgan boʼlsa, birlikni takrorlamang.",
            "Boʼsh javob qoldirmang — notoʼgʼri javob uchun ball ayirilmaydi.",
          ],
        },
      ],
      prompts: [
        "Distractor'larni qanday taniyman?",
        "Listeningda eng koʼp xato yoziladigan soʼzlar qaysilar?",
      ],
    },
  ],
}
