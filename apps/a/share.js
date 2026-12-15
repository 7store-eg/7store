(function () {
  var $ = function (id) { return document.getElementById(id); };

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function slugFromUrl() {
    var q = new URLSearchParams(location.search || "");
    var v = q.get("v");
    if (!v) v = (location.hash || "").replace(/^#/, "");
    if (v) v = decodeURIComponent(v.split("&")[0]);
    return (v || "").trim().toLowerCase();
  }

  function fail() {
    $("loading").hidden = true;
    $("card").hidden = true;
    $("fail").hidden = false;
    document.title = "اللينك مش مظبوط";
  }

  function show(r) {
    var letter = (r.app || "?").trim().charAt(0).toUpperCase();
    $("icoWrap").innerHTML = r.icon_path
      ? '<div class="ico lg"><img alt="" src="' + esc(STORE.publicUrl(r.icon_path)) + '"></div>'
      : '<div class="ico lg">' + esc(letter) + "</div>";

    $("appName").textContent = r.app || "";
    $("ver").textContent = r.version || "";

    var pc = r.platform === "pc";
    $("platBadge").textContent = (pc ? "💻 " : "📱 ") +
      (r.label || (pc ? "نسخة كمبيوتر" : "نسخة تليفون"));
    $("notesPhone").hidden = pc;
    $("notesPc").hidden = !pc;
    $("size").textContent = STORE.fmtSize(r.size);
    $("date").textContent = STORE.fmtDate(r.created_at);

    var dl = $("dl");
    dl.href = STORE.publicUrl(r.file_path, Date.parse(r.created_at) || "1");
    dl.setAttribute("download", r.file_name || "app.apk");

    document.title = (r.app || "تطبيق") + " — تحميل";
    $("loading").hidden = true;
    $("card").hidden = false;
  }

  var slug = slugFromUrl();
  if (!slug) return fail();

  STORE.rpc("appstore_share", { p_slug: slug }).then(function (r) {
    if (!r || !r.ok) return fail();
    show(r);
  }).catch(fail);
})();
