(function () {
  var key = null;
  var items = [];
  var latest = {};   /* اسم التطبيق → آخر نسخة موجودة */
  var busy = false;

  var $ = function (id) { return document.getElementById(id); };
  var gate = $("gate"), panel = $("panel"), list = $("list"), empty = $("empty");
  var upForm = $("upForm"), bar = $("bar"), barI = $("barI"), pct = $("pct");
  var editId = null;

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
      if (!pBox) { try { pBuild(); } catch (e) { console.error(e); } }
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

    latest = {};
    items.forEach(function (v) {
      if (!latest[v.app]) latest[v.app] = v;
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
            '<button class="plat lab" data-a="lab" title="تعديل اسم النسخة">' +
              (v.platform === "pc" ? "💻 " : "📱 ") +
              esc(v.label || (v.platform === "pc" ? "نسخة كمبيوتر" : "نسخة تليفون")) + " ✎</button>" +
            "<span>" + esc(STORE.fmtSize(v.size)) + "</span>" +
            "<span>" + esc(STORE.fmtDate(v.created_at)) + "</span>" +
          "</div>" +
        "</div>" +
        '<div class="vacts">' +
          '<button class="dlb" data-a="dl">تحميل</button>' +
          '<button class="c" data-a="copy">انسخ اللينك</button>' +
          '<button data-a="qr">QR</button>' +
          '<button class="d" data-a="del">حذف</button>' +
        "</div>";

      card.querySelector('[data-a="dl"]').addEventListener("click", function () {
        STORE.download(STORE.publicUrl(v.file_path, Date.parse(v.created_at) || 1));
      });
      card.querySelector('[data-a="copy"]').addEventListener("click", function () {
        var url = STORE.shareUrl(v.slug);
        STORE.copy(url).then(function () { STORE.toast("اللينك اتنسخ"); },
                             function () { STORE.toast(url); });
      });
      card.querySelector('[data-a="qr"]').addEventListener("click", function () { showQr(v); });
      card.querySelector('[data-a="lab"]').addEventListener("click", function () { editLabel(v); });
      card.querySelector('[data-a="del"]').addEventListener("click", function () { remove(v); });
      list.appendChild(card);
    });

    updateReplaceHint();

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

  var pendingUpload = false;     /* النافذة مفتوحة مستنية تأكيد */
  var confirmedReplace = false;  /* دوس استبدال */

  function setBusy(on) {
    busy = on;
    $("upGo").disabled = on;
    $("upGo").textContent = on ? "بيترفع…" : "ارفع النسخة";
  }

  function updateReplaceHint() {
    var name = ($("appIn").value || "").trim();
    var old = latest[name];
    var box = $("replaceHint");
    if (old) {
      box.textContent = "ده هيشيل النسخة القديمة (v" + old.version + ") ولينكها هيقف";
      box.hidden = false;
      if (!$("labelIn").value.trim()) $("labelIn").value = old.label || "";
    } else {
      box.hidden = true;
    }
  }
  $("appIn").addEventListener("input", updateReplaceHint);
  $("appIn").addEventListener("change", updateReplaceHint);

  function labelValue() {
    return ($("labelIn").value || "").trim();
  }
  function wireChips(boxId, inputId) {
    document.querySelectorAll("#" + boxId + " button").forEach(function (b) {
      b.addEventListener("click", function () {
        $(inputId).value = b.textContent.trim();
        $(inputId).focus();
      });
    });
  }
  wireChips("labelChips", "labelIn");
  wireChips("labelEditChips", "labelEdit");
  $("fileIn").addEventListener("change", function () {
    var f = $("fileIn").files[0];
    if (!f || labelValue()) return;
    $("labelIn").value = /\.(exe|msi)$/i.test(f.name) ? "نسخة كمبيوتر" : "نسخة تليفون";
  });

  /* تعديل اسم نسخة من غير ما ترفعها تاني */
  function editLabel(v) {
    editId = v.id;
    $("labelEdit").value = v.label || (v.platform === "pc" ? "نسخة كمبيوتر" : "نسخة تليفون");
    $("labelModal").classList.add("on");
    setTimeout(function () { $("labelEdit").focus(); }, 60);
  }
  $("labelCancel").addEventListener("click", function () { $("labelModal").classList.remove("on"); });
  $("labelModal").addEventListener("click", function (e) {
    if (e.target === $("labelModal")) $("labelModal").classList.remove("on");
  });
  $("labelSave").addEventListener("click", function () {
    var val = ($("labelEdit").value || "").trim();
    if (!val) return STORE.toast("اكتب اسم للنسخة");
    STORE.rpc("appstore_set_label", { p_key: key, p_version_id: editId, p_label: val }).then(function (r) {
      if (!r || !r.ok) throw new Error(r && r.error);
      $("labelModal").classList.remove("on");
      STORE.toast("الاسم اتغير");
      return open(key);
    }).catch(function () { STORE.toast("مش عرفت أغير الاسم"); });
  });

  $("replaceNo").addEventListener("click", function () {
    pendingUpload = false;
    confirmedReplace = false;
    $("replaceModal").classList.remove("on");
  });
  $("replaceGo").addEventListener("click", function () {
    $("replaceModal").classList.remove("on");
    pendingUpload = false;
    confirmedReplace = true;
    upForm.dispatchEvent(new Event("submit", { cancelable: true }));
  });

  upForm.addEventListener("submit", function (e) {
    e.preventDefault();
    if (busy) return;
    if (pendingUpload) return;
    var app = $("appIn").value.trim();
    var ver = $("verIn").value.trim();
    var file = $("fileIn").files[0];
    var icon = $("iconIn").files[0];

    if (!app) return STORE.toast("اكتب اسم التطبيق");
    if (!ver) return STORE.toast("اكتب رقم الإصدار");
    if (!file) return STORE.toast("اختار ملف التطبيق");
    if (file.size > STORE.CHUNK_OVER) {
      if (pShowParts) { pShowParts(); }
      return STORE.toast("الملف أكبر من الحد — استخدم رفع الأجزاء تحت");
    }

    var prev = latest[app];
    if (prev && !confirmedReplace) {
      /* استبدال نسخة قديمة: نأكد قبل ما نرفع */
      $("replaceText").textContent = "فيه نسخة قديمة من «" + app + "» (v" + prev.version +
        "). لو كملت، القديمة هتتشال من المخزن ولينكها هيقف.";
      $("replaceModal").classList.add("on");
      pendingUpload = true;
      return;
    }
    confirmedReplace = false;

    setBusy(true);
    setProgress(0.01);

    STORE.rpc("appstore_upload_start", {
      p_key: key, p_app: app, p_version: ver, p_file_name: file.name, p_label: labelValue()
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
      /* الملف القديم بيتشال من التخزين بعد ما النسخة الجديدة تتحفظ */
      (done.removed || []).forEach(function (path) { STORE.del(path).catch(function () {}); });
      STORE.toast("النسخة اترفعت ✔");
      upForm.reset();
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

  /* ---------------------------------------------------------- رفع على أجزاء (ملفات كبيرة) */
  var PKEY = "appstore.parts.session";
  var pBox = null, pInfo = null, pShowParts = null;

  function pSess() { try { return JSON.parse(localStorage.getItem(PKEY) || "null"); } catch (e) { return null; } }
  function pSet(s) { try { if (s) localStorage.setItem(PKEY, JSON.stringify(s)); else localStorage.removeItem(PKEY); } catch (e) {} }
  function pPad(n) { return (n < 10 ? "0" : "") + n; }

  function pRender() {
    if (!pInfo) return;
    var s = pSess();
    if (!s) { pInfo.innerHTML = '<span class="mut">مفيش جلسة مفتوحة</span>'; return; }
    pInfo.innerHTML = '<b>' + esc(s.app) + " v" + esc(s.ver) + '</b> — ' + esc(s.fileName) +
      '<br>أجزاء مرفوعة: <b>' + s.parts.length + '</b> · الحجم الكلي: ' + STORE.fmtSize(s.size) +
      '<br><span class="mut" style="font-size:11px;word-break:break-all">' + esc(s.ticket) + '</span>';
  }

  function pUploadParts(files) {
    var s = pSess();
    if (!s) return STORE.toast("ابدأ جلسة الأول");
    var list = Array.prototype.slice.call(files || []);
    if (!list.length) return;
    var i = 0;
    function next() {
      if (i >= list.length) { pRender(); return STORE.toast("خلصت الأجزاء"); }
      var f = list[i++];
      var path = s.ticket + "/part" + pPad(s.parts.length);
      STORE.upload(path, f, function () {}).then(function () {
        s = pSess() || s;
        s.parts.push(path);
        pSet(s);
        pRender();
        next();
      }).catch(function (err) {
        console.error(err);
        STORE.toast("جزء فشل: " + (err && err.message ? err.message : "خطأ"));
      });
    }
    next();
  }

  function pStart() {
    var app = $("pApp").value.trim(), ver = $("pVer").value.trim(),
        name = $("pName").value.trim(), size = Number($("pSize").value || 0);
    if (!app || !ver || !name) return STORE.toast("اكتب اسم التطبيق والإصدار واسم الملف");
    STORE.rpc("appstore_upload_start", { p_key: key, p_app: app, p_version: ver, p_file_name: name, p_platform: (/\.(exe|msi|zip)$/i.test(name) ? "pc" : "phone"), p_label: "" })
      .then(function (st) {
        if (!st || !st.ok) throw new Error(st && st.error);
        pSet({ ticket: st.ticket, app: app, ver: ver, fileName: st.path.split("/").pop(), size: size, parts: [] });
        pRender();
        STORE.toast("الجلسة اتفتحت");
      }).catch(function () { STORE.toast("مش عرفت أفتح جلسة"); });
  }

  function pCommit() {
    var s = pSess();
    if (!s || !s.parts.length) return STORE.toast("مفيش أجزاء");
    if (!confirm("اقفل النسخة؟ " + s.parts.length + " جزء، " + STORE.fmtSize(s.size))) return;
    STORE.rpc("appstore_upload_commit_parts", { p_key: key, p_ticket: s.ticket, p_size: s.size, p_parts: s.parts, p_icon_path: null })
      .then(function (r) {
        if (!r || !r.ok) throw new Error(r && r.error);
        (r.removed || []).forEach(function (path) { STORE.del(path).catch(function () {}); });
        pSet(null); pRender();
        STORE.toast("النسخة اتحفظت");
        return open(key);
      }).catch(function (e) { console.error(e); STORE.toast("مش عرفت أقفل النسخة"); });
  }

  function pBuild() {
    var host = panel;
    if (!host) return;
    pBox = document.createElement("section");
    pBox.className = "ver";
    pBox.style.cssText = "padding:12px;margin:12px 0;border:1px dashed #8884;border-radius:12px";
    pBox.innerHTML =
      '<div style="font-weight:700;margin-bottom:6px">رفع على أجزاء — للملفات الكبيرة</div>' +
      '<div id="pInfo" style="font-size:12px;margin-bottom:8px"></div>' +
      '<div style="display:grid;gap:6px;grid-template-columns:1fr 1fr">' +
      '<input id="pApp" placeholder="اسم التطبيق"><input id="pVer" placeholder="الإصدار">' +
      '<input id="pName" placeholder="اسم الملف الأصلي"><input id="pSize" placeholder="الحجم الكلي بالبايت">' +
      '</div>' +
      '<div style="display:flex;gap:6px;margin-top:6px;flex-wrap:wrap">' +
      '<button id="pStart" type="button">ابدأ جلسة</button>' +
      '<label style="border:1px solid #8886;border-radius:8px;padding:6px 10px;cursor:pointer">اختار أجزاء<input id="pFiles" type="file" multiple hidden></label>' +
      '<button id="pCommit" type="button">اقفل النسخة</button>' +
      '</div>';
    host.appendChild(pBox);
    pInfo = $("pInfo");
    $("pStart").addEventListener("click", pStart);
    $("pCommit").addEventListener("click", pCommit);
    $("pFiles").addEventListener("change", function (e) { pUploadParts(e.target.files); e.target.value = ""; });
    pShowParts = function () { pBox.scrollIntoView({ behavior: "smooth", block: "center" }); };
    pRender();
  }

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
