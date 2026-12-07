---
name: canvasEditorV2 图片撤销语义
description: 仅初始化程序化替换图片不进撤销堆栈，用户替换/删除/resize/拖拽等仍须可撤销
type: project
---

canvasEditorV2 中初始化由代码替换时自动判定：图片控件从无内容到有内容即为初始化；初始化不进入撤销堆栈，用户后续的替换、删除、resize、拖拽/交换等交互必须进入撤销历史。

**Why:** 用户先反馈“替换图片会被撤销”，随后明确纠正：只有初始化替换不进撤销堆栈，用户修改、删除、resize 都需要可撤销；并进一步明确“图片从无内容到有内容即为初始化”。

**How to apply:** `src/vue/control.ts` 用 `hasNonEmptyImageValue` 判定当前是否已有图片，仅当前无图片且写入非空图片时调用 `Command.executeInitialImageReplacement([id], fn)`；其它替换正常走 `executeSetControlValue` 入历史。`CommandAdapt.executeInitialImageReplacement` 临时关闭历史并调用 `Draw.rebaseHistoryImageValues(ids)`，只刷新目标控件已有检查点的图片基线；`Control.getEditableControlSignature()` 把图片的 `value`、`width`、`height`、`padding`、`imgCaption` 纳入签名。不要在 undo/redo 时全局保留当前图片值。
