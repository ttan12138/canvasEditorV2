---
name: canvasEditorV2 需求只改源码
description: canvasEditorV2 相关需求修改 src 源码，不直接修改打包产物
type: feedback
---

canvasEditorV2 相关需求一律修改 `src` 下的源码，不要直接修改 `canvas-editor.js` 等打包产物。

**Why:** 用户明确要求“不要更改打包产物，始终更改源码完成需求”。打包产物应由源码重新生成，直接改 bundle 会被后续构建覆盖并造成源码与产物不一致。

**How to apply:** 编辑器行为修改定位到 `src/editor/**`、`src/vue/**` 源码；需要产物时从源码重新构建，不手工 patch bundle。
