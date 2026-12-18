import './css/guides.css'

const bars = [
  { y: 80, w: 236 },
  { y: 98, w: 214 },
  { y: 134, w: 240 },
  { y: 152, w: 182 },
]

export default function Scene() {
  return (
    <figure className="gscene gs-reading-passage-1">
      <svg viewBox="0 0 320 180" role="img" aria-label="Finding the passage sentence that matches the question. Savolga mos jumlani matnda topish">
        <rect x="20" y="12" width="280" height="30" rx="10" fill="#1f2c33" stroke="#37464f" strokeWidth="2" />
        <text x="34" y="32" fill="#f1f7fb" fontSize={14} fontWeight={700}>When did the museum open?</text>
        <rect x="20" y="52" width="280" height="116" rx="12" fill="#17222a" stroke="#37464f" strokeWidth="2" />
        {bars.map(bar => <rect key={bar.y} x="36" y={bar.y} width={bar.w} height="8" rx="4" fill="#37464f" />)}
        <rect x="32" y="112" width="262" height="22" rx="6" fill="#58cc02" opacity="0.35" className="gs-reading-passage-1-hl" />
        <text x="40" y="127" fill="#f1f7fb" fontSize={14} fontWeight={700}>The museum opened in 1998.</text>
        <g className="gs-reading-passage-1-found">
          <rect x="204" y="136" width="86" height="24" rx="12" fill="#58cc02" />
          <text x="247" y="153" textAnchor="middle" fill="#0b1a10" fontSize={14} fontWeight={800}>found</text>
        </g>
      </svg>
      <figcaption className="sr-only">
        Animatsiya: savoldagi fakt matnda topiladi, mos jumla yashil rang bilan ajratiladi va topildi belgisi chiqadi.
      </figcaption>
    </figure>
  )
}
