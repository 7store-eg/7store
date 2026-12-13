/* 7 Store admin panel — a stuck request must not freeze the panel.

   The panel counts its own open requests and shows "بنحمّل بيانات القسم…" while
   any of them is still running. On a phone a request can hang for minutes, and
   then every section looks like it never loads. This bounds each data request
   with a timeout, so a hung call fails like any other error: the panel shows its
   retry line and the rest of the section stays usable. */
(function () {
  var LIMIT = 12000;
  var orig = window.fetch;
  if (!orig) return;

  window.fetch = function (input, init) {
    try {
      var url = typeof input === 'string' ? input : (input && input.url) || '';
      if (!/supabase\.(co|in)\/(rest|functions)\/v1/.test(url)) return orig.apply(this, arguments);
      init = init || {};
      if (init.signal) return orig.apply(this, arguments);
      var ctl = new AbortController();
      var timer = setTimeout(function () { try { ctl.abort(); } catch (e) {} }, LIMIT);
      init.signal = ctl.signal;
      return orig.call(this, input, init).then(
        function (r) { clearTimeout(timer); return r; },
        function (e) { clearTimeout(timer); throw e; }
      );
    } catch (e) {
      return orig.apply(this, arguments);
    }
  };
})();
