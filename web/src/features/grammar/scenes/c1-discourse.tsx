import './css/d3.css';

export default function Scene() {
  return (
    <figure className="gscene gs-c1-discourse">
      <svg viewBox="0 0 360 200" role="img" aria-label="Three sentence blocks joined by connector pills: however, therefore. Discourse markers link ideas. Fikrlarni bog‘lovchi so‘zlar.">
        <rect x="14" y="60" width="96" height="70" rx="10" fill="#1f2c33" stroke="#37464f" />
        <text x="62" y="92" textAnchor="middle" fontSize="13" fill="#f1f7fb">Prices</text>
        <text x="62" y="112" textAnchor="middle" fontSize="13" fill="#f1f7fb">rose.</text>

        <rect x="132" y="60" width="96" height="70" rx="10" fill="#1f2c33" stroke="#37464f" />
        <text x="180" y="92" textAnchor="middle" fontSize="13" fill="#f1f7fb">Demand</text>
        <text x="180" y="112" textAnchor="middle" fontSize="13" fill="#f1f7fb">fell.</text>

        <rect x="250" y="60" width="96" height="70" rx="10" fill="#1f2c33" stroke="#37464f" />
        <text x="298" y="92" textAnchor="middle" fontSize="13" fill="#f1f7fb">Sales</text>
        <text x="298" y="112" textAnchor="middle" fontSize="13" fill="#f1f7fb">dropped.</text>

        <rect x="66" y="22" width="110" height="28" rx="14" fill="#58cc02" className="gs-c1-discourse-c1" />
        <text x="121" y="41" textAnchor="middle" fontSize="14" fontWeight="700" fill="#131f24">however</text>
        <rect x="200" y="22" width="110" height="28" rx="14" fill="#ffb020" className="gs-c1-discourse-c2" />
        <text x="255" y="41" textAnchor="middle" fontSize="14" fontWeight="700" fill="#131f24">therefore</text>

        <text x="180" y="170" textAnchor="middle" fontSize="15" fill="#8aa0ab">connectors show the logic between ideas</text>
        <text x="180" y="190" textAnchor="middle" fontSize="13" fill="#8aa0ab">however, therefore, moreover, in contrast</text>
      </svg>
      <figcaption className="sr-only">Gaplar orasidagi mantiqiy bog‘lovchilar (however, therefore) yonib chiqadi. Ular fikrlar o‘rtasidagi aloqani ko‘rsatadi.</figcaption>
    </figure>
  );
}
