---
name: canvasEditorV2 draw/ 渲染类单测 mock 要点
description: 为 canvasEditorV2 draw/ 粒子与框架类写单测时 Proxy mock ctx、imageCache 预置与 canvas getContext spy 等要点
type: feedback
---

攻坚 `draw/` 低覆盖大文件（Watermark/ImageParticle/ListParticle 等）时，沿用 `tests/core/draw/mock.ts` 的两个基建：
- `makeMockCtx()`：用 `Proxy` 实现的 `CanvasRenderingContext2D`，任意方法都是 no-op（避免逐方法 stub），仅 `measureText` 返回确定尺寸 `{width: len*10, actualBoundingBoxAscent:8, actualBoundingBoxDescent:2}`，属性读写可持久化。足以驱动粒子/框架类的 `render(ctx,...)` 覆盖大量分支（每次调用即执行整个渲染体）。
- `makeMockDraw(options)`：轻量 Draw mock，提供粒子构造与 render 所需最小接口（`getOptions/getPageSize/getPagePixelRatio/getPageCount/getContainer/getOriginalMainElementList/getRenderCount/getPageOffset/getPageNo/getPosition/getImageObserver/getRange/render`）。粒子构造只取 `getOptions()/getContainer()/getRange()`。

已踩坑（避免重踩）：
1. **`Watermark.renderText/renderImage` 的 `repeat` 平铺分支会 `document.createElement('canvas').getContext('2d')`**，而 jsdom 默认返回 `null` → `temporaryCtx.rotate` 抛错。→ 只测 `repeat:false` 分支（非平铺用 mock ctx 即可），renderImage 空缓存分支（仅 `new Image()`+设 src+返回）也只断言不抛错。
2. **`ImageParticle.render` 的绘制分支依赖私有 `imageCache`**（未命中则走异步 `img.onload`，同步测试覆盖不到绘制体）。→ 用 `(p as any).imageCache.set(element.value, fakeImg)` 预置缓存（`fakeImg` 只需 `{width,height}` 这类普通对象），再 `render` 即走入 `_drawImageWithCrop` + `_renderCaption`；`_renderCaption` 的题注分支（背景/边框/高亮/装饰/阴影/截断/`{imageNo}` 替换）靠构造不同 `imgCaption` 触发。
3. **`ListParticle` 的 `getListFontStyle` 在 `options.list.inheritStyle===true` 时会调 `draw.getElementFont`**（需额外 mock）。→ mock options 设 `list:{inheritStyle:false}`（用 `defaultFont/defaultSize`），并给 `checkbox:{width,height,gap}`、`defaultTabWidth`；CHECKBOX 分支会调 `draw.getCheckboxParticle().render`，mock `getCheckboxParticle: () => ({ render: () => {} })`。
4. **真实创建 `<canvas>` 的类（如 `Ruler`）在 jsdom 里 `getContext('2d')` 返回 `null`**，直接 `render()` 会因 `ctx.clearRect` 等抛错。→ 在测试里 `vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(makeMockCtx())`（配合 `beforeEach`/`afterEach` + `vi.restoreAllMocks()`），并在 mock Draw 的 `getContainer()` 里放一个真实子节点作为 `getPageContainer()` 返回值（否则 `insertBefore` 报"参考节点不是子节点"）。`Ruler` 的 `_renderX/_renderY/_drawXHandle/_drawYHandle` 即可被 mock ctx 覆盖；拖拽类方法（`_startDrag/_mousedownX/_dragMargin` 等）依赖 `document` 事件监听，暂未覆盖属正常。

**Why:** 这些是 draw/ 渲染类与 jsdom 环境交互的隐藏约束，首次攻坚时逐一调试才暴露。

**How to apply:** 续攻坚 draw/ 其它文件（Ruler/TableOperate/TableParticle/TablePaging/DatePicker/Previewer/LaTexUtils 等）时，直接复用并扩展 `tests/core/draw/mock.ts`，按上面四条约束写 render/compute 类测试。
