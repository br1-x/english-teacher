import { Link } from 'react-router-dom'
import { Brand } from '../../components/Brand.tsx'
import { APK_URL, APK_VERSION, APK_VERSION_CODE } from '../install/apk.ts'
import { InstallButton } from '../install/InstallApp.tsx'

export function DownloadPage() {
  return (
    <div className="min-h-screen bg-ink-950 px-4 pb-12 pt-10 text-mist-100">
      <div className="mx-auto flex w-full max-w-md flex-col gap-5">
        <div className="flex justify-center">
          <Brand />
        </div>
        <header className="text-center">
          <h1 className="text-2xl font-bold tracking-tight text-mist-50">SelfENG ilovasi</h1>
          <p className="mt-2 text-sm text-mist-400">Versiya {APK_VERSION} · {APK_VERSION_CODE}</p>
        </header>

        <section className="rounded-3xl border border-line/10 bg-ink-900 p-5 shadow-xl">
          <a
            href={APK_URL}
            download
            className="inline-flex min-h-11 w-full items-center justify-center rounded-2xl bg-brand-500 px-5 py-3 text-sm font-bold text-white shadow-[0_4px_0_var(--color-brand-700)] transition hover:brightness-110 active:translate-y-0.5"
          >
            Android uchun APK yuklab olish
          </a>
          <p className="mt-3 text-xs leading-relaxed text-mist-400">
            Android’da o‘rnatish uchun telefon sozlamalarida bu manbadan ilovalarni o‘rnatishga ruxsat bering.
          </p>
        </section>

        <InstallButton />

        <section className="rounded-3xl border border-line/10 bg-ink-900 p-5">
          <h2 className="text-base font-bold text-mist-50">iPhone va iPad</h2>
          <p className="mt-2 text-sm leading-relaxed text-mist-300">
            Safari’da saytni oching va uni bosh ekranga qo‘shing. Ilova App Store’siz ishlaydi.
          </p>
        </section>

        <Link to="/" className="inline-flex min-h-11 items-center justify-center text-sm font-semibold text-mist-300 hover:underline">
          ← Bosh sahifaga qaytish
        </Link>
      </div>
    </div>
  )
}
