import './css/d3.css';

export default function Scene() {
  return (
    <figure className="gscene gs-b2-articles-advanced">
      <svg viewBox="0 0 360 200" role="img" aria-label="Three rows: the sun (one unique thing), a book (one of many), water (no article). Artikl qoidalari.">
        <rect x="16" y="14" width="328" height="50" rx="12" fill="#1f2c33" stroke="#37464f" className="gs-b2-articles-advanced-r1" />
        <rect x="30" y="30" width="52" height="24" rx="8" fill="#58cc02" />
        <text x="56" y="47" textAnchor="middle" fontSize="14" fontWeight="700" fill="#131f24">the</text>
        <text x="102" y="48" fontSize="17" fill="#f1f7fb">sun</text>
        <text x="260" y="48" fontSize="13" fill="#8aa0ab">one unique</text>

        <rect x="16" y="76" width="328" height="50" rx="12" fill="#1f2c33" stroke="#37464f" className="gs-b2-articles-advanced-r2" />
        <rect x="30" y="92" width="52" height="24" rx="8" fill="#ffb020" />
        <text x="56" y="109" textAnchor="middle" fontSize="14" fontWeight="700" fill="#131f24">a</text>
        <text x="102" y="110" fontSize="17" fill="#f1f7fb">book</text>
        <text x="260" y="110" fontSize="13" fill="#8aa0ab">one of many</text>

        <rect x="16" y="138" width="328" height="50" rx="12" fill="#1f2c33" stroke="#37464f" className="gs-b2-articles-advanced-r3" />
        <rect x="30" y="154" width="52" height="24" rx="8" fill="#37464f" />
        <text x="56" y="171" textAnchor="middle" fontSize="14" fontWeight="700" fill="#f1f7fb">zero</text>
        <text x="102" y="172" fontSize="17" fill="#f1f7fb">water</text>
        <text x="260" y="172" fontSize="13" fill="#8aa0ab">no article</text>
      </svg>
      <figcaption className="sr-only">Uchta qator navbat bilan yoritiladi: the sun, a book, water. Artikl yo‘q (zero article) ham qoida.</figcaption>
    </figure>
  );
}
