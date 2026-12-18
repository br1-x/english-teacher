import './css/d1.css';

export default function Scene() {
  return (
    <figure className="gscene gs-a1-can">
      <svg viewBox="0 0 320 200" role="img" aria-label="Two panels: ability with I can swim and I can’t fly; permission with You can go and Can I come in?">
        <rect x="10" y="30" width="146" height="150" rx="12" fill="#1f2c33" stroke="#37464f" />
        <rect x="164" y="30" width="146" height="150" rx="12" fill="#1f2c33" stroke="#37464f" />
        <text x="83" y="56" textAnchor="middle" fontSize="14" fill="#8aa0ab">Qobiliyat</text>
        <text x="237" y="56" textAnchor="middle" fontSize="14" fill="#8aa0ab">Ruxsat</text>
        <g className="gs-a1-can-show" style={{ animationDelay: '0.8s' }}>
          <text x="83" y="100" textAnchor="middle" fontSize="17" fontWeight="700" fill="#58cc02">I can swim.</text>
        </g>
        <g className="gs-a1-can-show" style={{ animationDelay: '2.4s' }}>
          <text x="83" y="134" textAnchor="middle" fontSize="17" fontWeight="700" fill="#ffb020">I can’t fly.</text>
        </g>
        <g className="gs-a1-can-show" style={{ animationDelay: '3.2s' }}>
          <text x="237" y="100" textAnchor="middle" fontSize="17" fontWeight="700" fill="#58cc02">You can go.</text>
        </g>
        <g className="gs-a1-can-show" style={{ animationDelay: '4s' }}>
          <text x="237" y="134" textAnchor="middle" fontSize="17" fontWeight="700" fill="#ffb020">Can I come in?</text>
        </g>
        <text x="160" y="196" textAnchor="middle" fontSize="14" fill="#8aa0ab">can = qila olaman · ruxsat bor</text>
      </svg>
      <figcaption className="sr-only">
        Can qobiliyatni (I can swim) va ruxsatni (You can go) bildiradi; can’t inkor shakli.
      </figcaption>
    </figure>
  );
}
