/* ---- admin roles by email ----
   The admin panel's email-code gate (s7admin.js) only lets in an email that is in
   public.admins, because that is the address the security code is sent to. This
   card adds/removes those addresses from /admin/users, so a person can be made
   admin before they have an account, or when their account only has a phone.
   Runs on every admin entry point and on client-side navigation. */
(function(){
"use strict";
var U="https://sqwwcgvtpbmhsksyrtol.supabase.co",K="sb_publishable_zg1pd7on5tF3nU_rcrrZLA_uqDp_1oZ",B="/7store/";
function inUsers(){
  var p=location.pathname.replace(/\/+$/,"");
  return p===B.replace(/\/+$/,"")+"/admin/users"||p==="/admin/users";
}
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
  var t=tok(),h={apikey:K,"Content-Type":"application/json"};
  if(t)h.Authorization="Bearer "+t;
  return fetch(U+"/rest/v1/rpc/"+name,{method:"POST",headers:h,body:JSON.stringify(body||{})}).then(function(r){
    return r.text().then(function(x){var j=null;try{j=JSON.parse(x)}catch(e){};return {ok:r.ok,data:j}});
  });
}
function el(tag,style,text){var e=document.createElement(tag);if(style)e.style.cssText=style;if(text!=null)e.textContent=text;return e}
function msg(text,color){
  var m=document.getElementById("s7ae-msg");
  if(!m)return;
  m.textContent=text||"";
  m.style.color=color||"#9fb0cc";
}
function renderList(rows){
  var box=document.getElementById("s7ae-list");
  if(!box)return;
  box.textContent="";
  if(!rows||!rows.length){box.appendChild(el("p","margin:6px 0 0;font-size:13px;color:#9fb0cc","مفيش أدمن بالإيميل لسه."));return}
  rows.forEach(function(row){
    var line=el("div","display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 0;border-top:1px solid #24304a");
    line.appendChild(el("span","font-size:13px;direction:ltr;text-align:left;word-break:break-all",row.email));
    var b=el("button","border:1px solid #24304a;background:transparent;color:#f87171;border-radius:10px;padding:6px 10px;font-size:12.5px;cursor:pointer","شيل");
    b.type="button";
    b.onclick=function(){
      if(!confirm("تشيل صلاحية الأدمن من "+row.email+"؟"))return;
      b.disabled=true;msg("بنشيل…");
      rpc("admin_remove_email",{p_email:row.email}).then(function(r){
        b.disabled=false;
        if(!r.ok){msg(errText(r),"#f87171");return}
        msg("اتشالت. مش هيقدر يفتح اللوحة تاني.","#7dd3a0");
        load();
      }).catch(function(){b.disabled=false;msg("مشكلة في الاتصال. جرب تاني.","#f87171")});
    };
    line.appendChild(b);
    box.appendChild(line);
  });
}
function errText(r){
  var d=r&&r.data;
  var m=(d&&(d.message||d.hint||d.details))||"";
  if(!m)return "مش قادرين ننفذ الطلب. جرب تاني.";
  return m;
}
function load(){
  rpc("admin_list",{}).then(function(r){
    if(r.ok&&Array.isArray(r.data)){renderList(r.data);return}
    renderList([]);
  }).catch(function(){renderList([])});
}
function build(){
  var wrap=document.createElement("div");
  wrap.id="s7-admin-emails";
  wrap.className="card";
  wrap.style.cssText="margin:0 0 14px";
  wrap.appendChild(el("h3","margin:0 0 6px;font-size:15px","الأدمن بالإيميل"));
  wrap.appendChild(el("p","margin:0 0 10px;font-size:12.5px;line-height:1.7;color:#9fb0cc","الأدمن بيدخل بإيميله ويستلم كود أمان على نفس الإيميل. الحساب اللي متسجل برقم موبايل بس مش بيستلم الكود، فسجّله بإيميله هنا الأول — يقدر يبقى أدمن بعد كده لما يدخل بإيميله."));
  var row=el("div","display:flex;gap:8px;align-items:center");
  var inp=el("input","flex:1;min-width:0;height:42px;border-radius:12px;border:1px solid #2a3852;background:#0b1220;color:#e8eefc;padding:0 12px;font-size:14px;direction:ltr;text-align:left");
  inp.id="s7ae-email";inp.type="email";inp.setAttribute("inputmode","email");inp.setAttribute("autocomplete","off");inp.setAttribute("placeholder","name@example.com");
  var btn=el("button","height:42px;padding:0 16px;border-radius:12px;border:0;background:#d4af37;color:#111;font-weight:800;font-size:14px;cursor:pointer;white-space:nowrap","ضيف أدمن");
  btn.type="button";
  function add(){
    var v=(inp.value||"").trim();
    if(!/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(v)){msg("اكتب إيميل صحيح.","#f87171");return}
    btn.disabled=true;msg("بنضيف…");
    rpc("admin_add_email",{p_email:v}).then(function(r){
      btn.disabled=false;
      if(!r.ok){msg(errText(r),"#f87171");return}
      inp.value="";
      msg("تمام. "+v+" بقى أدمن — يدخل بإيميله ويستلم الكود.","#7dd3a0");
      load();
    }).catch(function(){btn.disabled=false;msg("مشكلة في الاتصال. جرب تاني.","#f87171")});
  }
  btn.onclick=add;
  inp.addEventListener("keydown",function(e){if(e.key==="Enter"){e.preventDefault();add()}});
  row.appendChild(inp);row.appendChild(btn);
  wrap.appendChild(row);
  var m=el("p","margin:8px 0 0;font-size:12.5px;min-height:16px;color:#9fb0cc","");
  m.id="s7ae-msg";
  wrap.appendChild(m);
  var list=el("div","margin-top:6px");
  list.id="s7ae-list";
  wrap.appendChild(list);
  return wrap;
}
function place(){
  var old=document.getElementById("s7-admin-emails");
  if(!inUsers()){if(old&&old.parentNode)old.parentNode.removeChild(old);return}
  var head=document.querySelector(".admin-shell .admin-head")||document.querySelector(".admin-head");
  if(!head||!head.parentNode)return;
  if(old&&old.isConnected){
    if(old.previousElementSibling===head)return;
    old.parentNode.removeChild(old);
  }
  var card=build();
  head.parentNode.insertBefore(card,head.nextSibling);
  load();
}
(function hook(){
  function later(){setTimeout(place,150)}
  try{
    var ps=history.pushState,rs=history.replaceState;
    history.pushState=function(){var r=ps.apply(this,arguments);later();return r};
    history.replaceState=function(){var r=rs.apply(this,arguments);later();return r};
  }catch(e){}
  window.addEventListener("popstate",later);
  window.addEventListener("hashchange",later);
  try{new MutationObserver(function(){if(inUsers()&&!document.getElementById("s7-admin-emails"))later()}).observe(document.documentElement,{childList:true,subtree:true})}catch(e){}
})();
setTimeout(place,1200);
setTimeout(place,2600);
})();
