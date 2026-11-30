/* 7 Store - قسم تحميل تطبيق الأندرويد في الصفحة الرئيسية. ملف مستقل. */
(function(){
  'use strict'
  var p=location.pathname
  var base=p.indexOf('/7store')===0?'/7store/':'/'
  if(p.replace(/index\.html$/,'')!==base&&p!==base.slice(0,-1))return
  var ver='2.0.2',size=''
  fetch(base+'app/version.json',{cache:'no-store'}).then(function(r){return r.json()}).then(function(v){ver=v.version;size=(v.size/1048576).toFixed(1);var m=document.getElementById('sv-app-meta');if(m)m.textContent=txt()}).catch(function(){})
  function txt(){return 'الإصدار '+ver+(size?' • '+size+' ميجا':'')+' • أندرويد'}
  function build(){
    var s=document.createElement('section');s.id='sv-app-dl';s.dir='rtl'
    s.style.cssText='margin:28px auto;max-width:960px;padding:0 14px;font-family:inherit'
    s.innerHTML='<div style="background:linear-gradient(135deg,#1a1408,#050505);border:1px solid #b5811c;border-radius:18px;padding:18px 20px;color:#fff;line-height:1.8">'
      +'<div style="display:flex;flex-wrap:wrap;gap:14px;align-items:center;justify-content:space-between">'
      +'<div><div style="font-size:20px;font-weight:800;color:#f5c04a">تطبيق 7 Store للأندرويد</div><div id="sv-app-meta" style="font-size:14px;color:#cdbf9d">'+txt()+'</div></div>'
      +'<a href="'+base+'app/7Store.apk" download="7Store.apk" style="background:linear-gradient(180deg,#f7c75a,#c98a14);color:#111;font-weight:800;padding:11px 24px;border-radius:12px;text-decoration:none;border:1px solid #ffdf8f">⬇ حمّل التطبيق</a></div>'
      +'<details style="margin-top:10px"><summary style="cursor:pointer;color:#f5c04a">طريقة التثبيت</summary><ol style="margin:8px 0 0;padding-inline-start:22px;color:#e8dfc9;font-size:15px">'
      +'<li>اضغط «حمّل التطبيق» وانتظر انتهاء التحميل.</li><li>افتح الملف من الإشعارات أو التنزيلات.</li>'
      +'<li>لو ظهر منع، اضغط «الإعدادات» وفعّل «السماح بالتثبيت من هذا المصدر» (المصادر غير المعروفة).</li><li>اضغط «تثبيت» ثم افتح التطبيق.</li></ol></details></div>'
    return s
  }
  function place(){
    if(document.getElementById('sv-app-dl'))return
    var root=document.getElementById('root');if(!root||!root.children.length)return
    var f=root.querySelector('footer')
    var s=build()
    if(f&&f.parentNode)f.parentNode.insertBefore(s,f);else root.appendChild(s)
  }
  var t;new MutationObserver(function(){clearTimeout(t);t=setTimeout(function(){
    var ok=location.pathname.replace(/index\.html$/,'')===base||location.pathname===base.slice(0,-1)
    var e=document.getElementById('sv-app-dl')
    if(ok)place();else if(e)e.remove()},150)}).observe(document.documentElement,{childList:true,subtree:true})
})()
