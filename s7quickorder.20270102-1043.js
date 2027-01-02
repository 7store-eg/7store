/* 7 Store — the whole order on one phone screen, and errors that show up.
   The game page already has the player-ID field, the package grid and a
   "متابعة الطلب" button, but on a phone the button sits far below the fold, so
   people picked a package and left. This keeps a bar pinned to the bottom with
   the chosen price and one button that presses the page's own continue button,
   and it puts the price comparison right above the packages.
   It also reports JS errors to site_events (type "error"), because until now
   the funnel only had the six happy-path steps. */
(function () {
  var m = location.pathname.match(/\/g\/([a-z0-9-]+)\/?$/);
  if (!m) return;
  var slug = m[1];
  if (/\/admin/.test(location.pathname)) return;
  var SB = 'https://sqwwcgvtpbmhsksyrtol.supabase.co';
  var KEY = 'sb_publishable_zg1pd7on5tF3nU_rcrrZLA_uqDp_1oZ';
  var en = function () { return (document.documentElement.lang || '').indexOf('en') === 0; };
  var T = function (ar, eng) { return en() ? eng : ar; };

  /* ---- 1. price comparison, PUBG only (the numbers were checked there) ---- */
  function comparison() {
    if (slug !== 'pubg-mobile') return;
    if (document.getElementById('s7cmp')) return;
    var radio = document.querySelector('[role=radiogroup]') || document.querySelector('input[type=radio]');
    if (!radio) return;
    var box = radio.closest('[role=radiogroup]') || radio.parentElement;
    while (box && box.parentElement && box.getBoundingClientRect().height < 40) box = box.parentElement;
    var el = document.createElement('div');
    el.id = 's7cmp';
    el.style.cssText = 'margin:10px 0 4px;padding:9px 12px;border-radius:12px;font-size:12.5px;font-weight:800;' +
      'background:#12351f;color:#a7f3c0;border:1px solid #1f6b3a;display:flex;gap:8px;align-items:center';
    el.textContent = T('أرخص من كوداشوب بـ٩–١٥٪ على نفس الباقات', 'Cheaper than Codashop by 9–15% on the same packs');
    var host = box.parentElement || box;
    host.insertBefore(el, box);
  }

  /* ---- 2. no duplicate bar ----
     The game page already pins its own bottom bar with the chosen package, the
     price and the continue button the moment a package is picked (checked on a
     390px phone viewport). A second bar of ours sat on top of it showing a stale
     price, so it is gone: the comparison line and the error reporting are what
     this file adds now. */

  /* ---- 3. errors land in site_events so the funnel shows them ---- */
  var sent = {};
  function vid() {
    try {
      var v = localStorage.getItem('s7v');
      if (!v) {
        v = (crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2) + Date.now()).replace(/-/g, '').slice(0, 32);
        localStorage.setItem('s7v', v);
      }
      return v;
    } catch (e) { return String(Math.random()).slice(2) + '00000000'; }
  }
  function report(msg) {
    msg = String(msg || '').slice(0, 80);
    if (!msg || sent[msg]) return;
    sent[msg] = 1;
    try {
      fetch(SB + '/rest/v1/rpc/track_event', {
        method: 'POST', keepalive: true,
        headers: { apikey: KEY, Authorization: 'Bearer ' + KEY, 'content-type': 'application/json' },
        body: JSON.stringify({ p_vid: vid(), p_type: 'error', p_path: (location.pathname + '|' + msg).slice(0, 120), p_game: slug })
      }).catch(function () {});
    } catch (e) {}
  }
  window.addEventListener('error', function (e) { report(e && e.message); });
  window.addEventListener('unhandledrejection', function (e) { report('promise: ' + ((e && e.reason && e.reason.message) || (e && e.reason))); });

  /* ---- run ---- */
  function boot() {
    comparison();
    var queued = false;
    try {
      new MutationObserver(function () {
        if (queued) return;
        queued = true;
        setTimeout(function () { queued = false; comparison(); }, 300);
      }).observe(document.body, { childList: true, subtree: true });
    } catch (e) {}
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
