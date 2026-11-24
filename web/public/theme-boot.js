(function () {
  var root = document.documentElement
  var stored = null
  try { stored = localStorage.getItem('ev-theme') } catch (e) { /* storage blocked */ }
  var media = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null
  function apply(theme) {
    root.dataset.theme = theme
    var meta = document.querySelector('meta[name="theme-color"]')
    if (meta) meta.setAttribute('content', theme === 'dark' ? '#121b17' : '#f5f5ef')
  }
  // SelfEmoji is a CBDT colour font: only Chromium draws it. Safari, every iOS browser and Firefox
  // would render blank emoji, so they keep their own system emoji (Apple's on iPhone anyway).
  var ua = navigator.userAgent || ''
  var cbdt = !!navigator.userAgentData || (/Chrome\/\d/.test(ua) && !/iPhone|iPad|iPod/.test(ua))
  if (!cbdt) root.dataset.emoji = 'system'
  // The animated launch splash in index.html only shows in the APK and home-screen (standalone) apps.
  var cap = window.Capacitor
  var native = !!(cap && cap.isNativePlatform && cap.isNativePlatform()) || (location.protocol === 'https:' && location.hostname === 'localhost')
  var standalone = navigator.standalone === true || !!(window.matchMedia && window.matchMedia('(display-mode: standalone)').matches)
  if (native || standalone) { root.dataset.launch = 'app'; window.__bootSplashAt = Date.now() }
  // 'night' is dark from 19:00 to 07:00 (features/settings/reader-settings.ts keeps it switching).
  var hour = new Date().getHours()
  var night = hour >= 19 || hour < 7
  apply(stored === 'dark' || stored === 'light' ? stored : stored === 'night' ? (night ? 'dark' : 'light') : (media && media.matches ? 'dark' : 'light'))
  if (media && media.addEventListener) {
    media.addEventListener('change', function (e) {
      var current = null
      try { current = localStorage.getItem('ev-theme') } catch (err) { /* */ }
      if (current !== 'dark' && current !== 'light' && current !== 'night') {
        apply(e.matches ? 'dark' : 'light')
        window.dispatchEvent(new Event('selfeng-theme-change'))
      }
    })
  }
})()
