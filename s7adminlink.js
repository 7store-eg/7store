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
  if(inAdmin()||existing())return;
  var d=document.getElementById("s7-admin-link");
  if(!d){
    d=document.createElement("a");
    d.id="s7-admin-link";d.href=B+"admin";d.textContent="لوحة التحكم";
    d.setAttribute("data-s7-admin","1");
    d.style.cssText="position:fixed;right:14px;bottom:calc(92px + env(safe-area-inset-bottom,0px));z-index:45;background:#d4af37;color:#111;font-weight:800;font-size:13px;padding:9px 14px;border-radius:999px;box-shadow:0 6px 18px rgba(0,0,0,.35);text-decoration:none;font-family:inherit";
    document.body.appendChild(d);
  }
}
function clear(){var d=document.getElementById("s7-admin-link");if(d)d.remove()}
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
setInterval(function(){cache=null;check()},120000);
})();
