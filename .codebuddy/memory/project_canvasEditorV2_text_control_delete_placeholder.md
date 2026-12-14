---
name: canvasEditorV2 文本控件 Delete 后误插占位符修复
description: TextControl.getValue 右向扫描起始索引错误导致 Delete 后残留占位符渲染的定位与修复
type: project
---

2026-12-14 修复：表格中 `ControlType.TEXT` 控件值为「打实」、光标停在零宽 PREFIX（视觉上在“打”前）时按 Delete，数据变为「实」，但画布渲染为灰色占位符 `_BREAST_` + 「实」。

根因：`TextControl.getValue()` 右向扫描把 `nextIndex` 初始化为 `startIndex + 1`，而 `scanToOwner()` 内部又从 `index + 1` 起查，导致紧邻光标右侧的第一个 VALUE 被跳过。删除首字符后光标仍停在 PREFIX，`getValue()` 返回 []，触发 `addPlaceholder()`，占位符元素留在 `td.value` 中但不写入压缩后的 `control.value`，所以 JSON 看起来正确、画布却多出占位符。

**Why:** 用户反馈“不是删除内容的问题，是渲染效果前面有一大段空白”；真实浏览器复现确认是误插的灰色占位符，不是行居中或删除语义问题。

**How to apply:** `TextControl.getValue()` 右向扫描必须从 `startIndex` 起查（与 `Control.ts` 的既有写法一致），不要改成 `startIndex + 1`。回归用例：`tests/core/draw/control/controls.test.ts`「keydown Delete 从 PREFIX 删除首字符后不插入占位符」。验证：`npm run lint` 通过；`controls.test.ts` 全通过；`tablePaging.test.ts` 仅剩 HEAD 基线既有的 rowSpan/maxPageNo 失败。
