/** Selfi's shop outfits, drawn as SVG layers in the mascot's coordinate space (viewBox -12 -8 152 136). */
export type Outfit = 'glasses' | 'bowtie' | 'scarf' | 'headphones' | 'doppi' | 'ielts_cap'

export const OUTFIT_INFO: Record<Outfit, { name: string; hint: string }> = {
  glasses: { name: 'Aqlli koʼzoynak', hint: 'Reading matnlarini tezroq oʼqiydiganlar uchun' },
  bowtie: { name: 'Kapalak boʼyinbogʼ', hint: 'Speaking imtihoniga rasmiy koʼrinish' },
  scarf: { name: 'Issiq sharf', hint: 'Qishda ham seriyani uzmaydiganlar uchun' },
  headphones: { name: 'Quloqchin', hint: 'Listening ustasi' },
  doppi: { name: 'Oʼzbek doʼppisi', hint: 'Milliy ruh bilan IELTS sari' },
  ielts_cap: { name: 'IELTS qalpogʼi', hint: 'Bitiruvchi qalpogʼi: band maqsadi sari' },
}

const INK = '#1b2b20'

/** Drawn behind Selfi's body. */
export function OutfitBack({ outfit }: { outfit: Outfit }) {
  if (outfit === 'headphones') return <path d="M20 62q0-50 40-50t40 50" stroke="#7a4fd0" strokeWidth="8" fill="none" strokeLinecap="round" />
  return null
}

/** Drawn over Selfi's face and props. */
export function OutfitFront({ outfit }: { outfit: Outfit }) {
  switch (outfit) {
    case 'glasses': return <g className="outfit-glasses">
      <rect x="32" y="48" width="27" height="23" rx="9" fill="#bfe8ff" fillOpacity=".18" stroke={INK} strokeWidth="4" />
      <rect x="61" y="48" width="27" height="23" rx="9" fill="#bfe8ff" fillOpacity=".18" stroke={INK} strokeWidth="4" />
      <path d="M58.5 57q1.5-3 3 0M32 56l-11-4M88 56l11-4" stroke={INK} strokeWidth="3.5" strokeLinecap="round" fill="none" />
      <path d="M37 53l5-2M66 53l5-2" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" opacity=".8" />
    </g>
    case 'bowtie': return <g>
      <path d="M60 99L44 90v18z" fill="#ff4b4b" stroke="#c93434" strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M60 99l16-9v18z" fill="#ff4b4b" stroke="#c93434" strokeWidth="2.5" strokeLinejoin="round" />
      <rect x="55" y="94" width="10" height="10" rx="3.5" fill="#c93434" />
      <circle cx="49" cy="96" r="1.6" fill="#fff" opacity=".7" /><circle cx="71" cy="102" r="1.6" fill="#fff" opacity=".7" />
    </g>
    case 'scarf': return <g>
      <path d="M21 90q39 18 78 0l2 12q-41 20-82 0z" fill="#ff4b4b" stroke="#c93434" strokeWidth="2" strokeLinejoin="round" />
      <path d="M33 96l2 10M47 100l1 10M61 101v10M75 100l-1 10M88 96l-2 9" stroke="#fff" strokeWidth="3" opacity=".55" strokeLinecap="round" />
      <path d="M74 102l12-2 4 22-11 3z" fill="#ff4b4b" stroke="#c93434" strokeWidth="2" strokeLinejoin="round" />
      <path d="M80 125l-1 5M84 124l1 5M88 123l2 4" stroke="#c93434" strokeWidth="2.5" strokeLinecap="round" />
    </g>
    case 'headphones': return <g>
      <rect x="7" y="50" width="16" height="28" rx="7" fill="#7a4fd0" /><rect x="97" y="50" width="16" height="28" rx="7" fill="#7a4fd0" />
      <rect x="11" y="55" width="8" height="18" rx="4" fill="#ce82ff" /><rect x="101" y="55" width="8" height="18" rx="4" fill="#ce82ff" />
    </g>
    case 'doppi': return <g>
      <path d="M27 38l5-25q28-11 56 0l5 25q-33-16-66 0z" fill="#16181d" stroke="#000" strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M32 13q28-11 56 0" stroke="#3a3f4a" strokeWidth="3" fill="none" />
      {/* White qalampir (pepper) motifs of the Chust doʼppi. */}
      <g fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round">
        <path d="M41 30q-6-8 1-13 5 4-1 13z" /><path d="M60 26q-6-9 0-14 6 5 0 14z" /><path d="M79 30q6-8-1-13-5 4 1 13z" />
      </g>
      <path d="M29 34q31-14 62 0" stroke="#fff" strokeWidth="1.6" strokeDasharray="3 3" fill="none" />
    </g>
    case 'ielts_cap': return <g>
      <path d="M36 17v11q24 10 48 0V17z" fill="#1f2a44" stroke="#111827" strokeWidth="2" strokeLinejoin="round" />
      <text x="60" y="29.5" textAnchor="middle" fontSize="8" fontWeight="900" fill="#ffc800" letterSpacing=".5">IELTS</text>
      <path d="M60 -2l42 13-42 13-42-13z" fill="#2b3a5e" stroke="#111827" strokeWidth="2" strokeLinejoin="round" />
      <circle cx="60" cy="11" r="2.8" fill="#ffc800" />
      <path d="M60 11q22 1 36 7v14" stroke="#ffc800" strokeWidth="2.5" fill="none" strokeLinecap="round" className="outfit-tassel" />
      <path d="M93 31h6l1 9h-8z" fill="#ffc800" />
    </g>
    default: return null
  }
}
