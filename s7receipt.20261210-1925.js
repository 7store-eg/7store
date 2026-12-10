/* 7 Store admin — مسح إيصال التحويل
   Isolated admin-only control. Loads on /admin pages only.
   Talks to the Supabase Storage API directly with the signed-in admin session.
   Nothing here touches the customer path. */
(function () {
  var SB = 'https://sqwwcgvtpbmhsksyrtol.supabase.co';
  var KEY = 'sb_publishable_zg1pd7on5tF3nU_rcrrZLA_uqDp_1oZ';
  var TOKEN_KEY = 'sb-sqwwcgvtpbmhsksyrtol-auth-token';
  var FLASH = 's7receipt_flash';
  var BTN_ATTR = 'data-s7receipt';

  if (!/\/admin(\/|$)/.test(location.pathname)) return;

  function token() {
    try {
      var raw = localStorage.getItem(TOKEN_KEY);
      if (!raw) return '';
      var v = JSON.parse(raw);
      return (v && (v.access_token || (v.currentSession && v.currentSession.access_token))) || '';
    } catch (e) { return ''; }
  }

  function parseRef(url) {
    var m = String(url || '').match(/\/storage\/v1\/object\/(?:sign|public|authenticated)\/([^/]+)\/(.+?)(?:\?|$)/);
    if (!m) return null;
    return { bucket: decodeURIComponent(m[1]), path: decodeURIComponent(m[2]) };
  }

  function flash(text, ok) {
    var el = document.getElementById('s7receipt-flash');
    if (!el) {
      el = document.createElement('div');
      el.id = 's7receipt-flash';
      el.style.cssText = 'position:fixed;z-index:99999;inset-inline:16px;top:14px;max-width:520px;margin:auto;padding:12px 14px;' +
        'border-radius:12px;font:700 14px/1.6 Cairo,system-ui,sans-serif;direction:rtl;box-shadow:0 10px 30px rgba(0,0,0,.45)';
      document.body.appendChild(el);
    }
    el.textContent = text;
    el.style.background = ok ? 'rgba(22,101,52,.97)' : 'rgba(127,29,29,.97)';
    el.style.color = '#fff';
    el.style.border = '1px solid ' + (ok ? 'rgba(74,222,128,.5)' : 'rgba(248,113,113,.5)');
    clearTimeout(el._t);
    el._t = setTimeout(function () { el.style.display = 'none'; }, 9000);
  }

  function orderRef() {
    var t = document.querySelector('.sheet-title, .modal-title, [class*="sheet"] h2, [class*="modal"] h2, h2, h3');
    var all = document.querySelectorAll('h1,h2,h3,div,span');
    for (var i = 0; i < all.length; i++) {
      var s = (all[i].textContent || '').trim();
      if (/^طلب\s+7S-\d{6}-\d{4}$/.test(s)) return s.replace(/^طلب\s+/, '');
    }
    return '';
  }

  function makeButton(img) {
    var a = img.closest('a') || img;
    if (!a || a.parentNode.querySelector('[' + BTN_ATTR + ']')) return;
    var b = document.createElement('button');
    b.setAttribute(BTN_ATTR, '1');
    b.type = 'button';
    b.textContent = 'مسح الإيصال';
    b.style.cssText = 'display:block;margin-top:10px;padding:9px 14px;border-radius:10px;cursor:pointer;' +
      'font:800 13px Cairo,system-ui,sans-serif;background:rgba(127,29,29,.35);color:#fecaca;' +
      'border:1px solid rgba(248,113,113,.55)';
    b.onclick = async function () {
      var ref = parseRef(img.getAttribute('src'));
      if (!ref) { flash('مش قادر أقرأ رابط الصورة. حدّث الصفحة وجرّب تاني.', false); return; }
      var refNo = orderRef();
      if (!b.getAttribute('data-confirm')) {
        b.setAttribute('data-confirm', '1');
        b.textContent = 'متأكد؟ دوس تاني للمسح';
        b.style.background = 'rgba(127,29,29,.85)';
        clearTimeout(b._t);
        b._t = setTimeout(function () {
          if (b.getAttribute('data-confirm')) {
            b.removeAttribute('data-confirm');
            b.textContent = 'مسح الإيصال';
            b.style.background = 'rgba(127,29,29,.35)';
          }
        }, 6000);
        return;
      }
      b.removeAttribute('data-confirm');
      var tk = token();
      if (!tk) { flash('الجلسة انتهت. سجّل الدخول تاني.', false); return; }
      b.disabled = true;
      b.textContent = 'بنمسح…';
      var msg = '';
      var ok = false;
      try {
        var res = await fetch(SB + '/storage/v1/object/' + ref.bucket + '/' + ref.path.split('/').map(encodeURIComponent).join('/'), {
          method: 'DELETE',
          headers: { apikey: KEY, Authorization: 'Bearer ' + tk }
        });
        if (res.ok) {
          ok = true;
          msg = 'تم مسح الإيصال' + (refNo ? ' للطلب ' + refNo : '') + '.';
        } else {
          var body = '';
          try { body = (await res.json()).message || ''; } catch (e) {}
          msg = 'تعذر مسح الإيصال' + (res.status ? ' (' + res.status + ')' : '') + (body ? ': ' + body : '');
        }
      } catch (e) {
        msg = 'تعذر الاتصال بالتخزين. جرّب تاني.';
      }
      if (ok) {
        msg = 'تم مسح الإيصال من التخزين' + (refNo ? ' للطلب ' + refNo : '') + '.';
        try {
          var raw2 = localStorage.getItem(TOKEN_KEY);
          var jwt2 = JSON.parse(raw2).access_token || '';
          var clr = await fetch(SB + '/rest/v1/rpc/admin_clear_proof', {
            method: 'POST',
            headers: { apikey: KEY, Authorization: 'Bearer ' + jwt2, 'Content-Type': 'application/json' },
            body: JSON.stringify({ p_ref: refNo })
          });
          if (clr.ok) {
            msg += ' والمرجع اتشال من الطلب، فالكارت مش هيظهر تاني.';
          } else {
            var cb = '';
            try { cb = (await clr.json()).message || ''; } catch (e) {}
            msg += ' الصورة اتسمحت، لكن المرجع لسه في الطلب' + (cb ? ' (' + cb + ')' : '') + '.';
          }
        } catch (e) {
          msg += ' الصورة اتسمحت، لكن المرجع لسه في الطلب.';
        }
      }
      try { sessionStorage.setItem(FLASH, JSON.stringify({ m: msg, ok: ok })); } catch (e) {}
      setTimeout(function () { location.reload(); }, 400);
    };
    a.parentNode.appendChild(b);
  }

  function scan() {
    var imgs = document.querySelectorAll('img[alt="إثبات الدفع"]');
    for (var i = 0; i < imgs.length; i++) {
      if (imgs[i].getAttribute('src')) makeButton(imgs[i]);
    }
  }

  try {
    var f = sessionStorage.getItem(FLASH);
    if (f) {
      sessionStorage.removeItem(FLASH);
      var o = JSON.parse(f);
      setTimeout(function () { flash(o.m, o.ok); }, 600);
    }
  } catch (e) {}

  new MutationObserver(function () { scan(); }).observe(document.documentElement, { childList: true, subtree: true });
  if (document.readyState !== 'loading') setTimeout(scan, 1200); else document.addEventListener('DOMContentLoaded', function () { setTimeout(scan, 1200); });
})();
