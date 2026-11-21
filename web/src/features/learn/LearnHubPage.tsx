import { PlayHub, type PlayHubItem } from '../shared/PlayHub.tsx'

const ITEMS: PlayHubItem[] = [
  {
    path: '/grammar',
    label: 'Grammar yoʼli',
    short: 'A1 dan C1 gacha bosqichma-bosqich',
    hint: 'Zamonlar, artikl, olmoshlar va passive — yoʼl boʼylab har kuni bitta dars, toj va mukofotlar bilan',
    emoji: '🧩',
    color: '#58cc02',
    edge: '#46a302',
    badge: 'Asosiy',
  },
  {
    path: '/tutor',
    label: 'Repetitor',
    short: 'AI bilan suhbat',
    hint: 'AI bilan inglizcha suhbat qiling, savollar bering, tushuntirish soʼraning',
    emoji: '🤖',
    color: '#ce82ff',
    edge: '#a568cc',
  },
  {
    path: '/vocabulary',
    label: 'Vocabulary',
    short: 'Kunlik soʼzlar va takrorlash',
    hint: 'Kunlik yangi soʼz, rasm orqali yodlash, spaced repetition takrorlash va IELTS mavzulari',
    emoji: '🔤',
    color: '#ff9600',
    edge: '#cd7900',
  },
  {
    path: '/grammar/handbook',
    label: 'Qoidalar kitobi',
    short: 'Internetsiz ham ochiladi',
    hint: 'A1 dan C1 gacha barcha grammatika qoidalari: formula, misollar, xatolar. Internetsiz ham ochiladi',
    emoji: '📖',
    color: '#00cd9c',
    edge: '#00a57d',
  },
  {
    path: '/learn/listening',
    label: 'Listening',
    short: 'Section 1–4 sirlari',
    hint: 'Section 1–4 qanday tuzilgan, harflar talaffuzi, sinonimlar va ball jadvali',
    emoji: '🎧',
    color: '#1cb0f6',
    edge: '#1899d6',
  },
  {
    path: '/learn/reading',
    label: 'Reading',
    short: 'Passage 1–3, savol turlari',
    hint: 'Passage 1–3, 11 xil savol turi, False va Not Given farqi, skimming, vaqt rejasi',
    emoji: '📰',
    color: '#ff4b4b',
    edge: '#d33131',
  },
  {
    path: '/learn/writing',
    label: 'Writing',
    short: 'Task 1 va Task 2',
    hint: 'Task 1 diagramma va Task 2 essay tuzilmasi, baholash mezonlari, tayyor iboralar',
    emoji: '✍️',
    color: '#2b70c9',
    edge: '#1f5aa3',
  },
]

export function LearnHubPage() {
  return <PlayHub eyebrow="Oʼz surʼatingizda" title="Oʼrganish" mood="happy" items={ITEMS}
    bubble={<><b className="font-black text-mist-50">Bugun nimani oʼrganamiz?</b><br /><span className="text-mist-400">Grammar yoʼlidan boshlash eng yaxshi tanlov!</span></>} />
}
