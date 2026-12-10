---
name: canvasEditorV2 合并类型修复必须参考 upstream/main
description: 修复合并后的 TS 报错时先查 upstream/main 的既有类型与工具，不要自造字段或 helper
type: feedback
---

处理 canvasEditorV2 upstream/main 合并后的 TS 报错时，必须先 `git show upstream/main:<file>` 查参考实现，优先复用既有类型/工具，不要自造字段或 helper：

- `IControlBasic.placeholder` 是 `string | IElement[]`。按字符串使用的位置用 `src/editor/utils/element.ts` 的 `getElementListText`（`typeof ph === 'string' ? ph : getElementListText(ph || [])`）转换；需要占位符元素时用现有的 `getControlPlaceholderElementList`，保持 upstream 签名不加参数。本地 `placeholder.maxLength` 行为在该函数返回结果上再 slice，不改 upstream helper。
- `IControlPlaceholderValue.name` 是 `string | IElement[]`，直接保留原始 `placeholder`，不要取首元素或强制转字符串。
- upstream 的 `IImageCaption` 与 `IImgCaptionOption` 有 `top?: number`；必须补回类型和 `defaultImgCaptionOption.top = 0`，LayoutEngine 用 `element.imgCaption.top ?? imgCaption.top`。本地 `getCaptionSpacing` 只把 `caption.top` 作为 `marginTop` 的回退，不替换 upstream 表达式。
- `tableMenus.ts` 用 `EditorMode` 时补 `dataset/enum/Editor` 导入。

**Why:** 2026-12-09 用户明确纠正“upstream/main 有类型参考，请不要乱造”。之前自造 `getPlaceholderText`、给 `getControlPlaceholderElementList` 加 `maxLength` 参数、用 `getCaptionSpacing` 替换 `imgCaption.top`、把 `IControlPlaceholderValue.name` 改成 `string | IElement` 都偏离了 upstream 类型与工具，应撤回。

**How to apply:** 遇到合并类型错误先查 upstream/main 对应文件的类型定义和工具函数，再决定最小改动；自造 helper 前先确认仓库确实没有同类工具。验证顺序：`npm run type:check`、`npm run lint`、`git diff --check`，相关单测 `tests/utils/element.deep.test.ts`、`tests/core/draw/ImageParticle.test.ts`、`tests/core/layout/LayoutEngine.test.ts`、`tests/utils/caption.test.ts`。
