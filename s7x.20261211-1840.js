/* ---- first screen on phones ------------------------------------------------
   On a 390px phone the header, the back link, the breadcrumb and the hero were
   eating the whole screen, so the package tabs and the game cards only showed
   after a scroll. Everything below is mobile only. */
try{
var foldCss=document.createElement('style');
foldCss.textContent='@media (max-width:430px){'+
'.topbar-in{min-height:52px!important;height:52px!important;gap:6px!important}'+
'.topbar .brand img,.topbar .brand svg{width:30px!important;height:30px!important}'+
'.brand{font-size:15px!important;gap:5px!important}.brand small{display:none!important}'+
'.gold-hero{min-height:0!important;padding:10px 12px!important;gap:10px!important}'+
'.gold-hero h1{font-size:19px!important;line-height:1.3!important;margin:0 0 3px!important}'+
'.gold-hero p{font-size:11px!important;line-height:1.5!important;margin:0 0 6px!important}'+
'.gold-eyebrow{font-size:9px!important}'+
'.gold-hero .btn{min-height:0!important;padding:6px 10px!important;font-size:11px!important}'+
'.gold-hero .hero-side{max-height:132px!important;height:132px!important;width:auto!important;object-fit:cover!important}'+
'.gold-cat{margin-top:6px!important}'+
'.product-back{min-height:0!important;height:30px!important;padding:0 10px!important;font-size:11px!important;margin-bottom:0!important}'+
'.product-crumb{display:none!important}'+
'.product-banner{min-height:0!important;padding:12px!important;gap:10px!important;border-radius:14px!important}'+
'.product-banner h1{font-size:17px!important;line-height:1.35!important;margin:0 0 2px!important}'+
'.product-banner p{font-size:10px!important;line-height:1.5!important}'+
'.product-banner .product-kicker{font-size:8px!important;margin:0 0 2px!important}'+
'.product-banner .product-monogram{width:54px!important;height:54px!important;font-size:17px!important;border-radius:12px!important}'+
'.product-banner .product-tags{display:none!important}'+
'.product-step{margin-bottom:12px!important}'+
'.product-step-head{margin-bottom:6px!important}'+
'.product-step-head h2{font-size:15px!important}'+
'.product-step>input{min-height:44px!important}'+
'.product-field-note{margin-top:2px!important}'+
'.wallet-hero{padding:14px!important;border-radius:16px!important}'+
'.wallet-hero h1,.wallet-hero h2{font-size:18px!important;margin:0 0 4px!important}'+
'.wallet-row{padding-bottom:8px!important;gap:8px!important}'+
'.s7-xfer,.s7xfer{margin-top:8px!important}'+
'}';
document.head.appendChild(foldCss);
}catch(e){}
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
function settings(cb){var c=null;try{c=JSON.parse(localStorage.getItem("s7sup")||"null")}catch(e){}if(c&&c.v){cb(c.v);if(Date.now()-c.t<3600000)return}
api("/rest/v1/settings?key=eq.main&select=value",{method:"GET"}).then(function(r){return r.json()}).then(function(j){var v=j&&j[0]&&j[0].value||{};var o={w:String(v.support_whatsapp||"").replace(/\D/g,""),g:v.ga4_id||""};try{localStorage.setItem("s7sup",JSON.stringify({t:Date.now(),v:o}))}catch(e){}cb(o)}).catch(function(){})}
function init(){view();idle(function(){settings(function(o){var f=document.getElementById("s7-float");if(f)f.remove();if(o.g){if(document.readyState==="complete")loadGA(o.g);else window.addEventListener("load",function(){loadGA(o.g)},{once:true})}})})}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init);else init();
})();

/* ---- client error logging: what threw, where, on which build ---- */
(function(){
"use strict";
var U="https://sqwwcgvtpbmhsksyrtol.supabase.co",K="sb_publishable_zg1pd7on5tF3nU_rcrrZLA_uqDp_1oZ",sent=0;
function vid(){try{return localStorage.getItem("s7v")||""}catch(e){return""}}
function build(){var el=document.querySelector("[data-s7build]");return el?(el.getAttribute("data-s7build")||""):""}
function send(source,msg,stack){
  if(sent>=5)return;sent++;
  try{
    var body={p_vid:vid(),p_path:location.pathname+location.search,p_build:build(),
      p_message:String(msg||"").slice(0,500),p_stack:String(stack||"").slice(0,4000),
      p_source:String(source||"").slice(0,40),p_ua:String(navigator.userAgent||"").slice(0,300)};
    fetch(U+"/rest/v1/rpc/log_client_error",{method:"POST",keepalive:true,
      headers:{apikey:K,Authorization:"Bearer "+K,"Content-Type":"application/json"},
      body:JSON.stringify(body)}).catch(function(){});
  }catch(e){}
}
window.s7err=send;
window.addEventListener("error",function(e){
  if(!e||!e.message)return;
  send("onerror",e.message+" @ "+(e.filename||"")+":"+(e.lineno||0),e.error&&e.error.stack);
});
window.addEventListener("unhandledrejection",function(e){
  var r=e&&e.reason;
  send("unhandledrejection",(r&&r.message)||String(r),r&&r.stack);
});
})();

