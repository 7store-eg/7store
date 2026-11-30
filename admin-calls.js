/* 7 Store - كول سنتر جوه لوحة الأدمن: زرار في القايمة + إشعار مكالمة داخلة بهوية العميل.
   الصلاحيات بتتأكد من السيرفر (توكن الأدمن)، الإخفاء هنا للشكل بس. */
(function () {
  if (location.pathname.indexOf('/admin') === -1) return
  var BASE = location.pathname.indexOf('/7store') === 0 ? '/7store' : ''
  var FN = 'https://sqwwcgvtpbmhsksyrtol.supabase.co/functions/v1/support-chat?action='
  var KEY = 'sb_publishable_zg1pd7on5tF3nU_rcrrZLA_uqDp_1oZ'
  function tok() { try { var j = JSON.parse(localStorage.getItem('sb-sqwwcgvtpbmhsksyrtol-auth-token') || 'null'); return (j && (j.access_token || (j.currentSession && j.currentSession.access_token))) || '' } catch (e) { return '' } }
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c] }) }
  var css = document.createElement('style')
  css.textContent = '#svc-ov{position:fixed;inset:0;z-index:99990;background:#0b0904;display:none;flex-direction:column}#svc-ov.on{display:flex}#svc-ov header{display:flex;align-items:center;justify-content:space-between;padding:8px 12px;background:#120e06;border-bottom:1px solid #3b2f12;color:#ffe49a;font:700 15px system-ui,sans-serif}#svc-ov header button{background:#241c0c;border:1px solid #8c6b27;color:#ffe49a;border-radius:999px;padding:6px 16px;font:700 13px system-ui,sans-serif;cursor:pointer}#svc-ov iframe{flex:1;border:0;width:100%}' +
    '#svc-fab{position:fixed;z-index:99980;top:10px;inset-inline-start:10px;background:linear-gradient(145deg,#f3c75a,#b5811c);color:#1a1405;border:0;border-radius:999px;padding:8px 14px;font:800 13px system-ui,sans-serif;cursor:pointer;box-shadow:0 4px 14px rgba(0,0,0,.4)}' +
    '#svc-ring{position:fixed;z-index:99995;top:10px;inset-inline:10px;max-width:440px;margin:auto;background:#12351f;border:1px solid #2e7d4a;border-radius:16px;padding:14px;color:#f4ead2;font:14px/1.7 system-ui,sans-serif;direction:rtl;text-align:right;box-shadow:0 12px 40px rgba(0,0,0,.6);display:none}#svc-ring.on{display:block;animation:svcp 1.2s infinite}@keyframes svcp{0%{box-shadow:0 0 0 0 rgba(46,125,74,.7)}100%{box-shadow:0 0 0 18px rgba(46,125,74,0)}}' +
    '#svc-ring b{color:#7ee2a0;font-size:16px}#svc-ring a,#svc-ring button{display:inline-block;margin:8px 0 0 8px;border:0;border-radius:999px;padding:8px 18px;font:800 14px system-ui,sans-serif;text-decoration:none;cursor:pointer;background:linear-gradient(145deg,#f3c75a,#b5811c);color:#1a1405}#svc-ring button.x{background:transparent;color:#cdbb8a;border:1px solid #5a4a22}'
  document.head.appendChild(css)

  var ov = document.createElement('div'); ov.id = 'svc-ov'
  ov.innerHTML = '<header><span>📞 كول سنتر 7 Store</span><button type="button">قفل ✕</button></header><iframe title="call center"></iframe>'
  document.body.appendChild(ov)
  var fr = ov.querySelector('iframe')
  function openCc(tab) { if (!fr.src) fr.src = BASE + '/live/log/?embed=1' + (tab ? '&t=' + tab : ''); ov.classList.add('on') }
  ov.querySelector('button').onclick = function () { ov.classList.remove('on') }

  // زرار في قايمة الأدمن (لو لقينا لينك اللوجز نكلونه، وإلا زرار عايم)
  var placed = false
  function place() {
    if (placed) return
    var a = document.querySelector('a[href*="/admin/logs"]')
    if (a && a.parentNode) {
      var n = a.cloneNode(true); n.removeAttribute('aria-current'); n.setAttribute('href', '#calls')
      var walker = document.createTreeWalker(n, NodeFilter.SHOW_TEXT), tn, last
      while ((tn = walker.nextNode())) if (tn.nodeValue.trim()) last = tn
      if (last) last.nodeValue = '📞 كول سنتر'; else n.textContent = '📞 كول سنتر'
      n.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); openCc() }, true)
      a.parentNode.insertBefore(n, a.nextSibling); placed = true; return
    }
    if (!document.getElementById('svc-fab') && document.readyState !== 'loading' && Date.now() - t0 > 4000) {
      var b = document.createElement('button'); b.id = 'svc-fab'; b.type = 'button'; b.textContent = '📞 كول سنتر'; b.onclick = function () { openCc() }
      document.body.appendChild(b); placed = true
    }
  }
  var t0 = Date.now()
  setInterval(place, 800)

  // إشعار مكالمة داخلة
  var ring = document.createElement('div'); ring.id = 'svc-ring'; document.body.appendChild(ring)
  var seen = '', dead = false, audio
  function beep() { try { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); [0, 0.35, 0.7].forEach(function (d) { var o = audio.createOscillator(), g = audio.createGain(); o.frequency.value = 880; g.gain.value = 0.15; o.connect(g); g.connect(audio.destination); o.start(audio.currentTime + d); o.stop(audio.currentTime + d + 0.2) }) } catch (e) {} }
  function show(l) {
    var c = l.caller, h = '<b>📞 مكالمة داخلة دلوقتي</b><br>'
    if (c) {
      h += '<b style="color:#ffe49a">' + esc(c.name || 'عميل مسجّل') + '</b>' + (c.phone ? ' · <span dir="ltr">' + esc(c.phone) + '</span>' : '') + (c.email ? '<br><span dir="ltr">' + esc(c.email) + '</span>' : '') + (c.city ? ' · ' + esc(c.city) : '') + (c.joined ? '<br>عضو من ' + esc(c.joined) : '')
      if (c.orders && c.orders.length) h += '<br>آخر الطلبات: ' + c.orders.slice(0, 3).map(function (o) { return esc(o.ref) + ' ' + esc(o.game_name) + ' (' + esc(o.st) + ')' }).join(' | ')
    } else h += '<span>زائر من غير حساب (هوية غير معروفة)</span>'
    h += '<br><span style="color:#b8d8c0">' + esc(l.summary || '') + '</span><br><a href="' + esc(l.link) + '" target="_blank" rel="noopener">رد على العميل</a><button class="x" type="button">تجاهل</button>'
    ring.innerHTML = h; ring.classList.add('on'); ring.querySelector('button').onclick = function () { ring.classList.remove('on') }
  }
  function poll() {
    if (dead || document.hidden) return
    var t = tok(); if (!t) return
    fetch(FN + 'owner_ring', { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: KEY, Authorization: 'Bearer ' + KEY }, body: JSON.stringify({ jwt: t }) })
      .then(function (r) { if (r.status === 403) { dead = true; return null } return r.ok ? r.json() : null })
      .then(function (d) {
        if (!d) return
        var l = (d.live || [])[0]
        if (!l) { ring.classList.remove('on'); seen = ''; return }
        if (l.id !== seen) { seen = l.id; show(l); beep() }
      }).catch(function () {})
  }
  setInterval(poll, 6000); setTimeout(poll, 2500)
})()
