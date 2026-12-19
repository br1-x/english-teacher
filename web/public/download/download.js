// Interactive bits for the static download page. Plain script: CSP allows 'self' only.
(function () {
  var tabs = document.querySelectorAll('[role="tab"]');
  var panels = { android: 'panel-android', iphone: 'panel-iphone', pc: 'panel-pc' };
  function show(name) {
    tabs.forEach(function (t) { t.setAttribute('aria-selected', t.dataset.tab === name ? 'true' : 'false'); });
    Object.keys(panels).forEach(function (k) { document.getElementById(panels[k]).hidden = (k !== name); });
  }
  tabs.forEach(function (t) { t.addEventListener('click', function () { show(t.dataset.tab); }); });

  // Pick the tab that matches the visitor's device and mark it as recommended.
  var ua = navigator.userAgent || '';
  var device = /android/i.test(ua) ? 'android' : /iphone|ipad|ipod/i.test(ua) ? 'iphone' : 'pc';
  show(device);
  var recommended = document.getElementById('tab-' + device);
  if (recommended) recommended.classList.add('recommended');

  // Copy the page link.
  var copyBtn = document.getElementById('copy');
  var copied = document.getElementById('copied');
  copyBtn.addEventListener('click', function () {
    var url = 'https://selfeng.app/download/';
    var done = function () { copied.textContent = 'Nusxalandi'; setTimeout(function () { copied.textContent = ''; }, 2000); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(done, function () { copied.textContent = url; });
    } else {
      copied.textContent = url;
    }
  });

  // Install the web app when the browser allows it (Chrome/Edge/Android).
  var installBtn = document.getElementById('install');
  var deferred = null;
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); deferred = e; installBtn.hidden = false; });
  installBtn.addEventListener('click', function () {
    if (!deferred) return;
    deferred.prompt();
    deferred.userChoice.finally(function () { deferred = null; installBtn.hidden = true; });
  });
  window.addEventListener('appinstalled', function () { installBtn.hidden = true; });

  // Show the live version from the version element only; the APK link always points to the latest release.
})();
