/* 7 Store - Arabic/English language switch. Arabic stays the default (RTL). Standalone, no secrets. */
(function () {
  'use strict'
  var p = location.pathname
  if (/\/admin(\/|$)/.test(p)) return
  var KEY = 'sv_lang'
  var base = p.indexOf('/7store') === 0 ? '/7store/' : '/'
  var lang = 'ar'
  try {
    var q = new URLSearchParams(location.search).get('lang')
    if (q === 'en' || q === 'ar') localStorage.setItem(KEY, q)
    lang = localStorage.getItem(KEY) === 'en' ? 'en' : 'ar'
  } catch (e) {}
  var D = null, keys = null, cache = new Map()
  var TITLES = {
    '7 Store': '7 Store'
  }
  var PATTERNS = [
    [/^منذ (\d+) ساعة$/, '$1 hours ago'],
    [/^منذ (\d+) دقيقة$/, '$1 minutes ago'],
    [/^منذ (\d+) يوم$/, '$1 days ago'],
    [/^(\d+) باقات?$/, '$1 packages'],
    [/^(\d+) د$/, '$1 min'],
    [/^اختار باقة (.+)$/, function (m, g) { return 'Choose a package: ' + (D[g] || g) }],
    [/^(\d+) طلب مطابق\.\s*إجمالي الطلبات المكتملة: ([\d.,]+)\s*(?:EGP|ج\.م)?$/, function (m, a, b) { return a + ' matching orders. Total completed orders: ' + b + ' EGP' }],
    [/الإيميل أو كلمة السر غلط/, 'Wrong email or password'],
    [/^ألعاب$/, 'Games'],
    [/^(\d+) منتج$/, '$1 products'],
    [/إعدادات الإشعارات/, 'Notification settings'],
    [/^(\d+) طلب$/, '$1 orders'],
    [/^(\d+) باقة$/, '$1 packages']
  ]
  function load(cb) {
    if (D) return cb()
    var s = document.createElement('script')
    s.src = base + 'i18n-dict.js?v=' + ((document.querySelector('script[data-s7build]') || { dataset: {} }).dataset.s7build || '11')
    s.onload = function () {
      D = window.__SV_EN || {}
      keys = Object.keys(D).filter(function (k) { return k.length >= 12 }).sort(function (a, b) { return b.length - a.length })
      cb()
    }
    document.head.appendChild(s)
  }
  var MONTHS = { 'يناير': 'Jan', 'فبراير': 'Feb', 'مارس': 'Mar', 'أبريل': 'Apr', 'إبريل': 'Apr', 'مايو': 'May', 'يونيو': 'Jun', 'يوليو': 'Jul', 'أغسطس': 'Aug', 'سبتمبر': 'Sep', 'أكتوبر': 'Oct', 'نوفمبر': 'Nov', 'ديسمبر': 'Dec' }
  function post(o) {
    o = o.replace(/ج\.م/g, 'EGP')
    if (/\d/.test(o) && /[\u0600-\u06FF]/.test(o)) {
      o = o.replace(/بونص/g, 'Bonus').replace(/جوهرة|جواهر/g, 'Gems').replace(/كريستال/g, 'Crystals').replace(/روبوكس/g, 'Robux')
      o = o.replace(/(\d{1,2}:\d{2})\s*م/g, '$1 PM').replace(/(\d{1,2}:\d{2})\s*ص/g, '$1 AM')
      Object.keys(MONTHS).forEach(function (m) { o = o.split(m).join(MONTHS[m]) })
      o = o.replace(/،/g, ',')
    }
    return o
  }
  function tr(text) {
    var t = text.trim()
    if (t === 'بونص') return text.replace(t, 'Bonus')
    if (!t || !/[\u0600-\u06FF]/.test(t)) return text.replace(/ج\.م/g, 'EGP')
    if (cache.has(t)) { var c0 = cache.get(t); return text.replace(t, function () { return c0 }) }
    var out = null
    if (D[t] != null) out = D[t]
    else {
      for (var i = 0; i < PATTERNS.length; i++) if (PATTERNS[i][0].test(t)) { out = t.replace(PATTERNS[i][0], PATTERNS[i][1]); break }
      if (out == null) {
        out = t
        for (var j = 0; j < keys.length; j++) if (out.indexOf(keys[j]) > -1) out = out.split(keys[j]).join(D[keys[j]])
      }
    }
    out = post(out)
    cache.set(t, out)
    return text.replace(t, function () { return out })
  }
  var ATTRS = ['placeholder', 'aria-label', 'title', 'alt']
  function skip(n) {
    var e = n.nodeType === 1 ? n : n.parentNode
    var e0 = e
    if (e0 && e0.closest) {
      var ai = e0.closest('#sv-ai')
      if (ai && e0.closest('.sv-b')) return true
    }
    while (e && e.nodeType === 1) {
      if (e.id === 'sv-ai-msgs' || e.getAttribute && e.getAttribute('data-sv-noi18n') != null) return true
      var tg = e.tagName
      if (tg === 'SCRIPT' || tg === 'STYLE' || tg === 'TEXTAREA') return true
      e = e.parentNode
    }
    return false
  }
  function doText(n) {
    if (skip(n)) return
    var v = n.nodeValue
    if (n.__svAr != null && n.__svEn === v) return
    if (n.__svAr != null && n.__svEn !== v) { n.__svAr = null }
    var o = tr(v)
    if (o !== v) { n.__svAr = v; n.__svEn = o; n.nodeValue = o }
  }
  function doEl(e) {
    if (e.nodeType !== 1 || skip(e)) return
    for (var i = 0; i < ATTRS.length; i++) {
      var a = ATTRS[i], v = e.getAttribute(a)
      if (v && /[\u0600-\u06FF]/.test(v) && !(e.__svA && e.__svA[a] === v)) {
        var o = tr(v)
        if (o !== v) { e.__svA = e.__svA || {}; e.__svA[a + '_ar'] = v; e.__svA[a] = o; e.setAttribute(a, o) }
      }
    }
  }
  function walk(root) {
    if (root.nodeType === 3) { doText(root); return }
    if (root.nodeType !== 1) return
    doEl(root)
    var w = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT)
    var n
    while ((n = w.nextNode())) { if (n.nodeType === 3) doText(n); else doEl(n) }
  }
  function restore(root) {
    var w = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT)
    var n
    while ((n = w.nextNode())) {
      if (n.nodeType === 3) { if (n.__svAr != null) { n.nodeValue = n.__svAr; n.__svAr = null } }
      else if (n.__svA) { ATTRS.forEach(function (a) { if (n.__svA[a + '_ar'] != null) n.setAttribute(a, n.__svA[a + '_ar']) }); n.__svA = null }
    }
  }
  var META_AR = null, TITLE_AR = null
  function setTitle() {
    var m = document.querySelector('meta[name="description"]')
    if (lang === 'en') {
      if (TITLE_AR == null) TITLE_AR = document.title
      var t = tr(TITLE_AR)
      if (document.title !== t) document.title = t
      if (m) {
        if (META_AR == null) META_AR = m.getAttribute('content')
        m.setAttribute('content', 'Top up PUBG UC and Free Fire gems in Egypt. Clear packages and prices, manual payment review.')
      }
    } else {
      if (TITLE_AR != null) { document.title = TITLE_AR; TITLE_AR = null }
      if (m && META_AR != null) { m.setAttribute('content', META_AR); META_AR = null }
    }
  }
  function css() {
    if (document.getElementById('sv-en-css')) return
    var st = document.createElement('style'); st.id = 'sv-en-css'
    st.textContent = 'html.sv-en body,html.sv-en body *:not(svg):not(svg *){direction:ltr}html.sv-en [data-sv-noi18n]{direction:ltr}html.sv-en .card,html.sv-en p,html.sv-en .callout,html.sv-en label,html.sv-en h1,html.sv-en h2,html.sv-en h3{text-align:start}html.sv-en .product-step>input{text-align:left}'
    document.head.appendChild(st)
  }
  function applyDir() {
    var h = document.documentElement
    if (lang === 'en') { h.setAttribute('lang', 'en'); h.setAttribute('dir', 'ltr'); h.classList.add('sv-en'); if (document.head) css(); else document.addEventListener('DOMContentLoaded', css) }
    else { h.setAttribute('lang', 'ar'); h.setAttribute('dir', 'rtl'); h.classList.remove('sv-en') }
  }
  var busy = false
  function addToggle() {
    var host = document.querySelector('.top-actions')
    var b = document.getElementById('sv-lang')
    if (b && host && b.parentNode === host) { b.textContent = lang === 'en' ? 'عربي' : 'EN'; return }
    if (b) b.remove()
    if (!host) return
    b = document.createElement('button')
    b.id = 'sv-lang'; b.type = 'button'; b.setAttribute('data-sv-noi18n', '')
    b.className = 'icon-btn'
    b.style.cssText = 'font-weight:800;min-width:44px;padding:0 10px;letter-spacing:.3px;color:#ffd343;border:1px solid #8c6b27'
    b.setAttribute('aria-label', 'Language / اللغة')
    b.textContent = lang === 'en' ? 'عربي' : 'EN'
    b.onclick = function () { setLang(lang === 'en' ? 'ar' : 'en') }
    host.insertBefore(b, host.firstChild)
  }
  function setLang(l) {
    lang = l
    try { localStorage.setItem(KEY, l) } catch (e) {}
    busy = true
    applyDir()
    if (l === 'en') load(function () { walk(document.body); setTitle(); busy = false; addToggle() })
    else { restore(document.documentElement); setTitle(); busy = false; addToggle() }
  }
  var timer
  function onMut(muts) {
    if (busy) return
    if (lang === 'en' && D) {
      busy = true
      try {
        muts.forEach(function (m) {
          if (m.type === 'childList') m.addedNodes.forEach(walk)
          else if (m.type === 'characterData') doText(m.target)
          else if (m.type === 'attributes') doEl(m.target)
        })
      } finally { busy = false }
    }
    clearTimeout(timer)
    timer = setTimeout(function () { addToggle(); if (lang === 'en' && D) setTitle() }, 120)
  }
  applyDir()
  var start = function () {
    var mo = new MutationObserver(onMut)
    mo.observe(document.documentElement, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS })
    if (lang === 'en') load(function () {
      busy = true; walk(document.documentElement); setTitle(); busy = false; addToggle()
      var again = function () { if (lang !== 'en' || !D) return; busy = true; try { walk(document.body); setTitle() } finally { busy = false } }
      setTimeout(again, 1200); setTimeout(again, 3500)
    })
    else addToggle()
  }
  start()
})()
