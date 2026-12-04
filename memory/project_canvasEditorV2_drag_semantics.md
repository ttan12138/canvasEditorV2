---
name: canvasEditorV2 内容拖拽复制/移动语义
description: 表单跨单元格拖拽的复制/移动约定与两条易错不变量（RangeManager 可变选区、源上下文恢复）
type: project
---

用户约定的拖拽语义：不可编辑内容拖到可编辑区域=复制（保留源），可编辑区域之间=移动（删除源）。表单模式静态文本、`editable:false` 控件只能作复制源；编辑/设计模式普通文本可移动、显式 `editable:false` 控件仍按复制；只读/打印模式不参与拖拽。

**Why:** 2026-12-04 修复跨单元格拖拽时踩到两个坑：① `RangeManager.getRange()` 返回可变对象，删除源内容调用 `replaceRange` 会原地改写“目标选区”快照，导致最终 `setRange` 带上源单元格表格索引，渲染时报 `tableId`/`control` undefined；② `dragover` 已把上下文/活动控件切到目标 B，若直接用 B 的 activeControl 删除 A 源选区，会删错位置或无效。

**How to apply:** 修改鼠标拖拽相关代码时保留两条不变量：进入 `mouseup` 拖放逻辑先 `deepClone(rangeManager.getRange())` 固定目标选区；跨单元格移动前必须切回源 `positionContext` 并激活源控件再 `cut()`，完成后恢复目标上下文。复制源跳过控件结构完整性限制并强制去掉控件属性，且不删除源内容。验证用例见 `tests/core/event/formDragCrossCell.test.ts`。
