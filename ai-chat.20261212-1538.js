/* 7 Store - مساعد خدمة العملاء بالذكاء الاصطناعي (نص + صوت). ملف مستقل، مفيش أسرار هنا. */
(function () {
  'use strict'
  if (window.__sevenAI) return
  var p = location.pathname
  if (/\/admin(\/|$)/.test(p)) return
  window.__sevenAI = true

  var SB = 'https://sqwwcgvtpbmhsksyrtol.supabase.co'
  var KEY = 'sb_publishable_zg1pd7on5tF3nU_rcrrZLA_uqDp_1oZ'
  var FN = SB + '/functions/v1/support-chat'
  var ORIGIN_BASE = location.origin + (p.indexOf('/7store') === 0 ? '/7store' : '')
  var LS = 'sv_ai_chat_v1'
  var SUPPORT = '/support'
  var WA = 'https://wa.me/201016311869?text=' + encodeURIComponent('عايز أشحن باقة')

  var css = '' +
    '.bot-fab,.bot-panel{display:none!important}' +
    '#sv-ai-fab{position:fixed;z-index:9990;inset-inline-start:14px;bottom:calc(86px + env(safe-area-inset-bottom,0px));width:54px;height:54px;border-radius:50%;border:1px solid #c79a33;background:linear-gradient(145deg,#2a210d,#0d0b07);color:#ffe49a;display:grid;place-items:center;cursor:pointer;box-shadow:0 8px 22px rgba(0,0,0,.45),0 0 0 3px rgba(199,154,51,.15);font:700 11px/1 system-ui,sans-serif;padding:0}' +
    '#sv-ai-fab svg{width:24px;height:24px}' +
    '#sv-ai-fab .sv-dot{position:absolute;top:4px;inset-inline-end:4px;width:10px;height:10px;border-radius:50%;background:#3ddc84;border:2px solid #0d0b07}' +
    '#sv-ai{position:fixed;z-index:9991;display:none;flex-direction:column;background:#0d0b07;color:#f4ead2;border:1px solid #8c6b27;border-radius:18px;box-shadow:0 18px 50px rgba(0,0,0,.6);overflow:hidden;font:15px/1.7 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;direction:rtl;text-align:right;inset-inline-start:12px;bottom:12px;width:min(380px,calc(100vw - 24px));height:min(600px,calc(100dvh - 24px))}' +
    '#sv-ai.sv-open{display:flex}' +
    '#sv-ai *{box-sizing:border-box}' +
    '.sv-h{display:flex;align-items:center;gap:10px;padding:10px 12px;background:linear-gradient(180deg,#2a210d,#14100a);border-bottom:1px solid #6a5326}' +
    '.sv-logo{width:36px;height:36px;border-radius:12px;background:linear-gradient(145deg,#f3c75a,#b5811c);color:#1a1405;display:grid;place-items:center;font-weight:900;font-size:18px;flex:none}' +
    '.sv-t{flex:1;min-width:0}.sv-t b{display:block;font-size:14px;color:#ffe49a}.sv-t span{display:block;font-size:11px;color:#b8a77a;line-height:1.4}' +
    '.sv-ib{background:transparent;border:0;color:#e8d9ae;width:34px;height:34px;border-radius:10px;cursor:pointer;font-size:17px;display:grid;place-items:center;padding:0}' +
    '.sv-ib:active,.sv-ib.on{background:rgba(199,154,51,.22)}' +
    '.sv-b{flex:1;overflow-y:auto;padding:12px;display:flex;flex-direction:column;gap:10px;-webkit-overflow-scrolling:touch}' +
    '.sv-m{max-width:88%;padding:9px 12px;border-radius:14px;white-space:pre-wrap;word-wrap:break-word;font-size:14.5px;line-height:1.7}' +
    '.sv-m.bot{align-self:flex-start;background:#1b160c;border:1px solid #3d311a;border-end-start-radius:4px}' +
    '.sv-m.me{align-self:flex-end;background:linear-gradient(145deg,#f3c75a,#c8922a);color:#1a1405;border-end-end-radius:4px;font-weight:600}' +
    '.sv-m.sys{align-self:center;background:transparent;color:#b8a77a;font-size:12px;text-align:center;padding:2px 6px}' +
    '.sv-act{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}' +
    '.sv-act a,.sv-chip{display:inline-block;padding:6px 12px;border-radius:999px;border:1px solid #8c6b27;background:#241c0c;color:#ffe49a;text-decoration:none;font-size:13px;cursor:pointer;font-family:inherit}' +
    '.sv-act a.wa{background:#1f3a22;border-color:#3b7a45;color:#bff0c7}' +
    '.sv-spk{background:none;border:0;color:#b8a77a;cursor:pointer;padding:0 0 0 4px;font-size:13px;margin-top:4px}' +
    '.sv-chips{display:flex;flex-wrap:wrap;gap:6px;padding:0 12px 8px}' +
    '.sv-f{display:flex;align-items:flex-end;gap:6px;padding:8px;border-top:1px solid #3d311a;background:#120e07}' +
    '.sv-f textarea{flex:1;resize:none;height:42px;max-height:96px;border-radius:14px;border:1px solid #4a3b1d;background:#1b160c;color:#f4ead2;padding:9px 12px;font:15px/1.5 inherit;font-family:inherit;outline:none;direction:rtl}' +
    '.sv-f textarea:focus{border-color:#c79a33}' +
    '.sv-btn{flex:none;width:42px;height:42px;border-radius:50%;border:0;cursor:pointer;display:grid;place-items:center;padding:0}' +
    '.sv-send{background:linear-gradient(145deg,#f3c75a,#c8922a);color:#1a1405}' +
    '.sv-mic{background:#241c0c;color:#ffe49a;border:1px solid #6a5326}.sv-mic.rec{background:#b3261e;color:#fff;border-color:#b3261e;animation:svp 1s infinite}' +
    '.sv-btn:disabled{opacity:.45}' +
    '.sv-note{font-size:11px;color:#8f7f58;text-align:center;padding:0 10px 6px}' +
    '.sv-typing{display:inline-flex;gap:4px}.sv-typing i{width:6px;height:6px;border-radius:50%;background:#c79a33;animation:svb 1s infinite}.sv-typing i:nth-child(2){animation-delay:.15s}.sv-typing i:nth-child(3){animation-delay:.3s}' +
    '@keyframes svb{0%,80%,100%{opacity:.25}40%{opacity:1}}@keyframes svp{50%{opacity:.6}}' +
    '#sv-call{position:fixed;inset:0;z-index:10000;display:none;flex-direction:column;align-items:center;justify-content:space-between;padding:calc(28px + env(safe-area-inset-top,0px)) 20px calc(28px + env(safe-area-inset-bottom,0px));background:radial-gradient(ellipse at top,#3a2a0a 0,#100d07 55%,#050505 100%);color:#f4ead2;font:16px/1.7 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;direction:rtl;text-align:center}' +
    '#sv-call.on{display:flex}' +
    '.svc-av{width:112px;height:112px;border-radius:50%;background:linear-gradient(145deg,#f3c75a,#b5811c);color:#1a1405;display:grid;place-items:center;font-size:52px;font-weight:900;margin:18px auto 12px;box-shadow:0 0 0 8px rgba(243,199,90,.12)}' +
    '.svc-av.talk{animation:svr 1.1s infinite}.svc-av.ring{animation:svr 1.6s infinite}' +
    '@keyframes svr{0%{box-shadow:0 0 0 0 rgba(243,199,90,.5)}100%{box-shadow:0 0 0 34px rgba(243,199,90,0)}}' +
    '.svc-name{font-size:20px;font-weight:800;color:#ffe49a}.svc-ai{display:inline-block;margin-top:4px;padding:2px 12px;border-radius:999px;border:1px solid #8c6b27;color:#e8d9ae;font-size:12px}' +
    '.svc-st{margin-top:14px;font-size:17px;min-height:30px}.svc-tx{margin:10px auto 0;max-width:340px;font-size:14px;color:#b8a77a;min-height:64px}' +
    '#sv-call.ended>.svm,#sv-call.ended>.svb{display:none}#sv-call .sve{display:none}#sv-call.ended .sve{display:block;margin:auto;padding:0 24px;text-align:center}.sve h3{margin:0 0 10px;color:#ffe49a;font-size:20px}.sve .st{font-size:34px;letter-spacing:6px;cursor:pointer;direction:ltr;margin:6px 0 12px}.sve .st span{opacity:.35;transition:.15s}.sve .st span.on{opacity:1;color:#f3c75a}.sve input{width:100%;max-width:280px;padding:12px;border-radius:12px;border:1px solid #6b5420;background:#15110a;color:#f4ead2;font-size:16px;text-align:center;direction:ltr;margin:6px 0}.sve button{border:0;border-radius:999px;padding:11px 26px;font:700 15px inherit;font-family:inherit;margin:6px 4px;cursor:pointer;background:linear-gradient(145deg,#f3c75a,#b5811c);color:#1a1405}.sve .sec{background:transparent;color:#cdbb8a;border:1px solid #5a4a22}.sve p{color:#b8a77a;font-size:13px;margin:4px 0}' +
    '.svc-hint{font-size:12px;color:#8f7f58;max-width:300px;margin:0 auto}' +
    '.svc-row{display:flex;gap:22px;justify-content:center;align-items:flex-start;margin-top:10px}' +
    '.svc-b{width:64px;height:64px;border-radius:50%;border:0;color:#fff;font-size:26px;cursor:pointer;display:grid;place-items:center;padding:0}' +
    '.svc-b.end{background:#c62828}.svc-b.xfer{background:#241c0c;border:1px solid #8c6b27;color:#ffe49a;font-size:22px}' +
    '.svc-lb{display:block;font-size:12px;color:#b8a77a;margin-top:6px;width:80px}' +
    '.svc-col{display:flex;flex-direction:column;align-items:center}' +
    '@media (min-width:700px){#sv-ai-fab{bottom:24px}#sv-ai{bottom:90px}}'
  var st = document.createElement('style')
  st.textContent = css
  document.head.appendChild(st)

  function userTok() { try { var j = JSON.parse(localStorage.getItem('sb-sqwwcgvtpbmhsksyrtol-auth-token') || 'null'); return (j && (j.access_token || (j.currentSession && j.currentSession.access_token))) || '' } catch (e) { return '' } }
  function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e }
  var ICON_CHAT = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.4A8 8 0 1 1 21 12z"/><path d="M8.5 11h7M8.5 14h4"/></svg>'
  var ICON_MIC = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>'
  var ICON_SEND = '<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" style="transform:scaleX(-1)"><path d="M3 20.5v-6.8l11-1.7-11-1.7V3.5L22 12z"/></svg>'

  var fab = el('button'); fab.id = 'sv-ai-fab'; fab.setAttribute('aria-label', 'مساعد 7 Store الذكي'); fab.innerHTML = ICON_CHAT + '<span class="sv-dot"></span>'
  var box = el('div'); box.id = 'sv-ai'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'مساعد 7 Store')
  var head = el('div', 'sv-h')
  var logo = el('div', 'sv-logo', '7')
  var ttl = el('div', 'sv-t'); ttl.appendChild(el('b', '', 'مساعد 7 Store')); ttl.appendChild(el('span', '', 'ذكاء اصطناعي · بيرد بالصوت والكتابة'))
  var btnCall = el('button', 'sv-ib', '📞'); btnCall.title = 'اتصل بنا'; btnCall.setAttribute('aria-label', 'اتصل بنا (مكالمة صوتية)')
  var btnSpk = el('button', 'sv-ib', '🔊'); btnSpk.title = 'قراءة الردود بصوت'; btnSpk.setAttribute('aria-label', 'قراءة الردود بصوت')
  var btnClose = el('button', 'sv-ib', '✕'); btnClose.setAttribute('aria-label', 'إغلاق')
  head.appendChild(logo); head.appendChild(ttl); head.appendChild(btnCall); head.appendChild(btnSpk); head.appendChild(btnClose)
  var body = el('div', 'sv-b'); body.setAttribute('aria-live', 'polite')
  var chips = el('div', 'sv-chips')
  var note = el('div', 'sv-note', 'ماتبعتش كلمة سر أو كود تأكيد أو بيانات كارت لأي حد.')
  var form = el('div', 'sv-f')
  var ta = el('textarea'); ta.rows = 1; ta.maxLength = 400; ta.placeholder = 'اكتب سؤالك هنا...'; ta.setAttribute('aria-label', 'رسالتك')
  var btnMic = el('button', 'sv-btn sv-mic'); btnMic.innerHTML = ICON_MIC; btnMic.setAttribute('aria-label', 'تكلم بالصوت')
  var btnSend = el('button', 'sv-btn sv-send'); btnSend.innerHTML = ICON_SEND; btnSend.setAttribute('aria-label', 'إرسال')
  form.appendChild(btnMic); form.appendChild(ta); form.appendChild(btnSend)
  box.appendChild(head); box.appendChild(body); box.appendChild(chips); box.appendChild(note); box.appendChild(form)

  function mount() { document.body.appendChild(fab); document.body.appendChild(box) }
  if (document.body) mount(); else document.addEventListener('DOMContentLoaded', mount)

  // ---------- الحالة ----------
  var msgs = [] // {role:'user'|'assistant', content}
  try { msgs = JSON.parse(sessionStorage.getItem(LS) || '[]') || [] } catch (e) { msgs = [] }
  var busy = false, lastSend = 0, autoSpeak = false, voiceTurn = false
  try { autoSpeak = localStorage.getItem('sv_ai_speak') === '1' } catch (e) {}

  function save() { try { sessionStorage.setItem(LS, JSON.stringify(msgs.slice(-12))) } catch (e) {} }
  function scroll() { body.scrollTop = body.scrollHeight }

  // ---------- صوت: قراءة الردود ----------
  var voice = null
  function pickVoice() {
    if (!('speechSynthesis' in window)) return
    var vs = speechSynthesis.getVoices() || []
    voice = vs.filter(function (v) { return /^ar[-_]EG/i.test(v.lang) })[0] || vs.filter(function (v) { return /^ar/i.test(v.lang) })[0] || null
    refreshSpk()
  }
  function refreshSpk() { btnSpk.style.display = voice ? '' : 'none'; btnSpk.classList.toggle('on', autoSpeak && !!voice) }
  if ('speechSynthesis' in window) { pickVoice(); try { speechSynthesis.addEventListener('voiceschanged', pickVoice) } catch (e) {} } else btnSpk.style.display = 'none'
  function speak(text) {
    if (!voice) return
    try {
      speechSynthesis.cancel()
      var u = new SpeechSynthesisUtterance(String(text).replace(/https?:\/\/\S+/g, '').replace(/[\u{1F300}-\u{1FAFF}\u2600-\u27BF]/gu, ''))
      u.voice = voice; u.lang = voice.lang; u.rate = 1
      speechSynthesis.speak(u)
    } catch (e) {}
  }
  btnSpk.onclick = function () {
    autoSpeak = !autoSpeak
    try { localStorage.setItem('sv_ai_speak', autoSpeak ? '1' : '0') } catch (e) {}
    if (!autoSpeak) { try { speechSynthesis.cancel() } catch (e) {} }
    refreshSpk()
  }

  // ---------- عرض ----------
  function addMsg(role, text, actions, opts) {
    var m = el('div', 'sv-m ' + (role === 'user' ? 'me' : role === 'sys' ? 'sys' : 'bot'), text)
    if (actions && actions.length) {
      var a = el('div', 'sv-act')
      actions.forEach(function (x) {
        if (!x || !x.href || !x.label) return
        var href = String(x.href)
        var l = el('a', /wa\.me/.test(href) ? 'wa' : '', String(x.label))
        if (/^https:\/\/wa\.me\//.test(href)) { l.href = href; l.target = '_blank'; l.rel = 'noopener' }
        else if (href.charAt(0) === '/') { l.href = location.origin + href }
        else return
        a.appendChild(l)
      })
      if (a.childNodes.length) m.appendChild(a)
    }
    if (role === 'assistant' && voice) {
      var s = el('button', 'sv-spk', '🔊 اسمع'); s.onclick = function () { speak(text) }; m.appendChild(s)
    }
    body.appendChild(m); scroll()
    return m
  }
  function typing() { var m = el('div', 'sv-m bot'); var t = el('span', 'sv-typing'); t.appendChild(el('i')); t.appendChild(el('i')); t.appendChild(el('i')); m.appendChild(t); body.appendChild(m); scroll(); return m }

  var QUICK = ['📞 اتصل بنا', 'اطلب إزاي؟', 'طرق الدفع', 'أسعار ببجي', 'أسعار فري فاير', 'تتبع طلبي', 'عندي مشكلة في طلبي']
  function showChips(show) {
    chips.innerHTML = ''
    if (!show) return
    QUICK.forEach(function (q) { var c = el('button', 'sv-chip', q); c.onclick = function () { if (q.indexOf('📞') === 0) startCall(); else send(q) }; chips.appendChild(c) })
  }

  function greet() {
    addMsg('assistant', 'أهلاً بيك في 7 Store 👋\nأنا المساعد الذكي بتاع المتجر. أقدر أساعدك في الأسعار وطريقة الطلب والدفع ومتابعة طلبك. اسألني بالكتابة أو بالصوت 🎤')
  }
  function restore() {
    body.innerHTML = ''
    if (!msgs.length) { greet(); showChips(true); return }
    msgs.forEach(function (m) { addMsg(m.role === 'user' ? 'user' : 'assistant', m.content, m.actions) })
    showChips(false)
  }

  // ---------- إرسال ----------
  function send(text) {
    text = String(text == null ? ta.value : text).replace(/\s+/g, ' ').trim()
    if (!text || busy) return
    if (Date.now() - lastSend < 1200) return
    lastSend = Date.now(); busy = true
    ta.value = ''; ta.style.height = '42px'
    showChips(false)
    msgs.push({ role: 'user', content: text.slice(0, 400) }); addMsg('user', text.slice(0, 400)); save()
    btnSend.disabled = true
    var t = typing()
    var ctl = new AbortController(); var to = setTimeout(function () { ctl.abort() }, 28000)
    fetch(FN, {
      method: 'POST', signal: ctl.signal,
      headers: { 'Content-Type': 'application/json', apikey: KEY, Authorization: 'Bearer ' + KEY },
      body: JSON.stringify({ tok: userTok(), messages: msgs.slice(-10).map(function (m) { return { role: m.role, content: m.content } }) })
    }).then(function (r) { return r.json() }).then(function (d) {
      t.remove()
      var reply = d && d.reply ? String(d.reply) : 'مش قادر أرد دلوقتي، كلّم الدعم وصاحب الشركة هيراجع.'
      var acts = (d && d.actions && d.actions.length) ? d.actions : (d && d.reply ? [] : [{ label: 'كلّم الدعم على واتساب', href: WA }, { label: 'افتح صفحة الدعم', href: SUPPORT }])
      msgs.push({ role: 'assistant', content: reply, actions: acts }); save()
      addMsg('assistant', reply, acts)
      if (d && d.handoff) addMsg('sys', '✅ اتسجّلت مشكلتك وصاحب الشركة هيراجعها بنفسه.')
      if (autoSpeak || voiceTurn) speak(reply)
      voiceTurn = false
    }).catch(function () {
      t.remove()
      var acts = [{ label: 'كلّم الدعم على واتساب', href: WA }, { label: 'افتح صفحة الدعم', href: SUPPORT }]
      addMsg('assistant', 'حصلت مشكلة في الاتصال. جرّب تاني بعد شوية أو كلّم الدعم.', acts)
    }).then(function () { clearTimeout(to); busy = false; btnSend.disabled = false; scroll() })
  }
  btnSend.onclick = function () { send() }
  ta.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send() } })
  ta.addEventListener('input', function () { ta.style.height = '42px'; ta.style.height = Math.min(96, ta.scrollHeight) + 'px' })

  // ---------- صوت: الإدخال ----------
  var SR = window.SpeechRecognition || window.webkitSpeechRecognition
  var canRec = !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder)
  if (!SR && !canRec) btnMic.style.display = 'none'
  var recognizing = null, recorder = null, recStream = null, recTimer = null

  function viaWhisper() {
    if (!canRec) { addMsg('sys', 'الميكروفون مش شغال على جهازك، اكتب سؤالك.'); return }
    if (recorder) { try { recorder.stop() } catch (e) {} return }
    navigator.mediaDevices.getUserMedia({ audio: true }).then(function (stream) {
      recStream = stream
      var chunks = []
      var mime = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'].filter(function (m) { return MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(m) })[0] || ''
      recorder = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream)
      recorder.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data) }
      recorder.onstop = function () {
        clearTimeout(recTimer); btnMic.classList.remove('rec')
        stream.getTracks().forEach(function (t) { t.stop() })
        var type = (recorder && recorder.mimeType) || mime || 'audio/webm'
        recorder = null
        var blob = new Blob(chunks, { type: type })
        if (blob.size < 1500) { addMsg('sys', 'ماسمعتش حاجة، جرّب تاني.'); return }
        var w = typing()
        fetch(FN + '?action=stt', { method: 'POST', headers: { 'Content-Type': type.split(';')[0], apikey: KEY, Authorization: 'Bearer ' + KEY }, body: blob })
          .then(function (r) { return r.json() }).then(function (d) {
            w.remove()
            if (d && d.text && d.text.trim()) { ta.value = d.text; voiceTurn = true; send(d.text) } else addMsg('sys', 'ماقدرتش أفهم الصوت، اكتب سؤالك أو جرّب تاني.')
          }).catch(function () { w.remove(); addMsg('sys', 'ماقدرتش أفهم الصوت، اكتب سؤالك.') })
      }
      recorder.start(); btnMic.classList.add('rec')
      recTimer = setTimeout(function () { try { recorder && recorder.stop() } catch (e) {} }, 12000)
    }).catch(function () { addMsg('sys', 'محتاج تسمح للميكروفون عشان تتكلم بالصوت.') })
  }
  btnMic.onclick = function () {
    if (busy) return
    if (recognizing) { try { recognizing.stop() } catch (e) {} return }
    if (recorder) { try { recorder.stop() } catch (e) {} return }
    try { speechSynthesis.cancel() } catch (e) {}
    if (SR) {
      var r = new SR(); r.lang = 'ar-EG'; r.interimResults = false; r.maxAlternatives = 1
      recognizing = r
      var got = false, failed = false
      r.onresult = function (e) { var tx = e.results && e.results[0] && e.results[0][0] && e.results[0][0].transcript; if (tx) { got = true; ta.value = tx; voiceTurn = true; send(tx) } }
      r.onerror = function (e) { failed = e && e.error }
      r.onend = function () {
        btnMic.classList.remove('rec'); recognizing = null
        if (!got) {
          if (failed === 'not-allowed') addMsg('sys', 'محتاج تسمح للميكروفون عشان تتكلم بالصوت.')
          else if (canRec && (failed === 'network' || failed === 'service-not-allowed' || failed === 'language-not-supported')) viaWhisper()
          else if (failed !== 'aborted') addMsg('sys', 'ماسمعتش حاجة، جرّب تاني أو اكتب سؤالك.')
        }
      }
      try { r.start(); btnMic.classList.add('rec') } catch (e) { recognizing = null; viaWhisper() }
    } else viaWhisper()
  }


  // ================= مكالمة صوتية =================
  var CALL_OK = !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder && (window.AudioContext || window.webkitAudioContext))
  if (!CALL_OK) btnCall.style.display = 'none'
  var cv = el('div'); cv.id = 'sv-call'
  var cAv = el('div', 'svc-av', '7')
  var cName = el('div', 'svc-name', 'مساعد سفن ستور'); var cAi = el('div', 'svc-ai', '🤖 مساعد ذكاء اصطناعي، مش إنسان')
  var cTop = el('div'); cTop.appendChild(cAv); cTop.appendChild(cName); cTop.appendChild(cAi)
  var cSt = el('div', 'svc-st'); var cTx = el('div', 'svc-tx')
  var cMid = el('div'); cMid.appendChild(cSt); cMid.appendChild(cTx)
  var cHint = el('div', 'svc-hint', 'اتكلم عادي وسيبه يرد. لو عايز تكلم صاحب الشركة اضغط "كلّم صاحب الشركة" أو قول "حوّلني لصاحب الشركة". المكالمة من غير رقم تليفون.')
  var bEnd = el('button', 'svc-b end', '✕'); bEnd.setAttribute('aria-label', 'إنهاء المكالمة')
  var bX = el('button', 'svc-b xfer', '👤'); bX.setAttribute('aria-label', 'كلّم صاحب الشركة')
  var c1 = el('div', 'svc-col'); c1.appendChild(bX); c1.appendChild(el('span', 'svc-lb', 'كلّم صاحب الشركة'))
  var c2 = el('div', 'svc-col'); c2.appendChild(bEnd); c2.appendChild(el('span', 'svc-lb', 'إنهاء'))
  var cRow = el('div', 'svc-row'); cRow.appendChild(c1); cRow.appendChild(c2)
  var cBot = el('div'); cBot.appendChild(cRow); cBot.appendChild(cHint)
  cMid.className = 'svm'; cBot.className = 'svb'
  var cEnd = el('div', 'sve')
  var eT = el('h3', '', 'المكالمة خلصت'); var eP = el('p', '', 'قيّم المكالمة:')
  var eStars = el('div', 'st'); var starEls = []
  for (var si = 1; si <= 5; si++) (function (n) { var sp = el('span', '', '★'); sp.onclick = function () { rateCall(n) }; starEls.push(sp); eStars.appendChild(sp) })(si)
  var eCb = el('div'); eCb.style.display = 'none'
  var eCbP = el('p', '', 'سيب رقمك وهنبلّغ صاحب الشركة يتصل بيك:')
  var eIn = el('input'); eIn.type = 'tel'; eIn.placeholder = '01xxxxxxxxx'; eIn.maxLength = 14; eIn.setAttribute('inputmode', 'tel')
  var eSend = el('button', '', 'ابعت الرقم'); var eMsg = el('p', '')
  eCb.appendChild(eCbP); eCb.appendChild(eIn); eCb.appendChild(el('br')); eCb.appendChild(eSend); eCb.appendChild(eMsg)
  var eClose = el('button', 'sec', 'تمام'); eClose.onclick = function () { cv.classList.remove('on', 'ended') }
  var eWa = el('a', '', 'كمّل على واتساب'); eWa.href = WA; eWa.target = '_blank'; eWa.rel = 'noopener'; eWa.style.cssText = 'display:inline-block;text-decoration:none;border-radius:999px;padding:11px 26px;margin:6px 4px;font-weight:700;font-size:15px;background:linear-gradient(145deg,#f3c75a,#b5811c);color:#1a1405'
  cEnd.appendChild(eT); cEnd.appendChild(eP); cEnd.appendChild(eStars); cEnd.appendChild(eCb); cEnd.appendChild(eWa); cEnd.appendChild(eClose)
  cv.appendChild(cTop); cv.appendChild(cMid); cv.appendChild(cBot); cv.appendChild(cEnd)
  var lastLogId = ''
  function rateCall(n) {
    starEls.forEach(function (x, i) { x.className = i < n ? 'on' : '' })
    eP.textContent = 'شكراً على تقييمك 🙏'
    if (lastLogId) api('call_rate', { id: lastLogId, rating: n })
  }
  eSend.onclick = function () {
    var v = eIn.value.replace(/[٠-٩]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'.indexOf(d) }).replace(/\D/g, '')
    if (!/^01[0-25]\d{8}$/.test(v)) { eMsg.textContent = 'اكتب رقم موبايل مصري صح (11 رقم).'; return }
    eSend.disabled = true
    api('callback', { phone: v, note: 'من شاشة نهاية المكالمة' }).then(function (r) { eMsg.textContent = r && r.ok ? 'وصل رقمك. صاحب الشركة هيراجع ويتواصل لو أمكن (من غير وعد بميعاد).' : 'حصلت مشكلة، جرّب كلّمنا على واتساب.'; eSend.disabled = false }).catch(function () { eMsg.textContent = 'حصلت مشكلة، جرّب كلّمنا على واتساب.'; eSend.disabled = false })
  }
  function mountCall() { document.body.appendChild(cv) }
  if (document.body) mountCall(); else document.addEventListener('DOMContentLoaded', mountCall)

  var call = null, lastCall = 0
  function setSt(t, cls) { cSt.textContent = t; cAv.className = 'svc-av' + (cls ? ' ' + cls : '') }
  function api(action, body) {
    return fetch(FN + '?action=' + action, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: KEY, Authorization: 'Bearer ' + KEY }, body: JSON.stringify(body || {}) }).then(function (r) { return r.json() })
  }
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms) }) }
  function alive(c) { return call === c && c.on }

  // نغمة الرنين
  function ringTone(c, secs) {
    return new Promise(function (res) {
      try {
        var t0 = c.ctx.currentTime
        for (var i = 0; i < secs; i += 3) {
          [0, 0.45].forEach(function (d) {
            var o = c.ctx.createOscillator(), g = c.ctx.createGain()
            o.frequency.value = 425; o.connect(g); g.connect(c.ctx.destination)
            g.gain.setValueAtTime(0.0001, t0 + i + d); g.gain.exponentialRampToValueAtTime(0.18, t0 + i + d + 0.03); g.gain.setValueAtTime(0.18, t0 + i + d + 0.35); g.gain.exponentialRampToValueAtTime(0.0001, t0 + i + d + 0.4)
            o.start(t0 + i + d); o.stop(t0 + i + d + 0.45)
          })
        }
      } catch (e) {}
      setTimeout(res, secs * 1000)
    })
  }

  // تشغيل الصوت: صوت المتصفح العربي لو موجود، غير كده صوت السيرفر (mp3)
  function chunks(text) {
    var out = [], parts = String(text).replace(/\s+/g, ' ').split(/(?<=[.!؟?،,:\n])\s*/)
    var cur = ''
    parts.forEach(function (p) { if ((cur + ' ' + p).length > 170) { if (cur) out.push(cur); cur = p } else cur = (cur + ' ' + p).trim() })
    if (cur) out.push(cur)
    return out.filter(function (x) { return x.trim() })
  }
  function fetchTts(t) {
    return fetch(FN + '?action=tts', { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: KEY, Authorization: 'Bearer ' + KEY }, body: JSON.stringify({ text: t }) })
      .then(function (r) { if (!r.ok) throw new Error('tts'); return r.blob() })
  }
  function playBlob(c, blob) {
    return new Promise(function (res) {
      var a = c.audio, url = URL.createObjectURL(blob)
      a.onended = a.onerror = function () { URL.revokeObjectURL(url); res() }
      a.src = url
      var pr = a.play(); if (pr && pr.catch) pr.catch(function () { res() })
    })
  }
  function say(c, text, key) {
    cTx.textContent = text
    setSt('المساعد بيتكلم...', 'talk')
    text = String(text).replace(/https?:\/\/\S+/g, '').replace(/[\u{1F300}-\u{1FAFF}\u2600-\u27BF]/gu, '')
    var fx = key || fixedKey(text)
    if (fx) {
      return fetch('/7store/voice/' + fx + '.mp3').then(function (r) { if (!r.ok) throw 0; return r.blob() }).then(function (b) { if (alive(c)) return playBlob(c, b) }).catch(function () { return sayLive(c, text) })
    }
    return sayLive(c, text)
  }
  function fixedKey(t) {
    t = String(t).replace(/\s+/g, ' ').trim()
    if (t.indexOf('هحولك لصاحب الشركة') > -1) return 'xfer'
    if (t.indexOf('أنا المساعد الذكي. أقدر أساعدك') > -1) return 'greet'
    if (t.indexOf('صاحب الشركة مش متاح') > -1) return 'busy'
    if (t.indexOf('شكراً لاتصالك بسفن ستور') > -1) return 'bye'
    if (t === 'لسه معايا؟') return 'still'
    if (t.indexOf('ماسمعتش كويس') === 0) return 'again'
    return ''
  }
  function playStatic(c, key) {
    return fetch('/7store/voice/' + key + '.mp3').then(function (r) { if (!r.ok) throw 0; return r.blob() }).then(function (b) { if (alive(c)) return playBlob(c, b) }).catch(function () {})
  }
  function sayLive(c, text) {
    var cs = chunks(text), p = Promise.resolve(), next = cs.length ? fetchTts(cs[0]).catch(function () { return null }) : null
    cs.forEach(function (_, i) {
      var cur = next
      next = i + 1 < cs.length ? fetchTts(cs[i + 1]).catch(function () { return null }) : null
      p = p.then(function () { return cur }).then(function (b) {
        if (b && alive(c)) return playBlob(c, b)
        if (!b && alive(c) && !c.vw) { c.vw = true; setSt('الصوت مشغول، الرد مكتوب قدامك', 'ring'); return playStatic(c, 'wait') }
      })
    })
    return p
  }

  // الاستماع: تسجيل لحد ما العميل يسكت، وبعدين تفريغ بـ Whisper
  function listen(c) {
    return new Promise(function (resolve) {
      setSt('بسمعك... اتكلم', 'ring')
      var rec, chunksArr = [], speech = false, t0 = Date.now(), lastVoice = 0, floor = null, calib = []
      var mime = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'].filter(function (m) { return MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(m) })[0] || ''
      try { rec = mime ? new MediaRecorder(c.stream, { mimeType: mime }) : new MediaRecorder(c.stream) } catch (e) { resolve(null); return }
      rec.ondataavailable = function (e) { if (e.data && e.data.size) chunksArr.push(e.data) }
      var finished = false
      function finish(hadSpeech) {
        if (finished) return; finished = true; clearInterval(iv)
        rec.onstop = function () {
          if (!hadSpeech) { resolve({ silent: true }); return }
          resolve({ blob: new Blob(chunksArr, { type: (rec.mimeType || mime || 'audio/webm') }) })
        }
        try { rec.stop() } catch (e) { resolve(null) }
      }
      var buf = new Uint8Array(c.an.fftSize)
      var iv = setInterval(function () {
        if (!alive(c) || c.wantX) { finish(false); return }
        c.an.getByteTimeDomainData(buf)
        var s = 0; for (var i = 0; i < buf.length; i++) { var v = (buf[i] - 128) / 128; s += v * v }
        var rms = Math.sqrt(s / buf.length), now = Date.now()
        if (floor === null) { calib.push(rms); if (now - t0 > 500) { floor = calib.reduce(function (a, b) { return a + b }, 0) / calib.length } return }
        var th = Math.max(0.025, floor * 3)
        if (rms > th) { speech = true; lastVoice = now; setSt('سامعك...', 'ring') }
        if (speech && now - lastVoice > 1300) finish(true)
        else if (speech && now - t0 > 14000) finish(true)
        else if (!speech && now - t0 > 15000) finish(false)
      }, 60)
      rec.start()
    })
  }
  function stt(blob) {
    return fetch(FN + '?action=stt', { method: 'POST', headers: { 'Content-Type': blob.type.split(';')[0] || 'audio/webm', apikey: KEY, Authorization: 'Bearer ' + KEY }, body: blob }).then(function (r) { return r.json() }).then(function (d) { return d && d.text ? String(d.text).trim() : '' }).catch(function () { return '' })
  }
  function ask(c, text) {
    c.msgs.push({ role: 'user', content: text.slice(0, 400) })
    return fetch(FN, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: KEY, Authorization: 'Bearer ' + KEY }, body: JSON.stringify({ tok: userTok(), voice: true, messages: c.msgs.slice(-10) }) }).then(function (r) { return r.json() }).catch(function () { return null })
  }

  function cleanup(c) {
    c.on = false
    try { c.stream && c.stream.getTracks().forEach(function (t) { t.stop() }) } catch (e) {}
    try { c.pc && c.pc.close() } catch (e) {}
    try { c.ctx && c.ctx.close() } catch (e) {}
    try { speechSynthesis.cancel() } catch (e) {}
    try { c.audio.pause(); c.audio.src = '' } catch (e) {}
    try { c.remote && (c.remote.srcObject = null) } catch (e) {}
    clearInterval(c.timer)
  }
  function endCall(announce, opts) {
    var c = call; if (!c) return
    if (c.callId) api('call_end', { id: c.callId })
    cleanup(c); call = null
    var dur = Math.round((Date.now() - (c.t0 || Date.now())) / 1000)
    var turns = c.msgs.filter(function (m) { return m.role === 'user' }).length
    if (turns >= 1 || c.connected || c.cb) {
      lastLogId = ''
      var tr = c.msgs.map(function (m) { return { r: m.role === 'user' ? 'u' : 'a', t: m.content } })
      api('call_log', { tok: userTok(), transcript: tr, duration: dur, transferred: !!c.wasXfer, outcome: c.connected ? 'human' : (c.cb ? 'owner_unavailable' : 'ai'), sid: c.callId || c.lastId || '' }).then(function (r) { if (r && r.id) lastLogId = r.id }).catch(function () {})
      eT.textContent = announce || 'المكالمة خلصت'
      eP.textContent = 'قيّم المكالمة:'; starEls.forEach(function (x) { x.className = '' })
      eCb.style.display = c.cb ? 'block' : 'none'; eMsg.textContent = ''
      cv.classList.add('ended')
    } else {
      cv.classList.remove('on')
      if (announce) addMsg('sys', announce)
    }
  }
  bEnd.onclick = function () { endCall() }
  bX.onclick = function () {
    var c = call; if (!c || c.human || c.busyX) return
    c.wantX = true
  }

  function startCall() {
    if (call || !CALL_OK) return
    if (Date.now() - lastCall < 15000) return
    lastCall = Date.now()
    var c = { on: true, msgs: [], audio: new Audio(), human: false, t0: Date.now() }
    cv.classList.remove('ended')
    call = c
    cv.classList.add('on'); cTx.textContent = ''; setSt('بنرن...', 'ring')
    try { c.ctx = new (window.AudioContext || window.webkitAudioContext)(); if (c.ctx.resume) c.ctx.resume() } catch (e) { endCall('الميكروفون أو الصوت مش شغال على جهازك.'); return }
    try { c.audio.play().catch(function () {}) } catch (e) {} // فك قفل الصوت بلمسة المستخدم
    close()
    navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }).then(function (stream) {
      if (!alive(c)) { stream.getTracks().forEach(function (t) { t.stop() }); return }
      c.stream = stream
      var src = c.ctx.createMediaStreamSource(stream); c.an = c.ctx.createAnalyser(); c.an.fftSize = 1024; src.connect(c.an)
      return ringTone(c, 3).then(function () {
        if (!alive(c)) return
        return say(c, 'أهلاً بيك في سفن ستور، أنا المساعد الذكي. أقدر أساعدك إزاي؟ ولو عايز تكلم صاحب الشركة قولي حوّلني.')
      }).then(function () { return loop(c) })
    }).catch(function () { if (alive(c)) endCall('الميكروفون مقفول. افتح إعدادات الموقع (أيقونة القفل جنب اللينك) واختار الميكروفون: سماح، وبعدها جرب تاني. لو لسه مش شغال اكتب لنا في الشات.') })
  }

  function loop(c) {
    if (!alive(c) || c.human) return Promise.resolve()
    var silent = 0
    function turn() {
      if (!alive(c) || c.human) return Promise.resolve()
      if (c.wantX) { c.wantX = false; return handle('حوّلني لصاحب الشركة لو سمحت') }
      return listen(c).then(function (r) {
        if (!alive(c) || c.human) return
        if (c.wantX) { c.wantX = false; return handle('حوّلني لصاحب الشركة لو سمحت') }
        if (!r) { endCall('الاتصال خلص.'); return }
        if (r.silent) {
          silent++
          if (silent >= 2) { return say(c, 'شكراً لاتصالك بسفن ستور. لو احتجت حاجة كلمنا تاني.').then(function () { endCall('المكالمة خلصت.') }) }
          return say(c, 'لسه معايا؟').then(turn)
        }
        silent = 0
        setSt('بفهم كلامك...', 'ring')
        return stt(r.blob).then(function (text) {
          if (!alive(c)) return
          if (!text) return say(c, 'ماسمعتش كويس، ممكن تعيد؟').then(turn)
          cTx.textContent = '🗣 ' + text
          return handle(text)
        })
      })
    }
    function handle(text) {
      c.busyX = true
      setSt('بفكر...', 'ring')
      return ask(c, text).then(function (d) {
        c.busyX = false
        if (!alive(c)) return
        var reply = d && d.reply ? String(d.reply) : 'حصلت مشكلة صغيرة، ممكن تعيد كلامك؟'
        c.msgs.push({ role: 'assistant', content: reply })
        if (d && d.cb) { c.cb = true; eIn.value = '' }
        return say(c, reply, d && d.voice_key).then(function () {
          if (!alive(c)) return
          if (d && d.transfer && d.call_id) return transfer(c, d.call_id)
          return turn()
        })
      })
    }
    return turn()
  }

  // ---------- تحويل لصاحب الشركة (WebRTC) ----------
  function waitGather(pc) {
    return new Promise(function (res) {
      if (pc.iceGatheringState === 'complete') return res()
      var t = setTimeout(res, 5000)
      pc.addEventListener('icegatheringstatechange', function () { if (pc.iceGatheringState === 'complete') { clearTimeout(t); res() } })
    })
  }
  function transfer(c, callId) {
    c.callId = callId; c.human = true; c.wasXfer = true
    setSt('بنرن على صاحب الشركة... استنى', 'ring')
    var ringIv = setInterval(function () { if (alive(c) && !c.connected) ringTone(c, 3) }, 3500)
    ringTone(c, 3)
    function fail(msg) {
      clearInterval(ringIv)
      if (!alive(c)) return
      try { c.pc && c.pc.close() } catch (e) {}
      c.pc = null; c.human = false; c.connected = false; c.cb = true; eIn.value = ''
      api('call_end', { id: callId }); c.callId = ''
      addMsg('assistant', 'وصّلت طلبك لصاحب الشركة وهيتواصل معاك بنفسه.', [{ label: 'كلّم الدعم على واتساب', href: WA }, { label: 'افتح صفحة الدعم', href: SUPPORT }])
      say(c, msg || 'وصّلت طلبك لصاحب الشركة وهيتواصل معاك بنفسه. تحب أساعدك في حاجة تانية؟').then(function () { return loop(c) })
    }
    return api('ice').then(function (d) {
      var pc = new RTCPeerConnection({ iceServers: (d && d.iceServers) || [{ urls: 'stun:stun.l.google.com:19302' }] })
      c.pc = pc
      c.stream.getTracks().forEach(function (t) { pc.addTrack(t, c.stream) })
      c.remote = new Audio(); c.remote.autoplay = true
      pc.ontrack = function (e) { c.remote.srcObject = e.streams[0]; var p = c.remote.play(); if (p && p.catch) p.catch(function () {}) }
      pc.onconnectionstatechange = function () {
        if (!alive(c)) return
        if (pc.connectionState === 'connected') {
          clearInterval(ringIv); c.connected = true
          cAi.textContent = '👤 متصل بصاحب الشركة'; cName.textContent = 'صاحب الشركة'
          var t0 = Date.now(); setSt('متصل 00:00', 'talk')
          c.timer = setInterval(function () { var s = Math.floor((Date.now() - t0) / 1000); setSt('متصل ' + ('0' + Math.floor(s / 60)).slice(-2) + ':' + ('0' + (s % 60)).slice(-2), 'talk') }, 1000)
        } else if (c.connected && (pc.connectionState === 'failed' || pc.connectionState === 'disconnected' || pc.connectionState === 'closed')) {
          endCall('المكالمة مع صاحب الشركة خلصت.')
        } else if (!c.connected && pc.connectionState === 'failed') {
          fail('مقدرتش أوصّلك بصاحب الشركة بالصوت من شبكتك. سجلت بلاغك وهو هيراجعه.')
        }
      }
      return pc.createOffer({ offerToReceiveAudio: true }).then(function (o) { return pc.setLocalDescription(o) }).then(function () { return waitGather(pc) }).then(function () {
        return api('call_offer', { id: callId, offer: pc.localDescription.sdp })
      }).then(function (r) {
        if (!r || !r.ok) { fail(); return }
        var t0 = Date.now()
        return (function poll() {
          if (!alive(c) || c.connected || !c.pc) return
          if (Date.now() - t0 > 95000) { fail(); return }
          return api('call_poll', { id: callId }).then(function (s) {
            if (!alive(c)) return
            if (s && s.answer && !c.gotAnswer) { c.gotAnswer = true; return pc.setRemoteDescription({ type: 'answer', sdp: s.answer }).then(function () { return sleep(2000).then(poll) }) }
            if (s && /ended/.test(s.status || '')) { fail(); return }
            return sleep(2000).then(poll)
          }).catch(function () { return sleep(2500).then(poll) })
        })()
      })
    }).catch(function () { fail() })
  }
  btnCall.onclick = function () { startCall() }

  // ---------- فتح/غلق ----------
  function open() {
    box.classList.add('sv-open'); fab.style.display = 'none'
    if (!body.childNodes.length) restore()
    setTimeout(function () { try { ta.focus({ preventScroll: true }) } catch (e) {} }, 50); scroll()
  }
  function close() { box.classList.remove('sv-open'); fab.style.display = ''; try { speechSynthesis.cancel() } catch (e) {} }
  fab.onclick = open; btnClose.onclick = close
  window.SevenAI = { open: open, close: close }
})();

