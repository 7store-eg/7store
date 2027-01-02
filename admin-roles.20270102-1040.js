/* ---- admin roles: by email or by phone ----
   The admin panel's security gate (s7admin.js) lets in an allowlisted admin and
   sends a code to the channel that admin can actually receive on: the email in
   public.admins, or the phone's own Telegram chat for a phone-only account.
   This card manages both lists from /admin/users. Runs on every admin entry
   point and on client-side navigation. */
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
function errText(r){
  var d=r&&r.data;
  var m=(d&&(d.message||d.hint||d.details))||"";
  if(!m)return "مش قادرين ننفذ الطلب. جرب تاني.";
  return m;
}
function line(label,removeFn){
  var row=el("div","display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 0;border-top:1px solid #24304a");
  row.appendChild(el("span","font-size:13px;direction:ltr;text-align:left;word-break:break-all",label));
  var b=el("button","border:1px solid #24304a;background:transparent;color:#f87171;border-radius:10px;padding:6px 10px;font-size:12.5px;cursor:pointer","شيل");
  b.type="button";
  b.onclick=function(){
    if(!confirm("تشيل صلاحية الأدمن من "+label+"؟"))return;
    b.disabled=true;msg("بنشيل…");
    removeFn().then(function(r){
      b.disabled=false;
      if(!r.ok){msg(errText(r),"#f87171");return}
      msg("اتشالت. مش هيقدر يفتح اللوحة تاني.","#7dd3a0");
      load();
    }).catch(function(){b.disabled=false;msg("مشكلة في الاتصال. جرب تاني.","#f87171")});
  };
  row.appendChild(b);
  return row;
}
function renderList(data){
  var box=document.getElementById("s7ae-list");
  if(!box)return;
  box.textContent="";
  var emails=(data&&data.emails)||[],phones=(data&&data.phones)||[];
  if(!emails.length&&!phones.length){box.appendChild(el("p","margin:6px 0 0;font-size:13px;color:#9fb0cc","مفيش أدمن مضاف لسه."));return}
  emails.forEach(function(e){
    box.appendChild(line(e,function(){return rpc("admin_remove_email",{p_email:e})}));
  });
  phones.forEach(function(p){
    var t=(p.name?p.name+" — ":"")+p.phone+" (تليجرام)";
    box.appendChild(line(t,function(){return rpc("admin_remove_phone",{p_phone:p.phone})}));
  });
}
function load(){
  rpc("admin_list",{}).then(function(r){
    if(r.ok&&r.data&&!Array.isArray(r.data)){renderList(r.data);return}
    renderList(null);
  }).catch(function(){renderList(null)});
}
function field(placeholder,type,mode){
  var i=el("input","flex:1;min-width:0;height:42px;border-radius:12px;border:1px solid #2a3852;background:#0b1220;color:#e8eefc;padding:0 12px;font-size:14px;direction:ltr;text-align:left");
  i.type=type;i.setAttribute("inputmode",mode);i.setAttribute("autocomplete","off");i.setAttribute("placeholder",placeholder);
  return i;
}
function goldBtn(text){
  var b=el("button","height:42px;padding:0 16px;border-radius:12px;border:0;background:#d4af37;color:#111;font-weight:800;font-size:14px;cursor:pointer;white-space:nowrap",text);
  b.type="button";
  return b;
}
function build(){
  var wrap=document.createElement("div");
  wrap.id="s7-admin-emails";
  wrap.className="card";
  wrap.style.cssText="margin:0 0 14px";
  wrap.appendChild(el("h3","margin:0 0 6px;font-size:15px","إضافة أدمن"));
  wrap.appendChild(el("p","margin:0 0 10px;font-size:12.5px;line-height:1.7;color:#9fb0cc","الإيميل هنا شغال بس لو الشخص بيدخل المتجر بنفس الإيميل ده. والعميل اللي بيدخل برقم موبايل، ضيفه من خانة الرقم، ولازم يكون عامل Start في @store7_eg_bot الأول عشان كود الأمان يوصله على تليجرام."));

  var rowE=el("div","display:flex;gap:8px;align-items:center");
  var inE=field("name@example.com","email","email");
  var bE=goldBtn("ضيف بالإيميل");
  function addEmail(){
    var v=(inE.value||"").trim();
    if(!/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(v)){msg("اكتب إيميل صحيح.","#f87171");return}
    bE.disabled=true;msg("بنضيف…");
    rpc("admin_add_email",{p_email:v}).then(function(r){
      bE.disabled=false;
      if(!r.ok){msg(errText(r),"#f87171");return}
      inE.value="";
      msg("تمام. "+v+" بقى أدمن — بشرط إنه بيدخل المتجر بنفس الإيميل ده. لو بيدخل برقم موبايل، ضيفه من خانة الرقم تحت.","#7dd3a0");
      load();
    }).catch(function(){bE.disabled=false;msg("مشكلة في الاتصال. جرب تاني.","#f87171")});
  }
  bE.onclick=addEmail;
  inE.addEventListener("keydown",function(e){if(e.key==="Enter"){e.preventDefault();addEmail()}});
  rowE.appendChild(inE);rowE.appendChild(bE);
  wrap.appendChild(rowE);

  var rowP=el("div","display:flex;gap:8px;align-items:center;margin-top:8px");
  var inP=field("01xxxxxxxxx","tel","tel");
  var bP=goldBtn("ضيف بالموبايل");
  function addPhone(){
    var v=(inP.value||"").replace(/[^0-9]/g,"");
    if(v.length<10){msg("اكتب رقم موبايل صح.","#f87171");return}
    bP.disabled=true;msg("بندور على الحساب…");
    rpc("admin_add_phone",{p_phone:v}).then(function(r){
      bP.disabled=false;
      if(!r.ok){msg(errText(r),"#f87171");return}
      inP.value="";
      msg("تمام. "+((r.data&&r.data.name)||v)+" بقى أدمن — الكود هيوصله على تليجرام.","#7dd3a0");
      load();
    }).catch(function(){bP.disabled=false;msg("مشكلة في الاتصال. جرب تاني.","#f87171")});
  }
  bP.onclick=addPhone;
  inP.addEventListener("keydown",function(e){if(e.key==="Enter"){e.preventDefault();addPhone()}});
  rowP.appendChild(inP);rowP.appendChild(bP);
  wrap.appendChild(rowP);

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
