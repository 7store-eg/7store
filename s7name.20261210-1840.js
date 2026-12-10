(function(){
"use strict";
var vn=null,ref=null;
var OF=window.fetch;
if(!OF||window.__s7name)return;window.__s7name=1;
window.fetch=function(u,o){
  var url=typeof u==="string"?u:(u&&u.url)||"";
  var p=OF.apply(this,arguments);
  if(url.indexOf("/rest/v1/rpc/get_order")>-1||url.indexOf("issue_order_invoice")>-1||url.indexOf("/rest/v1/orders")>-1){
    p.then(function(r){return r.clone().json()}).then(function(j){
      vn=(j&&j.verified_name)?String(j.verified_name).slice(0,60):null;ref=j&&j.ref;put()}).catch(function(){});
  }
  return p;
};
function put(){
  var old=document.getElementById("s7-vname");
  if(!vn){if(old)old.remove();return}
  if(old&&old.textContent.indexOf(vn)>-1)return;
  var host=document.getElementById("public-track");host=host&&host.parentElement||document.querySelector("main")||document.body;
  var d=old||document.createElement("div");d.id="s7-vname";
  d.style.cssText="margin:12px 0;padding:12px 14px;border-radius:12px;border:1px solid rgba(255,200,60,.4);background:#14110a;color:#f5d27a;font:700 14px Cairo,sans-serif";
  d.textContent="اسم الحساب في اللعبة (تم التحقق): "+vn;
  if(!old)host.appendChild(d);
}
new MutationObserver(function(){if(vn)put()}).observe(document.documentElement,{childList:true,subtree:true});
})();
