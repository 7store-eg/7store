/* 7 Store: keep offscreen pictures out of the first load.
   The storefront renders every game cover and package image at once, so a phone
   on a weak connection downloads the whole grid before it can scroll. This marks
   anything below the first screen as lazy and lets the browser fetch it when it
   comes close. Images already on screen are left alone.
*/
(function () {
  var seen = new WeakSet();
  function mark() {
    var vh = window.innerHeight || 800;
    var imgs = document.images;
    for (var i = 0; i < imgs.length; i++) {
      var im = imgs[i];
      if (seen.has(im) || im.getAttribute('loading')) continue;
      var r = im.getBoundingClientRect();
      if (r.top > vh * 1.2) {
        im.setAttribute('loading', 'lazy');
        im.setAttribute('decoding', 'async');
      }
      seen.add(im);
    }
  }
  var t = null;
  function soon() {
    if (t) return;
    t = setTimeout(function () { t = null; mark(); }, 200);
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', soon, {once: true});
  } else {
    soon();
  }
  try {
    new MutationObserver(soon).observe(document.documentElement, {childList: true, subtree: true});
  } catch (e) {}
})();
