---
name: canvasEditorV2 表格边框状态一致性约束
description: 表格级/单元格级边框单一数据源；有选区时表格级预设只改写选区（外框/内框按选区边界，虚线用 td.borderDash），共享边同步所有相邻单元格
type: feedback
---

表格边框状态必须遵守「单一数据源 + 共享边全量同步 + 选区优先」：无选区时表格级预设由 element.borderType 单独驱动并清空 td.borderTypes；进入单元格级/选区级边框编辑时，先把表格级边框固化为 td.borderTypes 并将 element.borderType 置为 EMPTY，再只改写目标单元格。共享边可能对应多个相邻单元格（rowspan/colspan），切换时必须同步全部对边。有选区时表格级 ALL/EMPTY/DASH/EXTERNAL/INTERNAL 只作用于选中单元格；EXTERNAL/INTERNAL 按选区边界而非整表边界判断，DASH 用 td.borderDash 表达局部虚线。

**Why:** 曾经 tableBorderType 同时写入 td.borderTypes 并保留 element.borderType，两套边框同时绘制，导致工具栏选中态/右键菜单与实际渲染不一致；getAdjacentTd 只取首个相邻单元格，合并单元格时残留线段；tableBorderType 原先忽略单元格选区，整张表都被改写，不符合用户要求的“只针对选中区域设置”。

**How to apply:** 修改表格边框/工具栏/右键菜单相关逻辑时，优先校验上述不变量；先用 getSelectedCellTdList(element) 判断选区，无选区才走整表分支；移除选区边界线条时同步选区外相邻单元格的对边；右键菜单边框选中态直接复用 RangeManager.getTableRangeStyle()，不要另算一份。
