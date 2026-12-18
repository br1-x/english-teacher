import './css/d2.css';

export default function Scene() {
  return (
    <figure className="gscene gs-b1-question-tags">
      <svg viewBox="0 0 360 200" role="img" aria-label="Statement with a tag at the end, which changes from negative to positive when the statement is negative">
        <rect x="2" y="2" width="356" height="196" rx="16" fill="#1f2c33" stroke="#37464f" />
        <g className="gs-b1-question-tags-g1">
        <rect x="24" y="66" width="184" height="50" rx="10" fill="#37464f" />
        <text x="116" y="97" textAnchor="middle" fontSize="17" fontWeight="700" fill="#f1f7fb">You are tired,</text>
        <rect x="218" y="66" width="118" height="50" rx="10" fill="#58cc02" />
        <text x="277" y="97" textAnchor="middle" fontSize="17" fontWeight="700" fill="#0f1a1e">aren’t you?</text>
        </g>
        <g className="gs-b1-question-tags-g2">
        <rect x="24" y="66" width="184" height="50" rx="10" fill="#37464f" />
        <text x="116" y="97" textAnchor="middle" fontSize="17" fontWeight="700" fill="#f1f7fb">You aren’t tired,</text>
        <rect x="218" y="66" width="118" height="50" rx="10" fill="#ffb020" />
        <text x="277" y="97" textAnchor="middle" fontSize="17" fontWeight="700" fill="#0f1a1e">are you?</text>
        </g>
        <text x="180" y="150" textAnchor="middle" fontSize="16" fontWeight="700" fill="#f1f7fb">Musbat → manfiy tag, manfiy → musbat tag</text>
        <text x="180" y="176" textAnchor="middle" fontSize="15" fill="#8aa0ab">Tag ega va yordamchi fe’lga mos keladi</text>
      </svg>
      <figcaption className="sr-only">Question tag gap oxiriga qo‘shiladi: musbat gapga manfiy tag, manfiy gapga musbat tag.</figcaption>
    </figure>
  );
}
