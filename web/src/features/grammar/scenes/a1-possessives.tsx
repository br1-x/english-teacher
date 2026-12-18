import './css/d1.css';

export default function Scene() {
  return (
    <figure className="gscene gs-a1-possessives">
      <svg viewBox="0 0 320 200" role="img" aria-label="Possession with apostrophe s: Ali’s bag. Question word whose: Whose bag is this?">
        <g className="gs-a1-possessives-show" style={{ animationDelay: '0s' }}>
          <rect x="20" y="58" width="70" height="40" rx="20" fill="#1f2c33" stroke="#37464f" />
          <text x="55" y="78" textAnchor="middle" dominantBaseline="middle" fontSize="18" fill="#f1f7fb">Ali</text>
        </g>
        <g className="gs-a1-possessives-show" style={{ animationDelay: '0.8s' }}>
          <text x="108" y="80" textAnchor="middle" dominantBaseline="middle" fontSize="24" fontWeight="700" fill="#ffb020">’s</text>
        </g>
        <g className="gs-a1-possessives-show" style={{ animationDelay: '1.6s' }}>
          <rect x="138" y="58" width="80" height="40" rx="20" fill="#1f2c33" stroke="#58cc02" strokeWidth="2" />
          <text x="178" y="78" textAnchor="middle" dominantBaseline="middle" fontSize="18" fill="#f1f7fb">bag</text>
        </g>
        <g className="gs-a1-possessives-show" style={{ animationDelay: '3.2s' }}>
          <text x="160" y="148" textAnchor="middle" fontSize="18" fill="#f1f7fb">Whose bag is this?</text>
        </g>
        <text x="160" y="184" textAnchor="middle" fontSize="14" fill="#8aa0ab">’s — egalik · whose — kimniki?</text>
      </svg>
      <figcaption className="sr-only">
        Egalikni ’s bilan ko‘rsatamiz: Ali’s bag. Kimniki? savoli whose bilan so‘raladi: Whose bag is this?
      </figcaption>
    </figure>
  );
}
