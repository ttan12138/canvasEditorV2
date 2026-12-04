---
name: 表格单元格级调整语义（共享边界 + rowspan 校验）
description: cellMode 边框拖动的正确语义：共享边界移动、仅影响选中行、rowspan 合并单元格合法性校验
type: feedback
---

单元格级（cellMode）边框调整的正确语义是「共享边界移动」，而非「只移动选中单元格、另一侧留洞」。

**Why:** 用户反馈三个问题澄清了需求（表格含 rowspan 合并单元格时）：
1. 拖选中单元格右边界时，同行右侧未选中单元格的左边界应跟随（共享边界，不产生空白单元格）。
2. 只影响选中单元格所在的行，其他行即使边界 x 相同也不动。
3. 边界一侧是 rowspan>1 的合并单元格且未选中（未完整选中）时，拖动该边无效。
4. 若选中内容的边就是合并单元格的边，需要判断该合并单元格在这条边上的每一段；只有所有段都被选中才允许调整宽度，仅选中其中一部分行仍无效。

**How to apply:** 实现 resizeTableColumn 时，cellMode 与 colgroup 模式共用「共享边界移动」逻辑（collectBorderNeighbors），区别仅在于：cellMode 把 neighbors 筛选为选中单元格所在的行，并额外做 isCellModeBorderInvalid 校验（x1 两侧存在 rowspan>1、且其跨越的行与受影响行有交集的单元格时，必须该合并单元格在 x1 这一边的所有跨行段与边界列都落在选区包围盒内才放行，否则直接 return）。选区包围盒由 getSelectedCellBounds 统一计算（单元格级选区优先、回退跨行列文本选区），getSelectedCellSet 也复用它。不要用「只移动选中单元格、另一侧留洞 + 补 spacer」的旧语义。
