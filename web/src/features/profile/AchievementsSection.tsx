import type { Achievement } from './achievements.ts'

function LockIcon() {
  return (
    <svg className="size-4 text-mist-700" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
      <path d="M7 11V7a5 5 0 0 1 10 0v4" />
    </svg>
  )
}

function AchievementBadge({ achievement }: { achievement: Achievement }) {
  const { unlocked, icon, title, description, progress, total } = achievement
  const pct = total && progress !== undefined ? Math.round((progress / total) * 100) : 0

  return (
    <div
      className={[
        'relative flex flex-col gap-2 rounded-2xl border p-4 transition',
        unlocked
          ? 'border-brand-500/25 bg-brand-500/8'
          : 'border-line/8 bg-ink-900/50',
      ].join(' ')}
    >
      {/* Shimmer on unlocked */}
      {unlocked && (
        <div
          className="pointer-events-none absolute inset-0 rounded-2xl"
          style={{
            background: 'linear-gradient(105deg, transparent 40%, rgba(54,134,86,0.08) 50%, transparent 60%)',
          }}
        />
      )}

      <div className="flex items-start justify-between gap-2">
        <span className={`text-2xl ${unlocked ? '' : 'grayscale opacity-40'}`}>{icon}</span>
        {!unlocked && <LockIcon />}
        {unlocked && (
          <span className="rounded-full bg-brand-500/20 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-brand-300">
            ✓
          </span>
        )}
      </div>

      <div>
        <p className={`text-xs font-semibold ${unlocked ? 'text-mist-100' : 'text-mist-600'}`}>{title}</p>
        <p className={`mt-0.5 text-[11px] leading-snug ${unlocked ? 'text-mist-400' : 'text-mist-700'}`}>{description}</p>
      </div>

      {total !== undefined && progress !== undefined && !unlocked && (
        <div className="mt-auto space-y-1">
          <div className="flex justify-between text-[10px] text-mist-600">
            <span>{progress}/{total}</span>
            <span>{pct}%</span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-ink-700">
            <div
              className="h-full rounded-full bg-brand-600 transition-all duration-500"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>
      )}
    </div>
  )
}

export function AchievementsSection({ achievements }: { achievements: Achievement[] }) {
  const unlocked = achievements.filter(a => a.unlocked).length

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-xs font-medium uppercase tracking-wider text-mist-600">Yutuqlar</p>
        <span className="text-xs text-mist-500">
          {unlocked}/{achievements.length}
        </span>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {achievements.map(a => (
          <AchievementBadge key={a.id} achievement={a} />
        ))}
      </div>
    </div>
  )
}