/* ---- the assistant lives in the bottom bar -------------------------------
   A round button floating over the page sat on top of the package cards.
   It is now a normal fifth item in the bottom bar: same panel, nothing
   hovering over the content. */
(function () {
  try {
    var css = document.createElement('style');
    css.textContent = '#sv-ai-fab,#bot-fab,.bot-fab{display:none!important}';
    document.head.appendChild(css);
  } catch (e) {}

  function open() {
    var f = document.getElementById('sv-ai-fab');
    if (f) { f.click(); return; }
    var b = document.querySelector('.bot-fab');
    if (b) b.click();
  }

  function place() {
    var nav = document.querySelector('.bottomnav');
    if (!nav || nav.querySelector('.s7-nav-ai')) return;
    var a = document.createElement('a');
    a.className = 's7-nav-ai';
    a.href = '#';
    a.setAttribute('role', 'button');
    a.setAttribute('aria-label', 'مساعد 7 Store');
    a.innerHTML = '<span class="bi" aria-hidden="true"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a8 8 0 0 1-8 8H7l-4 3 1.2-4.2A8 8 0 1 1 21 12Z"/></svg></span>المساعد';
    a.addEventListener('click', function (e) { e.preventDefault(); open(); });
    nav.appendChild(a);
  }

  function boot() {
    place();
    try { new MutationObserver(function () { place() }).observe(document.body, { childList: true, subtree: true }) } catch (e) {}
    setTimeout(place, 800); setTimeout(place, 2000); setTimeout(place, 4000);
  }
  if (document.readyState !== 'loading') boot(); else document.addEventListener('DOMContentLoaded', boot);
})();
