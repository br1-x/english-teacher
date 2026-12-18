import type { GuestLesson } from './lessons.ts'

export const BROKER_PARTS = [
  { label: '1. Tasdiqlangan holat', answer: 1, choices: [
    { text: 'The truck broke down.', explanation: 'Nosozlik sababi berilmagan. Kechikish sababini o‘zingizdan qo‘shmang.' },
    { text: 'The truck is delayed.', explanation: 'Ma’lum fakt shu: mashina kechikyapti. Sabab noma’lum bo‘lsa, uni taxmin qilib yozmang.' },
    { text: 'The receiver has rescheduled us.', explanation: 'Receiver yangi vaqtni tasdiqlamagan. “Rescheduled” deb yozish yolg‘on tasdiq bo‘ladi.' },
  ] },
  { label: '2. Hozirgi ETA', answer: 0, choices: [
    { text: "We don't have a confirmed ETA yet.", explanation: 'Hozir yetib kelishning tasdiqlangan taxmini yo‘q. Eski 2:40 pm CT taxminini qayta va’da qilmang.' },
    { text: 'We will arrive at 2:40 pm CT.', explanation: 'Yangi vaziyatda oldingi ETA bekor bo‘lgan. 2:40 da kelamiz deb aytish mumkin emas.' },
    { text: 'Our new appointment is at 3:15 pm CT.', explanation: '3:15 — navbatdagi xabar vaqti, appointment emas. Yangi appointment tasdiqlanmagan.' },
  ] },
  { label: '3. Navbatdagi xabar', answer: 2, choices: [
    { text: 'We will be there by 3:15 pm CT.', explanation: 'Bu yetib borish va’dasi. Vaziyatda 3:15 pm CT faqat navbatdagi xabar yuborish vaqti.' },
    { text: 'Please wait for our update.', explanation: 'Aniq qachon xabar berishingiz aytilmagan. Kelishilgan 3:15 pm CT vaqtini ko‘rsating.' },
    { text: "I'll send the next update by 3:15 pm CT.", explanation: 'Aniq va bajarilishi mumkin bo‘lgan keyingi qadam: 3:15 pm CT gacha yangilik yuborasiz. Bu kelish vaqti yoki yangi appointment emas.' },
  ] },
]

export function brokerUpdate(picks: (number | null)[]): string | null {
  if (picks.length !== BROKER_PARTS.length || !BROKER_PARTS.every((part, index) => picks[index] === part.answer)) return null
  return BROKER_PARTS.map(part => part.choices[part.answer]!.text).join(' ')
}
export const BROKER_UPDATE = brokerUpdate(BROKER_PARTS.map(part => part.answer))!

