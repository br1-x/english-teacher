import './css/d3.css';

export default function Scene() {
  return (
    <figure className="gscene gs-c1-ellipsis">
      <svg viewBox="0 0 360 200" role="img" aria-label="A: Will you come? B: I will come. The repeated word fades into dots: I will ... Ellipsis: takrorlanuvchi so‘z tushib qoladi.">
        <rect x="16" y="30" width="328" height="46" rx="12" fill="#1f2c33" stroke="#37464f" />
        <text x="30" y="52" fontSize="14" fill="#8aa0ab">A:</text>
        <text x="60" y="52" fontSize="16" fill="#f1f7fb">Will you come?</text>
        <text x="30" y="70" fontSize="14" fill="#8aa0ab">B:</text>

        <rect x="16" y="92" width="328" height="60" rx="12" fill="#1f2c33" stroke="#58cc02" strokeWidth="2" />
        <text x="60" y="118" fontSize="16" fill="#f1f7fb">I will</text>
        <text x="130" y="118" fontSize="16" fill="#f1f7fb" className="gs-c1-ellipsis-ghost">come</text>
        <text x="190" y="118" fontSize="16" fontWeight="700" fill="#58cc02" className="gs-c1-ellipsis-dots">...</text>
        <text x="60" y="140" fontSize="14" fill="#8aa0ab">the repeated verb is left out</text>

        <text x="180" y="184" textAnchor="middle" fontSize="15" fill="#8aa0ab">So can I. / I will. (ellipsis)</text>
      </svg>
      <figcaption className="sr-only">Takror qismi tushib qoladi va o‘rniga nuqta-nuqta yoki qisqa javob ishlatiladi: I will. Bu ellipsis.</figcaption>
    </figure>
  );
}
