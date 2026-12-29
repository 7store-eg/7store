/* 7 Store — لينك «ربط المورد» في سايدبار لوحة التحكم.
   الصفحة نفسها (/admin/supplier/) بتتأكد من صلاحية الأدمن من السيرفر، واللينك هنا للشكل بس. */
(function () {
  if (!/\/admin(\/|$)/.test(location.pathname)) return;
  var BASE = location.pathname.indexOf('/7store') === 0 ? '/7store' : '';

  function place() {
    var a = document.querySelector('aside a[href*="/admin/logs"], [aria-label="أقسام الإدارة"] a[href*="/admin/logs"]');
    if (!a || !a.parentNode) return;
    if (document.getElementById('s7sup-nav')) return;
    var n = a.cloneNode(true);
    n.id = 's7sup-nav';
    n.classList.remove('active');
    n.removeAttribute('aria-current');
    n.setAttribute('href', BASE + '/admin/supplier/');
    n.textContent = '🔌 ربط المورد';
    var anchor = document.getElementById('s7lg-nav') || a;
    anchor.parentNode.insertBefore(n, anchor.nextSibling);
  }
  try { new MutationObserver(place).observe(document.body, { childList: true, subtree: true }); } catch (e) {}
  place();
  setTimeout(place, 800);
  setTimeout(place, 2000);
})();
