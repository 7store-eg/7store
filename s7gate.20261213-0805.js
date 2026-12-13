/* 7 Store: the maintenance switch, read by every page.
   The owner flips it from /admin/maintenance/ and the store closes or opens on the next
   page load, with no deploy. The check is one tiny public call; when the store is open it
   costs nothing and changes nothing. The admin pages and the notice itself are skipped so
   he can always reach the switch that turns it back on.

   Closing means sending the visitor to /maintenance/, which is a real page on the host, so
   this never depends on document.write working from a deferred script. Orders are refused
   on the server while the switch is on, so a visitor who somehow stays on a product page
   still cannot order.
*/
(function () {
  var SB = 'https://sqwwcgvtpbmhsksyrtol.supabase.co';
  var KEY = 'sb_publishable_zg1pd7on5tF3nU_rcrrZLA_uqDp_1oZ';
  var p = location.pathname || '/';

  if (p.indexOf('/admin') === 0 || p.indexOf('/maintenance') === 0) return;

  fetch(SB + '/rest/v1/rpc/maintenance_state', {
    method: 'POST',
    headers: {apikey: KEY, 'content-type': 'application/json'},
    body: '{}'
  }).then(function (r) { return r.json(); }).then(function (s) {
    if (!s || s.on !== true) return;
    location.replace('/maintenance/');
  }).catch(function () {});
})();
