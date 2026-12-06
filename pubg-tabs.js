(function(){
"use strict";
var U="https://sqwwcgvtpbmhsksyrtol.supabase.co",K="sb_publishable_zg1pd7on5tF3nU_rcrrZLA_uqDp_1oZ";
var TABS=[["uc","UC"],["prime","PRIME"],["feat","المميزات"]];
var cur="uc",map=null,busy=false;
function norm(s){return String(s||"").replace(/\s+/g," ").trim()}
function load(cb){
  try{var c=JSON.parse(sessionStorage.getItem("s7mc")||"null");if(c&&Date.now()-c.t<60000){map=c.m;return cb()}}catch(e){}
  fetch(U+"/rest/v1/midas_catalog?select=name,tab,icon,active&active=eq.true",{headers:{apikey:K,Authorization:"Bearer "+K}})
  .then(function(r){return r.json()}).then(function(j){
    map={};(j||[]).forEach(function(x){map[norm(x.name)]={tab:x.tab,icon:x.icon}});
    try{sessionStorage.setItem("s7mc",JSON.stringify({t:Date.now(),m:map}))}catch(e){}
    cb()}).catch(function(){map={};cb()});
}
function apply(){
  if(busy||!map)return;busy=true;
  try{
    var grid=document.querySelector(".product-package-grid");if(!grid){busy=false;return}
    var step=grid.parentElement,bar=document.getElementById("s7-midas-tabs"),counts={uc:0,prime:0,feat:0};
    var cards=grid.querySelectorAll(".product-package");
    cards.forEach(function(c){
      var b=c.querySelector("b"),n=norm(b&&b.textContent),m=map[n],t=m?m.tab:"uc";
      c.setAttribute("data-s7tab",t);counts[t]=(counts[t]||0)+1;
      c.style.display=(t===cur)?"":"none";
      if(m&&m.icon){
        var art=c.querySelector("img,svg.currency-art");
        if(art&&art.tagName.toLowerCase()==="svg"){
          var im=document.createElement("img");im.className=art.getAttribute("class")||"currency-art";
          im.setAttribute("data-s7src",m.icon);im.src=m.icon;im.alt="";im.setAttribute("referrerpolicy","no-referrer");im.loading="lazy";im.decoding="async";
          im.style.cssText="width:130px;height:90px;object-fit:contain";
          art.replaceWith(im);
        } else if(art&&art.getAttribute("data-s7src")!==m.icon){
          art.setAttribute("data-s7src",m.icon);art.src=m.icon;art.alt="";art.setAttribute("referrerpolicy","no-referrer");art.removeAttribute("srcset");art.style.objectFit="contain";
        }
      }
    });
    if(!bar){
      bar=document.createElement("div");bar.id="s7-midas-tabs";bar.setAttribute("role","tablist");
      bar.style.cssText="display:flex;gap:8px;overflow-x:auto;margin:6px 0 14px;padding:2px";
      TABS.forEach(function(t){
        var b=document.createElement("button");b.type="button";b.setAttribute("role","tab");b.setAttribute("data-tab",t[0]);b.textContent=t[1];
        b.style.cssText="flex:0 0 auto;padding:9px 18px;border-radius:12px;border:1px solid rgba(255,200,60,.35);background:#14110a;color:#f5d27a;font:700 14px Cairo,sans-serif;cursor:pointer";
        b.addEventListener("click",function(){cur=t[0];busy=false;apply()});
        bar.appendChild(b)});
      grid.parentElement.insertBefore(bar,grid);
    }
    bar.querySelectorAll("button").forEach(function(b){
      var on=b.getAttribute("data-tab")===cur,n=counts[b.getAttribute("data-tab")]||0;
      b.setAttribute("aria-selected",on?"true":"false");
      b.style.background=on?"linear-gradient(#ffd966,#e0a82a)":"#14110a";b.style.color=on?"#1a1200":"#f5d27a";
      b.style.display=(n>0||b.getAttribute("data-tab")==="uc")?"":"none";
    });
    var inp=document.querySelector('input[inputmode="numeric"],input[name*="player" i],input[id*="player" i]');
    if(inp&&!document.getElementById("s7-id-note")){
      var p=document.createElement("p");p.id="s7-id-note";p.className="small muted";
      p.textContent="راجع الـ ID في اللعبة قبل ما تدفع. الشحن بيتم على نفس الـ ID اللي هتكتبه هنا.";
      var host=inp.closest("label,div")||inp.parentElement;host.parentElement.insertBefore(p,host.nextSibling);
    }
  }catch(e){}
  busy=false;
}
var tm=null;
function sched(){clearTimeout(tm);tm=setTimeout(apply,80)}
function boot(){load(function(){apply();new MutationObserver(sched).observe(document.body,{childList:true,subtree:true})})}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",boot);else boot();
})();
