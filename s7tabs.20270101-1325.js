/* 7 Store: one tab row on every game page, built from that game's own package
 * names. The most common token in the package names is treated as the game's
 * currency; everything else is an offer or an item. Tabs are only drawn when
 * there is a real majority (at least two packages of the same currency) and at
 * least two packages that are not it - otherwise the page keeps its plain list,
 * because a single tab that switches nothing is worse than no tabs.
 *
 * PUBG keeps its own five-tab row (UC / PRIME / WOW / العناصر / استرداد), so this
 * script does not run there. Pure DOM, no network: it works in Arabic and English
 * because it classifies whatever text the cards are showing. v1
 */
(function () {
  "use strict";
  var SLUG = (location.pathname.match(/\/g\/([a-z0-9-]+)\//) || [])[1] || "";
  if (!SLUG || SLUG === "pubg-mobile") return;
  if (window.__s7tabs) return;
  window.__s7tabs = 1;

  function isEN() {
    try { var d = document.documentElement; return d.classList.contains("sv-en") || d.getAttribute("lang") === "en"; } catch (e) { return false; }
  }
  function L(a, e) { return isEN() ? e : a; }

  // Same noise words the store already ignores when it reads a package name.
  var NOISE = /باقة|حزمة|بونص|Bonus|مجان|Prime|WOW|ELITE|Pass|Weekly|Monthly|عرض|وفّر|الأكثر طلباً|أفضل قيمة|عضوي|أسبوع|شهر|Pack|Bundle|\d|[,،+%]|-|—|\(|\)|（|）/g;
  function tok(s) { return String(s || "").replace(NOISE, " ").replace(/\s+/g, " ").trim(); }

  var CUR = "", curTab = "cur", built = false, busy = false;

  function grid() { return document.querySelector(".product-package-grid"); }
  function cards() { var g = grid(); return g ? [].slice.call(g.querySelectorAll(".product-package")) : []; }
  function nameOf(c) { var b = c.querySelector("b"); return b ? String(b.textContent || "") : String(c.textContent || "").slice(0, 40); }

  function plan() {
    var cs = cards();
    if (!cs.length) return false;
    var counts = {}, i, t;
    for (i = 0; i < cs.length; i++) { t = tok(nameOf(cs[i])); if (t) counts[t] = (counts[t] || 0) + 1; }
    var best = "", bn = 0;
    for (var k in counts) { if (counts[k] > bn) { best = k; bn = counts[k]; } }
    if (!best || bn < 2) return false;
    var other = 0;
    for (i = 0; i < cs.length; i++) { t = tok(nameOf(cs[i])); if (t && t !== best) other++; }
    if (other < 2) return false;
    CUR = best;
    return true;
  }

  function paint(bar) {
    bar.querySelectorAll("button").forEach(function (b) {
      var on = b.getAttribute("data-tab") === curTab;
      b.setAttribute("aria-selected", on ? "true" : "false");
      b.style.background = on ? "linear-gradient(#ffd966,#e0a82a)" : "#14110a";
      b.style.color = on ? "#1a1200" : "#f5d27a";
    });
  }

  function apply() {
    if (!CUR) return;
    var cs = cards();
    for (var i = 0; i < cs.length; i++) {
      var t = tok(nameOf(cs[i]));
      var isCur = (t === CUR || !t);
      var show = (curTab === "cur") ? isCur : !isCur;
      var want = show ? "" : "none";
      if (cs[i].style.display !== want) cs[i].style.display = want;
    }
  }

  function makeBar() {
    var g = grid();
    if (!g || !g.parentElement) return null;
    var bar = document.getElementById("s7-tabs");
    if (!bar) {
      bar = document.createElement("div");
      bar.id = "s7-tabs";
      bar.setAttribute("role", "tablist");
      bar.dir = "rtl";
      bar.style.cssText = "display:flex;gap:6px;overflow-x:auto;margin:6px 0 14px;padding:2px";
      var tabs = [[CUR, "cur"], [L("عروض وعناصر", "Offers & items"), "other"]];
      tabs.forEach(function (t) {
        var b = document.createElement("button");
        b.type = "button";
        b.setAttribute("role", "tab");
        b.setAttribute("data-tab", t[1]);
        b.textContent = t[0];
        b.style.cssText = "flex:0 0 auto;padding:8px 11px;border-radius:12px;border:1px solid rgba(255,200,60,.35);background:#14110a;color:#f5d27a;font:700 14px Cairo,sans-serif;cursor:pointer";
        b.addEventListener("click", function () { curTab = t[1]; paint(bar); apply(); });
        bar.appendChild(b);
      });
      g.parentElement.insertBefore(bar, g);
    }
    paint(bar);
    return bar;
  }

  function run() {
    if (busy) return;
    busy = true;
    try {
      if (!plan()) { busy = false; return; }
      if (!makeBar()) { busy = false; return; }
      built = true;
      apply();
    } catch (e) {}
    busy = false;
  }

  var t = null;
  new MutationObserver(function () {
    if (!built) { clearTimeout(t); t = setTimeout(run, 300); return; }
    // the grid re-rendered (new package list, language switch): re-apply the filter
    clearTimeout(t); t = setTimeout(function () { if (!busy) apply(); }, 250);
  }).observe(document.documentElement, { childList: true, subtree: true });

  if (document.readyState !== "loading") run(); else document.addEventListener("DOMContentLoaded", run);
  var n = 0, iv = setInterval(function () { n++; if (!built) run(); if (n > 25) clearInterval(iv); }, 1200);
})();
