---
name: canvasEditorV2 Draw.ts 合并 upstream/main 解决策略
description: Draw.ts 冲突应以传入的 backend/DisplayList/LayoutEngine 为底，重放本地定制，而不是二选一或沿用旧手工结果
type: feedback
---

处理 `src/editor/core/draw/Draw.ts` 的 upstream/main 合并冲突时，先把文件恢复到传入版本（theirs / MERGE_HEAD），再把本地分支（ours / HEAD）的定制逐处叠加回去；不要直接采用旧的手工合并结果，也不要在双方之间简单二选一。

**Why:** upstream 把排版/渲染重构为 `LayoutEngine`、`DisplayList`、`backend`，本地分支同时保留条件块、联动、题注、表格边框、图片历史等大量定制。旧手工结果表面无冲突标记，但丢失了 `DisplayList` 页面组、表格 `keyContext`、`isInTable`、`cellSelection`、`scaleFrom`、`ctx.save()`/`clipRect`、`submitHistory` 的方向回调与签名过滤等，导致大量未定义标识符和运行时错误。

**How to apply:** 以传入版本的 backend/DisplayList/LayoutEngine 主流程为骨架，依次回补本地定制：页面背景色与居中样式、连续性页面 `backend.resizeHeight`、`drawRow` 的 `keyContext`/`isInTable`/`elementPosition`/片段位置、`clipRect` 与 `ctx.save()`/`restore()` 配对、表格选区归属、条件块 overlay、`submitHistory` 的可编辑占位符签名过滤与方向回调。接口文件仍冲突时，可在 Draw.ts 内用交叉类型/断言临时兼容，但跨文件未解决的导出（如 `utils/table.ts` 的 `getTableTopOffset`）需在对应文件冲突解决后再复查。验证：`npx eslint src/editor/core/draw/Draw.ts` 通过、`git diff --check` 通过、`git ls-files -u` 对该文件为空。
