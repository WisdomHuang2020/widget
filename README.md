# Power Widget — 电源 · 照明 · 光学工程工具集

面向电源、照明与光学工程的在线工具集。
计算类工具在给出结果的同时，明确公式、假设、边界条件与偏差方向，使结论可手工复核。

**线上地址**：https://widget.power-knowledge.tech/
**兜底通道**：https://wisdomhuang2020.github.io/widget/

## 计算工具

| 工具 | 路由 | 说明 |
|---|---|---|
| 切相调压计算器 | `/phase` | 由未切相有效值 U₀ 与触发角 α，求晶闸管/双向可控硅斩波后的电压有效值。含全程曲线与 10° 步进枚举表 |
| 锂电池续航与充电时间 | `/battery` | 按电池/功耗/使用模式/充电参数四组输入，估算低功耗产品的综合续航与实际充电时间，并逐步展开中间量 |
| 色容差计算工具 | `/tools/color-tolerance.html` | 独立单文件 HTML：CIE 1931 色坐标 / CCT+Duv → MacAdam 椭圆与美标、欧标 SDCM |
| 光谱数据提取工具 | `/tools/spectrum-extract.html` | 独立单文件 HTML：从光谱曲线图片定标坐标轴、提取曲线并导出 CSV |
| UGR 灯具眩光值计算器 | `/tools/ugr-calculator.html` | 独立单文件 HTML：IES LM-63 → CIE 190:2010 目录法完整 UGR 数表，可导出 CSV |
| 多功能照明计算器 | `/tools/multi-function-lighting-calculator.html` | 独立单文件 HTML：输入 SPD，综合计算色度、色温、显色指数与光度参数 |
| 混色温计算器 | `/tools/mixed-color-temperature-calculator.html` | 独立单文件 HTML：两路光源三刺激值相加，可调占空比求混合色坐标 / 光通量 / CCT；方案 A 上下分区，左栏为结果卡 + 紧凑色容差卡（目标色温 `3000 K` 同行、混合色坐标单行；末块弹性填满，底边与右栏齐平），右栏 CIE 图卡与左栏等高且等比填满，绿色混合点可拖动并联动滑块，显示相对 ANSI C78.377-2024 目标中心点的色容差；目标色温混色表支持「最优化各目标色温」，逐行以 0.1% 步长遍历 1001 个占空比，取该色温下最小 SDCM 并写回该行占空比 |
| MOS 损耗计算书 | `/tools/mos-loss-calculator.html` | 独立单文件 HTML：基于 100℃ 结温假设，计算开关交叉 / 导通 / 驱动 / 体二极管 / 反向恢复损耗，含 ZVS 修正系数，参数可调实时重算；支持「导入 Datasheet」：选 PDF 后在浏览器本机解析（PDF.js 文字层，扫描件自动回退 Tesseract OCR），提取 Vgs(th)/Rdson/Qg/Qgs/Qgd/Qrr/Ciss/Crss/Coss(er)/Crss(er)/Idss/Vsd/型号，并提取手册额定 VDS(max) 与各项测试条件；核对弹窗分「器件特性参数」（逐项标注测试条件与手册原文）与「电路工作条件」（带入当前母线电压/电流/驱动电压/频率等 12 项，可直接改后随导入一并写入并重算）两区，实时校验工作条件与手册测试条件/额定值的差异；导入后在页顶提示来源、额定越限、80% 降额、驱动电压与 Qg 测试条件不一致等核对项，并对 t₄/t₈/死区 Td 可能出现负值的边界做钳零与提示，文件不上传服务器 |
| CPK 过程能力分析 | `/tools/cpk-calculator.html` | 独立单文件 HTML：拖入测试机导出的结果表，自动识别四种排布（配对/区间/CSV/ATE 块状），计算 Cpk / Ca / Cp 与规格占用率，给出分析结论与分布直方图，导出 Excel 报告；由 wx-seastar 站群原站迁入，算法脚本字节未变（双指纹：ExcelJS 最大块 `cb0cf0a3…`、CPK_CORE `f9f38364…`） |
| 读者留言 | `/feedback` | 读者指出计算错误或文档疏漏。留言不公开，仅作者在后台可见 |
| 后台 | `/admin` | 留言查看 / 标记 / 归档 / 删除、修改密码。不在导航中露出，直达访问 |
| 关于 | `/about` | 公式出处、假设口径、已知偏差方向、免责声明 |

