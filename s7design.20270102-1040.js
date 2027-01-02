/* 7 Store design pass — the value line under every package price.
   With 39 packages on one page, the amount and the price alone do not tell a
   shopper which one is worth it. This writes one small line inside the price
   band: what 1,000 UC costs on that card. It only reads the card's own text,
   never changes the price or what gets ordered, and it re-applies itself when
   the tabs re-render the grid. If anything is unexpected it does nothing. */
(function () {
  var UNITS = 1000;

  function toLatin(s) {
    return String(s || '').replace(/[\u0660-\u0669]/g, function (c) {
      return String(c.charCodeAt(0) - 0x0660);
    });
  }

  function nums(s) {
    var t = toLatin(s).replace(/[0-9]+(\.[0-9]+)?\s*%/g, ' ').replace(/,/g, '');
    var m = t.match(/[0-9]+(\.[0-9]+)?/g);
    return m ? m.map(Number) : [];
  }

  function fmt(n) {
    return String(Math.round(n)).replace(/\B(?=(?:[0-9]{3})+(?![0-9]))/g, ',');
  }

  function stamp(card) {
    if (!card || card.getAttribute('data-s7u') === '1') return;
    var name = card.querySelector('b');
    var price = card.querySelector('strong');
    if (!name || !price) return;
    var uc = 0;
    nums(name.textContent).forEach(function (x) { uc += x; });
    var egp = nums(price.textContent)[0];
    if (!uc || !egp) return;
    var per = egp / uc * UNITS;
    if (!isFinite(per) || per <= 0) return;
    // the storefront speaks Arabic and English; follow whichever the card is in
    var cur = ((price.textContent || '').match(/[A-Za-z]{2,4}/) || [''])[0];
    var line = document.createElement('i');
    line.className = 's7-unit';
    line.textContent = cur
      ? fmt(per) + ' ' + cur + ' / 1,000 UC'
      : 'كل ألف بـ ' + fmt(per) + ' ج.م';
    price.appendChild(line);
    card.setAttribute('data-s7u', '1');
  }

  function run() {
    var cards = document.querySelectorAll('.product-package-grid .product-package');
    for (var i = 0; i < cards.length; i++) {
      try { stamp(cards[i]); } catch (e) {}
    }
  }

  var queued = false;
  function later() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(function () { queued = false; run(); });
  }

  function boot() {
    run();
    try { new MutationObserver(later).observe(document.body, { childList: true, subtree: true }); } catch (e) {}
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
