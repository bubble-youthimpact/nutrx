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

  /* App-style layout: roomy top header and a bottom tab bar (same pages as the site menu). */
  var css = [
    ':root.is-app{--nav-h:54px;--app-top:8px;--app-bar-h:64px}',
    '.is-app .nav{padding-top:var(--app-top)}',
    '.is-app .nav-inner{height:var(--nav-h)}',
    '.is-app .nav-links,.is-app .burger{display:none!important}',
    '.is-app .nav-signin-sm{display:inline-flex}',
    '.is-app .acct-sm{display:block}',
    '.is-app #acctSlot{display:none}',
    '.is-app .brand{font-size:24px}',
    '.is-app .m-backdrop{inset:calc(var(--nav-h) + var(--app-top)) 0 calc(var(--app-bar-h) + 8px) 0}',
    '.is-app .m-drawer{top:calc(var(--nav-h) + var(--app-top));bottom:calc(var(--app-bar-h) + 8px)}',
    '.is-app .toast{top:calc(var(--nav-h) + var(--app-top) + 16px)}',
    '.is-app body{padding-bottom:calc(var(--app-bar-h) + 8px)}',
    '.app-tabs{position:fixed;left:0;right:0;bottom:0;z-index:51;background:#154959;color:#fff;display:flex;justify-content:space-around;align-items:stretch;height:calc(var(--app-bar-h) + 8px);padding:0 4px 8px;box-shadow:0 -1px 0 rgba(255,255,255,.08)}',
    '.app-tabs a,.app-tabs button{flex:1;min-width:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;background:none;border:0;color:rgba(255,255,255,.72);text-decoration:none;font:600 11px/1.1 inherit;font-family:inherit;cursor:pointer;-webkit-tap-highlight-color:transparent;padding:6px 2px}',
    '.app-tabs svg{width:24px;height:24px}',
    '.app-tabs span{max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
    '.app-tabs .on,.app-tabs a.active,.app-tabs button[aria-expanded=true]{color:#AEE966}',
    '.app-kb .app-tabs{display:none}',
    '.app-kb body{padding-bottom:0}'
  ].join('\n');
  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  var IC = {
    home:'<path d="M3 11.5 12 4l9 7.5"/><path d="M5.5 10v9.5h13V10"/><path d="M10 19.5v-5h4v5"/>',
    shield:'<path d="M12 3 4.5 6v5.5c0 4.5 3.2 8 7.5 9.5 4.3-1.5 7.5-5 7.5-9.5V6L12 3z"/><path d="m9 12 2.2 2.2L15.5 10"/>',
    alert:'<path d="M12 3.5 2.5 20h19L12 3.5z"/><path d="M12 10v4.5"/><path d="M12 17.2v.01"/>',
    book:'<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21.5v-16z"/><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/>',
    menu:'<path d="M4 7h16M4 12h16M4 17h16"/>'
  };
  function svg(k){ return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + IC[k] + '</svg>'; }
  function tab(path, key, icon, label){
    return '<a href="' + path + '" data-path="' + path + '" data-nav="' + key + '">' + svg(icon) + '<span>' + label + '</span></a>';
  }
  var bar = document.createElement('nav');
  bar.className = 'app-tabs'; bar.setAttribute('aria-label', 'App navigation');
  bar.innerHTML = tab('/', 'home', 'home', 'Home') + tab('/verified-products', 'verified', 'shield', 'Verified') +
    tab('/fake-products', 'fake', 'alert', 'Fake') + tab('/series', 'series', 'book', 'Series') +
    '<button type="button" id="appMore" aria-expanded="false" aria-controls="mDrawer">' + svg('menu') + '<span>More</span></button>';
  document.body.appendChild(bar);

  /* the page may have routed before the bar existed: mark the current tab */
  (function(){
    var seg = location.pathname.replace(/^\/+|\/+$/g, '').split('/')[0];
    var key = { '': 'home', 'verified-products': 'verified', 'fake-products': 'fake', 'series': 'series' }[seg];
    if (key) { var cur = bar.querySelector('[data-nav="' + key + '"]'); if (cur) cur.classList.add('active'); }
  })();
  var more = bar.querySelector('#appMore');
  more.addEventListener('click', function(){ var b = document.getElementById('burger'); if (b) b.click(); });
  var drawerEl = document.getElementById('mDrawer');
  function syncMore(){ more.setAttribute('aria-expanded', drawerEl && drawerEl.classList.contains('open') ? 'true' : 'false'); }
  if (drawerEl && window.MutationObserver) new MutationObserver(syncMore).observe(drawerEl, { attributes: true, attributeFilter: ['class'] });
  /* tapping the current tab scrolls to top */
  bar.addEventListener('click', function(e){
    var a = e.target.closest && e.target.closest('a'); if (a && a.classList.contains('active')) window.scrollTo({ top: 0, behavior: 'smooth' });
  });
  /* hide the tab bar while the keyboard is open */
  var kbT;
  function kb(on){ clearTimeout(kbT); kbT = setTimeout(function(){ document.documentElement.classList.toggle('app-kb', on); }, on ? 0 : 150); }
  document.addEventListener('focusin', function(e){ if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) kb(true); });
  document.addEventListener('focusout', function(){ kb(false); });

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
