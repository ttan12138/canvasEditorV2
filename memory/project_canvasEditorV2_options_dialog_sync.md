---
name: canvasEditorV2 选项配置弹窗字段同步与 apply 语义
description: OptionsConfigDialog optionGroups 与 IEditorOption 同步清单，以及 applyOptions 保留全量 options、专用命令先行约束
type: project
---

`src/vue/OptionsConfigDialog.vue` 的 optionGroups 已补齐 current IEditorOption 大部分可运行时字段：defaultDirection、hangPunctuation、pageLayout、backend、pageNumber.rowFlex/numberType/maxPageNo(nullable)、background.applyPageNumbers、checkbox.markType、imgCaption.top，并新增「段落拖拽」「脚注」分组；顶层 incrementalCompute 取代已废弃的 lab.incrementalCompute。

**关键 apply 语义**：`CommandAdapt.updateOptions` 用 `mergeOption(payload)` 对未传字段填默认值并 Reflect.set 全部键，因此弹窗 apply 必须以 `getOptions()` 的完整深拷贝为 payload 基底，否则未列出字段（ruleContext/footnote 等）会被重置为默认值；`pageMode/pageLayout/paperDirection/backend/column` 必须在 `executeUpdateOptions` 之前调用专用命令（executePageMode/executePageLayout/executePaperDirection/executeSetBackend/executeSetColumns），否则只写值不重建渲染状态。

**Why:** 用户 2026-12-10 要求 options 更新；字段清单遗漏 + apply 只提交弹窗字段会造成配置丢失与专用字段不生效。

**How to apply:** 新增 options 字段时同时更新 optionGroups 与 load/apply 转换；专用命令字段必须列入 specialActions；nullable 数字字段（如 maxPageNo）用 OptField.nullable 走空输入写 null。验证 npm run lint、npm run type:check、git diff --check。
