/* 7 Store — لوحة التحكم على الموبايل: تسمية خانات الجدول + أول رسم سريع.
   (1) كل خانة في الجدول بتاخد اسم عمودها في data-s7label، والـCSS بيحولها لكارت
       على شاشة التليفون، فمفيش سكرول أفقي ومفيش أعمدة ضايعة.
   (2) الجداول الطويلة (500 طلب / 500 مستخدم) كانت بتبني كل الصفوف مرة واحدة
       فيتعلّق التليفون؛ بنعرض أول 60 صف وزر «عرض كل الصفوف» للباقي. */
(function () {
  var FIRST = 60;

  function headerTexts(tbl) {
    var out = [];
    var ths = tbl.querySelectorAll('thead tr:last-child th');
    for (var i = 0; i < ths.length; i++) out.push((ths[i].textContent || '').replace(/\s+/g, ' ').trim());
    return out;
  }

  function decorate(tbl) {
    if (!tbl || tbl.dataset.s7ready === '1') return;
    var labels = headerTexts(tbl);
    var rows = tbl.querySelectorAll('tbody tr');
    if (!rows.length) return;
    tbl.dataset.s7ready = '1';

    for (var r = 0; r < rows.length; r++) {
      var tds = rows[r].children;
      for (var c = 0; c < tds.length; c++) {
        if (tds[c].hasAttribute('data-s7label')) continue;
        var t = labels[c] || '';
        tds[c].setAttribute('data-s7label', t.length > 22 ? t.slice(0, 22) + '…' : t);
      }
      if (r >= FIRST) rows[r].style.display = 'none';
    }

    if (rows.length > FIRST) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 's7more';
      btn.textContent = 'عرض كل الصفوف (' + rows.length + ')';
      btn.addEventListener('click', function () {
        for (var i = FIRST; i < rows.length; i++) rows[i].style.display = '';
        btn.remove();
      });
      var host = tbl.parentNode;
      if (host) host.insertBefore(btn, tbl.nextSibling);
    }
  }

  function sweep() {
    var tables = document.querySelectorAll('table');
    for (var i = 0; i < tables.length; i++) decorate(tables[i]);
  }

  var queued = false;
  function schedule() {
    if (queued) return;
    queued = true;
    setTimeout(function () { queued = false; sweep(); }, 200);
  }

  function boot() {
    sweep();
    try {
      new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true });
    } catch (e) {}
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
