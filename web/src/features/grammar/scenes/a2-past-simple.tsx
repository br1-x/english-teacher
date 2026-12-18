import './css/d1.css';

export default function Scene() {
  return (
    <figure className="gscene gs-a2-past-simple">
      <svg viewBox="0 0 320 200" role="img" aria-label="Past simple: walk becomes walked with plus ed; go becomes went as an irregular verb. Arrows point back in time.">
        <text x="160" y="28" textAnchor="middle" fontSize="15" fill="#8aa0ab">yesterday — o‘tgan zamon</text>
        <g className="gs-a2-past-simple-show" style={{ animationDelay: '0s' }}>
          <rect x="18" y="50" width="84" height="36" rx="10" fill="#1f2c33" stroke="#37464f" />
          <text x="60" y="68" textAnchor="middle" dominantBaseline="middle" fontSize="17" fill="#f1f7fb">walk</text>
          <text x="122" y="68" textAnchor="middle" dominantBaseline="middle" fontSize="18" fill="#ffb020">←</text>
          <rect x="140" y="50" width="98" height="36" rx="10" fill="#1f2c33" stroke="#58cc02" strokeWidth="2" />
          <text x="189" y="68" textAnchor="middle" dominantBaseline="middle" fontSize="17" fontWeight="700" fill="#58cc02">walked</text>
          <rect x="252" y="54" width="54" height="28" rx="14" fill="#1f2c33" stroke="#ffb020" strokeWidth="2" />
          <text x="279" y="68" textAnchor="middle" dominantBaseline="middle" fontSize="14" fontWeight="700" fill="#ffb020">+ed</text>
        </g>
        <g className="gs-a2-past-simple-show" style={{ animationDelay: '2.4s' }}>
          <rect x="18" y="120" width="84" height="36" rx="10" fill="#1f2c33" stroke="#37464f" />
          <text x="60" y="138" textAnchor="middle" dominantBaseline="middle" fontSize="17" fill="#f1f7fb">go</text>
          <text x="122" y="138" textAnchor="middle" dominantBaseline="middle" fontSize="18" fill="#ffb020">←</text>
          <rect x="140" y="120" width="98" height="36" rx="10" fill="#1f2c33" stroke="#58cc02" strokeWidth="2" />
          <text x="189" y="138" textAnchor="middle" dominantBaseline="middle" fontSize="17" fontWeight="700" fill="#58cc02">went</text>
          <rect x="246" y="124" width="62" height="28" rx="14" fill="#1f2c33" stroke="#ffb020" strokeWidth="2" />
          <text x="277" y="138" textAnchor="middle" dominantBaseline="middle" fontSize="14" fontWeight="700" fill="#ffb020">irreg.</text>
        </g>
        <text x="160" y="184" textAnchor="middle" fontSize="14" fill="#8aa0ab">regular: -ed · irregular: shakli o‘zgaradi</text>
      </svg>
      <figcaption className="sr-only">
        Past Simple: regular fe’llarga -ed qo‘shiladi (walk → walked), irregular fe’llar shaklini o‘zgartiradi (go → went).
      </figcaption>
    </figure>
  );
}
