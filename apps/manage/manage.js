(function () {
  var key = null;
  var items = [];
  var busy = false;

  var $ = function (id) { return document.getElementById(id); };
  var gate = $("gate"), panel = $("panel"), list = $("list"), empty = $("empty");
  var upForm = $("upForm"), bar = $("bar"), barI = $("barI"), pct = $("pct");
  var platform = "phone";
  var PLAT = { phone: "تليفون", pc: "كمبيوتر" };

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  /* ---------------------------------------------------------- الكود */

  function keyFromUrl() {
    var h = location.hash || "";
    var m = /(?:^#|&)k=([A-Fa-f0-9]{16,128})/.exec(h);
    if (m) return m[1];
    var q = new URLSearchParams(location.search || "");
    var k = q.get("k");
    if (k && /^[A-Fa-f0-9]{16,128}$/.test(k)) return k;
    return null;
  }

  function showGate(msg) {
    gate.hidden = false;
    panel.hidden = true;
    $("gateErr").textContent = msg || "";
    $("keyIn").value = "";
  }

  function open(k) {
    key = k;
    $("keyIn").value = "";
    return STORE.rpc("appstore_list", { p_key: key }).then(function (r) {
      if (!r || !r.ok) { key = null; showGate("الكود مش مظبوط."); return; }
      gate.hidden = true;
      panel.hidden = false;
      $("gateErr").textContent = "";
      items = r.items || [];
      render();
      $("keyUrl").textContent = STORE.privateUrl(key);
      $("keyBox").hidden = false;
    }).catch(function () {
      key = null;
      showGate("مش عارف أوصل للسيرفر. جرب تاني.");
    });
  }

  /* ---------------------------------------------------------- العرض */

  function iconHtml(path, letter, cls) {
    var c = "ico" + (cls ? " " + cls : "");
    if (path) {
      return '<div class="' + c + '"><img alt="" loading="lazy" src="' +
        esc(STORE.publicUrl(path)) + '"></div>';
    }
    return '<div class="' + c + '">' + esc(letter) + "</div>";
  }

  function render() {
    var names = {};
    list.innerHTML = "";
    if (!items.length) {
      empty.hidden = false;
      $("count").textContent = "مفيش نسخ لسه";
    } else {
      empty.hidden = true;
      var apps = {};
      items.forEach(function (v) { apps[v.app] = 1; });
      $("count").textContent = items.length + " نسخة في " + Object.keys(apps).length + " تطبيق";
    }

    items.forEach(function (v) {
      names[v.app] = 1;
      var letter = (v.app || "?").trim().charAt(0).toUpperCase();
      var card = document.createElement("article");
      card.className = "ver";
      card.innerHTML =
        iconHtml(v.icon_path, letter) +
        '<div>' +
          '<div class="vname" dir="auto">' + esc(v.app) + '</div>' +
          '<div class="vmeta">' +
            '<span class="pill">v' + esc(v.version) + "</span>" +
            '<span class="plat">' + (v.platform === "pc" ? "💻 كمبيوتر" : "📱 تليفون") + "</span>" +
            "<span>" + esc(STORE.fmtSize(v.size)) + "</span>" +
            "<span>" + esc(STORE.fmtDate(v.created_at)) + "</span>" +
          "</div>" +
        "</div>" +
        '<div class="vacts">' +
          '<button class="c" data-a="copy">انسخ اللينك</button>' +
          '<button data-a="qr">QR</button>' +
          '<button class="d" data-a="del">حذف</button>' +
        "</div>";

      card.querySelector('[data-a="copy"]').addEventListener("click", function () {
        var url = STORE.shareUrl(v.slug);
        STORE.copy(url).then(function () { STORE.toast("اللينك اتنسخ"); },
                             function () { STORE.toast(url); });
      });
      card.querySelector('[data-a="qr"]').addEventListener("click", function () { showQr(v); });
      card.querySelector('[data-a="del"]').addEventListener("click", function () { remove(v); });
      list.appendChild(card);
    });

    var dl = $("appNames");
    dl.innerHTML = "";
    Object.keys(names).sort().forEach(function (n) {
      var o = document.createElement("option");
      o.value = n;
      dl.appendChild(o);
    });
  }

  /* ---------------------------------------------------------- QR */

  function showQr(v) {
    var url = STORE.shareUrl(v.slug);
    var box = $("qrBox");
    box.innerHTML = "";
    try {
      var q = qrcode(0, "M");
      q.addData(url);
      q.make();
      box.innerHTML = q.createSvgTag({ cellSize: 5, margin: 2, scalable: true });
    } catch (e) {
      box.innerHTML = '<div class="cap">مش عرفت أرسم الكود</div>';
    }
    $("qrTitle").textContent = v.app + " — v" + v.version;
    $("qrUrl").textContent = url;
    $("qrModal").classList.add("on");
    $("qrCopy").onclick = function () {
      STORE.copy(url).then(function () { STORE.toast("اللينك اتنسخ"); });
    };
  }
  $("qrClose").addEventListener("click", function () { $("qrModal").classList.remove("on"); });
  $("qrModal").addEventListener("click", function (e) {
    if (e.target === $("qrModal")) $("qrModal").classList.remove("on");
  });

  /* ---------------------------------------------------------- الرفع */

  function setProgress(p) {
    bar.classList.add("on");
    pct.classList.add("on");
    var v = Math.max(0, Math.min(1, p));
    barI.style.width = (v * 100).toFixed(1) + "%";
    pct.textContent = v >= 1 ? "خلص الرفع ✔" : "بيترفع… " + Math.round(v * 100) + "%";
  }

  function clearProgress() {
    bar.classList.remove("on");
    pct.classList.remove("on");
    barI.style.width = "0%";
    pct.textContent = "";
  }

  function setBusy(on) {
    busy = on;
    $("upGo").disabled = on;
    $("upGo").textContent = on ? "بيترفع…" : "ارفع النسخة";
  }

  function setPlatform(p) {
    platform = p === "pc" ? "pc" : "phone";
    var btns = document.querySelectorAll("#platSeg button");
    for (var i = 0; i < btns.length; i++) {
      btns[i].classList.toggle("on", btns[i].getAttribute("data-plat") === platform);
    }
  }
  document.querySelectorAll("#platSeg button").forEach(function (b) {
    b.addEventListener("click", function () { setPlatform(b.getAttribute("data-plat")); });
  });
  $("fileIn").addEventListener("change", function () {
    var f = $("fileIn").files[0];
    if (!f) return;
    setPlatform(/\.(exe|msi)$/i.test(f.name) ? "pc" : "phone");
  });

  upForm.addEventListener("submit", function (e) {
    e.preventDefault();
    if (busy) return;
    var app = $("appIn").value.trim();
    var ver = $("verIn").value.trim();
    var file = $("fileIn").files[0];
    var icon = $("iconIn").files[0];

    if (!app) return STORE.toast("اكتب اسم التطبيق");
    if (!ver) return STORE.toast("اكتب رقم الإصدار");
    if (!file) return STORE.toast("اختار ملف التطبيق");
    if (file.size > STORE.MAX_BYTES) return STORE.toast("الملف أكبر من 50 ميجا، ده سقف التخزين المجاني");

    setBusy(true);
    setProgress(0.01);

    STORE.rpc("appstore_upload_start", {
      p_key: key, p_app: app, p_version: ver, p_file_name: file.name, p_platform: platform
    }).then(function (st) {
      if (!st || !st.ok) throw new Error(st && st.error);
      return STORE.upload(st.path, file, function (p) { setProgress(p * 0.85); })
        .then(function () {
          if (!icon) return null;
          var ext = (icon.name.split(".").pop() || "png").toLowerCase().replace(/[^a-z0-9]/g, "");
          var ip = st.ticket + "/icon." + ext;
          return STORE.upload(ip, icon, function (p) { setProgress(0.85 + p * 0.12); })
            .then(function () { return ip; });
        })
        .then(function (iconPath) {
          setProgress(0.98);
          return STORE.rpc("appstore_upload_commit", {
            p_key: key, p_ticket: st.ticket, p_size: file.size, p_icon_path: iconPath
          });
        });
    }).then(function (done) {
      if (!done || !done.ok) throw new Error(done && done.error);
      setProgress(1);
      STORE.toast("النسخة اترفعت ✔");
      upForm.reset();
      setPlatform("phone");
      $("upForm").hidden = true;
      setTimeout(function () { clearProgress(); setBusy(false); }, 900);
      return open(key);
    }).catch(function (err) {
      console.error(err);
      setBusy(false);
      clearProgress();
      STORE.toast("حصلت مشكلة في الرفع، جرب تاني");
    });
  });

  $("btnNew").addEventListener("click", function () {
    upForm.hidden = !upForm.hidden;
    if (!upForm.hidden) {
      clearProgress();
      $("appIn").focus();
    }
  });
  $("upCancel").addEventListener("click", function () {
    upForm.hidden = true;
    clearProgress();
  });

  /* ---------------------------------------------------------- الحذف */

  function remove(v) {
    var ok = confirm("هتحذف " + v.app + " — نسخة " + v.version + "؟\nمش هينفع ترجعها تاني.");
    if (!ok) return;
    STORE.rpc("appstore_delete", { p_key: key, p_version_id: v.id }).then(function (r) {
      if (!r || !r.ok) throw new Error(r && r.error);
      var paths = r.paths || [];
      return paths.reduce(function (p, path) {
        return p.then(function () { return STORE.del(path).catch(function () {}); });
      }, Promise.resolve());
    }).then(function () {
      STORE.toast("اتحذفت");
      return open(key);
    }).catch(function (err) {
      console.error(err);
      STORE.toast("مش عرفت أحذف، جرب تاني");
    });
  }

  /* ---------------------------------------------------------- الكود والصفحة */

  $("copyPriv").addEventListener("click", function () {
    STORE.copy(STORE.privateUrl(key)).then(function () { STORE.toast("لينك الصفحة اتنسخ"); });
  });

  $("rotate").addEventListener("click", function () {
    if (!confirm("لو غيرت الكود، لينك الصفحة القديم مايفتحش تاني.\nتكمل؟")) return;
    STORE.rpc("appstore_rotate_key", { p_key: key }).then(function (r) {
      if (!r || !r.ok) throw new Error(r && r.error);
      key = r.key;
      history.replaceState(null, "", "#k=" + key);
      $("keyUrl").textContent = STORE.privateUrl(key);
      STORE.toast("الكود اتغير — احفظ اللينك الجديد");
    }).catch(function () { STORE.toast("مش عرفت أغير الكود"); });
  });

  $("keyGo").addEventListener("click", function () {
    var v = $("keyIn").value.trim();
    if (!/^[A-Fa-f0-9]{16,128}$/.test(v)) { $("gateErr").textContent = "الكود شكله مش مظبوط."; return; }
    open(v).then(function () {
      if (key) history.replaceState(null, "", "#k=" + key);
    });
  });
  $("keyIn").addEventListener("keydown", function (e) {
    if (e.key === "Enter") { e.preventDefault(); $("keyGo").click(); }
  });

  /* ---------------------------------------------------------- البدء */

  var k = keyFromUrl();
  if (k) {
    /* لو الكود جه في ?k= نشيله من العنوان عشان مايتسجلش في السيرفر */
    if (location.search.indexOf("k=") > -1) history.replaceState(null, "", location.pathname + "#k=" + k);
    open(k);
  } else {
    showGate("");
  }
})();
