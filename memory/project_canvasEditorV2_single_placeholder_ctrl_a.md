---
name: canvasEditorV2 单占位符单元格 Ctrl+A 语义
description: Ctrl+A 在仅含单个占位符的表格单元格内只选中单元格全部文本内容（普通文本选区），不做单元格级整格选中
type: project
---

Ctrl+A（`CanvasEvent.selectAll()`）在光标位于"仅含一个占位符控件"的表格单元格内时，只设置普通文本选区 `0 ~ td.value.length - 1`：不带 `tableId / td / tr` 表格上下文，且先 `setCellSelection(null)`。这样单元格全部内容以文本高亮显示；不再调用 `setCellSelection({...})`，否则 `TableParticle.drawRange` 会按行列包围盒填充 `rangeColor`，视觉上变成"整格选中"。

**Why:** 用户 2026-12-07 明确要求：单占位符单元格按 Ctrl+A 应显示/选中单元格的全部内容，而不是把整个单元格当作对象选中。"整格选中"仍由 `mousedown.ts` 左边缘热区拖拽（需求 2.1）单独负责，两种语义必须分离。
**How to apply:** 修改 `CanvasEvent.selectAll()` 时不要恢复单元格级选中；`isSinglePlaceholderCellAllSelected()` 仍同时兼容 cellSelection 与纯文本 range 两种判定，因此全选后的编辑锁定行为不变。回归测试：`tests/core/event/selectAll.test.ts`、`tests/core/draw/control/singlePlaceholderCell.test.ts`。环境注意：vitest 4.1.11 的 setupFiles suite 上下文坑会让任意 `vitest run <file>` 报 "failed to find the current suite"，不是代码问题，改用 `npx tsc --noEmit` / `npx eslint <file>` 验证。
