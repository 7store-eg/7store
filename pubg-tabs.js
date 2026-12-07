(function(){
"use strict";
var U="https://sqwwcgvtpbmhsksyrtol.supabase.co",K="sb_publishable_zg1pd7on5tF3nU_rcrrZLA_uqDp_1oZ";
var SLUG=(location.pathname.match(/[\/]g[\/]([a-z0-9-]+)[\/]/)||[])[1]||"pubg-mobile";
var TABS=[["uc","UC"],["prime","PRIME"],["wow","WOW"],["feat","العناصر"],["redeem","استرداد"]];
var cur="uc",map=null,busy=false,ucList=[];
var ARTMAP={"https://cdn.midasbuy.com/images/FirstPurchasePack.bacd265b.jpg":"/7store/img/midas/mced90be3.webp","https://cdn.midasbuy.com/images/%E4%BC%81%E4%B8%9A%E5%BE%AE%E4%BF%A1%E6%88%AA%E5%9B%BE_17270800787514.402cdd13.jpg":"/7store/img/midas/mdaffa34c.webp","https://cdn.midasbuy.com/images/1-50.a3d47b20.jpg":"/7store/img/midas/m418b85cf.webp","https://cdn.midasbuy.com/images/level1.cb11b2cd.png":"/7store/img/midas/me592d80b.webp","https://cdn.midasbuy.com/images/midas_oversea/0975900db9e6d100942180d903963e53.jpg":"/7store/img/midas/md375a4ab.webp","https://cdn.midasbuy.com/images/level5.5a6a7af6.png":"/7store/img/midas/m720fecd3.webp","https://cdn.midasbuy.com/images/midas_oversea/148950b494da0d8431d3897533d90f8c.png":"/7store/img/midas/mc70d7bda.webp","https://cdn.midasbuy.com/images/midas_oversea/7492186853c120ed8236923c50348d00.jpg":"/7store/img/midas/mabf6ac68.webp","https://cdn.midasbuy.com/images/plus.361d8522.jpg":"/7store/img/midas/m4634700b.webp","https://cdn.midasbuy.com/images/midas_oversea/228430532604269e52f06c5e5ca01066.png":"/7store/img/midas/m6b8878f2.webp","https://cdn.midasbuy.com/images/weeklytu.aa489de9.jpg":"/7store/img/midas/mf162a4a3.webp","https://cdn.midasbuy.com/images/22.0c2f3e09.jpg":"/7store/img/midas/m592de085.webp","https://cdn.midasbuy.com/images/midas_oversea/0efc8bec01a0a0616c8573aeca7b75ed.png":"/7store/img/midas/mcd17be07.webp","https://cdn.midasbuy.com/images/UpgradablePack.8b6dc3a7.jpg":"/7store/img/midas/mbb55ea36.webp","https://cdn.midasbuy.com/images/midas_oversea/3e449235432820f7591bcce79892dc84.png":"/7store/img/midas/mcbc06cb2.webp","https://cdn.midasbuy.com/images/midas_oversea/85b41507dc865ee3fa5819cf66ca146b.png":"/7store/img/midas/mc0f16df5.webp","https://cdn.midasbuy.com/images/level6.03ebac0d.png":"/7store/img/midas/m598ca345.webp","https://cdn.midasbuy.com/images/level4.5662a174.png":"/7store/img/midas/m5a7abbe0.webp","https://cdn.midasbuy.com/images/level3.6e2a3de7.png":"/7store/img/midas/md87f7d6c.webp","https://cdn.midasbuy.com/images/MythicPack.25332821.jpg":"/7store/img/midas/m7ae44e6a.webp","https://cdn.midasbuy.com/images/%E4%BC%81%E4%B8%9A%E5%BE%AE%E4%BF%A1%E6%88%AA%E5%9B%BE_17270800666888.579501ad.jpg":"/7store/img/midas/m20d7b990.webp","https://cdn.midasbuy.com/images/level2.f2b27a84.png":"/7store/img/midas/m9d3b9c87.webp"};
function A(u){if(!u)return u;var l=ARTMAP[u];if(l)return l;var m=/cdn\.midasbuy\.com\/images\/(level[1-6])\.[A-Za-z0-9]+\.png/i.exec(u);return m?"/7store/img/midas/"+m[1].toLowerCase()+".webp":u}
function norm(s){return String(s||"").replace(/\s+/g," ").trim()}
function load(cb){
  try{var c=JSON.parse(sessionStorage.getItem("s7mc")||"null");if(c&&Date.now()-c.t<60000){map=c.m;return cb()}}catch(e){}
  fetch(U+"/rest/v1/midas_catalog?select=name,tab,icon,active&active=eq.true",{headers:{apikey:K,Authorization:"Bearer "+K}})
  .then(function(r){return r.json()}).then(function(j){
    map={};ucList=[];(j||[]).forEach(function(x){map[norm(x.name)]={tab:x.tab,icon:x.icon};
      if(x.tab==="uc"){var mm=String(x.name).match(/\d+/);if(mm)ucList.push({amt:parseInt(mm[0],10),icon:x.icon})}});
    try{sessionStorage.setItem("s7mc",JSON.stringify({t:Date.now(),m:map}))}catch(e){}
    cb()}).catch(function(){map={};cb()});
}
var lastSig="";
function makeBar(grid){
  var bar=document.getElementById("s7-midas-tabs");
  if(bar)return bar;
  bar=document.createElement("div");bar.id="s7-midas-tabs";bar.setAttribute("role","tablist");
  bar.style.cssText="display:flex;gap:6px;overflow-x:auto;margin:6px 0 14px;padding:2px";
  TABS.forEach(function(t){
    var b=document.createElement("button");b.type="button";b.setAttribute("role","tab");b.setAttribute("data-tab",t[0]);b.textContent=t[1];
    b.style.cssText="flex:0 0 auto;padding:8px 11px;border-radius:12px;border:1px solid rgba(255,200,60,.35);background:#14110a;color:#f5d27a;font:700 14px Cairo,sans-serif;cursor:pointer";
    b.addEventListener("click",function(){cur=t[0];busy=false;apply(true)});
    bar.appendChild(b)});
  if(grid&&grid.parentElement)grid.parentElement.insertBefore(bar,grid);
  return bar;
}
function paintTabsNow(){
  var grid=document.querySelector(".product-package-grid");if(!grid)return;
  var bar=makeBar(grid);
  bar.querySelectorAll("button").forEach(function(b){
    var on=b.getAttribute("data-tab")===cur;
    b.setAttribute("aria-selected",on?"true":"false");
    b.style.background=on?"linear-gradient(#ffd966,#e0a82a)":"#14110a";b.style.color=on?"#1a1200":"#f5d27a";
    b.style.display="";
  });
  if(!document.getElementById("s7-skel")){
    var sk=document.createElement("div");sk.id="s7-skel";sk.dir="rtl";
    sk.style.cssText="margin:0 0 12px;padding:14px;border-radius:14px;border:1px dashed rgba(255,200,60,.3);background:#0d1017;color:#cdbd93;font:700 13px Cairo,sans-serif;text-align:center";
    sk.textContent="بنجهّز الباقات…";
    grid.parentElement.insertBefore(sk,grid);
  }
}
function clearSkel(){var sk=document.getElementById("s7-skel");if(sk)sk.remove()}
function apply(force){
  if(busy||!map)return;busy=true;
  try{
    var grid=document.querySelector(".product-package-grid");if(!grid){busy=false;return}
    var sig=cur+"|"+grid.children.length;
    var fc=grid.querySelector(".product-package");
    var artOk=!!(fc&&fc.querySelector("img[data-s7src]")&&fc.querySelector("img").getAttribute("src"));
    if(!force&&sig===lastSig&&document.getElementById("s7-midas-tabs")&&artOk){busy=false;return}
    lastSig=sig;clearSkel();
    var step=grid.parentElement,bar=document.getElementById("s7-midas-tabs"),counts={uc:0,prime:0,feat:0};
    var cards=grid.querySelectorAll(".product-package");
    cards.forEach(function(c){
      var b=c.querySelector("b"),n=norm(b&&b.textContent);
      if(!c.getAttribute("data-s7name"))c.setAttribute("data-s7name",n);else n=c.getAttribute("data-s7name");
      var m=map[n],t=m?m.tab:"uc";var exact=!!m;
      if(!m){var q=n.match(/\d+/);if(q&&ucList.length){var a=parseInt(q[0],10),best=null;ucList.forEach(function(u){if(!best||Math.abs(u.amt-a)<Math.abs(best.amt-a))best=u});if(best)m={tab:"uc",icon:best.icon}}}
      c.setAttribute("data-s7tab",t);counts[t]=(counts[t]||0)+1;
      if(t==="wow"&&!c.querySelector(".s7-wowbadge")){var wb=document.createElement("img");wb.className="s7-wowbadge";wb.src="/7store/img/midas/wow-icon.webp";wb.alt="WOW";wb.width=14;wb.height=14;wb.style.cssText="width:14px;height:14px;vertical-align:-2px;margin-inline-end:4px";var bb=c.querySelector("b");if(bb)bb.insertBefore(wb,bb.firstChild)}
      var bn=n.match(/\+\s*(\d+)\s*بونص/),bonus=bn?parseInt(bn[1],10):0;
      var amt=parseInt(n,10)||0;
      var showIt=(t===cur);
      var want=showIt?"":"none";
      if(c.style.display!==want)c.style.display=want;
      var bonusPct=Math.floor(bonus*100/(parseInt(n,10)||1));
      if(showIt&&t==="uc"&&bonus>0&&bonusPct>0&&!c.querySelector(".s7-bonus")){
        var bd=document.createElement("div");bd.className="s7-bonus";
        bd.style.cssText="display:inline-block;margin:0 auto 2px;background:#c0392b;color:#fff;font:800 10px Cairo,sans-serif;padding:2px 7px;border-radius:6px";
        bd.textContent="بونص +"+bonusPct+"%";
        if(b&&b.parentElement)b.parentElement.insertBefore(bd,b);else c.insertBefore(bd,c.firstChild);
      }
      if(m&&m.icon){
        var art=c.querySelector("img,svg.currency-art");
        if(art&&art.tagName.toLowerCase()==="svg"){
          var im=document.createElement("img");im.className=art.getAttribute("class")||"currency-art";
          im.setAttribute("data-s7src",A(m.icon));im.setAttribute("referrerpolicy","no-referrer");im.loading="lazy";im.decoding="async";im.alt="";
          im.style.cssText="width:100%;max-width:190px;height:auto;object-fit:contain";
          art.replaceWith(im);
        } else if(art&&art.getAttribute("data-s7src")!==A(m.icon)){
          art.setAttribute("data-s7src",A(m.icon));art.setAttribute("referrerpolicy","no-referrer");art.alt="";art.style.objectFit="contain";
        }
      }
      var im2=c.querySelector("img");
      if(im2&&m&&m.icon){
        if(showIt){if(im2.getAttribute("src")!==A(m.icon)){im2.setAttribute("src",A(m.icon))}}
        else if(im2.hasAttribute("src")){im2.removeAttribute("src")}
      }
    });
    if(!bar){bar=makeBar(grid)}
    bar.querySelectorAll("button").forEach(function(b){
      var on=b.getAttribute("data-tab")===cur,n=counts[b.getAttribute("data-tab")]||0;
      b.setAttribute("aria-selected",on?"true":"false");
      b.style.background=on?"linear-gradient(#ffd966,#e0a82a)":"#14110a";b.style.color=on?"#1a1200":"#f5d27a";
      b.style.display=(n>0||b.getAttribute("data-tab")==="uc"||b.getAttribute("data-tab")==="redeem")?"":"none";
    });
    if(cur==="prime")primeUi(grid,cards);
    if(cur==="feat")itemsUi(grid,cards);
    var rd=document.getElementById("s7-redeem");
    if(cur==="redeem"){grid.style.display="none";redeemPanel(grid)}else if(rd){rd.style.display="none";grid.style.display=""}
    clearSkel();
    var pbar=document.getElementById("s7-prime-dur");if(pbar)pbar.style.display=(cur==="prime")?"flex":"none";
    var ibar=document.getElementById("s7-item-chips");if(ibar)ibar.style.display=(cur==="feat")?"flex":"none";
    var inp=document.querySelector('input[inputmode="numeric"],input[name*="player" i],input[id*="player" i]');
    if(inp&&!document.getElementById("s7-id-note")){
      var p=document.createElement("p");p.id="s7-id-note";p.className="small muted";
      p.textContent="راجع الـ ID في اللعبة قبل ما تدفع. الشحن بيتم على نفس الـ ID اللي هتكتبه هنا.";
      var host=inp.closest("label,div")||inp.parentElement;host.parentElement.insertBefore(p,host.nextSibling);
    }
  }catch(e){}
  busy=false;
}

/* ---- PRIME tab: subscription cards with Midasbuy's duration filter ---- */
var DURS=[["week","أسبوع"],["m1","شهر"],["m6","نصف سنوي"],["m12","سنة"],["all","الجميع"]];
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
      var b=document.createElement("button");b.type="button";b.setAttribute("data-dur",d[0]);b.textContent=d[1];
      b.style.cssText="flex:0 0 auto;padding:7px 9px;border-radius:999px;border:1px solid rgba(255,200,60,.35);background:#14110a;color:#f5d27a;font:700 11px Cairo,sans-serif;white-space:nowrap";
      b.addEventListener("click",function(){durCur=d[0];busy=false;apply(true)});
      bar.appendChild(b)});
    grid.parentElement.insertBefore(bar,grid);
  }
  bar.querySelectorAll("button").forEach(function(b){
    var on=b.getAttribute("data-dur")===durCur;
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
var ICHIPS=[["all","الجميع"],["rp","ELITE PASS"],["weekly","حزمة الصفقة الأسبوعية"],["growth","Growthgift"]];
var itemCur="all";
function itemCat(n){
  if(/ELITE PASS/i.test(n))return "rp";
  if(/Weekly Deal/i.test(n))return "weekly";
  return "growth";
}
function itemsUi(grid,cards){
  var bar=document.getElementById("s7-item-chips");
  if(!bar){
    bar=document.createElement("div");bar.id="s7-item-chips";
    bar.style.cssText="display:flex;gap:5px;overflow-x:auto;margin:0 0 12px;padding:0 2px";
    ICHIPS.forEach(function(d){
      var b=document.createElement("button");b.type="button";b.setAttribute("data-ic",d[0]);b.textContent=d[1];
      b.style.cssText="flex:0 0 auto;padding:7px 9px;border-radius:999px;border:1px solid rgba(255,200,60,.35);background:#14110a;color:#f5d27a;font:700 11px Cairo,sans-serif;white-space:nowrap";
      b.addEventListener("click",function(){itemCur=d[0];busy=false;apply(true)});
      bar.appendChild(b)});
    grid.parentElement.insertBefore(bar,grid);
  }
  bar.querySelectorAll("button").forEach(function(b){
    var on=b.getAttribute("data-ic")===itemCur;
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
 "#s7-midas-tabs button{background:#1a1f33!important;color:#cfd6e8!important;border-color:rgba(255,255,255,.08)!important}"+
 "#s7-midas-tabs{position:relative!important;z-index:75!important;background:#0b0f18!important;padding-top:4px!important;padding-bottom:4px!important}"+

 "@media (max-width:640px){body{padding-bottom:calc(158px + env(safe-area-inset-bottom,0px))!important}"+
 "@media (max-width:640px){.bot-fab{bottom:calc(162px + env(safe-area-inset-bottom,0px))!important}}"+
 ".product-mobile-buy{background:#14151b!important;box-shadow:0 -8px 24px #000000a6!important}"+
 ".product-package-grid{padding-bottom:6px!important}"+
 ".s7-wowbadge{width:14px!important;height:14px!important}}";
document.head.appendChild(__css);
function boot(){if(SLUG!=="pubg-mobile")return;paintTabsNow();var pt=0,pi=setInterval(function(){pt++;paintTabsNow();var g2=document.querySelector(".product-package-grid");if(g2&&g2.querySelectorAll(".product-package").length){clearSkel();}if(pt>40)clearInterval(pi)},250);load(function(){apply();clearSkel();new MutationObserver(sched).observe(document.body,{childList:true,subtree:true})})}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",boot);else boot();
})();

/* ---- Player ID check: honest wait screen, lookups done by hand, always skippable ---- */
(function(){
"use strict";
var SLUG=(location.pathname.match(/[\/]g[\/]([a-z0-9-]+)[\/]/)||[])[1]||"pubg-mobile";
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
    document.getElementById("s7-idcheck").firstElementChild.appendChild(c);
    document.getElementById("s7-idc-yes").addEventListener("click",function(){
      api("confirm_player_name",{p_player_id:curPid,p_name:curName}).catch(function(){});
      try{sessionStorage.setItem("s7conf",curPid+"|"+curName)}catch(e){}
      setTitle(L("تم تأكيد الحساب","Account confirmed"));setBody(L("الاسم اللي فوق هو اللي هيوصله الشحن. راجع رقم الطلب في صفحة التتبع.","The name above is the account that will be topped up. Check your order number on the tracking page."));
      c.style.display="none";
    });
    document.getElementById("s7-idc-no").addEventListener("click",function(){
      try{sessionStorage.removeItem("s7conf")}catch(e){}
      var inp=idInput();if(inp){inp.value="";inp.focus()}
      setTitle(L("الـ ID مش صح","That ID is not right"));setBody(L("امسح الـ ID واكتبه تاني من صفحة الحساب في اللعبة. مش هنكمّل طلب على ID مش متأكدين منه.","Clear the ID and type it again from your in-game profile. We cannot take an order against an ID you have not confirmed."));
      c.style.display="none";
    });
  }
  c.style.display="flex";
}
function run(){
  var inp=idInput(),pid=inp?String(inp.value||"").replace(/\D/g,""):"";
  if(pid.length<6||pid.length>12){box();setTitle("اكتب الـ ID الأول");setBody("الـ ID بتاع اللاعب مطلوب عشان نقدر نتأكد من الحساب. اكتبه في خانة آي دي اللاعب فوق.");return}
  curPid=pid;
  box();setTitle("بنتأكد من الـ ID…");setBody("لحظة واحدة، بنشوف اسم الحساب اللي بيخص الـ ID اللي كتبته. ممكن ياخد لحد ٣٠ ثانية.");
  api("player_name_lookup_game",{p_game:SLUG,p_player_id:pid}).then(function(nm){if(nm){setTitle(L("الـ ID اتأكد","ID verified"));showName(nm)}}).catch(function(){});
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
      if(tries>=6){clearInterval(t);setTitle(L("هنراجع الـ ID قبل الشحن","We will check the ID before we top up"));setBody(L("الـ ID ده جديد علينا، فمش عندنا اسمه دلوقتي. الشحن مش هيتنفّذ غير بعد ما نتأكد من الاسم، والاسم هيظهر في صفحة تتبع الطلب.","This is a new ID for us, so we do not have its name yet. Nothing is topped up until we confirm the name, and the name will appear on your order tracking page."))}
    },1000);
  }).catch(function(){setTitle("مش قادرين نتأكد دلوقتي");setBody("هنراجع الـ ID قبل ما نشحن. كمّل عادي.")});
}
function mount(){
  var inp=idInput();if(!inp)return;
  inline();
  try{
    if(!document.getElementById("s7-idcheck-btn")){
      var host=inp.closest("label,div")||inp.parentElement;
      var b=document.createElement("button");b.id="s7-idcheck-btn";b.type="button";
      b.textContent="تحقق من الـ ID";b.style.cssText="display:none";
      b.addEventListener("click",run);
      (host.parentElement||host).insertBefore(b,host.nextSibling);
    }
  }catch(err){}
  var pre=String(inp.value||"").replace(/[^0-9]/g,"");
  if(pre.length>=6&&pre.length<=12&&pre!==lastPid){lastPid=pre;inlCheck(pre)}
}

