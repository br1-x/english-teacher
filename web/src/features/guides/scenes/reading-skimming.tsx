import './css/guides.css'

const lines = [
  { y: 56, w: 118 },
  { y: 70, w: 110 },
  { y: 84, w: 120 },
  { y: 112, w: 96 },
  { y: 126, w: 118 },
  { y: 140, w: 104 },
]

export default function Scene() {
  return (
    <figure className="gscene gs-reading-skimming">
      <svg viewBox="0 0 320 180" role="img" aria-label="Skimming the whole page quickly versus scanning for one word. Tez oʼqish va aniq soʼzni qidirish">
        <rect x="16" y="12" width="162" height="156" rx="12" fill="#1f2c33" stroke="#37464f" strokeWidth="2" />
        <rect x="32" y="28" width="122" height="12" rx="4" fill="#f1f7fb" opacity="0.8" />
        {lines.map(line => <rect key={line.y} x="32" y={line.y} width={line.w} height="6" rx="3" fill="#37464f" />)}
        <rect x="28" y="108" width="50" height="10" rx="3" fill="#ffb020" className="gs-reading-skimming-target" />
        <rect x="16" y="14" width="162" height="6" rx="3" fill="#58cc02" opacity="0" className="gs-reading-skimming-sweep" />
        <g className="gs-reading-skimming-skim">
          <rect x="196" y="36" width="104" height="30" rx="15" fill="#58cc02" />
          <text x="248" y="56" textAnchor="middle" fill="#0b1a10" fontSize={14} fontWeight={800}>SKIM</text>
          <text x="248" y="84" textAnchor="middle" fill="#8aa0ab" fontSize={14} fontWeight={700}>main idea</text>
        </g>
        <g className="gs-reading-skimming-scan">
          <rect x="196" y="104" width="104" height="30" rx="15" fill="#ffb020" />
          <text x="248" y="124" textAnchor="middle" fill="#0b1a10" fontSize={14} fontWeight={800}>SCAN</text>
          <text x="248" y="152" textAnchor="middle" fill="#8aa0ab" fontSize={14} fontWeight={700}>one word</text>
        </g>
      </svg>
      <figcaption className="sr-only">
        Animatsiya: skanerlash chizigʼi butun sahifa boʼylab tez oʼtadi (SKIM), keyin bitta soʼz ajratiladi (SCAN).
      </figcaption>
    </figure>
  )
}
