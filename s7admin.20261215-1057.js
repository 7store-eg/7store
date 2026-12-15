/* ---- admin second step: one-time code sent by Telegram ----
   Works on every admin entry point: /admin/ , /admin/<section>/ , and client-side
   navigation from the store menu into the panel (no page reload). */
(function(){
"use strict";
var U="https://sqwwcgvtpbmhsksyrtol.supabase.co",K="sb_publishable_zg1pd7on5tF3nU_rcrrZLA_uqDp_1oZ",B="/7store/";
function inAdmin(){
  var p=location.pathname;
  return p.indexOf(B+"admin")===0||p.indexOf("/admin")===0;
}
if(document.getElementById("s7admin-gate"))return;
var tag=document.createElement("meta");tag.id="s7admin-gate";document.head.appendChild(tag);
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
function post(path,body,accessToken){
  var h={apikey:K,"Content-Type":"application/json"};
  if(accessToken)h.Authorization="Bearer "+accessToken;
  return fetch(U+path,{method:"POST",headers:h,body:JSON.stringify(body||{})}).then(function(r){
    return r.text().then(function(x){var j=null;try{j=JSON.parse(x)}catch(e){};return {ok:r.ok,data:j,text:x}});
  });
}
function rpc(name,body,t){return post("/rest/v1/rpc/"+name,body,t||tok())}
function el(tag,style,text){var e=document.createElement(tag);if(style)e.style.cssText=style;if(text)e.textContent=text;return e}
function closeGate(){var d=document.getElementById("s7otp");if(d&&d.parentNode)d.parentNode.removeChild(d)}
function build(){
  var d=el("div","position:fixed;inset:0;background:rgba(6,10,20,.94);z-index:100000;display:grid;place-items:center;padding:20px");
  d.id="s7otp";
  var box=el("div","max-width:430px;width:100%;background:#0f172a;border:1px solid #24304a;border-radius:18px;padding:18px;color:#e8eefc;font-family:inherit");
  box.appendChild(el("h3","margin:0 0 8px;font-size:18px","خطوة الأمان: كود على تليجرام فقط"));
  box.appendChild(el("p","margin:0 0 12px;font-size:13px;color:#9fb0cc","هنبعتلك كود على تليجرام من @store7_eg_bot. افتح رسالة البوت واكتب الكود هنا عشان تفتح اللوحة."));
  var b1=el("button","width:100%;padding:12px;border-radius:12px;border:0;background:#d4af37;color:#111;font-weight:800;font-size:16px","ابعت الكود على تليجرام");
  var inp=el("input","width:100%;padding:12px;border-radius:12px;border:1px solid #2a3852;background:#0b1220;color:#e8eefc;font-size:18px;margin:10px 0;box-sizing:border-box;text-align:center;letter-spacing:6px");
  inp.id="s7otp-code";inp.setAttribute("inputmode","numeric");inp.setAttribute("maxlength","10");inp.setAttribute("placeholder","00000000");
  var b2=el("button","width:100%;padding:12px;border-radius:12px;border:0;background:#1f2c45;color:#e8eefc;font-weight:800;font-size:16px","عندي كود — تأكيد");
  var msg=el("p","margin:10px 0 0;font-size:13px;color:#f87171;min-height:18px","");
  var out=el("button","width:100%;padding:10px;margin-top:10px;border-radius:12px;border:1px solid #24304a;background:transparent;color:#9fb0cc;font-size:13px","خروج من الحساب");
  box.appendChild(b1);box.appendChild(inp);box.appendChild(b2);box.appendChild(msg);box.appendChild(out);d.appendChild(box);
  document.body.appendChild(d);
  var wait=0,timer=null;
  try{
    var mm=(location.search.match(/[?&]c=(\d{4,10})/)||[])[1];
    if(mm){inp.value=mm;setTimeout(function(){b2.onclick()},600)}
  }catch(e){}
  function countdown(){
    if(wait<=0){b1.disabled=false;b1.textContent="ابعت الكود تاني";if(timer)clearInterval(timer);return}
    b1.disabled=true;b1.textContent="استنى "+wait+" ثانية";wait--;
  }
  function startWait(n){
    wait=(n>0?n:60);if(timer)clearInterval(timer);countdown();timer=setInterval(countdown,1000);
  }
  b1.onclick=function(){
    msg.style.color="#9fb0cc";msg.textContent="بنبعت…";b1.disabled=true;
    rpc("admin_request_email_code",{}).then(function(r){
      var d=(r&&r.data)||{};
      if(!r.ok){msg.style.color="#f87171";msg.textContent="مقدرناش نبعت الكود. جرب تاني.";b1.disabled=false;b1.textContent="ابعت الكود على تليجرام";return}
      if(d.reused){msg.style.color="#9fb0cc";msg.textContent="الكود اللي وصلك قبل كده لسه شغال، استخدمه. لو مش لاقيه استنى "+(d.retry_in||60)+" ثانية وابعت تاني.";startWait(d.retry_in);return}
      if(!d.ok||d.telegram!==true){msg.style.color="#f87171";msg.textContent="مقدرناش نطلب إرسال الكود على تليجرام. جرب تاني بعد دقيقة.";startWait(d.retry_in);return}
      msg.style.color="#7dd3a0";msg.textContent="طلبنا إرسال الكود على تليجرام. افتح رسالة البوت واكتب الكود هنا.";
      startWait(d.retry_in);
    }).catch(function(){msg.style.color="#f87171";msg.textContent="مشكلة في الاتصال. جرب تاني.";b1.disabled=false;b1.textContent="ابعت الكود على تليجرام"});
  };
  b2.onclick=function(){
    var c=(inp.value||"").replace(/\D/g,"");
    if(c.length<6||c.length>10){msg.style.color="#f87171";msg.textContent="اكتب الكود زي ما هو في الرسالة.";return}
    msg.style.color="#9fb0cc";msg.textContent="بنراجع…";
    rpc("admin_verify_email_code",{p_code:c}).then(function(r){
      if(r.ok&&r.data&&r.data.ok){msg.style.color="#7dd3a0";msg.textContent="تمام. بنفتح اللوحة…";setTimeout(function(){location.reload()},700);return}
      msg.style.color="#f87171";msg.textContent=errMsg(r,"الكود غلط أو انتهت صلاحيته. اطلب كود جديد.");
    }).catch(function(){msg.style.color="#f87171";msg.textContent="مشكلة في الاتصال. جرب تاني."});
  };
  out.onclick=function(){
    try{for(var i=localStorage.length-1;i>=0;i--){var k=localStorage.key(i);if(/^sb-.*-auth-token$/.test(k))localStorage.removeItem(k)}}catch(e){}
    location.href=B;
  };
}
function errMsg(r,fallback){
  var d=r&&r.data;
  var m=(d&&(d.message||d.hint))||"";
  return m||fallback;
}
function buildPhone(phone){
  var d=el("div","position:fixed;inset:0;background:rgba(6,10,20,.94);z-index:100000;display:grid;place-items:center;padding:20px");
  d.id="s7otp";
  var box=el("div","max-width:430px;width:100%;background:#0f172a;border:1px solid #24304a;border-radius:18px;padding:18px;color:#e8eefc;font-family:inherit");
  box.appendChild(el("h3","margin:0 0 8px;font-size:18px","خطوة الأمان: كود على تليجرام"));
  box.appendChild(el("p","margin:0 0 12px;font-size:13px;color:#9fb0cc","الحساب ده مسجل برقم موبايل، فهنبعت كود الأمان على تليجرام الرقم "+phone+" من @store7_eg_bot. لو مش لاقي البوت، افتحه ودوس Start الأول."));
  var b1=el("button","width:100%;padding:12px;border-radius:12px;border:0;background:#d4af37;color:#111;font-weight:800;font-size:16px","ابعت الكود على تليجرام");
  var inp=el("input","width:100%;padding:12px;border-radius:12px;border:1px solid #2a3852;background:#0b1220;color:#e8eefc;font-size:18px;margin:10px 0;box-sizing:border-box;text-align:center;letter-spacing:6px");
  inp.id="s7otp-code";inp.setAttribute("inputmode","numeric");inp.setAttribute("maxlength","6");inp.setAttribute("placeholder","000000");
  var b2=el("button","width:100%;padding:12px;border-radius:12px;border:0;background:#1f2c45;color:#e8eefc;font-weight:800;font-size:16px","عندي كود — تأكيد");
  var msg=el("p","margin:10px 0 0;font-size:13px;color:#f87171;min-height:18px","");
  var out=el("button","width:100%;padding:10px;margin-top:10px;border-radius:12px;border:1px solid #24304a;background:transparent;color:#9fb0cc;font-size:13px","خروج من الحساب");
  box.appendChild(b1);box.appendChild(inp);box.appendChild(b2);box.appendChild(msg);box.appendChild(out);d.appendChild(box);
  document.body.appendChild(d);
  var wait=0,timer=null;
  function countdown(){
    if(wait<=0){b1.disabled=false;b1.textContent="ابعت الكود تاني";if(timer)clearInterval(timer);return}
    b1.disabled=true;b1.textContent="استنى "+wait+" ثانية";wait--;
  }
  function sendCode(){
    msg.style.color="#9fb0cc";msg.textContent="بنبعت…";b1.disabled=true;
    rpc("admin_send_phone_code",{}).then(function(r){
      if(!r.ok){
        var er=errMsg(r,"مقدرناش نبعت الكود. جرب تاني.");
        if(er.indexOf("استنى")>=0){msg.style.color="#9fb0cc";msg.textContent="لو وصلك كود قبل كده استخدمه، أو استنى دقيقة وابعت تاني.";wait=60;countdown();timer=setInterval(countdown,1000);return}
        msg.style.color="#f87171";msg.textContent=er;b1.disabled=false;b1.textContent="ابعت الكود على تليجرام";return;
      }
      msg.style.color="#7dd3a0";msg.textContent="بعتناه على تليجرام من @store7_eg_bot. افتح البوت واكتب الكود هنا.";
      wait=60;countdown();timer=setInterval(countdown,1000);
    }).catch(function(){msg.style.color="#f87171";msg.textContent="مشكلة في الاتصال. جرب تاني.";b1.disabled=false;b1.textContent="ابعت الكود على تليجرام"});
  }
  b1.onclick=sendCode;
  setTimeout(sendCode,600);
  b2.onclick=function(){
    var c=(inp.value||"").replace(/\D/g,"");
    if(c.length<4){msg.style.color="#f87171";msg.textContent="اكتب الكود زي ما هو في الرسالة.";return}
    msg.style.color="#9fb0cc";msg.textContent="بنراجع…";
    rpc("admin_verify_phone_code",{p_code:c}).then(function(r){
      if(r.ok&&r.data&&r.data.ok){msg.style.color="#7dd3a0";msg.textContent="تمام. بنفتح اللوحة…";setTimeout(function(){location.reload()},700);return}
      msg.style.color="#f87171";msg.textContent=errMsg(r,"الكود غلط أو انتهت صلاحيته. اطلب كود جديد.");
    }).catch(function(){msg.style.color="#f87171";msg.textContent="مشكلة في الاتصال. جرب تاني."});
  };
  out.onclick=function(){
    try{for(var i=localStorage.length-1;i>=0;i--){var k=localStorage.key(i);if(/^sb-.*-auth-token$/.test(k))localStorage.removeItem(k)}}catch(e){}
    location.href=B;
  };
}
function tryMark(done){
  rpc("admin_mark_verified",{}).then(function(r){
    if(r.ok&&r.data&&r.data.ok){done(true);return}
    done(false);
  }).catch(function(){done(false)});
}
var busy=false;
function check(){
  if(!inAdmin()){closeGate();return}
  if(busy)return;
  busy=true;
  rpc("admin_otp_state",{}).then(function(r){
    busy=false;
    if(!r.ok||!r.data)return;
    var s=r.data;
    if(!s.authenticated||!s.admin||s.verified){closeGate();return}
    if(document.getElementById("s7otp"))return;
    if(s.channel==="telegram"){buildPhone(s.phone||"");return}
    tryMark(function(ok){
      if(ok){location.reload();return}
      if(!inAdmin()){closeGate();return}
      if(document.getElementById("s7otp"))return;
      build();
    });
  }).catch(function(){busy=false});
}
(function hook(){
  function later(){setTimeout(check,120)}
  try{
    var ps=history.pushState,rs=history.replaceState;
    history.pushState=function(){var r=ps.apply(this,arguments);later();return r};
    history.replaceState=function(){var r=rs.apply(this,arguments);later();return r};
  }catch(e){}
  window.addEventListener("popstate",later);
  window.addEventListener("hashchange",later);
})();
setTimeout(check,900);
setTimeout(check,2200);
})();
