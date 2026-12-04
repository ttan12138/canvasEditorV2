---
name: PDF 导出方案决策（svg2pdf.js，待验证）
description: canvasEditorV2 PDF 导出最终方案暂定 svg2pdf.js + 上游 SVG 后端；标注待验证事项与备选方案
type: project
---

**决策（2026-11-27）：PDF 导出方案暂定采用 `svg2pdf.js` + 上游 `BackendType.SVG`，输出 base64。当前状态：【待验证】（用户明确要求先不验证）。**

**Why:**
- `feature/pdf` 分支不能直接合并进 main（分叉太早、11+ 冲突、数据结构不兼容、jsPDF 版本从 4.2.1 倒退到 2.5.1、上游 README 明确说不打算合并）。
- 浏览器原生 `print()` / `printSvg()` 返回 void，无法拦截到 PDF base64（打印管道在浏览器进程内部，JS 沙箱拿不到字节）。
- 上游新合并的 SVG 打印（`getSvgPageList()` → `printSvg()`）正好提供 `SVGSVGElement[]`，是 svg2pdf.js 的直接输入。
- 验证过版本兼容：`svg2pdf.js 2.9.0` peerDependencies = `jspdf ^4.0.0 || ^3.0.0 || ^2.0.0`，当前项目 jspdf 4.2.1 ✓。
- svg2pdf.js 输出 jsPDF 实例，可直接复用本地 `pdfToBase64(doc)`；SVG `<text>` 转成 PDF 真文本对象，可选中/可搜索。

**How to apply:**
- 后续要落地 PDF 导出时，按此方案实施：`svg2pdf(svgElement, doc, {x,y,width,height})` 逐页转换 → `pdfToBase64(doc)`。
- 2026-12-04 核对：历史合并冲突已解决，当前在 `main` 分支；该方案仍未落地验证。
- 【待验证项】① 中文字体注册（`addFileToVFS` + `addFont`，雅黑 TTF 约 35MB）；② `foreignObject` / CSS 滤镜 / 渐变等 SVG 特性支持度；③ 真实报告模板导出后 PDF 文字是否真可选中/可搜索；④ 多页分页与 base64 输出正确性。
- 备选方案：若 svg2pdf.js 效果不理想，再走 `feature/pdf` 移植方案（19 文件 + 适配层），该方案可生成真文本层但成本高。
