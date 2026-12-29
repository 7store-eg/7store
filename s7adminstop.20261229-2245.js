/* 7 Store admin — the stop/start button, always visible in the panel.

   The owner wanted the store switch in front of him, not buried in a section:
   one clear button in the panel header/sidebar that stops the storefront (and
   brings it back), with a confirm first. It calls the same server function the
   switch page uses, so the state, the log line and who flipped it are the same.
*/
(function () {
  var SB = 'https://sqwwcgvtpbmhsksyrtol.supabase.co';
  var KEY = 'sb_publishable_zg1pd7on5tF3nU_rcrrZLA_uqDp_1oZ';

  function token() {
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        if (!k || k.indexOf('sb-') !== 0 || k.indexOf('auth-token') < 0) continue;
        var v = JSON.parse(localStorage.getItem(k) || '{}');
        if (v && v.access_token) return v.access_token;
        if (v && v.currentSession && v.currentSession.access_token) return v.currentSession.access_token;
      }
    } catch (e) {}
    return '';
  }

  function rpc(name, body, t) {
    return fetch(SB + '/rest/v1/rpc/' + name, {
      method: 'POST',
      headers: {
        apikey: KEY,
        authorization: 'Bearer ' + t,
        'content-type': 'application/json'
      },
      body: JSON.stringify(body || {})
    }).then(function (r) { return r.ok ? r.json().catch(function () { return null; }) : null; });
  }

  var state = { on: null, busy: false };

  function paint() {
    var stop = state.on === true;
    var label = state.on === null ? 'جارٍ التحقق…' : (stop ? 'فتح الموقع' : 'وقف الموقع');
    var bg = stop ? 'linear-gradient(180deg,#22c55e,#16a34a)' : 'linear-gradient(180deg,#ef4444,#b91c1c)';
    document.querySelectorAll('[data-s7stop]').forEach(function (b) {
      b.textContent = label;
      b.style.background = bg;
      b.disabled = state.busy || state.on === null;
      b.title = stop ? 'المتجر مقفول للزوار — اضغط لفتحه' : 'المتجر مفتوح — اضغط لوقفه';
    });
  }

  function flip() {
    if (state.busy || state.on === null) return;
    var t = token();
    if (!t) { alert('سجل دخولك الأول.'); return; }
    var goingDown = state.on === false;
    var msg = goingDown
      ? 'هتقفل المتجر للزوار حالًا؟ أي حد بيفتح الموقع هيشوف رسالة التحديث، والطلبات هتتوقف.'
      : 'هتفتح المتجر للزوار حالًا؟';
    if (!confirm(msg)) return;
    state.busy = true;
    paint();
    rpc('admin_maintenance_set', { p_on: goingDown, p_note: goingDown ? 'من لوحة التحكم' : 'من لوحة التحكم' }, t)
      .then(function (res) {
        return rpc('maintenance_state', {}, t).then(function (s) {
          if (s && typeof s.on === 'boolean') state.on = s.on;
          else if (res === null) state.on = null;
        });
      })
      .catch(function () {})
      .then(function () {
        state.busy = false;
        paint();
      });
  }

  function button(extra) {
    var b = document.createElement('button');
    b.type = 'button';
    b.setAttribute('data-s7stop', '1');
    b.textContent = 'جارٍ التحقق…';
    b.style.cssText = 'border:0;border-radius:12px;padding:11px 16px;font:inherit;font-weight:900;' +
      'color:#fff;cursor:pointer;box-shadow:0 4px 14px rgba(0,0,0,.35);' + (extra || '');
    b.addEventListener('click', flip);
    return b;
  }

  var placed = false;
  function place() {
    if (placed) return true;
    var side = document.querySelector('.admin-side');
    var head = document.querySelector('.admin-mobile-head');
    if (!side && !head) return false;
    if (side) {
      var wrap = document.createElement('div');
      wrap.style.cssText = 'padding:10px 14px 4px';
      wrap.appendChild(button('width:100%'));
      var brand = side.querySelector('.brand');
      if (brand && brand.nextSibling) side.insertBefore(wrap, brand.nextSibling);
      else side.insertBefore(wrap, side.firstChild);
    }
    if (head) {
      var hb = button('font-size:12.5px;padding:9px 13px;margin-inline-start:8px');
      head.appendChild(hb);
    }
    placed = true;
    paint();
    return true;
  }

  function boot() {
    var tries = 0;
    (function loop() {
      if (place() || tries++ > 40) return;
      setTimeout(loop, 250);
    })();
    var t = token();
    if (!t) return;
    rpc('maintenance_state', {}, t).then(function (s) {
      if (s && typeof s.on === 'boolean') { state.on = s.on; paint(); }
    }).catch(function () {});
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
