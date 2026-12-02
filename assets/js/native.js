/* Nutrx Android app bridge.
   Loaded by app.js only inside the Android app (Capacitor). Does nothing in a normal browser. */
(function(){
  var C = window.Capacitor;
  if (!C || !C.isNativePlatform || !C.isNativePlatform() || !C.nativePromise) return;
  document.documentElement.classList.add('is-app');

  function call(plugin, method, opts){ return C.nativePromise(plugin, method, opts || {}); }
  function listen(plugin, eventName, cb){ C.nativeCallback(plugin, 'addListener', { eventName: eventName }, cb); }

  function openUrl(url){
    try { url = new URL(url, location.href).href; } catch(e){}
    return call('Browser', 'open', { url: url }).catch(function(){});
  }

  /* Google blocks "Continue with Google" inside an app's web view, so use Android's account picker. */
  function googleIdToken(){
    return call('FirebaseAuthentication', 'signInWithGoogle', {}).then(function(r){
      var t = r && r.credential && r.credential.idToken;
      if (!t) return Promise.reject({ code: 'auth/popup-closed-by-user' });
      return t;
    }).catch(function(e){
      var m = String((e && (e.message || e.code)) || '');
      if (/cancel|12501|dismiss/i.test(m)) return Promise.reject({ code: 'auth/popup-closed-by-user' });
      return Promise.reject(e);
    });
  }

  window.NutrxNative = { isApp: true, openUrl: openUrl, googleIdToken: googleIdToken };

  /* Outside links (FDA, stores, videos) and PDFs open outside the app. */
  function isOwnHost(h){ return h === location.hostname || /(^|\.)nutrx\.org$/i.test(h); }
  document.addEventListener('click', function(e){
    var a = e.target.closest && e.target.closest('a[href]'); if (!a) return;
    var href = a.getAttribute('href') || '';
    if (!/^(https?:)?\/\//i.test(href) && !/\.pdf(\?|#|$)/i.test(href)) return;   // relative page links stay in the app (PDFs excepted)
    var u; try { u = new URL(a.href, location.href); } catch(err){ return; }
    if (!/^https?:$/.test(u.protocol)) return;
    if (isOwnHost(u.hostname) && !/\.pdf$/i.test(u.pathname)) return;
    e.preventDefault(); e.stopPropagation(); openUrl(u.href);
  }, true);

  /* Android back button: close menus and pop-ups first, then go back a page; on Home press twice to exit. */
  var lastBack = 0, toastT;
  function say(msg){
    var t = document.getElementById('toast'); if (!t) return;
    t.textContent = msg; t.classList.add('show'); clearTimeout(toastT);
    toastT = setTimeout(function(){ t.classList.remove('show'); }, 2000);
  }
  listen('App', 'backButton', function(ev){
    var drawer = document.getElementById('mDrawer');
    if (drawer && drawer.classList.contains('open')) { var bd = document.getElementById('mBackdrop'); if (bd) bd.click(); return; }
    var ov = document.querySelector('.overlay.show');
    if (ov) { var x = ov.querySelector('[data-close]'); if (x) x.click(); return; }
    if (ev && ev.canGoBack) { history.back(); return; }
    var now = Date.now();
    if (now - lastBack < 2000) { call('App', 'exitApp'); return; }
    lastBack = now; say('Press back again to exit');
  });
})();
