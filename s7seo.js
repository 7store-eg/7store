(function () {
  "use strict";
  var el = document.getElementById("s7seo-data");
  if (!el) return;
  var d;
  try { d = JSON.parse(el.textContent || "{}"); } catch (e) { return; }
  if (!d || !d.slug) return;

  var ORIGIN = "https://7store.dpdns.org/";

  function addLd(obj) {
    var s = document.createElement("script");
    s.type = "application/ld+json";
    s.textContent = JSON.stringify(obj);
    document.head.appendChild(s);
  }

  function lowestPrice() {
    var best = null;
    var nodes = document.querySelectorAll("main strong");
    for (var i = 0; i < nodes.length; i++) {
      var raw = nodes[i].textContent || "";
      if (raw.indexOf("ج.م") === -1) continue;
      var digits = raw.replace(/[^\d.]/g, "");
      var v = parseFloat(digits);
      if (isFinite(v) && v > 0 && v < 100000 && (best === null || v < best)) best = v;
    }
    return best;
  }

  function packageCount() {
    var nodes = document.querySelectorAll("main strong");
    var n = 0;
    for (var i = 0; i < nodes.length; i++) {
      if ((nodes[i].textContent || "").indexOf("ج.م") > -1) n++;
    }
    return n;
  }

  function build(wrap) {
    if (document.getElementById("s7seo-block")) return true;

    var sec = document.createElement("section");
    sec.id = "s7seo-block";
    sec.className = "product-step";
    sec.setAttribute("dir", "rtl");
    sec.setAttribute("aria-label", d.heading);
    sec.style.cssText = "margin-top:18px;padding:16px;border:1px solid rgba(181,129,28,.35);border-radius:16px;background:rgba(255,255,255,.02)";

    var h2 = document.createElement("h2");
    h2.textContent = d.heading;
    h2.style.cssText = "margin:0 0 10px;font-size:18px;line-height:1.6;color:#ffd56c";
    sec.appendChild(h2);

    var p = document.createElement("p");
    p.textContent = d.intro;
    p.style.cssText = "margin:0 0 10px;line-height:1.95;color:#d9d3c6;font-size:14.5px";
    sec.appendChild(p);

    if (d.faq && d.faq.length) {
      var h3 = document.createElement("h3");
      h3.textContent = "أسئلة شائعة";
      h3.style.cssText = "margin:14px 0 6px;font-size:16px;color:#f2dfb5";
      sec.appendChild(h3);
      for (var i = 0; i < d.faq.length; i++) {
        var det = document.createElement("details");
        det.style.cssText = "border-top:1px solid rgba(181,129,28,.22);padding:9px 0";
        var sum = document.createElement("summary");
        sum.textContent = d.faq[i].q;
        sum.style.cssText = "cursor:pointer;font-weight:700;color:#fff;font-size:14px";
        var ans = document.createElement("p");
        ans.textContent = d.faq[i].a;
        ans.style.cssText = "margin:8px 0 0;line-height:1.9;color:#cfc9bd;font-size:14px";
        det.appendChild(sum);
        det.appendChild(ans);
        sec.appendChild(det);
      }
    }

    if (d.related && d.related.length) {
      var h4 = document.createElement("h3");
      h4.textContent = "ألعاب تانية في المتجر";
      h4.style.cssText = "margin:16px 0 8px;font-size:16px;color:#f2dfb5";
      sec.appendChild(h4);
      var ul = document.createElement("ul");
      ul.style.cssText = "margin:0;padding:0;list-style:none;display:flex;flex-wrap:wrap;gap:8px";
      for (var j = 0; j < d.related.length; j++) {
        var li = document.createElement("li");
        var a = document.createElement("a");
        a.href = d.related[j].href;
        a.textContent = d.related[j].text;
        a.style.cssText = "display:inline-block;padding:6px 12px;border:1px solid rgba(181,129,28,.4);border-radius:999px;color:#ffd56c;text-decoration:none;font-size:13px";
        li.appendChild(a);
        ul.appendChild(li);
      }
      sec.appendChild(ul);
    }

    var anchor = wrap.querySelector(".product-independent");
    if (anchor && anchor.parentNode === wrap) wrap.insertBefore(sec, anchor);
    else wrap.appendChild(sec);

    var url = ORIGIN + "g/" + d.slug + "/";

    addLd({
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      "itemListElement": [
        { "@type": "ListItem", "position": 1, "name": "المتجر", "item": ORIGIN },
        { "@type": "ListItem", "position": 2, "name": d.name, "item": url }
      ]
    });

    if (d.faq && d.faq.length) {
      var qs = [];
      for (var k = 0; k < d.faq.length; k++) {
        qs.push({
          "@type": "Question",
          "name": d.faq[k].q,
          "acceptedAnswer": { "@type": "Answer", "text": d.faq[k].a }
        });
      }
      addLd({ "@context": "https://schema.org", "@type": "FAQPage", "mainEntity": qs });
    }

    function emitProduct() {
      var prod = {
        "@context": "https://schema.org",
        "@type": "Product",
        "name": d.productName,
        "description": d.intro,
        "url": url,
        "category": d.categoryLabel,
        "brand": { "@type": "Brand", "name": "7 Store" }
      };
      if (d.image) prod.image = ORIGIN + d.image.replace(/^\/+/, "");
      var low = lowestPrice();
      if (low !== null) {
        prod.offers = {
          "@type": "AggregateOffer",
          "priceCurrency": "EGP",
          "lowPrice": low,
          "offerCount": packageCount() || 1,
          "availability": "https://schema.org/InStock",
          "url": url,
          "seller": { "@type": "Organization", "name": "7 Store" }
        };
      }
      var prev = document.getElementById("s7seo-product-ld");
      if (prev && prev.parentNode) prev.parentNode.removeChild(prev);
      var s = document.createElement("script");
      s.type = "application/ld+json";
      s.id = "s7seo-product-ld";
      s.textContent = JSON.stringify(prod);
      document.head.appendChild(s);
      return low !== null;
    }
    if (!emitProduct()) {
      var tries = 0;
      var pt = setInterval(function () {
        if (emitProduct() || ++tries > 20) clearInterval(pt);
      }, 500);
    }
    return true;
  }

  function start() {
    var wrap = document.querySelector("main .wrap");
    if (wrap && build(wrap)) return;
    var n = 0;
    var t = setInterval(function () {
      var w = document.querySelector("main .wrap");
      if (w && build(w)) clearInterval(t);
      else if (++n > 80) clearInterval(t);
    }, 250);
  }

  if (document.readyState === "complete") start();
  else window.addEventListener("load", start, { once: true });
})();
