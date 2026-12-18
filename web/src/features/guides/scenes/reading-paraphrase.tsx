import './css/guides.css'

const pairs = [
  { y: 54, question: 'big', passage: 'large', delay: '0s' },
  { y: 118, question: 'buy', passage: 'purchase', delay: '1.2s' },
]

export default function Scene() {
  return (
    <figure className="gscene gs-reading-paraphrase">
      <svg viewBox="0 0 320 180" role="img" aria-label="Question words linked to their synonyms in the passage. Savol soʼzi va matndagi sinonim">
        <rect x="12" y="12" width="296" height="158" rx="14" fill="#1f2c33" stroke="#37464f" strokeWidth="2" />
        {pairs.map(pair => (
          <g key={pair.question}>
            <rect x="24" y={pair.y - 14} width="88" height="28" rx="14" fill="#17222a" stroke="#ffb020" strokeWidth="2" />
            <text x="68" y={pair.y + 5} textAnchor="middle" fill="#ffb020" fontSize={14} fontWeight={700}>{pair.question}</text>
            <rect x="208" y={pair.y - 14} width="88" height="28" rx="14" fill="#17222a" stroke="#58cc02" strokeWidth="2" />
            <text x="252" y={pair.y + 5} textAnchor="middle" fill="#58cc02" fontSize={14} fontWeight={700}>{pair.passage}</text>
            <path
              d={`M112 ${pair.y}H208`}
              pathLength={100}
              fill="none"
              stroke="#f1f7fb"
              strokeWidth="3"
              strokeDashoffset={0}
              strokeLinecap="round"
              className="gs-reading-paraphrase-link"
              style={{ animationDelay: pair.delay }}
            />
          </g>
        ))}
        <text x="160" y="94" textAnchor="middle" fill="#8aa0ab" fontSize={14} fontWeight={700}>same meaning</text>
        <text x="160" y="160" textAnchor="middle" fill="#8aa0ab" fontSize={14} fontWeight={700}>the words change, the idea stays</text>
      </svg>
      <figcaption className="sr-only">
        Animatsiya: savoldagi soʼz va matndagi sinonim chiziq bilan bogʼlanadi (big va large, buy va purchase).
      </figcaption>
    </figure>
  )
}
