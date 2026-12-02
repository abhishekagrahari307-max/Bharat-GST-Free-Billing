/* Bharat GST Free Billing - Three-Stage Non-Destructive Boot & Failover Guard.
   Stage 1: Clears stale offline Service Worker / asset caches once per session
            if a module script fails to load or the app fails to mount.
   Stage 2: Enters Safe Mode (?safe=1) while keeping all IndexedDB &
            localStorage business data 100% untouched.
   Stage 3: On *.vercel.app, if Vercel returns 429/5xx, signals X-Bharat-Failover,
            or fails to boot while GitHub Pages is reachable online, redirects
            cleanly to the High-Availability GitHub Mirror (preserving paths &
            query params, respecting ?stay=vercel, and protecting local data). */
(function () {
  var RETRY_KEY = 'fgsb-boot-retry';
  var SAFE_KEY = 'bharat_gst_boot_rescue_step';
  var GITHUB_MIRROR_ORIGIN = 'https://abhishekagrahari307-max.github.io';
  var GITHUB_MIRROR_BASE = '/Bharat-GST-Free-Billing';
  var isSafe = false;
  var stayVercel = false;
  var forceGithub = false;
  var isVercel = /\.vercel\.app$/i.test(location.hostname || '');

  // Anti-Clickjacking frame-busting guard on production hosts (protects static mirrors too)
  try {
    if (window.self !== window.top && (/\.github\.io$|^bharat-gst-free-billing\.vercel\.app$/i.test(location.hostname || ''))) {
      var sameParent = false;
      try { sameParent = window.top.location.origin === window.location.origin; } catch { sameParent = false; }
      if (!sameParent) {
        window.top.location = window.self.location.href;
        return;
      }
    }
  } catch { /* ignore */ }

  try {
    var params = new URLSearchParams(location.search);
    isSafe = params.get('safe') === '1';
    stayVercel = params.get('stay') === 'vercel' || params.get('nofailover') === '1';
    forceGithub = params.get('simulate_failover') === '1' || params.get('force_github') === '1';
  } catch { /* ignore */ }

  function buildMirrorUrl(reason) {
    var subPath = location.pathname || '/';
    if (subPath.indexOf(GITHUB_MIRROR_BASE) === 0) {
      subPath = subPath.slice(GITHUB_MIRROR_BASE.length) || '/';
    }
    if (subPath.charAt(0) !== '/') subPath = '/' + subPath;
    var target = new URL(GITHUB_MIRROR_ORIGIN + GITHUB_MIRROR_BASE + subPath);
    try {
      var cur = new URLSearchParams(location.search);
      cur.forEach(function (v, k) {
        if (k === 'simulate_failover' || k === 'force_github' || k === 'safe') return;
        target.searchParams.set(k, v);
      });
    } catch { /* ignore */ }
    target.searchParams.set('failover_from', 'vercel');
    target.searchParams.set('failover_reason', reason || 'vercel-boot-rescue');
    target.hash = location.hash || '';
    return target.toString();
  }

  function hasLocalOriginDraftOrBills() {
    try {
      if (sessionStorage.getItem('gst_invoiceDraft')) return true;
      if (localStorage.getItem('gst_profile') || localStorage.getItem('fgsb_has_local_bills') === '1') return true;
    } catch { /* ignore */ }
    return false;
  }

  function tryFailoverToGitHub(reason, fallbackFn) {
    if (!isVercel || stayVercel) {
      if (fallbackFn) fallbackFn();
      return;
    }
    if (!forceGithub && hasLocalOriginDraftOrBills()) {
      if (fallbackFn) fallbackFn();
      return;
    }
    var done = false;
    var timer = setTimeout(function () {
      if (done) return;
      done = true;
      if (fallbackFn) fallbackFn();
    }, 3500);

    fetch(GITHUB_MIRROR_ORIGIN + GITHUB_MIRROR_BASE + '/version.json?probe=' + Date.now(), { cache: 'no-store' })
      .then(function (r) {
        if (done) return;
        done = true;
        clearTimeout(timer);
        if (r && r.ok) {
          location.replace(buildMirrorUrl(reason));
        } else if (fallbackFn) {
          fallbackFn();
        }
      })
      .catch(function () {
        if (done) return;
        done = true;
        clearTimeout(timer);
        if (fallbackFn) fallbackFn();
      });
  }

  if (isVercel && forceGithub && !stayVercel) {
    location.replace(buildMirrorUrl('simulated-failover'));
    return;
  }

  if (isSafe && navigator.serviceWorker) {
    navigator.serviceWorker.getRegistrations()
      .then(function (regs) { return Promise.all(regs.map(function (r) { return r.unregister(); })); })
      .catch(function () {});
  }

  function enterSafeMode() {
    if (isSafe) return;
    try {
      if (sessionStorage.getItem(SAFE_KEY) === 'safe') return;
      sessionStorage.setItem(SAFE_KEY, 'safe');
    } catch { return; }
    var next = new URL(location.href);
    next.searchParams.set('safe', '1');
    location.replace(next.toString());
  }

  function clearAndReload() {
    var alreadyRetried = false;
    try {
      alreadyRetried = sessionStorage.getItem(RETRY_KEY) === '1';
      if (!alreadyRetried) sessionStorage.setItem(RETRY_KEY, '1');
    } catch { return; }

    if (alreadyRetried) {
      tryFailoverToGitHub('vercel-boot-timeout', enterSafeMode);
      return;
    }

    var jobs = [];
    if (navigator.serviceWorker) {
      jobs.push(navigator.serviceWorker.getRegistrations().then(function (regs) {
        return Promise.all(regs.map(function (r) { return r.unregister(); }));
      }));
    }
    if (window.caches) {
      jobs.push(caches.keys().then(function (keys) {
        return Promise.all(keys.map(function (k) { return caches.delete(k); }));
      }));
    }
    Promise.all(jobs).catch(function () {}).then(function () { location.reload(); });
  }

  function recover() {
    if (isVercel && !stayVercel) {
      fetch('./version.json?check=' + Date.now(), { cache: 'no-store' })
        .then(function (r) {
          var hdr = (r.headers && r.headers.get && r.headers.get('x-bharat-failover')) || '';
          if (hdr === 'github-pages' || r.status === 429 || r.status >= 500) {
            tryFailoverToGitHub('vercel-http-' + r.status, clearAndReload);
          } else {
            clearAndReload();
          }
        })
        .catch(function () {
          tryFailoverToGitHub('vercel-network-unreachable', clearAndReload);
        });
      return;
    }

    if (/\.github\.io$|\.netlify\.app$|\.pages\.dev$/i.test(location.hostname)) {
      clearAndReload();
      return;
    }
    fetch('./api/version', { cache: 'no-store' })
      .then(function (r) {
        var ct = (r.headers && r.headers.get && r.headers.get('content-type')) || '';
        if (r.ok && ct.indexOf('json') !== -1) clearAndReload();
      })
      .catch(function () {
        fetch('./version.json', { cache: 'no-store' })
          .then(function (r2) { if (r2.ok) clearAndReload(); })
          .catch(function () { /* genuinely offline or server stopped */ });
      });
  }

  window.addEventListener('error', function (e) {
    var t = e.target;
    if (t && t.tagName === 'SCRIPT' && t.type === 'module') recover();
  }, true);
  window.addEventListener('load', function () {
    setTimeout(function () { if (!window.__fgsbBooted) recover(); }, 4500);
    setTimeout(function () {
      if (!window.__fgsbBooted) tryFailoverToGitHub('vercel-mount-timeout', enterSafeMode);
    }, 8500);
  });
})();
