/* =========================================================================
 * MDC CHECK DESK — page-step.js
 * Scroll cards: oldcal_check (7) + noise_check (4), with deep links from the
 * one-pass page (?run=...&item=...).
 * ========================================================================= */
(function () {
  "use strict";
  var APP = window.MDCApp;
  var S = APP.state;
  var CORE = window.MDCCore;
  var $ = APP.$, $$ = APP.$$;

  var DEEP = { run: null, item: null };
  var REVEAL_ALL = false;
  var PKG = null; // "calib" | "noise" | null (all)

  // Each entry follows one plot in the package PDF.
  var figures = {
    calib: [
      ["Spatial resolution", "µm", 100, 130, [["reso", "Spatial resolution"]]],
      ["σP", "MeV/c", 0, 30, [["pcms", "σP"]]],
      ["P 均值", "GeV/c", 1.82, 2.5, [["pmean", "P 均值"]]],
      ["e⁺ / e⁻ 动量", "GeV/c", 1.82, 2.5, [["ppos", "e⁺"], ["pneg", "e⁻"]]],
      ["effmdcrec", "", 0, 1, [["bbeffRec", "effmdcrec"]]],
      ["Hit efficiency", "", 0, 1, [["effDet2", "Step"], ["effDet3", "Outer"]]],
      ["z0", "mm", -10, 10, [["z0", "z0"]]]
    ],
    noise: [
      ["T&Q match 后的噪声占有率", "", 0, 0.1, [["occStp", "occStp (Step)"], ["occOut", "occOut (Outer)"]]],
      ["T 通道噪声占有率", "", 0, 0.1, [["occStp_T", "occStp_T (Step)"], ["occOut_T", "occOut_T (Outer)"]]]
    ]
  };

  function figureList(ds) {
    /* v2：集群给的 plots.json（图定义 + 每点 value/low/high/status）优先；
       没有就退回页面里写死的 figures（演示数据 / v1 数据）。 */
    if (ds && ds.plots && ds.plots.figures && ds.plots.figures.length) {
      return ds.plots.figures.filter(function (f) { return !PKG || f.pkg === PKG; })
        .map(function (f) {
          return {
            title: f.title, unit: f.unit, low: f.yRange[0], high: f.yRange[1],
            curves: f.series.map(function (s) {
              return { id: s.id, label: s.label, points: s.points };
            })
          };
        });
    }
    return figures[PKG].map(function (def) {
      return {
        title: def[0], unit: def[1], low: def[2], high: def[3],
        curves: def[4].map(function (c) { return { id: c[0], label: c[1], points: null }; })
      };
    });
  }

  function packageFigure(def, index, runs, start, end) {
    var title = def.title, unit = def.unit, low = def.low, high = def.high, curves = def.curves;
    var colors = ["#174f74", "#a54420"];
    var x = run => start === end ? 362 : 60 + 604 * (run - start) / (end - start);
    var y = value => 202 - 176 * (value - low) / (high - low);
    var svg = "", data = "", count = 0;
    for (var i = 0; i <= 4; i++) {
      var value = low + (high - low) * i / 4;
      var py = y(value);
      svg += '<path d="M60 '+py+' H664" stroke="#ddd"/><text x="52" y="'+(py+4)+'" text-anchor="end">'+Number(value.toFixed(4))+'</text>';
    }
    var ticks = Math.min(5, end - start + 1);
    for (var j = 0; j < ticks; j++) {
      var run = ticks === 1 ? start : Math.round(start + (end-start)*j/(ticks-1));
      svg += '<text x="'+x(run)+'" y="224" text-anchor="middle">'+run+'</text>';
    }
    var clip = "plot-clip-" + index;
    curves.forEach(function (curve, k) {
      var id = curve.id, label = curve.label;
      var ptmap = null;
      if (curve.points && curve.points.length) {
        ptmap = {};
        curve.points.forEach(function (p) { ptmap[p.run] = p; });
      }
      var line = "", marks = "", connected = false;
      runs.forEach(function (run) {
        var v, source = "";
        if (ptmap) {
          var pt = ptmap[run];
          if (!pt || !Number.isFinite(pt.value)) { connected = false; return; }
          v = pt.value;
        } else {
          var a = APP.resultOf(run).analysis;
          v = a.values[id];
          if (!Number.isFinite(v) && a.reference) {
            var key = id === "reso" ? "rms" : id;
            v = a.reference[key];
            source = "（缓存 " + key + "）";
          }
        }
        if (!Number.isFinite(v)) { connected = false; return; }
        count++;
        var px = x(run), py = y(v);
        line += (connected ? " L" : "M") + px + " " + py;
        connected = true;
        marks += '<circle cx="'+px+'" cy="'+py+'" r="3" fill="'+colors[k]+'"><title>'+APP.esc("run "+run+" · "+label+" "+Number(v.toPrecision(6))+" "+unit+source)+'</title></circle>';
      });
      data += '<path d="'+line+'" fill="none" stroke="'+colors[k]+'" stroke-width="1.5"'+(k?' stroke-dasharray="5 3"':'')+'/>'+marks;
    });
    var legend = curves.length > 1 ? curves.map(function(curve,k){
      return '<span style="color:'+colors[k]+'">'+(k ? "┄ " : "━ ")+APP.esc(curve[1])+'</span>';
    }).join("　") : "";
    return '<figure id="plot-' + curves[0][0] + '" tabindex="-1"><figcaption>'+APP.esc(title+(unit?" ("+unit+")":""))+'</figcaption><div>'+legend+'</div>'+
      '<svg viewBox="0 0 700 246" role="img" aria-label="'+APP.esc(title)+'"><defs><clipPath id="'+clip+'"><rect x="57" y="26" width="610" height="176"/></clipPath></defs>'+
      svg+'<path d="M60 26 V202 H664" fill="none" stroke="#555"/><g clip-path="url(#'+clip+')">'+data+'</g>'+
      '<text x="362" y="242" text-anchor="middle">Run</text></svg>'+(count?'':'<p>所选区间无有效数据</p>')+'</figure>';
  }

  function render(res, ds) {
    APP.resetCharts();
    var start = S.settings.start, end = S.settings.end;
    var runs = ds.runs.filter(run => run >= start && run <= end);
    var list = figureList(ds);
    var plots = list.map((def, i) => packageFigure(def, i, runs, start, end)).join("");
    var options = list.map(function (def) {
      return '<option value="plot-' + def.curves[0].id + '">' + APP.esc(def.title) + '</option>';
    }).join("");
    var jump = '<nav class="plot-jumps" aria-label="趋势图快速跳转"><label for="plot-choice">快速跳转</label>' +
      '<select id="plot-choice"><option value="" disabled>选择趋势图</option>' + options + '</select><div class="plot-pages"><button type="button" id="plot-prev">上一张</button>' +
      '<output id="plot-counter" aria-live="polite"></output><button type="button" id="plot-next">下一张</button></div></nav>';
    $("#resultArea").innerHTML = jump + APP.reportHTML(ds, PKG, DEEP.run) + '<section class="range-plots"><h2>数据区间趋势</h2>' + plots + "</section>";
    var choice = $("#plot-choice"), pages = Array.from($("#resultArea").querySelectorAll(".range-plots figure"));
    function showPage(index, scroll) {
      choice.selectedIndex = index + 1;
      $("#plot-counter").textContent = (index < 0 ? "—" : index + 1) + " / " + pages.length;
      $("#plot-prev").disabled = index <= 0;
      $("#plot-next").disabled = index === pages.length - 1;
      if (scroll) {
        history.replaceState(null, "", "#" + pages[index].id);
        pages[index].style.scrollMarginTop = ($(".topbar").offsetHeight + $(".plot-jumps").offsetHeight + 8) + "px";
        pages[index].scrollIntoView({block:"start"});
      }
    }
    $("#plot-prev").onclick = () => showPage(choice.selectedIndex - 2, true);
    $("#plot-next").onclick = () => showPage(choice.selectedIndex, true);
    choice.onchange = () => showPage(choice.selectedIndex - 1, true);
    var initial = pages.findIndex(p => "#" + p.id === location.hash);
    showPage(initial, initial >= 0);
    requestAnimationFrame(APP.drawAll);
    var detail = document.getElementById("run-" + DEEP.run);
    if (detail) (Array.from(detail.querySelectorAll("[data-item]")).find(function(el){return el.dataset.item === DEEP.item;}) || detail).scrollIntoView();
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
      note = bits.join("　·　");
    }
    $("#datasetNote").innerHTML = note;
    $("#backOnepass").href = APP.pageURL("onepass.html");
  }

  var token = 0;
  function run() {
    var s = APP.collect();
    APP.applyToForm(s);
    var my = ++token;
    $("#runBtn").disabled = true;
    $("#resultArea").innerHTML = '<div class="loading on"><div class="spinner"></div>' +
      "<h4>STEP CHECK</h4><p>正在拟合每个 run，并计算检查结果…</p></div>";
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
        $("#resultArea").innerHTML = '<div class="anomaly-empty">' + APP.esc(e.message) + "</div>";
        return;
      }
      S.dataset = ds;
      var res = APP.analyze(ds, s);
      render(res, ds);
      updateChrome(ds, s);
      try {
        var page = location.pathname.split("/").pop() || "step.html";
        history.replaceState(null, "", APP.pageURL(page, DEEP.run ? { run: DEEP.run, item: DEEP.item } : null,
          DEEP.run ? "item-" + (DEEP.item || "summary") + "-" + DEEP.run : location.hash.slice(1)));
      } catch (e) { /* ignore */ }
    }).catch(function (err) {
      $("#resultArea").innerHTML = '<div class="anomaly-empty">载入失败：' + APP.esc(err.message) + "</div>";
    }).then(function () { $("#runBtn").disabled = false; });
  }

  /* ---------------------------------------------------------------- bind */
  function bind() {
    $("#runBtn").onclick = run;
    var t = APP.debounce(run, 550);
    ["#startRun", "#endRun", "#checkStartRun", "#checkEndRun", "#cfgM", "#cfgN", "#cfgMinRuns", "#cfgBand"].forEach(function (sel) {
      var el = $(sel); if (el) el.addEventListener("change", t);
    });
    var algoEl = $("#algoSelect");
    if (algoEl) algoEl.addEventListener("change", function () { APP.updateAlgoParams(); t(); });
    var pkgList = $("#pkgList");
    if (pkgList) pkgList.addEventListener("change", t);
    APP.bindDateSync();
    $$(".chip-btn[data-range]").forEach(function (b) {
      b.onclick = function () {
        var p = b.getAttribute("data-range").split("-");
        $("#startRun").value = p[0];
        $("#endRun").value = p[1];
        run();
      };
    });

    APP.bindSourceButtons(run, function () { $("#fileInput").click(); });
    $("#pickFilesBtn").onclick = function () { $("#fileInput").click(); };
    $("#fileInput").onchange = function (ev) {
      var files = ev.target.files;
      if (!files || !files.length) return;
      APP.toast("读取 " + files.length + " 个 JSON…");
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
      APP.loadDisk(base).then(function (ds) {
        S.settings.source = "disk"; S.settings.load = base;
        APP.persist();
        S.dataset = ds; S.datasetSource = "disk";
        run();
      }).catch(function (err) { APP.toast("读取 " + base + "/ 失败：" + err.message); });
    };
  }

  function init() {
    APP.initChrome();
    var header = $(".topbar");
    new ResizeObserver(function () {
      document.documentElement.style.setProperty("--plot-toolbar-top", header.offsetHeight + "px");
    }).observe(header);
    PKG = document.body.getAttribute("data-pkg") || null;
    S.settings = APP.loadStored();
    try { REVEAL_ALL = new URLSearchParams(location.search).get("reveal") === "all"; } catch (e) { REVEAL_ALL = false; }
    var deep = APP.parseQuery();
    DEEP.run = deep.run || null;
    DEEP.item = deep.item || null;
    APP.applyToForm(S.settings);
    bind();
    APP.updateAlgoParams();
    run();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
