---
name: canvasEditorV2 普通文本拖拽锚点多选字符修复
description: 光标位于字符右侧起拖时选区多包含左侧字符的根因、修复与验证
type: project
---

2026-12-14 修复：普通文本 `ABCDEFG` 中光标在 `C` 后，从光标处起拖时 `mousedown` 命中测试可能把按下点解析为 `C` 的左半边，返回 `C` 之前的元素索引作为 `mouseDownStartPosition.index`，导致向任意方向拖拽都多选 `C`（例如向右拖到 `E` 得到 `CDE`）。

**Why:** 光标绘制在 `cursorPosition.index` 元素右缘，但文本命中测试按字符中线划分前后；紧贴右缘按下时若坐标略偏，会返回 `index - 1`。`mousemove` 直接以该缓存索引作为选区固定端，真实起拖锚点因此比光标左移一个字符。

**How to apply:** 在 `src/editor/core/event/handlers/mousedown.ts` 用 `resolvePlainTextDragAnchor()` 修正锚点：仅左键、无 Shift、普通文本、无控件/图片/复选框/单选/标签、折叠光标场景生效；表格、脚注、文本框、图片/控件命中不修正。

2026-12-24 回归修复：用户反馈「`啊啊啊啊啊adsdasdasdasd` 选中 `啊adsdasdasdasd` 删除却删掉 `啊啊adsdasdasdasd`」。日志 `[delDebug]` 定位到旧实现的容差 `max(charWidth/2, 4)` 要求 `pointerX >= caretX - 8`，而命中 `hitIndex === cursorIndex - 1` 的充要条件恰是 `pointerX < leftX + charWidth/2 = caretX - 8`，两者严格互斥，导致 `resolvePlainTextDragAnchor` 在 LTR 纯文本下恒不生效（旧 `ABCDEFG` 验证恰好点在光标正上方未暴露）。**Why:** 按字符中线判定 `isBefore` 与「贴近光标右缘的半字宽容差」边界重合。**How to apply:** 改用坐标框判定 `isOnCursorChar`：`pointer.x` 落在光标所在字符框 `[leftTop[0]-1, rightTop[0]+1]` 且同行才沿用 `cursorIndex`；且修正结果只写入 `mouseDownStartPosition.index`（拖拽锚点），不再改写 `curIndex`（单击定位仍用命中索引，避免破坏点击字符左半边移动光标）。排查日志 `[delDebug]` 已清理。浏览器验证：光标在 index 4、从字符左半边 dx=114/108 起拖得 `啊adsdasdasdasd`，Delete 后剩 `啊啊啊啊`；落在前一字符右半边 dx=100 仍保持命中索引 3；`plainTextDragAnchor.test.ts` 补 2 例共 7 项通过，`npm run lint` 通过，相关 50 项单测全通过。
