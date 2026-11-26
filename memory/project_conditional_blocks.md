---
name: canvasEditorV2 条件逻辑块功能背景
description: conditions 功能的动机、双应用场景与关键约束
type: project
---

canvasEditorV2 正在实现"条件逻辑块（conditions）"：编辑模式下选中内容（表格单元格/文字）绑定条件脚本，表单/只读模式按脚本返回的 `{show, background, styles}` 控制显示隐藏。结构为 `{values, condition, controller, options.style}`，与 `options` 平级存于 `IEditorResult`，脚本随模板 JSON 持久化。

**Why:** 编辑器表格是一维的，模板需要按某个数据值（0/1、范围等）分情况控制多组 label 与占位符的显示；该控制变量的值不属于报告正文内容，需放在上一级。

**How to apply:** 涉及 conditions 的改动要同时兼顾模板编辑页与报告页两个外部项目；遵守"只写已声明 key、未声明走原逻辑""双写时同名 key 两边都写""异常兜底 `{show:true}`"三条约束。条件标记必须写 `extension.conditionGroupIds`，不可用 `groupIds`（那是编辑器分组功能，会触发 Group 高亮）。
