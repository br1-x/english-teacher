import { Link } from 'react-router-dom'
import { OUTFIT_INFO } from '../../components/mascot/outfits.tsx'
import { IconArrowRight } from '../../components/icons.tsx'
import { CoinIcon } from './DailyChest.tsx'
import { MySelfi } from './MySelfi.tsx'
import { useEconomy } from './store.ts'
import './economy.css'

/** Profile card: the learner's Selfi in its outfit, the spendable balance and a way to the shop. */
export function WardrobeCard() {
  const economy = useEconomy()
  const outfit = economy?.outfit ?? null
  const owned = economy?.outfits.filter(item => item.owned).length ?? 0
  return <Link to="/shop" className="play-card flex items-center gap-4 p-4" aria-label="Selfi doʼkoni">
    <span className="shop-try !w-auto px-2"><MySelfi mood={outfit ? 'proud' : 'wave'} size={76} /></span>
    <span className="min-w-0 flex-1">
      <span className="block text-base font-black text-mist-50">{outfit ? `Selfi: ${OUTFIT_INFO[outfit].name}` : 'Selfini kiyintiring'}</span>
      <span className="mt-0.5 block text-xs font-semibold text-mist-500">{owned ? `${owned} ta kiyim · ` : ''}XP evaziga koʼzoynak, doʼppi, IELTS qalpogʼi va boshqalar</span>
      {economy && <span className="mt-2 flex flex-wrap gap-1.5">
        <span className="play-chip !px-2.5 !py-1 !text-xs">⚡ {economy.spendable_xp} XP</span>
        {economy.coins > 0 && <span className="play-chip !px-2.5 !py-1 !text-xs"><CoinIcon className="size-4" /> {economy.coins}</span>}
      </span>}
    </span>
    <IconArrowRight className="size-4 shrink-0 text-mist-600" />
  </Link>
}
