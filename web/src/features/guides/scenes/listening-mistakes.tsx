import './css/guides.css'

const rows = [
  { no: '21', wrong: '30', right: '13' },
  { no: '22', wrong: 'Smiths', right: 'Smith' },
  { no: '23', wrong: 'the big garden', right: 'garden' },
  { no: '24', wrong: 'b', right: 'd' },
]

export default function Scene() {
  return (
    <figure className="gscene gs-listening-mistakes">
      <svg viewBox="0 0 320 180" role="img" aria-label="Answer sheet: wrong answers marked in amber and corrected in green. Javob varaqasidagi xatolar tuzatiladi">
        <rect x="16" y="12" width="288" height="158" rx="14" fill="#1f2c33" stroke="#37464f" strokeWidth="2" />
        {rows.map((row, i) => {
          const y = 52 + i * 34
          const delay = `${i * 0.4}s`
          return (
            <g key={row.no}>
              <text x="34" y={y + 5} fill="#8aa0ab" fontSize={14} fontWeight={700}>{row.no}</text>
              <rect x="70" y={y - 13} width="170" height="26" rx="6" fill="#17222a" stroke="#37464f" strokeWidth="2" />
              <text x="84" y={y + 5} fill="#ffb020" fontSize={14} fontWeight={700} opacity="0" className="gs-listening-mistakes-wrong" style={{ animationDelay: delay }}>{row.wrong}</text>
              <text x="84" y={y + 5} fill="#58cc02" fontSize={14} fontWeight={700} className="gs-listening-mistakes-right" style={{ animationDelay: delay }}>{row.right}</text>
              <g className="gs-listening-mistakes-x" opacity="0" style={{ animationDelay: delay }}>
                <circle cx="258" cy={y} r="10" fill="#ffb020" />
                <path d={`M254 ${y - 4}l8 8M262 ${y - 4}l-8 8`} stroke="#0b1a10" strokeWidth="2.5" strokeLinecap="round" />
              </g>
            </g>
          )
        })}
      </svg>
      <figcaption className="sr-only">
        Animatsiya: notoʼgʼri javoblar sariq belgi bilan belgilanadi, keyin toʼgʼri javob yashil rangda chiqadi.
      </figcaption>
    </figure>
  )
}
