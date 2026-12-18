import { BROKER_LESSON } from './broker.ts'

/** Curated public samples. These keys belong only to guest practice, never private assessments. */
export interface GuestChoice { text: string; explanation: string }
export interface GuestStep {
  id: string
  label: string
  prompt: string
  context: string
  dialogue?: { speaker: string; text: string }[]
  choices: GuestChoice[]
  answer: number
  builder?: { label: string; choices: GuestChoice[]; answer: number }[]
}
export interface GuestLesson {
  id: string
  number: string
  category: string
  title: string
  description: string
  minutes: string
  color: string
  takeaway: string
  translation: string
  /** Dars boshidagi qoida tushuntirishi: sarlavha, qisqa matn va misollar. Animatsiya shu qoidani ko‘rsatadi. */
  rule?: { title: string; body: string; examples: { en: string; uz: string }[] }
  recap: string[]
  steps: GuestStep[]
}

export const GUEST_LESSONS: GuestLesson[] = [
  {
    id: 'tabiiy-inglizcha', number: '01', category: 'KUNDALIK INGLIZ TILI',
    title: 'So‘zma-so‘z emas, tabiiy ayting.', description: '«Menga ma’qul» deyishning suhbatga mos usuli.',
    minutes: '2 daqiqa', color: 'coral', takeaway: 'That works for me.', translation: 'Menga ma’qul. / Menga to‘g‘ri keladi.',
    rule: {
      title: '“Works for me” — reja menga mos keladi',
      body: 'Taklif qilingan vaqt yoki reja sizga mos kelsa, “That works for me” deng. Bu yerda “works” — “mos keladi” degani, shuning uchun “It is pleasant to me” kabi so‘zma-so‘z tarjima tabiiy eshitilmaydi. Boshqa odam uchun mosligini so‘rashda esa “Does … work for you?” tuzilmasini ishlating.',
      examples: [
        { en: "Six o'clock works for me.", uz: 'Soat oltida menga mos keladi.' },
        { en: 'Does Friday work for you?', uz: 'Juma kuni sizga mos keladimi?' },
        { en: "Friday doesn't work for me.", uz: 'Juma kuni menga mos kelmaydi.' },
      ],
    },
    recap: [
      'Reja yoki vaqtga rozi bo‘lsangiz: “That works for me.”',
      'Boshqa odamga mosligini so‘rang: “Does that work for you?”',
      'Mos kelmasa: “That doesn’t work for me.” — keyin o‘z taklifingizni qo‘shing.',
    ],
    steps: [
      { id: 'menga-maqul', label: 'IBORANI TOPING', prompt: '«Menga ma’qul» — inglizchada qanday?',
        context: 'Do‘stingiz uchrashuv vaqtini taklif qildi. Roziligingizni tabiiy bildiring.', answer: 1,
        choices: [
          { text: 'It is pleasant to me.', explanation: 'So‘zma-so‘z tarjima: “menga yoqimli”. Reja yoki vaqtga rozilikni shunday ifodalashmaydi; bu noqulay eshitiladi.' },
          { text: 'That works for me.', explanation: 'To‘g‘ri: taklif sizga mos kelsa, “works for me” ishlatiladi. Bu yerda “works” — “mos keladi” degani.' },
          { text: 'I work for that.', explanation: '“Work for” kompaniya yoki odam uchun ishlashni anglatadi. Bu gap taklifga rozilik bildirmaydi.' },
        ] },
      { id: 'uchrashuv', label: 'SUHBATDA QO‘LLANG', prompt: 'Suhbatni tabiiy davom ettiring.',
        context: 'Soat oltida uchrashish sizga qulay.', answer: 2,
        dialogue: [{ speaker: 'Alex', text: 'Shall we meet at six?' }, { speaker: 'Siz', text: '…' }],
        choices: [
          { text: 'Sure, I am working at six.', explanation: 'Bu “soat oltida ishlayapman” degani. Rozilik o‘rniga ish jadvalingizni aytyapsiz, suhbat noto‘g‘ri yo‘nalishga ketadi.' },
          { text: 'Sure, six works me.', explanation: 'Ko‘p o‘rganuvchilar “works”dan keyin “for”ni tushirib qoldiradi. To‘g‘risi: “Six works for me.” yoki “That works for me.”' },
          { text: 'Sure, that works for me.', explanation: '“Sure” do‘stona rozilik bildiradi. “That works for me” esa taklif qilingan vaqt sizga mosligini aniq aytadi. Eng tabiiy javob.' },
        ] },
      { id: 'ertaga-qulaymi', label: 'ENDI SIZ SO‘RANG', prompt: '«Ertaga sizga qulaymi?» deb so‘rang.',
        context: '“Works for me”ni bildingiz. Endi vaqt boshqa odamga mosligini so‘rab ko‘ring.', answer: 1,
        choices: [
          { text: 'Do tomorrow work for you?', explanation: 'Yaqin, lekin noto‘g‘ri. “Tomorrow” bitta vaqt bo‘lgani uchun yordamchi fe’l “does” bo‘ladi.' },
          { text: 'Does tomorrow work for you?', explanation: 'To‘g‘ri! “Does … work for you?” — vaqt yoki taklif suhbatdoshingizga mosligini so‘rashning tabiiy usuli.' },
          { text: 'Are you working tomorrow?', explanation: 'Bu “Ertaga ishlaysizmi?” degan boshqa savol. Taklif mosligini so‘ramaysiz; “Does tomorrow work for you?” deng.' },
        ] },
      { id: 'rad-etish', label: 'MUQOBIL TAKLIF BERING', prompt: 'Vaqt mos kelmasa, muloyim rad eting va o‘zingiz taklif qiling.',
        context: 'Alex juma kuni uchrashishni taklif qildi. Sizga juma kuni mos kelmaydi, shanba kuni qulay.', answer: 2,
        choices: [
          { text: 'That doesn’t work with me. Saturday is fine?', explanation: '“Work with me” hamkorlik yoki birga ishlashni anglatadi. Vaqt mosligi uchun “work for me” deyiladi.' },
          { text: 'That is not good for me. Let’s meet Saturday.', explanation: 'Grammatik jihatdan to‘g‘ri, lekin rejani yomon deb baholaydi va noqulay eshitiladi. Odatda “doesn’t work for me” deyiladi.' },
          { text: 'That doesn’t work for me. Does Saturday work for you?', explanation: 'Aynan shunday: “doesn’t work for me” bilan rad etasiz, “Does Saturday work for you?” bilan muqobil taklif berasiz. Yumshoq va tabiiy.' },
        ] },
    ],
  },
  {
    id: 'mehmonxonada', number: '02', category: 'HAYOTIY VAZIYAT',
    title: 'Mehmonxonada ilk suhbat.', description: 'Band qilingan xonaga joylashishni mashq qiling.',
    minutes: '3 daqiqa', color: 'blue', takeaway: 'I have a reservation under Ali Karimov.', translation: 'Ali Karimov nomiga xona band qilganman.',
    rule: {
      title: '“Reservation under …” va muloyim so‘rov',
      body: 'Bronni “I have a reservation under (ism)” deb aytasiz: “under” bron qaysi nomga qilinganini ko‘rsatadi. Iltimos so‘raganda “Could I …, please?” tuzilmasi muloyim eshitiladi. Xizmat vaqtini so‘rash uchun esa “What time is …?” yoki “How long will it take?” ishlating.',
      examples: [
        { en: 'I have a reservation under Ali Karimov.', uz: 'Ali Karimov nomiga xona band qilganman.' },
        { en: 'Could I check in early, please?', uz: 'Iltimos, ertaroq joylashsam bo‘ladimi?' },
        { en: 'What time is check-out?', uz: 'Xonani soat nechada bo‘shatish kerak?' },
      ],
    },
    recap: [
      '“Under + ism” — bron kimning nomiga ekanini bildiradi.',
      '“Could I …, please?” — muloyim so‘rov. “What time is check-out?” — chiqish vaqti.',
      'Kutish vaqti: “How long will it take?” Nonushta bormi: “Is breakfast included?”',
    ],
    steps: [
      { id: 'bron', label: 'SUHBATNI BOSHLANG', prompt: 'Resepsionistga nima deysiz?', context: 'Siz Ali Karimovsiz. Xonani oldindan band qilgansiz.', answer: 1,
        dialogue: [{ speaker: 'Receptionist', text: 'Good evening. How can I help you?' }],
        choices: [
          { text: 'Hi, I want to check out.', explanation: '“Check out” — mehmonxonadan chiqib ketish. Siz hozir kelgansiz, shuning uchun “check in” kerak.' },
          { text: 'Hi, I have a reservation under Ali Karimov.', explanation: 'Zo‘r boshlanish. “I have a reservation” — bronim bor. “Under Ali Karimov” — bron shu nomga rasmiylashtirilgan.' },
          { text: 'Hi, I reserved a table for two.', explanation: '“A table for two” restorandagi ikki kishilik stol. Mehmonxona uchun “a reservation” yoki “a room” ishlating.' },
        ] },
      { id: 'erta-joylashish', label: 'MULOYIM SO‘RANG', prompt: 'Ertaroq joylashishni qanday so‘raysiz?', context: 'Siz erta yetib keldingiz. Xona tayyorligini muloyim so‘rang.', answer: 2,
        dialogue: [{ speaker: 'Receptionist', text: 'Your reservation is for two nights.' }, { speaker: 'Siz', text: '…' }],
        choices: [
          { text: 'Give me my room now.', explanation: 'Tushunarli bo‘lsa ham, buyruq kabi eshitiladi. Muloyim so‘rash uchun “Could I …, please?” ishlating.' },
          { text: 'Could I check out early, please?', explanation: 'Muloyim tuzilma to‘g‘ri, lekin “check out” — chiqib ketish. Erta joylashish uchun “check in early” deng.' },
          { text: 'Could I check in early, please?', explanation: 'To‘g‘ri! “Could I …, please?” — muloyim so‘rov. “Check in early” — belgilangan vaqtdan ertaroq joylashish.' },
        ] },
      { id: 'kutish', label: 'KUTISH VAQTINI BILING', prompt: 'Xona hali tayyor emas. Necha vaqt kutishingizni so‘rang.', context: 'Resepsionist xona tayyor emasligini aytdi. Muloyim holda kutish vaqtini so‘rang.', answer: 2,
        dialogue: [{ speaker: 'Receptionist', text: "I'm sorry, room 204 is not ready yet." }, { speaker: 'Siz', text: '…' }],
        choices: [
          { text: 'How much is the room now?', explanation: 'Bu xona narxini so‘raydi. Kutish vaqtini so‘rash uchun “How long will it take?” deng.' },
          { text: 'Why is the room not ready?', explanation: 'Grammatika to‘g‘ri, lekin ayblovchi ohangda eshitiladi. Avval kutish vaqtini so‘rab, muloyim bo‘ling.' },
          { text: 'How long will it take?', explanation: 'To‘g‘ri! “How long will it take?” — “Bu necha vaqt oladi?” Kutish muddatini bilib olishning tabiiy savoli.' },
        ] },
      { id: 'chiqish-vaqti', label: 'MUHIM SAVOL', prompt: 'Chiqish vaqtini bilib oling.', context: 'Kalitni oldingiz. Ketishdan oldin qaysi vaqtda xonani bo‘shatish kerakligini so‘rang.', answer: 1,
        dialogue: [{ speaker: 'Receptionist', text: "Here is your key. You're in room 204." }, { speaker: 'Siz', text: '…' }],
        choices: [
          { text: 'Where is the check-out?', explanation: '“Where” joyni so‘raydi. Sizga vaqt kerak, shuning uchun “What time” bilan boshlang.' },
          { text: 'Thank you. What time is check-out?', explanation: 'Ajoyib! “What time is check-out?” — “Xonani soat nechada bo‘shatish kerak?” Javob, masalan: “Check-out is at eleven.”' },
          { text: 'Thank you. What time is check-in?', explanation: '“Check-in” — kirish vaqti, siz esa chiqish vaqtini so‘rayapsiz. Chiqish uchun “What time is check-out?” deng.' },
        ] },
      { id: 'nonushta', label: 'QO‘SHIMCHA SAVOL', prompt: 'Nonushta narxga kiritilganmi, shuni bilib oling.', context: 'Resepsionist nonushta vaqtini aytdi. Endi nonushta bron narxiga kiritilganmi, muloyim so‘rang.', answer: 1,
        dialogue: [{ speaker: 'Receptionist', text: 'Breakfast is served from seven to ten in the restaurant.' }, { speaker: 'Siz', text: '…' }],
        choices: [
          { text: 'Breakfast includes me, please?', explanation: '“Includes me” — “meni o‘z ichiga oladi” degan g‘alati ma’no beradi. To‘g‘risi: “Is breakfast included?”' },
          { text: 'Could I ask if breakfast is included, please?', explanation: 'To‘g‘ri! “Could I ask if …, please?” muloyim so‘rov. “Is breakfast included?” — nonushta narxga kiradimi, degan savol.' },
          { text: 'Could I include breakfast, please?', explanation: 'Bu “nonushtani qo‘shib qo‘ying” degan buyurtma ma’nosini beradi. Narx ichida bormi-yo‘qmi, bilish uchun “Could I ask if breakfast is included?” deng.' },
        ] },
    ],
  },
  {
    id: 'kuchliroq-javob', number: '03', category: 'IELTS UCHUN ILK QADAM',
    title: 'Oddiy javobdan — aniq fikrga.', description: 'Fikr, sabab va misol bilan javobingizni boyiting.',
    minutes: '3 daqiqa', color: 'sage', takeaway: 'I enjoy reading because it helps me unwind. For example, I read a novel before bed.',
    translation: 'Kitob o‘qishni yoqtiraman, chunki bu menga dam olishga yordam beradi. Masalan, uxlashdan oldin roman o‘qiyman.',
    rule: {
      title: 'Fikr → sabab → misol',
      body: 'IELTS Speaking va Writing javoblarida qisqa “Yes” o‘zi yetarli emas: avval fikringizni aniq ayting. “Because” bilan sababni, “For example” bilan aniq misolni qo‘shing. Bog‘lovchilar mantiqiy bog‘lanishni ko‘rsatadi, lekin ularning o‘zi ma’no yaratmaydi.',
      examples: [
        { en: 'Yes, I really enjoy cooking.', uz: 'Ha, men ovqat pishirishni chindan yoqtiraman.' },
        { en: 'I enjoy reading because it helps me unwind.', uz: 'Kitob o‘qishni yoqtiraman, chunki bu dam olishga yordam beradi.' },
        { en: 'For example, I read a novel before bed.', uz: 'Masalan, uxlashdan oldin roman o‘qiyman.' },
      ],
    },
    recap: [
      'Fikr → sabab → misol. Shu tartib javobni aniqroq qiladi.',
      'Javobni avval to‘g‘ridan-to‘g‘ri fikr bilan boshlang: “Yes, I really enjoy …”.',
      'Murakkab so‘zlar sonidan ko‘ra ma’no va mantiq muhim. Bu mashq IELTS bandini baholamaydi.',
    ],
    steps: [
      { id: 'fikr-bilan', label: 'AVAL FIKR', prompt: 'Savolga birinchi bo‘lib qanday javob berasiz?', context: 'Savol: “Do you like watching films?” Avval aniq fikr bilan boshlang, sabab keyin keladi.', answer: 2,
        choices: [
          { text: 'Hmm, that is a difficult question.', explanation: 'Javobni kechiktiradi va hech qanday fikr bermaydi. IELTS’da bunday kirish javobni zaiflashtiradi.' },
          { text: 'Films are films.', explanation: 'Gap mantiqan bo‘sh: fikr yo‘q, shunchaki savolni qaytaryapsiz. Ochiq javob uchun o‘z munosabatingizni ayting.' },
          { text: 'Yes, I really enjoy watching films.', explanation: 'To‘g‘ri: aniq fikr birinchi gapda. “Yes” va “I really enjoy …” bilan boshlasangiz, keyingi gapda sabab qo‘shish oson bo‘ladi.' },
        ] },
      { id: 'sabab', label: 'SABAB QO‘SHING', prompt: '“I like reading.” Javobni qanday boyitamiz?', context: 'Savol: “What do you like doing in your free time?” Fikrga tushunarli sabab qo‘shing.', answer: 1,
        choices: [
          { text: 'I like reading. Reading is nice.', explanation: 'Ikkinchi gap birinchi fikrni deyarli takrorlayapti. Nega o‘qishni yoqtirishingizni ayting.' },
          { text: 'I enjoy reading because it helps me unwind.', explanation: '“Because” aniq sababni bog‘laydi. “Unwind” — dam olib, taranglikdan chiqish. Fikr endi tushunarliroq va to‘liqroq.' },
          { text: 'I like reading because reading.', explanation: '“Because”dan keyin sababni ifodalovchi to‘liq fikr kerak: masalan, “it helps me unwind”.' },
        ] },
      { id: 'misol', label: 'MISOL BILAN OCHING', prompt: 'Qaysi misol javobni yaxshiroq ochadi?', context: '“I enjoy reading because it helps me unwind.” Endi shaxsiy odatingizdan bir misol keltiring.', answer: 2,
        choices: [
          { text: 'For example, everyone in the world reads books.', explanation: 'Bu juda umumiy da’vo. Shaxsiy savolda o‘z odatingizdan aniq misol keltirish foydaliroq.' },
          { text: 'For example, I also like football.', explanation: 'Bu yangi mavzu. Misol kitob o‘qish va dam olish haqidagi fikringizni ochib bersin.' },
          { text: 'For example, I read a novel before bed.', explanation: 'Aniq va mavzuga mos! Qachon va nima o‘qishingizni aytib, oldingi fikrga hayotiy misol berdingiz.' },
        ] },
      { id: 'yangi-mavzu', label: 'TAMOYILNI QO‘LLANG', prompt: 'Endi boshqa savol: “Do you enjoy cooking?”', context: 'Yodlangan gapni emas, o‘rgangan tartibni qo‘llang: fikr → sabab → misol.', answer: 2,
        choices: [
          { text: 'Cooking is very, very, very good.', explanation: '“Very”ni ko‘paytirish yangi ma’no qo‘shmaydi. Sabab va bitta aniq misol javobni boyitadi.' },
          { text: 'Yes. Furthermore. Nevertheless. Consequently.', explanation: 'Bog‘lovchilar o‘zlari ma’no yaratmaydi. Ular orasida mantiqan bog‘langan, to‘liq fikrlar bo‘lishi kerak.' },
          { text: 'Yes, because it helps me relax. For example, I make soup on Sundays.', explanation: 'Aynan kerakli tartib: fikr (“Yes”), sabab (“helps me relax”), aniq misol (“soup on Sundays”). Bu usulni boshqa mavzularda ham qo‘llang.' },
        ] },
    ],
  },
  BROKER_LESSON,
]

export function guestLesson(id: string | undefined) { return GUEST_LESSONS.find(lesson => lesson.id === id) }
