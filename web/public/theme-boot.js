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
  apply(stored === 'dark' || stored === 'light' ? stored : (media && media.matches ? 'dark' : 'light'))
  if (media && media.addEventListener) {
    media.addEventListener('change', function (e) {
      var current = null
      try { current = localStorage.getItem('ev-theme') } catch (err) { /* */ }
      if (current !== 'dark' && current !== 'light') {
        apply(e.matches ? 'dark' : 'light')
        window.dispatchEvent(new Event('selfeng-theme-change'))
      }
    })
  }
})()
