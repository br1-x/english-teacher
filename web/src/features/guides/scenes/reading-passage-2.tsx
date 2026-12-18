import './css/guides.css'

const paragraphs = ['A', 'B', 'C', 'D']

export default function Scene() {
  return (
    <figure className="gscene gs-reading-passage-2">
      <svg viewBox="0 0 320 180" role="img" aria-label="Matching headings to paragraphs A to D. Sarlavhalarni paragraflarga moslash">
        <rect x="12" y="12" width="296" height="158" rx="14" fill="#1f2c33" stroke="#37464f" strokeWidth="2" />
        {paragraphs.map((letter, i) => (
          <g key={letter}>
            <rect
              x="24"
              y={44 + i * 32}
              width="150"
              height="26"
              rx="8"
              fill="#17222a"
              stroke={letter === 'B' ? '#58cc02' : '#37464f'}
              strokeWidth="2"
              className={letter === 'B' ? 'gs-reading-passage-2-para' : undefined}
            />
            <text x="36" y={62 + i * 32} fill="#f1f7fb" fontSize={14} fontWeight={700}>Paragraph {letter}</text>
          </g>
        ))}
        <g className="gs-reading-passage-2-chip">
          <rect x="196" y="76" width="104" height="26" rx="13" fill="#58cc02" />
          <text x="248" y="94" textAnchor="middle" fill="#0b1a10" fontSize={14} fontWeight={800}>Heading</text>
        </g>
        <text x="160" y="172" textAnchor="middle" fill="#8aa0ab" fontSize={14} fontWeight={700}>one heading, one paragraph</text>
      </svg>
      <figcaption className="sr-only">
        Animatsiya: sarlavha yuqoridan tushib B paragrafiga mos keladi va B paragraf yashil rangga kiradi.
      </figcaption>
    </figure>
  )
}
