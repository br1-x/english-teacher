import { PlayHub, type PlayHubItem } from '../shared/PlayHub.tsx'

const ITEMS: PlayHubItem[] = [
  {
    path: '/practise/mock',
    label: 'Mock test',
    short: 'Toʼliq imtihon, band hisoboti',
    hint: 'Listening, Reading va Writing ketma-ket, haqiqiy vaqt bilan — oxirida band hisoboti',
    emoji: '🎯',
    color: '#1cb0f6',
    edge: '#1899d6',
    badge: 'IELTS',
  },
  {
    path: '/game',
    label: '60 soniya',
    short: 'Tezkor soʼz oʼyini',
    hint: 'Oʼz soʼzlaringiz bilan tezkor oʼyin: combo, rekord va XP',
    emoji: '⏱️',
    color: '#ff9600',
    edge: '#cd7900',
  },
  {
    path: '/game/duels',
    label: 'Duel',
    short: 'Doʼstingizni chaqiring',
    hint: 'Doʼstingizni 60 soniyalik bellashuvga chaqiring — bir xil soʼzlar, gʼolib XP oladi',
    emoji: '⚔️',
    color: '#ff4b4b',
    edge: '#d33131',
  },
  {
    path: '/grammar-test',
    label: 'Grammar test',
    short: 'Darajangizga mos savollar',
    hint: 'Darajangizga mos 5–20 ta savol, natijalari saqlanadi',
    emoji: '🧩',
    color: '#58cc02',
    edge: '#46a302',
  },
  {
    path: '/listening',
    label: 'Listening',
    short: 'Cambridge testlari',
    hint: 'Audio eshitib savollarga javob bering, transcript bilan tahlil qiling',
    emoji: '🎧',
    color: '#ce82ff',
    edge: '#a568cc',
  },
  {
    path: '/reading',
    label: 'Reading',
    short: 'Matn va savollar',
    hint: 'Matn oʼqib tushunish, soʼz maʼnosi, True/False/Not Given',
    emoji: '📖',
    color: '#00cd9c',
    edge: '#00a57d',
  },
  {
    path: '/writing',
    label: 'Writing',
    short: 'AI baholaydi',
    hint: 'Task 1 grafik tahlili, Task 2 esse yozish va AI baholash',
    emoji: '✍️',
    color: '#2b70c9',
    edge: '#1f5aa3',
  },
  {
    path: '/mistakes',
    label: 'Xatolar daftari',
    short: 'Xatolarni qayta yeching',
    hint: 'Xato qilgan savollaringizni qayta yeching — 2 marta toʼgʼri javobdan soʼng daftardan chiqadi',
    emoji: '🧠',
    color: '#ff86d0',
    edge: '#d96bb0',
  },
]

export function PractiseHubPage() {
  return <PlayHub eyebrow="Amaliyot maydoni" title="Mashqlar" mood="thinking" items={ITEMS}
    bubble={<><b className="font-black text-mist-50">Koʼnikma — muntazam mashq bilan!</b><br /><span className="text-mist-400">Mock test bilan darajangizni tekshirib koʼring.</span></>} />
}
