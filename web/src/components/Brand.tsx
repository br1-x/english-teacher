/** SelfENG — S harfi va oldinga harakatni birlashtirgan belgi. */
export function Brand({ tagline = false }: { tagline?: boolean }) {
  return <span className="inline-flex items-center gap-3">
    <img src={`${import.meta.env.BASE_URL}selfeng-mark.svg`} width="40" height="40" alt="" className="size-10 shrink-0 rounded-2xl" />
    <span><span className="block text-lg font-bold tracking-tight text-mist-50">Self<span className="text-[var(--brand-fixed)]">ENG</span></span>
      {tagline && <span className="mt-0.5 block text-[10px] tracking-[.12em] text-mist-500 uppercase">Har kuni bir qadam</span>}
    </span>
  </span>
}
