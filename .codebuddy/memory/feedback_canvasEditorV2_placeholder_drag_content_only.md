---
name: canvasEditorV2 占位符拖拽只搬真实内容
description: 单元格占位符选区拖拽时只搬运真实值/普通文本，剔除 PLACEHOLDER 与结构标记，边界按过滤后内容判断
type: feedback
---

在 canvasEditorV2 的单元格占位符拖拽中，当拖拽选区包含 `ControlComponent.PLACEHOLDER`，或边界为 `VALUE...POSTFIX` / `PREFIX...VALUE` 时，`mouseup` 的 `dragElementList` 只保留真实内容（`!controlId` 的普通文本或 `controlComponent === ControlComponent.VALUE`），剔除 `PREFIX`/`POSTFIX`/`PLACEHOLDER` 等结构标记；过滤后为空则取消拖拽。`isAllowDragControl` 的首尾边界按过滤后的真实内容判断；源删除锚点也必须收敛到真实内容（`sourceDeleteStartIndex` / `sourceDeleteEndIndex`），否则会删掉源单元格的 `POSTFIX`/`PREFIX`。表单模式 `dragover` 目标光标落在单元格前导零宽元素或后缀时，用 `findEditableDragTargetIndex` 就近收敛到可编辑控件内容再判 `isDragTargetEditable`。

**Why:** 用户 2026-12-07 日志显示 `VALUE→POSTFIX` 选区因 `end=POSTFIX` 被 `mouseup-control-boundary` 拒绝，且目标占位符格 `tdValueIndex=0` 被 `isDragTargetEditable` 误判不可编辑；此前还反馈占位符提示文字会被当内容写入目标。

**How to apply:** 调整拖拽缓存/选区过滤/目标定位时保留该约束；回归测试见 `tests/core/event/formDragCrossCell.test.ts` 与 `tests/core/event/imageDragDrop.test.ts`。
