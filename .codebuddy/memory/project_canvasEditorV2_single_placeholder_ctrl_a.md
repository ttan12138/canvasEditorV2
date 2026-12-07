---
name: canvasEditorV2 单占位符单元格 Ctrl+A 语义
description: Ctrl+A 在仅含单个占位符的表格单元格内只选中 VALUE/PLACEHOLDER 文字，不纳入 PREFIX/POSTFIX 结构标记
type: project
---

canvasEditorV2（main）中，Ctrl+A（`CanvasEvent.selectAll()`）在光标位于仅含一个占位符控件的表格单元格内时，只选中控件文字内容（VALUE/PLACEHOLDER 元素），不把 PREFIX/POSTFIX 结构标记纳入选区。`Control.getSinglePlaceholderTdInfo()` 除整格 `startIndex/endIndex` 外返回 `contentStartIndex`（首个内容元素前一位）与 `contentEndIndex`（最后内容元素）；`selectAll` 以 `setCellSelection(null)` + `setRange(contentStartIndex, contentEndIndex)` 设置纯文字选区，`isSinglePlaceholderCellAllSelected()` 也改用 content 区间判定编辑锁定（老调用方无 content 字段时回退整格索引）。

**Why:** 用户 2026-12-07 反馈 Ctrl+A 选中整个占位符后拖拽会把占位符结构一起带走，期望只选中文字部分；整格对象选中仍归 `mousedown` 左边缘热区拖拽，两种语义必须分离。
**How to apply:** 修改选区或拖拽过滤时保留 content 区间语义；回归测试 `tests/core/event/selectAll.test.ts`、`tests/core/draw/control/singlePlaceholderCell.test.ts`、`tests/core/event/formDragCrossCell.test.ts`。
