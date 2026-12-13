/* 7 Store: show the player's in-game name under the ID field before payment. v2
 *
 * Loaded on game pages only (g/<slug>/). PUBG keeps its own flow in pubg-tabs.js,
 * so this script never runs on the PUBG page, and on other game pages it hides the
 * PUBG flow's leftover inline box (#s7-idc-inline / #s7-idcheck) so a customer never
 * sees two messages that disagree.
 *
 * Order of resolution:
 *   1. the store's own table (rpc player_name_lookup) - instant for an ID he has
 *      topped up before;
 *   2. /api/player-name (Cloudflare Pages Function) for the games RechargeGames covers;
 *   3. otherwise the honest "we will check the ID before topping up" line.
 *
 * Nothing here blocks an order: no preventDefault, no disabled buttons, and every
 * failure path ends in a neutral message.
 */
(function () {
  "use strict";

  var U = "https://sqwwcgvtpbmhsksyrtol.supabase.co";
  var K = "sb_publishable_zg1pd7on5tF3nU_rcrrZLA_uqDp_1oZ";
  var SLUG = (location.pathname.match(/\/g\/([a-z0-9-]+)/) || [])[1] || "";
  if (!SLUG) return;
  if (SLUG === "pubg-mobile") return;

  // Keep in sync with SUPPORTED in functions/api/player-name.js
  var LIVE_GAMES = { "free-fire": 1 };

  var DEBOUNCE_MS = 700;
  var REQUEST_MS = 6000;
  var COOLDOWN_MS = 60000;
  var OLD_BOXES = ["s7-idc-inline", "s7-idcheck"];

  var cache = {};        // pid -> {s: state, n: name}
  var lastPid = "";
  var timer = null;
  var cooling = 0;
  var box = null;

  function digits(s) { return String(s || "").replace(/\D/g, ""); }

  // Invisible characters game names like to carry: Hangul fillers, zero-width
  // joiners, soft hyphen, BOM. They render as odd gaps, so they are dropped for display.
  function clean(s) {
    return String(s || "")
      .replace(/[\u3164\u115F\u1160\uFFA0\u200B-\u200D\uFEFF\u00AD]/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 40);
  }

  function lang() {
    var l = (document.documentElement.getAttribute("lang") || "ar").toLowerCase();
    return l.indexOf("en") === 0 ? "en" : "ar";
  }

  function T(ar, en) { return lang() === "en" ? en : ar; }

  // The PUBG flow builds its own box on every game page; on a non-PUBG page it
  // contradicts the real answer, so keep it hidden.
  function hideOldBoxes() {
    for (var i = 0; i < OLD_BOXES.length; i++) {
      var e = document.getElementById(OLD_BOXES[i]);
      if (e && e.style.display !== "none") e.style.display = "none";
    }
  }

  function field() {
    var el = document.getElementById("pubg-player");
    if (el) return el;
    var ins = document.querySelectorAll("input"), i, x, lab;
    for (i = 0; i < ins.length; i++) {
      x = ins[i];
      if (x.type !== "text" && x.type !== "tel" && x.type !== "number") continue;
      if (!(x.offsetWidth || x.offsetHeight)) continue;
      lab = "";
      try { lab = x.labels && x.labels[0] ? x.labels[0].textContent : ""; } catch (e) {}
      if (/آي دي|Player ID|معرف/i.test((x.placeholder || "") + " " + (x.getAttribute("aria-label") || "") + " " + lab)) return x;
    }
    return null;
  }

  function anchor() {
    var i = field();
    if (!i) return null;
    var l = null;
    try { l = i.closest("label"); } catch (e) {}
    return l || i.parentElement;
  }

  function mount() {
    if (box && document.body.contains(box)) return box;
    var a = anchor();
    if (!a) return null;
    box = document.createElement("div");
    box.id = "s7-lname";
    box.setAttribute("dir", "rtl");
    box.setAttribute("role", "status");
    box.style.cssText =
      "margin:10px 0 0;padding:11px 13px;border-radius:12px;font:700 13px/1.6 Cairo,sans-serif;" +
      "direction:rtl;text-align:right;display:none";
    a.insertAdjacentElement("afterend", box);
    return box;
  }

  function show(text, tone, withClear) {
    hideOldBoxes();
    var b = mount();
    if (!b) return;
    var colors = {
      wait: { border: "rgba(159,176,204,.35)", bg: "#0d1424", fg: "#9fb0cc" },
      good: { border: "rgba(134,239,172,.45)", bg: "#0c1a12", fg: "#86efac" },
      bad: { border: "rgba(245,178,80,.45)", bg: "#1a130a", fg: "#f5d27a" },
      warn: { border: "rgba(250,204,21,.55)", bg: "#1c1607", fg: "#fbbf24" }
    };
    var c = colors[tone] || colors.wait;
    b.style.border = "1px solid " + c.border;
    b.style.background = c.bg;
    b.style.color = c.fg;
    b.textContent = text;
    if (withClear) {
      b.appendChild(document.createTextNode(" "));
      var btn = document.createElement("button");
      btn.type = "button";
      btn.textContent = T("مش حسابي", "Not my account");
      btn.style.cssText =
        "margin:0 6px;padding:4px 10px;border-radius:9px;border:1px solid #7d2f2f;" +
        "background:#1a0f0f;color:#ff9b9b;font:800 12px Cairo,sans-serif;cursor:pointer;vertical-align:middle";
      btn.addEventListener("click", function () {
        var i = field();
        if (i) {
          i.value = "";
          try { i.dispatchEvent(new Event("input", { bubbles: true })); } catch (e) {}
          i.focus();
        }
        lastPid = "";
        hide();
      });
      b.appendChild(btn);
    }
    b.style.display = "block";
  }

  function hide() {
    if (box) box.style.display = "none";
  }

  function render(state, name, region) {
    if (state === "checking") return show(T("بنتأكد من اسم الحساب…", "Checking the account name…"), "wait");
    if (state === "found") {
      var n = clean(name);
      if (!n) return show(T("مش قادرين نتأكد من الاسم دلوقتي. هنراجع الـ ID قبل الشحن.",
                            "We cannot confirm the name right now. We will check the ID before topping up."), "wait");
      // The game told us which country the account belongs to. Outside Egypt the
      // top-up can fail, so say it plainly and still let the order go through.
      var rg = String(region || "").trim();
      var out = rg && rg.toUpperCase() !== "EG";
      var line = T("✓ اسم الحساب في اللعبة: " + n, "✓ In-game account name: " + n);
      if (out) {
        var where = rg.slice(0, 24);
        line += " — " + T("الحساب ده مسجل في " + where + " مش مصر، فالشحن ممكن يتأخر أو ميوصلش.",
                          "This account is registered in " + where + ", not Egypt, so the top-up may be delayed or may not land.");
      }
      return show(line, out ? "warn" : "good", true);
    }
    if (state === "not_found")
      return show(T("الـ ID ده مش موجود في اللعبة. راجعه من صفحة حسابك قبل الدفع.",
                    "That ID was not found in the game. Check it on your profile before paying."), "bad");
    return show(T("مش قادرين نتأكد من الاسم دلوقتي. هنراجع الـ ID قبل الشحن.",
                  "We cannot confirm the name right now. We will check the ID before topping up."), "wait");
  }

  function localName(pid) {
    return fetch(U + "/rest/v1/rpc/player_name_lookup", {
      method: "POST",
      headers: { apikey: K, Authorization: "Bearer " + K, "Content-Type": "application/json" },
      body: JSON.stringify({ p_player_id: pid })
    })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (v) { return typeof v === "string" && v.trim() ? v.trim().slice(0, 60) : ""; })
      .catch(function () { return ""; });
  }

  function liveName(pid) {
    var ctrl = null, to = null;
    try { ctrl = new AbortController(); } catch (e) {}
    if (ctrl) to = setTimeout(function () { try { ctrl.abort(); } catch (e) {} }, REQUEST_MS);
    return fetch("/api/player-name?game=" + encodeURIComponent(SLUG) + "&uid=" + pid + "&region=EG", {
      signal: ctrl ? ctrl.signal : undefined,
      headers: { accept: "application/json" }
    })
      .then(function (r) {
        if (r.status === 429) return { ok: false, reason: "busy" };
        if (!r.ok) return { ok: false, reason: "http" };
        return r.json();
      })
      .catch(function () { return { ok: false, reason: "net" }; })
      .then(function (j) { if (to) clearTimeout(to); return j || { ok: false, reason: "empty" }; });
  }

  function settle(pid, state, name, region) {
    cache[pid] = { s: state, n: name || "", r: region || "" };
    if (pid === lastPid) render(state, name || "", region || "");
  }

  function run() {
    var i = field();
    if (!i) return;
    var pid = digits(i.value);
    if (pid.length < 5) { lastPid = ""; hide(); return; }
    if (pid.length > 15) return;
    if (pid === lastPid) return;
    lastPid = pid;

    var c = cache[pid];
    if (c) { render(c.s, c.n, c.r); return; }

    render("checking");

    localName(pid).then(function (nm) {
      if (pid !== lastPid) return;
      if (nm) return settle(pid, "found", nm);
      if (!LIVE_GAMES[SLUG]) return settle(pid, "unknown", "");
      if (Date.now() < cooling) return settle(pid, "unknown", "");
      liveName(pid).then(function (res) {
        if (res && res.ok && res.status === "found" && res.name) return settle(pid, "found", res.name, res.region);
        if (res && res.ok && res.status === "not_found") return settle(pid, "not_found", "");
        if (res && res.reason === "busy") cooling = Date.now() + COOLDOWN_MS;
        settle(pid, "unknown", "");
      });
    });
  }

  function onInput() {
    if (timer) clearTimeout(timer);
    timer = setTimeout(run, DEBOUNCE_MS);
  }

  function boot() {
    document.addEventListener("input", function (e) {
      var t = e.target;
      if (!t || !t.tagName || t.tagName !== "INPUT") return;
      var i = field();
      if (!i || t !== i) return;
      onInput();
    }, true);

    try {
      new MutationObserver(hideOldBoxes).observe(document.documentElement, { childList: true, subtree: true });
    } catch (e) {}
    hideOldBoxes();

    // the ID field is rendered by the app, so wait for it
    var tries = 0;
    var wait = setInterval(function () {
      tries++;
      hideOldBoxes();
      if (field()) { clearInterval(wait); run(); }
      else if (tries > 40) clearInterval(wait);
    }, 250);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
