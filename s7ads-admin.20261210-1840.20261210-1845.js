/* 7 Store admin — إعلانات الموقع
   Lets the owner edit the promo banners and the third-party ad slot from the panel.
   Writes through admin_save_ads (is_admin() only). Loads on /admin pages only. */
(function () {
  var SB = 'https://sqwwcgvtpbmhsksyrtol.supabase.co';
  var KEY = 'sb_publishable_zg1pd7on5tF3nU_rcrrZLA_uqDp_1oZ';
  var TOKEN_KEY = 'sb-sqwwcgvtpbmhsksyrtol-auth-token';
  if (!/\/admin(\/|$)/.test(location.pathname)) return;

  function token() {
    try { return JSON.parse(localStorage.getItem(TOKEN_KEY)).access_token || ''; } catch (e) { return ''; }
  }

  var cfg = { bar: { enabled: false, text: '', href: '' }, promos: [], network: { enabled: false, html: '' } };

  // same base rule as the storefront: /7store/ on GitHub Pages, / on Cloudflare
  var BASE = (function () {
    var s = document.querySelector('script[src*="s7ads-admin"]');
    var p = s ? (s.getAttribute('src') || '') : '/7store/s7ads-admin.20261210-1840.20261210-1845.js';
    if (/^https?:/i.test(p)) { try { p = new URL(p).pathname; } catch (e) { p = '/7store/s7ads-admin.20261210-1840.20261210-1845.js'; } }
    return p.replace(/[^/]*$/, '') || '/';
  })();

  function sitePath(v) {
    v = String(v || '').trim();
    if (!v) return '';
    if (/^(https?:|data:)/i.test(v)) return v;
    return BASE + v.replace(/^\/?(7store\/)?/, '');
  }
  var panel, listEl;

  function el(tag, css, text) {
    var n = document.createElement(tag);
    if (css) n.style.cssText = css;
    if (text != null) n.textContent = text;
    return n;
  }

  function msg(text, ok) {
    var m = document.getElementById('s7ads-msg');
    if (!m) return;
    m.textContent = text;
    m.style.color = ok ? '#86efac' : '#fca5a5';
  }

  function row(p, i) {
    var box = el('div', 'border:1px solid rgba(255,255,255,.12);border-radius:10px;padding:10px;margin-bottom:10px;display:grid;gap:6px');
    var head = el('div', 'display:flex;justify-content:space-between;align-items:center;gap:8px');
    head.appendChild(el('b', 'font:800 13px Cairo,sans-serif;color:#ffd34a', 'بانر ' + (i + 1)));
    var del = el('button', 'background:rgba(127,29,29,.5);color:#fecaca;border:1px solid rgba(248,113,113,.5);border-radius:8px;padding:4px 8px;cursor:pointer;font:700 12px Cairo,sans-serif', 'مسح');
    del.onclick = function () { cfg.promos.splice(i, 1); render(); };
    head.appendChild(del);
    box.appendChild(head);

    function field(label, value, onChange, placeholder) {
      var wrap = el('label', 'display:grid;gap:3px;font:700 12px Cairo,sans-serif;color:#bdb39a');
      wrap.appendChild(document.createTextNode(label));
      var inp = el('input', 'padding:7px 9px;border-radius:8px;border:1px solid rgba(255,255,255,.14);background:#0f0e0b;color:#f4efe4;font:600 12px Cairo,sans-serif;direction:ltr');
      inp.value = value || '';
      if (placeholder) inp.placeholder = placeholder;
      inp.oninput = function () { onChange(inp.value); };
      wrap.appendChild(inp);
      return wrap;
    }

    var imgField = field('رابط الصورة (من الموقع أو رابط كامل)', p.image, function (v) { p.image = v; }, '/7store/assets/covers/diablo-immortal.webp');
    var prev = el('div', 'display:flex;gap:8px;align-items:center;margin-top:2px');
    var thumb = el('img', 'width:64px;height:40px;object-fit:cover;border-radius:6px;border:1px solid rgba(255,255,255,.14);background:#0f0e0b;display:none');
    var note = el('span', 'font:700 11px Cairo,sans-serif;color:#8a8272', '');
    prev.appendChild(thumb); prev.appendChild(note);
    function paint() {
      var v = String(p.image || '').trim();
      thumb.style.display = 'none'; note.style.color = '#8a8272';
      if (!v) { note.textContent = 'بدون صورة — البانر يظهر نص فقط'; return; }
      thumb.onload = function () { thumb.style.display = 'block'; note.textContent = 'الصورة ظاهرة'; note.style.color = '#86efac'; };
      thumb.onerror = function () { thumb.style.display = 'none'; note.textContent = 'الصورة مش موجودة — البانر يظهر نص فقط'; note.style.color = '#fca5a5'; };
      thumb.src = sitePath(v);
    }
    var imgInp = imgField.querySelector('input');
    if (imgInp) imgInp.addEventListener('input', paint);
    paint();
    imgField.appendChild(prev);
    box.appendChild(imgField);
    box.appendChild(field('العنوان', p.title, function (v) { p.title = v; }, 'شحن ببجي بأسرع وقت'));
    box.appendChild(field('سطر تحت العنوان', p.subtitle, function (v) { p.subtitle = v; }, 'باقات وكل الأسعار واضحة'));
    box.appendChild(field('رابط الضغط', p.href, function (v) { p.href = v; }, 'g/pubg-mobile'));

    var ord = field('الترتيب (رقم أصغر = أول)', String(p.order == null ? i + 1 : p.order), function (v) { p.order = parseInt(v, 10) || 0; }, '1');
    box.appendChild(ord);
    var act = el('label', 'display:flex;gap:8px;align-items:center;font:700 12px Cairo,sans-serif;color:#bdb39a');
    var cb = el('input'); cb.type = 'checkbox'; cb.checked = p.active !== false;
    cb.onchange = function () { p.active = cb.checked; };
    act.appendChild(cb); act.appendChild(document.createTextNode('ظاهر على الموقع'));
    box.appendChild(act);
    return box;
  }

  function render() {
    listEl.innerHTML = '';
    cfg.promos.forEach(function (p, i) { listEl.appendChild(row(p, i)); });
    cfg.bar = cfg.bar || { enabled: false, text: '', href: '' };
    document.getElementById('s7ads-bar-on').checked = !!cfg.bar.enabled;
    document.getElementById('s7ads-bar-text').value = cfg.bar.text || '';
    document.getElementById('s7ads-bar-href').value = cfg.bar.href || '';
    document.getElementById('s7ads-net-enabled').checked = !!(cfg.network && cfg.network.enabled);
    document.getElementById('s7ads-net-html').value = (cfg.network && cfg.network.html) || '';
  }

  function build() {
    if (panel) return;
    panel = el('div', 'position:fixed;z-index:99998;inset-inline-start:16px;bottom:16px;width:min(420px,calc(100vw - 32px));' +
      'max-height:80vh;overflow:auto;background:#15130f;border:1px solid rgba(255,211,74,.3);border-radius:14px;padding:14px;' +
      'box-shadow:0 20px 50px rgba(0,0,0,.6);direction:rtl;display:none');
    var title = el('div', 'display:flex;justify-content:space-between;align-items:center;margin-bottom:10px');
    title.appendChild(el('b', 'font:900 15px Cairo,sans-serif;color:#ffd34a', 'إعلانات الموقع'));
    var close = el('button', 'background:none;border:0;color:#bdb39a;font:800 16px Cairo,sans-serif;cursor:pointer', '×');
    close.onclick = function () { panel.style.display = 'none'; };
    title.appendChild(close);
    panel.appendChild(title);

    var barBox = el('div', 'border:1px solid rgba(255,211,74,.25);border-radius:10px;padding:10px;margin-bottom:12px;display:grid;gap:6px');
    barBox.appendChild(el('b', 'font:800 13px Cairo,sans-serif;color:#ffd34a', 'شريط الإعلان (فوق كل الصفحات)'));
    var bl = el('label', 'display:flex;gap:8px;align-items:center;font:700 12px Cairo,sans-serif;color:#bdb39a');
    var bcb = el('input'); bcb.type = 'checkbox'; bcb.id = 's7ads-bar-on';
    bcb.onchange = function () { cfg.bar.enabled = bcb.checked; };
    bl.appendChild(bcb); bl.appendChild(document.createTextNode('ظاهر على الموقع'));
    barBox.appendChild(bl);
    function bfield(label, key, ph, id) {
      var w = el('label', 'display:grid;gap:3px;font:700 12px Cairo,sans-serif;color:#bdb39a');
      w.appendChild(document.createTextNode(label));
      var inp = el('input', 'padding:7px 9px;border-radius:8px;border:1px solid rgba(255,255,255,.14);background:#0f0e0b;color:#f4efe4;font:600 12px Cairo,sans-serif');
      inp.id = id; inp.placeholder = ph;
      inp.oninput = function () { cfg.bar[key] = inp.value; };
      w.appendChild(inp); return w;
    }
    barBox.appendChild(bfield('نص الشريط', 'text', 'اكتب النص هنا', 's7ads-bar-text'));
    barBox.appendChild(bfield('رابط الضغط (اختياري)', 'href', 'g/pubg-mobile', 's7ads-bar-href'));
    panel.appendChild(barBox);

    listEl = el('div');
    panel.appendChild(listEl);

    var add = el('button', 'width:100%;margin:4px 0 12px;padding:8px;border-radius:10px;border:1px dashed rgba(255,211,74,.4);' +
      'background:transparent;color:#ffd34a;font:800 12px Cairo,sans-serif;cursor:pointer', '+ بانر جديد');
    add.onclick = function () {
      cfg.promos.push({ id: 'p' + Date.now(), image: '', title: '', subtitle: '', href: '', active: true, order: cfg.promos.length + 1 });
      render();
    };
    panel.appendChild(add);

    var netBox = el('div', 'border-top:1px solid rgba(255,255,255,.12);padding-top:10px;display:grid;gap:6px');
    var netLabel = el('label', 'display:flex;gap:8px;align-items:center;font:800 12px Cairo,sans-serif;color:#bdb39a');
    var netCb = el('input'); netCb.type = 'checkbox'; netCb.id = 's7ads-net-enabled';
    netCb.onchange = function () { cfg.network = cfg.network || {}; cfg.network.enabled = netCb.checked; };
    netLabel.appendChild(netCb);
    netLabel.appendChild(document.createTextNode('تشغيل مساحة إعلان خارجي (شبكة إعلانات)'));
    netBox.appendChild(netLabel);
    netBox.appendChild(el('div', 'font:600 11px Cairo,sans-serif;color:#8a8272', 'الصق كود الشبكة هنا (script أو iframe). المساحة محجوزة 100px، ولو الكود ماملىش المساحة بتتشال لوحدها.'));
    var ta = el('textarea', 'min-height:80px;padding:8px;border-radius:8px;border:1px solid rgba(255,255,255,.14);background:#0f0e0b;color:#f4efe4;font:600 11px/1.5 monospace;direction:ltr');
    ta.id = 's7ads-net-html';
    ta.oninput = function () { cfg.network = cfg.network || {}; cfg.network.html = ta.value; };
    netBox.appendChild(ta);
    panel.appendChild(netBox);

    var save = el('button', 'width:100%;margin-top:12px;padding:10px;border-radius:10px;border:0;background:#ffd34a;color:#191307;' +
      'font:900 13px Cairo,sans-serif;cursor:pointer', 'حفظ الإعلانات');
    save.onclick = async function () {
      msg('بنحفظ…', true);
      var tk = token();
      if (!tk) { msg('الجلسة انتهت، سجّل الدخول تاني.', false); return; }
      try {
        var r = await fetch(SB + '/rest/v1/settings?on_conflict=key', {
          method: 'POST',
          headers: {
            apikey: KEY, Authorization: 'Bearer ' + tk, 'Content-Type': 'application/json',
            Prefer: 'resolution=merge-duplicates,return=representation'
          },
          body: JSON.stringify([{ key: 'ads', value: cfg }])
        });
        if (r.ok) { msg('اتحفظ. حدّث صفحة المتجر عشان تشوفه.', true); return; }
        var b = '';
        try { b = (await r.json()).message || ''; } catch (e) {}
        var r2 = await fetch(SB + '/rest/v1/rpc/admin_save_ads', {
          method: 'POST',
          headers: { apikey: KEY, Authorization: 'Bearer ' + tk, 'Content-Type': 'application/json' },
          body: JSON.stringify({ p_value: cfg })
        });
        if (r2.ok) { msg('اتحفظ. حدّث صفحة المتجر عشان تشوفه.', true); }
        else { msg('مش اتحفظ' + (b ? ': ' + b : ''), false); }
      } catch (e) { msg('مش قادر أوصل للسيرفر. جرّب تاني.', false); }
    };
    panel.appendChild(save);
    var m = el('div', 'margin-top:8px;font:700 12px Cairo,sans-serif;color:#86efac');
    m.id = 's7ads-msg';
    panel.appendChild(m);
    document.body.appendChild(panel);
  }

  var btn = el('button', 'position:fixed;z-index:99997;inset-inline-start:16px;bottom:16px;padding:10px 14px;border-radius:999px;' +
    'border:1px solid rgba(255,211,74,.5);background:#1b1710;color:#ffd34a;font:800 12px Cairo,sans-serif;cursor:pointer;' +
    'box-shadow:0 8px 24px rgba(0,0,0,.5)', 'إعلانات الموقع');
  btn.onclick = async function () {
    build();
    panel.style.display = panel.style.display === 'none' ? 'block' : 'none';
    if (panel.style.display === 'block') {
      msg('', true);
      try {
        var r = await fetch(SB + '/rest/v1/settings?key=eq.ads&select=value', { headers: { apikey: KEY, Authorization: 'Bearer ' + (token() || KEY) } });
        var rows = r.ok ? await r.json() : [];
        var v = rows && rows[0] && rows[0].value;
        if (typeof v === 'string') { try { v = JSON.parse(v); } catch (e) { v = null; } }
        cfg = v || { bar: { enabled: false, text: '', href: '' }, promos: [], network: { enabled: false, html: '' } };
        cfg.promos = cfg.promos || [];
        cfg.bar = cfg.bar || { enabled: false, text: '', href: '' };
        cfg.network = cfg.network || { enabled: false, html: '' };
      } catch (e) {}
      render();
    }
  };
  setTimeout(function () { if (document.body) document.body.appendChild(btn); }, 1500);
})();
