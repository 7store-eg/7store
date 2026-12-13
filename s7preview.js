/* 7 Store preview.
   While the storefront is in maintenance, a signed-in admin gets the real page
   and everyone else keeps the update notice.

   How it works: the real page HTML lives in public.preview_pages, and that table
   only returns rows to a caller whose account is one of the two admin identities
   (row level security calls am_i_admin_listed()). A visitor with no session, or a
   signed-in customer, gets nothing back and never leaves the notice. The token is
   the normal Supabase access token, so it expires on its own.
*/
(function () {
  var SB = 'https://sqwwcgvtpbmhsksyrtol.supabase.co';
  var KEY = 'sb_publishable_zg1pd7on5tF3nU_rcrrZLA_uqDp_1oZ';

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

  function ask(p) {
    return fetch(SB + '/rest/v1/preview_pages?select=html&path=eq.' + encodeURIComponent(p), {
      headers: { apikey: KEY, authorization: 'Bearer ' + t }
    }).then(function (r) { return r.ok ? r.json() : null; });
  }

  var t = token();
  if (!t) return;
  var p = path();

  ask(p).then(function (rows) {
    if (rows && rows.length && rows[0].html) return rows[0].html;
    if (p.slice(-1) !== '/') return ask(p + '/').then(function (r2) {
      return (r2 && r2.length && r2[0].html) ? r2[0].html : '';
    });
    return '';
  }).then(function (html) {
    if (!html) return;
    document.open();
    document.write(html);
    document.close();
  }).catch(function () {});
})();
