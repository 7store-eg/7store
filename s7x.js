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
