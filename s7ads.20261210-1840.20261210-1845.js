/* 7 Store — ad slots (promo banners he controls + a reserved third-party slot)
   Front-end only. Reads settings.key = 'ads' with the public key.
   Renders nothing at all when a slot has no content. No placeholder art. */
(function () {
  var SB = 'https://sqwwcgvtpbmhsksyrtol.supabase.co';
  var KEY = 'sb_publishable_zg1pd7on5tF3nU_rcrrZLA_uqDp_1oZ';
  var cache = null;

  // The store is served from /7store/ on GitHub Pages and from the root on the
  // Cloudflare host, so every path resolves against where this file itself lives.
  var BASE = (function () {
    var s = document.querySelector('script[src*="s7ads."]');
    var p = s ? (s.getAttribute('src') || '') : '/7store/s7ads.20261210-1840.20261210-1845.js';
    if (/^https?:/i.test(p)) { try { p = new URL(p).pathname; } catch (e) { p = '/7store/s7ads.20261210-1840.20261210-1845.js'; } }
    return p.replace(/[^/]*$/, '') || '/';
  })();

  function sitePath(v) {
    v = String(v || '').trim();
    if (!v) return '';
    if (/^(https?:|data:)/i.test(v)) return v;
    return BASE + v.replace(/^\/?(7store\/)?/, '');
  }

  var CSS = [
    '.s7ad-promo{display:flex;align-items:stretch;gap:0;position:relative;overflow:hidden;border-radius:14px;',
    'border:1px solid rgba(255,211,74,.28);background:#12100c;aspect-ratio:16/5;width:100%;max-width:100%;',
    'text-decoration:none;direction:rtl;margin:18px 0}',
    '.s7ad-promo-img{flex:0 0 42%;min-height:100%;overflow:hidden;display:block}',
    '.s7ad-promo-img img{display:block;width:100%;height:100%;object-fit:cover}',
    '.s7ad-promo--noimg .s7ad-promo-img{display:none}',
    '.s7ad-promo--noimg .s7ad-promo-copy{flex:1 1 100%;align-items:center;text-align:center;padding:12px 16px}',
    '.s7ad-promo--noimg .s7ad-promo-copy b{white-space:normal}',
    '.s7ad-promo-copy{flex:1 1 auto;display:flex;flex-direction:column;justify-content:center;gap:3px;padding:10px 12px;min-width:0}',
    '.s7ad-promo-copy b{font:800 15px/1.35 Cairo,system-ui,sans-serif;color:#ffd34a;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '.s7ad-promo-copy small{font:600 12px/1.45 Cairo,system-ui,sans-serif;color:#cfc6ae;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}',
    '.s7ad-promo .s7ad-tag{position:absolute;top:6px;left:6px;font:700 9px/1 Cairo,system-ui,sans-serif;color:#8a8272;',
    'background:rgba(0,0,0,.45);padding:3px 5px;border-radius:5px}',
    '.s7ad-bar{display:block;position:relative;z-index:50;background:linear-gradient(90deg,#1b1508,#2a1f08,#1b1508);color:#ffd34a;',
    'text-align:center;font:800 13px/1.5 Cairo,system-ui,sans-serif;padding:7px 36px;direction:rtl;text-decoration:none;',
    'border-bottom:1px solid rgba(255,211,74,.35)}',
    '.s7ad-bar button{position:absolute;inset-inline-end:6px;top:50%;transform:translateY(-50%);background:none;border:0;color:#bdb39a;font:800 16px/1 Cairo,sans-serif;cursor:pointer;padding:4px 8px}',
    '.s7ad-promo+.s7ad-promo{margin-top:0}',
    '.s7ad-net{display:block;width:100%;max-width:100%;margin:18px 0;overflow:hidden;direction:rtl}',
    '.s7ad-net[data-reserved="1"]{min-height:100px}'
  ].join('');

  function style() {
    if (document.getElementById('s7ad-style')) return;
    var s = document.createElement('style');
    s.id = 's7ad-style';
    s.textContent = CSS;
    document.head.appendChild(s);
  }

  function load() {
    if (cache) return Promise.resolve(cache);
    var url = SB + '/rest/v1/settings?key=eq.ads&select=value';
    return fetch(url, { headers: { apikey: KEY, Authorization: 'Bearer ' + KEY } })
      .then(function (r) { return r.ok ? r.json() : []; })
      .then(function (rows) {
        var v = rows && rows[0] && rows[0].value;
        if (typeof v === 'string') { try { v = JSON.parse(v); } catch (e) { v = null; } }
        cache = v || {};
        return cache;
      })
      .catch(function () { cache = {}; return cache; });
  }

  // a broken or missing image must never leave half the banner empty: the card
  // drops the image side and centers the copy across the full width instead
  function absImg(v) {
    return sitePath(v);
  }

  function promoNode(p) {
    var a = document.createElement('a');
    a.className = 's7ad-promo';
    a.href = /^https?:/i.test(p.href || '') ? p.href : sitePath(p.href);
    a.setAttribute('data-s7ad', 'promo');
    if (/^https?:/i.test(p.href || '')) { a.target = '_blank'; a.rel = 'noopener'; }
    var img = document.createElement('span');
    img.className = 's7ad-promo-img';
    var im = document.createElement('img');
    im.alt = '';
    im.decoding = 'async';
    im.onerror = function () { a.classList.add('s7ad-promo--noimg'); };
    im.onload = function () { if (!im.naturalWidth) a.classList.add('s7ad-promo--noimg'); };
    im.src = absImg(p.image);
    img.appendChild(im);
    var copy = document.createElement('span');
    copy.className = 's7ad-promo-copy';
    var b = document.createElement('b');
    b.textContent = p.title || '';
    var sm = document.createElement('small');
    sm.textContent = p.subtitle || '';
    copy.appendChild(b);
    if (p.subtitle) copy.appendChild(sm);
    var tag = document.createElement('span');
    tag.className = 's7ad-tag';
    tag.textContent = 'إعلان';
    a.appendChild(img); a.appendChild(copy); a.appendChild(tag);
    return a;
  }

  function netNode(html) {
    var box = document.createElement('div');
    box.className = 's7ad-net';
    box.setAttribute('data-s7ad', 'network');
    box.setAttribute('data-reserved', '1');
    var doc = new DOMParser().parseFromString('<div>' + html + '</div>', 'text/html');
    var src = doc.body.firstChild ? doc.body.firstChild.childNodes : [];
    for (var i = 0; i < src.length; i++) {
      var n = src[i];
      if (n.tagName === 'SCRIPT') {
        var sc = document.createElement('script');
        for (var j = 0; j < n.attributes.length; j++) sc.setAttribute(n.attributes[j].name, n.attributes[j].value);
        sc.text = n.text || '';
        box.appendChild(sc);
      } else {
        box.appendChild(document.importNode(n, true));
      }
    }
    // if the network never fills it, collapse so no empty box is left behind
    setTimeout(function () {
      if (!box.childElementCount || box.getBoundingClientRect().height < 20) {
        box.setAttribute('data-reserved', '0');
        box.style.display = 'none';
      }
    }, 4000);
    return box;
  }

  function barNode(b) {
    var a = document.createElement(b.href ? 'a' : 'div');
    a.className = 's7ad-bar';
    a.setAttribute('data-s7ad', 'bar');
    if (b.href) {
      a.href = /^https?:/i.test(b.href) ? b.href : sitePath(b.href);
      if (/^https?:/i.test(b.href)) { a.target = '_blank'; a.rel = 'noopener'; }
    }
    a.appendChild(document.createTextNode(b.text));
    var x = document.createElement('button');
    x.type = 'button'; x.setAttribute('aria-label', 'إغلاق'); x.textContent = '×';
    x.onclick = function (e) {
      e.preventDefault(); e.stopPropagation();
      try { sessionStorage.setItem('s7bar', String(b.text)); } catch (er) {}
      a.remove();
    };
    a.appendChild(x);
    return a;
  }

  function runBar() {
    load().then(function (cfg) {
      var b = cfg.bar;
      if (!b || !b.enabled || !b.text || document.querySelector('[data-s7ad="bar"]')) return;
      try { if (sessionStorage.getItem('s7bar') === String(b.text)) return; } catch (e) {}
      style();
      document.body.insertBefore(barNode(b), document.body.firstChild);
    });
  }

  function insertAfter(node, ref) {
    if (ref && ref.parentNode) ref.parentNode.insertBefore(node, ref.nextSibling);
  }

  function run() {
    var path = location.pathname.replace(/\/+$/, '');
    var root = BASE.replace(/\/+$/, '');
    var rel = path.indexOf(root) === 0 ? path.slice(root.length) : null;
    var isHome = rel === '' || rel === '/index.html';
    var isProduct = !!rel && /^\/g\/[^/]+$/.test(rel);
    runBar();
    if (!isHome && !isProduct) return;
    load().then(function (cfg) {
      style();
      var promos = (cfg.promos || []).filter(function (p) { return p && p.active !== false && p.title; })
        .sort(function (a, b) { return (a.order || 0) - (b.order || 0); });
      var net = cfg.network && cfg.network.enabled && cfg.network.html ? cfg.network.html : '';

      if (isHome) {
        if (promos.length && !document.querySelector('[data-s7ad="promo"]')) {
          var firstSection = document.querySelector('.gold-cat');
          var host = document.querySelector('#gold-packages') || document.querySelector('main');
          var ref = firstSection;
          promos.slice(0, 4).forEach(function (pr) {
            var node = promoNode(pr);
            if (ref) { insertAfter(node, ref); ref = node; }
            else if (host) host.appendChild(node);
          });
        }
        if (net && !document.querySelector('[data-s7ad="network"]')) {
          var anchor = document.querySelector('.gold-trust') || document.querySelector('.gold-shop');
          var box = netNode(net);
          if (anchor && anchor.parentNode) anchor.parentNode.insertBefore(box, anchor);
          else document.body.appendChild(box);
        }
      }

      if (isProduct && net && !document.querySelector('[data-s7ad="network"]')) {
        var pkg = document.querySelector('.product-package');
        var sec = pkg ? pkg.closest('section') : null;
        var box2 = netNode(net);
        if (sec) insertAfter(box2, sec);
        else {
          var aside = document.querySelector('.product-summary');
          if (aside) aside.appendChild(box2);
        }
      }
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(run, 400); });
  else setTimeout(run, 400);
  window.addEventListener('app:navigate', function () { setTimeout(run, 600); });
})();
