/* 7 Store - "enter the code" step for phone verification. NOT LOADED by any page yet.
   Wire-up (on go): load this file on /login and /account, and after a signup or sign-in call
   window.s7Verify.mount(containerElement, { onDone: function (res) {} }).
   It does nothing unless verification_status().enabled is true. Channels offered come from the database. */
(function () {
  "use strict";
  var SB = "https://sqwwcgvtpbmhsksyrtol.supabase.co";
  var KEY = "sb_publishable_zg1pd7on5tF3nU_rcrrZLA_uqDp_1oZ";
  var STORE = "sb-sqwwcgvtpbmhsksyrtol-auth-token";

  function lang() {
    var v = "";
    try { v = String(localStorage.getItem("sv_lang") || ""); } catch (e) {}
    if (!v) v = String(document.documentElement.lang || "");
    return v.toLowerCase().indexOf("en") === 0 ? "en" : "ar";
  }
  function L(ar, en) { return lang() === "en" ? en : ar; }
  function token() {
    try { var s = JSON.parse(localStorage.getItem(STORE) || "null"); return s && s.access_token; } catch (e) { return null; }
  }
  function rpc(name, body, auth) {
    var h = { apikey: KEY, "Content-Type": "application/json" };
    if (auth) h.Authorization = "Bearer " + auth;
    return fetch(SB + "/rest/v1/rpc/" + name, { method: "POST", headers: h, body: JSON.stringify(body || {}) })
      .then(function (r) { return r.json(); });
  }
  function el(tag, css, text) {
    var n = document.createElement(tag);
    if (css) n.setAttribute("style", css);
    if (text) n.textContent = text;
    return n;
  }
  var ERR = {
    disabled: ["التأكيد مش شغال دلوقتي.", "Verification is off right now."],
    wait: ["استنى دقيقة قبل ما تطلب كود تاني.", "Wait a minute before asking for another code."],
    too_many: ["طلبات كتير. جرب بعد ساعة.", "Too many requests. Try again in an hour."],
    bad_email: ["اكتب إيميل صحيح.", "Enter a valid email."],
    telegram_not_linked: ["رقمك مش مربوط بتليجرام. افتح @store7_eg_bot ودوس Start وابعت رقمك، وبعدين جرب تاني.", "Your number is not linked to Telegram. Open @store7_eg_bot, press Start and send your number, then try again."],
    whatsapp_not_configured: ["واتساب مش متاح لسه.", "WhatsApp is not available yet."],
    wrong_code: ["الكود غلط.", "Wrong code."],
    expired: ["الكود انتهى. اطلب كود جديد.", "Code expired. Ask for a new one."],
    too_many_attempts: ["محاولات كتير. اطلب كود جديد.", "Too many attempts. Ask for a new code."],
    no_code: ["اطلب كود الأول.", "Ask for a code first."],
    not_signed_in: ["سجل دخولك الأول.", "Sign in first."]
  };
  function errText(code) { var e = ERR[code]; return e ? L(e[0], e[1]) : L("حصلت مشكلة. جرب تاني.", "Something went wrong. Try again."); }

  function mount(box, opts) {
    opts = opts || {};
    return rpc("verification_status", {}, null).then(function (st) {
      if (!st || !st.enabled) return false;
      var tok = token();
      if (!tok) return false;
      var card = el("div", "border:1px solid var(--line,#d1d5db);border-radius:12px;padding:14px;margin:12px 0;display:grid;gap:10px;");
      card.id = "s7verify-card";
      card.appendChild(el("div", "font-weight:700;", L("أكد رقمك", "Confirm your number")));
      var names = { email: L("إيميل", "Email"), telegram: L("تليجرام", "Telegram"), whatsapp: L("واتساب (كود يوصلك)", "WhatsApp (code sent to you)"), whatsapp_inbound: L("واتساب", "WhatsApp") };
      var sel = el("select", "padding:10px;border:1px solid var(--line,#d1d5db);border-radius:10px;background:var(--bg,#fff);color:var(--txt,#111);font:inherit;");
      (st.channels || []).forEach(function (c) { var o = document.createElement("option"); o.value = c; o.textContent = names[c] || c; sel.appendChild(o); });
      var mail = el("input", "padding:10px;border:1px solid var(--line,#d1d5db);border-radius:10px;background:var(--bg,#fff);color:var(--txt,#111);font:inherit;");
      mail.type = "email"; mail.placeholder = L("الإيميل اللي هيوصله الكود", "Email to receive the code"); mail.autocomplete = "email";
      var send = el("button", "padding:11px;border:0;border-radius:10px;background:var(--brand,#2563eb);color:#fff;font:inherit;font-weight:700;cursor:pointer;", L("ابعت الكود", "Send code"));
      send.type = "button";
      var code = el("input", "padding:10px;border:1px solid var(--line,#d1d5db);border-radius:10px;background:var(--bg,#fff);color:var(--txt,#111);font:inherit;letter-spacing:4px;text-align:center;display:none;");
      code.inputMode = "numeric"; code.maxLength = 6; code.autocomplete = "one-time-code"; code.placeholder = "••••••";
      var ok = el("button", "padding:11px;border:0;border-radius:10px;background:var(--brand,#2563eb);color:#fff;font:inherit;font-weight:700;cursor:pointer;display:none;", L("تأكيد", "Confirm"));
      ok.type = "button";
      var note = el("div", "font-size:12.5px;min-height:16px;line-height:1.5;");
      function say(t, good) { note.textContent = t; note.style.color = good ? "var(--green,#16a34a)" : "var(--red,#dc2626)"; }
      function sync() { mail.style.display = sel.value === "email" ? "" : "none"; send.textContent = sel.value === "whatsapp_inbound" ? L("ابدأ التأكيد", "Start") : L("ابعت الكود", "Send code"); }
      sel.addEventListener("change", sync); sync();
      if ((st.channels || []).length < 2) sel.style.display = "none";
      [sel, mail, send, code, ok, note].forEach(function (n) { card.appendChild(n); });
      var poll = null;
      function startInbound() {
        send.disabled = true;
        rpc("start_whatsapp_proof", {}, token()).then(function (r) {
          send.disabled = false;
          if (!(r && r.ok)) return say(errText(r && (r.error || r.message)));
          if (r.already) { say(L("رقمك متأكد قبل كده.", "Your number is already confirmed."), true); if (opts.onDone) opts.onDone(r); return; }
          var href = "https://wa.me/" + r.wa_number + "?text=" + encodeURIComponent(r.message);
          var a = el("a", "display:block;text-align:center;padding:11px;border-radius:10px;background:#16a34a;color:#fff;font-weight:700;text-decoration:none;", L("افتح واتساب وابعت الرسالة", "Open WhatsApp and send the message"));
          a.href = href; a.target = "_blank"; a.rel = "noopener";
          card.appendChild(a);
          say(L("ابعت الرسالة زي ما هي من نفس الرقم. بنأكد تلقائي.", "Send the message as it is, from this same number. We confirm automatically."), true);
          var until = Date.now() + (r.expires_minutes || 10) * 60000;
          if (poll) clearInterval(poll);
          poll = setInterval(function () {
            rpc("whatsapp_proof_status", {}, token()).then(function (s) {
              if (s && s.status === "verified") { clearInterval(poll); say(L("تم تأكيد رقمك.", "Your number is confirmed."), true); if (opts.onDone) opts.onDone({ ok: true, channel: "whatsapp_inbound", phone_proved: true }); }
              else if ((s && s.status === "expired") || Date.now() > until) { clearInterval(poll); say(errText("expired")); }
            });
          }, 3000);
        }).catch(function () { send.disabled = false; say(errText("")); });
      }
      send.addEventListener("click", function () {
        if (sel.value === "whatsapp_inbound") return startInbound();
        send.disabled = true;
        rpc("request_phone_verification", { p_channel: sel.value, p_email: sel.value === "email" ? mail.value : null }, token()).then(function (r) {
          send.disabled = false;
          if (r && r.ok) { code.style.display = ""; ok.style.display = ""; say(L("بعتنا الكود. صالح ", "Code sent. Valid for ") + (r.expires_minutes || 10) + L(" دقايق.", " minutes."), true); }
          else say(errText(r && (r.error || r.message)));
        }).catch(function () { send.disabled = false; say(errText("")); });
      });
      ok.addEventListener("click", function () {
        ok.disabled = true;
        rpc("check_phone_verification", { p_code: code.value }, token()).then(function (r) {
          ok.disabled = false;
          if (r && r.ok) {
            say(r.phone_proved ? L("تم تأكيد رقمك.", "Your number is confirmed.") : L("تم تأكيد الإيميل.", "Email confirmed."), true);
            if (opts.onDone) opts.onDone(r);
          } else say(errText(r && (r.error || r.message)));
        }).catch(function () { ok.disabled = false; say(errText("")); });
      });
      box.appendChild(card);
      return true;
    });
  }
  window.s7Verify = { mount: mount };
})();
