---
name: canvasEditorV2 纯文字单元格连续分页约束
description: 表格行按当前页剩余空间续排的启用条件、rowSpan 边界检查、空白单元格跨页聚焦修复与 mergeMain 基线失败项
type: project
---

2026-12-14 在 mergeMain 实现：`TablePaging` 仅当候选行的所有相关单元格都是纯文本、空、未展开/已展开的 `ControlType.TEXT` 文本控件（且值与占位符不含图片等非文本内容），且至少一个非空单元格有内容行，且切分边界不跨越 rowSpan 内容行时，才按当前页剩余空间做行内连续分页；其它内容继续沿用“行高超过整页才拆、否则整行下移”。全空行不使用连续分页，保持旧口径。

同日修复拆分行空白单元格跨页聚焦：空白单元格被同行高单元格撑高时，首片段窗口放不下整行会被切空、没有位置，点击首片段会吸附到续页位置。现在 `Position` 为这种空白单元格补片段内锚点位置（仅用于命中，不参与绘制），`getTableCellPositionByValueIndex(td, valueIndex, pageNo)` 按点击页选位置，`mousedown` 与 `Draw.setCursor` 都使用它；`TableParticle.getTdRowDocPrefix` 对非 rowSpan 普通单元格用 `td.mainHeight` 作为末行边界，避免输入内容被推到续页。

**Why:** 用户要求纯文字单元格余下空间能展示几行就先展示几行；评估后确认放开全类型会牵连图片/控件/rowSpan/选区/导出，加限制后风险降为中低。空白单元格必须在本页可聚焦且输入留在本页，否则光标页与内容页错位。

**How to apply:** 修改 `TablePaging` 时保留 `canUseContinuousSplit` / `isContinuousRow` / `getSplitFitInfo` 连续分支，并在首行、续排、中间行三处复查最终切分边界；不要移除 `minContinuationHeight`、`TOL_DOC`、`fit >= 1` 与 rowSpan 跨越保护。空白单元格锚点只用于位置/命中，不要让它参与绘制；末行边界的 `mainHeight` 口径仅用于 `rowspan === 1`。验证：`npm run lint` 通过；`tablePaging` 52 项中 51 通过，剩余“被裁剪末行被合并单元格覆盖时迁移到实际可见单元格”为 HEAD 基线既有失败；`tableDisplay`/命令相关 13 项基线失败与本改动无关；`TableParticle`、`SceneCompiler`、`Position.direction`、`pointer` 均通过。
