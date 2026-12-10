---
name: canvasEditorV2 jsdom DOM 文本断言用 textContent
description: DOM 元素单测不要断言 innerText，jsdom 未实现；源码设置的是 textContent
type: feedback
---

canvasEditorV2 的单测中，若断言对象是真实 DOM 元素（如 `convertElementToDom` 返回的 `HTMLElement`），文本应断言 `dom.textContent`，不要用 `dom.innerText`。只有普通对象/mock（如 Previewer 的 `resizerSize.innerText`）才按对象字段断言 `innerText`。

**Why:** 2026-12-09 `tests/utils/element.deep.test.ts` 用 `dom.innerText` 断言失败，jsdom 中该属性为 `undefined`；源码 `convertElementToDom` 实际写入的是 `dom.textContent`，浏览器里两者显示一致但 jsdom 只支持 `textContent`。

**How to apply:** 新增或修复 DOM 文本断言时优先用 `textContent`；验证相关单测 `tests/utils/element.deep.test.ts` 应全部通过。
