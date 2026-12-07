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

  function hubCommand(ds, s) {
    var pkg = null;
    if (s.packages) {
      if (s.packages.calib && !s.packages.noise) pkg = "oldcal";
      else if (!s.packages.calib && s.packages.noise) pkg = "noise";
    }
    /* 检查区间覆盖到的真实日期（manifest.dates 反查，去重排序） */
    var dm = (ds && ds.manifest && ds.manifest.dates) || {};
    var seen = {}, dates = [];
    (ds.runs || []).forEach(function (r) {
      if (r >= s.checkStart && r <= s.checkEnd) {
        var d = dm[String(r)];
        if (d && !seen[d]) { seen[d] = 1; dates.push(d); }
      }
    });
    if (!dates.length && s.checkStartDate) dates = [String(s.checkStartDate)];
    var params = { m: s.m, n: s.n, min_runs: s.minRuns, min_rel_band: s.minBand };
    var parts = ["checkhub", "batch", "create"];
    if (pkg) parts.push("--pkg", pkg);
    parts.push("--dates");
    (dates.length ? dates : ["YYMMDD"]).forEach(function (d) { parts.push(d); });
    parts.push("--params", "'" + JSON.stringify(params) + "'");
    return parts.join(" ");
  }

  function updateHubCmd(ds, s) {
    var el = $("#hubCmd");
    if (!el) return;
    el.value = hubCommand(ds, s);
  }

  function updateChrome(ds, s) {
    APP.setBadge(s.source === "demo" ? "演示数据" : "JSON · " + ds.runs.length + " runs", s.source !== "demo");
    var note;
    if (s.source === "demo") note = "<b>演示数据</b>：oldcal + noise；94208 故意注入异常。";
    else {
      var src = s.source === "disk" ? (s.load || "data") : "导入的 JSON";
      var bits = ["<b>" + APP.esc(src) + "</b>",
        ds.runs.length + " run，检查 " + ds.checkRuns.length + " 个"];
      if (ds.manifest && ds.manifest.latestDate) bits.push("latest " + ds.manifest.latestDate);
      if (ds.params) bits.push("m=" + ds.params.m + " n=" + ds.params.n +
        " min_runs=" + ds.params.minRuns + " band=" + ds.params.minRelBand);
      if (ds.results && ds.results.summary) bits.push("ok/warn/bad=" +
        ds.results.summary.ok + "/" + ds.results.summary.warn + "/" + ds.results.summary.bad);
      if (ds.plots && ds.plots.figures) bits.push(ds.plots.figures.length + " 图");
      note = bits.join("　·　");
    }
    $("#datasetNote").innerHTML = note;
    updateHubCmd(ds, s);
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
    var reloading = !S.dataset || S.datasetSource !== s.source || s.source === "demo";
    var p = reloading ? APP.ensureDataset(s) : Promise.resolve(S.dataset);
    Promise.resolve(p).then(function (ds) {
      if (my !== token) return;
      S.datasetSource = s.source;
      if (reloading) {
        if (ds.runs && ds.runs.length) {
          s.start = ds.runs[0];
          s.end = ds.runs[ds.runs.length - 1];
        }
        var dc = ds.manifest && ds.manifest.defaultCheck;
        if (dc && dc.length === 2) {
          s.checkStart = dc[0]; s.checkEnd = dc[1];
        }
        s.startDate = APP.dateOfRun(s.start);
        s.endDate = APP.dateOfRun(s.end);
        s.checkStartDate = APP.dateOfRun(s.checkStart);
        s.checkEndDate = APP.dateOfRun(s.checkEnd);
        APP.applyToForm(s);
        APP.persist();
      }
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
    var copyBtn = $("#hubCmdBtn");
    if (copyBtn) copyBtn.onclick = function () {
      var el = $("#hubCmd");
      if (!el) return;
      el.select();
      try { document.execCommand("copy"); APP.toast("已复制，贴到 lxlogin 执行"); }
      catch (e) { APP.toast("复制失败，请手动选择这行命令"); }
    };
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
      var base = ($("#diskPath") && $("#diskPath").value) || "data";
      setLoading("读取 " + base + "/manifest.json…");
      APP.loadDisk(base).then(function (ds) {
        S.settings.source = "disk"; S.settings.load = base;
        APP.persist();
        S.dataset = ds; S.datasetSource = "disk";
        run();
      }).catch(function (err) { APP.toast("读取 " + base + "/ 失败：" + err.message); run(); });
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