/* admin gate loader */
if(location.pathname.indexOf("/7store/admin")===0){var s7a=document.createElement("script");s7a.src="/7store/s7admin.20261211-1840.js";s7a.defer=true;document.head.appendChild(s7a);}

/* ---- verified player name, inline on the checkout steps (no dialog, no button) ---- */
(function(){
"use strict";
var U="https://sqwwcgvtpbmhsksyrtol.supabase.co",K="sb_publishable_zg1pd7on5tF3nU_rcrrZLA_uqDp_1oZ";
var cache={};
function digits(s){return String(s||"").replace(/\D/g,"")}
function rpc(fn,body){return fetch(U+"/rest/v1/rpc/"+fn,{method:"POST",headers:{apikey:K,Authorization:"Bearer "+K,"Content-Type":"application/json"},body:JSON.stringify(body||{})}).then(function(r){return r.ok?r.json():null}).catch(function(){return null})}
function confirmed(pid){try{var v=sessionStorage.getItem("s7conf")||"";var i=v.indexOf("|");if(i>0&&v.slice(0,i)===pid)return v.slice(i+1)}catch(e){}return ""}
function lookup(pid){
  if(cache[pid]!==undefined)return Promise.resolve(cache[pid]);
  var c=confirmed(pid);
  if(c){cache[pid]=c;return Promise.resolve(c)}
  cache[pid]=null;
  return rpc("player_name_lookup",{p_player_id:pid}).then(function(nm){
    var name=(typeof nm==="string"&&nm.trim())?nm.trim():"";
    cache[pid]=name;return name;
  });
}
function sheet(){
  var all=document.querySelectorAll(".sheet");
  for(var i=0;i<all.length;i++){
    var t=all[i].textContent||"";
    if(t.indexOf("بيانات اللاعب")>-1||t.indexOf("طريقة الدفع")>-1||t.indexOf("مراجعة الطلب")>-1)return all[i];
  }
  return null;
}
function pidFromInput(sh){
  var ins=sh.querySelectorAll("input");
  for(var i=0;i<ins.length;i++){var v=digits(ins[i].value);if(v.length>=6&&v.length<=15)return {pid:v,after:ins[i]}}
  return null;
}
function pidFromText(sh){
  try{
    var w=document.createTreeWalker(sh,NodeFilter.SHOW_TEXT,null,false),n;
    while((n=w.nextNode())){
      var t=(n.nodeValue||"").trim();
      if(/^\d{6,15}$/.test(t)){var el=n.parentElement;if(el)return {pid:t,after:el}}
    }
  }catch(e){}
  return null;
}
function build(pid,name){
  var p=document.createElement("p");
  p.className="s7-pname";
  p.setAttribute("data-pid",pid);
  p.setAttribute("data-name",name?"1":"0");
  p.style.cssText="margin:8px 0 0;font-size:13px;line-height:1.6;font-weight:700;direction:rtl;text-align:right;"+(name?"color:#86efac":"color:#f2dfb5");
  p.textContent=name?("✓ اسم الحساب: "+name):"مش لاقيين اسم الـ ID دلوقتي — هيتأكد مع الطلب.";
  return p;
}
function sync(){
  var sh=sheet();if(!sh)return;
  var f=pidFromInput(sh)||pidFromText(sh);
  if(!f)return;
  var pid=f.pid;
  var want=cache[pid];
  var el=sh.querySelector('.s7-pname[data-pid="'+pid+'"]');
  if(want!==undefined){
    var have=el?(el.getAttribute("data-name")==="1"?1:0):-1;
    var need=want?1:0;
    if(have!==need){
      if(el)el.parentNode.removeChild(el);
      f.after.insertAdjacentElement("afterend",build(pid,want));
    }
    return;
  }
  if(el)return;
  var tmp=build(pid,"");
  tmp.setAttribute("data-name","pending");
  tmp.style.color="#9fb0cc";
  tmp.textContent="بنتأكد من اسم الحساب…";
  f.after.insertAdjacentElement("afterend",tmp);
  lookup(pid).then(function(){setTimeout(sync,60)});
}
var t=null,busy=false;
function fabGuard(){
  var fab=document.getElementById("sv-ai-fab");
  if(!fab)return;
  var open=!!document.querySelector(".sheet-back");
  if(open){if(fab.style.display!=="none")fab.style.display="none"}
  else if(fab.style.display==="none")fab.style.display="";
}
function fire(){if(busy)return;busy=true;t=setTimeout(function(){busy=false;fabGuard();sync()},180)}
function boot(){
  try{new MutationObserver(fire).observe(document.documentElement,{childList:true,subtree:true,attributes:true,attributeFilter:["class","style","hidden"]})}catch(e){}
  document.addEventListener("input",fire,true);
  document.addEventListener("change",fire,true);
  fire();
  setTimeout(fire,400);setTimeout(fire,1200);setTimeout(fire,2600);
  setInterval(function(){fabGuard();if(document.querySelector(".sheet"))sync()},1200);
}
if(document.readyState!=="loading")boot();else document.addEventListener("DOMContentLoaded",boot);
})();

