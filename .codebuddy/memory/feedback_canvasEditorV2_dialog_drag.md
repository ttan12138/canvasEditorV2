---
name: canvasEditorV2 弹窗拖动定位约定
description: 弹窗标题栏统一复用 createDialogDrag，用 transform 平移、视口钳制、双击复位；关闭按钮不触发拖动
type: feedback
---

需要可调整位置的弹窗统一复用 `src/utils/dragDialog.ts` 的 `createDialogDrag`：以标题栏为 handle、弹窗根元素为 target，通过 `transform: translate()` 平移，不改动原有 flex 居中布局；拖动范围钳制在视口内；双击标题栏复位；关闭按钮通过 `shouldIgnore` 排除，遮罩点击关闭不受影响。

**Why:** 选项配置弹窗和超链接等通用 Dialog 都采用居中遮罩布局，直接改 `left/top` 会破坏居中与响应式；两条拖动逻辑各自实现容易漏清理监听或误触发关闭按钮。

**How to apply:** 新增可拖动弹窗时优先调用 `createDialogDrag`，并在弹窗销毁/组件卸载时调用 `destroy()`；不要把 mousedown 绑到遮罩或整个弹窗，避免影响输入与点击关闭。
