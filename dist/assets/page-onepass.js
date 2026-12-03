/* =========================================================================
 * MDC CHECK DESK — page-onepass.js
 * Quick verdict page: package cards + side TOC + two-line error entries.
 * ========================================================================= */
(function () {
  "use strict";
  var APP = window.MDCApp;
  var S = APP.state;
  var $ = APP.$, $$ = APP.$$;

  function render(ds) {
    $("#result").innerHTML = APP.reportHTML(ds);
  }

  function updateChrome(ds, s) {
    APP.setBadge(s.source === "demo" ? "演示数据" : "JSON · " + ds.runs.length + " runs", s.source !== "demo");
    var note;
    if (s.source === "demo") note = "<b>演示数据</b>：oldcal + noise；94208 故意注入异常。";
    else note = "<b>" + APP.esc(s.source === "disk" ? (s.load || "data") + " · JSON" : "导入的 JSON") + "</b>：" +
      ds.runs.length + " 个 run，检查 " + ds.checkRuns.length + " 个。";
    $("#datasetNote").innerHTML = note;
  }

  function setLoading(text) {
    $("#result").innerHTML = '<div class="loading on"><div class="spinner"></div>' +
      "<h4>RUNNING CHECK</h4><p>" + APP.esc(text || "正在拟合历史窗口与检查 run…") + "</p></div>";
  }

  var token = 0;
  function run() {
    var s = APP.collect();
    APP.applyToForm(s);
    var my = ++token;
    $("#runBtn").disabled = true;
    setLoading();
    var p = (!S.dataset || S.datasetSource !== s.source || s.source === "demo")
      ? APP.ensureDataset(s) : Promise.resolve(S.dataset);
    Promise.resolve(p).then(function (ds) {
      if (my !== token) return;
      S.datasetSource = s.source;
      try { APP.filterCheckRuns(ds, s.checkStart, s.checkEnd); } catch (e) {
        $("#result").innerHTML = '<div class="anomaly-empty">' + APP.esc(e.message) + "</div>";
        return;
      }
      S.dataset = ds;
      var res = APP.analyze(ds, s);
      render(ds, res);
      updateChrome(ds, s);
      try {
        var page = location.pathname.split("/").pop() || "onepass.html";
        history.replaceState(null, "", APP.pageURL(page));
      } catch (e) { /* ignore */ }
    }).catch(function (err) {
      $("#result").innerHTML = '<div class="anomaly-empty">载入失败：' + APP.esc(err.message) + "</div>";
    }).then(function () { $("#runBtn").disabled = false; });
  }

  function bind() {
    $("#runBtn").onclick = run;
    var t = APP.debounce(run, 500);
    ["#startRun", "#endRun", "#checkStartRun", "#checkEndRun", "#cfgM", "#cfgN", "#cfgMinRuns", "#cfgBand"].forEach(function (sel) {
      var el = $(sel); if (el) el.addEventListener("change", t);
    });
    var algoEl = $("#algoSelect");
    if (algoEl) algoEl.addEventListener("change", function () { APP.updateAlgoParams(); t(); });
    $("#pkgList").addEventListener("change", t);
    APP.bindDateSync();

    APP.bindSourceButtons(run, function () { $("#fileInput").click(); });
    $("#pickFilesBtn").onclick = function () { $("#fileInput").click(); };
    $("#fileInput").onchange = function (ev) {
      var files = ev.target.files;
      if (!files || !files.length) return;
      setLoading("读取 " + files.length + " 个 JSON…");
      APP.importFiles(files).then(function (ds) {
        S.settings.source = "local";
        APP.persist();
        S.dataset = ds; S.datasetSource = "local";
        run();
      }).catch(function (err) { APP.toast("导入失败：" + err.message); });
      ev.target.value = "";
    };
    $("#loadDiskBtn").onclick = function () {
      setLoading("读取 data/manifest.json…");
      APP.loadDisk("data").then(function (ds) {
        S.settings.source = "disk"; S.settings.load = "data";
        APP.persist();
        S.dataset = ds; S.datasetSource = "disk";
        run();
      }).catch(function (err) { APP.toast("读取 data/ 失败：" + err.message); run(); });
    };
  }

  function init() {
    APP.initChrome();
    S.settings = APP.loadStored();
    APP.parseQuery();
    APP.applyToForm(S.settings);
    bind();
    APP.updateAlgoParams();
    run();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
