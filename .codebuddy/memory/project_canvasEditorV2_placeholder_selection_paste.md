---
name: canvasEditorV2 残留占位符导致表单模式粘贴失败修复
description: 表单模式选区误含 PLACEHOLDER、粘贴被整格选中拦截的定位与修复
type: project
---

2026-12-14 修复：表单模式下选中单元格内控件内容偶发把残留 `PLACEHOLDER` 纳入选区，粘贴无法替换。首批修复处理了老数据中 `PLACEHOLDER` 与 `VALUE` 并存时 `RangeManager.shrinkBoundary()` 与 `Control.getSinglePlaceholderTdInfo()` 的内容边界问题。用户反馈仍有问题后加入 `[pasteDebug]` 字符串日志，真实浏览器复现确认另外三个根因：① 拖拽选区设置后没有收缩，range 变成 `1..4`（末位是 POSTFIX），`Control.isSinglePlaceholderCellAllSelected()` 用 `range.endIndex >= contentEndIndex` 判定整格内容全选，粘贴被 `input()` 拦截；② 用户日志显示选区最终是 `1..3`、allSelected=true 但没有任何 paste/input 日志，说明 `keydown()` 在文本全选时提前拦截了 Ctrl+V；③ 用户后续日志出现 `keydownBlocked key=Process` 与多次 `input blocked`，说明中文输入法合成与普通输入同样被宽泛的文本全选锁定拦截。

**Why:** 删除首字符曾误插占位符（已另行修复），历史数据里可能残留占位符元素；且拖拽选区会把 POSTFIX/后置零宽带进来，不能把它当作真实内容或整格对象选中。

**How to apply:** `RangeManager.shrinkBoundary()` 优先收集控件 `VALUE` 区间并把选区收缩到首个/末个 VALUE，锚点跳过残留 PLACEHOLDER；`mousemove.ts` 在拖拽 `setRange()` 后立即调用 `shrinkBoundary()`。`Control.getSinglePlaceholderTdInfo()` 的内容边界优先取 VALUE；`isSinglePlaceholderCellAllSelected()` 要求 `range.endIndex === contentEndIndex`，多带到 POSTFIX 不再拦截。新增 `isSinglePlaceholderCellObjectSelected()` 仅供粘贴路径判断整格对象选中；`CanvasEvent.input()/input()` 增加 `isPaste` 参数；最终 `keydown/index.ts` 与 `input.ts` 的全局拦截改为只调用 `isSinglePlaceholderCellObjectSelected()`，文本全选不再拦截普通输入/输入法/Ctrl+V；删除、方向键等仍在各自 handler 中保留宽泛全选锁定。`[pasteDebug]` 日志覆盖 shrink/tdInfo/allSelected/keydownAllowed/keydownBlocked/event/api/inputPaste/setValue/blocked，确认问题修复后应全局搜索并移除。验证：`npm run lint` 通过；keydown/range/control 合计 45 项全通过；浏览器复现真实 Ctrl+V 和输入法 Process+input，均成功替换内容。

2026-12-15 回归修复：用户反馈“打字只能原地打字”。浏览器日志显示 `[pasteDebug] shrink before {startIndex:2,endIndex:2} after {startIndex:1,endIndex:2}`，根因是 `RangeManager.shrinkBoundary()` 对控件内折叠光标也扩展成 `[PREFIX, VALUE]` 选区，下一次 `TextControl.setValue()` 会替换刚输入的字符。**Why:** 收缩边界是为拖拽/粘贴选区服务的，折叠光标只需要边界归位，不能变成选区。**How to apply:** `shrinkBoundaryInternal()` 在 VALUE 区间扩展前先判断 `isCollapsed`，折叠时只保留原 PLACEHOLDER/PREFIX 归位逻辑并立即返回；非折叠选区才收缩到 VALUE。浏览器验证表单控件连续输入 `ABC` 不再互相替换，普通文本从 `C` 后拖拽仍选中 `DE`；新增 `tests/core/range/shrinkBoundary.test.ts`「折叠光标位于 VALUE 时不扩展为选区」，`npm run lint` 及相关 47 项单测通过。
