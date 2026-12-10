---
name: canvasEditorV2 ImageParticle.ts 合并 upstream/main 解决策略
description: ImageParticle.ts 冲突需同时保留本地题注/内边距/实时尺寸和上游旋转/IRenderContext/异步渲染流程
type: feedback
---

处理 `src/editor/core/draw/particle/ImageParticle.ts` 的 upstream/main 合并冲突时，不要二选一：保留本地题注样式、四向内边距与 `imgLiveWidth/imgLiveHeight` 实时尺寸，同时叠加上下游 `imgRotation` 旋转外接框、`IRenderContext` 与 `pendingImageMap`/`renderLoadedImage` 异步渲染流程。

**Why:** 2026-12-09 用户要求在保留本地全部修改的基础上解决冲突。本地题注包含换行、`maxLines` 截断、背景/阴影/边框/高亮/下划线/删除线，且使用 Canvas 专属 API；上游用 `IRenderContext` 抽象渲染后端并新增旋转布局。仅取一侧会丢失题注配置或图片旋转；旧的本地异步 onload 直接绘制分支还引用了合并后未定义的 `cacheRenderCount`。

**How to apply:** 导入区合并两侧；`_renderCaption` 保留本地实现并把参数改为 `CanvasRenderingContext2D`，调用处用 `ctx as unknown as CanvasRenderingContext2D` 断言。`render()` 以 `drawX/drawY`（`x + padL * scale`）与 `liveW/liveH` 为内容几何，叠加 `normalizeRotation`、`getRotatedRectSize`；旋转时围绕 `drawX + layoutWidth / 2` 变换，题注传入 `drawX/drawY/layoutWidth/layoutHeight`。异步加载与回退图统一走上游 `renderLoadedImage`，不要恢复本地直接绘制分支。验证：`npx eslint` 通过、`git diff --check` 通过、无冲突标记；完整 `tsc` 仍可能因其他未解决合并文件报错，需单独确认无 ImageParticle.ts 报错。解决后默认保留 `UU` 索引状态供用户审阅，确认后再 `git add`。
