---
name: canvasEditorV2 占位符图片粘贴开关
description: 控件级 imagePasteEnabled 开关默认关闭，占位符内容内按开关拦截图片粘贴
type: project
---

canvasEditorV2 控件新增 `imagePasteEnabled?: boolean`（缺省 false），占位符编辑弹窗 `controlConfigDialog.ts` 中提供「允许粘贴图片」开关（默认关；对 imageControl 隐藏，因为图片控件以图片为值始终允许）。`Control.getIsImagePasteDisabled()` 在当前选区位于非图片控件内容内且开关未开启时返回 true；`pasteImage`（原生 Ctrl+V 图片 / 拖放图片 / 粘贴 API）据此早退，`pasteElement`（HTML/内部剪贴板）据此剔除 IMAGE 元素（含 valueList 内嵌图片），文本部分仍可粘贴。`setPropertiesListById`/`executeInsertControl` 走通用属性合并，开关会随控件配置保存。

**Why:** 用户 2026-12-07 要求默认禁止把图片粘进占位符内容，且需按控件级配置决定是否放行。
**How to apply:** 改粘贴/控件配置逻辑时复用该判定；图片控件不受此开关限制；回归测试 `tests/core/event/pasteImageControl.test.ts`。