export const BROKER_LESSON: GuestLesson = {
  id: 'ish-uchun-ingliz-tili', number: '04', category: 'ISH UCHUN INGLIZ TILI', color: 'blue', minutes: '3 daqiqa',
  title: 'Brokerga aniq yangilik bering.', description: 'ETA, appointment va keyingi xabarni adashtirmang.',
  takeaway: BROKER_UPDATE,
  translation: 'Mashina kechikyapti. Hozircha tasdiqlangan ETA yo‘q. Keyingi yangilikni 3:15 pm CT gacha yuboraman.',
  rule: {
    title: 'ETA — taxmin, appointment — kelishuv',
    body: 'ETA (estimated time of arrival) — mashina taxminan qachon yetib kelishini bildiradi va o‘zgarishi mumkin. Appointment — receiver bilan kelishilgan aniq qabul vaqti. Tasdiqlanmagan narsani fakt sifatida aytmang: “not confirmed” yoki “has not been confirmed yet” deb ayting.',
    examples: [
      { en: "Our latest ETA is 2:40 pm CT.", uz: 'Bizning so‘nggi ETA — 2:40 pm CT.' },
      { en: "Our appointment is at 2:00 pm CT.", uz: 'Bizning appointment — 2:00 pm CT da.' },
      { en: "A new appointment has not been confirmed.", uz: 'Yangi appointment hali tasdiqlanmagan.' },
    ],
  },
  recap: ['ETA — taxminiy yetib kelish vaqti; appointment — kelishilgan qabul vaqti. Biri o‘zgarsa, ikkinchisi avtomatik o‘zgarmaydi.', 'Vaqtlarni CT bilan yozing. Sabab, ETA yoki yangi appointment tasdiqlanmagan bo‘lsa, ularni o‘zingizdan qo‘shmang. Bu to‘qima o‘quv vaziyati.'],
  steps: [
    { id: 'aniq-update', label: 'FAKTNI TAXMINDAN AJRATING', prompt: 'Brokerga qaysi xabarni yuborasiz?',
      context: 'To‘qima vaziyat: appointment — 2:00 pm CT. Eng so‘nggi ETA — 2:40 pm CT. Receiver yangi appointmentni hali tasdiqlamagan. Kechikish sababi berilmagan.', answer: 1,
      choices: [
        { text: 'Our appointment has been moved to 2:40 pm CT.', explanation: '2:40 pm CT — faqat eng so‘nggi ETA. Yangi appointment tasdiqlanmagan; “has been moved” deb bo‘lmaydi.' },
        { text: "Our appointment is at 2:00 pm CT. Our latest ETA is 2:40 pm CT. A new appointment has not been confirmed. Could you confirm the receiver's availability?", explanation: 'Aniq: dastlabki appointment, eng so‘nggi taxminiy ETA va yangi appointment hali tasdiqlanmaganini alohida aytdingiz. Qabul imkoniyatini so‘radingiz, tasdiqni o‘zingizdan qo‘shmadingiz.' },
        { text: 'The truck broke down, but the receiver confirmed a 2:40 pm CT appointment.', explanation: 'Ikki fakt o‘ylab topilgan: nosozlik sababi ham, receiverning yangi appointment tasdig‘i ham berilmagan.' },
      ] },
    { id: 'eta-nedir', label: 'ATAMANI ANIQ BILING', prompt: 'ETA nima degani?',
      context: 'Brokerga yozishdan oldin “ETA” va “appointment” so‘zlarini aralashtirmang. Qaysi ta’rif to‘g‘ri?', answer: 0,
      choices: [
        { text: 'ETA means "estimated time of arrival".', explanation: 'To‘g‘ri: ETA — mashina taxminan yetib keladigan vaqt. U o‘zgarishi mumkin, shuning uchun “estimated” deyiladi.' },
        { text: 'ETA means "confirmed appointment time".', explanation: 'Bu appointmentning ta’rifi. ETA — taxmin, appointment — kelishilgan qabul vaqti. Ularni almashtirmang.' },
        { text: 'ETA means "the time the receiver closes".', explanation: 'Bu noto‘g‘ri ta’rif. Brokerlar ETA so‘zini yetib kelish taxmini uchun ishlatadi, qabul yopilish vaqti uchun emas.' },
      ] },
    { id: 'eta-nomalum', label: 'VAZIYAT O‘ZGARDI', prompt: 'Endi ETA tasdiqlanmagan. Nima deysiz?',
      context: 'Yangi xabar: oldingi 2:40 pm CT taxmini endi amal qilmaydi. Yangi ETA ham, yangi appointment ham tasdiqlanmagan. Kechikish sababi noma’lum. Keyingi check-in (yangilik berish) — 3:15 pm CT gacha.', answer: 0,
      choices: [
        { text: "We don't have a confirmed ETA yet. I'll send the next update by 3:15 pm CT.", explanation: 'To‘g‘ri: hozir noma’lum narsani ochiq aytdingiz, keyingi xabar vaqtini esa aniq ko‘rsatdingiz. 3:15 pm CT — kelish vaqti emas.' },
        { text: 'We are still arriving at 2:40 pm CT.', explanation: 'Oldingi ETA endi amal qilmaydi. Uni hali ham to‘g‘ri deb ko‘rsatish brokerga noto‘g‘ri ma’lumot beradi.' },
        { text: 'The receiver confirmed our appointment for 3:15 pm CT.', explanation: 'Hech qanday yangi appointment tasdiqlanmagan. 3:15 pm CT — faqat navbatdagi check-in vaqti.' },
      ] },
    { id: 'xabar-tuzing', label: 'XABARNI O‘ZINGIZ TUZING', prompt: 'Uch bo‘lakdan aniq update tuzing.',
      context: 'Mashina kechikyapti; sababi noma’lum. Hozir tasdiqlangan ETA yo‘q, yangi appointment ham yo‘q. Keyingi xabarni 3:15 pm CT gacha berasiz. Har bo‘lak uchun mos gapni tanlang.', answer: 0, builder: BROKER_PARTS,
      choices: [
        { text: BROKER_UPDATE, explanation: 'Tayyor: ma’lum holat + noma’lum ETA + aniq keyingi xabar vaqti. Ushbu tuzilmani ishdagi boshqa yangiliklarga moslab ishlatishingiz mumkin.' },
        { text: 'The receiver confirmed 3:15 pm CT.', explanation: 'Receiver buni tasdiqlamagan. Yangilik berish vaqtini appointment tasdig‘iga aylantirmang.' },
        { text: 'We will arrive at 2:40 pm CT.', explanation: 'Oldingi taxmin endi amal qilmaydi. Noma’lum ETA o‘rniga eskirgan vaqtni yozmang.' },
      ] },
  ],
}
