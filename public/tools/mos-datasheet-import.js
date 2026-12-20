/* ============================================================
 * MOS 损耗计算书 · MOSFET Datasheet (PDF) 导入
 * ------------------------------------------------------------
 * 纯浏览器端解析：PDF.js 提取文字层；扫描件/图片型 PDF 自动
 * 回退到 Tesseract.js OCR（英文，前 5 页）。文件不上传服务器。
 * 识别参数后弹出核对表：逐项勾选/改数，同时核对「测试条件」
 * 与「电路工作条件」（可直接在弹窗里修改工作条件），应用后
 * 由主计算脚本重算并在页顶给出越限 / 条件不一致等提示。
 * 依赖：./vendor/pdfjs/*、./vendor/tesseract/*（同源静态资源，点击时才加载）
 * ============================================================ */
(function () {
  'use strict';

  var SCRIPT = document.currentScript;
  var BASE = (SCRIPT && SCRIPT.src ? SCRIPT.src : location.href).replace(/[^/]+$/, '');
  var VENDOR = BASE + 'vendor/';
  var META_KEY = 'mos-loss-import-v1';

  /* ---------------- 可导入字段 ---------------- */
  var FIELDS = [
    { k: 'model',  label: '器件型号', unit: '',   type: 'text', hint: '文档标识，不参与计算' },
    { k: 'vgsth25', label: 'Vgs(th) 典型值', unit: 'V',  hint: '25 ℃ 阈值电压' },
    { k: 'rdson25', label: 'Rdson 典型值',  unit: 'Ω',  hint: '25 ℃ 导通电阻' },
    { k: 'qg',     label: '总栅电荷 Qg',    unit: 'nC', hint: 'Total gate charge' },
    { k: 'qgs',    label: '栅源电荷 Qgs',   unit: 'nC', hint: 'Gate-source charge（计算书未直接引用，供核对）' },
    { k: 'qgd',    label: '栅漏电荷 Qgd',   unit: 'nC', hint: 'Gate-drain / Miller charge' },
    { k: 'qrr',    label: '反向恢复电荷 Qrr', unit: 'nC', hint: 'Reverse recovery charge' },
    { k: 'ciss0',  label: '输入电容 Ciss',  unit: 'pF', hint: 'Input capacitance' },
    { k: 'crss0',  label: '反向传输电容 Crss', unit: 'pF', hint: 'Reverse transfer capacitance' },
    { k: 'cossEr', label: '等效输出电容 Coss(er)', unit: 'pF', hint: 'Energy-related output capacitance' },
    { k: 'crssEr', label: '等效 Crss(er)',  unit: 'pF', hint: 'Energy-related reverse transfer capacitance' },
    { k: 'idss',   label: '漏电流 Idss',    unit: 'µA', hint: 'Zero gate voltage drain current' },
    { k: 'vsd',    label: '体二极管压降 Vsd', unit: 'V', hint: 'Body diode forward voltage' }
  ];

  /* 电路工作条件（与计算书 1.2 节 data-k 一一对应） */
  var WORK = [
    { k: 'vds',      label: '母线电压 Vds',       unit: 'V'  },
    { k: 'i',        label: '关断电流 I',         unit: 'A'  },
    { k: 'irms',     label: '有效值电流 Irms',    unit: 'A'  },
    { k: 'fkHz',     label: '开关频率 f',         unit: 'kHz' },
    { k: 'duty',     label: '占空比 D',           unit: ''   },
    { k: 'vdrive',   label: '驱动电压 Vdrive',    unit: 'V'  },
    { k: 'vplateau', label: '米勒平台电压 Vpl',   unit: 'V'  },
    { k: 'vsat',     label: '推挽下管压降 Vsat',  unit: 'V'  },
    { k: 'ron',      label: '开通回路电阻 Ron',   unit: 'Ω'  },
    { k: 'roff',     label: '关断回路电阻 Roff',  unit: 'Ω'  },
    { k: 'td',       label: '内置固定死区 Td',    unit: 'ns' },
    { k: 'tdmax',    label: '所需最大死区 Td_max', unit: 'ns' }
  ];

  /* ---------------- 解析规则 ----------------
   * re: 主匹配（按优先级顺序，命中任一即可）
   * fallback: 主匹配无结果时的次级匹配（如 Coss(er) → Coss）
   * unit: 单位正则（不带 ^$，全局匹配用）
   * kind: res / volt / charge / cap / cur，用于单位换算
   * min/max: 识别值合理范围（换算后）
   * abs: 取绝对值（阈值/漏电流/二极管压降，兼容 P 沟道手册的负号）
   * near: 标签行前后搜索多行（处理跨行合并单元格，如 RDS(on) 多 VGS 条件）
   */
  var RULES = [
    { k: 'vgsth25', re: [/V\s*[_\-]?\s*G\s*S\s*\(?\s*th\s*\)?/i, /gate[\s-]*(?:to[\s-]*)?source\s+threshold\s+voltage/i, /gate\s+threshold\s+voltage/i, /threshold\s+voltage/i],
      unit: '(?:m\\s*V|V)(?![A-Za-z])|\\\\?[%4]|\\\\$', kind: 'volt', abs: true, min: 0.2, max: 20 },
    { k: 'rdson25', re: [/R\s*[_\-]?\s*D\s*S\s*\(?\s*on\s*\)?/i, /drain[\s-]+(?:to[\s-]+)?source\s+on[\s-]+(?:state\s+)?resistance/i, /source\s+on[\s-]+(?:state\s+)?resistance/i, /static\s+drain[\s-]+source\s+on[\s-]+resistance/i, /on[\s-]+state\s+resistance/i],
      unit: '(?:\\bm\\s*)?(?:Ω|ohms?)(?![A-Za-z])|\\bm\\s*o?\\s*[QO0Ω](?![A-Za-z])', kind: 'res', min: 0.00005, max: 100, near: 2 },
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

  /* 仅用于核对提示、不写入参数表的器件额定值 */
  var META_RULES = [
    { k: 'vdsmax', re: [/BV\s*[_\-]?\s*D\s*S\s*S/i, /drain[\s-]+(?:to[\s-]+)?source\s+(?:breakdown\s+)?voltage/i, /drain[\s-]*source\s+voltage\s+rating/i],
      unit: '(?:m\\s*V|V)(?![A-Za-z])|\\\\?[%4]|\\\\$', kind: 'volt', abs: true, min: 5, max: 2000 }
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

  function fmtNum(v) {
    if (!isFinite(v)) return '—';
    var n = Number(Number(v).toPrecision(4));
    return String(n === 0 ? 0 : n);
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
        if (rv >= rule.min && rv <= rule.max) { val = rv; }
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
    var toks = norm(line).split(/[ \t]+/).reverse();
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
      if (v != null) hits.push({ val: v, line: line, score: scoreRow(line), fallback: !!isFallback, idx: i });

      if (rule.near) {
        var anchorUnit = firstUnit(line, rule.unit);
        for (var j = Math.max(0, i - rule.near); j <= Math.min(lines.length - 1, i + rule.near); j++) {
          if (j === i) continue;
          var nearLine = lines[j];
          if (!nearLine || /temperature\s+coeff|temp\.?\s*coeff/i.test(nearLine)) continue;
          if (rule.exclude && rule.exclude.test(nearLine)) continue;
          var nv = extractRow(nearLine, rule);
          if (nv == null && anchorUnit) nv = finishValue(trailingNumbers(nearLine), anchorUnit, rule);
          if (nv != null) hits.push({ val: nv, line: nearLine, score: scoreRow(nearLine), fallback: !!isFallback, idx: j });
        }
      }
    }
    if (!hits.length) return null;
    hits.sort(function (a, b) { return b.score - a.score; });
    return hits[0];
  }

  /* ---------------- 测试条件提取 ---------------- */
  function parseCondFields(line) {
    var s = norm(line), c = {}, m;
    if ((m = /V\s*GS(?:\s*\(\s*th\s*\))?\s*[=:]\s*([-+]?\d+(?:\.\d+)?)\s*V/i.exec(s))) c.vgs = m[1] + ' V';
    else if ((m = /\(\s*([-+]?\d+(?:\.\d+)?)\s*V\s*\)/.exec(s))) c.vgs = m[1] + ' V';

    if (/V\s*DS\s*[=:]\s*V\s*GS/i.test(s)) c.vds = 'VGS';
    else if ((m = /V\s*DS\s*[=:]\s*([-+]?\d+(?:\.\d+)?)\s*V/i.exec(s))) c.vds = m[1] + ' V';

    if ((m = /I\s*(?:SD|DS|D|F)\s*[=:]\s*([-+]?\d+(?:\.\d+)?)\s*([munµμvp]?)\s*A/i.exec(s))) {
      var pre = (m[2] || '').toLowerCase();
      c.id = m[1] + ' ' + (pre === 'm' ? 'mA' : (pre ? 'µA' : 'A'));
    }
    if (!c.vds && (m = /(?:^|[,\s])V\s*[=:]\s*([-+]?\d+(?:\.\d+)?)\s*V(?![A-Za-z])/i.exec(s))) c.vds = m[1] + ' V';
    if (!c.id && (m = /(?:^|[,\s])I\s*[=:]\s*([-+]?\d+(?:\.\d+)?)\s*([munµμ]?)\s*A(?![A-Za-z])/i.exec(s))) {
      var pre2 = (m[2] || '').toLowerCase();
      c.id = m[1] + ' ' + (pre2 === 'm' ? 'mA' : (pre2 ? 'µA' : 'A'));
    }
    if ((m = /(?:ƒ|f)\s*[=:]\s*([-+]?\d+(?:\.\d+)?)\s*(MHz|kHz|Hz)/i.exec(s))) c.f = m[1] + ' ' + m[2];
    return c;
  }

  function hasAnyCond(c) {
    return !!(c && (c.vgs || c.vds || c.id || c.f));
  }

  function condText(c) {
    if (!c) return '';
    var parts = [];
    if (c.vgs) parts.push('VGS=' + c.vgs);
    if (c.vds) parts.push('VDS=' + c.vds);
    if (c.id) parts.push('ID=' + c.id);
    if (c.f) parts.push('f=' + c.f);
    return parts.join(' · ');
  }

  function condCount(c) {
    return ['vgs', 'vds', 'id', 'f'].filter(function (k) { return !!(c && c[k]); }).length;
  }

  function condCount(c) {
    return ['vgs', 'vds', 'id', 'f'].filter(function (k) { return !!(c && c[k]); }).length;
  }

  function attachCond(lines, hit) {
    var c = parseCondFields(hit.line);
    // 表格中同栏相邻行共用测试条件行（如 Ciss/Crss 与 Coss 共用、Qgs 与 Qgd 同组）：
    // 本行条件不足 2 项时才从最近邻行补齐，且最多补到 2 项即停，避免串到其它测试行（如 gfs 的 VDS=4V）
    if (hit.idx != null && condCount(c) < 2) {
      for (var d = 1; d <= 2 && condCount(c) < 2; d++) {
        [hit.idx - d, hit.idx + d].forEach(function (j) {
          if (condCount(c) >= 2 || j < 0 || j >= lines.length) return;
          var nc = parseCondFields(lines[j]);
          if (!hasAnyCond(nc)) return;
          ['vgs', 'vds', 'id', 'f'].forEach(function (k) {
            if (!c[k] && nc[k]) c[k] = nc[k];
          });
        });
      }
    }
    hit.cond = c;
    hit.condText = condText(c);
  }

  /* 多数手册首页/参数摘要页也有同名参数（条件不全）；优先只在 Electrical Characteristics 区域内解析 */
  function isTocLine(line) {
    return /\.{4,}|…{2,}|\s\.{2,}\s/.test(line);
  }

  function pickRegion(lines) {
    var start = -1, i, line;
    var headRe = /^(?:\d+(?:\.\d+)?\s+)?(?:(?:static|dynamic)\s+)?electrical\s+characteristics\b/i;
    for (i = 0; i < lines.length; i++) {
      line = norm(lines[i]);
      if (isTocLine(line)) continue;
      if (headRe.test(line) && line.length <= 110) { start = i; break; }
    }
    if (start < 0) {
      for (i = 0; i < lines.length; i++) {
        line = norm(lines[i]);
        if (isTocLine(line)) continue;
        if (/^(?:\d+(?:\.\d+)?\s+)?(?:static|dynamic)\s+characteristics\b/i.test(line) && line.length <= 110) { start = i; break; }
      }
    }
    if (start < 0) return lines;
    var end = lines.length;
    var stopRe = /^(?:\d+(?:\.\d+)?\s+)?(?:thermal\b|typical\s+(?:performance\s+)?characteristics\b|absolute\s+maximum\b|package\s+(?:outline|information|mechanical)\b|ordering\s+information\b|revision\s+history\b|table\s+of\s+contents\b)/i;
    for (i = start + 1; i < lines.length; i++) {
      line = norm(lines[i]);
      if (isTocLine(line)) continue;
      if (line.length <= 110 && stopRe.test(line)) { end = i; break; }
    }
    var slice = lines.slice(start, end);
    return slice.length >= 12 ? slice : lines;
  }

  function parseLines(allLines, opts) {
    opts = opts || {};
    var lines = pickRegion(allLines || []);
    var vals = {}, count = 0;
    RULES.forEach(function (rule) {
      var res = findInLines(lines, rule.re, rule, false);
      if (!res && rule.fallback) res = findInLines(lines, rule.fallback, rule, true);
      if (res) {
        // OCR 文本里的测试条件噪声大，不展示条件（页面仍有 OCR 警示条）
        if (opts.ocr) { res.cond = {}; res.condText = ''; } else attachCond(lines, res);
        vals[rule.k] = res; count++;
      }
    });
    if (vals.qg) {
      ['qgs', 'qgd'].forEach(function (k) {
        if (vals[k] && vals[k].val > vals.qg.val * 1.02) { delete vals[k]; count--; }
      });
    }
    var vdsmax = null;
    META_RULES.forEach(function (rule) {
      var res = findInLines(lines, rule.re, rule, false);
      if (res) { attachCond(lines, res); vdsmax = { val: res.val, line: res.line, condText: res.condText || '' }; }
    });
    return { vals: vals, count: count, vdsmax: vdsmax };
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
    var worker = await T.createWorker('eng', 1, {
      workerPath: VENDOR + 'tesseract/worker.min.js',
      corePath: VENDOR + 'tesseract/tesseract-core-simd-lstm.wasm.js',
      langPath: VENDOR + 'tesseract',
      workerBlobURL: false,
      gzip: true,
      logger: function () {}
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

  /* ---------------- 导入元数据与核对逻辑 ---------------- */
  var meta = null;            // 最近一次导入的来源 / 测试条件（本机 localStorage 持久化）
  var state = { runId: 0, doc: null, lines: [], fileName: '', usedOcr: false, result: null, info: null };

  function $(id) { return document.getElementById(id); }

  function buildMeta(result, info) {
    var fields = {};
    FIELDS.forEach(function (f) {
      var r = result.vals[f.k];
      if (!r) return;
      fields[f.k] = { cond: r.cond || {}, condText: r.condText || '', fallback: !!r.fallback };
    });
    return {
      v: 1,
      file: info.fileName || '',
      usedOcr: !!info.usedOcr,
      at: Date.now(),
      count: result.count || 0,
      vdsmax: result.vdsmax ? { val: result.vdsmax.val, condText: result.vdsmax.condText || '', line: String(result.vdsmax.line || '').slice(0, 160) } : null,
      fields: fields
    };
  }

  function saveMeta(m) {
    try {
      if (m) localStorage.setItem(META_KEY, JSON.stringify(m));
      else localStorage.removeItem(META_KEY);
    } catch (e) {}
  }

  function readPageParams() {
    var o = {};
    document.querySelectorAll('input.p[data-k]').forEach(function (el) {
      var k = el.getAttribute('data-k');
      if (k === 'model') return;
      var n = Number(el.value);
      if (isFinite(n)) o[k] = n;
    });
    return o;
  }

  function condOf(m, k) {
    return (m && m.fields && m.fields[k] && m.fields[k].cond) || {};
  }

  /* 条件核对：返回 {level, html} 列表（弹窗与页面共用） */
  function evaluate(params, m, opts) {
    var out = [];
    if (!m) return out;
    opts = opts || {};
    var num = function (v) { var n = Number(v); return isFinite(n) ? n : null; };
    var vds = num(params.vds);
    var rated = m.vdsmax ? num(m.vdsmax.val) : null;
    if (rated != null && vds != null) {
      if (vds > rated * 1.001) {
        out.push({ level: 'err', html: '<span class="ca-tag">越限</span><b>母线电压超出器件额定：</b>当前工作条件 V<sub>ds</sub> = ' + fmtNum(vds) + ' V，高于手册额定 V<sub>DS(max)</sub> = ' + fmtNum(rated) + ' V。请确认器件型号或工作条件。' });
      } else if (vds > rated * 0.8) {
        out.push({ level: 'warn', html: '<span class="ca-tag">降额</span>母线电压 V<sub>ds</sub> = ' + fmtNum(vds) + ' V，已达额定 V<sub>DS(max)</sub> ' + fmtNum(rated) + ' V 的 ' + Math.round(vds / rated * 100) + '%（超过 80% 降额线），请确认是否留足电压裕量。' });
      }
    }

    var vdrive = num(params.vdrive);
    var tvg = parseFloat(condOf(m, 'qg').vgs);
    if (vdrive != null && isFinite(tvg) && Math.abs(Math.abs(vdrive) - Math.abs(tvg)) > 0.6) {
      var btn = opts.dialog ? ' <button type="button" class="ds-link" data-ds-use="vdrive">将驱动电压设为 ' + fmtNum(Math.abs(tvg)) + ' V</button>' : '';
      out.push({ level: 'warn', html: '<span class="ca-tag">条件</span>驱动电压 V<sub>drive</sub> = ' + fmtNum(vdrive) + ' V 与手册 Q<sub>g</sub> 测试条件 V<sub>GS</sub> = ' + fmtNum(tvg) + ' V 不一致：Q<sub>g</sub>/Q<sub>gd</sub> 随 |V<sub>GS</sub>| 升高而增大，直接套用会使驱动损耗与开关时间偏离手册值。' + btn });
    }

    var tvds = Math.abs(parseFloat(condOf(m, 'cossEr').vds || condOf(m, 'crssEr').vds));
    if (vds != null && isFinite(tvds) && vds > tvds * 1.2) {
      out.push({ level: 'info', html: '<span class="ca-tag">说明</span>C<sub>oss(er)</sub> / C<sub>rss(er)</sub> 手册测试于 V<sub>DS</sub> = ' + fmtNum(tvds) + ' V，当前母线 V<sub>ds</sub> = ' + fmtNum(vds) + ' V；电容随 V<sub>DS</sub> 升高而下降，直接采用该值计算泄放损耗偏保守（偏大）。' });
    }

    var tId = Math.abs(parseFloat(condOf(m, 'qrr').id));
    var cur = num(params.i);
    if (cur != null && isFinite(tId) && tId > 0 && (Math.abs(cur) > tId * 1.2 || Math.abs(cur) < tId * 0.3)) {
      out.push({ level: 'info', html: '<span class="ca-tag">说明</span>Q<sub>rr</sub> 手册测试电流 I<sub>D</sub> ≈ ' + fmtNum(tId) + ' A，当前关断电流 ' + fmtNum(cur) + ' A；反向恢复电荷随测试电流、di/dt 明显变化，按手册值计算仅供估算。' });
    }
    return out;
  }

  function sourceHtml(m) {
    var parts = ['<b>已导入 Datasheet：</b>' + esc(m.file || 'PDF') + (m.usedOcr ? '（OCR 识别）' : '（文字层解析）') + ' · ' + m.count + ' 项参数'];
    if (m.vdsmax && isFinite(Number(m.vdsmax.val))) {
      parts.push('手册 V<sub>DS(max)</sub> = <b>' + fmtNum(Number(m.vdsmax.val)) + ' V</b>' + (m.vdsmax.condText ? '（' + esc(m.vdsmax.condText) + '）' : ''));
    }
    var cs = [];
    [['vgsth25', 'Vgs(th)'], ['rdson25', 'Rdson'], ['qg', 'Qg'], ['qgd', 'Qgd'], ['cossEr', 'Coss(er)'], ['vsd', 'Vsd']].forEach(function (p) {
      var t = (m.fields && m.fields[p[0]] && m.fields[p[0]].condText) || '';
      if (t) cs.push(p[1] + '：' + esc(t));
    });
    if (cs.length) parts.push('主要测试条件：' + cs.join('；'));
    var near = [];
    FIELDS.forEach(function (f) { if (m.fields && m.fields[f.k] && m.fields[f.k].fallback) near.push(f.label); });
    if (near.length) parts.push('近似项（手册未直接给出，取同族参数）：' + esc(near.join('、')));
    parts.push('温度系数 θ₁ / θ₂ 未从手册提取，沿用计算书设定（可在 1.1 节修改）；导入后如有条件不匹配会在本区提示。');
    return parts.join('<br>');
  }

  function installHook() {
    window.__mosImportChecks = function (P) {
      if (!meta) return [];
      var params = (P && typeof P === 'object') ? P : readPageParams();
      var items = evaluate(params, meta, { dialog: false });
      return [{ level: 'src', html: sourceHtml(meta) }].concat(items);
    };
  }

  /* ---------------- 界面 ---------------- */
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

  function workHtml() {
    var html = '<div class="ds-work-grid">';
    WORK.forEach(function (w) {
      var cur = document.querySelector('[data-k="' + w.k + '"]');
      var v = cur ? cur.value : '';
      html += '<label class="ds-work-item"><span class="ds-work-name">' + esc(w.label) + '</span>' +
        '<input type="number" step="any" data-ds-work="' + w.k + '" value="' + esc(v) + '" aria-label="' + esc(w.label) + '">' +
        '<span class="ds-unit">' + esc(w.unit) + '</span></label>';
    });
    return html + '</div>';
  }

  function renderReview(result, info) {
    state.result = result;
    state.info = info;
    state.meta = buildMeta(result, info);
    var vals = result.vals || {};
    var html = '';
    if (info.usedOcr) html += '<div class="ds-warn">OCR 为图像识别，小数点 / 数字可能被误读，测试条件也可能不完整，请逐项对照数据手册核对后再应用。</div>';
    html += '<div class="ds-info">从 <b>' + esc(info.fileName) + '</b> 识别到 <b>' + result.count + '</b> 项参数' +
      (info.usedOcr ? '（OCR 识别）' : '') + '。请核对后勾选应用；未勾选项保留当前值，未识别项可手动填写后勾选。</div>';

    // 手册额定值 + 主要测试条件摘要
    var summary = [];
    if (result.vdsmax) summary.push('手册 V<sub>DS(max)</sub> = <b>' + fmtNum(result.vdsmax.val) + ' V</b>');
    var condKeys = [['vgsth25', 'Vgs(th)'], ['rdson25', 'Rdson'], ['qg', 'Qg'], ['qgd', 'Qgd'], ['ciss0', 'Ciss'], ['cossEr', 'Coss(er)'], ['vsd', 'Vsd']];
    var condParts = [];
    condKeys.forEach(function (p) {
      var r = vals[p[0]];
      if (r && r.condText) condParts.push(p[1] + '：' + esc(r.condText));
    });
    if (condParts.length) summary.push('主要测试条件：' + condParts.join('；'));
    if (summary.length) html += '<div class="ds-meta">' + summary.join('<br>') + '</div>';

    html += '<div class="ds-sec">① 器件特性参数 <small>勾选要写入计算书的项；数值可手动修改</small></div>';
    html += '<div class="ds-row head"><span></span><span>参数</span><span>数值</span><span>单位</span><span>手册依据 / 测试条件</span></div>';
    FIELDS.forEach(function (f) {
      var r = vals[f.k];
      var has = !!r;
      var quote = has ? norm(r.line).slice(0, 140) : '未识别';
      if (has && r.fallback) quote += '（近似值）';
      var cond = (has && r.condText) ? ('测试条件：' + r.condText) : '';
      var v = has ? r.val : '';
      html += '<div class="ds-row' + (has ? '' : ' off') + '">' +
        '<input type="checkbox" data-ds-check="' + f.k + '"' + (has ? ' checked' : '') + ' aria-label="采用 ' + esc(f.label) + '">' +
        '<span class="ds-name" title="' + esc(f.hint || '') + '">' + esc(f.label) + '</span>' +
        '<input class="ds-val" data-ds-val="' + f.k + '" type="' + (f.type === 'text' ? 'text' : 'number') + '"' +
        (f.type === 'text' ? '' : ' step="any"') + ' value="' + esc(v) + '" aria-label="' + esc(f.label) + '">' +
        '<span class="ds-unit">' + esc(f.unit) + '</span>' +
        '<span class="ds-src" title="' + esc(has ? (cond ? cond + ' ｜ ' : '') + norm(r.line) : '未识别') + '">' +
          (cond ? '<span class="ds-cond">' + esc(cond) + '</span>' : '') +
          '<span class="ds-quote">' + esc(quote) + '</span>' +
        '</span>' +
        '</div>';
    });

    html += '<div class="ds-sec">② 电路工作条件 <small>已带入计算书当前值；请按本次应用电路确认 / 修改，应用时一并写入并重算</small></div>';
    html += workHtml();
    html += '<div class="ds-checks" id="dsChecks"></div>';

    if (result.count < 4 && !info.usedOcr) {
      html += '<div class="ds-hint">识别到的参数较少，若是扫描件或文字层异常，可 <button type="button" class="ds-link" id="dsOcrBtn">改用 OCR 识别前 ' + info.ocrPages + ' 页</button>。</div>';
    }
    $('dsBody').innerHTML = html;
    $('dsTitle').textContent = '核对识别结果 · ' + info.fileName;
    $('dsApply').disabled = result.count === 0;
    var ocrBtn = $('dsOcrBtn');
    if (ocrBtn) ocrBtn.addEventListener('click', function () { startOcr(info.fileName, state.doc); });
    syncChecks();
  }

  function dialogParams() {
    var params = readPageParams();
    document.querySelectorAll('[data-ds-val]').forEach(function (inp) {
      var k = inp.getAttribute('data-ds-val');
      var chk = document.querySelector('[data-ds-check="' + k + '"]');
      if (!chk || !chk.checked || inp.value === '') return;
      if (k === 'model') { params.model = inp.value; return; }
      var n = Number(inp.value);
      if (isFinite(n)) params[k] = n;
    });
    WORK.forEach(function (w) {
      var el = document.querySelector('[data-ds-work="' + w.k + '"]');
      if (!el) return;
      var n = Number(el.value);
      if (el.value !== '' && isFinite(n)) params[w.k] = n;
    });
    return params;
  }

  function syncChecks() {
    var box = $('dsChecks');
    if (!box) return;
    var m = state.meta;
    var items = evaluate(dialogParams(), m, { dialog: true });
    var html = '';
    if (!items.length) html += '<div class="ds-check info"><span class="ca-tag">核对</span>未发现明显的条件冲突；请仍按数据手册逐项核对数值与单位后再应用。</div>';
    items.forEach(function (it) {
      var cls = it.level === 'err' ? ' err' : (it.level === 'warn' ? ' warn' : ' info');
      html += '<div class="ds-check' + cls + '">' + it.html + '</div>';
    });
    box.innerHTML = html;
  }

  function readWorkRaw() {
    var raw = {};
    WORK.forEach(function (w) {
      var el = document.querySelector('[data-ds-work="' + w.k + '"]');
      raw[w.k] = el ? String(el.value).trim() : '';
    });
    return raw;
  }

  function validateWork(raw) {
    var errs = {}, labels = {};
    WORK.forEach(function (w) { labels[w.k] = w.label; });
    var num = function (k) { return raw[k] === '' ? NaN : Number(raw[k]); };
    ['vds', 'vdrive', 'vplateau', 'fkHz', 'ron', 'roff'].forEach(function (k) {
      if (!isFinite(num(k)) || num(k) <= 0) errs[k] = '必须大于 0';
    });
    ['i', 'irms', 'vsat', 'td', 'tdmax'].forEach(function (k) {
      if (!isFinite(num(k)) || num(k) < 0) errs[k] = '不能为负';
    });
    if (!isFinite(num('duty')) || num('duty') < 0 || num('duty') > 1) errs.duty = '需在 0–1 之间';
    return { errs: errs, labels: labels };
  }

  function markWorkErrors(errs) {
    WORK.forEach(function (w) {
      var el = document.querySelector('[data-ds-work="' + w.k + '"]');
      if (el) el.classList.toggle('invalid', !!errs[w.k]);
    });
  }

  function applyImport() {
    var raw = readWorkRaw();
    var v = validateWork(raw);
    var badKeys = Object.keys(v.errs);
    if (badKeys.length) {
      markWorkErrors(v.errs);
      var box = $('dsChecks');
      if (box) {
        box.innerHTML = '<div class="ds-check err"><span class="ca-tag">无效</span>工作条件填写有误：' +
          badKeys.map(function (k) { return esc(v.labels[k]) + '（' + v.errs[k] + '）'; }).join('；') + '，请修正后再应用。</div>';
      }
      return;
    }
    markWorkErrors({});

    var applied = 0;
    FIELDS.forEach(function (f) {
      var chk = document.querySelector('[data-ds-check="' + f.k + '"]');
      var inp = document.querySelector('[data-ds-val="' + f.k + '"]');
      if (!chk || !inp || !chk.checked) return;
      var val = String(inp.value || '').trim();
      if (!val) return;
      var target = document.querySelector('[data-k="' + f.k + '"]');
      if (!target) return;
      if (f.type === 'text') {
        target.value = val;
      } else {
        var num = Number(val);
        if (!isFinite(num)) return;
        target.value = String(num);
      }
      target.dispatchEvent(new Event('input', { bubbles: true }));
      applied++;
    });

    var workChanged = 0;
    WORK.forEach(function (w) {
      var target = document.querySelector('[data-k="' + w.k + '"]');
      if (!target) return;
      var val = String(Number(raw[w.k]));
      if (target.value !== val) {
        target.value = val;
        target.dispatchEvent(new Event('input', { bubbles: true }));
        workChanged++;
      }
    });

    if (!applied && !workChanged) {
      var info = document.querySelector('.ds-info');
      if (info) info.innerHTML = '请至少勾选一项并填写有效数值。';
      return;
    }

    meta = state.result ? buildMeta(state.result, state.info || {}) : null;
    saveMeta(meta);
    if (window.__mosRefresh) window.__mosRefresh();

    var hasErr = false;
    if (meta) {
      hasErr = evaluate(readPageParams(), meta, { dialog: false }).some(function (x) { return x.level === 'err'; });
    }
    closeMask();
    // 应用后由本脚本给出导入结果提示（主脚本 render 会把状态重置为「已同步」）
    var st = $('status');
    if (st) {
      var msg = '已导入 ' + applied + ' 项参数' + (workChanged ? '，更新 ' + workChanged + ' 项工作条件' : '');
      if (hasErr) { st.textContent = msg + ' · 请查看上方核对提示'; st.className = 'status bad'; }
      else { st.textContent = msg; st.className = 'status'; }
    }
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
      var result = parseLines(lines, { ocr: true });
      if (!result.vals.model) {
        result.vals.model = { val: guessModel(lines, fileName, ''), line: 'PDF 首页 / 文件名', fallback: false, condText: '' };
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
    state.result = null;
    state.info = null;
    state.meta = null;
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
      try { var md = await doc.getMetadata(); metaTitle = (md && md.info && md.info.Title) || ''; } catch (e) {}
      var chars = lines.join('').replace(/\s+/g, '').length;
      var result = parseLines(lines);
      var model = guessModel(lines, file.name, metaTitle);
      if (!result.vals.model) {
        result.vals.model = { val: model, line: 'PDF 首页 / 文件名', fallback: false, condText: '' };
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

    try {
      var saved = JSON.parse(localStorage.getItem(META_KEY) || 'null');
      if (saved && saved.v === 1 && saved.fields) meta = saved;
    } catch (e) {}
    installHook();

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

    var body = $('dsBody');
    body.addEventListener('input', function (e) {
      var t = e.target;
      if (!t || !t.matches) return;
      if (t.matches('[data-ds-work]')) {
        t.classList.remove('invalid');
        syncChecks();
      } else if (t.matches('[data-ds-val]')) {
        syncChecks();
      }
    });
    body.addEventListener('change', function (e) {
      var t = e.target;
      if (t && t.matches && t.matches('[data-ds-check]')) syncChecks();
    });
    body.addEventListener('click', function (e) {
      var t = e.target;
      if (t && t.getAttribute && t.getAttribute('data-ds-use') === 'vdrive') {
        var m = state.meta || (state.result ? buildMeta(state.result, state.info || {}) : null);
        var tv = parseFloat(condOf(m, 'qg').vgs);
        var inp = body.querySelector('[data-ds-work="vdrive"]');
        if (inp && isFinite(tv)) {
          inp.value = String(Math.abs(tv));
          inp.classList.remove('invalid');
          syncChecks();
        }
      }
    });

    var resetBtn = $('resetBtn');
    if (resetBtn) {
      resetBtn.addEventListener('click', function () {
        meta = null;
        saveMeta(null);
        if (window.__mosRefresh) window.__mosRefresh();
      });
    }

    if (window.__mosRefresh) window.__mosRefresh();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
