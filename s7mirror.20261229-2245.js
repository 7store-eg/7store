/* 7 Store — the github.io mirror is retired.
   GitHub Pages keeps re-publishing this branch on every push and refuses to be
   switched off, so the copy there sends its visitors to the live domain instead:
   same path, same query. The check is on the hostname, so on 7store.dpdns.org
   this file does nothing at all. */
(function () {
  var h = location.hostname;
  if (!/(^|\.)github\.io$/i.test(h)) return;
  var p = location.pathname.replace(/^\/7store(?=\/|$)/, '') || '/';
  location.replace('https://7store.dpdns.org' + p + location.search + location.hash);
})();
