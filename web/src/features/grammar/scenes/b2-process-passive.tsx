import './css/d3.css';

export default function Scene() {
  return (
    <figure className="gscene gs-b2-process-passive">
      <svg viewBox="0 0 360 200" role="img" aria-label="Four stations in a row light up in turn: is cut, is shaped, is painted, is sold. Jarayon passiv: har bosqich ketma-ket.">
        <rect x="12" y="78" width="72" height="60" rx="10" fill="#1f2c33" stroke="#37464f" />
        <rect x="12" y="78" width="72" height="60" rx="10" fill="#58cc02" className="gs-b2-process-passive-glow gs-b2-process-passive-s1" />
        <text x="48" y="112" textAnchor="middle" fontSize="13" fill="#f1f7fb">is cut</text>

        <rect x="96" y="78" width="72" height="60" rx="10" fill="#1f2c33" stroke="#37464f" />
        <rect x="96" y="78" width="72" height="60" rx="10" fill="#58cc02" className="gs-b2-process-passive-glow gs-b2-process-passive-s2" />
        <text x="132" y="112" textAnchor="middle" fontSize="13" fill="#f1f7fb">is shaped</text>

        <rect x="180" y="78" width="72" height="60" rx="10" fill="#1f2c33" stroke="#37464f" />
        <rect x="180" y="78" width="72" height="60" rx="10" fill="#58cc02" className="gs-b2-process-passive-glow gs-b2-process-passive-s3" />
        <text x="216" y="112" textAnchor="middle" fontSize="13" fill="#f1f7fb">is painted</text>

        <rect x="264" y="78" width="80" height="60" rx="10" fill="#1f2c33" stroke="#37464f" />
        <rect x="264" y="78" width="80" height="60" rx="10" fill="#58cc02" className="gs-b2-process-passive-glow gs-b2-process-passive-s4" />
        <text x="304" y="112" textAnchor="middle" fontSize="13" fill="#f1f7fb">is sold</text>

        <text x="180" y="168" textAnchor="middle" fontSize="15" fill="#8aa0ab">the product is cut, then shaped, painted and sold</text>
      </svg>
      <figcaption className="sr-only">To‘rtta bosqich navbat bilan yonadi: kesiladi, shakllantiriladi, bo‘yaladi, sotiladi. Jarayon passivi shunday tasvirlanadi.</figcaption>
    </figure>
  );
}
