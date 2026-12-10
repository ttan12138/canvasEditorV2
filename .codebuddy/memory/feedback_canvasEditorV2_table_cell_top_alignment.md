---
name: canvasEditorV2 表格内容顶端对齐与首页贴页眉约束
description: 表格 ascent 必须为 -rowMargin；首页首个表格的 anchorTopOffset 必须在位置层与分页累计中同步扣除
type: feedback
---

canvasEditorV2 表格元素在主排版 `Draw.computeRowList` 中必须保持 `metrics.boundingBoxAscent = -rowMargin`（与 upstream/main 一致），块间距 `blockMargin` 只能折算进 `boundingBoxDescent`，不能叠加到 ascent 上。非独占行表格（`TableDisplay.BLOCK`）还必须在行闭合时调用 `LayoutEngine._alignEmbedTableRow` 做行内盒子对齐。

本地定制的“首页首个表格紧贴页眉”依赖 `row.anchorTopOffset`：它必须在 `Position.computePageRowPosition` 扣减绘制 y 的同时，也在 `LayoutEngine.computePageList` 的分页累计中通过 `rowAdvance = row.height + rowOffsetY - (row.anchorTopOffset || 0)` 扣除。只在一处扣会导致页眉与首表格之间重新出现空隙或分页位置错位。

**Why:** 2026-12-10 先出现表格每行内容溢出单元格上端，根因是旧的 `-2 * rowMargin + blockMargin` 让 `position.ascent` 为负；修复为 `-rowMargin` 后，用户又指出合并丢失了 HEAD 里 `_computePageList` 对 `anchorTopOffset` 的累计扣减，导致原功能回归。

**How to apply:** 修改表格度量时记住 `tablePosition.ascent = metrics.boundingBoxAscent + rowMargin` 必须为 0；底部间距用 `boundingBoxDescent = elementHeight + blockMargin - rowMargin`，相邻两表时 blockMargin 取 0。任何新增分页累计逻辑都要保留 `anchorTopOffset` 扣减，首片段之后不再重复扣除（`TablePaging` 已按 isFirstFragment 裁剪）。回归用例：`tests/core/draw/tableDisplay.test.ts` 的「独占行表格：单元格内容不溢出表格上端」。验证 `npm run type:check`、`npm run lint` 与该用例。
