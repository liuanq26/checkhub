(function () {
  "use strict";
  var url = new URL(location.href);
  var lang = url.searchParams.get("lang");
  try {
    if (!["zh", "en"].includes(lang)) lang = localStorage.getItem("mdc-language");
    else localStorage.setItem("mdc-language", lang);
  } catch (_) { /* The URL also carries the language. */ }
  var english = lang === "en";
  document.documentElement.lang = english ? "en" : "zh-CN";
  var picker = document.querySelector(".language-picker");
  document.getElementById("language-label").textContent = english ? "Language" : "语言选择";
  function languageURL(code) {
    var dest = new URL(location.href);
    dest.searchParams.set("lang", code);
    return dest.href;
  }
  picker.querySelectorAll("a").forEach(function (a) {
    a.href = languageURL(a.lang);
    if (a.lang === (english ? "en" : "zh")) a.setAttribute("aria-current", "true");
    a.addEventListener("click", function () { a.href = languageURL(a.lang); });
  });
  if (!english) return;

  var phrases = {
    "参数请在线下 Parameter.txt 中修改，重新检查并导出后生效。":"Edit parameters offline in Parameter.txt, then rerun checks and export the dataset to apply them.",
    "上一张":"Previous plot", "下一张":"Next plot", "选择趋势图":"Select a plot",
    "欢迎使用 BESIII MDC 数据质量检查台":"Welcome to the BESIII MDC Data Quality Desk",
    "初次使用可直接打开":"To get started, open ",
    "，用内置演示数据查看一份完整的检查结果。":" to see a complete report using the built-in demo data.",
    "选择数据。":"Select data. ", "打开左侧目录，进入快速检查。使用自己的数据时，选择「导入 JSON」并选取 run 数据文件。":"Open Quick Check from the left menu. To check your own data, choose Import JSON and select the run files.",
    "设置范围。":"Set the run ranges. ", "数据区间决定趋势图覆盖的 run 范围，检查区间决定哪些 run 出现在检查结果里。设置好后点击「重新检查」。":"The data range sets the runs shown in the plots. The check range sets the runs listed in the report. Select Run check to apply your settings.",
    "查看结论。":"Read the results. ", "错误汇总每行列出一个异常 run。展开下方的 run，可查看测量值、判定区间和样本不足等信息。":"The error summary lists each flagged run once. Expand a run below it to see measurements, limits and any warnings about insufficient data.",
    "查看趋势。":"Explore trends. ", "展开目录中的「检查列表」，进入 oldcal_check 或 noise_check。同一指标的各个 run 画在一张图上，每个有数据的 run 对应一个点。":"Expand Check list in the menu and open oldcal_check or noise_check. Each curve has one point per run with available data.",
    "使用说明":"User guide","快速检查":"Quick check","检查列表":"Check list","收起目录":"Close menu","收起":"Close","目录":"Menu","打印 / PDF":"Print / PDF",
    "日期为估算值，每个 run 递增一天":"Dates are estimated at one day per run.","数据区间趋势":"Run trends","数据区间":"Data range","检查区间":"Check range","包":"Packages","算法":"Algorithm","中心σ（Mean ± nσ）":"Mean ± nσ","数据源":"Data source","内置演示":"Built-in demo","导入 JSON":"Import JSON","读取 data/":"Load data/","选择文件…":"Choose files…","重新检查":"Run check","演示数据":"Demo data","检查设置":"Check settings","返回快速检查":"Back to quick check","深链接：":"Direct link: ","张趋势图":"trend plots","正在准备检查…":"Preparing checks…","正在准备 oldcal 检查列表…":"Preparing oldcal checks…","正在准备 noise 检查列表…":"Preparing noise checks…","载入数据并做拟合。":"Loading data and fitting distributions.","载入数据、拟合每个 run。":"Loading data and fitting each run.","每条结论都可点进检查列表":"Open the check list for package plots.",
    "检查项列表与逐张详情。":" checks and plots.","对 oldcal_check 与 noise_check 的每个检查项直接给出结论，并链接到检查列表的对应图。":"Review oldcal_check and noise_check results by run.",
    "错误汇总":"Error summary","未检出错误":"No errors found","逐 run 检查":"Results by run","未计算":"Not evaluated","未启用":"Disabled","缺少 noise 产物":"Missing noise data","缺少直方图":"Missing histogram","硬阈值内":"Within hard limits","部分无法判断":"Partially evaluated","无产物":"No results","需复核":"Review needed","不正确":"Failed","正确":"Passed","正常":"OK","历史均值":"Historical mean","样本方差":"Sample variance","判定区间":"Acceptance interval","历史":"History","超出硬阈值":"outside hard limits","超出":"outside","越界":"outside limits","项":"items",
    "空间分辨率":"Spatial resolution","拟合 RMS":"Fitted RMS","P 均值":"Mean P","动量":"momentum","重建效率":"reconstruction efficiency","刻度效率":"Calibration efficiency","击中效率":"Hit efficiency","内层":"Inner","步长层":"Step","外层":"Outer","噪声比":"Noise ratio","T&Q match 后的噪声占有率":"Noise occupancy after T&Q matching","T 通道噪声占有率":"T-channel noise occupancy","噪声占有率":"Noise occupancy","趋势图快速跳转":"Jump to a trend plot","快速跳转":"Jump to plot","所选区间无有效数据":"No valid data in this range","缓存":"cached",
    "：oldcal + noise；94208 故意注入异常。":": oldcal + noise. Run 94208 contains a simulated anomaly.","导入的 JSON":"Imported JSON","个 run，检查":"runs, checked:","个。":".","正在拟合每个 run，并计算检查结果…":"Fitting each run and evaluating checks…","正在拟合历史窗口与检查 run…":"Fitting historical and selected runs…","载入失败：":"Load failed: ","导入失败：":"Import failed: ","读取":"Loading","个 JSON":"JSON files","失败":"failed","已切回演示数据":"switched to demo data","浏览器不支持 IndexedDB":"IndexedDB is unavailable","没有找到上次导入的数据":"Previous import unavailable","读取浏览器数据失败":"Could not read browser data","没有找到 run 数据（需要 run + histograms）":"No run data found (run and histograms required)","数据里没有":"No data for runs"," 的 run":"","清单里有":"Manifest:","个 run 的文件没读到":"run files could not be read","个检查 run · 共":"checked runs · total","未载入":"Not loaded",
    "缺少":"Missing ","直方图，无法核对 TES 事例数":"histogram; TES event count unavailable","事例数":"event count","，原始检查在该 run 直接跳过":", original check skips this run","，无法做分辨率检查":"; resolution check unavailable","双高斯拟合未收敛":"double-Gaussian fit did not converge","分辨率拟合":"Resolution fit","，尾部较重":", heavy tails","拟合未收敛":"fit did not converge","拟合":"fit","，无法计算":"; unable to calculate ","直方图（nhitRawStp / nhitRawOut 等），噪声判据无法计算":"histograms (nhitRawStp / nhitRawOut, etc.); noise checks unavailable","噪声直方图只有":"Noise histogram contains only","个事例，按 noise_check 会被跳过":"events; noise_check skips this run",
    "（":" (","）":")","，":", ","：":": ","。":"."
  };
  var keys = Object.keys(phrases).sort((a,b) => b.length-a.length);
  var pattern = new RegExp(keys.map(k => k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|"), "g");
  function translate(s) { return s.replace(pattern, k => phrases[k]); }
  function localize(node) {
    if (node.nodeType === 3) {
      var value = translate(node.data);
      if (value !== node.data) node.data = value;
      return;
    }
    if (node.nodeType !== 1 || node.matches("script,style,.language-picker")) return;
    ["title","aria-label","placeholder","content"].forEach(function (key) {
      if (node.hasAttribute(key)) {
        var original = node.getAttribute(key), translated = translate(original);
        if (translated !== original) node.setAttribute(key, translated);
      }
    });
    if (node.matches('a[href$=".html"]')) {
      var target = new URL(node.href);
      target.searchParams.set("lang","en");
      node.href = target.href;
    }
    node.childNodes.forEach(localize);
  }
  localize(document.documentElement);
  new MutationObserver(function (records) {
    records.forEach(function (r) {
      if (r.type === "characterData") localize(r.target);
      else r.addedNodes.forEach(localize);
    });
  }).observe(document.documentElement,{childList:true,subtree:true,characterData:true});
})();