六款独立工具是原样发布的单文件 HTML，放在 `public/tools/`，不经过 React 路由；
在 GitHub Pages 兜底站上 URL 前缀为 `/widget/tools/`。
默认配色与主站对齐（深墨 teal + 琥珀强调），仍为零依赖单文件，不加载任何外部资源；仅 MOS 损耗计算书在用户点击「导入 Datasheet」时才按需懒加载同源 `public/tools/vendor/` 下的 PDF.js 与 Tesseract.js（`pdfjs-dist@3.11.174`、`tesseract.js@5.1.1` + `eng`  traineddata），全部解析在本机浏览器完成。
六款工具页头均带「返回入口网站」按钮，指向 `https://www.widget.power-knowledge.tech/`；
同时提供 8 套主题切换，与主站共用 `pk-theme` 键（也支持 `?theme=` 指定），算法脚本不受影响。

## 技术栈

与姊妹站（interleaved-pfc / llc-design-tool / ahb-flyback / optical-calculator）保持一致：

- **构建**：Vite 6 + TypeScript 5.7（`tsc -b && vite build`）
- **框架**：React 19 + react-router-dom 7（**BrowserRouter**）
- **样式**：Tailwind CSS 4（`@tailwindcss/vite`，主题变量定义在 `src/index.css` 的 `@theme`）
- **图表**：recharts 2
- **公式**：KaTeX（经 `InlineMath` / `MathBlock` 组件渲染）
- **图标**：lucide-react

主色为 teal（`--color-primary #0f766e` / `--color-primary-light #14b8a6` / `--color-primary-dark #134e4a`），
与站群其余站点（llc / ahb / interleavedpfc / 主入口）完全一致；amber（`#f59e0b`）只用于标记关键点。
各站之间不再以主色区分，辨识改由站点图标（favicon / 页头 logo）承担。
底色与语义色沿用统一深色设计系统。

## 本地开发

```bash
npm install
npm run dev      # 开发服务器
npm run build    # 类型检查 + 生产构建，产物在 dist/
npm run preview  # 预览生产构建
```

## 部署

双通道并行独立发布，同一份 `dist/` 喂两个目标：

| 通道 | 工作流 | 目标 |
|---|---|---|
| 自有域名（正式） | `.github/workflows/deploy-lighthouse.yml` | 腾讯轻量云 `43.142.148.37` → `/var/www/widget` |
| GitHub Pages（兜底） | `.github/workflows/deploy.yml` | `https://wisdomhuang2020.github.io/widget/` |

`vite.config.ts` 中 `base: './'` + BrowserRouter，使同一份产物在根路径与 `/widget/` 子路径下
都能正确解析。BrowserRouter 要求服务端把未知路径回落到 `index.html`：

- nginx：`try_files $uri $uri/ /index.html`
- GitHub Pages 无回落能力，构建时由 `scripts/copy-404.mjs` 复制 `index.html` → `404.html`

> 历史：2026-09-28 之前用的是 HashRouter（路由在 `#` 后，服务端不感知），
> 因此旧版 README 里「无需 try_files」的说法已不成立，此处已更正。

仓库 ↔ 域名 ↔ 实例 ↔ web 根 的对应关系见 `deploy/sites.yml`（单一真源）。

### 所需的 repository secrets

`LH_HOST` / `LH_USER` / `LH_ROOT` / `LH_SSH_KEY`（可选 `LH_PORT`）。
未配置时 `deploy-lighthouse.yml` 会优雅跳过并打印 notice —— 此时 **job 级仍显示成功**，
属「假绿」，判断是否真的部署了必须下钻到步骤级，确认 `Deploy to server over SSH` 是 `success` 而非 `skipped`。

