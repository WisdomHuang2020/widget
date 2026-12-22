# Power Widget 设计规格（Design Spec）

> 版本：v2.4.28（当前发布版；v2.4.6 为首次转码基准）
> 设计来源：用户确认的「A 站群同款 · 深墨 teal」方案，以及当前已上线页面的实拍截图  
> 证据文件：`.workbuddy/tmp/hero-v243.png`、`.workbuddy/tmp/sdcm-teal.png`、`.workbuddy/tmp/spectrum-teal.png`、`.workbuddy/tmp/ugr-teal.png`  
> 置信度声明：当前会话未检测到 Ardot MCP，无法读取设计节点的声明值（精确色值、间距、字阶均为推断自截图与已落地 CSS）。因此本规格属于**中高置信度视觉规格**，不是节点级像素契约。

---

## 1. 任务摘要

把「站群同款深墨 teal」这套视觉方案固化成可复用的 React 实现，并核对首页与六款独立工具入口的还原度。

本次转码范围：

- 站群设计 token（颜色、字体、圆角、边框、阴影）。
- 顶部导航与 Hero 区。
- 工具卡片（首页内部工具 + 六款独立工具入口共用同一组件）。
- 页脚、版本徽标、主题切换入口。

不属于本次转码范围：

- 六款独立工具的计算内核。色容差 / 光谱提取 / UGR / 多功能照明计算 / 混色温计算均为单文件 HTML，已通过最大 `<script>` 的 SHA-256 指纹校验；除 v2.4.18–v2.4.20 用户明确授权的混色温优化与交互增强外，不改写算法逻辑，避免引入计算偏差。React 层只统一入口卡片、路由与主题。v2.4.21 只改布局 CSS/DOM，脚本指纹不变；v2.4.22、v2.4.23 继续只改 CSS/DOM，脚本指纹仍不变。

---

## 2. 信息架构

```text
Power Widget
├── 顶部固定导航
│   ├── 品牌区：BrandMark + Power Widget + 版本徽标
│   ├── 主导航（v2.4.15 方案 B）：首页 / 在线计算▾ / 独立工具▾ / 留言 / 关于
│   │   ├── 在线计算▾：切相调压、电池估算
│   │   └── 独立工具▾：色容差、光谱提取、UGR、照明计算、混色温、MOS 损耗、CPK 分析
│   ├── 站群入口：power-knowledge.tech（新标签页）
│   └── 主题切换：ThemeSwitcher
├── 首页
│   ├── Hero：定位标签 + 主标题 + 说明 + 双 CTA
│   ├── 计算工具：切相调压、电池估算（2 列）
│   ├── 独立工具：色容差、光谱提取、UGR、照明计算、混色温、MOS 损耗、CPK 分析（3 列，新窗口）
│   ├── 本站原则：4 列说明卡
│   └── 使用提示条：左侧强调文案 + 右侧「查看公式出处与假设」
├── 功能页
│   ├── /phase 切相调压计算器
│   ├── /battery 锂电池续航与充电时间
│   ├── /feedback 读者留言
│   ├── /admin 管理后台
│   └── /about 公式、假设与版本说明
└── 独立工具（单文件 HTML，原样发布）
    ├── /tools/color-tolerance.html
    ├── /tools/spectrum-extract.html
    ├── /tools/ugr-calculator.html
    ├── /tools/multi-function-lighting-calculator.html
    └── /tools/mixed-color-temperature-calculator.html
```

---

## 3. 内容清单

### 3.1 顶部导航

| 位置 | 文案 | 形式 |
|---|---|---|
| 品牌 | `Power Widget` + `v{__APP_VERSION__}` | React Link + 版本徽标 |
| 主导航 | 首页 / 在线计算▾ / 独立工具▾ / 留言 / 关于 | 两个下拉按钮：在线计算含 2 项站内路由，独立工具含 5 款新窗口外链；其余为站内路由。点击展开，点击外部关闭，桌面与移动端共用分组数据 |
| 右侧 | 站群入口、主题切换 | 外链 + 下拉 |

### 3.2 首页 Hero

| 元素 | 文案 |
|---|---|
| 定位标签 | 电源 · 照明 · 光学工程工具集 |
| 主标题 | 把常用的工程计算 / 收进一个干净的工具集 |
| 说明 | 面向电源、照明与光学工程的在线工具集：切相调压、电池续航、色容差、光谱提取、UGR 眩光与混色温计算均可在此完成。计算类工具给出公式、假设与边界条件，结果可手工复核 —— 用于方案阶段快速定量，而不是替代实测。 |
| 主 CTA | 切相调压计算器 |
| 次 CTA | 锂电池续航估算 |
| 次级入口 | 独立工具：色容差计算工具 / 光谱数据提取工具 / UGR 灯具眩光值计算器 / 多功能照明计算器 / 混色温计算器 / MOS 损耗计算书（新窗口打开，不抢主 CTA 视觉重量） |

### 3.3 工具卡片字段

