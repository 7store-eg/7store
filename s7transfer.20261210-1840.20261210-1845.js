/* 7 Store: wallet transfer.
 * Customer side: send from your wallet to another customer, with the minimum the
 * admin sets in the panel. Admin side: send to anyone with no minimum, and change
 * that minimum. Every rule lives in the database (wallet_transfer), so the form
 * only collects the fields and shows what came back. v2: no client-side minimum. */
(function () {
  "use strict";
  var U = "https://sqwwcgvtpbmhsksyrtol.supabase.co",
      K = "sb_publishable_zg1pd7on5tF3nU_rcrrZLA_uqDp_1oZ",
      B = "/7store/";
  if (window.__s7tr) return;
  window.__s7tr = 1;

  function isEN() { try { var d = document.documentElement; return d.classList.contains("sv-en") || d.getAttribute("lang") === "en"; } catch (e) { return false; } }
  function T(a, e) { return isEN() ? e : a; }
  function token() {
    try {
      var r = JSON.parse(localStorage.getItem("sb-sqwwcgvtpbmhsksyrtol-auth-token") || "null");
      return (r && (r.access_token || (r.currentSession && r.currentSession.access_token))) || "";
    } catch (e) { return ""; }
  }
  function api(fn, body) {
    var t = token();
    return fetch(U + "/rest/v1/rpc/" + fn, {
      method: "POST",
      headers: { apikey: K, Authorization: "Bearer " + (t || K), "Content-Type": "application/json" },
      body: JSON.stringify(body || {})
    }).then(function (r) { return r.json().then(function (j) { return { ok: r.ok, body: j }; }); });
  }
  function money(v) { try { return Number(v).toLocaleString("en-US", { maximumFractionDigits: 2 }); } catch (e) { return String(v); } }
  function el(tag, css, text) { var n = document.createElement(tag); if (css) n.style.cssText = css; if (text != null) n.textContent = text; return n; }
  function card() {
    return el("div", "margin:16px 0;padding:16px;border:1px solid #6b5a22;border-radius:16px;background:linear-gradient(150deg,#1b1a14,#111216);color:#f4efe4;font-family:Cairo,system-ui,sans-serif;direction:rtl;text-align:right");
  }
  function field(label, attrs) {
    var w = el("label", "display:block;margin:10px 0 0;font-size:13px;color:#d8cdb4");
    w.textContent = label;
    var i = el("input", "display:block;width:100%;margin-top:6px;padding:12px;border-radius:12px;border:1px solid #4d4127;background:#0d0f13;color:#fff;font:600 15px Cairo,sans-serif");
    Object.keys(attrs || {}).forEach(function (k) { i.setAttribute(k, attrs[k]); });
    w.appendChild(i);
    return { wrap: w, input: i };
  }
  function msg(host) {
    var m = el("p", "margin:10px 0 0;font-size:13px;line-height:1.8;display:none");
    host.appendChild(m);
    return function (text, good) {
      m.textContent = text;
      m.style.display = text ? "block" : "none";
      m.style.color = good ? "#8ff0ad" : "#ff9b9b";
    };
  }
  function btn(label, primary) {
    return el("button",
      "margin-top:14px;width:100%;padding:13px;border-radius:13px;border:1px solid " + (primary ? "#ffdf8f" : "#6b5a22") +
      ";background:" + (primary ? "linear-gradient(180deg,#f7c75a,#c98a14)" : "#1b1a14") +
      ";color:" + (primary ? "#111" : "#f5d27a") + ";font:800 15px Cairo,sans-serif;cursor:pointer", label);
  }

  function customerCard(minAmount) {
    var c = card();
    c.appendChild(el("b", "font-size:17px;color:#ffd34a", T("تحويل رصيد لعميل تاني", "Send balance to another customer")));
    c.appendChild(el("p", "margin:6px 0 0;font-size:13px;color:#bfae86;line-height:1.8",
      minAmount > 0
        ? T("اكتب رقم الموبايل أو إيميل الحساب اللي هتحوّل له. أقل مبلغ " + money(minAmount) + " ج.م.",
            "Enter the phone or email of the account you are sending to. Minimum " + money(minAmount) + " EGP.")
        : T("اكتب رقم الموبايل أو إيميل الحساب اللي هتحوّل له. من غير حد أدنى لحسابك.",
            "Enter the phone or email of the account you are sending to. No minimum on your account.")));
    var to = field(T("رقم الموبايل أو الإيميل", "Phone or email"));
    var amt = field(T("المبلغ بالجنيه", "Amount in EGP"), { inputmode: "decimal" });
    var note = field(T("ملاحظة (اختياري)", "Note (optional)"), { maxlength: "120" });
    [to, amt, note].forEach(function (f) { c.appendChild(f.wrap); });
    var show = msg(c);
    var who = el("p", "margin:8px 0 0;font-size:13px;color:#8ff0ad;display:none");
    c.appendChild(who);
    var b = btn(T("حوّل المبلغ", "Send"), true);
    c.appendChild(b);

    to.input.addEventListener("blur", function () {
      var q = to.input.value.trim();
      if (q.length < 6) { who.style.display = "none"; return; }
      api("wallet_find_recipient", { p_query: q }).then(function (r) {
        if (r.body && r.body.found) {
          who.textContent = T("المستلم: ", "Recipient: ") + r.body.name;
          who.style.display = "block";
        } else { who.style.display = "none"; }
      }).catch(function () {});
    });

    b.addEventListener("click", function () {
      var a = parseFloat(String(amt.input.value).replace(/[^\d.]/g, ""));
      if (!a || a <= 0) { show(T("اكتب مبلغ صحيح", "Enter a valid amount"), false); return; }
      var name = who.style.display === "block" ? who.textContent.replace(/^[^:]*:\s*/, "") : to.input.value.trim();
      if (!confirm(T("تحويل " + money(a) + " ج.م إلى " + name + "؟", "Send " + money(a) + " EGP to " + name + "?"))) return;
      b.disabled = true;
      api("wallet_transfer", { p_to: to.input.value.trim(), p_amount: a, p_note: note.input.value.trim() || null })
        .then(function (r) {
          b.disabled = false;
          if (!r.ok || !r.body || r.body.ok === false) {
            show((r.body && (r.body.message || r.body.error)) || T("التحويل مرفوض", "Transfer refused"), false);
            return;
          }
          show(T("تم التحويل. رصيدك الحالي " + money(r.body.balance_after) + " ج.م",
                 "Sent. Your balance is now " + money(r.body.balance_after) + " EGP"), true);
          amt.input.value = ""; note.input.value = "";
          setTimeout(function () { location.reload(); }, 1600);
        })
        .catch(function () { b.disabled = false; show(T("حصلت مشكلة، جرّب تاني", "Something went wrong, try again"), false); });
    });
    return c;
  }

  function adminBox(minAmount) {
    var wrap = el("div", "");

    var c = card();
    c.appendChild(el("b", "font-size:17px;color:#ffd34a", "تحويل من المحفظة"));
    c.appendChild(el("p", "margin:6px 0 0;font-size:13px;color:#bfae86;line-height:1.8",
      "من غير حد أدنى. التحويل بيتسجل في سجل الإدارة باسمك."));
    var to = field("رقم العميل أو إيمه", {});
    var amt = field("المبلغ بالجنيه", { inputmode: "decimal" });
    var note = field("السبب / ملاحظة", { maxlength: "120" });
    [to, amt, note].forEach(function (f) { c.appendChild(f.wrap); });
    var show = msg(c);
    var b = btn("حوّل", true);
    c.appendChild(b);
    b.addEventListener("click", function () {
      var a = parseFloat(String(amt.input.value).replace(/[^\d.]/g, ""));
      if (!a || a <= 0) { show("اكتب مبلغ صحيح", false); return; }
      if (!confirm("تحويل " + money(a) + " ج.م إلى " + to.input.value.trim() + "؟")) return;
      b.disabled = true;
      api("wallet_transfer", { p_to: to.input.value.trim(), p_amount: a, p_note: note.input.value.trim() || null })
        .then(function (r) {
          b.disabled = false;
          if (!r.ok || !r.body || r.body.ok === false) {
            show((r.body && (r.body.message || r.body.error)) || "مرفوض", false);
            return;
          }
          show("تم التحويل إلى " + (r.body.to_name || "") + " — رصيده بقى " + money(r.body.balance_after) + " ج.م", true);
          amt.input.value = "";
        })
        .catch(function () { b.disabled = false; show("حصلت مشكلة، جرّب تاني", false); });
    });
    wrap.appendChild(c);

    var s = card();
    s.appendChild(el("b", "font-size:17px;color:#ffd34a", "الحد الأدنى لتحويل العملاء"));
    s.appendChild(el("p", "margin:6px 0 0;font-size:13px;color:#bfae86;line-height:1.8",
      "ده الرقم اللي بيحكم على تحويل العملاء لبعض. تحويلاتك انت ملهاش حد أدنى."));
    var f = field("الحد الأدنى بالجنيه", { inputmode: "decimal" });
    f.input.value = String(minAmount);
    s.appendChild(f.wrap);
    var sm = msg(s);
    var sb = btn("احفظ", false);
    s.appendChild(sb);
    sb.addEventListener("click", function () {
      var v = parseFloat(String(f.input.value).replace(/[^\d.]/g, ""));
      if (!(v >= 0)) { sm("اكتب رقم صحيح", false); return; }
      sb.disabled = true;
      api("admin_wallet_min_transfer", { p_amount: v }).then(function (r) {
        sb.disabled = false;
        if (!r.ok || !r.body || r.body.ok === false) { sm((r.body && r.body.message) || "مرفوض", false); return; }
        sm("تم الحفظ: " + money(r.body.min_transfer) + " ج.م", true);
      }).catch(function () { sb.disabled = false; sm("حصلت مشكلة، جرّب تاني", false); });
    });
    wrap.appendChild(s);
    return wrap;
  }

  function mount() {
    if (window.__s7trMounted) return;
    if (!token()) return;
    var isAdminPage = location.pathname.indexOf(B + "admin/wallets") === 0;
    var host = null;
    if (isAdminPage) {
      var main = document.querySelector("main") || document.body;
      host = el("div", "padding:0 16px 24px;max-width:900px;margin:0 auto");
      if (main.firstChild && main.firstChild.nextSibling) main.insertBefore(host, main.firstChild.nextSibling);
      else main.insertBefore(host, main.firstChild);
    } else {
      var nodes = [].slice.call(document.querySelectorAll("*")).filter(function (n) {
        return n.children.length <= 3 && /رصيد المحفظة|Wallet balance/i.test(n.textContent || "") && (n.textContent || "").length < 120;
      });
      var anchor = nodes.length ? nodes[nodes.length - 1] : null;
      if (!anchor) return;
      var block = anchor;
      while (block && block !== document.body && !/(card|wallet|panel|box)/i.test(block.className || "")) block = block.parentElement;
      if (!block || block === document.body) block = anchor;
      host = el("div", "flex:1 1 100%;width:100%;grid-column:1/-1;min-width:0");
      var row = block.parentElement;
      var cs = row && getComputedStyle(row);
      if (cs && cs.display.indexOf("flex") === 0) {
        /* the balance sits in a flex row: put the transfer card under the whole row */
        row.parentElement.insertBefore(host, row.nextSibling);
      } else {
        row.insertBefore(host, block.nextSibling);
      }
    }
    window.__s7trMounted = 1;
    Promise.all([api("wallet_min_transfer", {}), api("is_admin_identity", {})]).then(function (rr) {
      var r = rr[0], who = rr[1];
      var min = (r.body && typeof r.body === "number") ? r.body : (r.body && r.body.wallet_min_transfer) || 200;
      /* the minimum is a customer rule: an admin identity never sees it */
      if (who.ok && who.body === true) min = 0;
      host.appendChild(isAdminPage ? adminBox(Number(min) || 200) : customerCard(Number(min)));
    }).catch(function () {
      host.appendChild(isAdminPage ? adminBox(200) : customerCard(200));
    });
  }

  function start() { setTimeout(mount, 900); setTimeout(mount, 2600); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
