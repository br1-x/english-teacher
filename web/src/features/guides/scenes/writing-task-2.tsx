import './css/guides.css'

const blocks = [
  { y: 22, label: 'Intro: opinion', fill: '#17222a', stroke: '#37464f', text: '#f1f7fb' },
  { y: 60, label: 'Body 1: reason', fill: '#17222a', stroke: '#37464f', text: '#f1f7fb' },
  { y: 98, label: 'Body 2: example', fill: '#17222a', stroke: '#37464f', text: '#f1f7fb' },
  { y: 136, label: 'Conclusion', fill: '#58cc02', stroke: '#58cc02', text: '#0b1a10' },
]

export default function Scene() {
  return (
    <figure className="gscene gs-writing-task-2">
      <svg viewBox="0 0 320 180" role="img" aria-label="An essay built block by block: introduction, two body paragraphs and a conclusion. Essay bloklar boʼyicha qurilmoqda">
        <rect x="12" y="8" width="296" height="164" rx="14" fill="#1f2c33" stroke="#37464f" strokeWidth="2" />
        {blocks.map((block, i) => (
          <g key={block.label} className="gs-writing-task-2-block" style={{ animationDelay: `${i * 0.8}s` }}>
            <rect x="40" y={block.y} width="240" height="30" rx="8" fill={block.fill} stroke={block.stroke} strokeWidth="2" />
            <text x="160" y={block.y + 20} textAnchor="middle" fill={block.text} fontSize={14} fontWeight={700}>{block.label}</text>
          </g>
        ))}
      </svg>
      <figcaption className="sr-only">
        Animatsiya: esse kirish, ikki asosiy paragraf va xulosa blok-blok qoʼshiladi, oxirgi blok yashil rangda.
      </figcaption>
    </figure>
  )
}
