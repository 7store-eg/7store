/* ---- admin item management: delete / hide / restore, with a trash view ----
   Injected on the admin pages. Shows a small button on the left edge that opens a panel
   listing games, packages and coupons with a delete action, plus everything currently in
   the trash with the admin who deleted it and when. */
(function(){
"use strict";
var U="https://sqwwcgvtpbmhsksyrtol.supabase.co",K="sb_publishable_zg1pd7on5tF3nU_rcrrZLA_uqDp_1oZ";
if(location.pathname.indexOf("/admin")<0)return;
if(document.getElementById("s7trash-fab"))return;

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
function rpc(name,body){
  return fetch(U+"/rest/v1/rpc/"+name,{method:"POST",
    headers:{apikey:K,Authorization:"Bearer "+tok(),"Content-Type":"application/json"},
    body:JSON.stringify(body||{})}).then(function(r){
      return r.text().then(function(x){
        var j=null;try{j=JSON.parse(x)}catch(e){}
        if(!r.ok)throw new Error((j&&(j.message||j.hint))||("HTTP "+r.status));
        return j;
      });
    });
}
function el(tag,style,text){
  var e=document.createElement(tag);
  if(style)e.style.cssText=style;
  if(text!=null)e.textContent=text;
  return e;
}
function when(iso){
  if(!iso)return "";
  try{return new Date(iso).toLocaleString("ar-EG",{day:"2-digit",month:"2-digit",year:"numeric",hour:"2-digit",minute:"2-digit"})}catch(e){return iso}
}
function kindName(k){return k==="game"?"لعبة":k==="package"?"باقة":"كوبون"}

var TABS=[["game","الألعاب"],["package","الباقات"],["coupon","الكوبونات"],["trash","المحذوفات"]];
var current="game", panel=null, listBox=null, searchBox=null, tabsBox=null, msgBox=null, cache={};

function fab(){
  var b=el("button","position:fixed;left:10px;bottom:96px;z-index:99998;border:0;border-radius:999px;padding:10px 14px;background:#0b1b33;color:#fff;font:700 13px system-ui;box-shadow:0 6px 18px rgba(0,0,0,.35);cursor:pointer","إدارة العناصر");
  b.id="s7trash-fab";
  b.onclick=open;
  document.body.appendChild(b);
}

function open(){
  if(panel){panel.style.display="block";load();return}
  panel=el("div","position:fixed;inset:0;z-index:99999;background:rgba(6,10,20,.72);display:block");
  panel.onclick=function(e){if(e.target===panel)panel.style.display="none"};
  var box=el("div","position:absolute;top:0;left:0;bottom:0;width:min(460px,96vw);background:#0f172a;border-right:1px solid #24304a;color:#e8eefc;display:flex;flex-direction:column;font-family:inherit");
  var head=el("div","padding:14px 14px 8px;border-bottom:1px solid #1d2942");
  head.appendChild(el("div","font-weight:800;font-size:17px","إدارة العناصر"));
  head.appendChild(el("div","color:#8fa3c4;font-size:12px;margin-top:4px","الحذف بيشيل العنصر من المتجر واللوحة. لو عليه أوردرات بيفضل في المحذوفات وينفع ترجّعه، ولو عمره ما اتباع بيتحذف نهائيًا."));
  var close=el("button","position:absolute;top:10px;left:10px;background:transparent;border:0;color:#9fb0cc;font-size:22px;cursor:pointer","×");
  close.onclick=function(){panel.style.display="none"};
  head.appendChild(close);
  box.appendChild(head);

  tabsBox=el("div","display:flex;gap:6px;padding:10px 12px;flex-wrap:wrap");
  TABS.forEach(function(t){
    var b=el("button","border:1px solid #24304a;background:#131e33;color:#cfe0ff;border-radius:999px;padding:6px 12px;font:700 12px system-ui;cursor:pointer",t[1]);
    b.dataset.kind=t[0];
    b.onclick=function(){current=t[0];load()};
    tabsBox.appendChild(b);
  });
  box.appendChild(tabsBox);

  searchBox=el("input","margin:0 12px 8px;padding:9px 12px;border-radius:10px;border:1px solid #24304a;background:#0b1220;color:#e8eefc;font-size:13px");
  searchBox.placeholder="ابحث بالاسم…";
  searchBox.oninput=function(){render()};
  box.appendChild(searchBox);

  msgBox=el("div","padding:0 14px;font-size:12px;color:#8fa3c4;min-height:16px");
  box.appendChild(msgBox);

  listBox=el("div","flex:1;overflow:auto;padding:8px 12px 20px");
  box.appendChild(listBox);
  panel.appendChild(box);
  document.body.appendChild(panel);
  load();
}

function load(){
  var kind=current;
  Array.prototype.forEach.call(tabsBox.children,function(b){
    b.style.background=(b.dataset.kind===kind)?"#d4af37":"#131e33";
    b.style.color=(b.dataset.kind===kind)?"#111":"#cfe0ff";
  });
  searchBox.style.display=(kind==="trash")?"none":"block";
  msgBox.textContent="بنحمّل…";
  var call=(kind==="trash")?rpc("admin_trash"):rpc("admin_items",{p_kind:kind});
  call.then(function(rows){
    cache[kind]=rows||[];
    msgBox.textContent=(cache[kind].length?(cache[kind].length+" عنصر"):"مفيش حاجة هنا");
    render();
  }).catch(function(e){
    msgBox.textContent="مقدرناش نحمّل: "+e.message;
    listBox.innerHTML="";
  });
}

function render(){
  var kind=current,rows=cache[kind]||[],q=(searchBox.value||"").trim().toLowerCase();
  listBox.innerHTML="";
  rows.forEach(function(it){
    if(q&&(it.label||"").toLowerCase().indexOf(q)<0)return;
    var row=el("div","display:flex;align-items:center;gap:10px;padding:10px;border:1px solid #1d2942;border-radius:12px;margin-bottom:8px;background:#111c30");
    var info=el("div","flex:1;min-width:0");
    info.appendChild(el("div","font-weight:700;font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis",it.label||""));
    var meta;
    if(kind==="trash"){
      meta="اتحذف "+when(it.deleted_at)+(it.deleted_by?(" • "+it.deleted_by):"")+(it.orders?(" • عليه "+it.orders+" أوردر"):"");
    }else{
      meta=(it.orders?("عليه "+it.orders+" أوردر • هيتشال من المتجر"):"مفيش أوردرات • هيتحذف نهائيًا");
    }
    info.appendChild(el("div","color:#8fa3c4;font-size:11.5px;margin-top:3px",meta));
    row.appendChild(info);

    if(kind==="trash"){
      var rb=el("button","border:0;border-radius:10px;padding:8px 12px;background:#1f7a4d;color:#fff;font:700 12px system-ui;cursor:pointer","استعادة");
      rb.onclick=function(){act("admin_item_restore",it,"استعادة");};
      row.appendChild(rb);
    }else{
      var db=el("button","border:0;border-radius:10px;padding:8px 12px;background:#7a1f2b;color:#fff;font:700 12px system-ui;cursor:pointer","حذف");
      db.onclick=function(){confirmDelete(it);};
      row.appendChild(db);
    }
    listBox.appendChild(row);
  });
}

function confirmDelete(it){
  var hasOrders=(it.orders||0)>0;
  var overlay=el("div","position:fixed;inset:0;z-index:100001;background:rgba(6,10,20,.8);display:grid;place-items:center;padding:20px");
  var box=el("div","max-width:420px;width:100%;background:#0f172a;border:1px solid #24304a;border-radius:16px;padding:18px;color:#e8eefc");
  box.appendChild(el("div","font-weight:800;font-size:16px;margin-bottom:8px","تأكيد حذف "+kindName(it.kind||current)));
  box.appendChild(el("div","font-size:14px;margin-bottom:6px;font-weight:700",it.label||""));
  box.appendChild(el("div","font-size:13px;color:#9fb0cc;margin-bottom:14px",
    hasOrders
      ? ("عليه "+it.orders+" أوردر. مش هيتحذف نهائيًا: هيتشال من المتجر ومن اللوحة، وهيفضل في المحذوفات وتقدر ترجّعه في أي وقت. الأوردرات القديمة مش هتتأثر.")
      : "عمره ما اتباع، فمفيش أوردرات مرتبطة بيه. هيتحذف نهائيًا ومش هينفع ترجّعه."));
  var row=el("div","display:flex;gap:8px;justify-content:flex-end");
  var cancel=el("button","border:1px solid #24304a;background:transparent;color:#cfe0ff;border-radius:10px;padding:10px 14px;font:700 13px system-ui;cursor:pointer","إلغاء");
  cancel.onclick=function(){document.body.removeChild(overlay)};
  var ok=el("button","border:0;border-radius:10px;padding:10px 14px;background:"+(hasOrders?"#b4691f":"#7a1f2b")+";color:#fff;font:700 13px system-ui;cursor:pointer",hasOrders?"أيوة، شيله من المتجر":"أيوة، احذفه نهائيًا");
  ok.onclick=function(){
    document.body.removeChild(overlay);
    act("admin_item_delete",it,"حذف");
  };
  row.appendChild(cancel);row.appendChild(ok);
  box.appendChild(row);
  overlay.appendChild(box);
  document.body.appendChild(overlay);
}

function act(fn,it,label){
  msgBox.textContent="بننفّذ…";
  rpc(fn,{p_kind:it.kind||current,p_id:it.id}).then(function(res){
    var t=label+" تم";
    if(fn==="admin_item_delete"&&res&&res.action==="hidden")t="اتشال من المتجر وحُفظ في المحذوفات";
    if(fn==="admin_item_delete"&&res&&res.action==="deleted")t="اتحذف نهائيًا";
    if(fn==="admin_item_restore")t="رجّعناه";
    msgBox.textContent=t;
    load();
  }).catch(function(e){
    msgBox.textContent="فشل: "+e.message;
  });
}

rpc("admin_items",{p_kind:"game"}).then(function(){fab()}).catch(function(){});
})();
