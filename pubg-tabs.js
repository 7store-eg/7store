(function(){
"use strict";
var U="https://sqwwcgvtpbmhsksyrtol.supabase.co",K="sb_publishable_zg1pd7on5tF3nU_rcrrZLA_uqDp_1oZ";
var TABS=[["uc","UC","UC"],["prime","PRIME","PRIME"],["wow","WOW","WOW"],["feat","العناصر","Items"],["redeem","استرداد","Redeem"]];
var LBL={};TABS.forEach(function(t){LBL[t[0]]=[t[1],t[2]]});
var cur="uc",map=null,busy=false,ucList=[];
function isEN(){try{var d=document.documentElement;return d.classList.contains("sv-en")||d.getAttribute("lang")==="en"}catch(e){return false}}
function L(a,e){return isEN()?e:a}
function norm(s){return String(s||"").replace(/\s+/g," ").trim()}
function load(cb){
  try{var c=JSON.parse(sessionStorage.getItem("s7mc")||"null");if(c&&Date.now()-c.t<60000){map=c.m;return cb()}}catch(e){}
  fetch(U+"/rest/v1/midas_catalog?select=name,tab,icon,active,stock&active=eq.true",{headers:{apikey:K,Authorization:"Bearer "+K}})
  .then(function(r){return r.json()}).then(function(j){
    map={};ucList=[];(j||[]).forEach(function(x){map[norm(x.name)]={tab:x.tab,icon:x.icon,stock:(x.stock===false?false:true)};
      if(x.tab==="uc"){var mm=String(x.name).match(/\d+/);if(mm)ucList.push({amt:parseInt(mm[0],10),icon:x.icon})}});
    try{sessionStorage.setItem("s7mc",JSON.stringify({t:Date.now(),m:map}))}catch(e){}
    cb()}).catch(function(){map={};cb()});
}
var lastSig="";
function apply(force){
  if(busy||!map)return;busy=true;
  try{
    var grid=document.querySelector(".product-package-grid");if(!grid){busy=false;return}
    var sig=cur+"|"+grid.children.length;
    if(!force&&sig===lastSig&&document.getElementById("s7-midas-tabs")){busy=false;return}
    lastSig=sig;
    var step=grid.parentElement,bar=document.getElementById("s7-midas-tabs"),counts={uc:0,prime:0,feat:0};
    var cards=grid.querySelectorAll(".product-package");
    cards.forEach(function(c){
      var b=c.querySelector("b"),n=norm(b&&b.textContent);
      if(!c.getAttribute("data-s7name"))c.setAttribute("data-s7name",n);else n=c.getAttribute("data-s7name");
      var m=map[n],t=m?m.tab:"uc";
      if(!m){var q=n.match(/\d+/);if(q&&ucList.length){var a=parseInt(q[0],10),best=null;ucList.forEach(function(u){if(!best||Math.abs(u.amt-a)<Math.abs(best.amt-a))best=u});if(best)m={tab:"uc",icon:best.icon}}}
      c.setAttribute("data-s7tab",t);counts[t]=(counts[t]||0)+1;
      var bn=n.match(/\+\s*(\d+)\s*بونص/),bonus=bn?parseInt(bn[1],10):0;
      var amt=parseInt(n,10)||0;
      var inWow=(t==="uc"&&amt>=60&&amt<=6000);
      c.setAttribute("data-s7wow",inWow?"1":"0");
      if(inWow)counts.wow=(counts.wow||0)+1;
      var showIt=(t===cur)||(cur==="wow"&&c.getAttribute("data-s7wow")==="1");
      var want=showIt?"":"none";
      if(c.style.display!==want)c.style.display=want;
      if(showIt&&t==="uc"&&bonus>0&&!c.querySelector(".s7-bonus")){
        var bd=document.createElement("div");bd.className="s7-bonus";
        bd.style.cssText="display:inline-block;margin:0 auto 2px;background:#c0392b;color:#fff;font:800 10px Cairo,sans-serif;padding:2px 7px;border-radius:6px";
        bd.textContent="بونص +"+Math.round(bonus*100/(parseInt(n,10)||1))+"%";
        if(b&&b.parentElement)b.parentElement.insertBefore(bd,b);else c.insertBefore(bd,c.firstChild);
      }
      if(m&&m.icon){
        var art=c.querySelector("img,svg.currency-art");
        if(art&&art.tagName.toLowerCase()==="svg"){
          var im=document.createElement("img");im.className=art.getAttribute("class")||"currency-art";
          im.setAttribute("data-s7src",m.icon);im.setAttribute("referrerpolicy","no-referrer");im.loading="lazy";im.decoding="async";im.alt="";
          im.style.cssText="width:100%;max-width:190px;height:auto;object-fit:contain";
          art.replaceWith(im);
        } else if(art&&art.getAttribute("data-s7src")!==m.icon){
          art.setAttribute("data-s7src",m.icon);art.setAttribute("referrerpolicy","no-referrer");art.alt="";art.style.objectFit="contain";
        }
      }
    });
    if(m&&m.stock===false){
      c.setAttribute("data-s7out",L("غير متوفرة","Out of stock"));
      c.classList.add("s7-out");
      c.setAttribute("aria-disabled","true");
      if(!c.querySelector(".s7-outlbl")){
        var ol=document.createElement("div");ol.className="s7-outlbl";ol.textContent=L("غير متوفرة","Out of stock");
        ol.style.cssText="position:absolute;left:8px;right:8px;bottom:8px;text-align:center;background:rgba(0,0,0,.72);color:#fff;font:800 11px Cairo,sans-serif;padding:5px 6px;border-radius:8px;z-index:3";
        if(getComputedStyle(c).position==="static")c.style.position="relative";
        c.appendChild(ol);
      }
    }
    if(!bar){
      bar=document.createElement("div");bar.id="s7-midas-tabs";bar.setAttribute("role","tablist");
      bar.style.cssText="display:flex;gap:6px;overflow-x:auto;margin:6px 0 14px;padding:2px";
      TABS.forEach(function(t){
        var b=document.createElement("button");b.type="button";b.setAttribute("role","tab");b.setAttribute("data-tab",t[0]);b.textContent=(isEN()?t[2]:t[1]);
        b.style.cssText="flex:0 0 auto;padding:8px 11px;border-radius:12px;border:1px solid rgba(255,200,60,.35);background:#14110a;color:#f5d27a;font:700 14px Cairo,sans-serif;cursor:pointer";
        b.addEventListener("click",function(){cur=t[0];busy=false;apply(true)});
        bar.appendChild(b)});
      grid.parentElement.insertBefore(bar,grid);
    }
    bar.querySelectorAll("button").forEach(function(b){
      var on=b.getAttribute("data-tab")===cur,n=counts[b.getAttribute("data-tab")]||0;
      var lb=LBL[b.getAttribute("data-tab")];if(lb){var tx=isEN()?lb[1]:lb[0];if(b.textContent!==tx)b.textContent=tx}
      b.setAttribute("aria-selected",on?"true":"false");
      b.style.background=on?"linear-gradient(#ffd966,#e0a82a)":"#14110a";b.style.color=on?"#1a1200":"#f5d27a";
      b.style.display=(n>0||b.getAttribute("data-tab")==="uc"||b.getAttribute("data-tab")==="redeem")?"":"none";
    });
    if(cur==="prime")primeUi(grid,cards);
    if(cur==="feat")itemsUi(grid,cards);
    var rd=document.getElementById("s7-redeem");
    if(cur==="redeem"){grid.style.display="none";redeemPanel(grid)}else if(rd){rd.style.display="none";grid.style.display=""}
    var pbar=document.getElementById("s7-prime-dur");if(pbar)pbar.style.display=(cur==="prime")?"flex":"none";
    var ibar=document.getElementById("s7-item-chips");if(ibar)ibar.style.display=(cur==="feat")?"flex":"none";
    var inp=document.querySelector('input[inputmode="numeric"],input[name*="player" i],input[id*="player" i]');
    if(inp&&!document.getElementById("s7-id-note")){
      var p=document.createElement("p");p.id="s7-id-note";p.className="small muted";
      p.textContent=L("راجع الـ ID في اللعبة قبل ما تدفع. الشحن بيتم على نفس الـ ID اللي هتكتبه هنا.","Check the Player ID in the game before you pay. The top-up goes to the exact ID you type here.");
      var host=inp.closest("label,div")||inp.parentElement;host.parentElement.insertBefore(p,host.nextSibling);
    }
  }catch(e){}
  busy=false;
}

/* ---- PRIME tab: subscription cards with Midasbuy's duration filter ---- */
var DURS=[["week","أسبوع","1 week"],["m1","شهر","1 month"],["m6","نصف سنوي","6 months"],["m12","سنة","12 months"],["all","الجميع","All"]];
var durCur="m1";
function primeMeta(n){
  var s=String(n||"").replace("الجمعة البيضاء-","").replace(/\s+/g," ");
  var plus=/plus/i.test(s),months=null,weeks=null,m,w;
  if(/1من الشهور 2/.test(s))months=24;
  else{m=s.match(/الشهور\s*(\d+)/);if(m)months=parseInt(m[1],10)}
  w=s.match(/الأسابيع\s*(\d+)/);if(w)weeks=parseInt(w[1],10);
  return {plus:plus,months:months,weeks:weeks};
}
function durLabel(mm){return mm===1?"شهر":mm===6?"٦ شهور":mm===12?"١٢ شهر":mm===24?"٢٤ شهر":(mm?mm+" شهور":"")}
function durMatch(mm,wk){
  if(durCur==="all")return true;
  if(durCur==="week")return wk===1;
  if(durCur==="m1")return mm===1;
  if(durCur==="m6")return mm===6;
  if(durCur==="m12")return mm===12;
  return true;
}
function primeUi(grid,cards){
  var bar=document.getElementById("s7-prime-dur");
  if(!bar){
    bar=document.createElement("div");bar.id="s7-prime-dur";
    bar.style.cssText="display:flex;gap:5px;overflow-x:auto;margin:0 0 12px;padding:0 2px";
    DURS.forEach(function(d){
      var b=document.createElement("button");b.type="button";b.setAttribute("data-dur",d[0]);b.textContent=(isEN()?d[2]:d[1]);
      b.style.cssText="flex:0 0 auto;padding:7px 9px;border-radius:999px;border:1px solid rgba(255,200,60,.35);background:#14110a;color:#f5d27a;font:700 11px Cairo,sans-serif;white-space:nowrap";
      b.addEventListener("click",function(){durCur=d[0];busy=false;apply(true)});
      bar.appendChild(b)});
    grid.parentElement.insertBefore(bar,grid);
  }
  bar.querySelectorAll("button").forEach(function(b){
    var on=b.getAttribute("data-dur")===durCur;
    DURS.forEach(function(d){if(d[0]===b.getAttribute("data-dur")){var tx=isEN()?d[2]:d[1];if(b.textContent!==tx)b.textContent=tx}});
    b.style.background=on?"linear-gradient(#5ab0ff,#2f7fd0)":"#14110a";
    b.style.color=on?"#fff":"#f5d27a";b.style.borderColor=on?"#5ab0ff":"rgba(255,200,60,.35)";
  });
  cards.forEach(function(c){
    if(c.getAttribute("data-s7tab")!=="prime")return;
    var b=c.querySelector("b"),n=c.getAttribute("data-s7name")||(b?b.textContent:""),meta=primeMeta(n),show=durMatch(meta.months,meta.weeks);
    c.style.display=show?"":"none";
    if(!show)return;
    var title=meta.plus?"PRIME PLUS":"PRIME";
    if(b&&b.textContent!==title)b.textContent=title;
    if(b&&!c.querySelector(".s7-dur")){
      var d=document.createElement("div");d.className="s7-dur";
      d.style.cssText="font:700 12px Cairo,sans-serif;color:#c9b98f;margin:2px 0 0";
      b.parentElement.insertBefore(d,b.nextSibling);
    }
    var dl=c.querySelector(".s7-dur");
    if(dl){var lab=meta.months?durLabel(meta.months):(meta.weeks?"أسبوع":"");if(dl.textContent!==lab)dl.textContent=lab}
    var st=c.querySelector("strong");
    if(st&&meta.months>1&&!c.querySelector(".s7-per")){
      var per=Math.round(parseFloat(String(st.textContent).replace(/[^0-9.]/g,""))/meta.months);
      var pm=document.createElement("div");pm.className="s7-per";pm.style.cssText="font:600 11px Cairo,sans-serif;color:#9d9070;margin-top:2px";
      pm.textContent="≈ "+per+" ج.م / شهر";
      st.parentElement.insertBefore(pm,st.nextSibling);
    }
  });
}


/* ---- Items tab: Midasbuy's filter chips ---- */
var ICHIPS=[["all","الجميع","All"],["rp","ELITE PASS","ELITE PASS"],["weekly","حزمة الصفقة الأسبوعية","Weekly Deal"],["growth","Growthgift","Growthgift"]];
var itemCur="all";
function itemCat(n){
  if(/ELITE PASS/i.test(n))return "rp";
  if(/Weekly/i.test(n))return "weekly";
  return "growth";
}
function itemsUi(grid,cards){
  var bar=document.getElementById("s7-item-chips");
  if(!bar){
    bar=document.createElement("div");bar.id="s7-item-chips";
    bar.style.cssText="display:flex;gap:5px;overflow-x:auto;margin:0 0 12px;padding:0 2px";
    ICHIPS.forEach(function(d){
      var b=document.createElement("button");b.type="button";b.setAttribute("data-ic",d[0]);b.textContent=(isEN()?d[2]:d[1]);
      b.style.cssText="flex:0 0 auto;padding:7px 9px;border-radius:999px;border:1px solid rgba(255,200,60,.35);background:#14110a;color:#f5d27a;font:700 11px Cairo,sans-serif;white-space:nowrap";
      b.addEventListener("click",function(){itemCur=d[0];busy=false;apply(true)});
      bar.appendChild(b)});
    grid.parentElement.insertBefore(bar,grid);
  }
  bar.querySelectorAll("button").forEach(function(b){
    var on=b.getAttribute("data-ic")===itemCur;
    ICHIPS.forEach(function(d){if(d[0]===b.getAttribute("data-ic")){var tx=isEN()?d[2]:d[1];if(b.textContent!==tx)b.textContent=tx}});
    b.style.background=on?"linear-gradient(#5ab0ff,#2f7fd0)":"#14110a";
    b.style.color=on?"#fff":"#f5d27a";b.style.borderColor=on?"#5ab0ff":"rgba(255,200,60,.35)";
  });
  cards.forEach(function(c){
    if(c.getAttribute("data-s7tab")!=="feat")return;
    var b=c.querySelector("b"),n=c.getAttribute("data-s7name")||(b?b.textContent:""),ok=(itemCur==="all")||itemCat(n)===itemCur;
    c.style.display=ok?"":"none";
  });
}


/* ---- Redeem tab: code + Player ID, order created, redeemed by hand ---- */
function rdApi(fn,body){return fetch(U+"/rest/v1/rpc/"+fn,{method:"POST",headers:{apikey:K,Authorization:"Bearer "+K,"Content-Type":"application/json"},body:JSON.stringify(body||{})}).then(function(r){return r.json()})}
function redeemPanel(grid){
  var p=document.getElementById("s7-redeem");
  if(!p){
    p=document.createElement("div");p.id="s7-redeem";
    p.style.cssText="background:#14110a;border:1px solid rgba(255,200,60,.35);border-radius:16px;padding:16px;margin:0 0 16px;font-family:Cairo,sans-serif;color:#f7e7b8;text-align:right";
    p.setAttribute("dir","rtl");
    p.innerHTML=
      '<div style="font:800 16px Cairo,sans-serif;margin-bottom:6px">استرداد كود</div>'+
      '<div style="font:400 13px Cairo,sans-serif;line-height:1.7;color:#cdbd93;margin-bottom:12px">اكتب كود الاسترداد وآي دي اللاعب. بنستلم الكود ونسترده لك على الموقع الرسمي بإيدينا، وبعدين تحصل على اللي ظاهر منه. الاسترداد بياخد وقت لحد ما نأكده.</div>'+
      '<input id="s7-rd-code" placeholder="كود الاسترداد" dir="ltr" style="width:100%;padding:12px;border-radius:12px;border:1px solid #3a3320;background:#0d0b07;color:#f7e7b8;font:700 14px monospace;margin-bottom:8px">'+
      '<input id="s7-rd-name" placeholder="اسمك" style="width:100%;padding:12px;border-radius:12px;border:1px solid #3a3320;background:#0d0b07;color:#f7e7b8;font:400 14px Cairo,sans-serif;margin-bottom:8px">'+
      '<input id="s7-rd-phone" placeholder="رقم الموبايل" dir="ltr" inputmode="numeric" style="width:100%;padding:12px;border-radius:12px;border:1px solid #3a3320;background:#0d0b07;color:#f7e7b8;font:400 14px Cairo,sans-serif;margin-bottom:8px">'+
      '<div id="s7-rd-fee" style="font:700 13px Cairo,sans-serif;color:#f5d27a;margin:6px 0 10px"></div>'+
      '<button id="s7-rd-go" type="button" style="width:100%;padding:14px;border-radius:14px;border:0;background:linear-gradient(#ffd966,#e0a82a);color:#1a1200;font:800 15px Cairo,sans-serif">اطلب الاسترداد</button>'+
      '<div id="s7-rd-msg" style="margin-top:10px;font:400 13px Cairo,sans-serif;color:#cdbd93;line-height:1.7"></div>';
    grid.parentElement.insertBefore(p,grid);
    var go=p.querySelector("#s7-rd-go");
    go.addEventListener("click",function(){
      var code=p.querySelector("#s7-rd-code").value,nm=p.querySelector("#s7-rd-name").value,ph=p.querySelector("#s7-rd-phone").value;
      var msg=p.querySelector("#s7-rd-msg"),inp=idInput(),pid=inp?String(inp.value||"").replace(/\D/g,""):"";
      if(!code||code.trim().length<6){msg.textContent="اكتب الكود الأول.";return}
      if(pid.length<6||pid.length>12){msg.textContent="اكتب آي دي اللاعب في الخانة اللي فوق الأول.";return}
      if(!/^01[0125][0-9]{8}$/.test(String(ph).replace(/\D/g,""))){msg.textContent="رقم الموبايل مش مظبوط، اكتبه 11 رقم.";return}
      msg.textContent="بنرسل الطلب…";
      rdApi("create_redeem_order",{p_code:code.trim(),p_player_id:pid,p_name:nm,p_phone:String(ph).replace(/\D/g,""),p_method:"vodafone",p_idem:"rd-"+pid+"-"+code.trim().slice(0,10)}).then(function(j){
        if(j&&j.order&&j.order.ref){msg.innerHTML="تم استلام طلب الاسترداد. رقم الطلب: <b>"+j.order.ref+"</b><br>تابع الطلب من صفحة التتبع، وهنكلمك على رقمك لو محتاجين أي حاجة.";}
        else if(j&&j.message){msg.textContent=j.message}
        else{msg.textContent="مش قادرين نستلم الطلب دلوقتي، جرب تاني أو كلمنا على واتساب."}
      }).catch(function(){msg.textContent="مش قادرين نستلم الطلب دلوقتي، جرب تاني أو كلمنا على واتساب."});
    });
  }
  rdApi("redeem_config",{}).then(function(c){
    var fee=document.getElementById("s7-rd-fee"),go=document.getElementById("s7-rd-go");
    if(!fee||!go)return;
    var ok=c&&c.active===true&&c.percent!==null&&c.percent!==""&&Number(c.percent)>=0;
    if(ok){fee.textContent="الاسترداد بنسبة "+Number(c.percent).toLocaleString("ar-EG")+"% من قيمة الكود، بتتحسب بعد ما نسترد الكود ونعرف قيمته. مفيش مبلغ ثابت بتدفعه دلوقتي.";go.disabled=false;go.style.opacity="1";go.textContent="اطلب الاسترداد"}
    else{fee.textContent="خدمة استرداد الأكواد لسه مش متاحة للطلب.";go.disabled=true;go.style.opacity=".5";go.textContent="مش متاحة دلوقتي"}
  }).catch(function(){});
  return p;
}

var tm=null;
function sched(){clearTimeout(tm);tm=setTimeout(apply,80)}
var __css=document.createElement("style");__css.id="s7-midas-css";
__css.textContent=".product-package{padding:8px 6px!important;background:#1c2236!important;border:1px solid rgba(255,255,255,.05)!important;border-radius:10px!important;box-shadow:none!important}"+
 ".product-package b{color:#fff!important;font:600 12px Cairo,sans-serif!important;line-height:1.4!important}"+
 ".product-package img.currency-art,.product-package svg.currency-art{width:100%!important;max-width:100%!important;height:auto!important;max-height:112px!important;margin:6px 0!important;object-fit:contain!important}"+
 ".product-package strong{display:block!important;margin-top:6px!important;padding-top:7px!important;border-top:1px solid rgba(255,255,255,.08)!important;color:#fff!important;font:800 15px Cairo,sans-serif!important;background:transparent!important}"+
 ".product-package-grid{gap:10px!important}"+
 "#s7-midas-tabs button[aria-selected=true]{background:#1f6fd0!important;color:#fff!important;border-color:#1f6fd0!important}"+
 "#s7-midas-tabs button{background:#1a1f33!important;color:#cfd6e8!important;border-color:rgba(255,255,255,.08)!important}";
document.head.appendChild(__css);
function boot(){load(function(){apply();new MutationObserver(sched).observe(document.body,{childList:true,subtree:true})})}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",boot);else boot();
})();

