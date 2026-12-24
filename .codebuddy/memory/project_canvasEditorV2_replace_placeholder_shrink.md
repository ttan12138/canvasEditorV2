---
name: canvasEditorV2 替换空占位符只替换尾部字符修复
description: shrinkBoundary 非折叠 PLACEHOLDER 分支误按 value 截断导致替换占位符错位的根因与修复
type: project
---

2026-12-24 修复：提交 467de833 重写 `RangeManager.shrinkBoundary()` 后，替换尚无 VALUE 的空占位符（如 `_BREAST_`，由多个带 value 的 PLACEHOLDER 字符元素组成）表现怪异：占位符前几个字符残留、新值插到控件外变成普通文本。

**Why:** 「替换占位符」链路为 `setControlValueByPlaceholder` → `CommandAdapt.setControlValue` → `Control.setValueListById` 构造 `fakeRange = { startIndex: firstValueIndex - 1, endIndex: lastValueIndex }` 覆盖整个占位符 → `TextControl.setValue` 内调用 `shrinkBoundary(context)` 收缩并决定删除/插入边界。新 `shrinkBoundaryInternal()` 在「非折叠选区且选区内无 VALUE、含 PLACEHOLDER」分支里，向左扫描 break 条件多了 `(preElement.value && preElement.value !== ZERO)`；而占位符字符本身带 value（`_`/`B`/`R`...），从 `endIndex - 1` 立刻 break，range 被折叠到占位符内部（如 `{11,11}`）而非回退到 PREFIX 边界（`{4,4}`），导致 `removePlaceholder` 只删掉末尾 2 个字符、新值插到错位位置。旧版该分支没有此 value 条件。

**How to apply:** 删掉非折叠 PLACEHOLDER 分支 break 条件里的 `(preElement.value && preElement.value !== ZERO)`，只保留 `controlId !== ownerId`、`PREFIX`、`PRE_TEXT`；折叠光标分支（`isCollapsed`）保留原 value 条件不动。排查日志 `[replaceDebug]`（setValueListById/removePlaceholder）与既有 `[pasteDebug]` 均为字符串形式临时日志，确认后移除 `[replaceDebug]`。浏览器验证：空占位符首次替换、已有值再次替换、清空、带初始值替换均正确落在控件内；`npm run lint` 通过；`shrinkBoundary`/`plainTextDragAnchor`/`controls` 48 项全通过；新增回归用例 `tests/core/range/shrinkBoundary.test.ts`「纯 PLACEHOLDER 占位符选区收缩到前缀边界而非停在占位符内部」。

2026-12-24 二次修复（仅表单模式占位符「选中2个啊删掉3个啊」）：`shrinkBoundaryInternal()` 的 VALUE 收集循环 `for (i = Math.max(startIndex, 0); i <= endIndex; i++)` 把选区外左锚点 `startIndex` 也计入，随后 `range.startIndex = valueIndexList[0] - 1` 使其每调用一次就左移一位（非幂等）。mousemove 调一次 shrink 就把 `{6,19}` 拉成 `{5,19}`（选区多显一个啊），Delete 时 TextControl 再调一次 shrink 又拉成 `{4,19}`（实际多删一个啊）。纯文本无 controlId 会提前 return，故只在控件内触发。**Why:** 选区内容为 `elementList[startIndex+1..endIndex]`，`startIndex` 是选区外左锚点，不应计入 VALUE 收集。**How to apply:** 循环起点改为 `Math.max(startIndex + 1, 0)`；`[selDebug]` 临时日志已清理；浏览器验证控件内向右/向左下拖选与 Delete 范围一致、空占位符替换与连续输入未受影响；lint 通过，51 项单测全通过；新增用例「选区全为 VALUE 时多次收缩保持幂等，不把左锚点计入选区」。
