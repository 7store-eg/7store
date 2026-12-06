/* retired build: boot the current one in place, no reload */
!function(){
  var K="s7fwd";
  function fallback(b){
    var n=0,t=0;
    try{n=+(sessionStorage.getItem(K)||0);t=+(sessionStorage.getItem(K+"t")||0)}catch(e){}
    var now=Date.now();
    if(n>=3&&now-t<20000)return;
    try{sessionStorage.setItem(K,String(n+1));sessionStorage.setItem(K+"t",String(now))}catch(e){}
    if(!b){try{location.reload()}catch(e){}return}
    var u=location.href.split("#")[0].replace(/([?&])qa=[^&]*/g,"$1").replace(/[?&]$/,"");
    u+=(u.indexOf("?")>-1?"&":"?")+"qa="+encodeURIComponent(b);
    location.replace(u);
  }
  if(window.__s7fwd)return;
  window.__s7fwd=1;
  if(!document.getElementById("root")){var d=document.createElement("div");d.id="root";document.body.appendChild(d)}
  fetch("/7store/build.json?cb="+Date.now(),{cache:"no-store"})
    .then(function(r){return r.json()})
    .then(function(v){if(!v||!v.entry)throw new Error("no entry");return import(v.entry)})
    .catch(function(){
      fetch("/7store/build.json?cb="+Date.now(),{cache:"no-store"})
        .then(function(r){return r.json()})
        .then(function(v){fallback(v&&v.build)})
        .catch(function(){fallback(null)});
    });
}();
