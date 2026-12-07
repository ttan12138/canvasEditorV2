---
name: canvasEditorV2 表格图片自适应边框遮挡排查约定
description: 表格边框必须在单元格内容（尤其自适应图片）之后绘制；[tableBorderDebug] 日志为临时排查日志，用户确认后移除
type: feedback
---

表格边框必须在单元格内容绘制完成后再描边：`TableParticle.render()` 只负责背景/条件 overlay，`TableParticle.drawBorder()` 单独画边框；`Draw.drawRow()` 在表格单元格内容（含自适应图片）绘制完成后调用 `drawBorder()`。排查日志统一使用字符串前缀 `[tableBorderDebug]`，覆盖自适应计算、图片实际绘制几何、背景/边框阶段。

**Why:** 原渲染顺序是先画表格边框再递归绘制单元格内容，图片超出单元格触发自适应后仍可能覆盖上下边框；日志用于确认自适应尺寸与绘制顺序，属于临时手段，用户确认修复后需按既有约定清理。

**How to apply:** 新增加表格单元格覆盖物时，确保边框仍位于最上层；排查期间保留 `[tableBorderDebug]` 日志且始终以 `console.log('[tableBorderDebug] ' + JSON.stringify(...))` 字符串形式输出；用户确认问题解决后全局搜索该前缀并移除日志及相关临时结构。
