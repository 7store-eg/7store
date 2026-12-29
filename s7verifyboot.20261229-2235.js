/* 7 Store: after any sign-in, an account without a confirmed phone gets one step.
   Google and Facebook hand us a real, verified email but no phone, and the store
   only lets a confirmed number order or hold a balance. This asks for the number
   once, saves it on the profile (still unconfirmed), then hands over to the code
   screen in s7verify.js. Nothing here can mark a number confirmed: that happens
   server side when the code comes back on Telegram or WhatsApp.
*/
(function () {
  var SB = 'https://sqwwcgvtpbmhsksyrtol.supabase.co';
  var KEY = 'sb_publishable_zg1pd7on5tF3nU_rcrrZLA_uqDp_1oZ';
  var STORE = 'sb-sqwwcgvtpbmhsksyrtol-auth-token';
  var shown = false;

  function session() {
    try {
      var s = JSON.parse(localStorage.getItem(STORE) || 'null');
      if (!s) return null;
      if (s.access_token && s.user) return s;
      if (s.currentSession && s.currentSession.access_token) return s.currentSession;
    } catch (e) {}
    return null;
  }

  function api(path, opts, token) {
    var h = {apikey: KEY};
    if (token) h.Authorization = 'Bearer ' + token;
    if (opts && opts.body) h['Content-Type'] = 'application/json';
    return fetch(SB + path, Object.assign({}, opts || {}, {headers: h})).then(function (r) {
      return r.json().catch(function () { return null; });
    });
  }

  function sheet() {
    var box = document.createElement('div');
    box.id = 's7verify-sheet';
    box.style.cssText = 'position:fixed;inset:auto 0 0 0;z-index:9999;background:#14120C;border-top:1px solid #3b2f12;' +
      'box-shadow:0 -18px 40px rgba(0,0,0,.6);padding:16px 16px 20px;font-family:Cairo,system-ui,Tahoma,sans-serif;' +
      'color:#f4ead2;direction:rtl;text-align:right;max-height:80vh;overflow:auto';
    box.innerHTML = '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px">' +
      '<b style="font-size:15px">أكّد رقم موبايلك</b>' +
      '<button type="button" id="s7v-close" style="background:none;border:0;color:#a79b7e;font:inherit;font-size:18px;cursor:pointer">×</button></div>' +
      '<p style="margin:0 0 12px;font-size:12.5px;color:#a79b7e;line-height:1.9">' +
      'محتاجين نأكد رقمك مرة واحدة عشان تقدر تعمل طلبات وتستخدم المحفظة. الكود بيوصلك على تليجرام أو واتساب.</p>' +
      '<div id="s7v-body"></div>';
    document.body.appendChild(box);
    box.querySelector('#s7v-close').addEventListener('click', function () { box.remove(); });
    return box.querySelector('#s7v-body');
  }

  function askNumber(body, s, done) {
    body.innerHTML = '<label style="display:block;font-size:12px;color:#a79b7e;margin-bottom:6px">رقم الموبايل</label>' +
      '<input id="s7v-phone" inputmode="numeric" placeholder="01xxxxxxxxx" style="width:100%;padding:12px;border-radius:12px;' +
      'border:1px solid #2c2618;background:#0e0c08;color:#f4ead2;font:inherit;font-size:15px;margin-bottom:10px">' +
      '<button type="button" id="s7v-save" style="width:100%;padding:13px;border-radius:12px;border:0;font:inherit;' +
      'font-weight:900;background:#f5c542;color:#191307;cursor:pointer">كمّل</button>' +
      '<p id="s7v-err" style="color:#ff9a8a;font-size:12px;margin:8px 0 0"></p>';
    body.querySelector('#s7v-save').addEventListener('click', function () {
      var raw = (body.querySelector('#s7v-phone').value || '').replace(/\D/g, '');
      var err = body.querySelector('#s7v-err');
      if (!/^01[0125][0-9]{8}$/.test(raw)) { err.textContent = 'اكتب رقم مصري صح، مثال 01012345678'; return; }
      err.textContent = '';
      api('/rest/v1/rpc/set_my_phone', {
        method: 'POST',
        body: JSON.stringify({p_phone: raw})
      }, s.access_token).then(function (res) {
        if (!res || res.ok !== true) {
          err.textContent = (res && res.message) ? res.message : 'مش قادرين نحفظ الرقم دلوقتي';
          return;
        }
        done();
      });
    });
  }

  function start(body, s) {
    if (window.s7Verify && window.s7Verify.mount) {
      window.s7Verify.mount(body, {onDone: function () { setTimeout(function () {
        var b = document.getElementById('s7verify-sheet');
        if (b) b.remove();
      }, 1200); }});
      return;
    }
    body.innerHTML = '<p style="font-size:12.5px;color:#a79b7e">شاشة الكود مش متاحة دلوقتي. جرّب تحدّث الصفحة.</p>';
  }

  function run() {
    if (shown) return;
    var s = session();
    if (!s || !s.user || !s.user.id) return;
    shown = true;
    api('/rest/v1/profiles?select=phone,phone_verified&id=eq.' + s.user.id, {}, s.access_token).then(function (rows) {
      var p = rows && rows[0];
      if (!p || p.phone_verified) return;
      var body = sheet();
      var phone = String(p.phone || '').replace(/\D/g, '');
      if (!phone) askNumber(body, s, function () { start(body, s); });
      else start(body, s);
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { setTimeout(run, 1500); }, {once: true});
  } else {
    setTimeout(run, 1500);
  }
})();
