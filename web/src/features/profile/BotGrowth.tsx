import { useState } from 'react'
import { api, type BotSettings } from '../../api/client.ts'
import { useAsync } from '../../hooks/useAsync.ts'
import { toast } from '../../components/feedback.tsx'
import { ExternalLink } from '../../components/ExternalLink.tsx'
import { copyText } from '../../native.ts'

const SHARE_TEXT = 'SelfENG bilan ingliz tili va IELTSga birga tayyorlanamiz! 🚀'

/** "Doʼstni taklif qilish": personal t.me/selfengapp?start=ref_ link, copy/share and the invite count. */
export function InviteFriendCard() {
  const req = useAsync(() => api.bot.me(), [])
  // An older server (or a failed lookup) has no referral block: hide the card instead of crashing Profile.
  const maybe = req.state.kind === 'ready' ? req.state.data?.referral : undefined
  if (!maybe || !maybe.link) return null
  const referral = maybe
  const shareUrl = `https://t.me/share/url?url=${encodeURIComponent(referral.link)}&text=${encodeURIComponent(SHARE_TEXT)}`

  async function copy() {
    if (await copyText(referral.link)) toast('Havola nusxalandi', 'success', '🔗')
    else toast('Nusxalab boʼlmadi', 'error')
  }

  async function share() {
    if (typeof navigator.share === 'function') {
      try { await navigator.share({ text: SHARE_TEXT, url: referral.link }) } catch { /* the learner closed the share sheet */ }
      return
    }
    await copy()
  }

  return (
    <section className="rounded-3xl border border-emerald-400/20 bg-emerald-500/8 p-5">
      <div className="flex items-center gap-3">
        <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-xl bg-emerald-500/15 text-xl">🎁</span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-mist-100">Doʼstni taklif qilish</p>
          <p className="mt-0.5 text-xs text-mist-400">
            Doʼstingiz havola orqali roʼyxatdan oʼtib, {referral.active_days_needed} kun oʼqisa — ikkalangizga +{referral.reward_xp} XP
          </p>
        </div>
      </div>
      <div className="mt-4 flex items-center gap-2 rounded-xl border border-line/10 bg-ink-950/40 px-3 py-2">
        <code className="min-w-0 flex-1 truncate text-xs text-mist-300">{referral.link}</code>
        <button type="button" onClick={() => void copy()} className="shrink-0 rounded-lg px-2 py-1 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/10">
          Nusxalash
        </button>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {typeof navigator.share === 'function'
          ? <button type="button" onClick={() => void share()} className="rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-400">Ulashish</button>
          : <ExternalLink href={shareUrl} className="rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-400">Telegramda yuborish</ExternalLink>}
        <span className="text-xs text-mist-500">
          Taklif qilinganlar: <b className="text-mist-200">{referral.invited}</b>
          {referral.rewarded > 0 && <> · mukofot: <b className="text-mist-200">{referral.rewarded}</b></>}
        </span>
      </div>
    </section>
  )
}

/** Telegram bot reminders (evening nudge + Sunday report); the same switch as /eslatma in the bot. */
export function BotReminderSetting() {
  const req = useAsync(() => api.bot.me(), [])
  const [override, setOverride] = useState<boolean | null>(null)
  const [busy, setBusy] = useState(false)
  if (req.state.kind !== 'ready') return null
  const data: BotSettings = req.state.data
  const enabled = override ?? data.reminders_enabled

  async function toggle() {
    if (busy) return
    setBusy(true)
    try {
      const next = await api.bot.setReminders(!enabled)
      setOverride(next.reminders_enabled)
      toast(next.reminders_enabled ? 'Telegram eslatmalari yoqildi' : 'Telegram eslatmalari oʼchirildi', 'success', '🔔')
    } catch (caught) {
      toast(caught instanceof Error ? caught.message : 'Saqlab boʼlmadi', 'error')
    } finally { setBusy(false) }
  }

  const hint = !data.telegram_linked
    ? 'Akkaunt Telegram bot orqali ochilganda ishlaydi'
    : !data.reachable ? 'Bot bloklangan — botga /start yozing'
    : enabled ? 'Kechqurun eslatma va yakshanba hisoboti' : 'Oʼchirilgan'

  return (
    <div className="flex items-center gap-3 rounded-2xl border border-line/10 bg-ink-900 p-5">
      <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-xl bg-sky-500/10 text-base">🔔</span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-mist-100">Telegram eslatmalari</p>
        <p className="mt-0.5 text-xs text-mist-500">
          {data.telegram_linked ? hint : <ExternalLink href={data.bot_url} className="text-sky-300">{hint}</ExternalLink>}
        </p>
      </div>
      <button type="button" role="switch" aria-checked={enabled} aria-label="Telegram eslatmalari" disabled={busy}
        onClick={() => void toggle()}
        className={`relative h-6 w-11 shrink-0 rounded-full transition-colors disabled:opacity-60 ${enabled ? 'bg-brand-500' : 'bg-mist-50/15'}`}>
        <span className={`absolute left-0.5 top-0.5 size-5 rounded-full bg-white shadow transition-transform ${enabled ? 'translate-x-5' : ''}`} />
      </button>
    </div>
  )
}
