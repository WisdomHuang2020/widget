/* ============================================================
 * MOS 损耗计算书 · MOSFET Datasheet (PDF) 导入
 * ------------------------------------------------------------
 * 纯浏览器端解析：PDF.js 提取文字层；扫描件/图片型 PDF 自动
 * 回退到 Tesseract.js OCR（英文，前 5 页）。文件不上传服务器。
 * 依赖：./vendor/pdfjs/*、./vendor/tesseract/*（同源静态资源，点击时才加载）
 * ============================================================ */
(function () {
  'use strict';

  var SCRIPT = document.currentScript;
  var BASE = (SCRIPT && SCRIPT.src ? SCRIPT.src : location.href).replace(/[^/]+$/, '');
  var VENDOR = BASE + 'vendor/';

  /* ---------------- 可导入字段 ---------------- */
  var FIELDS = [
    { k: 'model',  label: '器件型号', unit: '',   type: 'text', hint: '文档标识，不参与计算' },
    { k: 'vgsth25', label: 'Vgs(th) 典型值', unit: 'V',  hint: '25 ℃ 阈值电压' },
    { k: 'rdson25', label: 'Rdson 典型值',  unit: 'Ω',  hint: '25 ℃ 导通电阻' },
    { k: 'qg',     label: '总栅电荷 Qg',    unit: 'nC', hint: 'Total gate charge' },
    { k: 'qgs',    label: '栅源电荷 Qgs',   unit: 'nC', hint: 'Gate-source charge' },
    { k: 'qgd',    label: '栅漏电荷 Qgd',   unit: 'nC', hint: 'Gate-drain / Miller charge' },
    { k: 'qrr',    label: '反向恢复电荷 Qrr', unit: 'nC', hint: 'Reverse recovery charge' },
    { k: 'ciss0',  label: '输入电容 Ciss',  unit: 'pF', hint: 'Input capacitance' },
    { k: 'crss0',  label: '反向传输电容 Crss', unit: 'pF', hint: 'Reverse transfer capacitance' },
    { k: 'cossEr', label: '等效输出电容 Coss(er)', unit: 'pF', hint: 'Energy-related output capacitance' },
    { k: 'crssEr', label: '等效 Crss(er)',  unit: 'pF', hint: 'Energy-related reverse transfer capacitance' },
    { k: 'idss',   label: '漏电流 Idss',    unit: 'µA', hint: 'Zero gate voltage drain current' },
    { k: 'vsd',    label: '体二极管压降 Vsd', unit: 'V', hint: 'Body diode forward voltage' }
  ];

  /* ---------------- 解析规则 ----------------
   * re: 主匹配（按优先级顺序，命中任一即可）
   * fallback: 主匹配无结果时的次级匹配（如 Coss(er) → Coss）
   * unit: 单位正则（不带 ^$，全局匹配用）
   * kind: res / volt / charge / cap / cur，用于单位换算
   * min/max: 识别值合理范围（换算后）
   * abs: 取绝对值（阈值/漏电流/二极管压降，兼容 P 沟道手册的负号）
   * near: 标签行前后搜索多行（处理跨行合并单元格，如 RDS(on) 多 VGS 条件）
   * score: 多候选时偏向 10 V 驱动条件 / 最大 |VGS|
   */
  var RULES = [
    { k: 'vgsth25', re: [/V\s*[_\-]?\s*G\s*S\s*\(?\s*th\s*\)?/i, /gate[\s-]*(?:to[\s-]*)?source\s+threshold\s+voltage/i, /gate\s+threshold\s+voltage/i, /threshold\s+voltage/i],
      unit: '(?:m\\s*V|V)(?![A-Za-z])|\\\\?[%4]|\\\\$', kind: 'volt', abs: true, min: 0.2, max: 20 },
    { k: 'rdson25', re: [/R\s*[_\-]?\s*D\s*S\s*\(?\s*on\s*\)?/i, /drain[\s-]+(?:to[\s-]+)?source\s+on[\s-]+(?:state\s+)?resistance/i, /source\s+on[\s-]+(?:state\s+)?resistance/i, /static\s+drain[\s-]+source\s+on[\s-]+resistance/i, /on[\s-]+state\s+resistance/i],
      unit: '(?:\\bm\\s*)?(?:Ω|ohms?)(?![A-Za-z])|\\bm\\s*o?\\s*[QO0Ω](?![A-Za-z])', kind: 'res', min: 0.00005, max: 100, near: 2, score: 'vgs' },
    { k: 'qgd',    re: [/Q\s*[_\-]?\s*g\s*d(?![a-z])/i, /gate[\s-]+to[\s-]+drain\s+charge/i, /gate[\s-]+drain\s+charge/i, /gate[\s-]+to[\s-]+drain/i, /miller\s+charge/i],
      unit: '(?:n\\s*C|[µμu]\\s*C|m\\s*C)', kind: 'charge', min: 0.01, max: 5000 },
    { k: 'qgs',    re: [/Q\s*[_\-]?\s*g\s*s(?![a-z])/i, /gate[\s-]+to[\s-]+source\s+charge/i, /gate[\s-]+source\s+charge/i, /gate[\s-]+to[\s-]+source/i],
      unit: '(?:n\\s*C|[µμu]\\s*C|m\\s*C)', kind: 'charge', min: 0.01, max: 5000 },
    { k: 'qg',     re: [/Q\s*[_\-]?\s*g(?![a-z])/i, /total\s+gate\s+charge/i, /gate\s+charge\s+total/i],
      exclude: /Q\s*g\s*\(\s*th\s*\)|gate\s+charge\s+at\s+v?th/i,
      unit: '(?:n\\s*C|[µμu]\\s*C|m\\s*C)', kind: 'charge', min: 0.01, max: 5000 },
    { k: 'qrr',    re: [/Q\s*[_\-]?\s*rr(?![a-z])/i, /reverse\s+recovery\s+charge/i],
      unit: '(?:n\\s*C|[µμu]\\s*C|m\\s*C)', kind: 'charge', min: 0.01, max: 20000 },
    { k: 'ciss0',  re: [/C\s*[_\-]?\s*iss(?![a-z])/i, /input\s+capacitance/i],
      unit: '(?:p\\s*F|n\\s*F|[µμu]\\s*F)', kind: 'cap', min: 1, max: 200000 },
    { k: 'crss0',  re: [/C\s*[_\-]?\s*rss(?![a-z])/i, /reverse\s+transfer\s+capacitance/i],
      exclude: /\(\s*er\s*\)|\(er\)|energy[\s-]*related/i,
      unit: '(?:p\\s*F|n\\s*F|[µμu]\\s*F)', kind: 'cap', min: 0.1, max: 200000 },
    { k: 'cossEr', re: [/C\s*[_\-]?\s*oss\s*\(\s*er\s*\)/i, /C\s*[_\-]?\s*oss\s*[_\-]?\s*er\b/i, /C\s*[_\-]?\s*o\s*\(\s*er\s*\)/i, /C\s*oss\s*,\s*er\b/i, /energy[\s-]*related\s+(?:output\s+)?capacitance/i],
      fallback: [/C\s*[_\-]?\s*oss(?![a-z])/i, /output\s+capacitance/i],
      exclude: /\(\s*tr\s*\)|\(tr\)|time[\s-]*related/i,
      unit: '(?:p\\s*F|n\\s*F|[µμu]\\s*F)', kind: 'cap', min: 0.1, max: 200000 },
    { k: 'crssEr', re: [/C\s*[_\-]?\s*rss\s*\(\s*er\s*\)/i, /C\s*[_\-]?\s*rss\s*[_\-]?\s*er\b/i, /reverse\s+transfer\s+capacitance[^\n]{0,30}(?:\(\s*er\s*\)|energy)/i],
      fallback: [/C\s*[_\-]?\s*rss(?![a-z])/i, /reverse\s+transfer\s+capacitance/i],
      exclude: /\(\s*er\s*\)|\(er\)|energy[\s-]*related/i,
      unit: '(?:p\\s*F|n\\s*F|[µμu]\\s*F)', kind: 'cap', min: 0.01, max: 200000 },
    { k: 'idss',   re: [/I\s*[_\-]?\s*dss(?![a-z])/i, /zero\s+gate[\s-]*voltage\s+drain\s+current/i, /drain[\s-]+(?:to[\s-]+)?source\s+leakage\s+current/i, /drain\s+leakage\s+current/i],
      unit: '(?:n\\s*A|m\\s*A|[µμuv]\\s*A|A)(?![A-Za-z])', kind: 'cur', abs: true, min: 0.001, max: 100000 },
    { k: 'vsd',    re: [/V\s*[_\-]?\s*s\s*d(?![a-z])/i, /V\s*[_\-]?\s*SD\b/i, /diode\s+forward\s+voltage/i, /body\s+diode\s+(?:forward\s+)?voltage/i, /source[\s-]+(?:to[\s-]+)?drain\s+(?:diode\s+)?(?:forward\s+)?voltage/i],
      unit: '(?:m\\s*V|V)(?![A-Za-z])|\\\\?[%4]|\\\\$', kind: 'volt', abs: true, min: 0.05, max: 10 }
  ];

  /* ---------------- 小工具 ---------------- */
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }

  function norm(s) {
    return String(s || '')
      .replace(/\u00a0/g, ' ')
      .replace(/[–—−]/g, '-')
      .replace(/(\d),(\d{3})(?!\d)/g, '$1$2')
      .replace(/[ \t]+/g, ' ')
      .trim();
  }

  function scaleUnit(unit, kind) {
    var u = String(unit || '').toLowerCase().replace(/μ/g, 'u').replace(/\s+/g, '');
    if (kind === 'res') return /^m/.test(u) ? 0.001 : 1;
    if (kind === 'volt') return u === 'mv' ? 0.001 : 1;
    if (kind === 'charge') return u === 'uc' ? 1000 : (u === 'mc' ? 1e6 : 1);
    if (kind === 'cap') return u === 'nf' ? 1000 : (u === 'uf' ? 1e6 : 1);
    if (kind === 'cur') return u === 'na' ? 0.001 : (u === 'ma' ? 1000 : 1);
    return 1;
  }

  function parseValue(token) {
    var n = parseFloat(String(token).replace(',', ''));
    return isFinite(n) ? n : NaN;
  }

  /* 从一行里按单位提取紧邻单位前的数值列（支持 "2.0 3.0 4.0 V" / "0.32 0.38 Ω"） */
  function unitNumbers(line, unitSrc) {
    var re = new RegExp(unitSrc, 'gi');
    var out = [], m;
    while ((m = re.exec(line))) {
      var idx = m.index;
      var pre = line.slice(0, idx);
      // 跳过测试条件里的赋值，如 VGS = 10 V / IDS = -2 A / f = 1 MHz
      if (/(?:V\s*GS|V\s*DS|V\s*DD|I\s*D|I\s*DS|I\s*S|I\s*F|I\s*G|R\s*G|R\s*g|f|di\s*\/\s*dt|dv\s*\/\s*dt)\s*[=:]\s*[-+]?(?:\d+(?:\.\d+)?|\.\d+)\s*$/i.test(pre.slice(-80))) continue;
      var tail = pre.replace(/\s+$/, '');
      var toks = tail.split(/\s+/);
      var nums = [];
      for (var i = toks.length - 1; i >= 0 && nums.length < 4; i--) {
        var t = toks[i].replace(/^[\[(]+|[)\],;]+$/g, '');
        if (/^[-+]?(?:\d+(?:\.\d+)?|\.\d+)$/.test(t)) {
          nums.unshift(parseValue(t));
        } else {
          break;
        }
      }
      if (nums.length) out.push({ unit: m[0], nums: nums });
    }
    return out;
  }

  function pickTyp(nums) {
    if (!nums || !nums.length) return NaN;
    // 手册列通常是 Min / Typ / Max：3 个取中位数，2 个取第一个（Typ / Max）
    return nums[Math.floor((nums.length - 1) / 2)];
  }

  function scoreRow(row) {
    var s = 0;
    if (/V\s*GS\s*=\s*[-+]?\s*10(?:\.0+)?\s*V/i.test(row)) s += 20;
    if (/[=:]\s*[-+]?\s*10(?:\.0+)?\s*V/i.test(row)) s += 20;
    if (/\(\s*10(?:\.0+)?\s*V\s*\)/i.test(row)) s += 20;
    var m = row.match(/V\s*GS\s*=\s*[-+]?\s*(\d+(?:\.\d+)?)\s*V/i);
    if (m) s += Math.min(15, Math.abs(parseFloat(m[1]))) + 2;
    if (/\btyp\b/i.test(row)) s += 1;
    return s;
  }

  function finishValue(nums, unit, rule) {
    if (!nums || !nums.length) return null;
    if (rule.abs) nums = nums.map(function (n) { return Math.abs(n); });
    var raw = pickTyp(nums);
    if (!isFinite(raw)) return null;
    var val = raw * scaleUnit(unit, rule.kind);
    if (!isFinite(val)) return null;
    if (rule.kind === 'volt' && rule.min != null && rule.max != null && val > rule.max) {
      // OCR 偶尔漏掉小数点，把 0.8 读成 08 / 0.15 读成 015
      var tok = String(nums[Math.floor((nums.length - 1) / 2)]);
      if (/^0\d+$/.test(tok)) {
        var rv = raw / Math.pow(10, tok.length - 1);
        if (rv >= rule.min && rv <= rule.max) { val = rv; raw = rv; }
      }
    }
    if (rule.min != null && val < rule.min) return null;
    if (rule.max != null && val > rule.max) return null;
    return Number(val.toPrecision(6));
  }

  function extractRow(row, rule) {
    var ms = unitNumbers(row, rule.unit);
    for (var i = 0; i < ms.length; i++) {
      var v = finishValue(ms[i].nums, ms[i].unit, rule);
      if (v != null) return v;
    }
    return null;
  }

  /* 处理「标签行写单位、相邻行写数值」的多行表格（如 RDS(on) 的多个 VGS 分档） */
  function trailingNumbers(line) {
    var toks = norm(line).split(/\s+/).reverse();
    var nums = [];
    for (var i = 0; i < toks.length && nums.length < 4; i++) {
      var t = toks[i].replace(/^[\[(]+|[)\],;]+$/g, '');
      if (/^[-+]?(?:\d+(?:\.\d+)?|\.\d+)$/.test(t)) nums.unshift(parseValue(t));
      else break;
    }
    return nums;
  }

  function firstUnit(line, unitSrc) {
    var m = new RegExp(unitSrc, 'i').exec(line);
    return m ? m[0] : '';
  }

  function findInLines(lines, regs, rule, isFallback) {
    var hits = [];
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i];
      if (!line) continue;
      if (/temperature\s+coeff|temp\.?\s*coeff/i.test(line)) continue;
      if (rule.exclude && rule.exclude.test(line)) continue;
      var matched = false;
      for (var r = 0; r < regs.length; r++) { if (regs[r].test(line)) { matched = true; break; } }
      if (!matched) continue;

      var v = extractRow(line, rule);
      if (v != null) hits.push({ val: v, line: line, score: scoreRow(line), fallback: !!isFallback });

      if (rule.near) {
        var anchorUnit = firstUnit(line, rule.unit);
        for (var j = Math.max(0, i - rule.near); j <= Math.min(lines.length - 1, i + rule.near); j++) {
          if (j === i) continue;
          var nearLine = lines[j];
          if (!nearLine || /temperature\s+coeff|temp\.?\s*coeff/i.test(nearLine)) continue;
          if (rule.exclude && rule.exclude.test(nearLine)) continue;
          var nv = extractRow(nearLine, rule);
          if (nv == null && anchorUnit) nv = finishValue(trailingNumbers(nearLine), anchorUnit, rule);
          if (nv != null) hits.push({ val: nv, line: nearLine, score: scoreRow(nearLine), fallback: !!isFallback });
        }
      }
    }
    if (!hits.length) return null;
    hits.sort(function (a, b) { return b.score - a.score; });
    return hits[0];
  }

  function parseLines(lines) {
    var vals = {}, count = 0;
    RULES.forEach(function (rule) {
      var res = findInLines(lines, rule.re, rule, false);
      if (!res && rule.fallback) res = findInLines(lines, rule.fallback, rule, true);
      if (res) { vals[rule.k] = res; count++; }
    });
    if (vals.qg) {
      ['qgs', 'qgd'].forEach(function (k) {
        if (vals[k] && vals[k].val > vals.qg.val * 1.02) { delete vals[k]; count--; }
      });
    }
    return { vals: vals, count: count };
  }

  function guessModel(lines, fileName, metaTitle) {
    var src = (metaTitle || '') + '\n' + lines.slice(0, 60).join('\n');
    var re = /\b([A-Z]{2,5}[0-9][A-Z0-9\/-]{2,18})\b/g;
    var m, bad = /^(?:SLP|DS|REV|WWW|PDF|MOS|NEX|TO|SO|D2|PAK)/i;
    while ((m = re.exec(src))) {
      if (!bad.test(m[1]) && !/^[0-9]+$/.test(m[1])) return m[1];
    }
    var base = String(fileName || '').replace(/\.pdf$/i, '').replace(/[_-]+/g, ' ').trim();
    return base ? base.slice(0, 40) : 'MOSFET';
  }

  /* ---------------- PDF 文字层 ---------------- */
  function pageLines(textContent) {
    var items = (textContent.items || []).filter(function (it) { return it && it.str && it.str.trim(); });
    var rows = [];
    items.forEach(function (it) {
      var x = it.transform ? it.transform[4] : 0;
      var y = it.transform ? it.transform[5] : 0;
      var str = norm(it.str);
      if (!str) return;
      var row = null;
      for (var i = 0; i < rows.length; i++) {
        if (Math.abs(rows[i].y - y) <= 2.5) { row = rows[i]; break; }
      }
      if (!row) { row = { y: y, parts: [] }; rows.push(row); }
      row.parts.push({ x: x, s: str });
    });
    rows.sort(function (a, b) { return b.y - a.y; });
    return rows.map(function (r) {
      r.parts.sort(function (a, b) { return a.x - b.x; });
      return norm(r.parts.map(function (p) { return p.s; }).join(' '));
    }).filter(Boolean);
  }

  async function extractText(doc, maxPages, onProgress) {
    var lines = [], pages = Math.min(doc.numPages, maxPages);
    for (var i = 1; i <= pages; i++) {
      onProgress && onProgress(i, pages);
      var page = await doc.getPage(i);
      var tc = await page.getTextContent();
      lines = lines.concat(pageLines(tc));
      if (page.cleanup) page.cleanup();
    }
    return lines;
  }

  /* 灰度 + Otsu 二值化，提高扫描件小字号数字的辨识度 */
  function binarize(cv) {
    try {
      var ctx = cv.getContext('2d');
      var w = cv.width, h = cv.height;
      var img = ctx.getImageData(0, 0, w, h), d = img.data;
      var hist = new Uint32Array(256), n = w * h, i;
      for (i = 0; i < d.length; i += 4) {
        var g = (d[i] * 299 + d[i + 1] * 587 + d[i + 2] * 114) / 1000 | 0;
        d[i] = g; hist[g]++;
      }
      var sum = 0; for (i = 0; i < 256; i++) sum += i * hist[i];
      var sumB = 0, wB = 0, best = -1, thr = 128;
      for (i = 0; i < 256; i++) {
        wB += hist[i]; if (!wB) continue;
        var wF = n - wB; if (!wF) break;
        sumB += i * hist[i];
        var between = wB * wF * Math.pow(sumB / wB - (sum - sumB) / wF, 2);
        if (between > best) { best = between; thr = i; }
      }
      for (i = 0; i < d.length; i += 4) {
        var v = d[i] > thr ? 255 : 0;
        d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255;
      }
      ctx.putImageData(img, 0, 0);
    } catch (e) {}
  }

  /* ---------------- OCR（扫描件回退） ---------------- */
  async function ocrDocument(doc, maxPages, onProgress, isAborted) {
    await loadScript(VENDOR + 'tesseract/tesseract.min.js');
    if (!window.Tesseract) throw new Error('OCR 组件加载失败');
    var T = window.Tesseract;
    var lastProg = 0;
    var worker = await T.createWorker('eng', 1, {
      workerPath: VENDOR + 'tesseract/worker.min.js',
      corePath: VENDOR + 'tesseract/tesseract-core-simd-lstm.wasm.js',
      langPath: VENDOR + 'tesseract',
      workerBlobURL: false,
      gzip: true,
      logger: function (m) {
        if (m && m.status === 'recognizing text') lastProg = m.progress || 0;
      }
    });
    try { await worker.setParameters({ tessedit_pageseg_mode: '4', user_defined_dpi: '300' }); } catch (e) {}
    var lines = [], pages = Math.min(doc.numPages, maxPages);
    try {
      for (var i = 1; i <= pages; i++) {
        if (isAborted()) throw new Error('已取消');
        onProgress && onProgress(i, pages, 0);
        var page = await doc.getPage(i);
        var baseVp = page.getViewport({ scale: 1 });
        var scale = Math.max(2, Math.min(5, 2400 / baseVp.width));
        var vp = page.getViewport({ scale: scale });
        var cv = document.createElement('canvas');
        cv.width = Math.floor(vp.width);
        cv.height = Math.floor(vp.height);
        var ctx = cv.getContext('2d');
        await page.render({ canvasContext: ctx, viewport: vp }).promise;
        if (isAborted()) { cv.width = cv.height = 0; throw new Error('已取消'); }
        binarize(cv);
        var out = await worker.recognize(cv);
        cv.width = cv.height = 0;
        var text = (out && out.data && out.data.text) || '';
        lines = lines.concat(text.split(/\r?\n/).map(function (ln) {
          return norm(ln).replace(/\\['`]?\d?$/, 'V');
        }).filter(Boolean));
        onProgress && onProgress(i, pages, 1);
      }
    } finally {
      try { await worker.terminate(); } catch (e) {}
    }
    return lines;
  }

  /* ---------------- 资源懒加载 ---------------- */
  var loads = {};
  function loadScript(src) {
    if (loads[src]) return loads[src];
    loads[src] = new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = src;
      s.async = true;
      s.onload = function () { resolve(); };
      s.onerror = function () { loads[src] = null; reject(new Error('无法加载资源：' + src.split('/').pop())); };
      document.head.appendChild(s);
    });
    return loads[src];
  }

  async function ensurePdfJs() {
    if (!window.pdfjsLib) await loadScript(VENDOR + 'pdfjs/pdf.min.js');
    if (!window.pdfjsLib) throw new Error('PDF 解析组件加载失败');
    window.pdfjsLib.GlobalWorkerOptions.workerSrc = VENDOR + 'pdfjs/pdf.worker.min.js';
    return window.pdfjsLib;
  }

  /* ---------------- 界面 ---------------- */
  var state = { runId: 0, doc: null, lines: [], fileName: '', usedOcr: false, result: null };

  function $(id) { return document.getElementById(id); }

  function openMask() { $('dsMask').hidden = false; document.documentElement.style.overflow = 'hidden'; }
  function closeMask() {
    $('dsMask').hidden = true;
    document.documentElement.style.overflow = '';
    var fi = $('importFile');
    if (fi) fi.value = '';
    state.runId++;
    if (state.doc && state.doc.destroy) { try { state.doc.destroy(); } catch (e) {} }
    state.doc = null;
  }

  function setBusy(title, msg, progress) {
    $('dsTitle').textContent = title;
    var html = '<div class="ds-msg">' + esc(msg) + '</div>';
    if (progress != null) {
      html += '<div class="ds-bar"><i style="width:' + Math.max(0, Math.min(100, Math.round(progress * 100))) + '%"></i></div>';
    }
    $('dsBody').innerHTML = html;
    $('dsApply').disabled = true;
  }

  function setError(msg) {
    $('dsBody').innerHTML = '<div class="ds-msg err">' + esc(msg) + '</div>';
    $('dsApply').disabled = true;
  }

  function renderReview(result, info) {
    state.result = result;
    var vals = result.vals || {};
    var html = '';
    if (info.usedOcr) html += '<div class="ds-warn">OCR 为图像识别，小数点/数字可能被误读，请逐项对照数据手册核对后再应用。</div>';
    html += '<div class="ds-info">从 <b>' + esc(info.fileName) + '</b> 识别到 <b>' + result.count + '</b> 项参数' +
      (info.usedOcr ? '（OCR 识别）' : '') + '。请核对后勾选应用；未勾选项保留当前值，未识别项可手动填写后勾选。</div>';
    html += '<div class="ds-row head"><span></span><span>参数</span><span>数值</span><span>单位</span><span>手册依据</span></div>';
    FIELDS.forEach(function (f) {
      var r = vals[f.k];
      var has = !!r;
      var src = has ? norm(r.line).slice(0, 80) : '未识别';
      if (has && r.fallback) src += '（近似值）';
      var v = has ? r.val : '';
      html += '<div class="ds-row' + (has ? '' : ' off') + '">' +
        '<input type="checkbox" data-ds-check="' + f.k + '"' + (has ? ' checked' : '') + ' aria-label="采用 ' + esc(f.label) + '">' +
        '<span class="ds-name" title="' + esc(f.hint || '') + '">' + esc(f.label) + '</span>' +
        '<input class="ds-val" data-ds-val="' + f.k + '" type="' + (f.type === 'text' ? 'text' : 'number') + '"' +
        (f.type === 'text' ? '' : ' step="any"') + ' value="' + esc(v) + '" aria-label="' + esc(f.label) + '">' +
        '<span class="ds-unit">' + esc(f.unit) + '</span>' +
        '<span class="ds-src" title="' + esc(has ? r.line : '') + '">' + esc(src) + '</span>' +
        '</div>';
    });
    if (result.count < 4 && !info.usedOcr) {
      html += '<div class="ds-hint">识别到的参数较少，若是扫描件或文字层异常，可 <button type="button" class="ds-link" id="dsOcrBtn">改用 OCR 识别前 ' + info.ocrPages + ' 页</button>。</div>';
    }
    $('dsBody').innerHTML = html;
    $('dsTitle').textContent = '核对识别结果 · ' + info.fileName;
    $('dsApply').disabled = result.count === 0;
    var ocrBtn = $('dsOcrBtn');
    if (ocrBtn) ocrBtn.addEventListener('click', function () { startOcr(info.fileName, state.doc); });
  }

  function applyImport() {
    var applied = 0;
    FIELDS.forEach(function (f) {
      var chk = document.querySelector('[data-ds-check="' + f.k + '"]');
      var inp = document.querySelector('[data-ds-val="' + f.k + '"]');
      if (!chk || !inp || !chk.checked) return;
      var raw = String(inp.value || '').trim();
      if (!raw) return;
      var target = document.querySelector('[data-k="' + f.k + '"]');
      if (!target) return;
      if (f.type === 'text') {
        target.value = raw;
      } else {
        var num = Number(raw);
        if (!isFinite(num)) return;
        target.value = String(num);
      }
      target.dispatchEvent(new Event('input', { bubbles: true }));
      applied++;
    });
    if (!applied) {
      var info = document.querySelector('.ds-info');
      if (info) info.innerHTML = '请至少勾选一项并填写有效数值。';
      return;
    }
    var st = $('status');
    if (st) { st.textContent = '已导入 ' + applied + ' 项参数'; st.className = 'status'; }
    closeMask();
  }

  async function startOcr(fileName, doc) {
    if (!doc) return;
    var my = state.runId;
    $('dsBody').innerHTML = '<div class="ds-msg">未检测到可用文字层，正在加载 OCR 组件…</div><div class="ds-bar"><i style="width:2%"></i></div>';
    $('dsApply').disabled = true;
    try {
      var lines = await ocrDocument(doc, 5, function (p, total, done) {
        if (my !== state.runId) return;
        setBusy('OCR 识别中 · ' + fileName, '正在 OCR 识别第 ' + p + ' / ' + total + ' 页…', ((p - 1) + (done ? 1 : 0.35)) / total);
      }, function () { return my !== state.runId; });
      if (my !== state.runId) return;
      state.lines = lines;
      state.usedOcr = true;
      var result = parseLines(lines);
      if (!result.vals.model) {
        result.vals.model = { val: guessModel(lines, fileName, ''), line: 'PDF 首页 / 文件名', fallback: false };
        result.count++;
      }
      renderReview(result, { fileName: fileName, usedOcr: true, ocrPages: Math.min(5, doc.numPages) });
    } catch (e) {
      if (my !== state.runId) return;
      setError('OCR 识别失败：' + (e && e.message ? e.message : e) + '。可尝试手动填写参数。');
    }
  }

  async function handleFile(file) {
    if (!file) return;
    if (!/\.pdf$/i.test(file.name) && file.type !== 'application/pdf') {
      alert('请选择 PDF 格式的 MOSFET 数据手册');
      return;
    }
    var my = ++state.runId;
    state.fileName = file.name;
    state.usedOcr = false;
    openMask();
    setBusy('读取 Datasheet · ' + file.name, '正在加载 PDF 解析组件…', 0.03);
    try {
      var pdfjsLib = await ensurePdfJs();
      if (my !== state.runId) return;
      var buf = await file.arrayBuffer();
      var doc = await pdfjsLib.getDocument({ data: new Uint8Array(buf), isEvalSupported: false }).promise;
      if (my !== state.runId) { try { doc.destroy(); } catch (e) {} return; }
      state.doc = doc;
      var maxText = 12;
      var lines = await extractText(doc, maxText, function (p, total) {
        if (my !== state.runId) return;
        setBusy('读取 Datasheet · ' + file.name, '正在提取文字层（第 ' + p + ' / ' + total + ' 页）…', 0.08 + 0.55 * p / total);
      });
      if (my !== state.runId) return;
      var metaTitle = '';
      try { var meta = await doc.getMetadata(); metaTitle = (meta && meta.info && meta.info.Title) || ''; } catch (e) {}
      var chars = lines.join('').replace(/\s+/g, '').length;
      var result = parseLines(lines);
      var model = guessModel(lines, file.name, metaTitle);
      if (!result.vals.model) {
        result.vals.model = { val: model, line: 'PDF 首页 / 文件名', fallback: false };
        result.count++;
      }
      var needOcr = chars < 120 || (result.count < 3 && chars < 900);
      if (needOcr) {
        await startOcr(file.name, doc);
        return;
      }
      state.lines = lines;
      renderReview(result, { fileName: file.name, usedOcr: false, ocrPages: Math.min(5, doc.numPages) });
    } catch (e) {
      if (my !== state.runId) return;
      setError('读取 PDF 失败：' + (e && e.message ? e.message : e) + '。请确认文件是有效的 PDF 数据手册。');
    }
  }

  function init() {
    var btn = $('importBtn');
    var fi = $('importFile');
    if (!btn || !fi || !$('dsMask')) return;
    btn.addEventListener('click', function () { fi.value = ''; fi.click(); });
    fi.addEventListener('change', function () {
      if (fi.files && fi.files[0]) handleFile(fi.files[0]);
    });
    $('dsClose').addEventListener('click', closeMask);
    $('dsCancel').addEventListener('click', closeMask);
    $('dsApply').addEventListener('click', applyImport);
    $('dsMask').addEventListener('click', function (e) { if (e.target === $('dsMask')) closeMask(); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !$('dsMask').hidden) closeMask();
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
