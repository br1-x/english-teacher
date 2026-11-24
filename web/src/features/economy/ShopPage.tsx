import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { economyApi, type Economy, type OutfitId } from '../../api/economy.ts'
import { celebrate, toast } from '../../components/feedback.tsx'
import { Mascot } from '../../components/mascot/Mascot.tsx'
import { OUTFIT_INFO } from '../../components/mascot/outfits.tsx'
import { ErrorBox, Skeleton } from '../../components/ui.tsx'
import { CoinIcon } from './DailyChest.tsx'
import { SnowflakeIcon } from './Freezes.tsx'
import { HeartsRow, useHeartCountdown } from './Hearts.tsx'
import { reloadEconomy, setEconomy, setHearts, useEconomy } from './store.ts'
import '../shared/play.css'
import './economy.css'

/** Selfi's shop: outfits, streak freezes and heart refills, paid with spendable XP or outfit coins. */
export function ShopPage() {
  const economy = useEconomy()
  const [preview, setPreview] = useState<OutfitId | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => { void reloadEconomy() }, [])
  useEffect(() => { if (economy && preview === null) setPreview(economy.outfit) }, [economy, preview])
  const left = useHeartCountdown(economy?.hearts)
  if (!economy) return <div className="mx-auto max-w-3xl space-y-4"><Skeleton className="h-56 rounded-3xl" /><Skeleton className="h-72 rounded-3xl" /></div>

  async function act(key: string, action: () => Promise<Economy | void>, success: string, icon?: string) {
    setBusy(key); setError(null)
    try {
      const next = await action()
      if (next) setEconomy(next)
      toast(success, 'success', icon)
      return true
    } catch (caught) { setError(caught instanceof Error ? caught.message : String(caught)); void reloadEconomy(); return false }
    finally { setBusy(null) }
  }

  const shown = preview ?? economy.outfit
  const heartsFull = economy.hearts.hearts >= economy.hearts.max
  return <div className="animate-rise mx-auto max-w-3xl space-y-6 pb-10">
    <section className="shop-hero play-card p-5 sm:p-6">
      <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-center">
        <div className="shop-stage"><Mascot mood={shown ? 'proud' : 'wave'} size={150} outfit={shown} /></div>
        <div className="min-w-0 flex-1 text-center sm:text-left">
          <p className="eyebrow text-brand-300">Selfi doʼkoni</p>
          <h1 className="mt-1 text-2xl font-black text-mist-50">{shown ? OUTFIT_INFO[shown].name : 'Selfini kiyintiring'}</h1>
          <p className="mt-1 text-sm font-semibold text-mist-400">{shown ? OUTFIT_INFO[shown].hint : 'Kiyimni bosib koʼring — Selfi darhol kiyib koʼradi.'}</p>
          <div className="mt-4 flex flex-wrap justify-center gap-2 sm:justify-start">
            <span className="play-chip" title="Sarflash mumkin boʼlgan XP">⚡ {economy.spendable_xp} XP</span>
            <span className="play-chip" title="Kiyim tangalari"><CoinIcon className="size-5" /> {economy.coins}</span>
            <span className="play-chip" title="Yuraklar"><HeartsRow hearts={economy.hearts.hearts} max={economy.hearts.max} /></span>
          </div>
        </div>
      </div>
      <p className="mt-4 rounded-2xl bg-mist-50/5 px-4 py-3 text-xs font-semibold leading-relaxed text-mist-400">
        XP sarflash liga oʼrningiz va darajangizni kamaytirmaydi: reytingda topgan XP hisoblanadi, doʼkonda esa qolgan balans ishlatiladi.
      </p>
    </section>

    {error && <ErrorBox message={error} />}

    <section aria-label="Selfi kiyimlari">
      <div className="mb-3 flex items-end justify-between gap-2">
        <h2 className="text-lg font-black text-mist-50">Kiyimlar</h2>
        {economy.outfit && <button type="button" className="text-xs font-black uppercase tracking-wide text-mist-500 hover:text-mist-300" disabled={busy !== null}
          onClick={() => { setPreview(null); void act('none', () => economyApi.equipOutfit(null), 'Selfi kiyimsiz') }}>Kiyimni yechish</button>}
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {economy.outfits.map(item => {
          const info = OUTFIT_INFO[item.id]
          const worn = economy.outfit === item.id
          const canPay = economy.spendable_xp >= item.price_xp
          return <article key={item.id} className="shop-item play-card" data-selected={shown === item.id || undefined}>
            <button type="button" className="shop-try" onClick={() => setPreview(item.id)} aria-label={`${info.name}: kiyib koʼrish`}>
              <Mascot mood="happy" size={84} outfit={item.id} animate="none" />
            </button>
            <p className="text-sm font-black text-mist-100">{info.name}</p>
            {item.owned
              ? <button type="button" className="play-btn w-full px-3 py-2 text-xs" data-tone={worn ? 'ghost' : undefined} disabled={worn || busy !== null}
                onClick={() => { setPreview(item.id); void act(item.id, () => economyApi.equipOutfit(item.id), `${info.name} kiyildi`) }}>{worn ? 'Kiyilgan ✓' : 'Kiyish'}</button>
              : <div className="flex w-full flex-col gap-1.5">
                <button type="button" className="play-btn w-full px-3 py-2 text-xs" disabled={!canPay || busy !== null}
                  onClick={() => { setPreview(item.id); void act(item.id, () => economyApi.buyOutfit(item.id, 'xp'), `${info.name} sizniki!`).then(ok => { if (ok) celebrate('achievement') }) }}>
                  ⚡ {item.price_xp} XP
                </button>
                {economy.coins > 0 && <button type="button" className="play-btn w-full px-3 py-2 text-xs" data-tone="ghost" disabled={busy !== null}
                  onClick={() => { setPreview(item.id); void act(item.id, () => economyApi.buyOutfit(item.id, 'coin'), `${info.name} sizniki!`).then(ok => { if (ok) celebrate('achievement') }) }}>
                  <CoinIcon className="size-4 shrink-0" /><span className="whitespace-nowrap">Tanga</span>
                </button>}
              </div>}
          </article>
        })}
      </div>
    </section>

    <section aria-label="Kuchaytirgichlar" className="grid gap-3 sm:grid-cols-2">
      <article className="play-card flex flex-col gap-3 p-4">
        <div className="flex items-center gap-3">
          <span className="shop-power" data-tone="ice"><SnowflakeIcon className="size-8" /></span>
          <div className="min-w-0">
            <p className="font-black text-mist-50">Seriya muzlatishi</p>
            <p className="text-xs font-semibold text-mist-500">Oʼtkazib yuborilgan kunda olovni saqlaydi. {economy.freezes.held}/{economy.freezes.max} ta bor.</p>
          </div>
        </div>
        <button type="button" className="play-btn w-full py-2.5 text-xs" disabled={busy !== null || economy.freezes.held >= economy.freezes.max || economy.spendable_xp < economy.freezes.price_xp}
          onClick={() => void act('freeze', () => economyApi.buyFreeze(), 'Muzlatish olindi', '❄️')}>
          {economy.freezes.held >= economy.freezes.max ? 'Toʼla (2/2)' : `⚡ ${economy.freezes.price_xp} XP`}
        </button>
      </article>
      <article className="play-card flex flex-col gap-3 p-4">
        <div className="flex items-center gap-3">
          <span className="shop-power" data-tone="heart"><HeartsRow hearts={1} max={1} /></span>
          <div className="min-w-0">
            <p className="font-black text-mist-50">Yuraklarni toʼldirish</p>
            <p className="text-xs font-semibold text-mist-500">{heartsFull ? 'Yuraklar toʼla. Grammar darslari va Boss janglarida kerak boʼladi.'
              : `${economy.hearts.hearts}/${economy.hearts.max} · keyingisi ${left != null ? `${Math.ceil(left / 60)} daqiqada` : 'tez orada'}`}</p>
          </div>
        </div>
        <button type="button" className="play-btn w-full py-2.5 text-xs" data-tone="danger" disabled={busy !== null || heartsFull || economy.spendable_xp < (economy.hearts.refill_xp ?? 50)}
          onClick={() => void act('hearts', async () => { setHearts(await economyApi.refillHearts()); await reloadEconomy() }, 'Yuraklar toʼldi!')}>
          {heartsFull ? 'Toʼla' : `⚡ ${economy.hearts.refill_xp ?? 50} XP`}
        </button>
      </article>
    </section>
    <p className="text-center text-xs font-semibold text-mist-500">XP darslar, vazifalar va <Link to="/today" className="font-bold text-brand-300">kunlik sandiq</Link>dan keladi.</p>
  </div>
}
