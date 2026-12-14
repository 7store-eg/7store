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

  /* ---- 2. one bar: price + the page's own continue button ---- */
  function continueBtn() {
    var list = Array.prototype.slice.call(document.querySelectorAll('button'));
    for (var i = 0; i < list.length; i++) {
      var t = (list[i].textContent || '').trim();
      if (/^متابعة الطلب|^Continue/.test(t)) return list[i];
    }
    return null;
  }
  function chosen() {
    var r = document.querySelector('[role=radio][aria-checked=true]') || document.querySelector('input[type=radio]:checked');
    if (!r) return '';
    var card = r.closest('label') || r.parentElement;
    var txt = card ? (card.textContent || '').replace(/\s+/g, ' ').trim() : '';
    var pm = txt.match(/([\d,٬]+(?:\.\d+)?)\s*(ج\.م|EGP)/);
    var name = txt.replace(/([\d,٬]+(?:\.\d+)?)\s*(ج\.م|EGP)[\s\S]*$/, '').trim();
    return (name ? name + ' — ' : '') + (pm ? pm[1] + ' ' + pm[2] : '');
  }

  var bar, barText, barBtn;
  function buildBar() {
    bar = document.createElement('div');
    bar.id = 's7qbar';
    bar.style.cssText = 'position:fixed;left:0;right:0;bottom:0;z-index:60;display:none;gap:10px;align-items:center;' +
      'justify-content:space-between;padding:10px 12px calc(10px + env(safe-area-inset-bottom));' +
      'background:rgba(13,14,18,.97);border-top:1px solid #3a3320;box-shadow:0 -8px 24px rgba(0,0,0,.45)';
    barText = document.createElement('div');
    barText.style.cssText = 'font-size:12px;color:#e8e2d2;line-height:1.35;flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap';
    barBtn = document.createElement('button');
    barBtn.type = 'button';
    barBtn.style.cssText = 'border:0;border-radius:12px;padding:11px 16px;font:inherit;font-weight:900;cursor:pointer;' +
      'background:linear-gradient(180deg,#ffd34a,#e8b52a);color:#211900;white-space:nowrap';
    barBtn.textContent = T('متابعة الطلب ←', 'Continue →');
    barBtn.addEventListener('click', function () {
      var b = continueBtn();
      if (!b) { tick(); return; }
      b.scrollIntoView({ block: 'center' });
      b.click();
    });
    bar.appendChild(barText);
    bar.appendChild(barBtn);
    document.body.appendChild(bar);
  }

  /* the app itself pins a bar with the chosen price once a package is picked —
     if its continue button already sits in a fixed/sticky box, mine is a duplicate
     and stays out of the way. */
  function ownBar() {
    var b = continueBtn();
    if (!b) return null;
    var el = b, n = 0;
    while (el && el !== document.body && n++ < 14) {
      var p = getComputedStyle(el).position;
      if (p === 'fixed' || p === 'sticky') return el;
      el = el.parentElement;
    }
    return null;
  }

  function tick() {
    var b = continueBtn();
    if (!b || ownBar()) { if (bar && bar.style.display !== 'none') bar.style.display = 'none'; return; }
    if (!bar) buildBar();
    var c = chosen() || T('اختار باقة الأول', 'Pick a package first');
    /* write only when the value changed: assigning textContent replaces the text
       node every time, which is a DOM mutation, which wakes the observer below,
       which calls tick again — that is how this hung a phone. */
    if (barText.textContent !== c) barText.textContent = c;
    if (bar.style.display !== 'flex') bar.style.display = 'flex';
    if (document.body.style.paddingBottom !== '76px') document.body.style.paddingBottom = '76px';
  }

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
    tick();
    var queued = false;
    try {
      new MutationObserver(function () {
        if (queued) return;
        queued = true;
        setTimeout(function () { queued = false; comparison(); tick(); }, 300);
      }).observe(document.body, { childList: true, subtree: true });
    } catch (e) {}
    setInterval(tick, 1200);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
