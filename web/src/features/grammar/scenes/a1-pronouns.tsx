import './css/d1.css';

export default function Scene() {
  return (
    <figure className="gscene gs-a1-pronouns">
      <svg viewBox="0 0 320 200" role="img" aria-label="Subject pronouns pop in one by one: I, you, he, she, it, we, they.">
        <g className="gs-a1-pronouns-pop" style={{ animationDelay: '0s' }}>
          <rect x="10" y="46" width="70" height="40" rx="20" fill="#1f2c33" stroke="#37464f" />
          <text x="45" y="72" textAnchor="middle" fontSize="18" fill="#f1f7fb">I</text>
        </g>
        <g className="gs-a1-pronouns-pop" style={{ animationDelay: '0.3s' }}>
          <rect x="88" y="46" width="70" height="40" rx="20" fill="#1f2c33" stroke="#37464f" />
          <text x="123" y="72" textAnchor="middle" fontSize="18" fill="#f1f7fb">you</text>
        </g>
        <g className="gs-a1-pronouns-pop" style={{ animationDelay: '0.6s' }}>
          <rect x="166" y="46" width="70" height="40" rx="20" fill="#1f2c33" stroke="#37464f" />
          <text x="201" y="72" textAnchor="middle" fontSize="18" fill="#f1f7fb">he</text>
        </g>
        <g className="gs-a1-pronouns-pop" style={{ animationDelay: '0.9s' }}>
          <rect x="244" y="46" width="70" height="40" rx="20" fill="#1f2c33" stroke="#37464f" />
          <text x="279" y="72" textAnchor="middle" fontSize="18" fill="#f1f7fb">she</text>
        </g>
        <g className="gs-a1-pronouns-pop" style={{ animationDelay: '1.2s' }}>
          <rect x="52" y="110" width="70" height="40" rx="20" fill="#1f2c33" stroke="#37464f" />
          <text x="87" y="136" textAnchor="middle" fontSize="18" fill="#f1f7fb">it</text>
        </g>
        <g className="gs-a1-pronouns-pop" style={{ animationDelay: '1.5s' }}>
          <rect x="130" y="110" width="70" height="40" rx="20" fill="#1f2c33" stroke="#58cc02" />
          <text x="165" y="136" textAnchor="middle" fontSize="18" fill="#f1f7fb">we</text>
        </g>
        <g className="gs-a1-pronouns-pop" style={{ animationDelay: '1.8s' }}>
          <rect x="208" y="110" width="70" height="40" rx="20" fill="#1f2c33" stroke="#37464f" />
          <text x="243" y="136" textAnchor="middle" fontSize="18" fill="#f1f7fb">they</text>
        </g>
        <text x="160" y="180" textAnchor="middle" fontSize="15" fill="#8aa0ab">Ega olmoshlari (subject pronouns)</text>
      </svg>
      <figcaption className="sr-only">
        Ega olmoshlari: I, you, he, she, it, we, they. Ular gapda ish bajaruvchi bo‘lib keladi.
      </figcaption>
    </figure>
  );
}
