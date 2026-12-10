/* 7 Store admin — طلبات تأكيد الـ ID
   A pending id check is a customer waiting for a name on a game we cannot
   resolve automatically, so this is the admin worklist: newest first, with the
   game, the player id and how long it has been waiting. One field + one button
   writes the name through id_check_set (is_admin() only) and closes the row. For PUBG
   rows there is also a link to Midasbuy's own shop, which shows the name for an id.
   Reads through id_check_queue. Loads on /admin pages only. */
(function () {
  var SB = 'https://sqwwcgvtpbmhsksyrtol.supabase.co';
  var KEY = 'sb_publishable_zg1pd7on5tF3nU_rcrrZLA_uqDp_1oZ';
  var TOKEN_KEY = 'sb-sqwwcgvtpbmhsksyrtol-auth-token';
  if (!/\/admin(\/|$)/.test(location.pathname)) return;

  function token() {
    try { return JSON.parse(localStorage.getItem(TOKEN_KEY)).access_token || ''; } catch (e) { return ''; }
  }

  function el(tag, css, text) {
    var n = document.createElement(tag);
    if (css) n.style.cssText = css;
    if (text != null) n.textContent = text;
    return n;
  }

  var panel, listEl, btn, rows = [];

  function msg(text, ok) {
    var m = document.getElementById('s7idq-msg');
    if (!m) return;
    m.textContent = text || '';
    m.style.color = ok ? '#86efac' : '#fca5a5';
  }

  function ago(iso) {
    var t = Date.parse(iso);
    if (!t) return '';
    var m = Math.floor((Date.now() - t) / 60000);
    if (m < 1) return 'دلوقتي';
    if (m < 60) return 'من ' + m + ' دقيقة';
    var h = Math.floor(m / 60);
    if (h < 24) return 'من ' + (h === 1 ? 'ساعة' : h === 2 ? 'ساعتين' : h + ' ساعات');
    var d = Math.floor(h / 24);
    return 'من ' + (d === 1 ? 'يوم' : d === 2 ? 'يومين' : d + ' أيام');
  }

  function paintBtn() {
    if (!btn) return;
    btn.textContent = rows.length ? 'طلبات تأكيد الـ ID (' + rows.length + ')' : 'طلبات تأكيد الـ ID';
  }

  function row(r) {
    var box = el('div', 'border:1px solid rgba(255,255,255,.12);border-radius:10px;padding:10px;margin-bottom:10px;display:grid;gap:8px');
    var head = el('div', 'display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap');
    head.appendChild(el('b', 'font:800 13px Cairo,sans-serif;color:#ffd34a', String(r.game_slug || '—')));
    head.appendChild(el('span', 'font:700 11px Cairo,sans-serif;color:#8a8272', ago(r.created_at)));
    box.appendChild(head);

    var pid = el('div', 'font:700 13px monospace;color:#f4efe4;direction:ltr;text-align:left;background:#0f0e0b;border:1px solid rgba(255,255,255,.14);border-radius:8px;padding:6px 9px', String(r.player_id || ''));
    box.appendChild(pid);

    // PUBG only: open Midasbuy's own shop, which shows the in-game name for an id,
    // and copy the id so it is one paste away. A link, not a lookup on our side.
    if (/pubg/i.test(String(r.game_slug || ''))) {
      var midas = el('button', 'width:100%;margin-top:2px;padding:7px 10px;border-radius:8px;border:1px solid rgba(255,211,74,.45);background:transparent;color:#ffd34a;font:800 12px Cairo,sans-serif;cursor:pointer', 'اتأكد من الاسم على Midasbuy ↗');
      midas.onclick = function () {
        var pid2 = String(r.player_id || '').replace(/\D/g, '');
        try { window.open('https://www.midasbuy.com/midasbuy/eg/buy/pubgm', '_blank', 'noopener'); } catch (e) {}
        if (pid2) {
          try { if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(pid2); } catch (e) {}
          msg('الـ ID ' + pid2 + ' اتنسخ — الصقه في خانة معرف اللاعب عندهم.', true);
        } else {
          msg('افتح الصفحة والصق الـ ID في خانة معرف اللاعب.', true);
        }
      };
      box.appendChild(midas);
    }

    var line = el('div', 'display:flex;gap:6px;align-items:center');
    var inp = el('input', 'flex:1;min-width:0;padding:7px 9px;border-radius:8px;border:1px solid rgba(255,255,255,.14);background:#0f0e0b;color:#f4efe4;font:600 12px Cairo,sans-serif');
    inp.placeholder = 'اسم الحساب في اللعبة';
    var save = el('button', 'padding:7px 12px;border-radius:8px;border:0;background:#ffd34a;color:#191307;font:900 12px Cairo,sans-serif;cursor:pointer;white-space:nowrap', 'حفظ الاسم');
    save.onclick = async function () {
      var name = String(inp.value || '').trim();
      if (!name) { msg('اكتب الاسم الأول.', false); inp.focus(); return; }
      var tk = token();
      if (!tk) { msg('الجلسة انتهت، سجّل الدخول تاني.', false); return; }
      save.disabled = true; save.textContent = 'بنحفظ…'; msg('', true);
      try {
        var res = await fetch(SB + '/rest/v1/rpc/id_check_set', {
          method: 'POST',
          headers: { apikey: KEY, Authorization: 'Bearer ' + tk, 'Content-Type': 'application/json' },
          body: JSON.stringify({ p_id: r.id, p_name: name })
        });
        if (!res.ok) {
          var t = '';
          try { t = (await res.json()).message || ''; } catch (e) {}
          msg('مش اتحفظ' + (t ? ': ' + t : ' (' + res.status + ')'), false);
          save.disabled = false; save.textContent = 'حفظ الاسم';
          return;
        }
        rows = rows.filter(function (x) { return x.id !== r.id; });
        render(); paintBtn();
        msg('اتحفظ، والطلب اتقفل.', true);
      } catch (e) {
        msg('مش قادر أوصل للسيرفر. جرّب تاني.', false);
        save.disabled = false; save.textContent = 'حفظ الاسم';
      }
    };
    line.appendChild(inp); line.appendChild(save);
    box.appendChild(line);
    return box;
  }

  function render() {
    if (!listEl) return;
    listEl.innerHTML = '';
    if (!rows.length) {
      listEl.appendChild(el('div', 'font:700 12px Cairo,sans-serif;color:#8a8272;padding:6px 0', 'مفيش طلبات مستنية.'));
      return;
    }
    rows.forEach(function (r) { listEl.appendChild(row(r)); });
  }

  async function load() {
    var tk = token();
    var res = await fetch(SB + '/rest/v1/rpc/id_check_queue', {
      method: 'POST',
      headers: { apikey: KEY, Authorization: 'Bearer ' + (tk || KEY), 'Content-Type': 'application/json' },
      body: '{}'
    });
    if (!res.ok) throw new Error('http ' + res.status);
    var j = await res.json();
    rows = Array.isArray(j) ? j : [];
  }

  function build() {
    if (panel) return;
    panel = el('div', 'position:fixed;z-index:99998;inset-inline-start:16px;bottom:16px;width:min(420px,calc(100vw - 32px));' +
      'max-height:80vh;overflow:auto;background:#15130f;border:1px solid rgba(255,211,74,.3);border-radius:14px;padding:14px;' +
      'box-shadow:0 20px 50px rgba(0,0,0,.6);direction:rtl;display:none');
    var title = el('div', 'display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;gap:8px');
    title.appendChild(el('b', 'font:900 15px Cairo,sans-serif;color:#ffd34a', 'طلبات تأكيد الـ ID'));
    var close = el('button', 'background:none;border:0;color:#bdb39a;font:800 16px Cairo,sans-serif;cursor:pointer', '×');
    close.onclick = function () { panel.style.display = 'none'; };
    title.appendChild(close);
    panel.appendChild(title);

    var refresh = el('button', 'width:100%;margin-bottom:10px;padding:7px;border-radius:9px;border:1px dashed rgba(255,211,74,.4);' +
      'background:transparent;color:#ffd34a;font:800 12px Cairo,sans-serif;cursor:pointer', 'تحديث القائمة');
    refresh.onclick = async function () {
      refresh.disabled = true; msg('بنحدّث…', true);
      try { await load(); render(); paintBtn(); msg('', true); }
      catch (e) { msg('مش قادر أجيب القائمة (' + e.message + ').', false); }
      refresh.disabled = false;
    };
    panel.appendChild(refresh);

    listEl = el('div');
    panel.appendChild(listEl);

    var m = el('div', 'margin-top:8px;font:700 12px Cairo,sans-serif;color:#86efac');
    m.id = 's7idq-msg';
    panel.appendChild(m);
    document.body.appendChild(panel);
  }

  btn = el('button', 'position:fixed;z-index:99997;inset-inline-start:16px;bottom:64px;padding:10px 14px;border-radius:999px;' +
    'border:1px solid rgba(255,211,74,.5);background:#1b1710;color:#ffd34a;font:800 12px Cairo,sans-serif;cursor:pointer;' +
    'box-shadow:0 8px 24px rgba(0,0,0,.5)', 'طلبات تأكيد الـ ID');
  btn.onclick = async function () {
    build();
    panel.style.display = panel.style.display === 'none' ? 'block' : 'none';
    if (panel.style.display === 'block') {
      msg('بنحمّل…', true);
      try { await load(); render(); paintBtn(); msg('', true); }
      catch (e) { msg('مش قادر أجيب القائمة (' + e.message + ').', false); }
    }
  };
  setTimeout(function () { if (document.body) document.body.appendChild(btn); }, 1500);
})();