/* ---- game page self-heal -------------------------------------------------
   The package page's account-name box and the UC/PRIME/WOW tabs are built by
   pubg-tabs.js. A phone that kept an old cached shell shows the page without
   them, and nothing else on the page notices. This checks for the marker and,
   if it is missing, re-requests the tabs script with a cache-buster, then
   reloads once with a unique query so the phone cannot reuse the old page. */
(function(){
  try{
    if(!/\/g\/[a-z0-9-]+\//.test(location.pathname))return;
    var tries=0;
    function check(){
      var grid=document.querySelector(".product-package-grid");
      if(!grid)return;
      if(document.getElementById("s7-midas-tabs"))return;
      tries++;
      if(tries===1){
        var s=document.createElement("script");
        s.src="/7store/pubg-tabs.20261211-1840.js"+Date.now();
        document.body.appendChild(s);
        setTimeout(check,4000);
        return;
      }
      if(tries===2){
        /* one forced reload per browser session, ever: a phone with no usable
           connection must not end up reloading itself in a loop */
        var key="s7heal:"+location.pathname;
        try{ if(sessionStorage.getItem(key))return; sessionStorage.setItem(key,"1") }catch(e){ return }
        var u=location.href.split("#")[0].replace(/([?&])qa=[^&]*/g,"$1").replace(/[?&]$/,"");
        u+=(u.indexOf("?")>-1?"&":"?")+"qa="+Date.now();
        location.replace(u);
      }
    }
    setTimeout(check,5000);
  }catch(e){}
})();

/* ---- one name per field -------------------------------------------------
   The step heading already names the field ("أي دي اللاعب (Player ID)"), and
   the label above the input printed the same words again. The label stays in
   the markup for screen readers and is hidden visually. */
(function () {
  try {
    if (!/\/g\/[a-z0-9-]+\//.test(location.pathname)) return;
    var css = document.createElement('style');
    css.textContent = '.s7-sr{position:absolute!important;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap;border:0}';
    document.head.appendChild(css);
    function tidy() {
      var steps = document.querySelectorAll('.product-step');
      for (var i = 0; i < steps.length; i++) {
        var st = steps[i], h = st.querySelector('.product-step-head h2'), lab = st.querySelector('label');
        if (!h || !lab || lab.getAttribute('data-s7sr') === '1') continue;
        var norm = function (t) { return String(t || '').replace(/[\u0660-\u0669\u06F0-\u06F9\d]/g, '').replace(/[\s\u00a0]+/g, '') };
        var a = norm(h.textContent), b = norm(lab.textContent);
        if (!a || !b || a !== b) continue;
        b = lab.textContent.trim();
        var inp = st.querySelector('input');
        if (inp && !inp.getAttribute('aria-label')) inp.setAttribute('aria-label', b);
        lab.setAttribute('data-s7sr', '1');
        lab.classList.add('s7-sr');
      }
    }
    setTimeout(tidy, 800); setTimeout(tidy, 2000); setTimeout(tidy, 4000);
    try {
      var t = null;
      new MutationObserver(function () { clearTimeout(t); t = setTimeout(tidy, 200) }).observe(document.body, { childList: true, subtree: true });
    } catch (e) {}
  } catch (e) {}
})();
