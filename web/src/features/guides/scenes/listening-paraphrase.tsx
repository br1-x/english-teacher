import './css/guides.css'

export default function Scene() {
  return (
    <figure className="gscene gs-listening-paraphrase">
      <svg viewBox="0 0 320 180" role="img" aria-label="A word in the question and a different word in the audio weigh the same. Bir xil maʼno, boshqa soʼz">
        <rect x="16" y="12" width="288" height="158" rx="14" fill="#1f2c33" stroke="#37464f" strokeWidth="2" />
        <polygon points="160,80 146,140 174,140" fill="#37464f" />
        <rect x="120" y="144" width="80" height="8" rx="4" fill="#37464f" />
        <g className="gs-listening-paraphrase-beam">
          <path d="M70 80H250" stroke="#8aa0ab" strokeWidth="5" strokeLinecap="round" />
          <circle cx="160" cy="80" r="5" fill="#f1f7fb" />
          <path d="M70 80V112M250 80V112" stroke="#8aa0ab" strokeWidth="2" />
          <rect x="20" y="112" width="100" height="30" rx="9" fill="#17222a" stroke="#ffb020" strokeWidth="2" />
          <text x="70" y="132" textAnchor="middle" fill="#ffb020" fontSize={14} fontWeight={700}>cheap</text>
          <rect x="195" y="112" width="110" height="30" rx="9" fill="#17222a" stroke="#58cc02" strokeWidth="2" />
          <text x="250" y="132" textAnchor="middle" fill="#58cc02" fontSize={14} fontWeight={700}>inexpensive</text>
        </g>
        <text x="160" y="32" textAnchor="middle" fill="#8aa0ab" fontSize={14} fontWeight={700} className="gs-listening-paraphrase-tag">same meaning</text>
      </svg>
      <figcaption className="sr-only">
        Animatsiya: savoldagi soʼz va audiodagi sinonim tarozida muvozanatga keladi, maʼno bir xilligi koʼrsatiladi.
      </figcaption>
    </figure>
  )
}
