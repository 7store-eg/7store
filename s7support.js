/* 7 Store — رسائل الدعم في لوحة الأدمن.
   بيضيف لينك في السايدبار يودّي على صفحة رسائل الدعم. الصلاحيات بتتأكد من
   السيرفر (الدالة نفسها بترفض أي حد مش أدمن)، واللينك هنا للشكل بس. */
(function () {
  if (!/\/admin(\/|$)/.test(location.pathname)) return;
  var BASE = location.pathname.indexOf('/7store') === 0 ? '/7store' : '';

  function place() {
    var a = document.querySelector('aside a[href*="/admin/logs"], [aria-label="أقسام الإدارة"] a[href*="/admin/logs"]');
    if (!a || !a.parentNode) return;
    if (document.getElementById('s7sp-nav')) return;
    var n = a.cloneNode(true);
    n.id = 's7sp-nav';
    n.classList.remove('active');
    n.removeAttribute('aria-current');
    n.setAttribute('href', BASE + '/admin/support/');
    n.textContent = '📨 رسائل الدعم';
    a.parentNode.insertBefore(n, a.nextSibling);
  }
  try { new MutationObserver(place).observe(document.body, { childList: true, subtree: true }); } catch (e) {}
  place();
  setTimeout(place, 800);
  setTimeout(place, 2000);
  function placeLogins() {
    var a = document.querySelector('aside a[href*="/admin/logs"], [aria-label="أقسام الإدارة"] a[href*="/admin/logs"]');
    if (!a || !a.parentNode) return;
    if (document.getElementById('s7lg-nav')) return;
    var n = a.cloneNode(true);
    n.id = 's7lg-nav';
    n.classList.remove('active');
    n.removeAttribute('aria-current');
    n.setAttribute('href', BASE + '/admin/logins/');
    n.textContent = '🔐 سجل الدخول';
    a.parentNode.insertBefore(n, a.nextSibling);
  }
  try { new MutationObserver(placeLogins).observe(document.body, { childList: true, subtree: true }); } catch (e) {}
  placeLogins();
  setTimeout(placeLogins, 800);
  setTimeout(placeLogins, 2000);
  function placeMaintenance() {
    var a = document.querySelector('aside a[href*="/admin/logs"], [aria-label="أقسام الإدارة"] a[href*="/admin/logs"]');
    if (!a || !a.parentNode) return;
    if (document.getElementById('s7mt-nav')) return;
    var n = a.cloneNode(true);
    n.id = 's7mt-nav';
    n.classList.remove('active');
    n.removeAttribute('aria-current');
    n.setAttribute('href', BASE + '/admin/maintenance/');
    n.textContent = '🚦 فتح وغلق المتجر';
    a.parentNode.insertBefore(n, a.nextSibling);
  }
  try { new MutationObserver(placeMaintenance).observe(document.body, { childList: true, subtree: true }); } catch (e) {}
  placeMaintenance();
  setTimeout(placeMaintenance, 800);
  setTimeout(placeMaintenance, 2000);
})();
