---
name: canvasEditorV2 双击扩选越界保护
description: 双击扩选必须先校验游标索引落在当前元素列表内，扫描遇 undefined 时停止，避免读取 value 抛错
type: feedback
---

canvasEditorV2 双击扩选（`src/editor/core/event/handlers/click.ts` 的 `getWordRangeByCursor` / `getWordRangeBySegmenter`）访问元素必须做越界保护：先校验 `cursorPosition.index < 0 || >= elementList.length || !elementList[index]` 时返回 `null`；向上/向下扫描用 `elementList[i]?.value`，值为 `undefined` 时 `break`；段落 `elementList.map` 也要跳过空洞元素。

**Why:** 用户 2026-12-07 反馈多次选中后双击抛 `TypeError: Cannot read properties of undefined (reading 'value')`（栈为 `Na` → `Pa[as dblclick]` → `Ha.dblclick`），根因是缓存的 `cursorPosition.index` 在上下文切换后相对当前元素列表越界，直接读 `elementList[i].value`。
**How to apply:** 改双击/三击/选区索引逻辑时保留边界守卫；回归测试 `tests/core/event/click.test.ts`。
