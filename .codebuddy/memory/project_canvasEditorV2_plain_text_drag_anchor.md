---
name: canvasEditorV2 普通文本拖拽锚点多选字符修复
description: 光标位于字符右侧起拖时选区多包含左侧字符的根因、修复与验证
type: project
---

2026-12-14 修复：普通文本 `ABCDEFG` 中光标在 `C` 后，从光标处起拖时 `mousedown` 命中测试可能把按下点解析为 `C` 的左半边，返回 `C` 之前的元素索引作为 `mouseDownStartPosition.index`，导致向任意方向拖拽都多选 `C`（例如向右拖到 `E` 得到 `CDE`）。

**Why:** 光标绘制在 `cursorPosition.index` 元素右缘，但文本命中测试按字符中线划分前后；紧贴右缘按下时若坐标略偏，会返回 `index - 1`。`mousemove` 直接以该缓存索引作为选区固定端，真实起拖锚点因此比光标左移一个字符。

**How to apply:** 在 `src/editor/core/event/handlers/mousedown.ts` 用 `resolvePlainTextDragAnchor()` 修正锚点：仅左键、无 Shift、普通文本、无控件/图片/复选框/单选/标签、折叠光标场景生效；当命中索引等于 `cursorIndex - 1` 且按下点贴近当前光标右缘（容差为半个字宽，最小 4px）并处于同一行时，沿用已有 `cursorPosition.index`。表格、脚注、文本框、图片/控件命中不修正。浏览器验证 `ABCDEFG`：C 后向右拖 12px 得 `D`、拖 24px 得 `DE`，向左拖 21px 得 `BC`；新增 `tests/core/event/plainTextDragAnchor.test.ts` 5 项通过；`npm run lint` 通过；相关 65 项单测仅 `handlers.test.ts` 的 `mousemove 允许拖拽时进入拖放态` 失败，已用 stash 基线确认是既有失败。
