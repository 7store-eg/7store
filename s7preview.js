/* 7 Store preview.
   While the storefront is in maintenance, a signed-in admin gets the real page
   and everyone else keeps the update notice.

   How it works: the real page HTML lives in public.preview_pages, and that table
   only returns rows to a caller whose account is one of the two admin identities
   (row level security calls am_i_admin_listed()). A visitor with no session, or a
   signed-in customer, gets nothing back and never leaves the notice. The token is
   the normal Supabase access token, so it expires on its own.

   The sign-in box under the notice exists so an admin can open a session while
   the site is down; it takes the same Supabase password login as the store and
   refuses anyone who is not an admin at the data layer, not here.
*/
(function () {
  var SB = 'https://sqwwcgvtpbmhsksyrtol.supabase.co';
  var KEY = 'sb_publishable_zg1pd7on5tF3nU_rcrrZLA_uqDp_1oZ';
  var REF = 'sqwwcgvtpbmhsksyrtol';
  var STORE = 'sb-' + REF + '-auth-token';

  function token() {
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        if (!k || k.indexOf('sb-') !== 0 || k.indexOf('auth-token') < 0) continue;
        var raw = localStorage.getItem(k);
        if (!raw) continue;
        var v = JSON.parse(raw);
        if (v && v.access_token) return v.access_token;
        if (v && v.currentSession && v.currentSession.access_token) return v.currentSession.access_token;
      }
    } catch (e) {}
    return '';
  }

  function path() {
    var p = location.pathname || '/';
    if (p.slice(-11) === '/index.html') p = p.slice(0, -10);
    return p || '/';
  }

  function ask(p, t) {
    return fetch(SB + '/rest/v1/preview_pages?select=html&path=eq.' + encodeURIComponent(p), {
      headers: { apikey: KEY, authorization: 'Bearer ' + t }
    }).then(function (r) { return r.ok ? r.json() : null; });
  }

  var DESIGN = '20261213-0801';
  // the same file lives at the root of the new domain and under /7store/ on the
  // old github pages host, so take the base from the host that served this page
  var BASE = /github\.io$/.test(location.hostname) ? '/7store/' : '/';

  function show(html) {
    // the stored page carries the design stylesheet; give it a version so an
    // admin does not sit on an edge copy for four hours after a change
    html = html.replace(/(\/7store)?\/s7design\.css(\?[^"']*)?/g, BASE + 's7design.css?v=' + DESIGN);
    if (html.indexOf('s7design.js') < 0) {
      html = html.replace('</body>', '  <script defer src="' + BASE + 's7design.js?v=' + DESIGN + '"><\/script>\n</body>');
    }
    document.open();
    document.write(html);
    document.close();
  }

  var t = token();
  if (t) {
    var p = path();
    ask(p, t).then(function (rows) {
      if (rows && rows.length && rows[0].html) return rows[0].html;
      if (p.slice(-1) !== '/') return ask(p + '/', t).then(function (r2) {
        return (r2 && r2.length && r2[0].html) ? r2[0].html : '';
      });
      return '';
    }).then(function (html) {
      if (html) show(html);
      else wire();
    }).catch(wire);
    return;
  }
  wire();

  function wire() {
    var form = document.getElementById('s7in');
    if (!form) return;
    var u = document.getElementById('s7u');
    var pw = document.getElementById('s7p');
    var msg = document.getElementById('s7e');
    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var id = (u.value || '').trim();
      if (!id || !pw.value) { msg.textContent = 'اكتب البيانات كاملة'; return; }
      var email = /^01[0-9]{9}$/.test(id) ? 'p-' + id + '@phone.7store.app' : id.toLowerCase();
      msg.textContent = 'بندخل…';
      fetch(SB + '/auth/v1/token?grant_type=password', {
        method: 'POST',
        headers: { apikey: KEY, 'content-type': 'application/json' },
        body: JSON.stringify({ email: email, password: pw.value })
      }).then(function (r) { return r.json().then(function (j) { return { ok: r.ok, status: r.status, j: j }; }); })
        .then(function (res) {
          if (!res.ok || !res.j.access_token) {
            // a rejected password and a rate limit are different problems and the
            // owner hit this on the phone number, which belongs to the other admin
            if (res.status === 429) msg.textContent = 'محاولات كتير. استنى دقيقة وجرب تاني.';
            else if (/^01[0-9]{9}$/.test(id)) msg.textContent = 'الرقم ده مش مربوط بكلمة السر دي. جرب الإيميل بتاعك بدل الرقم.';
            else msg.textContent = 'الإيميل أو كلمة السر مش مظبوطة. جرب تاني، ولو نسيتها قول للدعم.';
            return;
          }
          try { localStorage.setItem(STORE, JSON.stringify(res.j)); } catch (e) {}
          msg.textContent = 'تمام، بنفتح المتجر…';
          location.reload();
        })
        .catch(function () { msg.textContent = 'مش قادرين ندخل دلوقتي، جرب تاني'; });
    });
  }
})();
