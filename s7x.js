(function(){
"use strict";
var U="https://sqwwcgvtpbmhsksyrtol.supabase.co",K="sb_publishable_zg1pd7on5tF3nU_rcrrZLA_uqDp_1oZ",B="/7store/";
function isAdmin(){return location.pathname.indexOf(B+"admin")===0}
var dnt=navigator.doNotTrack==="1"||window.doNotTrack==="1";
function idle(f){(window.requestIdleCallback||function(c){setTimeout(c,300)})(f,{timeout:3000})}
function api(path,opt){opt=opt||{};opt.headers={apikey:K,Authorization:"Bearer "+K,"Content-Type":"application/json"};return fetch(U+path,opt)}
/* ---- visitor id (random, no personal data) ---- */
var vid;try{vid=localStorage.getItem("s7v");if(!vid){vid=(crypto.randomUUID?crypto.randomUUID():String(Math.random()).slice(2)+Date.now()).replace(/-/g,"").slice(0,32);localStorage.setItem("s7v",vid)}}catch(e){vid=String(Math.random()).slice(2)+"00000000"}
/* ---- GA4 (loads only when settings.ga4_id is set) ---- */
var gaId=null,gaReady=false,gaQ=[];
function ga(name,p){if(!gaId)return;if(gaReady&&window.gtag)window.gtag("event",name,p||{});else gaQ.push([name,p])}
function loadGA(id){if(!/^G-[A-Z0-9]{6,12}$/.test(id)||gaId||dnt||isAdmin())return;gaId=id;window.dataLayer=window.dataLayer||[];window.gtag=function(){window.dataLayer.push(arguments)};window.gtag("js",new Date());window.gtag("config",id,{send_page_view:false});var s=document.createElement("script");s.async=true;s.src="https://www.googletagmanager.com/gtag/js?id="+id;document.head.appendChild(s);gaReady=true;gaQ.splice(0).forEach(function(a){window.gtag("event",a[0],a[1]||{})});ga("page_view",{page_path:location.pathname,page_title:document.title})}
/* ---- own counters ---- */
var last="",lastT=0;
function send(type,game){if(dnt||isAdmin())return;var path=location.pathname.replace(B,"/");idle(function(){try{fetch(U+"/rest/v1/rpc/track_event",{method:"POST",keepalive:true,headers:{apikey:K,Authorization:"Bearer "+K,"Content-Type":"application/json"},body:JSON.stringify({p_vid:vid,p_type:type,p_path:path,p_game:game||null})}).catch(function(){})}catch(e){}})}
function gameSlug(){var m=location.pathname.match(/\/g\/([a-z0-9-]+)/);return m?m[1]:null}
function view(){var k=location.pathname,n=Date.now();if(k===last&&n-lastT<1500)return;last=k;lastT=n;send("pageview");ga("page_view",{page_path:k,page_title:document.title});var g=gameSlug();if(g){send("game_view",g);ga("game_view",{game:g})}}
function evt(type,gaName){var g=gameSlug();send(type,g);ga(gaName||type,{game:g||undefined})}
["pushState","replaceState"].forEach(function(f){var o=history[f];history[f]=function(){var r=o.apply(this,arguments);setTimeout(view,50);return r}});
window.addEventListener("popstate",function(){setTimeout(view,50)});
document.addEventListener("click",function(e){var t=e.target;if(!t||!t.closest)return;if(t.closest(".product-package,.gold-package")){evt("package_selected");return}var b=t.closest("button");if(b&&/متابعة الطلب/.test(b.textContent||""))evt("checkout_started","begin_checkout")},true);
var of=window.fetch;
window.fetch=function(){var a=arguments,u=typeof a[0]==="string"?a[0]:(a[0]&&a[0].url)||"",p=of.apply(this,a);if(u.indexOf("/rest/v1/rpc/")>-1){var n=u.split("/rpc/")[1]||"";n=n.split("?")[0];if(n==="wallet_order"||n==="create_proven_order"||n==="attach_payment_proof"){p.then(function(r){if(!r.ok)return;if(n!=="attach_payment_proof")evt("order_placed","purchase");if(n!=="wallet_order")evt("proof_uploaded","payment_proof_uploaded")}).catch(function(){})}}return p};
/* ---- floating WhatsApp + call buttons ---- */
function floatBtns(num){if(isAdmin()||!/^\d{10,15}$/.test(num)||document.getElementById("s7-float"))return;
var st=document.createElement("style");st.textContent="#s7-float{position:fixed;left:14px;bottom:calc(16px + env(safe-area-inset-bottom,0px));z-index:40;display:flex;flex-direction:column;gap:10px}#s7-float a{width:52px;height:52px;border-radius:50%;display:flex;align-items:center;justify-content:center;box-shadow:0 6px 18px rgba(0,0,0,.45);transition:transform .15s}#s7-float a:active{transform:scale(.94)}#s7-float svg{width:28px;height:28px;fill:#fff}";document.head.appendChild(st);
var d=document.createElement("div");d.id="s7-float";
d.innerHTML='<a href="https://wa.me/'+num+'?text='+encodeURIComponent("أهلاً 7 Store، محتاج مساعدة")+'" target="_blank" rel="noopener" aria-label="تواصل معنا على واتساب" title="واتساب" style="background:#25D366"><svg viewBox="0 0 32 32"><path d="M16.04 3C9.4 3 4 8.4 4 15.04c0 2.12.55 4.18 1.6 6L4 28l7.1-1.86a12 12 0 0 0 4.94 1.06C22.68 27.2 28 21.8 28 15.16 28 8.4 22.68 3 16.04 3zm0 21.9a9.9 9.9 0 0 1-5.04-1.38l-.36-.22-4.2 1.1 1.12-4.1-.24-.38a9.9 9.9 0 1 1 8.72 4.98zm5.44-7.4c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.65.07-.3-.15-1.26-.46-2.4-1.48-.89-.79-1.49-1.77-1.66-2.07-.17-.3-.02-.46.13-.6.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.07-.15-.67-1.62-.92-2.22-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.8.37-.27.3-1.04 1.02-1.04 2.48s1.07 2.88 1.22 3.08c.15.2 2.1 3.2 5.08 4.49.71.3 1.26.49 1.7.63.71.23 1.36.2 1.87.12.57-.08 1.76-.72 2-1.41.25-.7.25-1.3.17-1.42-.07-.12-.27-.2-.57-.35z"/></svg></a><a href="tel:+'+num+'" aria-label="اتصل بنا" title="اتصال" style="background:#d4a017"><svg viewBox="0 0 24 24"><path d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25 11.4 11.4 0 0 0 3.6.57 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.6a1 1 0 0 1-.25 1z"/></svg></a>';
document.body.appendChild(d)}
function settings(cb){var c=null;try{c=JSON.parse(localStorage.getItem("s7sup")||"null")}catch(e){}if(c&&c.v){cb(c.v);if(Date.now()-c.t<3600000)return}
api("/rest/v1/settings?key=eq.main&select=value",{method:"GET"}).then(function(r){return r.json()}).then(function(j){var v=j&&j[0]&&j[0].value||{};var o={w:String(v.support_whatsapp||"").replace(/\D/g,""),g:v.ga4_id||""};try{localStorage.setItem("s7sup",JSON.stringify({t:Date.now(),v:o}))}catch(e){}cb(o)}).catch(function(){})}
function init(){view();idle(function(){settings(function(o){var f=document.getElementById("s7-float");if(f)f.remove();if(o.g)loadGA(o.g)})})}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init);else init();
})();

