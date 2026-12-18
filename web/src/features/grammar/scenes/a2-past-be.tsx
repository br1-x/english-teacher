import './css/d1.css';

export default function Scene() {
  return (
    <figure className="gscene gs-a2-past-be">
      <svg viewBox="0 0 320 200" role="img" aria-label="Timeline: am, is, are sit now on the right; was and were sit in the past on the left.">
        <text x="160" y="34" textAnchor="middle" fontSize="14" fill="#8aa0ab">I am → I was · they are → they were</text>
        <line x1="24" y1="130" x2="296" y2="130" stroke="#37464f" strokeWidth="3" strokeLinecap="round" />
        <text x="81" y="160" textAnchor="middle" fontSize="14" fill="#8aa0ab">o‘tgan</text>
        <text x="251" y="160" textAnchor="middle" fontSize="14" fill="#8aa0ab">hozir</text>
        <g className="gs-a2-past-be-show" style={{ animationDelay: '0.6s' }}>
          <rect x="26" y="96" width="110" height="30" rx="15" fill="#1f2c33" stroke="#58cc02" strokeWidth="2" />
          <text x="81" y="111" textAnchor="middle" dominantBaseline="middle" fontSize="15" fontWeight="700" fill="#58cc02">was · were</text>
        </g>
        <rect x="196" y="96" width="110" height="30" rx="15" fill="#1f2c33" stroke="#37464f" strokeWidth="2" />
        <text x="251" y="111" textAnchor="middle" dominantBaseline="middle" fontSize="15" fill="#f1f7fb">am · is · are</text>
        <text x="160" y="190" textAnchor="middle" fontSize="14" fill="#8aa0ab">o‘tgan zamon: was (I, he, she, it), were (you, we, they)</text>
      </svg>
      <figcaption className="sr-only">
        Was va were o‘tgan zamonda am/is/are o‘rnida keladi: I was, they were.
      </figcaption>
    </figure>
  );
}
