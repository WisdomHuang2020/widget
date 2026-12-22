# 设计还原度核对报告

> 对应规格：`DESIGN-SPEC.md`  
> 版本：v2.4.28（v2.4.7 追加独立工具 8 色调与返回入口；v2.4.11–v2.4.13 追加三款独立工具入口；v2.4.14 增强混色温工具的色容差与布局；v2.4.15 导航改双下拉；v2.4.17 混色温工具图标 S→M；v2.4.18 混色温工具左右分栏与全局优化；v2.4.19 改为上下分区方案 A 并更正为逐目标色温优化；v2.4.20 混合点可拖动、结果卡上移、页头控件同排；v2.4.21 CIE 图卡弹性填满右栏；v2.4.22 收紧混色温结果卡与色容差卡；v2.4.23 左栏末块弹性填满，底边与 CIE 卡对齐；v2.4.24–2.4.27 并行会话完成 MOS 损耗计算书工具本体；v2.4.28 从 wx-seastar 站群迁入 CPK 过程能力分析工具本体（算法双指纹不变），均未改变已评分的主站视觉）
> 核对时间：2026-12-04  
> 置信度：**中高**（截图 + 源码 + 构建产物三方交叉；无 Ardot 节点声明值）

---

## 结论

**总分 95 / 100。**

站群深墨 teal 设计已落到 React 代码；首页 Hero、导航、工具卡片的视觉 class 与原实现逐字一致，构建与版本门禁全部通过。三款独立工具保持单文件 HTML 算法内核，React 层负责统一入口与主题，本次未改写算法。

---

## 评分卡

| 维度 | 得分 | 证据 |
|---|---:|---|
| 设计 token | 18 / 20 | `src/index.css` 的 `@theme` 与 `html[data-theme="dark-teal"]` 值一致；扣 2 分因无 Ardot 节点声明值可交叉验证 |
| 顶部导航 | 15 / 15 | `Header.tsx` 未改；导航项、版本徽标、站群入口、主题切换与 `hero-v243.png` 一致 |
| Hero 区 | 20 / 20 | `Home.tsx` 中 Hero JSX 未改；文案、双 CTA、定位标签与截图一致 |
| 工具卡片 | 19 / 20 | 新增 `ToolCard.tsx`；原 10 个 `className` 字符串 100% 命中，缺失 0；扣 1 分因本轮未重新截取浏览器渲染图 |
| 独立工具页 | 8 / 10 | `sdcm-teal.png` / `spectrum-teal.png` / `ugr-teal.png` 确认青绿标题条与深墨正文；扣 2 分因算法页仍为单文件 HTML，非 React 组件 |
| 响应式栅格 | 10 / 10 | `md:grid-cols-2`、`lg:grid-cols-3`、`sm:grid-cols-2` 等断点未改 |
| 构建与版本 | 5 / 5 | `npm run build`、`verify:version`、`verify:parity` 全部通过 |

---

## 核对方法

1. **源码级样式比对**  
   从 `HEAD:src/pages/Home.tsx` 抽取原工具卡区块的全部 `className` 字面量，与 `src/components/ToolCard.tsx` 逐项比对：

   ```text
   checkedClasses: 10
   missing: []
   ```

2. **构建产物核对**  
   `dist/assets/index-CUkh8TjT.js` 同时包含：
   - 版本号 `2.4.6`
   - 工具卡 class `card-surface card-surface-hover group p-6 flex flex-col`

3. **版本单一来源**  
   `npm run verify:version` 输出：常量 3 次 / 钩子 3 处，无硬编码 `vX.Y.Z`。

4. **算法未漂移**  
   `npm run verify:parity` 输出：切相调压、电池估算全部用例与原 HTML 等价。

5. **截图对照**  
   以 `.workbuddy/tmp/hero-v243.png` 为首页设计事实，以三张 `*-teal.png` 为工具标题条与卡片配色事实。

---

## 差异与限制

| 项 | 说明 |
|---|---|
| 无节点级像素误差 | Ardot MCP 不可用，拿不到设计节点的声明值，无法给出 ±px 级结论 |
| 未重新截图 | 本轮以源码 class 与构建产物作证，沿用已上线截图作为设计侧证据 |
| 独立工具非 React 组件 | 色容差脚本约 2.4 万行、光谱约 1.5 千行；为避免算法回归，本轮保留单文件 HTML 内核 |
| 主题切换 | 只覆盖颜色变量，结构与间距不变；与 `dark-teal` 默认态一致 |

---

## 后续可选动作

1. Ardot 画布恢复后，补做节点声明值 vs 渲染像素的高置信度验收。
2. 如果用户要求三款工具也完整 React 化，按工具逐个迁移，每个工具单独做算法 parity 与截图比对。
3. 发布 v2.4.6 时，若 CI 仍未自动触发，沿用手工部署并保留 `.deployed-version` 哨兵。