## 读者留言（后端）

`/feedback` 与 `/admin` 依赖一个自建小后端，源码在 `server/`：

| 项 | 值 |
|---|---|
| 运行时 | Node 22（内置 `node:sqlite`，**零 npm 依赖**，服务器上无需 `npm install`） |
| 进程 | systemd `widget-api.service`，以 `www-data` 运行 |
| 监听 | `127.0.0.1:8791`（仅回环，不开放公网端口），由 nginx `location /api/` 反代 |
| 数据 | `/var/lib/widget-api/data.db`（SQLite，WAL 模式） |
| 代码 | `/opt/widget-api/` |

安全口径：

- 管理员密码用 **scrypt** 加盐哈希存储（参数内嵌于哈希串，便于日后升级），库内无法还原明文。
- 会话令牌为 32 字节随机串，数据库只存其 SHA-256；Cookie 为 `HttpOnly + SameSite=Strict + Secure`。
- 留言接口按 IP 限流（10 分钟 5 条 / 24 小时 20 条），另有蜜罐字段拦机器人。
- 不存读者明文 IP，只存加盐哈希用于反滥用计数，无法反查。
- 管理接口只接受同源请求（校验 `Origin`），挡 CSRF。

> ⚠️ **CI 不部署后端。** `deploy-lighthouse.yml` 只发布 `dist/`，
> `/opt/widget-api` 与数据库不在覆盖范围内，发布前端不会影响已有留言。
> 后端代码变更须手工同步，步骤见 [`server/README.md`](server/README.md)。

## 目录结构

```
├── .github/workflows/     # 双通道 CI/CD
├── deploy/sites.yml       # 部署对照表（单一真源）
├── server/                # 留言板后端（Node + SQLite + systemd）
│   ├── index.mjs          # HTTP 服务（零依赖）
│   ├── init-admin.mjs     # 管理员初始化 / 密码重置
│   ├── widget-api.service # systemd 单元
│   └── README.md          # 部署与运维手册
├── public/favicon.svg
├── reference/             # 重构前的原始单文件 HTML（数值口径溯源用）
└── src/
    ├── components/        # Layout / Header / Footer / 公式与输入控件
    ├── lib/               # 计算内核（纯函数，与页面解耦）
    │   ├── phaseControl.ts
    │   ├── battery.ts
    │   ├── format.ts
    │   └── api.ts         # 留言板 API 客户端
    ├── pages/             # Home / PhaseControl / Battery / Feedback / Admin / About
    ├── App.tsx
    ├── index.css          # Tailwind 主题与组件层
    └── main.tsx
```

**关于 `reference/`**：目录内为本站两个计算器重构前的原始单文件 HTML，
保留它是为了让公式与数值口径有据可查。页面逻辑以 `src/lib/` 下的纯函数为准。

## 数值一致性验证

重构不得改动任何计算结果。为证明这一点，`scripts/verify-numeric-parity.mjs`
**不比对"我重写的代码"，而是真实执行原始 HTML 里的代码**：

- **切相计算器**：从原始 HTML 中正则提取 `urmsRatio` 源码 → `eval` 成可调用函数 →
  与 `src/lib/phaseControl.ts` 逐点比对（0°→180°，步进 0.5°，共 361 点，含边界与浮点敏感点）。
- **电池计算器**：为原始 HTML 的 `<script>` 构造最小 DOM 桩，用 `node:vm` 把整段脚本
  **真实跑起来**，读取 14 个结果元素；再用同一输入调用新内核，按**完全相同的 `toFixed`
  格式**比对字符串 —— 数值与显示口径一并验证。覆盖 4 组用例（默认值、全量改动、
  按倍率模式、除零边界）。

```bash
npm run verify:parity
```

退出码 0 = 逐项等价；非 0 = 存在差异并打印明细，**不得发布**。

## 免责声明

所有计算结果均为工程近似值，仅供学习、研究与方案评估参考，不构成设计保证。
实际设计须结合器件数据手册、电芯规格书与实测波形综合判定。
