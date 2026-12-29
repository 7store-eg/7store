/* 7 Store: say something when an auth link comes back broken.
 *
 * Supabase sends the confirmation link to the site with the result in the URL
 * hash. When the link is expired or already used the hash carries error=... and
 * the app used to render a normal page with no explanation, so the customer
 * clicked "resend" again instead of asking for a fresh code. This puts one plain
 * line at the top of whatever page the link landed on, and leaves every other
 * case (a good link, no hash) completely alone. v1
 */
(function () {
  "use strict";
  var h = String(location.hash || "");
  if (!h || h.length < 3) return;
  var err = "", desc = "";
  var m = h.replace(/^#/, "").split("&");
  for (var i = 0; i < m.length; i++) {
    var kv = m[i].split("=");
    var k = decodeURIComponent(kv[0] || ""), v = decodeURIComponent((kv[1] || "").replace(/\+/g, " "));
    if (k === "error") err = v;
    if (k === "error_description") desc = v;
  }
  if (!err && !desc) return;
  function isEN() {
    try { var d = document.documentElement; return d.classList.contains("sv-en") || d.getAttribute("lang") === "en"; } catch (e) { return false; }
  }
  function L(a, e) { return isEN() ? e : a; }
  function paint() {
    if (document.getElementById("s7-autherr")) return;
    var host = document.querySelector("main") || document.body;
    if (!host) return;
    var d = document.createElement("div");
    d.id = "s7-autherr";
    d.dir = "rtl";
    d.style.cssText = "margin:14px auto 0;max-width:520px;padding:13px 15px;border-radius:13px;border:1px solid rgba(255,200,60,.45);background:#14110a;color:#f5d27a;font:700 13px/1.8 Cairo,sans-serif;text-align:right";
    d.textContent = L(
      "اللينك اللي فتحته منتهي أو اتستخدم قبل كده. اكتب إيميلك تاني في صفحة التسجيل واطلب كود جديد — الكود بيوصلك في الرسالة نفسها.",
      "That link has expired or was already used. Enter your email again on the sign-up page and ask for a new code - the code is in the email."
    );
    host.insertBefore(d, host.firstChild);
  }
  if (document.readyState !== "loading") paint(); else document.addEventListener("DOMContentLoaded", paint);
  var n = 0, iv = setInterval(function () { paint(); if (++n > 20 || document.getElementById("s7-autherr")) clearInterval(iv); }, 500);
})();
