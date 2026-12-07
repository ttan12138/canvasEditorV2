---
name: canvasEditorV2 调试展示与拖拽排查日志约定
description: EditorDebug 需求3图片 base64 展示格式，以及 [dragDebug] 临时日志的字符串输出与元素摘要约定
type: feedback
---

`EditorDebug.vue` 需求3结果区对 `data:image/...;base64,...` 值展示为「图片base64前10位--后10位--长度」，console 仍输出完整值。`[tableBorderDebug]` 与 `[dragDebug]` 两类临时排查日志均已于 2026-12-07 清理：`dragDebug.ts` 及其在 `mousedown`/`mousemove`/`drag`/`mouseup` 的全部调用已删除并全局搜索确认无残留。

**Why:** base64 直接展示会刷屏；拖拽失败排查期曾临时加字符串日志定位，问题确认后必须清理。

**How to apply:** 调试面板展示图片值时沿用截断格式；若再补临时拖拽日志，仍以字符串前缀 + JSON 摘要输出，确认后按同样方式删除干净。