/* ---- inline auto-lookup: the name is printed under the field as he types, no button needed ---- */
var inlTimer=null,lastPid="";
function inline(){
  var e=document.getElementById("s7-idc-inline");
  if(e)return e;
  var inp=idInput();if(!inp)return null;
  var host=inp.closest("label,div")||inp.parentElement;
  e=document.createElement("div");e.id="s7-idc-inline";e.dir="rtl";
  e.style.cssText="margin:8px 0 0;padding:10px 12px;border-radius:12px;border:1px solid rgba(255,200,60,.35);background:#14110a;color:#f5d27a;font:700 13px Cairo,sans-serif;line-height:1.8;display:none";
  try{inp.parentNode.insertBefore(e,inp.nextSibling)}catch(err){try{(host.parentElement||host.parentNode||document.body).insertBefore(e,host.nextSibling)}catch(e2){try{inp.parentNode.appendChild(e)}catch(e3){return null}}}
  return e;
}
function inlText(txt,color){
  var e=inline();if(!e)return;
  e.style.display="block";e.innerHTML="";
  var d=document.createElement("span");d.style.color=color||"#cdbd93";d.textContent=txt;e.appendChild(d);
}
function inlFound(pid,name){
  if(SLUG!=="pubg-mobile"){inlUnknown();return}
  var e=inline();if(!e)return;
  curPid=pid;curName=name;e.setAttribute("data-state","found");
  e.style.display="block";e.innerHTML="";
  var line=document.createElement("div");line.style.color="#8ff0ad";
  line.appendChild(document.createTextNode(L("اسم الحساب في اللعبة: ","In-game name: ")));
  var b=document.createElement("b");b.style.fontSize="15px";b.textContent=name;line.appendChild(b);
  e.appendChild(line);
  var row=document.createElement("div");row.style.cssText="display:flex;gap:8px;margin-top:8px";
  var yes=document.createElement("button");yes.type="button";yes.textContent=L("أيوه، ده حسابي","Yes, that is mine");
  yes.style.cssText="flex:1;padding:10px;border-radius:11px;border:0;background:linear-gradient(#6fe08b,#2f9d55);color:#06210f;font:800 13px Cairo,sans-serif";
  var no=document.createElement("button");no.type="button";no.textContent=L("مش حسابي","Not mine");
  no.style.cssText="flex:1;padding:10px;border-radius:11px;border:1px solid #7d2f2f;background:#1a0f0f;color:#ff9b9b;font:800 13px Cairo,sans-serif";
  yes.addEventListener("click",function(){
    api("confirm_player_name",{p_player_id:pid,p_name:name}).catch(function(){});
    try{sessionStorage.setItem("s7conf",pid+"|"+name)}catch(err){}
    e.innerHTML="";
    var ok=document.createElement("div");ok.style.color="#8ff0ad";
    ok.appendChild(document.createTextNode(L("تم تأكيد الحساب: ","Account confirmed: ")));
    var bb=document.createElement("b");bb.textContent=name;ok.appendChild(bb);e.appendChild(ok);
    e.setAttribute("data-state","confirmed");
  });
  no.addEventListener("click",function(){
    try{sessionStorage.removeItem("s7conf")}catch(err){}
    var inp=idInput();if(inp){inp.value="";inp.focus()}
    e.style.display="none";e.removeAttribute("data-state");lastPid="";
  });
  row.appendChild(yes);row.appendChild(no);e.appendChild(row);
}
function inlUnknown(){
  var e=inline();if(!e)return;
  e.setAttribute("data-state","unknown");
  inlText(L("الـ ID ده جديد علينا، فمش عندنا اسمه دلوقتي. هنراجع الـ ID قبل الشحن، والاسم هيظهر في صفحة تتبع الطلب.","This ID is new to us, so we do not have its name yet. We will check it before topping up, and the name will appear on your tracking page."),"#cdbd93");
}
function inlCheck(pid){
  if(SLUG!=="pubg-mobile"){inlUnknown();return}
  var e=inline();if(!e)return;
  if(pid===lastPid&&e.getAttribute("data-state")==="found")return;
  lastPid=pid;curPid=pid;
  e.setAttribute("data-state","checking");
  inlText(L("بنتأكد من الآي دي…","Checking the ID…"),"#cdbd93");
  if(SLUG!=="pubg-mobile"){inlUnknown();return}
  api("player_name_lookup",{p_player_id:pid}).then(function(nm){
    if(pid!==lastPid)return;
    if(nm){inlFound(pid,nm);return}
    if(SLUG!=="pubg-mobile"){inlUnknown();return}
    var tries=0;
    api("id_check_request",{p_player:pid}).then(function(j){
      if(!j||!j.id){if(pid===lastPid)inlUnknown();return}
      var t=setInterval(function(){
        tries++;
        api("id_check_status",{p_id:j.id}).then(function(st){
          if(!st)return;
          if(st.status==="found"&&st.name){clearInterval(t);if(pid===lastPid)inlFound(pid,st.name);return}
          if(st.status==="notfound"){clearInterval(t);if(pid===lastPid)inlUnknown();return}
        }).catch(function(){});
        if(tries>=6){clearInterval(t);if(pid===lastPid)inlUnknown()}
      },1000);
    }).catch(function(){if(pid===lastPid)inlUnknown()});
  }).catch(function(){if(pid===lastPid)inlUnknown()});
}
document.addEventListener("input",function(ev){
  var t=ev.target;if(!t||t.tagName!=="INPUT")return;
  var key=(t.id+" "+(t.name||"")+" "+(t.getAttribute("placeholder")||"")).toLowerCase();
  if(key.indexOf("player")<0&&t!==idInput())return;
  var pid=String(t.value||"").replace(/[^0-9]/g,"");
  window.__s7dbg={n:((window.__s7dbg&&window.__s7dbg.n)||0)+1,last:pid,slug:SLUG};
  clearTimeout(inlTimer);
  if(pid.length<6||pid.length>12){var e=document.getElementById("s7-idc-inline");if(e){e.style.display="none";e.removeAttribute("data-state")}lastPid="";return}
  inlTimer=setTimeout(function(){inlCheck(pid)},800);
},true);
var t2=null;
new MutationObserver(function(){clearTimeout(t2);t2=setTimeout(mount,300)}).observe(document.documentElement,{childList:true,subtree:true});
if(document.readyState!=="loading")mount();else document.addEventListener("DOMContentLoaded",mount);
document.addEventListener("focusin",function(){setTimeout(mount,60)});
document.addEventListener("click",function(){setTimeout(mount,120)});
var __mt=0;var __mi=setInterval(function(){__mt++;mount();if(__mt>25)clearInterval(__mi)},1200);
})();