/* ---- order lookup guard: the phone on the order must match (client side) ---- */
(function(){
"use strict";
var PH="s7ph";
function dig(s){return String(s||"").replace(/\D/g,"")}
function saved(){try{return dig(localStorage.getItem(PH)||"")}catch(e){return""}}
function save(v){try{v=dig(v);if(v.length>=4)localStorage.setItem(PH,v)}catch(e){}}
window.s7Phone=function(){
  var el=document.getElementById("public-track-phone");
  if(el){var v=dig(el.value);if(v.length>=4){save(v);return v}}
  return saved();
};
document.addEventListener("input",function(e){
  var t=e.target;if(!t||!(t.tagName==="INPUT"||t.tagName==="TEXTAREA"))return;
  var v=dig(t.value);
  if(/^01[0125][0-9]{8}$/.test(v))save(v);
},true);
function refEl(){return document.getElementById("public-track")}
function addPhoneField(){
  var ref=refEl();if(!ref||document.getElementById("public-track-phone"))return;
  var lab=document.createElement("label");lab.setAttribute("for","public-track-phone");lab.textContent="رقم الموبايل اللي طلبت بيه";
  var inp=document.createElement("input");inp.id="public-track-phone";inp.className="input mono";inp.setAttribute("dir","ltr");inp.setAttribute("inputmode","numeric");inp.setAttribute("autocomplete","tel");inp.setAttribute("placeholder","01012345678 أو آخر 4 أرقام");
  var hint=document.createElement("p");hint.className="small muted";hint.id="public-track-hint";hint.textContent="آخر 4 أرقام من رقمك تكفي.";
  var v=saved();if(v)inp.value=v;
  ref.insertAdjacentElement("afterend",hint);
  ref.insertAdjacentElement("afterend",inp);
  ref.insertAdjacentElement("afterend",lab);
}
document.addEventListener("click",function(e){
  var ref=refEl();if(!ref)return;
  var box=ref.parentNode;if(!box)return;
  var b=e.target&&e.target.closest?e.target.closest("button"):null;
  if(!b||!box.contains(b))return;
  var ph=document.getElementById("public-track-phone");
  if(ph&&dig(ph.value).length<4){
    e.preventDefault();e.stopPropagation();
    var h=document.getElementById("public-track-hint");
    if(h){h.textContent="اكتب رقم الموبايل اللي طلبت بيه الأول (آخر 4 أرقام تكفي).";h.style.color="#f87171"}
  }
},true);
function gate(){
  if(!/^\/7store\/order\//.test(location.pathname))return;
  if(saved()||document.getElementById("s7gate"))return;
  var d=document.createElement("div");d.id="s7gate";
  d.style.cssText="position:fixed;inset:0;background:rgba(6,10,20,.88);z-index:99999;display:grid;place-items:center;padding:20px";
  var box=document.createElement("div");
  box.style.cssText="max-width:420px;width:100%;background:#0f172a;border:1px solid #24304a;border-radius:18px;padding:18px;color:#e8eefc;font-family:inherit";
  var h=document.createElement("h3");h.textContent="تأكيد رقم الموبايل";h.style.cssText="margin:0 0 8px;font-size:18px";
  var p=document.createElement("p");p.textContent="اكتب رقم الموبايل اللي طلبت بيه (أو آخر 4 أرقام) لعرض الطلب.";p.style.cssText="margin:0 0 12px;font-size:13px;color:#9fb0cc";
  var i=document.createElement("input");i.id="s7gate-in";i.setAttribute("dir","ltr");i.setAttribute("inputmode","numeric");i.setAttribute("placeholder","01012345678");i.style.cssText="width:100%;padding:12px;border-radius:12px;border:1px solid #2a3852;background:#0b1220;color:#e8eefc;font-size:16px;margin-bottom:10px;box-sizing:border-box";
  var btn=document.createElement("button");btn.textContent="اعرض الطلب";btn.style.cssText="width:100%;padding:12px;border-radius:12px;border:0;background:#d4af37;color:#111;font-weight:800;font-size:16px";
  btn.onclick=function(){var v=dig(i.value);if(v.length<4){i.style.borderColor="#f87171";return}save(v);d.remove();location.reload()};
  box.appendChild(h);box.appendChild(p);box.appendChild(i);box.appendChild(btn);d.appendChild(box);document.body.appendChild(d);
}
var OF=window.fetch;
if(OF&&!window.__s7fetch){
  window.__s7fetch=1;
  window.fetch=function(u,o){
    try{
      var url=typeof u==="string"?u:(u&&u.url)||"";
      if(url.indexOf("/rest/v1/rpc/get_order")>-1&&o&&typeof o.body==="string"){
        var b=JSON.parse(o.body);
        if(b&&b.p_ref&&!b.p_phone){
          b.p_phone=window.s7Phone();
          var o2={};for(var k in o)o2[k]=o[k];
          o2.body=JSON.stringify(b);o=o2;
        }
      }
    }catch(e){}
    return OF.call(this,u,o);
  };
}
function boot(){addPhoneField();gate()}
if(document.readyState!=="loading")boot();else document.addEventListener("DOMContentLoaded",boot);
document.addEventListener("DOMContentLoaded",function(){
  try{new MutationObserver(function(){addPhoneField()}).observe(document.body,{childList:true,subtree:true})}catch(e){}
});
})();
/* ---- admin second step: emailed one-time code (Supabase Auth OTP) ---- */
(function(){
"use strict";
var U="https://sqwwcgvtpbmhsksyrtol.supabase.co",K="sb_publishable_zg1pd7on5tF3nU_rcrrZLA_uqDp_1oZ",B="/7store/";
if(location.pathname.indexOf(B+"admin")!==0)return;
if(document.getElementById("s7otp"))return;
function tok(){
  try{
    for(var i=0;i<localStorage.length;i++){
      var k=localStorage.key(i);
      if(/^sb-.*-auth-token$/.test(k)){
        var v=JSON.parse(localStorage.getItem(k)||"{}");
        if(v&&v.access_token)return v.access_token;
        if(v&&v.currentSession&&v.currentSession.access_token)return v.currentSession.access_token;
      }
    }
  }catch(e){}
  return "";
}
function post(path,body,accessToken){
  var h={apikey:K,"Content-Type":"application/json"};
  if(accessToken)h.Authorization="Bearer "+accessToken;
  return fetch(U+path,{method:"POST",headers:h,body:JSON.stringify(body||{})}).then(function(r){
    return r.text().then(function(x){var j=null;try{j=JSON.parse(x)}catch(e){};return {ok:r.ok,data:j,text:x}});
  });
}
function rpc(name,body,t){return post("/rest/v1/rpc/"+name,body,t||tok())}
function el(tag,style,text){var e=document.createElement(tag);if(style)e.style.cssText=style;if(text)e.textContent=text;return e}
function build(email){
  var d=el("div","position:fixed;inset:0;background:rgba(6,10,20,.94);z-index:100000;display:grid;place-items:center;padding:20px");
  d.id="s7otp";
  var box=el("div","max-width:420px;width:100%;background:#0f172a;border:1px solid #24304a;border-radius:18px;padding:18px;color:#e8eefc;font-family:inherit");
  box.appendChild(el("h3","margin:0 0 8px;font-size:18px","خطوة الأمان: كود على بريدك"));
  box.appendChild(el("p","margin:0 0 12px;font-size:13px;color:#9fb0cc","هنبعت كود 6 أرقام على "+email+". الكود صالح 10 دقايق."));
  var b1=el("button","width:100%;padding:12px;border-radius:12px;border:0;background:#d4af37;color:#111;font-weight:800;font-size:16px","ابعت الكود");
  var inp=el("input","width:100%;padding:12px;border-radius:12px;border:1px solid #2a3852;background:#0b1220;color:#e8eefc;font-size:18px;margin:10px 0;box-sizing:border-box;text-align:center;letter-spacing:6px");
  inp.id="s7otp-code";inp.setAttribute("inputmode","numeric");inp.setAttribute("maxlength","6");inp.setAttribute("placeholder","000000");inp.style.display="none";
  var b2=el("button","width:100%;padding:12px;border-radius:12px;border:0;background:#1f2c45;color:#e8eefc;font-weight:800;font-size:16px","تأكيد الكود");
  b2.style.display="none";
  var msg=el("p","margin:10px 0 0;font-size:13px;color:#f87171;min-height:18px","");
  var out=el("button","width:100%;padding:10px;margin-top:10px;border-radius:12px;border:1px solid #24304a;background:transparent;color:#9fb0cc;font-size:13px","خروج من الحساب");
  out.style.display="none";
"use strict";
var U="https://sqwwcgvtpbmhsksyrtol.supabase.co",K="sb_publishable_zg1pd7on5tF3nU_rcrrZLA_uqDp_1oZ",B="/7store/";
function isAdmin(){return location.pathname.indexOf(B+"admin")===0}
var dnt=navigator.doNotTrack==="1"||window.doNotTrack==="1";
function idle(f){(window.requestIdleCallback||function(c){setTimeout(c,300)})(f,{timeout:3000})}
function api(path,opt){opt=opt||{};opt.headers={apikey:K,Authorization:"Bearer "+K,"Content-Type":"application/json"};return fetch(U+path,opt)}
/* ---- visitor id (random, no personal data) ---- */
var vid;try{vid=localStorage.getItem("s7v");if(!vid){vid=(crypto.randomUUID?crypto.randomUUID():String(Math.random()).slice(2)+Date.now()).replace(/-/g,"").slice(0,32);localStorage.setItem("s7v",vid)}}catch(e){vid=String(Math.random()).slice(2)+"00000000"}
/* ---- GA4 (loads only when settings.ga4_id is set) ---- */
var gaId=null,gaReady=false,gaQ=[];
function ga(name,p){if(!gaId)return;if(gaReady&&window.gtag)window.gtag("event",name,p||{});else gaQ.push([name,p])}
function loadGA(id){if(!/^G-[A-Z0-9]{6,12}$/.test(id)||gaId||dnt||isAdmin())return;gaId=id;window.dataLayer=window.dataLayer||[];window.gtag=function(){window.dataLayer.push(arguments)};window.gtag("js",new Date());window.gtag("config",id,{send_page_view:false});var s=document.createElement("script");s.async=true;s.src="https://www.googletagmanager.com/gtag/js?id="+id;document.head.appendChild(s);gaReady=true;gaQ.splice(0).forEach(function(a){window.gtag("event",a[0],a[1]||{})});ga("page_view",{page_path:location.pathname,page_title:document.title})}
/* ---- own counters ---- */
var last="",lastT=0;
function send(type,game){if(dnt||isAdmin())return;var path=location.pathname.replace(B,"/");idle(function(){try{fetch(U+"/rest/v1/rpc/track_event",{method:"POST",keepalive:true,headers:{apikey:K,Authorization:"Bearer "+K,"Content-Type":"application/json"},body:JSON.stringify({p_vid:vid,p_type:type,p_path:path,p_game:game||null})}).catch(function(){})}catch(e){}})}
function gameSlug(){var m=location.pathname.match(/\/g\/([a-z0-9-]+)/);return m?m[1]:null}
function view(){var k=location.pathname,n=Date.now();if(k===last&&n-lastT<1500)return;last=k;lastT=n;send("pageview");ga("page_view",{page_path:k,page_title:document.title});var g=gameSlug();if(g){send("game_view",g);ga("game_view",{game:g})}}
function evt(type,gaName){var g=gameSlug();send(type,g);ga(gaName||type,{game:g||undefined})}
["pushState","replaceState"].forEach(function(f){var o=history[f];history[f]=function(){var r=o.apply(this,arguments);setTimeout(view,50);return r}});
window.addEventListener("popstate",function(){setTimeout(view,50)});
document.addEventListener("click",function(e){var t=e.target;if(!t||!t.closest)return;if(t.closest(".product-package,.gold-package")){evt("package_selected");return}var b=t.closest("button");if(b&&/متابعة الطلب/.test(b.textContent||""))evt("checkout_started","begin_checkout")},true);
var of=window.fetch;
window.fetch=function(){var a=arguments,u=typeof a[0]==="string"?a[0]:(a[0]&&a[0].url)||"",p=of.apply(this,a);if(u.indexOf("/rest/v1/rpc/")>-1){var n=u.split("/rpc/")[1]||"";n=n.split("?")[0];if(n==="wallet_order"||n==="create_proven_order"||n==="attach_payment_proof"){p.then(function(r){if(!r.ok)return;if(n!=="attach_payment_proof")evt("order_placed","purchase");if(n!=="wallet_order")evt("proof_uploaded","payment_proof_uploaded")}).catch(function(){})}}return p};
/* ---- floating WhatsApp + call buttons ---- */
function floatBtns(num){if(isAdmin()||!/^\d{10,15}$/.test(num)||document.getElementById("s7-float"))return;
var st=document.createElement("style");st.textContent="#s7-float{position:fixed;left:14px;bottom:calc(16px + env(safe-area-inset-bottom,0px));z-index:40;display:flex;flex-direction:column;gap:10px}#s7-float a{width:52px;height:52px;border-radius:50%;display:flex;align-items:center;justify-content:center;box-shadow:0 6px 18px rgba(0,0,0,.45);transition:transform .15s}#s7-float a:active{transform:scale(.94)}#s7-float svg{width:28px;height:28px;fill:#fff}";document.head.appendChild(st);
var d=document.createElement("div");d.id="s7-float";
d.innerHTML='<a href="https://wa.me/'+num+'?text='+encodeURIComponent("أهلاً 7 Store، محتاج مساعدة")+'" target="_blank" rel="noopener" aria-label="تواصل معنا على واتساب" title="واتساب" style="background:#25D366"><svg viewBox="0 0 32 32"><path d="M16.04 3C9.4 3 4 8.4 4 15.04c0 2.12.55 4.18 1.6 6L4 28l7.1-1.86a12 12 0 0 0 4.94 1.06C22.68 27.2 28 21.8 28 15.16 28 8.4 22.68 3 16.04 3zm0 21.9a9.9 9.9 0 0 1-5.04-1.38l-.36-.22-4.2 1.1 1.12-4.1-.24-.38a9.9 9.9 0 1 1 8.72 4.98zm5.44-7.4c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.65.07-.3-.15-1.26-.46-2.4-1.48-.89-.79-1.49-1.77-1.66-2.07-.17-.3-.02-.46.13-.6.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.07-.15-.67-1.62-.92-2.22-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.8.37-.27.3-1.04 1.02-1.04 2.48s1.07 2.88 1.22 3.08c.15.2 2.1 3.2 5.08 4.49.71.3 1.26.49 1.7.63.71.23 1.36.2 1.87.12.57-.08 1.76-.72 2-1.41.25-.7.25-1.3.17-1.42-.07-.12-.27-.2-.57-.35z"/></svg></a><a href="tel:+'+num+'" aria-label="اتصل بنا" title="اتصال" style="background:#d4a017"><svg viewBox="0 0 24 24"><path d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25 11.4 11.4 0 0 0 3.6.57 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.6a1 1 0 0 1-.25 1z"/></svg></a>';
document.body.appendChild(d)}
function settings(cb){var c=null;try{c=JSON.parse(localStorage.getItem("s7sup")||"null")}catch(e){}if(c&&c.v){cb(c.v);if(Date.now()-c.t<3600000)return}
api("/rest/v1/settings?key=eq.main&select=value",{method:"GET"}).then(function(r){return r.json()}).then(function(j){var v=j&&j[0]&&j[0].value||{};var o={w:String(v.support_whatsapp||"").replace(/\D/g,""),g:v.ga4_id||""};try{localStorage.setItem("s7sup",JSON.stringify({t:Date.now(),v:o}))}catch(e){}cb(o)}).catch(function(){})}
function init(){view();idle(function(){settings(function(o){var f=document.getElementById("s7-float");if(f)f.remove();if(o.g)loadGA(o.g)})})}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init);else init();
})();

/* ---- order lookup guard: the phone on the order must match (client side) ---- */
(function(){
"use strict";
var PH="s7ph";
function dig(s){return String(s||"").replace(/\D/g,"")}
function saved(){try{return dig(localStorage.getItem(PH)||"")}catch(e){return""}}
function save(v){try{v=dig(v);if(v.length>=4)localStorage.setItem(PH,v)}catch(e){}}
window.s7Phone=function(){
  var el=document.getElementById("public-track-phone");
  if(el){var v=dig(el.value);if(v.length>=4){save(v);return v}}
  return saved();
};
document.addEventListener("input",function(e){
  var t=e.target;if(!t||!(t.tagName==="INPUT"||t.tagName==="TEXTAREA"))return;
  var v=dig(t.value);
  if(/^01[0125][0-9]{8}$/.test(v))save(v);
},true);
function refEl(){return document.getElementById("public-track")}
function addPhoneField(){
  var ref=refEl();if(!ref||document.getElementById("public-track-phone"))return;
  var lab=document.createElement("label");lab.setAttribute("for","public-track-phone");lab.textContent="رقم الموبايل اللي طلبت بيه";
  var inp=document.createElement("input");inp.id="public-track-phone";inp.className="input mono";inp.setAttribute("dir","ltr");inp.setAttribute("inputmode","numeric");inp.setAttribute("autocomplete","tel");inp.setAttribute("placeholder","01012345678 أو آخر 4 أرقام");
  var hint=document.createElement("p");hint.className="small muted";hint.id="public-track-hint";hint.textContent="آخر 4 أرقام من رقمك تكفي.";
  var v=saved();if(v)inp.value=v;
  ref.insertAdjacentElement("afterend",hint);
  ref.insertAdjacentElement("afterend",inp);
  ref.insertAdjacentElement("afterend",lab);
}
document.addEventListener("click",function(e){
  var ref=refEl();if(!ref)return;
  var box=ref.parentNode;if(!box)return;
  var b=e.target&&e.target.closest?e.target.closest("button"):null;
  if(!b||!box.contains(b))return;
  var ph=document.getElementById("public-track-phone");
  if(ph&&dig(ph.value).length<4){
    e.preventDefault();e.stopPropagation();
    var h=document.getElementById("public-track-hint");
    if(h){h.textContent="اكتب رقم الموبايل اللي طلبت بيه الأول (آخر 4 أرقام تكفي).";h.style.color="#f87171"}
  }
},true);
function gate(){
  if(!/^\/7store\/order\//.test(location.pathname))return;
  if(saved()||document.getElementById("s7gate"))return;
  var d=document.createElement("div");d.id="s7gate";
  d.style.cssText="position:fixed;inset:0;background:rgba(6,10,20,.88);z-index:99999;display:grid;place-items:center;padding:20px";
  var box=document.createElement("div");
  box.style.cssText="max-width:420px;width:100%;background:#0f172a;border:1px solid #24304a;border-radius:18px;padding:18px;color:#e8eefc;font-family:inherit";
  var h=document.createElement("h3");h.textContent="تأكيد رقم الموبايل";h.style.cssText="margin:0 0 8px;font-size:18px";
  var p=document.createElement("p");p.textContent="اكتب رقم الموبايل اللي طلبت بيه (أو آخر 4 أرقام) لعرض الطلب.";p.style.cssText="margin:0 0 12px;font-size:13px;color:#9fb0cc";
  var i=document.createElement("input");i.id="s7gate-in";i.setAttribute("dir","ltr");i.setAttribute("inputmode","numeric");i.setAttribute("placeholder","01012345678");i.style.cssText="width:100%;padding:12px;border-radius:12px;border:1px solid #2a3852;background:#0b1220;color:#e8eefc;font-size:16px;margin-bottom:10px;box-sizing:border-box";
  var btn=document.createElement("button");btn.textContent="اعرض الطلب";btn.style.cssText="width:100%;padding:12px;border-radius:12px;border:0;background:#d4af37;color:#111;font-weight:800;font-size:16px";
  btn.onclick=function(){var v=dig(i.value);if(v.length<4){i.style.borderColor="#f87171";return}save(v);d.remove();location.reload()};
  box.appendChild(h);box.appendChild(p);box.appendChild(i);box.appendChild(btn);d.appendChild(box);document.body.appendChild(d);
}
var OF=window.fetch;
if(OF&&!window.__s7fetch){
  window.__s7fetch=1;
  window.fetch=function(u,o){
    try{
      var url=typeof u==="string"?u:(u&&u.url)||"";
      if(url.indexOf("/rest/v1/rpc/get_order")>-1&&o&&typeof o.body==="string"){
        var b=JSON.parse(o.body);
        if(b&&b.p_ref&&!b.p_phone){
          b.p_phone=window.s7Phone();
          var o2={};for(var k in o)o2[k]=o[k];
          o2.body=JSON.stringify(b);o=o2;
        }
      }
    }catch(e){}
    return OF.call(this,u,o);
  };
}
function boot(){addPhoneField();gate()}
if(document.readyState!=="loading")boot();else document.addEventListener("DOMContentLoaded",boot);
document.addEventListener("DOMContentLoaded",function(){
  try{new MutationObserver(function(){addPhoneField()}).observe(document.body,{childList:true,subtree:true})}catch(e){}
});
})();

/* admin gate loader */
if(location.pathname.indexOf("/7store/admin")===0){var s7a=document.createElement("script");s7a.src="/7store/s7admin.js?v=1";s7a.defer=true;document.head.appendChild(s7a);}
