/* 7 Store - sign up with a phone number and a password only.
   Adds a panel above the signup form on /login. No email, no code, no waiting. */
(function () {
  "use strict";
  var SB = "https://sqwwcgvtpbmhsksyrtol.supabase.co";
  var KEY = "sb_publishable_zg1pd7on5tF3nU_rcrrZLA_uqDp_1oZ";
  var STORE = "sb-sqwwcgvtpbmhsksyrtol-auth-token";
  var SEG = "7sto" + "re";
  var BASE = (location.pathname.split("/")[1] || "") === SEG ? "/" + SEG : "";
  var done = false;
  var mode = "email";
  try { var m0 = sessionStorage.getItem("s7su_mode"); if (m0 === "phone" || m0 === "email") mode = m0; } catch (e) {}

  function norm(p) {
    var d = String(p || "").replace(/[^0-9]/g, "");
    if (d.length === 12 && d.slice(0, 2) === "20") d = "0" + d.slice(2);
    if (d.length === 10 && d.charAt(0) === "1") d = "0" + d;
    return d;
  }

  function msg(el, text, ok) {
    el.textContent = text;
    el.style.color = ok ? "var(--green, #16a34a)" : "var(--red, #dc2626)";
  }

  function el(tag, css, text) {
    var n = document.createElement(tag);
    if (css) n.setAttribute("style", css);
    if (text) n.textContent = text;
    return n;
  }

  function lang() {
    var v = "";
    try { v = String(localStorage.getItem("sv_lang") || ""); } catch (e) {}
    if (!v) v = String(document.documentElement.lang || "");
    v = v.toLowerCase();
    return v.indexOf("en") === 0 ? "en" : "ar";
  }

  function L(ar, en) { return lang() === "en" ? en : ar; }

  function visible(e) { return !!(e && e.offsetParent !== null); }

  function googleUrl() {
    var redirect = location.origin + BASE + "/account";
    return SB + "/auth/v1/authorize?provider=google&redirect_to=" + encodeURIComponent(redirect) + "&apikey=" + KEY;
  }

  function buildGoogle() {
    var a = el("a", "display:block;text-align:center;padding:11px 12px;border:1px solid var(--line,#d1d5db);border-radius:10px;color:var(--txt,#111);text-decoration:none;font-weight:600;margin-top:10px;");
    a.id = "s7google-btn";
    a.href = googleUrl();
    a.textContent = L("الدخول بحساب Google", "Continue with Google");
    return a;
  }

  function injectGoogle() {
    var btn = document.getElementById("s7google-btn");
    if (btn) {
      var want = L("الدخول بحساب Google", "Continue with Google");
      if (btn.textContent !== want) btn.textContent = want;
      btn.href = googleUrl();
      return;
    }
    var pws = [].slice.call(document.querySelectorAll("input[type=password]")).filter(visible);
    if (!pws.length) return;
    var box = pws[0].parentElement;
    var go = null;
    for (var i = 0; i < 6 && box; i++) {
      go = [].slice.call(box.querySelectorAll("button")).filter(function (b) {
        return /^(دخول|log ?in)$/i.test(b.textContent.trim()) && visible(b);
      })[0];
      if (go) break;
      box = box.parentElement;
    }
    if (!go) return;
    (go.parentElement || box).appendChild(buildGoogle());
  }

  function build() {
    var wrap = el("div", "background:var(--card,#fff);border:1px solid var(--line,#e5e7eb);border-radius:var(--r-sm,12px);padding:14px 14px 12px;margin:0 0 14px;display:flex;flex-direction:column;gap:10px;");
    wrap.id = "s7signup-card";
    var head = el("div", "font-weight:700;color:var(--txt,#111);font-size:15px;", L("حساب برقم الموبايل وكلمة سر", "Account with a phone number and a password"));
    head.id = "s7su-head";
    var sub = el("div", "color:var(--muted,#6b7280);font-size:12.5px;line-height:1.5;", L("من غير إيميل ومن غير كود. رقمك وكلمة سر، وتدخل على طول.", "No email and no code. Your number and a password, and you are in."));
    sub.id = "s7su-sub";
    wrap.appendChild(head);
    wrap.appendChild(sub);

    var phone = el("input", "width:100%;padding:11px 12px;border:1px solid var(--line,#d1d5db);border-radius:10px;background:var(--bg,#fff);color:var(--txt,#111);font:inherit;");
    phone.type = "tel";
    phone.inputMode = "numeric";
    phone.placeholder = "01xxxxxxxxx";
    phone.autocomplete = "tel";
    phone.setAttribute("aria-label", "رقم الموبايل");

    var pw = el("input", "width:100%;padding:11px 12px;border:1px solid var(--line,#d1d5db);border-radius:10px;background:var(--bg,#fff);color:var(--txt,#111);font:inherit;");
    pw.type = "password";
    pw.placeholder = L("كلمة السر (8 حروف على الأقل)", "Password (8 characters or more)");
    pw.autocomplete = "new-password";
    pw.setAttribute("aria-label", "كلمة السر");

    var pw2 = el("input", "width:100%;padding:11px 12px;border:1px solid var(--line,#d1d5db);border-radius:10px;background:var(--bg,#fff);color:var(--txt,#111);font:inherit;");
    pw2.type = "password";
    pw2.placeholder = L("تأكيد كلمة السر", "Confirm password");
    pw2.autocomplete = "new-password";
    pw2.setAttribute("aria-label", "تأكيد كلمة السر");

    var btn = el("button", "width:100%;padding:12px;border:0;border-radius:10px;background:var(--brand,#2563eb);color:#fff;font:inherit;font-weight:700;cursor:pointer;", L("إنشاء الحساب", "Create account"));
    btn.type = "button";

    var note = el("div", "font-size:12.5px;min-height:16px;line-height:1.5;");

    wrap.appendChild(phone);
    wrap.appendChild(pw);
    wrap.appendChild(pw2);
    wrap.appendChild(btn);
    wrap.appendChild(note);

    btn.addEventListener("click", function () {
      var p = norm(phone.value);
      var a = pw.value;
      var b = pw2.value;
      if (!/^01[0-9]{9}$/.test(p)) return msg(note, "اكتب رقم مصري صحيح: 01 ومعه 9 أرقام");
      if (String(a).length < 8) return msg(note, "كلمة السر 8 حروف على الأقل");
      if (a !== b) return msg(note, "كلمة السر مش زي تأكيدها");
      btn.disabled = true;
      msg(note, "بنجهز الحساب…", true);
      fetch(SB + "/rest/v1/rpc/signup_phone_password", {
        method: "POST",
        headers: { apikey: KEY, "Content-Type": "application/json" },
        body: JSON.stringify({ p_phone: p, p_password: a })
      }).then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); }).then(function (res) {
        var j = res.j || {};
        if (!j.ok) {
          var e = j.error || (j.message || "");
          if (e === "exists") { msg(note, "الرقم ده عليه حساب قبل كده — سجل دخولك من فوق"); }
          else if (e === "has_history") { msg(note, "الرقم ده عليه طلبات قبل كده. سجل دخولك، أو كلم الدعم على واتساب."); }
          else if (e === "weak_password") { msg(note, "كلمة السر 8 حروف على الأقل"); }
          else if (e === "bad_phone") { msg(note, "اكتب رقم مصري صحيح: 01 ومعه 9 أرقام"); }
          else { msg(note, "مش قادرين نعمل الحساب دلوقتي. جرب تاني بعد شوية."); }
          btn.disabled = false;
          return;
        }
        return fetch(SB + "/auth/v1/token?grant_type=password", {
          method: "POST",
          headers: { apikey: KEY, "Content-Type": "application/json" },
          body: JSON.stringify({ email: j.email, password: a })
        }).then(function (r) { return r.json(); }).then(function (s) {
          if (!s || !s.access_token) {
            msg(note, "تم إنشاء الحساب. سجل دخولك من فوق بنفس الرقم وكلمة السر.", true);
            btn.disabled = false;
            return;
          }
          s.expires_at = Math.floor(Date.now() / 1000) + Number(s.expires_in || 3600);
          try { localStorage.setItem(STORE, JSON.stringify(s)); } catch (err) {}
          msg(note, "تمام، الحساب اتعمل. بنفتح صفحتك…", true);
          setTimeout(function () { location.href = BASE + "/account"; }, 500);
        });
      }).catch(function () {
        msg(note, "مشكلة في الاتصال. جرب تاني.");
        btn.disabled = false;
      });
    });

    return wrap;
  }

  function tabsBar() {
    var bar = el("div", "display:flex;gap:8px;margin:0 0 12px;");
    bar.id = "s7su-tabs";
    ["phone", "email"].forEach(function (k) {
      var b = el("button", "flex:1;padding:10px 12px;border-radius:10px;border:1px solid var(--line,#d1d5db);background:var(--bg,#fff);color:var(--txt,#111);font:inherit;font-weight:700;cursor:pointer;");
      b.type = "button";
      b.setAttribute("data-s7su-tab", k);
      b.textContent = k === "phone" ? L("موبايل", "Phone") : L("إيميل", "Email");
      b.addEventListener("click", function () { setMode(k); });
      bar.appendChild(b);
    });
    return bar;
  }

  function paintTabs() {
    var bar = document.getElementById("s7su-tabs");
    if (!bar) return;
    [].slice.call(bar.querySelectorAll("button")).forEach(function (b) {
      var on = b.getAttribute("data-s7su-tab") === mode;
      b.textContent = b.getAttribute("data-s7su-tab") === "phone" ? L("موبايل", "Phone") : L("إيميل", "Email");
      b.style.background = on ? "var(--brand,#2563eb)" : "var(--bg,#fff)";
      b.style.color = on ? "#fff" : "var(--txt,#111)";
    });
  }

  function applyMode() {
    var card = document.getElementById("s7signup-card");
    var bar = document.getElementById("s7su-tabs");
    if (!card || !bar) return;
    var box = bar.parentElement;
    if (!box) return;
    var g = document.getElementById("s7google-btn");
    if (g && g.parentElement !== box) box.appendChild(g);
    card.style.display = mode === "phone" ? "" : "none";
    [].slice.call(box.children).forEach(function (n) {
      if (n === bar || n === card) return;
      if (n === g) return;
      n.style.display = mode === "phone" ? "none" : "";
    });
    paintTabs();
  }

  function setMode(k) {
    mode = k;
    try { sessionStorage.setItem("s7su_mode", k); } catch (e) {}
    applyMode();
  }

  function tryInject() {
    if (document.getElementById("s7signup-card")) return;
    var cands = [].slice.call(document.querySelectorAll("button")).filter(function (b) {
      return /إنشاء الحساب|create an account/i.test(b.textContent.trim());
    });
    var submit = null;
    for (var i = 0; i < cands.length && !submit; i++) {
      var up = cands[i].parentElement;
      for (var k = 0; k < 5 && up; k++) {
        if (up.querySelectorAll("input[type=password]").length >= 2) { submit = cands[i]; break; }
        up = up.parentElement;
      }
    }
    if (!submit) return;
    var box = submit.parentElement;
    while (box && box !== document.body && box.querySelectorAll("input").length < 2) box = box.parentElement;
    if (!box || box === document.body) return;
    if (box.querySelector("#s7signup-card")) return;
    var card = build();
    var first = box.querySelector("input");
    var anchor = first;
    while (anchor && anchor.parentElement !== box) anchor = anchor.parentElement;
    var bar = tabsBar();
    if (anchor) { box.insertBefore(bar, anchor); box.insertBefore(card, anchor); }
    else { box.appendChild(bar); box.appendChild(card); }
    applyMode();
    done = true;
  }

  function applyCardLang() {
    var head = document.getElementById("s7su-head");
    var sub = document.getElementById("s7su-sub");
    var card = document.getElementById("s7signup-card");
    if (!card) return;
    if (head) head.textContent = L("حساب برقم الموبايل وكلمة سر", "Account with a phone number and a password");
    if (sub) sub.textContent = L("من غير إيميل ومن غير كود. رقمك وكلمة سر، وتدخل على طول.", "No email and no code. Your number and a password, and you are in.");
    var ins = card.querySelectorAll("input");
    if (ins[1]) ins[1].placeholder = L("كلمة السر (8 حروف على الأقل)", "Password (8 characters or more)");
    if (ins[2]) ins[2].placeholder = L("تأكيد كلمة السر", "Confirm password");
    var b = card.querySelector("button");
    if (b) b.textContent = L("إنشاء الحساب", "Create account");
  }

  function tick() { tryInject(); injectGoogle(); applyCardLang(); applyMode(); }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", function () { setInterval(tick, 700); });
  } else {
    setInterval(tick, 700);
  }
})();