/* ---- Midasbuy name-check shortcut: a link, not a scrape.
 * Midasbuy's own shop resolves a PUBG id to its in-game name in the browser, but
 * only through their client (encrypted payload + ctoken), so our server cannot call
 * it. This opens their official page in a new tab and copies the typed id, so the
 * customer can see their own name there in one paste. Nothing here claims that
 * 7 Store checked the id itself. ---- */
(function(){
"use strict";
var SLUG=(location.pathname.match(/[\/]g[\/]([a-z0-9-]+)[\/]/)||[])[1]||"";
if(SLUG!=="pubg-mobile")return;
var MIDAS="https://www.midasbuy.com/midasbuy/eg/buy/pubgm";
function isEN(){try{var d=document.documentElement;return d.classList.contains("sv-en")||d.getAttribute("lang")==="en"}catch(e){return false}}
function L(a,e){return isEN()?e:a}
function idInput(){return document.querySelector('input[inputmode="numeric"],input[name*="player" i],input[id*="player" i]')}
function digits(){var i=idInput();return i?String(i.value||"").replace(/\D/g,""):""}
function copy(t){
  try{if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(t).catch(function(){});return true}}catch(e){}
  try{var a=document.createElement("textarea");a.value=t;a.style.cssText="position:fixed;top:0;left:0;opacity:0";document.body.appendChild(a);a.select();document.execCommand("copy");a.remove();return true}catch(e){}
  return false;
}
function note(msg){var n=document.getElementById("s7-mb-note");if(n)n.textContent=msg}
function open(){
  var pid=digits();
  try{window.open(MIDAS,"_blank","noopener")}catch(e){try{location.href=MIDAS}catch(e2){}}
  if(pid&&copy(pid))note(L("الـ ID "+pid+" اتنسخ — الصقه في خانة معرف اللاعب عندهم.","ID "+pid+" copied - paste it into their player-ID box."));
  else if(pid)note(L("انسخ الـ ID "+pid+" والصقه في خانة معرف اللاعب عندهم.","Copy ID "+pid+" and paste it into their player-ID box."));
  else note(L("اكتب الـ ID فوق الأول، وبعدين انسخه والصقه في خانة معرف اللاعب عندهم.","Type your ID above first, then paste it into their player-ID box."));
}
function mount(){
  var inp=idInput();if(!inp)return;
  var old=document.getElementById("s7-mb");
  if(old&&document.body.contains(old))return;
  var host=inp.closest("label")||inp.parentElement;if(!host)return;
  var w=document.createElement("div");w.id="s7-mb";w.dir="rtl";
  w.style.cssText="margin:8px 0 0;padding:0;font-family:Cairo,sans-serif;text-align:right";
  var b=document.createElement("button");b.type="button";b.id="s7-mb-btn";
  b.textContent=L("اتأكد من اسم حسابك على Midasbuy ↗","Check your name on Midasbuy ↗");
  b.style.cssText="width:100%;padding:11px 12px;border-radius:12px;border:1px solid rgba(255,200,60,.45);background:#14110a;color:#f5d27a;font:800 13px Cairo,sans-serif;cursor:pointer";
  b.addEventListener("click",open);
  var n=document.createElement("div");n.id="s7-mb-note";
  n.style.cssText="display:block;margin-top:6px;font:400 12px Cairo,sans-serif;line-height:1.7;color:#8d8570";
  n.textContent=L("هيفتح موقع Midasbuy الرسمي في تاب جديد، وبننسخ لك الـ ID لو مكتوب فوق — الصقه في خانة معرف اللاعب هناك وشوف اسمك. الموقع ده مش بيتحقق من الـ ID بنفسه؛ التأكيد بيحصل على صفحتهم.","This opens the official Midasbuy page in a new tab and copies your ID if it is typed above - paste it into their player-ID box to see your name. Our site does not verify the ID itself; that check happens on their page.");
  w.appendChild(b);w.appendChild(n);
  try{(host.parentElement||host).insertBefore(w,host.nextSibling)}catch(e){try{host.appendChild(w)}catch(e2){return}}
}
var t=null;
new MutationObserver(function(){clearTimeout(t);t=setTimeout(mount,300)}).observe(document.documentElement,{childList:true,subtree:true});
if(document.readyState!=="loading")mount();else document.addEventListener("DOMContentLoaded",mount);
var k=0,ki=setInterval(function(){k++;mount();if(k>25)clearInterval(ki)},1200);
})();
