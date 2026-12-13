/* 7 Store: the other ways to sign in.
   Phone + password and the Telegram code already work inside the app. This adds
   Google and Facebook buttons that use the real Supabase OAuth clients, so the
   account that comes back is a real account with a verified email from the
   provider. It never skips the phone step: a new account lands with
   phone_verified = false, and the wallet and order rules already refuse those
   until the number is confirmed.
*/
(function () {
  var SB = 'https://sqwwcgvtpbmhsksyrtol.supabase.co';
  var KEY = 'sb_publishable_zg1pd7on5tF3nU_rcrrZLA_uqDp_1oZ';

  function go(provider) {
    var back = location.origin + location.pathname;
    location.href = SB + '/auth/v1/authorize?provider=' + provider +
      '&redirect_to=' + encodeURIComponent(back);
  }

  function button(label, colour, provider) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 's7oauth-btn';
    b.style.cssText = 'display:flex;align-items:center;justify-content:center;gap:9px;width:100%;' +
      'margin-top:9px;padding:12px 16px;border-radius:12px;border:1px solid ' + colour + '55;' +
      'background:' + colour + '18;color:#f4ead2;font:inherit;font-weight:800;font-size:14px;cursor:pointer';
    b.innerHTML = '<span style="width:18px;height:18px;display:inline-block;border-radius:4px;background:' +
      colour + '"></span>' + label;
    b.addEventListener('click', function () { go(provider); });
    return b;
  }

  function mount() {
    var card = document.querySelector('.login-card');
    if (!card || card.querySelector('.s7oauth-btn')) return;
    var anchor = card.querySelector('form') || card.lastElementChild;
    if (!anchor) return;
    var box = document.createElement('div');
    box.style.cssText = 'margin-top:14px;padding-top:12px;border-top:1px solid #2c2618';
    var cap = document.createElement('div');
    cap.style.cssText = 'font-size:12px;color:#a79b7e;margin-bottom:2px;text-align:center';
    cap.textContent = 'أو سجّل دخول بحساب تاني';
    box.appendChild(cap);
    box.appendChild(button('الدخول بجوجل', '#ea4335', 'google'));
    box.appendChild(button('الدخول بفيسبوك', '#1877f2', 'facebook'));
    anchor.parentNode.insertBefore(box, anchor.nextSibling);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { setTimeout(mount, 900); }, {once: true});
  } else {
    setTimeout(mount, 900);
  }
  try {
    new MutationObserver(function () { mount(); }).observe(document.documentElement, {childList: true, subtree: true});
  } catch (e) {}
})();
