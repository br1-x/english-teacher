import { PlayHub, type PlayHubItem } from '../shared/PlayHub.tsx'

export const PRACTISE_ITEMS: PlayHubItem[] = [
  {
    path: '/practise/mock',
    label: 'Mock test',
    short: 'Toʼliq imtihon, band hisoboti',
    hint: 'Listening, Reading va Writing ketma-ket, haqiqiy vaqt bilan — oxirida band hisoboti',
    emoji: '🎯',
    color: '#137cae',
    edge: '#0e6087',
    badge: 'IELTS',
  },
  {
    path: '/game',
    label: '60 soniya',
    short: 'Tezkor soʼz oʼyini',
    hint: 'Oʼz soʼzlaringiz bilan tezkor oʼyin: combo, rekord va XP',
    emoji: '⏱️',
    color: '#aa6400',
    edge: '#844e00',
  },
  {
    path: '/game/duels',
    label: 'Duel',
    short: 'Doʼstingizni chaqiring',
    hint: 'Doʼstingizni 60 soniyalik bellashuvga chaqiring — bir xil soʼzlar, gʼolib XP oladi',
    emoji: '⚔️',
    color: '#d33e3e',
    edge: '#a43030',
  },
  {
    path: '/grammar-test',
    label: 'Grammar test',
    short: 'Darajangizga mos savollar',
    hint: 'Darajangizga mos 5–20 ta savol, natijalari saqlanadi',
    emoji: '🧩',
    color: '#398401',
    edge: '#2c6600',
  },
  {
    path: '/listening',
    label: 'Listening',
    short: 'Cambridge testlari',
    hint: 'Audio eshitib savollarga javob bering, transcript bilan tahlil qiling',
    emoji: '🎧',
    color: '#945db7',
    edge: '#73488e',
  },
  {
    path: '/reading',
    label: 'Reading',
    short: 'Matn va savollar',
    hint: 'Matn oʼqib tushunish, soʼz maʼnosi, True/False/Not Given',
    emoji: '📖',
    color: '#008565',
    edge: '#00674e',
  },
  {
    path: '/writing',
    label: 'Writing',
    short: 'AI baholaydi',
    hint: 'Task 1 grafik tahlili, Task 2 esse yozish va AI baholash',
    emoji: '✍️',
    color: '#2b70c9',
    edge: '#21579c',
  },
  {
    path: '/mistakes',
    label: 'Xatolar daftari',
    short: 'Xatolarni qayta yeching',
    hint: 'Xato qilgan savollaringizni qayta yeching — 2 marta toʼgʼri javobdan soʼng daftardan chiqadi',
    emoji: '🧠',
    color: '#aa598b',
    edge: '#84456c',
  },
]

export function PractiseHubPage() {
  return <PlayHub eyebrow="Amaliyot maydoni" title="Mashqlar" mood="thinking" items={PRACTISE_ITEMS}
    bubble={<><b className="font-black text-mist-50">Koʼnikma — muntazam mashq bilan!</b><br /><span className="text-mist-400">Mock test bilan darajangizni tekshirib koʼring.</span></>} />
}