| 字段 | 内部工具 | 独立工具 |
|---|---|---|
| 图标 | Waves / BatteryCharging | Palette / ScanLine / Lightbulb / Calculator / Blend |
| 标题 | 切相调压计算器 / 锂电池续航与充电时间 | 色容差计算工具 / 光谱数据提取工具 / UGR 灯具眩光值计算器 / 多功能照明计算器 / 混色温计算器 / MOS 损耗计算书 |
| 副标题 | 英文小写字阶 | 英文小写字阶 |
| 描述 | 公式与用途说明 | 用途与数据边界说明 |
| 标签 | 3 个工程标签 | 无标签 |
| 跳转 | 站内路由 | 新窗口打开 |

### 3.4 六款工具内部内容（截图事实）

| 工具 | 顶部条 | 主要区块 |
|---|---|---|
| 色容差 | 青绿渐变标题条、版本 `1.0.1`、右侧返回入口与风格下拉 | 输入卡、基本参数 / 美标 SDCM / 欧标 SDCM 三卡、SDCM 模式表、CIE 色度图 |
| 光谱提取 | 青绿渐变标题条、版本 `1.1`、右侧返回入口与风格下拉 | 左侧三步控制栏（载入图片、坐标轴标定、曲线提取）、右侧棋盘透明画布 |
| UGR | 青绿渐变标题条、版本 `1.0`、右侧返回入口与风格下拉 | IES 输入区、操作按钮组、IES 文件信息网格、CIE 190:2010 计算结果网格 |
| 多功能照明计算 | 青绿渐变标题条、版本 `1.0.1`、右侧返回入口与风格下拉 | SPD 输入与光谱库、色度 / 色温 / 显色指数 / 光度结果表、图表区 |
| 混色温计算 | 青绿渐变标题条、返回入口与风格下拉同排 | 方案 A 上下分区（v2.4.23）：两路光源输入横铺顶部；中部左栏为滑块 + 计算结果卡 + 紧凑色容差卡（目标色温 K 单位与数字同行，混合色坐标压成一行；末块弹性填满，底边与右栏 CIE 卡齐平），右栏为与左栏等高的 CIE 图卡（canvas 等比放大填满、绿色混合点可拖动、框选放大、双击复位，标注目标中心点）；底部为目标色温混色表通栏，表格操作区含「最优化各目标色温」按钮，逐行写回占空比 |
| MOS 损耗 | 深蓝渐变文档头、返回入口与风格下拉同排 | 文档头（器件型号 / 开关频率 / 母线电压 / 占空比 / ZVS 修正 chips）；编辑工具条（恢复原始值 / 打印存 PDF）；KPI 卡（总损耗 / 最大项 / 导通 / 开关合计）；01 器件参数可编辑表；各损耗项公式推导与分步计算；损耗占比条形图 |

六款工具页头右侧统一增加：

- `← 返回入口网站` 按钮，指向 `https://www.widget.power-knowledge.tech/`。
- 8 套主题下拉，与 React 主站共用 `pk-theme`，`?theme=` 优先；主题只覆盖颜色变量与渐变，不改结构。

---

## 4. 视觉方向

- 关键词：**深墨、克制、工程感、站群一致**。
- 背景为近黑 `#0a0a0a`，卡片为 `#171717`，悬浮 Elevation 为 `#262626`。
- 主色 teal `#0f766e / #14b8a6 / #134e4a`，强调色 amber `#f59e0b`。
- 不用玻璃拟态、不用大块高饱和渐变；渐变只用于主标题文字与工具标题条。
- 字体以 Inter 为主，数字与英文副标题用 JetBrains Mono。
- 六款独立工具的标题条用 teal 渐变，与站群主色一致；正文仍保持深墨底。

---

## 5. 设计 token

| Token | 值 | 用途 |
|---|---|---|
| `--color-bg` | `#0a0a0a` | 页面背景 |
| `--color-surface` | `#171717` | 卡片、页头、页脚 |
| `--color-surface-elevated` | `#262626` | 输入框、悬浮态、次按钮 |
| `--color-border` | `#404040` | 默认描边 |
| `--color-border-light` | `#525252` | 悬浮描边 |
| `--color-text-primary` | `#f5f5f5` | 主文字 |
| `--color-text-secondary` | `#a3a3a3` | 正文说明 |
| `--color-text-muted` | `#737373` | 辅助说明、标签 |
| `--color-primary` | `#0f766e` | 主按钮、图标底 |
| `--color-primary-light` | `#14b8a6` | 高亮文字、图标、边框 |
| `--color-primary-dark` | `#134e4a` | 图标底、徽标底 |
| `--color-accent` | `#f59e0b` | 提示强调、工具标题第二词 |
| `--color-accent-light` | `#fbbf24` | 强调悬浮态 |
| `--color-success` | `#22c55e` | 通过 / 正常状态 |
| `--color-danger` | `#ef4444` | 失败 / 超限 |
| `--font-sans` | `Inter, system-ui, sans-serif` | 全局字体 |
| `--font-mono` | `JetBrains Mono, monospace` | 数字、英文副标题 |
| 卡片圆角 | `10px`（`card-surface`） | 工具卡 / 内容卡 |
| 控件圆角 | `6px`（`input-field` / `seg-btn`） | 输入、按钮 |
| 页头高度 | `64px` | 固定顶栏 |
| 主内容宽度 | `max-w-7xl` | 1280px 栅格 |

