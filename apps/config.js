/* المشترك بين صفحة المخزن وصفحة النسخة */
var STORE = (function () {
  var SB_URL = "https://sqwwcgvtpbmhsksyrtol.supabase.co";
  var SB_KEY = "sb_publishable_zg1pd7on5tF3nU_rcrrZLA_uqDp_1oZ";
  var BUCKET = "apps";
  var MAX_BYTES = 50 * 1024 * 1024; /* سقف التخزين المجاني 50 ميجا للملف */
  var PART_BYTES = 19 * 1024 * 1024; /* حجم الجزء في الرفع المجزأ */
  var CHUNK_OVER = 45 * 1024 * 1024; /* فوق كده الملف بيتقسم أجزاء */

  function headers(extra) {
    var h = { apikey: SB_KEY, Authorization: "Bearer " + SB_KEY };
    if (extra) for (var k in extra) h[k] = extra[k];
    return h;
  }

  function rpc(fn, body) {
    return fetch(SB_URL + "/rest/v1/rpc/" + fn, {
      method: "POST",
      headers: headers({ "Content-Type": "application/json" }),
      body: JSON.stringify(body || {})
    }).then(function (r) {
      if (!r.ok) throw new Error(fn + " " + r.status);
      return r.json();
    });
  }

  function mimeFor(name) {
    var e = (name.split(".").pop() || "").toLowerCase();
    if (e === "apk") return "application/vnd.android.package-archive";
    if (e === "png") return "image/png";
    if (e === "jpg" || e === "jpeg") return "image/jpeg";
    if (e === "webp") return "image/webp";
    if (e === "zip") return "application/zip";
    return "application/octet-stream";
  }

  /* رفع الملف مع نسبة تقدم */
  function upload(path, file, onProgress) {
    return new Promise(function (resolve, reject) {
      var x = new XMLHttpRequest();
      x.open("POST", SB_URL + "/storage/v1/object/" + BUCKET + "/" + path);
      x.setRequestHeader("apikey", SB_KEY);
      x.setRequestHeader("Authorization", "Bearer " + SB_KEY);
      x.setRequestHeader("Content-Type", mimeFor(file.name) || file.type || "application/octet-stream");
      x.setRequestHeader("x-upsert", "false");
      if (x.upload && onProgress) {
        x.upload.onprogress = function (e) {
          if (e.lengthComputable) onProgress(e.loaded / e.total);
        };
      }
      x.onload = function () {
        if (x.status >= 200 && x.status < 300) resolve(x.responseText);
        else reject(new Error("storage " + x.status + " " + x.responseText));
      };
      x.onerror = function () { reject(new Error("network")); };
      x.ontimeout = function () { reject(new Error("timeout")); };
      x.send(file);
    });
  }

  function del(path) {
    return fetch(SB_URL + "/storage/v1/object/" + BUCKET + "/" + path, {
      method: "DELETE",
      headers: headers()
    }).then(function (r) {
      if (!r.ok && r.status !== 404) throw new Error("delete " + r.status);
      return true;
    });
  }

  /* رابط التحميل العام: المسار عشوائي، والـ?v بيمنع نسخة قديمة من الكاش */
  function publicUrl(path, stamp) {
    var u = SB_URL + "/storage/v1/object/public/" + BUCKET + "/" + path;
    if (stamp) u += "?v=" + encodeURIComponent(stamp);
    return u;
  }

  /* المسار الأساسي: بيشتغل على الدومين وعلى جيت هاب من غير ما نكتب المسار */
  function basePath() {
    var p = location.pathname.replace(/\/+$/, "");
    p = p.replace(/\/(manage|a)$/, "");
    return p;
  }

  function shareUrl(slug) {
    return location.origin + basePath() + "/a/?v=" + slug;
  }

  function privateUrl(key) {
    return location.origin + basePath() + "/manage/#k=" + key;
  }

  function fmtSize(b) {
    b = Number(b) || 0;
    if (b < 1024) return b + " بايت";
    if (b < 1024 * 1024) return (b / 1024).toFixed(0) + " ك.ب";
    return (b / (1024 * 1024)).toFixed(1) + " م.ب";
  }

  function fmtDate(iso) {
    try {
      var d = new Date(iso);
      return new Intl.DateTimeFormat("ar-EG-u-nu-latn", {
        day: "numeric", month: "long", year: "numeric"
      }).format(d);
    } catch (e) { return ""; }
  }

  function copy(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).catch(function () { return legacyCopy(text); });
    }
    return legacyCopy(text);
  }

  function legacyCopy(text) {
    return new Promise(function (resolve, reject) {
      var t = document.createElement("textarea");
      t.value = text;
      t.setAttribute("readonly", "");
      t.style.position = "fixed";
      t.style.opacity = "0";
      document.body.appendChild(t);
      t.select();
      t.setSelectionRange(0, t.value.length);
      var ok = false;
      try { ok = document.execCommand("copy"); } catch (e) { ok = false; }
      document.body.removeChild(t);
      ok ? resolve() : reject(new Error("copy"));
    });
  }

  var toastEl = null, toastTimer = null;
  function toast(msg) {
    if (!toastEl) {
      toastEl = document.createElement("div");
      toastEl.className = "toast";
      document.body.appendChild(toastEl);
    }
    toastEl.textContent = msg;
    toastEl.classList.add("on");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove("on"); }, 2100);
  }

  /* في تطبيق الأندرويد بنسلّم الرابط للجسر، وفي المتصفح بنفتحه عادي */
  function download(url) {
    if (window.AppStore && window.AppStore.download) {
      try { window.AppStore.download(url); return; } catch (e) {}
    }
    window.location.href = url;
  }

  return {
    rpc: rpc, upload: upload, del: del, publicUrl: publicUrl, shareUrl: shareUrl, download: download,
    privateUrl: privateUrl, fmtSize: fmtSize, fmtDate: fmtDate, copy: copy,
    toast: toast, basePath: basePath, MAX_BYTES: MAX_BYTES, PART_BYTES: PART_BYTES, CHUNK_OVER: CHUNK_OVER
  };
})();
