---
name: 官网 canvas-editor 源码路径
description: D:/dataup/test/githubhufe/canvas-editor 是 upstream 官网源码，用于对照搜索/替换等官方交互实现
type: reference
---

官网 canvas-editor 源码位于 `D:/dataup/test/githubhufe/canvas-editor`（与本仓库 canvasEditorV2 区分开）。

**用途**：需要对照上游交互实现时读这里，例如搜索/替换面板（`index.html` 的 `.menu-item__search__collapse`、`src/main.ts` 中 `emitSearch` / `executeReplace` / Ctrl+F 注册）与 `src/editor/core/draw/interactive/Search.ts`。

**How to apply**：用户提到“参考官网实现”时直接查该目录，不要凭猜测实现 UI；但本仓库已有需求改动（批注、控件样式等），移植时需保留本地改动。
