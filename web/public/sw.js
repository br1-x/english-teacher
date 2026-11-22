/* SelfENG service worker — browser build only. API traffic is never cached. */
const VERSION = 'selfeng-v6'
const SHELL = `${VERSION}-shell`
const RUNTIME = `${VERSION}-runtime`
const CORE = ['/', '/theme-boot.js', '/selfeng-mark.svg', '/manifest.webmanifest', '/icons/icon-192.png', '/icons/apple-touch-icon.png']
const FONTS = ["/fonts/selfemoji-core-8438cdc3.ttf","/fonts/V8mDoQDjQSkFtoMM3T6r8E7mPb54C-s0.woff2","/fonts/V8mDoQDjQSkFtoMM3T6r8E7mPb94C-s0.woff2","/fonts/V8mDoQDjQSkFtoMM3T6r8E7mPbF4Cw.woff2","/fonts/XRXV3I6Li01BKofIMeaBXso.woff2","/fonts/XRXV3I6Li01BKofINeaB.woff2","/fonts/XRXV3I6Li01BKofIO-aBXso.woff2","/fonts/XRXV3I6Li01BKofIOOaBXso.woff2","/fonts/XRXV3I6Li01BKofIOuaBXso.woff2"]

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(SHELL)
    await cache.addAll([...CORE, ...FONTS])
    // Precache the entry bundle referenced by the fresh index.html so the shell boots offline.
    const html = await (await fetch('/', { cache: 'no-store' })).text()
    const assets = [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map(m => m[1])
    await cache.addAll(assets)
    await cache.put('/index.html', new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8' } }))
    await self.skipWaiting()
  })())
})

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) if (!key.startsWith(VERSION)) await caches.delete(key)
    await self.clients.claim()
  })())
})

const isStatic = path =>
  path.startsWith('/assets/') || path.startsWith('/fonts/') || path.startsWith('/vocab-images/') ||
  path.startsWith('/icons/') || path.startsWith('/lottie/')

self.addEventListener('fetch', event => {
  const request = event.request
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return
  if (url.pathname.startsWith('/api/') || url.pathname === '/selfeng.apk' || url.pathname === '/sw.js') return
  // Media streams use Range requests; the Cache API cannot store partial (206) responses.
  if (request.headers.has('range') || request.destination === 'audio' || request.destination === 'video') return

  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const fresh = await fetch(request)
        if (fresh.ok) (await caches.open(SHELL)).put('/index.html', fresh.clone())
        return fresh
      } catch {
        return (await caches.match('/index.html')) || (await caches.match('/')) || Response.error()
      }
    })())
    return
  }

  if (isStatic(url.pathname)) {
    event.respondWith((async () => {
      const cached = await caches.match(request)
      if (cached) return cached
      const response = await fetch(request)
      if (response.status === 200) (await caches.open(RUNTIME)).put(request, response.clone()).catch(() => {})
      return response
    })())
    return
  }

  event.respondWith((async () => {
    try {
      const response = await fetch(request)
      if (response.status === 200) (await caches.open(RUNTIME)).put(request, response.clone()).catch(() => {})
      return response
    } catch {
      return (await caches.match(request)) || Response.error()
    }
  })())
})