/* ---- Player ID check: honest wait screen, lookups done by hand, always skippable ---- */
(function(){
"use strict";
function isEN(){try{var d=document.documentElement;return d.classList.contains("sv-en")||d.getAttribute("lang")==="en"}catch(e){return false}}
function L(a,e){return isEN()?e:a}
var U="https://sqwwcgvtpbmhsksyrtol.supabase.co",K="sb_publishable_zg1pd7on5tF3nU_rcrrZLA_uqDp_1oZ";
function api(fn,body){return fetch(U+"/rest/v1/rpc/"+fn,{method:"POST",headers:{apikey:K,Authorization:"Bearer "+K,"Content-Type":"application/json"},body:JSON.stringify(body)}).then(function(r){return r.json()})}
function idInput(){return document.querySelector('input[inputmode="numeric"],input[name*="player" i],input[id*="player" i]')}
function box(){
  var b=document.getElementById("s7-idcheck");
  if(b)return b;
  b=document.createElement("div");b.id="s7-idcheck";
  b.style.cssText="position:fixed;inset:0;z-index:60;background:rgba(0,0,0,.72);display:flex;align-items:flex-end;justify-content:center";
  b.innerHTML='<div style="width:100%;max-width:480px;background:#14110a;border:1px solid rgba(255,200,60,.4);border-radius:18px 18px 0 0;padding:20px 18px calc(22px + env(safe-area-inset-bottom,0px));font-family:Cairo,sans-serif;color:#f7e7b8;text-align:right" dir="rtl">'+
    '<div id="s7-idc-title" style="font:800 17px Cairo,sans-serif;margin-bottom:8px">بنتأكد من الـ ID…</div>'+
    '<div id="s7-idc-body" style="font:400 14px Cairo,sans-serif;line-height:1.7;color:#cdbd93">لحظة واحدة، بنشوف اسم الحساب اللي بيخص الـ ID اللي كتبته. ممكن ياخد لحد ٣٠ ثانية.</div>'+
    '<div id="s7-idc-name" style="display:none;margin:14px 0;padding:12px;border-radius:12px;background:#0e1a10;border:1px solid #2f7d46;color:#8ff0ad;font:800 16px Cairo,sans-serif"></div>'+
    '<button id="s7-idc-skip" type="button" style="width:100%;margin-top:16px;padding:14px;border-radius:14px;border:0;background:linear-gradient(#ffd966,#e0a82a);color:#1a1200;font:800 15px Cairo,sans-serif">متابعة على مسؤوليتي</button>'+
    '<div style="margin-top:10px;font:400 12px Cairo,sans-serif;color:#8d8570;line-height:1.6">لو الـ ID غلط، الشحن بيروح لحساب تاني. راجع الـ ID في اللعبة قبل الدفع.</div>'+
    '</div>';
  document.body.appendChild(b);
  b.addEventListener("click",function(e){if(e.target===b||e.target.id==="s7-idc-skip")b.remove()});
  return b;
}
function setTitle(t){var e=document.getElementById("s7-idc-title");if(e)e.textContent=t}
function setBody(t){var e=document.getElementById("s7-idc-body");if(e)e.textContent=t}
var curPid="",curName="";
function showName(n){
  curName=n;
  var e=document.getElementById("s7-idc-name");if(e){e.style.display="";e.textContent=L("اسم الحساب في اللعبة: ","In-game name: ")+n}
  var s=document.getElementById("s7-idc-skip");if(s)s.style.display="none";
  var c=document.getElementById("s7-idc-confirm");
  if(!c){
    c=document.createElement("div");c.id="s7-idc-confirm";c.style.cssText="margin-top:14px;display:flex;gap:8px";
    c.innerHTML='<button id="s7-idc-yes" type="button" style="flex:1;padding:14px;border-radius:14px;border:0;background:linear-gradient(#6fe08b,#2f9d55);color:#06210f;font:800 15px Cairo,sans-serif">'+L("أيوه، ده حسابي","Yes, that is my account")+'</button>'+
      '<button id="s7-idc-no" type="button" style="flex:1;padding:14px;border-radius:14px;border:1px solid #7d2f2f;background:#1a0f0f;color:#ff9b9b;font:800 15px Cairo,sans-serif">'+L("مش حسابي","Not my account")+'</button>';
    var host=document.getElementById("s7-idcheck").firstElementChild;host.appendChild(c);
    document.getElementById("s7-idc-yes").addEventListener("click",function(){
      api("confirm_player_name",{p_player_id:curPid,p_name:curName}).catch(function(){});
      try{sessionStorage.setItem("s7conf",curPid+"|"+curName)}catch(e){}
      setTitle(L("تم تأكيد الحساب","Account confirmed"));setBody(L("الاسم اللي فوق هو اللي هيوصله الشحن، ومتسجل على الطلب. راجع رقم الطلب في صفحة التتبع.","The name above is the account that will be topped up, and it is saved on your order. Check your order number on the tracking page."));
      c.style.display="none";
    });
    document.getElementById("s7-idc-no").addEventListener("click",function(){
      try{sessionStorage.removeItem("s7conf")}catch(e){}
      var inp=idInput();if(inp){inp.value="";inp.focus()}
      setTitle(L("الـ ID مش صح","That ID is not right"));setBody(L("امسح الـ ID واكتبه من جديد من صفحة الحساب في اللعبة. مش هنقدر نكمّل الطلب على ID مش متأكد منه.","Clear the ID and type it again from your in-game profile. We cannot take the order against an ID you have not confirmed."));
      c.style.display="none";
      var sk=document.getElementById("s7-idc-skip");if(sk)sk.style.display="none";
    });
  }
  c.style.display="flex";
}
function run(){
  var inp=idInput(),pid=inp?String(inp.value||"").replace(/\D/g,""):"";
  if(pid.length<6||pid.length>12){box();setTitle("اكتب الـ ID الأول");setBody("الـ ID بتاع اللاعب مطلوب عشان نقدر نتأكد من الحساب. اكتبه في خانة آي دي اللاعب فوق.");return}
  curPid=pid;
  box();setTitle("بنتأكد من الـ ID…");setBody("لحظة واحدة، بنشوف اسم الحساب اللي بيخص الـ ID اللي كتبته. ممكن ياخد لحد ٣٠ ثانية.");
  api("player_name_lookup",{p_player_id:pid}).then(function(nm){if(nm){setTitle(L("الـ ID اتأكد","ID verified"));showName(nm)}}).catch(function(){});
  api("id_check_request",{p_player:pid}).then(function(j){
    if(!j||!j.id){setTitle("مش قادرين نتأكد دلوقتي");setBody("هنراجع الـ ID قبل ما نشحن. كمّل عادي.");return}
    var tries=0;
    var t=setInterval(function(){
      tries++;
      api("id_check_status",{p_id:j.id}).then(function(s){
        if(!s)return;
        if(s.status==="found"&&s.name){clearInterval(t);setTitle("الـ ID اتأكد");showName(s.name);return}
        if(s.status==="notfound"){clearInterval(t);setTitle("الـ ID مش ظاهر");setBody("مقدرناش نلاقي الحساب بالـ ID ده. راجعه في اللعبة قبل الدفع.");return}
      }).catch(function(){});
      if(tries>=14){clearInterval(t);setTitle("مقدرناش نتأكد دلوقتي");setBody("هنراجع الـ ID قبل الشحن. كمّل عادي، ولو فيه مشكلة هنكلمك على رقمك.")}
    },3000);
  }).catch(function(){setTitle("مش قادرين نتأكد دلوقتي");setBody("هنراجع الـ ID قبل ما نشحن. كمّل عادي.")});
}
function mount(){
  var inp=idInput();if(!inp||document.getElementById("s7-idcheck-btn"))return;
  var b=document.createElement("button");b.id="s7-idcheck-btn";b.type="button";
  b.textContent=L("تحقق من الـ ID","Check the Player ID");b.style.cssText="margin:8px 0 0;padding:10px 16px;border-radius:12px;border:1px solid rgba(255,200,60,.45);background:#14110a;color:#f5d27a;font:700 13px Cairo,sans-serif";
  b.addEventListener("click",run);
  var host=inp.closest("label,div")||inp.parentElement;host.parentElement.insertBefore(b,host.nextSibling);
}
var t2=null;
new MutationObserver(function(){clearTimeout(t2);t2=setTimeout(mount,300)}).observe(document.documentElement,{childList:true,subtree:true});
try{new MutationObserver(function(){busy=false;apply(true)}).observe(document.documentElement,{attributes:true,attributeFilter:["class","lang"]})}catch(e){}
if(document.readyState!=="loading")mount();else document.addEventListener("DOMContentLoaded",mount);
})();
