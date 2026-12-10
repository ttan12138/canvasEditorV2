---
name: canvasEditorV2 SVG 模式 PDF base64 与下载已落地
description: SVG 后端复用 buildPdfDoc 生成 jsPDF，executePrintPdf 的 base64/直接下载与预览统一支持 SVG 模式
type: project
---

2026-12-10 已从 `D:/dataup/test/githubhufe/canvas-editor` 当前暂存区移植 SVG 模式 PDF 实现到 canvasEditorV2 源码：

- `src/editor/utils/pdf.ts` 新增 `buildPdfFromSvg`：动态加载 `jspdf` + `svg2pdf.js`，注册内置 CJK 字体（`src/editor/utils/builtinFont.ts`，来自参考仓库暂存区），优先矢量输出，失败回退 canvas 位图；`src/types/subset-font.d.ts` 提供类型。
- `CommandAdapt.buildPdfDoc` 与 `print()` 按 `Draw.isSvgBackend()`（实际渲染后端）分流：`getSvgPageList(EditorMode.PRINT)` → `buildPdfFromSvg`；Canvas 模式仍走 `getDataURL` + `buildPdfDocument`。
- 因为 `executePrintPdf(download)` 与 `executePrintPreview()` 都调用 `buildPdfDoc`，SVG 模式自动支持返回 base64 data URI、`download=true` 直接下载，以及打印预览；移除了 `CommandAdapt.ts:2099` 的 TODO。
- `updateOptions` 不再把 `mergeOption` 补出的默认 `backend` 直接写回配置：未传 backend 时保留原值，传入时通过 `Draw.setBackend` 同步重建渲染器，避免 `options.backend` 与实际后端不一致导致 `SVG page list requires the SVG backend`。
- `mergeOption` 规范化 `backend`：仅显式 `BackendType.SVG` 保留 SVG，空串/undefined/其它值一律回退 `BackendType.CANVAS`；`OptionsConfigDialog.loadOptionsModel` 也对空值兜底 Canvas，避免选项弹窗误显示 SVG。
- 依赖新增 `svg2pdf.js@^2.9.0`、`subset-font@^2.9.0`（`jspdf@^4.2.1` 原有）。
- SVG 模式字体限制：`EditorToolbar` 的字体下拉只保留宋体（`SimSun`），`OptionsConfigDialog` 中所有字体项（defaultFont/placeholder/pageNumber/watermark/annotation/imgCaption/lineNumber/pageBreak）在 SVG 模式下只读展示宋体并强制写入宋体。新增 `CommandAdapt.setAllFont`（`executeSetAllFont`）通过 `visitElementTree` 遍历页眉/正文/页脚含表格与值列表统一改字体并重新渲染。
- 选项弹窗切换后端到 SVG 时先 `window.confirm('开启svg模式将修改当前文档全部字体使用宋体 是否切换')`，确认后执行 `executeSetBackend(SVG)` + `executeSetAllFont(SimSun)`，取消则不应用任何选项。

**Why:** 用户要求把参考仓库暂存区的 SVG base64 PDF 代码合入，并强调当前已有直接下载 PDF 接口，SVG 模式必须同样支持；随后明确 SVG 模式只能使用宋体，切换 SVG 需确认并全文重渲染。

**How to apply:** 后续 PDF/字体相关改动统一改源码，不改 `canvas-editor.js` 打包产物；SVG 字体资源如需更新，从参考仓库暂存区 `git show :src/editor/utils/builtinFont.ts` 复制而不是手工生成。新增字体选项时需同步加入 `SVG_FONT_PATHS`，否则 SVG 模式可能写入非宋体。验证：`npm run lint`、`npm run type:check`、`CommandAdapt`/`BackendSwitch`/`print` 相关单测均通过。
