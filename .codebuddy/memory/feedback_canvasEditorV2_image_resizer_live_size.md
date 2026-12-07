---
name: canvasEditorV2 图片 resize 句柄自适应尺寸约定
description: Previewer 的 resize 句柄、拖拽镜像与拖拽基准统一使用 imgLiveWidth/imgLiveHeight，缓存文档单位尺寸写回
type: feedback
---

图片 resize 相关几何必须统一使用「实际渲染尺寸」：`imgLiveWidth ?? width`、`imgLiveHeight ?? height`。`Previewer.updateResizer()` 的句柄尺寸/尺寸预览、`_mousedown()` 的拖拽镜像、`_mousemove()` 的拖拽基准都走同一读取逻辑；`this.width/this.height` 缓存文档单位尺寸，mouseup 时直接写回 `element.width/height`，不要缓存已乘 scale 的显示尺寸。

**Why:** 图片超出单元格触发自适应后，`element.width/height` 仍是原始尺寸，若 resize 句柄按原始尺寸显示，会与可见图片错位，拖拽也会从错误基准开始；scale 不为 1 时缓存显示尺寸还会写回错误尺寸。

**How to apply:** 新增或调整图片覆盖层（句柄、镜像、尺寸预览、拖拽基准）时，先确认是否应使用 imgLive 临时尺寸；写回 element 的值必须是文档单位。
