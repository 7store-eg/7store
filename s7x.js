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
if(location.pathname.indexOf("/7store/admin")===0){var s7a=document.createElement("script");s7a.src="/7store/s7admin.js?v=5";s7a.defer=true;document.head.appendChild(s7a);}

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
        s.src="/7store/pubg-tabs.js?v=55&r="+Date.now();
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