主题切换只覆盖颜色变量，不改结构、不改间距。`dark-teal` 与 `:root` 默认值一致，为本站原色。

---

## 6. 组件清单

| 组件 | 文件 | 职责 | 设计约束 |
|---|---|---|---|
| `Header` | `src/components/Header.tsx` | 固定导航、版本徽标、主题入口 | `h-16`、`bg-surface`、active 项 `text-primary-light bg-primary-dark/30`；内置 `NavDropdown` 组件渲染两个工具下拉，标签 `whitespace-nowrap` 防折行 |
| `BrandMark` | `src/components/BrandMark.tsx` | 站点图标 | 与站群图标一致，承担跨站辨识 |
| `ThemeSwitcher` | `src/components/ThemeSwitcher.tsx` | 8 套主题切换 | 只写 `html[data-theme]` |
| `ToolCard` | `src/components/ToolCard.tsx` | 首页工具卡统一实现 | 同一套 class，支持站内 Link 与外链 a |
| `SectionCard` | `src/components/SectionCard.tsx` | 带标题的内容卡 | `card-surface p-5 sm:p-6` |
| `StatCard` | `src/components/StatCard.tsx` | 结果数值卡 | 左竖条 + 标签 + 大号数值 |
| `Footer` | `src/components/Footer.tsx` | 页脚、版本、工具入口、免责声明 | 与 Header 共用 `__APP_VERSION__` |
| `Home` | `src/pages/Home.tsx` | Hero + 工具入口 + 原则 | 2 列内部工具、3 列独立工具（共 5 款） |

`ToolCard` 是本轮新增的复用组件。它把原先 Home 中两段重复的卡片 JSX 收敛成一个实现，视觉 class 保持逐字一致。

---

## 7. 布局与响应式

| 区块 | 桌面 | 平板 | 手机 |
|---|---|---|---|
| 页面容器 | `max-w-7xl mx-auto px-4` | 同左 | 同左 |
| Hero | `py-20`，标题 `text-5xl` | `py-16`，标题 `text-4xl` | 同平板 |
| 计算工具 | `md:grid-cols-2` | 2 列 | 1 列 |
| 独立工具 | `lg:grid-cols-3` | `md:grid-cols-2` | 1 列 |
| 本站原则 | `lg:grid-cols-4` | `sm:grid-cols-2` | 1 列 |
| 顶部导航 | 全量显示 | `md` 以下折叠 | 汉堡菜单 |
| 页脚 | 多列 | 缩减列数 | 单列堆叠 |

固定页头 `h-16`，主内容通过 Layout 留出顶部空间；锚点滚动使用 `scroll-behavior: smooth`。

---

## 8. 交互与动效

| 交互 | 行为 |
|---|---|
| 工具卡悬浮 | 边框变 `primary-light`，背景切到 `surface-elevated`，出现 `0 0 0 1px rgba(20,184,166,.10)` 外圈 |
| 卡片箭头 | 悬浮时 `text-primary-light` 并右移 `0.5px` |
| 主按钮悬浮 | 背景 `primary → primary-light` |
| 次按钮悬浮 | 边框变 `primary-light` |
| 导航项 active | `text-primary-light bg-primary-dark/30` |
| 工具下拉 | 点击展开 / 点击外部关闭；箭头 `rotate-180`；菜单项悬浮 `bg-primary-dark/20` + `text-primary-light` |
| Hero 标签圆点 | `animate-pulse` |
| 主题切换 | 即时覆盖 CSS 变量，无重排 |
| 独立工具 | `target="_blank" rel="noopener noreferrer"`，保留单文件 HTML 行为 |
| 版本徽标 | Header / Footer / About 共用 `__APP_VERSION__`，禁止硬编码 |

禁止新增未经确认的动效、弹窗或自动跳转。

---

## 9. 验收清单

- [x] `package.json` 为版本唯一来源，`vite.config.ts` 注入 `__APP_VERSION__`。
- [x] Header、Footer、About 三处均带 `app-version` class 钩子。
- [x] `npm run verify:version` 通过。
- [x] `npm run verify:parity` 通过（算法未改）。
- [x] 首页 Hero、工具卡、导航文案与 `hero-v243.png` 一致。
- [x] 四款独立工具入口与 `sdcm-teal.png` / `spectrum-teal.png` / `ugr-teal.png` 的标题条配色一致；新增的多功能照明计算器与混色温计算器沿用同套 teal token。
- [x] 独立工具计算脚本指纹未变（换肤阶段已验证）；混色温工具因用户明确要求依次新增全局优化（v2.4.18）、逐目标色温优化（v2.4.19）与可拖动混合点（v2.4.20），指纹 `0985e872… → 3446d4f2… → e6dd6940… → e871e4e9…`，每轮均做独立数值复算；v2.4.21、v2.4.22、v2.4.23 均仅 CSS/DOM 调整，指纹保持 `e871e4e9…`。
- [ ] Ardot 节点声明值核对：当前 MCP 不可用，待画布恢复后补做高置信度验收。
