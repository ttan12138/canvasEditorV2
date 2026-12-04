---
name: upstream/main 合并风险标记清单
description: merge/upstream-main 分支合并 Hufe921/canvas-editor v1.2.0 后的代码风险与待验证点，按文件列出
type: project
---

**背景（2026-11-27，历史快照）**：在 `merge/upstream-main` 分支把上游 `upstream/main`（v1.2.0，43 个提交）合并进本地 heavily customized 的 main（15 个本地提交）。26 个冲突文件已全部解决，`npm run lint`（eslint + tsc）通过。代码中用 `[merge-mark]` / `⚠️ [merge-mark]` 标注了决策点，以下为汇总。2026-12-04 核对：当前分支 `main`，无未解决冲突；以下内容作为回归清单保留。

**Why**：本地 main 有大量需求定制（条件块、题注、联动、图片可编辑性、打印优化等），上游把排版/渲染重构为 `LayoutEngine` / `DisplayList` / `backend` 架构，两套逻辑不可简单二选一，冲突解决后留下若干"编译通过但语义待验证"的风险点。

**How to apply**：后续回归测试/线上问题排查时优先检查下列风险点；若上游继续升级，这些点是移植本地定制的落点。

## 高风险（编译通过但功能可能失效）

1. **`src/editor/core/draw/Draw.ts` — `computeRowList()`**
   刻意保留 main 自有 1134 行实现，未用上游 `layoutEngine.computeRowList()`。原因：上游完全不含条件块隐藏、题注行高、`linkTargetIds` 联动、`isImageOnlyRow` 纯图行等定制。风险：上游 `computePageList()` 与新排版引擎的其他部分可能需要本方法的输出格式完全一致，需回归验证分页/联动/题注场景。

2. **`src/editor/core/draw/Draw.ts` — `_computePageList()` / `LayoutEngine.computePageList()`**
   采用上游 `layoutEngine.computePageList()`，丢弃了 main 的手动分页/分栏/方向计算。2026-11-30 已补回 main 的 `row.anchorTopOffset` 分页语义：`LayoutEngine.computePageList()` 用 `rowAdvance = row.height + rowOffsetY - anchorTop` 做溢出判定与页高累计；`Draw.ts` 标记同步更新。排查用 `[anchorDiag]` 日志已移除；首页表格空隙仍需回归确认。

3. **`src/editor/core/draw/particle/ImageParticle.ts` — `_renderCaption()`**
   ⚠️ 题注渲染使用 Canvas API（背景/阴影/边框/高亮/下划线/删除线），上游 `IRenderContext` 是 DisplayList（SVG 后端命令记录，无 shadowColor/measureText）。用 `as unknown as CanvasRenderingContext2D` 断言仅为通过编译；**SVG 后端下这些题注样式不会生效**。修复需将题注渲染迁移到 IRenderContext 的 record 命令 API。

4. **`src/editor/core/layout/LayoutEngine.ts` — 题注高度计算**
   上游用 `imgCaption.top`（main 类型无此字段），已改为 main 的 `getCaptionSpacing`（marginTop + lineHeight × maxLines）。需验证题注预留高度是否与渲染一致（尤其 maxLines>1 时）。

## 中风险（合并策略为"叠加"但语义需验证）

5. **`Control.ts` / `utils/element.ts` — 占位符处理**
   上游把 `control.placeholder` 从 `string` 扩展为 `string | IElement[]`（富文本占位符）。合并采用 `getControlPlaceholderElementList()` + main 的 `placeholderMaxLength` 截断（0=视觉隐藏保留锚点）。新增 `getPlaceholderText()` 辅助函数供要求 string 的 API 使用。风险：富文本占位符（`IElement[]`）在 main 的赋值/查找 API 中会被 flatten 成字符串，格式丢失。

6. **`src/editor/core/history/HistoryManager.ts` — 历史结构**
   合并为 `{restore(direction), sig}` 结构：保留 main 的可编辑占位符签名过滤（historyRecordEditableOnly），同时支持上游的 undo/redo 方向回调。风险：签名为空时的入栈行为、撤销/重做后 `activeHistoryRange` 的区间方向需回归。

7. **`mousedown.ts` — 光标定位**
   `curIndex` 改为 `let`（main 的 FORM 模式光标纠正 / 图片控件命中纠正需要重定位），同时保留上游的 `isFootnote` / `bidiAffinity`。风险：脚注内点击、双向文本行点击与 main 的表格单元格纠正逻辑可能互相干扰。

8. **`mousedown/mousemove/mouseup.ts` — 图片排序拖拽 + 段落拖拽**
   双方 import 都保留（`setupControlImageSortDrag` / `showControlImageDropIndicator` / `applyControlImageSort` + 上游 `getPagePointer` / `moveParagraphBlock`）。风险：两种拖拽同时注册时的优先级未验证。

9. **`ImageParticle.ts` — 图片渲染**
   保留 main 的四向内边距 + `imgLiveWidth/Height` 实时尺寸，叠加上游旋转（`imgRotation`）。异步加载采用上游 `renderLoadedImage` 统一流程（丢弃 main 旧 onload 直接绘制，那段用了未定义的 `cacheRenderCount`）。风险：旋转 + 内边距 + live 尺寸三者叠加的视觉效果需验证。

## 低风险 / 已自动合并

10. `interface/*`：双方新增字段全部保留（`isFocus`+`scaleFrom`、`annotation`+`hangPunctuation`、`bodyRenderScale`+`footnote` 等），无冲突。
11. `Previewer.ts`：main 镜像内缩 + 上游旋转尺寸设置叠加。
12. `TextParticle.ts`：main 的坐标 0 修复 + 上游双向文本渲染叠加。
13. 测试文件：双方用例合并；`pnpm-lock.yaml` 用 `pnpm install --lockfile-only` 基于合并后的 package.json 重新生成。
14. `pdf` 方案（svg2pdf.js）仍是待验证状态，见 `project_pdf_export_solution.md`。2026-11-30 用户确认 `backend: 'canvas'` 打印正常、SVG 打印得到空白 PDF；根因是 `buildPdfDocument()` 把 `data:image/svg+xml;base64` 当 JPEG 传给 `doc.addImage`，排查日志已移除，并完成一次 `npm run lib:copy` 同步。

## 提交前检查清单

- [x] `npm run lint` 通过（已完成，2026-11-27）
- [ ] 回归：条件块隐藏/显示 + 题注 + 联动单元格（风险 1）
- [ ] 回归：正文首表格位置（风险 2）
- [ ] 回归：SVG 后端下题注样式（风险 3）
- [ ] 回归：撤销/重做 + historyRecordEditableOnly（风险 6）
- [ ] 决定：是否将 `merge/upstream-main` 合回 main
