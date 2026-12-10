/* 7 Store admin — sidebar tidy-up.
   The everyday screens stay in the sidebar. The secondary ones (سجل الأدمن،
   كول سنتر، المحذوفات، محافظ العملاء، العروض وشهادات العملاء، الإعدادات والدفع،
   طلبات تأكيد الـ ID، إعلانات الموقع) move inside one collapsible group called
   الأقسام. Nothing is deleted: every screen keeps the same link, one tap away.
   Links are moved, not cloned, so the panel's own navigation and the "new"
   counters keep working. Loads on /admin pages only. */
(function () {
  if (!/\/admin(\/|$)/.test(location.pathname)) return;

  var OPEN_KEY = 's7side.grp.open';
  /* order of the rows inside the group */
  var KEYS = [
    { k: 'logs', sel: 'a[href*="/admin/logs"]' },
    { k: 'idq', text: 'طلبات تأكيد الـ ID' },
    { k: 'trash', sel: 'a[href*="/admin/trash"]' },
    { k: 'wallets', sel: 'a[href*="/admin/wallets"]' },
    { k: 'merch', sel: 'a[href*="/admin/merch"]' },
    { k: 'settings', sel: 'a[href*="/admin/settings"]' },
    { k: 'ads', text: 'إعلانات الموقع' }
  ];
  /* routes that live inside the group: the group opens itself there */
  var GROUP_PATHS = ['/admin/logs', '/admin/trash', '/admin/wallets', '/admin/merch', '/admin/settings'];

  var css = document.createElement('style');
  css.textContent = [
    '#s7-grp{display:contents}',
    '#s7-grp-h{grid-column:1/-1;justify-content:space-between;width:100%;background:transparent;border:1px solid transparent;font-family:inherit;text-align:start}',
    '#s7-grp-h .s7-chev{transition:transform .18s;font-size:11px;opacity:.75}',
    '#s7-grp.is-open #s7-grp-h .s7-chev{transform:rotate(90deg)}',
    '#s7-grp-b{display:contents}',
    '#s7-grp-b.is-closed{display:none!important}',
    '#s7-grp-b .admin-link{padding-inline-start:22px}',
    '@media (max-width:760px){#s7-grp-b .admin-link{padding-inline-start:12px}}'
  ].join('\n');
  document.head.appendChild(css);

  function aside() {
    return document.querySelector('aside.admin-side') || document.querySelector('[aria-label="أقسام الإدارة"]');
  }
  function inGroup(n) { return !!(n && n.closest && n.closest('#s7-grp')); }
  function matches(el, def) {
    if (!el || !el.isConnected) return false;
    if (def.sel) return el.matches(def.sel);
    if (el.tagName !== 'BUTTON') return false;
    return (el.textContent || '').trim().indexOf(def.text) === 0;
  }
  /* the live node for a key: one the panel still owns, else the one already
     sitting in the group */
  function live(def) {
    var inside = null, outside = null, a = aside();
    if (!a) return null;
    var scope = def.sel ? (a.querySelectorAll(def.sel).length ? a.querySelectorAll(def.sel) : document.querySelectorAll(def.sel))
      : document.querySelectorAll('button');
    for (var i = 0; i < scope.length; i++) {
      var el = scope[i];
      if (!matches(el, def)) continue;
      if (inGroup(el)) { if (!inside) inside = el; }
      else if (!outside) outside = el;
    }
    return outside || inside;
  }

  var head, body, open = false;
  try { open = localStorage.getItem(OPEN_KEY) === '1'; } catch (e) {}
  var onGroupPage = GROUP_PATHS.some(function (p) { return location.pathname.indexOf(p) > -1; });

  function setOpen(v) {
    open = !!v;
    var g = document.getElementById('s7-grp');
    if (head) head.setAttribute('aria-expanded', open ? 'true' : 'false');
    if (g) g.classList.toggle('is-open', open);
    if (body) body.classList.toggle('is-closed', !open);
    try { localStorage.setItem(OPEN_KEY, open ? '1' : '0'); } catch (e) {}
  }

  function build(a) {
    var g = document.getElementById('s7-grp');
    if (g) { body = document.getElementById('s7-grp-b'); head = document.getElementById('s7-grp-h'); return g; }
    g = document.createElement('div');
    g.id = 's7-grp';
    head = document.createElement('button');
    head.type = 'button';
    head.id = 's7-grp-h';
    head.className = 'admin-link';
    head.setAttribute('aria-controls', 's7-grp-b');
    head.innerHTML = '<span class="ic">▦</span><span style="flex:1">الأقسام</span><span class="s7-chev">▸</span>';
    body = document.createElement('div');
    body.id = 's7-grp-b';
    head.addEventListener('click', function (e) { e.preventDefault(); setOpen(!open); });
    g.appendChild(head);
    g.appendChild(body);
    var spacer = a.querySelector('.spacer');
    if (spacer && spacer.parentNode === a) a.insertBefore(g, spacer);
    else a.appendChild(g);
    setOpen(open || onGroupPage);
    return g;
  }

  /* a floating button becomes a sidebar row: same node, so its own click
     handler (the panel it opens) keeps working */
  function asRow(n) {
    if (!n || n.getAttribute('data-s7-row') === '1') return;
    n.setAttribute('data-s7-row', '1');
    n.classList.add('admin-link');
    n.style.cssText = 'position:static;inset:auto;bottom:auto;left:auto;right:auto;width:100%;margin:0;' +
      'background:transparent;border:1px solid transparent;border-radius:10px;box-shadow:none;' +
      'color:inherit;font:inherit;font-weight:700;text-align:start;cursor:pointer;white-space:normal';
  }

  var busy = false;
  function place() {
    var a = aside();
    if (!a || busy) return;
    busy = true;
    try {
      var g = build(a);
      if (body.parentNode !== g) g.appendChild(body);
      /* كول سنتر: top of the sidebar, never inside the group */
      var cc = a.querySelector('#svc-nav') || document.querySelector('#svc-nav');
      if (cc) {
        asRow(cc);
        var firstLink = a.querySelector('.admin-link:not(#svc-nav)');
        if (firstLink && firstLink.previousElementSibling !== cc) firstLink.parentNode.insertBefore(cc, firstLink);
      }
      KEYS.forEach(function (def, i) {
        var n = live(def);
        if (!n) return;
        if (def.text) asRow(n);
        var at = body.children[i] || null;
        if (n.parentNode !== body || at !== n) body.insertBefore(n, at);
        /* drop a stale duplicate left behind by a re-render */
        for (var j = body.children.length - 1; j >= 0; j--) {
          var ch = body.children[j];
          if (ch !== n && matches(ch, def)) ch.remove();
        }
      });
      if (body.querySelector('.admin-link.active') && !open) setOpen(true);
    } finally { busy = false; }
  }

  var t = null;
  function soon() { clearTimeout(t); t = setTimeout(place, 200); }
  function boot() {
    place();
    try { new MutationObserver(soon).observe(document.body, { childList: true, subtree: true }); } catch (e) {}
    setTimeout(place, 600);
    setTimeout(place, 1600);
    setTimeout(place, 3200);
  }
  if (document.readyState !== 'loading') boot();
  else document.addEventListener('DOMContentLoaded', boot);
})();
