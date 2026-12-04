---
name: canvasEditorV2 控件子类单元测试 mock 要点
description: 为 canvas-editor（canvasEditorV2, main 分支）的 Control 子类与基类写 vitest 单测时，手写 mock 的 9 个关键坑与正确做法
type: feedback
---

为 canvas-editor（canvasEditorV2, main 分支）的 `Control` 子类（Text/Select/Number/Date/Checkbox/Radio，及 MultiCustomSelect/CustomSelect 等）写隔离单测时，真实 Draw/Control 太重，需手写轻量 mock。mock 必须注意以下已踩坑点，否则会出现"只取到首字符 / 越界 TypeError / 弹窗查不到"等诡异失败：

1. **控件 PREFIX 不能在 index 0**。`Control.getValueRange` 用 `~index`（尤其 `~0 === -1`）作为"未找到"哨兵，`if (!~startIndex) return -1` 会把合法的 0 误判为未找到。→ 每个用例的 `elementList` 开头前置一个非控件哑元素（如 `{ value: ' ' }`），让 PREFIX 落在 index ≥ 1。
2. **子类 `getValue` 实际调用 `control.getValueRange()`，不是 `getRange()`**。且 `scanToOwner(list, idx, dir, ownerId)` 从 `idx + dir` 起步，会**跳过紧邻起始点的第一个 VALUE**。→ 取数游标要设在**最后一个 VALUE**（即 `getRange` 返回 `{ startIndex: 最后字符索引, endIndex: 同 }`），依赖左扫收齐全部字符。
3. **`removePlaceholderInRange(list, start, count)` 只能删 PREFIX 与 POSTFIX 之间的 VALUE，不能把 POSTFIX 边界一起删**。否则 `getValueRange` 的 POST 扫描扫不到 POSTFIX，返回 `endIndex = elementList.length`，`getValue` 循环 `i <= endIndex` 越界读 `elementList[i]` 为 undefined → `TypeError: Cannot read properties of undefined (reading 'controlComponent')`。正确实现：统计 `[start, start+count)` 内 `controlComponent` 非 PREFIX/POSTFIX 的元素个数作为删除数。
4. **`control.getContainer()` 必须返回同一个稳定容器实例**。每次 `document.createElement('div')` 新建会导致弹窗 append 到别的节点，查询 `.ce-select-control-popup` / `.ce-calculator` 为 null。
5. **`setControlProperties` 的 mock 要 `Object.assign(element.control, props)`**（element 是 active 控件元素），而不是写 `elementList[range.startIndex].control`（PREFIX/POSTFIX 元素可能没有 `.control`）。

**Why:** 这些不是代码规范，而是 `Control` / `scanToOwner` / `getValueRange` 的隐藏运行时语义，只有调试失败时才暴露；重复踩坑成本高。
**How to apply:** 下次给 canvasEditorV2 任何 `Control` 子类补单测时，直接复用 `tests/core/draw/control/controls.test.ts` 里的 `makeEnv` 模板，不要重新发明 mock。

## 基类 `Control` 真实方法行为（与 mock 不同 / 易误用）

补 `Control.test.ts`（真实 `new Control(draw)` 实例，draw 只需轻量 mock：`getOptions/getRange/getListener/getEventBus/getContainer/getElementList/getPosition/getPageNo/getPageOffset/getActiveControl/isDesignMode/getMode`，其中 `getRange()` 返回带 `getRange()` 的对象即可）时，发现以下真实语义，与子类测试里用的 mock 不一致：

6. **真实 `getValueRange(context)` 右扫描从 `nextIndex = startIndex`（不是 startIndex+1）起步**，`endIndex` 返回的是"扫描到的最后一个 VALUE 索引"，且 `if (preIndex === nextIndex) return null`（即无值/只有前后缀时返回 `null`，不是 `{startIndex, startIndex}`）。左扫描同理，最终 `startIndex` = 扫描到的 PREFIX 索引。→ 断言时要按"最后 VALUE 索引"而非 POSTFIX 索引；测试无值场景期望 `null`。
7. **子类实例没有 `getRange`/`setRange` 方法**（它们在基类 `Control` 上，但子类调用的是 `this.control.getRange()`）；基类也**没有 `getControlMode` 方法**（不要臆测）。`DateControl` 没有 `clearValue`（只有 `clearSelect`）。
8. **`getIsDisabledControl` / `getIsDisabledPasteControl` 无条件访问 `elementList[startIndex]`**（来自 `context.elementList || this.getElementList()`），测试时必须传 `context.elementList` 与 `context.range`，否则 `elementList[startIndex]` 为 undefined 抛 `TypeError`。
9. **`DateControl.cut()` 内部会调 `getValue()`**，而 `getValue` 用 `this.control.getRange()` 作为 range；测试 `cut` 时 `getRange` 返回的区间必须匹配当时 `elementList` 的实际长度，否则 range 过期导致 `getValue` 越界。→ `cut` 用独立环境、且 range 选在实际存在的字符上。

**How to apply:** 给基类 `Control` 补测时，优先测只依赖 `elementList+context` 的纯方法（`getValueRange`/`getIsExistValueByElementListIndex`/`filterAssistElement`/`getIsDisabled*`），并严格按上面真实语义写断言。
