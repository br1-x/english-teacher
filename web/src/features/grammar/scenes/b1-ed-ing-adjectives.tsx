import './css/d2.css';

export default function Scene() {
  return (
    <figure className="gscene gs-b1-ed-ing-adjectives">
      <svg viewBox="0 0 360 200" role="img" aria-label="A boring lecture sends waves to a bored person with a flat mouth: -ing is the cause, -ed is the feeling">
        <rect x="2" y="2" width="356" height="196" rx="16" fill="#1f2c33" stroke="#37464f" />
        <text x="180" y="28" textAnchor="middle" fontSize="15" fill="#8aa0ab">The lecture is boring. I am bored.</text>
        <rect x="24" y="62" width="110" height="60" rx="10" fill="#1f2c33" stroke="#ffb020" strokeWidth="2" />
        <text x="79" y="98" textAnchor="middle" fontSize="18" fontWeight="700" fill="#ffb020">boring</text>
        <path className="gs-b1-ed-ing-adjectives-w1" d="M146 72 A 20 20 0 0 1 146 110" fill="none" stroke="#ffb020" strokeWidth="3" strokeLinecap="round" />
        <path className="gs-b1-ed-ing-adjectives-w2" d="M158 60 A 34 34 0 0 1 158 122" fill="none" stroke="#ffb020" strokeWidth="3" strokeLinecap="round" />
        <path className="gs-b1-ed-ing-adjectives-w3" d="M170 48 A 48 48 0 0 1 170 134" fill="none" stroke="#ffb020" strokeWidth="3" strokeLinecap="round" />
        <circle cx="280" cy="88" r="26" fill="#1f2c33" stroke="#8aa0ab" strokeWidth="3" />
        <circle cx="270" cy="82" r="3" fill="#f1f7fb" />
        <circle cx="290" cy="82" r="3" fill="#f1f7fb" />
        <line x1="268" y1="100" x2="292" y2="100" stroke="#f1f7fb" strokeWidth="3" strokeLinecap="round" />
        <text x="280" y="144" textAnchor="middle" fontSize="18" fontWeight="700" fill="#58cc02">bored</text>
        <text x="180" y="184" textAnchor="middle" fontSize="15" fill="#8aa0ab">-ing: sabab  •  -ed: his qilgan holat</text>
      </svg>
      <figcaption className="sr-only">-ed sifat odamga, -ing sifat narsaga xos holatni bildiradi: bored / boring.</figcaption>
    </figure>
  );
}
