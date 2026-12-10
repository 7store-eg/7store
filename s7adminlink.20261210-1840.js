/* admin entry for allowlisted accounts (email or phone), before the code step */
(function(){
"use strict";
var U="https://sqwwcgvtpbmhsksyrtol.supabase.co",K="sb_publishable_zg1pd7on5tF3nU_rcrrZLA_uqDp_1oZ",B="/7store/";
var last=0,cache=null;
function token(){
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
function inAdmin(){return location.pathname.indexOf(B+"admin")===0}
function existing(){return document.querySelector('a[data-s7-admin], a[href*="/7store/admin"]')}
function paint(){
  /* Retired on purpose: the site header already shows a "لوحة التحكم" entry to
     allowlisted accounts, and this floating pill used to land on top of the
     sticky "متابعة الطلب" bar (price + order button) and on the checkout
     payment row on a phone. Keep the function so the rest of the file is
     untouched, but never paint the pill again. */
  return;
}
function clear(){var d=document.getElementById("s7-admin-link");if(d)d.remove()}
/* the shortcut must never sit on top of the checkout: the payment row and the
   total live in the bottom sheet, exactly where a fixed pill lands on a phone */
function overlayOpen(){
  try{
    if(document.querySelector(".sheet-back,.sheet"))return true;
    var t=document.body?document.body.innerText:"";
    if(t.indexOf("طريقة الدفع")>-1)return true;
    if(t.indexOf("بيانات اللاعب")>-1&&t.indexOf("مراجعة الطلب")>-1)return true;
  }catch(e){}
  return false;
}
function sync(){
  var d=document.getElementById("s7-admin-link");
  if(d)d.style.display=overlayOpen()?"none":"";
}
function check(){
  if(inAdmin()){clear();return}
  var t=token();
  if(!t){clear();return}
  if(cache===false){return}
  if(cache===true){paint();return}
  if(Date.now()-last<8000)return;
  last=Date.now();
  fetch(U+"/rest/v1/rpc/am_i_admin_listed",{method:"POST",headers:{apikey:K,Authorization:"Bearer "+t,"Content-Type":"application/json"},body:"{}"})
    .then(function(r){return r.json()})
    .then(function(v){cache=(v===true);try{localStorage.setItem("s7al",cache?"1":"0")}catch(e){}if(cache)paint();else clear()})
    .catch(function(){});
}
function later(){setTimeout(check,150)}
(function hook(){
  try{
    var ps=history.pushState,rs=history.replaceState;
    history.pushState=function(){var r=ps.apply(this,arguments);later();return r};
    history.replaceState=function(){var r=rs.apply(this,arguments);later();return r};
  }catch(e){}
  window.addEventListener("popstate",later);
  window.addEventListener("hashchange",later);
})();
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",check);else check();
window.addEventListener("load",later);
(function watch(){
  var t=null;
  function fire(){clearTimeout(t);t=setTimeout(sync,180)}
  try{
    new MutationObserver(fire).observe(document.documentElement,{childList:true,subtree:true});
    window.addEventListener("resize",fire);
  }catch(e){}
})();
setInterval(function(){cache=null;check()},120000);
})();
