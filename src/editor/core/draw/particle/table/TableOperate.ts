import { ElementType, IElement, TableBorder, VerticalAlign } from '../../../..'
import { ZERO } from '../../../../dataset/constant/Common'
import { TABLE_CONTEXT_ATTR } from '../../../../dataset/constant/Element'
import {
  TableDisplay,
  TdBorder,
  TdSlash
} from '../../../../dataset/enum/table/Table'
import { DeepRequired } from '../../../../interface/Common'
import { IEditorOption } from '../../../../interface/Editor'
import { IColgroup } from '../../../../interface/table/Colgroup'
import { IInsertTableOption } from '../../../../interface/table/Table'
import { ITd } from '../../../../interface/table/Td'
import { ITr } from '../../../../interface/table/Tr'
import { cloneProperty, getUUID } from '../../../../utils'
import {
  formatElementContext,
  formatElementList
} from '../../../../utils/element'
import {
  boundariesToColgroup,
  collectBorderNeighbors,
  collectTableXBoundaries,
  computeBorderMovableRange,
  findBoundaryIndex,
  IBorderNeighbors,
  scaleColgroupToWidth,
  shrinkColgroupToWidth
} from '../../../../utils/table'
import { Position } from '../../../position/Position'
import { RangeManager } from '../../../range/RangeManager'
import { Draw } from '../../Draw'
import { TableParticle } from './TableParticle'
import { TableTool } from './TableTool'

export class TableOperate {
  private draw: Draw
  private range: RangeManager
  private position: Position
  private tableTool: TableTool
  private tableParticle: TableParticle
  private options: DeepRequired<IEditorOption>

  constructor(draw: Draw) {
    this.draw = draw
    this.range = draw.getRange()
    this.position = draw.getPosition()
    this.tableTool = draw.getTableTool()
    this.tableParticle = draw.getTableParticle()
    this.options = draw.getOptions()
  }

  public insertTable(
    row: number,
    col: number,
    options: IInsertTableOption = {}
  ) {
    const { tableDisplay, width } = options
    const { startIndex, endIndex } = this.range.getRange()
    if (!~startIndex && !~endIndex) return
    const { defaultTrMinHeight } = this.options.table
    const elementList = this.draw.getElementList()
    let offsetX = 0
    if (elementList[startIndex]?.listId) {
      const positionList = this.position.getPositionList()
      const { rowIndex } = positionList[startIndex]
      const rowList = this.draw.getRowList()
      const row = rowList[rowIndex]
      offsetX = row?.offsetX || 0
    }
    const innerWidth = this.draw.getContextInnerWidth() - offsetX
    // 非独占行表格需与文字同行：未指定宽度时默认取上下文宽度的一半
    const tableWidth =
      width ??
      (tableDisplay === TableDisplay.BLOCK ? innerWidth / 2 : innerWidth)
    // colgroup
    const colgroup: IColgroup[] = []
    const colWidth = tableWidth / col
    for (let c = 0; c < col; c++) {
      colgroup.push({
        width: colWidth
      })
    }
    // trlist
    const trList: ITr[] = []
    for (let r = 0; r < row; r++) {
      const tdList: ITd[] = []
      const tr: ITr = {
        height: defaultTrMinHeight,
        tdList
      }
      for (let c = 0; c < col; c++) {
        tdList.push({
          colspan: 1,
          rowspan: 1,
          value: []
        })
      }
      trList.push(tr)
    }
    const element: IElement = {
      type: ElementType.TABLE,
      value: '',
      colgroup,
      trList,
      ...(tableDisplay ? { tableDisplay } : {})
    }
    // 格式化element
    formatElementList([element], {
      editorOptions: this.options
    })
    formatElementContext(elementList, [element], startIndex, {
      editorOptions: this.options
    })
    const curIndex = startIndex + 1
    if (startIndex !== endIndex) {
      this.draw.deleteElementList(elementList, curIndex, endIndex - startIndex)
    }
    this.draw.getTraceParticle().markElementListInserted([element])
    this.draw.spliceElementList(elementList, curIndex, 0, [element])
    this.range.setRange(curIndex, curIndex)
    this.draw.render({ curIndex, isSetCursor: false })
  }

  // 作用于光标所在表格
  public changeTableDisplay(tableDisplay: TableDisplay) {
    const { isTable, index } = this.position.getPositionContext()
    if (!isTable) return
    const element = this.draw.getOriginalElementList()[index!]
    if (
      element?.type !== ElementType.TABLE ||
      element.tableDisplay === tableDisplay
    ) {
      return
    }
    element.tableDisplay = tableDisplay
    // 列宽保持不变：非独占行表格超出行宽时由排版按可用宽度压缩
    const { endIndex } = this.range.getRange()
    this.draw.render({ curIndex: endIndex })
  }

  public insertTableTopRow() {
    const positionContext = this.position.getPositionContext()
    if (!positionContext.isTable) return
    const { index, trIndex, tableId, tablePath } = positionContext
    const originalElementList = this.draw.getOriginalElementList()
    // 嵌套（子）表格时 index 指向外层表格，需沿 tablePath 取到当前实际表格
    const element =
      this.position.getTableElementByContext(originalElementList, positionContext) ||
      originalElementList[index!]
    const curTrList = element.trList!
    const curTr = curTrList[trIndex!]
    // 之前跨行的增加跨行数
    if (curTr.tdList.length < element.colgroup!.length) {
      // 空行（被rowspan完全覆盖）无首格，直接用当前行号
      const curTrNo = curTr.tdList.length ? curTr.tdList[0].rowIndex! : trIndex!
      for (let t = 0; t < trIndex!; t++) {
        const tr = curTrList[t]
        for (let d = 0; d < tr.tdList.length; d++) {
          const td = tr.tdList[d]
          if (td.rowspan > 1 && td.rowIndex! + td.rowspan >= curTrNo + 1) {
            td.rowspan += 1
          }
        }
      }
    }
    // 增加当前行
    const newTrId = getUUID()
    const newTr: ITr = {
      height: curTr.height,
      id: newTrId,
      tdList: []
    }
    for (let t = 0; t < curTr.tdList.length; t++) {
      const curTd = curTr.tdList[t]
      const newTdId = getUUID()
      newTr.tdList.push({
        id: newTdId,
        rowspan: 1,
        colspan: curTd.colspan,
        value: [
          {
            value: ZERO,
            size: 16,
            tableId,
            trId: newTrId,
            tdId: newTdId
          }
        ]
      })
    }
    curTrList.splice(trIndex!, 0, newTr)
    // 重新设置上下文（保留嵌套表格路径）
    const curTd = newTr.tdList[0]
    const nextTablePath = tablePath?.length
      ? tablePath.map((p, i) =>
          i === tablePath.length - 1
            ? {
                ...p,
                trIndex: trIndex!,
                tdIndex: 0,
                tdId: curTd?.id,
                trId: newTr.id,
                tableId
              }
            : p
        )
      : undefined
    this.position.setPositionContext({
      isTable: true,
      index,
      trIndex,
      tdIndex: 0,
      tdId: curTd?.id,
      trId: newTr.id,
      tableId,
      tablePath: nextTablePath
    })
    this.range.setRange(0, 0)
    // 重新渲染
    this.draw.render({ curIndex: 0 })
    this.tableTool.render()
  }

  public insertTableBottomRow() {
    const positionContext = this.position.getPositionContext()
    if (!positionContext.isTable) return
    const { index, trIndex, tableId, tablePath } = positionContext
    const originalElementList = this.draw.getOriginalElementList()
    // 嵌套（子）表格时 index 指向外层表格，需沿 tablePath 取到当前实际表格
    const element =
      this.position.getTableElementByContext(originalElementList, positionContext) ||
      originalElementList[index!]
    const curTrList = element.trList!
    const curTr = curTrList[trIndex!]
    const anchorTr =
      curTrList.length - 1 === trIndex ? curTr : curTrList[trIndex! + 1]
    // 之前/当前行跨行的增加跨行数
    if (anchorTr.tdList.length < element.colgroup!.length) {
      // 空行（被rowspan完全覆盖）无首格，直接用锚定行号
      const curTrNo = anchorTr.tdList.length
        ? anchorTr.tdList[0].rowIndex!
        : anchorTr === curTr
          ? trIndex!
          : trIndex! + 1
      for (let t = 0; t < trIndex! + 1; t++) {
        const tr = curTrList[t]
        for (let d = 0; d < tr.tdList.length; d++) {
          const td = tr.tdList[d]
          if (td.rowspan > 1 && td.rowIndex! + td.rowspan >= curTrNo + 1) {
            td.rowspan += 1
          }
        }
      }
    }
    // 增加当前行
    const newTrId = getUUID()
    const newTr: ITr = {
      height: anchorTr.height,
      id: newTrId,
      tdList: []
    }
    for (let t = 0; t < anchorTr.tdList.length; t++) {
      const curTd = anchorTr.tdList[t]
      const newTdId = getUUID()
      newTr.tdList.push({
        id: newTdId,
        rowspan: 1,
        colspan: curTd.colspan,
        value: [
          {
            value: ZERO,
            size: 16,
            tableId,
            trId: newTrId,
            tdId: newTdId
          }
        ]
      })
    }
    curTrList.splice(trIndex! + 1, 0, newTr)
    // 重新设置上下文（保留嵌套表格路径）
    const curTd = newTr.tdList[0]
    const nextTablePath = tablePath?.length
      ? tablePath.map((p, i) =>
          i === tablePath.length - 1
            ? {
                ...p,
                trIndex: trIndex! + 1,
                tdIndex: 0,
                tdId: curTd?.id,
                trId: newTr.id,
                tableId: element.id
              }
            : p
        )
      : undefined
    this.position.setPositionContext({
      isTable: true,
      index,
      trIndex: trIndex! + 1,
      tdIndex: 0,
      tdId: curTd?.id,
      trId: newTr.id,
      tableId: element.id,
      tablePath: nextTablePath
    })
    this.range.setRange(0, 0)
    // 重新渲染
    this.draw.render({ curIndex: 0 })
  }

  public adjustColWidth(element: IElement) {
    if (element.type !== ElementType.TABLE) return
    // 允许表格超出正文区域时无需压缩列宽
    const { defaultColMinWidth, overflow } = this.options.table
    if (overflow) return
    const colgroup = element.colgroup!
    const colgroupWidth = colgroup.reduce((pre, cur) => pre + cur.width, 0)
    const width = this.draw.getOriginalInnerWidth()
    if (colgroupWidth > width) {
      // 过滤大于最小宽度的列（可能减少宽度的列）
      const greaterMinWidthCol = colgroup.filter(
        col => col.width > defaultColMinWidth
      )
      // 均分多余宽度
      const adjustWidth = (colgroupWidth - width) / greaterMinWidthCol.length
      for (let g = 0; g < colgroup.length; g++) {
        const group = colgroup[g]
        // 小于最小宽度的列不处理
        if (group.width - adjustWidth >= defaultColMinWidth) {
          group.width -= adjustWidth
        }
      }
    }
  }

  /**
   * 重建表格网格（需求 1.3 / 2.4）：
   * 收集每行单元格水平边界的并集作为新列边界，据此重推 colgroup 宽度；
   * 再逐行按单元格覆盖的列区间推断 colspan/colIndex，空洞处补占位单元格，
   * 保证每行连续，得到最新表格。
   */
  public rebuildTableGrid(element: IElement) {
    const trList = element.trList
    if (!trList?.length) return
    const tableWidth =
      element.width ??
      (element.colgroup || []).reduce((pre, cur) => pre + cur.width, 0)
    const boundaries = collectTableXBoundaries(trList, tableWidth)
    const newColgroup = boundariesToColgroup(boundaries)
    const rowCount = trList.length
    const colCount = newColgroup.length
    if (!colCount) return
    // 1. 依据当前 x/width 推断每个单元格的 colIndex / colspan
    const allTds: ITd[] = []
    for (let r = 0; r < rowCount; r++) {
      for (const td of trList[r].tdList) {
        const left = td.x ?? 0
        const right = left + (td.width ?? 0)
        td.colIndex = findBoundaryIndex(boundaries, left)
        td.colspan = Math.max(
          1,
          findBoundaryIndex(boundaries, right) - td.colIndex
        )
        allTds.push(td)
      }
    }
    // 2. 网格占位（行 × 列），用于检测并补齐空洞
    const grid: (ITd | null)[][] = Array.from({ length: rowCount }, () =>
      Array.from({ length: colCount }, () => null)
    )
    for (const td of allTds) {
      const r = td.rowIndex ?? 0
      const c = td.colIndex ?? 0
      const rs = Math.max(1, td.rowspan || 1)
      const cs = Math.max(1, td.colspan || 1)
      for (let rr = r; rr < Math.min(rowCount, r + rs); rr++) {
        for (let cc = c; cc < Math.min(colCount, c + cs); cc++) {
          grid[rr][cc] = td
        }
      }
    }
    // 3. 补空洞为占位单元格
    for (let r = 0; r < rowCount; r++) {
      for (let c = 0; c < colCount; c++) {
        if (grid[r][c]) continue
        const tdId = getUUID()
        grid[r][c] = {
          id: tdId,
          rowspan: 1,
          colspan: 1,
          value: [
            {
              value: ZERO,
              size: 16,
              tableId: element.id,
              trId: trList[r].id,
              tdId
            }
          ],
          rowIndex: r,
          colIndex: c
        }
      }
    }
    // 4. 重建每行 tdList（按列序、去重；跨行单元格仅保留在起始行）
    for (let r = 0; r < rowCount; r++) {
      const tr = trList[r]
      const tdList: ITd[] = []
      const used = new Set<ITd>()
      for (let c = 0; c < colCount; c++) {
        const td = grid[r][c]
        if (!td || used.has(td) || (td.rowIndex ?? 0) !== r) continue
        used.add(td)
        tdList.push(td)
      }
      tr.tdList = tdList
      tdList.forEach((td, d) => {
        td.trIndex = r
        td.tdIndex = d
        for (const item of td.value || []) {
          item.tableId = element.id
          item.trId = tr.id
          item.tdId = td.id
        }
      })
    }
    element.colgroup = newColgroup
    // 5. 重算行列信息
    this.tableParticle.computeRowColInfo(element)
  }

  /**
   * 列边框联动调整（需求 1.x / 2.x）。
   * @param element 目标表格
   * @param x1 被拖拽边框原始位置（未缩放）
   * @param targetX1 目标位置（未缩放）
   * @param cellMode 单元格级模式：仅影响选中单元格
   */
  public resizeTableColumn(
    element: IElement,
    x1: number,
    targetX1: number,
    cellMode: boolean
  ) {
    if (element.type !== ElementType.TABLE) return
    const trList = element.trList
    if (!trList?.length) return
    // 确保 x/width 最新
    this.tableParticle.computeRowColInfo(element)
    const minWidth = this.options.table.defaultColMinWidth
    if (Math.abs(targetX1 - x1) < 0.01) return

    // 收集所有行中 x1 两侧的相邻单元格（共享边界）
    const allNeighbors = collectBorderNeighbors(trList, x1)
    if (!allNeighbors.length) return

    let neighbors = allNeighbors
    if (cellMode) {
      const selectedSet = this.getSelectedCellSet(element)
      if (!selectedSet.size) return
      // 只保留「选中单元格所在的行」，实现仅影响选中区域（不波及其他行）
      neighbors = allNeighbors.filter(
        n =>
          n.leftTds.some(td => selectedSet.has(td)) ||
          n.rightTds.some(td => selectedSet.has(td))
      )
      if (!neighbors.length) return
      // 合法性校验（问题3）：边框一侧是合并单元格时，其在该边上的
      // 每一段都必须处于选中范围，否则拖动无效
      if (
        this.isCellModeBorderInvalid(
          element,
          allNeighbors,
          neighbors,
          selectedSet
        )
      ) {
        return
      }
    }

    // 共享边界移动：左侧单元格右边界移动，右侧单元格左边界跟随
    const moveTds: { td: ITd; isLeft: boolean }[] = []
    for (const n of neighbors) {
      for (const td of n.leftTds) moveTds.push({ td, isLeft: true })
      for (const td of n.rightTds) moveTds.push({ td, isLeft: false })
    }
    const [minX, maxX] = computeBorderMovableRange(neighbors, minWidth)
    const newX1 = Math.min(Math.max(targetX1, minX), maxX)
    const moveDelta = newX1 - x1
    if (Math.abs(moveDelta) < 0.01) return

    // 应用移动
    for (const { td, isLeft } of moveTds) {
      if (isLeft) {
        td.width = (td.width ?? 0) + moveDelta
      } else {
        td.x = (td.x ?? 0) + moveDelta
        td.width = (td.width ?? 0) - moveDelta
      }
    }

    // 重建网格（1.3 / 2.4）
    this.rebuildTableGrid(element)
    this.draw.render({ isSetCursor: false })
  }

  /**
   * 判断单元格级模式下拖动 x1 是否非法（问题3）：
   * x1 一侧存在 rowspan>1 的合并单元格且其跨越行与受影响行有交集时，
   * 必须该合并单元格在 x1 这一边上的所有段都被选中，才允许调整。
   */
  private isCellModeBorderInvalid(
    element: IElement,
    allNeighbors: IBorderNeighbors[],
    affectedNeighbors: IBorderNeighbors[],
    selectedSet: Set<ITd>
  ): boolean {
    const bounds = this.getSelectedCellBounds(element)
    if (!bounds) return true
    const affectedRows = new Set<number>()
    for (const n of affectedNeighbors) {
      for (const td of [...n.leftTds, ...n.rightTds]) {
        if (td.rowIndex !== undefined) affectedRows.add(td.rowIndex)
      }
    }
    for (const n of allNeighbors) {
      for (const td of [...n.leftTds, ...n.rightTds]) {
        if ((td.rowspan ?? 1) <= 1) continue
        const startRow = td.rowIndex ?? 0
        const endRow = startRow + (td.rowspan ?? 1) - 1
        const overlaps = [...affectedRows].some(
          r => r >= startRow && r <= endRow
        )
        if (!overlaps) continue
        if (!selectedSet.has(td)) return true
        // 合并单元格在该边界上的列：作为左侧单元格取末列，作为右侧单元格取首列
        const isLeftSide = n.leftTds.includes(td)
        const edgeCol = isLeftSide
          ? (td.colIndex ?? 0) + (td.colspan ?? 1) - 1
          : (td.colIndex ?? 0)
        // 所有跨行段与边界列都必须落在选中范围内
        const isEdgeFullySelected =
          bounds.startRowIndex <= startRow &&
          bounds.endRowIndex >= endRow &&
          bounds.startColIndex <= edgeCol &&
          bounds.endColIndex >= edgeCol
        if (!isEdgeFullySelected) return true
      }
    }
    return false
  }

  /** 获取当前单元格级选中区域（2.1）的单元格列表 */
  public getSelectedCellTdList(element: IElement): ITd[] {
    return [...this.getSelectedCellSet(element)]
  }

  /** 计算选中区域（单元格级优先，回退跨行列文本选区）的行列包围盒 */
  private getSelectedCellBounds(element: IElement): {
    startColIndex: number
    endColIndex: number
    startRowIndex: number
    endRowIndex: number
  } | null {
    const trList = element.trList!
    const collect = (startTd: ITd, endTd: ITd) => {
      let s = startTd
      let e = endTd
      if ((s.x ?? 0) > (e.x ?? 0) || (s.y ?? 0) > (e.y ?? 0)) {
        ;[s, e] = [e, s]
      }
      return {
        startColIndex: s.colIndex ?? 0,
        endColIndex: (e.colIndex ?? 0) + (e.colspan || 1) - 1,
        startRowIndex: s.rowIndex ?? 0,
        endRowIndex: (e.rowIndex ?? 0) + (e.rowspan || 1) - 1
      }
    }
    // 优先单元格级选中（2.1）
    const cellSelection = this.range.getCellSelection()
    if (cellSelection && cellSelection.tableId === element.id) {
      const { startTrIndex, startTdIndex, endTrIndex, endTdIndex } =
        cellSelection
      const startTd = trList[startTrIndex]?.tdList[startTdIndex]
      const endTd = trList[endTrIndex]?.tdList[endTdIndex]
      return startTd && endTd ? collect(startTd, endTd) : null
    }
    // 回退：跨行列文本选区
    const {
      isCrossRowCol,
      tableId,
      startTdIndex,
      endTdIndex,
      startTrIndex,
      endTrIndex
    } = this.range.getRange()
    if (isCrossRowCol && tableId === element.id) {
      const startTd = trList[startTrIndex!]?.tdList[startTdIndex!]
      const endTd = trList[endTrIndex!]?.tdList[endTdIndex!]
      return startTd && endTd ? collect(startTd, endTd) : null
    }
    return null
  }

  /** 获取当前单元格级选中区域（优先 2.1 选区，回退跨行列文本选区）的单元格集合 */
  private getSelectedCellSet(element: IElement): Set<ITd> {
    const trList = element.trList!
    const result = new Set<ITd>()
    const bounds = this.getSelectedCellBounds(element)
    if (!bounds) return result
    for (const tr of trList) {
      for (const td of tr.tdList) {
        const c = td.colIndex ?? 0
        const r = td.rowIndex ?? 0
        if (
          c >= bounds.startColIndex &&
          c <= bounds.endColIndex &&
          r >= bounds.startRowIndex &&
          r <= bounds.endRowIndex
        ) {
          result.add(td)
        }
      }
    }
    return result
  }

  public insertTableLeftCol() {
    const positionContext = this.position.getPositionContext()
    if (!positionContext.isTable) return
    const { index, tdIndex, tableId, tablePath } = positionContext
    const originalElementList = this.draw.getOriginalElementList()
    // 嵌套（子）表格时 index 指向外层表格，需沿 tablePath 取到当前实际表格
    const element =
      this.position.getTableElementByContext(originalElementList, positionContext) ||
      originalElementList[index!]
    const curTrList = element.trList!
    const curTdIndex = tdIndex ?? curTrList[0].tdList.length - 1
    // 增加列
    for (let t = 0; t < curTrList.length; t++) {
      const tr = curTrList[t]
      const tdId = getUUID()
      tr.tdList.splice(curTdIndex, 0, {
        id: tdId,
        rowspan: 1,
        colspan: 1,
        value: [
          {
            value: ZERO,
            size: 16,
            tableId,
            trId: tr.id,
            tdId
          }
        ]
      })
    }
    // 重新计算宽度
    const { defaultColMinWidth } = this.options.table
    const colgroup = element.colgroup!
    colgroup.splice(curTdIndex, 0, {
      width: defaultColMinWidth
    })
    this.adjustColWidth(element)
    // 重新设置上下文（保留嵌套表格路径）
    const curTd = curTrList[0].tdList[curTdIndex]
    const nextTablePath = tablePath?.length
      ? tablePath.map((p, i) =>
          i === tablePath.length - 1
            ? {
                ...p,
                trIndex: 0,
                tdIndex: curTdIndex,
                tdId: curTd?.id,
                trId: curTrList[0].id,
                tableId: element.id
              }
            : p
        )
      : undefined
    this.position.setPositionContext({
      isTable: true,
      index,
      trIndex: 0,
      tdIndex: curTdIndex,
      tdId: curTd?.id,
      trId: curTrList[0].id,
      tableId: element.id,
      tablePath: nextTablePath
    })
    this.range.setRange(0, 0)
    // 重新渲染
    this.draw.render({ curIndex: 0 })
    this.tableTool.render()
  }

  public insertTableRightCol() {
    const positionContext = this.position.getPositionContext()
    if (!positionContext.isTable) return
    const { index, tdIndex, tableId, tablePath } = positionContext
    const originalElementList = this.draw.getOriginalElementList()
    // 嵌套（子）表格时 index 指向外层表格，需沿 tablePath 取到当前实际表格
    const element =
      this.position.getTableElementByContext(originalElementList, positionContext) ||
      originalElementList[index!]
    const curTrList = element.trList!
    const curTdIndex = (tdIndex ?? curTrList[0].tdList.length - 1) + 1
    // 增加列
    for (let t = 0; t < curTrList.length; t++) {
      const tr = curTrList[t]
      const tdId = getUUID()
      tr.tdList.splice(curTdIndex, 0, {
        id: tdId,
        rowspan: 1,
        colspan: 1,
        value: [
          {
            value: ZERO,
            size: 16,
            tableId,
            trId: tr.id,
            tdId
          }
        ]
      })
    }
    // 重新计算宽度
    const { defaultColMinWidth } = this.options.table
    const colgroup = element.colgroup!
    colgroup.splice(curTdIndex, 0, {
      width: defaultColMinWidth
    })
    this.adjustColWidth(element)
    // 重新设置上下文（保留嵌套表格路径）
    const curTd = curTrList[0].tdList[curTdIndex]
    const nextTablePath = tablePath?.length
      ? tablePath.map((p, i) =>
          i === tablePath.length - 1
            ? {
                ...p,
                trIndex: 0,
                tdIndex: curTdIndex,
                tdId: curTd?.id,
                trId: curTrList[0].id,
                tableId: element.id
              }
            : p
        )
      : undefined
    this.position.setPositionContext({
      isTable: true,
      index,
      trIndex: 0,
      tdIndex: curTdIndex,
      tdId: curTd?.id,
      trId: curTrList[0].id,
      tableId: element.id,
      tablePath: nextTablePath
    })
    this.range.setRange(0, 0)
    // 重新渲染
    this.draw.render({ curIndex: 0 })
  }

  public deleteTableRow() {
    const positionContext = this.position.getPositionContext()
    if (!positionContext.isTable) return
    const { index, trIndex, tdIndex } = positionContext
    const originalElementList = this.draw.getOriginalElementList()
    const element = originalElementList[index!]
    const trList = element.trList!
    const curTr = trList[trIndex!]
    const curTdRowIndex = curTr.tdList[tdIndex!].rowIndex!
    // 如果是最后一行，直接删除整个表格
    if (trList.length <= 1) {
      this.deleteTable()
      return
    }
    // 之前行缩小rowspan
    for (let r = 0; r < curTdRowIndex; r++) {
      const tr = trList[r]
      const tdList = tr.tdList
      for (let d = 0; d < tdList.length; d++) {
        const td = tdList[d]
        if (td.rowIndex! + td.rowspan > curTdRowIndex) {
          td.rowspan--
        }
      }
    }
    // 补跨行
    for (let d = 0; d < curTr.tdList.length; d++) {
      const td = curTr.tdList[d]
      if (td.rowspan > 1) {
        const tdId = getUUID()
        const nextTr = trList[trIndex! + 1]
        nextTr.tdList.splice(d, 0, {
          id: tdId,
          rowspan: td.rowspan - 1,
          colspan: td.colspan,
          value: [
            {
              value: ZERO,
              size: 16,
              tableId: element.id,
              trId: nextTr.id,
              tdId
            }
          ]
        })
      }
    }
    // 删除当前行
    trList.splice(trIndex!, 1)
    // 重新设置上下文
    this.position.setPositionContext({
      isTable: false
    })
    this.range.clearRange()
    // 重新渲染
    this.draw.render({
      curIndex: positionContext.index
    })
    this.tableTool.dispose()
  }

  public deleteTableCol() {
    const positionContext = this.position.getPositionContext()
    if (!positionContext.isTable) return
    const { index, tdIndex, trIndex } = positionContext
    const originalElementList = this.draw.getOriginalElementList()
    const element = originalElementList[index!]
    const curTrList = element.trList!
    const curTd = curTrList[trIndex!].tdList[tdIndex!]
    const curColIndex = curTd.colIndex!
    // 如果是最后一列，直接删除整个表格
    const moreTdTr = curTrList.find(tr => tr.tdList.length > 1)
    if (!moreTdTr) {
      this.deleteTable()
      return
    }
    // 缩小colspan或删除与当前列重叠的单元格
    for (let t = 0; t < curTrList.length; t++) {
      const tr = curTrList[t]
      for (let d = 0; d < tr.tdList.length; d++) {
        const td = tr.tdList[d]
        if (
          td.colIndex! <= curColIndex &&
          td.colIndex! + td.colspan > curColIndex
        ) {
          if (td.colspan > 1) {
            td.colspan--
          } else {
            tr.tdList.splice(d, 1)
          }
        }
      }
    }
    element.colgroup?.splice(curColIndex, 1)
    // 重新设置上下文
    this.position.setPositionContext({
      isTable: false
    })
    this.range.setRange(0, 0)
    // 重新渲染
    this.draw.render({
      curIndex: positionContext.index
    })
    this.tableTool.dispose()
  }

  public deleteTable() {
    const positionContext = this.position.getPositionContext()
    if (!positionContext.isTable) return
    const originalElementList = this.draw.getOriginalElementList()
    // 数据层始终为单一表格（跨页仅在渲染层拆分），直接删除即可
    const deleteStartIndex = positionContext.index!
    originalElementList.splice(deleteStartIndex, 1)
    const curIndex = deleteStartIndex - 1
    this.position.setPositionContext({
      isTable: false,
      index: curIndex
    })
    this.range.setRange(curIndex, curIndex)
    this.draw.render({ curIndex })
    this.tableTool.dispose()
  }

  public mergeTableCell() {
    const positionContext = this.position.getPositionContext()
    if (!positionContext.isTable) return
    const {
      isCrossRowCol,
      startTdIndex,
      endTdIndex,
      startTrIndex,
      endTrIndex
    } = this.range.getRange()
    if (!isCrossRowCol) return
    const originalElementList = this.draw.getOriginalElementList()
    const element = this.position.getTableElementByContext(
      originalElementList,
      positionContext
    )!
    const curTrList = element.trList!
    let startTd = curTrList[startTrIndex!].tdList[startTdIndex!]
    let endTd = curTrList[endTrIndex!].tdList[endTdIndex!]
    // 合并范围使用逻辑列序，避免 RTL 物理坐标反转后得到空选区
    const isAfter =
      startTd.y! > endTd.y! ||
      (this.tableParticle.isRtl(element)
        ? startTd.colIndex! > endTd.colIndex!
        : startTd.x! > endTd.x!)
    if (isAfter) {
      ;[startTd, endTd] = [endTd, startTd]
    }
    const startColIndex = startTd.colIndex!
    const endColIndex = endTd.colIndex! + (endTd.colspan - 1)
    const startRowIndex = startTd.rowIndex!
    const endRowIndex = endTd.rowIndex! + (endTd.rowspan - 1)
    // 选区行列
    const rowCol: ITd[][] = []
    for (let t = 0; t < curTrList.length; t++) {
      const tr = curTrList[t]
      const tdList: ITd[] = []
      for (let d = 0; d < tr.tdList.length; d++) {
        const td = tr.tdList[d]
        const tdColIndex = td.colIndex!
        const tdRowIndex = td.rowIndex!
        if (
          tdColIndex >= startColIndex &&
          tdColIndex <= endColIndex &&
          tdRowIndex >= startRowIndex &&
          tdRowIndex <= endRowIndex
        ) {
          tdList.push(td)
        }
      }
      if (tdList.length) {
        rowCol.push(tdList)
      }
    }
    if (!rowCol.length) return
    // 是否是矩形
    const lastRow = rowCol[rowCol.length - 1]
    const leftTop = rowCol[0][0]
    const rightBottom = lastRow[lastRow.length - 1]
    const isRtl = this.tableParticle.isRtl(element)
    const startX = isRtl ? rightBottom.x! : leftTop.x!
    const startY = leftTop.y!
    const endX = isRtl
      ? leftTop.x! + leftTop.width!
      : rightBottom.x! + rightBottom.width!
    const endY = rightBottom.y! + rightBottom.height!
    for (let t = 0; t < rowCol.length; t++) {
      const tr = rowCol[t]
      for (let d = 0; d < tr.length; d++) {
        const td = tr[d]
        const tdStartX = td.x!
        const tdStartY = td.y!
        const tdEndX = tdStartX + td.width!
        const tdEndY = tdStartY + td.height!
        // 存在不符合项
        if (
          startX > tdStartX ||
          startY > tdStartY ||
          endX < tdEndX ||
          endY < tdEndY
        ) {
          return
        }
      }
    }
    // 合并单元格
    const mergeTdIdList: string[] = []
    const anchorTd = rowCol[0][0]
    const anchorElement = anchorTd.value[0]
    for (let t = 0; t < rowCol.length; t++) {
      const tr = rowCol[t]
      for (let d = 0; d < tr.length; d++) {
        const td = tr[d]
        const isAnchorTd = t === 0 && d === 0
        // 缓存待删除单元id并合并单元格内容
        if (!isAnchorTd) {
          mergeTdIdList.push(td.id!)
          // 被合并单元格没内容时忽略换行符
          const startTdValueIndex = td.value.length > 1 ? 0 : 1
          // 复制表格属性后追加
          for (let d = startTdValueIndex; d < td.value.length; d++) {
            const tdElement = td.value[d]
            cloneProperty<IElement>(
              TABLE_CONTEXT_ATTR,
              anchorElement,
              tdElement
            )
            anchorTd.value.push(tdElement)
          }
        }
        // 列合并
        if (t === 0 && d !== 0) {
          anchorTd.colspan += td.colspan
        }
        // 行合并
        if (t !== 0) {
          if (anchorTd.colIndex === td.colIndex) {
            anchorTd.rowspan += td.rowspan
          }
        }
      }
    }
    // 移除多余单元格
    for (let t = 0; t < curTrList.length; t++) {
      const tr = curTrList[t]
      let d = 0
      while (d < tr.tdList.length) {
        const td = tr.tdList[d]
        if (mergeTdIdList.includes(td.id!)) {
          tr.tdList.splice(d, 1)
          d--
        }
        d++
      }
    }
    // 设置上下文信息
    this.position.setPositionContext(
      this.position.buildTablePositionContext(
        positionContext,
        element,
        anchorTd.trIndex!,
        anchorTd.tdIndex!
      )
    )
    const curIndex = anchorTd.value.length - 1
    this.range.setRange(curIndex, curIndex)
    // 重新渲染
    this.draw.render()
    this.tableTool.render()
  }

  public cancelMergeTableCell() {
    const positionContext = this.position.getPositionContext()
    if (!positionContext.isTable) return
    const { tdIndex, trIndex } = positionContext
    const originalElementList = this.draw.getOriginalElementList()
    const element = this.position.getTableElementByContext(
      originalElementList,
      positionContext
    )!
    const curTrList = element.trList!
    const curTr = curTrList[trIndex!]!
    const curTd = curTr.tdList[tdIndex!]
    if (curTd.rowspan === 1 && curTd.colspan === 1) return
    const colspan = curTd.colspan
    // 设置跨列
    if (curTd.colspan > 1) {
      for (let c = 1; c < curTd.colspan; c++) {
        const tdId = getUUID()
        curTr.tdList.splice(tdIndex! + c, 0, {
          id: tdId,
          rowspan: 1,
          colspan: 1,
          value: [
            {
              value: ZERO,
              size: 16,
              tableId: element.id,
              trId: curTr.id,
              tdId
            }
          ]
        })
      }
      curTd.colspan = 1
    }
    // 设置跨行
    if (curTd.rowspan > 1) {
      for (let r = 1; r < curTd.rowspan; r++) {
        const tr = curTrList[trIndex! + r]
        for (let c = 0; c < colspan; c++) {
          const tdId = getUUID()
          tr.tdList.splice(curTd.colIndex!, 0, {
            id: tdId,
            rowspan: 1,
            colspan: 1,
            value: [
              {
                value: ZERO,
                size: 16,
                tableId: element.id,
                trId: tr.id,
                tdId
              }
            ]
          })
        }
      }
      curTd.rowspan = 1
    }
    // 重新渲染
    const curIndex = curTd.value.length - 1
    this.range.setRange(curIndex, curIndex)
    this.draw.render()
    this.tableTool.render()
  }

  public splitVerticalTableCell() {
    const positionContext = this.position.getPositionContext()
    if (!positionContext.isTable) return
    // 暂时忽略跨行列选择
    const range = this.range.getRange()
    if (range.isCrossRowCol) return
    const { index, tdIndex, trIndex } = positionContext
    const originalElementList = this.draw.getOriginalElementList()
    const element = originalElementList[index!]
    const curTrList = element.trList!
    const curTr = curTrList[trIndex!]!
    const curTd = curTr.tdList[tdIndex!]
    // 增加列属性：使用逻辑列号，避免合并单元格左侧已有跨列时插错位置
    const insertColIndex = curTd.colIndex ?? tdIndex!
    element.colgroup!.splice(insertColIndex + 1, 0, {
      width: this.options.table.defaultColMinWidth
    })
    // 同行增加td，非同行增加跨列数
    for (let t = 0; t < curTrList.length; t++) {
      const tr = curTrList[t]
      let d = 0
      while (d < tr.tdList.length) {
        const td = tr.tdList[d]
        // 非同行：存在交叉时增加跨列数
        if (td.rowIndex !== curTd.rowIndex) {
          if (
            td.colIndex! <= curTd.colIndex! &&
            td.colIndex! + td.colspan > curTd.colIndex!
          ) {
            td.colspan++
          }
        } else {
          // 当前单元格：往右插入td
          if (td.id === curTd.id) {
            const tdId = getUUID()
            curTr.tdList.splice(d + curTd.colspan, 0, {
              id: tdId,
              rowspan: curTd.rowspan,
              colspan: 1,
              value: [
                {
                  value: ZERO,
                  size: 16,
                  tableId: element.id,
                  trId: tr.id,
                  tdId
                }
              ]
            })
            d++
          }
        }
        d++
      }
    }
    // 重新渲染
    this.draw.render()
    this.tableTool.render()
  }

  public splitHorizontalTableCell() {
    const positionContext = this.position.getPositionContext()
    if (!positionContext.isTable) return
    // 暂时忽略跨行列选择
    const range = this.range.getRange()
    if (range.isCrossRowCol) return
    const { index, tdIndex, trIndex } = positionContext
    const originalElementList = this.draw.getOriginalElementList()
    const element = originalElementList[index!]
    const curTrList = element.trList!
    const curTr = curTrList[trIndex!]!
    const curTd = curTr.tdList[tdIndex!]
    // 追加的行跳出循环
    let appendTrIndex = -1
    // 交叉行增加rowspan，当前单元格往下追加一行tr
    let t = 0
    while (t < curTrList.length) {
      if (t === appendTrIndex) {
        t++
        continue
      }
      const tr = curTrList[t]
      let d = 0
      while (d < tr.tdList.length) {
        const td = tr.tdList[d]
        if (td.id === curTd.id) {
          const trId = getUUID()
          const tdId = getUUID()
          curTrList.splice(t + curTd.rowspan, 0, {
            id: trId,
            height: this.options.table.defaultTrMinHeight,
            tdList: [
              {
                id: tdId,
                rowspan: 1,
                colspan: curTd.colspan,
                value: [
                  {
                    value: ZERO,
                    size: 16,
                    tableId: element.id,
                    trId,
                    tdId
                  }
                ]
              }
            ]
          })
          appendTrIndex = t + curTd.rowspan
        } else if (
          td.rowIndex! >= curTd.rowIndex! &&
          td.rowIndex! < curTd.rowIndex! + curTd.rowspan &&
          td.rowIndex! + td.rowspan >= curTd.rowIndex! + curTd.rowspan
        ) {
          // 1. 循环td上方大于等于当前td上方 && 小于当前td的下方=>存在交叉
          // 2. 循环td下方大于或等于当前td下方
          td.rowspan++
        }
        d++
      }
      t++
    }
    // 重新渲染
    this.draw.render()
    this.tableTool.render()
  }

  /**
   * 将当前单元格原地替换为 rowCount × colCount 的网格。
   * - 原单元格数据只保留在第一个新单元格；
   * - 按旧区域行高/列宽与拆分目标数重新规划整表行列边界；
   * - 其他单元格按新边界覆盖关系调整 rowspan/colspan，不额外插入空白单元格；
   * - 行列数与原跨度一致时保留旧对齐，否则把原区域总宽高均分。
   */
  public splitTableCell(payload: { rowCount: number; colCount: number }) {
    const positionContext = this.position.getPositionContext()
    if (!positionContext.isTable) return
    const range = this.range.getRange()
    if (range.isCrossRowCol) return
    const { index, tdIndex, trIndex } = positionContext
    const originalElementList = this.draw.getOriginalElementList()
    const element =
      this.position.getTableElementByContext(originalElementList, positionContext) ||
      originalElementList[index!]
    const curTr = element?.trList?.[trIndex!]
    const curTd = curTr?.tdList?.[tdIndex!]
    if (!element || !curTr || !curTd) return
    const oldRowspan = Math.max(1, curTd.rowspan || 1)
    const oldColspan = Math.max(1, curTd.colspan || 1)
    const rowCount = Math.max(1, Math.min(20, Math.floor(payload.rowCount || 1)))
    const colCount = Math.max(1, Math.min(20, Math.floor(payload.colCount || 1)))
    if (rowCount === 1 && colCount === 1) {
      if (oldRowspan > 1 || oldColspan > 1) this.cancelMergeTableCell()
      return
    }
    // 使用坐标边界重规划：均分目标边界 + 区域内外已有单元格边界（±3 吸附合并）。
    this.tableParticle.computeRowColInfo(element)
    const startRow = curTd.rowIndex ?? trIndex!
    const startCol = curTd.colIndex ?? tdIndex!
    const originalValue = curTd.value
    const colgroup = element.colgroup || (element.colgroup = [])
    const trList = element.trList || []
    const origXBounds: number[] = [0]
    for (const item of colgroup) {
      origXBounds.push(origXBounds[origXBounds.length - 1] + (item.width || 0))
    }
    const origYBounds: number[] = [0]
    for (const tr of trList) {
      origYBounds.push(
        origYBounds[origYBounds.length - 1] +
          (tr.height || this.options.table.defaultTrMinHeight)
      )
    }
    const startX = curTd.x ?? origXBounds[startCol]
    const startY = curTd.y ?? origYBounds[startRow]
    const totalWidth =
      (curTd.width ?? origXBounds[startCol + oldColspan] - startX) ||
      this.options.table.defaultColMinWidth * oldColspan
    const totalHeight =
      (curTd.height ?? origYBounds[startRow + oldRowspan] - startY) ||
      this.options.table.defaultTrMinHeight * oldRowspan
    const endX = startX + totalWidth
    const endY = startY + totalHeight

    const equalXIndexes = Array.from(
      { length: colCount + 1 },
      (_, i) => startX + (i * totalWidth) / colCount
    )
    const equalYIndexes = Array.from(
      { length: rowCount + 1 },
      (_, i) => startY + (i * totalHeight) / rowCount
    )
    const xIndexes = [...equalXIndexes]
    const yIndexes = [...equalYIndexes]
    const collectBoundary = (bounds: number[], value: number) => {
      if (bounds.some(item => Math.abs(item - value) <= 3)) return
      bounds.push(value)
    }
    const uniqueTds: ITd[] = []
    const seenTd = new Set<ITd>()
    for (let r = 0; r < trList.length; r++) {
      for (const td of trList[r].tdList) {
        if (!seenTd.has(td)) {
          seenTd.add(td)
          uniqueTds.push(td)
        }
        if (td === curTd) continue
        const c = td.colIndex ?? 0
        const x = td.x ?? origXBounds[c]
        const w =
          td.width ??
          origXBounds[c + (td.colspan || 1)] - origXBounds[c]
        if (x < endX && x + w > startX) {
          collectBoundary(xIndexes, x)
          collectBoundary(xIndexes, x + w)
        }
        const y = td.y ?? origYBounds[r]
        const h =
          td.height ??
          origYBounds[r + (td.rowspan || 1)] - origYBounds[r]
        if (y < endY && y + h > startY) {
          collectBoundary(yIndexes, y)
          collectBoundary(yIndexes, y + h)
        }
      }
    }
    const normalizeBounds = (bounds: number[]): number[] => {
      const sorted = [...bounds].sort((a, b) => a - b)
      const result: number[] = []
      for (const value of sorted) {
        if (!result.length || value - result[result.length - 1] > 3) {
          result.push(value)
        }
      }
      return result
    }
    const finalXBounds = normalizeBounds(
      origXBounds
        .filter(value => value < startX - 3 || value > endX + 3)
        .concat(xIndexes)
    )
    const finalYBounds = normalizeBounds(
      origYBounds
        .filter(value => value < startY - 3 || value > endY + 3)
        .concat(yIndexes)
    )

    const findBoundIndex = (bounds: number[], value: number): number => {
      let best = 0
      let min = Infinity
      for (let i = 0; i < bounds.length; i++) {
        const diff = Math.abs(bounds[i] - value)
        if (diff < min) {
          min = diff
          best = i
        }
      }
      return best
    }

    const newColgroup: IColgroup[] = finalXBounds
      .slice(0, -1)
      .map((value, index) => ({
        ...colgroup[Math.min(index, colgroup.length - 1)],
        width: finalXBounds[index + 1] - value
      }))
    const oldTrByY = new Map<number, ITr>()
    for (let r = 0; r < trList.length; r++) {
      oldTrByY.set(origYBounds[r], trList[r])
    }
    const usedOldTr = new Set<ITr>()
    const newTrList: ITr[] = finalYBounds.slice(0, -1).map((value, index) => {
      const matched = oldTrByY.get(value)
      const inRegion = value >= startY - 3 && value < endY
      const tr =
        matched && !usedOldTr.has(matched)
          ? matched
          : { id: getUUID(), height: 0, tdList: [] } as ITr
      if (matched) usedOldTr.add(matched)
      tr.height = finalYBounds[index + 1] - value
      tr.minHeight = tr.height
      if (inRegion) tr.forceMinHeight = true
      return tr
    })

    const newGrid: (ITd | null)[][] = Array.from(
      { length: newTrList.length },
      () => Array.from({ length: newColgroup.length }, () => null)
    )
    for (const td of uniqueTds) {
      if (td === curTd) continue
      const r = td.rowIndex ?? 0
      const c = td.colIndex ?? 0
      const x = td.x ?? origXBounds[c]
      const y = td.y ?? origYBounds[r]
      const w =
        td.width ?? origXBounds[c + (td.colspan || 1)] - origXBounds[c]
      const h =
        td.height ?? origYBounds[r + (td.rowspan || 1)] - origYBounds[r]
      const nr = findBoundIndex(finalYBounds, y)
      const nc = findBoundIndex(finalXBounds, x)
      td.rowspan = Math.max(1, findBoundIndex(finalYBounds, y + h) - nr)
      td.colspan = Math.max(1, findBoundIndex(finalXBounds, x + w) - nc)
      td.rowIndex = nr
      td.colIndex = nc
      for (let rr = nr; rr < Math.min(newTrList.length, nr + td.rowspan); rr++) {
        for (let cc = nc; cc < Math.min(newColgroup.length, nc + td.colspan); cc++) {
          newGrid[rr][cc] = td
        }
      }
    }

    const startRowIndex = findBoundIndex(finalYBounds, startY)
    let firstCellId = ''
    for (let i = 0; i < rowCount; i++) {
      const rowFrom = findBoundIndex(finalYBounds, equalYIndexes[i])
      const rowTo = findBoundIndex(finalYBounds, equalYIndexes[i + 1])
      const rowspan = Math.max(1, rowTo - rowFrom)
      for (let j = 0; j < colCount; j++) {
        const colFrom = findBoundIndex(finalXBounds, equalXIndexes[j])
        const colTo = findBoundIndex(finalXBounds, equalXIndexes[j + 1])
        const colspan = Math.max(1, colTo - colFrom)
        const tdId = getUUID()
        const isFirst = i === 0 && j === 0
        if (isFirst) firstCellId = tdId
        const td: ITd = {
          id: tdId,
          rowspan,
          colspan,
          value: isFirst
            ? originalValue
            : [
                {
                  value: ZERO,
                  size: 16,
                  tableId: element.id,
                  trId: newTrList[rowFrom].id,
                  tdId
                }
              ],
          rowIndex: rowFrom,
          colIndex: colFrom
        }
        for (let rr = rowFrom; rr < rowFrom + rowspan; rr++) {
          for (let cc = colFrom; cc < colFrom + colspan; cc++) {
            newGrid[rr][cc] = td
          }
        }
      }
    }

    for (let r = 0; r < newTrList.length; r++) {
      for (let c = 0; c < newColgroup.length; c++) {
        if (newGrid[r][c]) continue
        const tdId = getUUID()
        newGrid[r][c] = {
          id: tdId,
          rowspan: 1,
          colspan: 1,
          value: [
            {
              value: ZERO,
              size: 16,
              tableId: element.id,
              trId: newTrList[r].id,
              tdId
            }
          ],
          rowIndex: r,
          colIndex: c
        }
      }
    }

    let firstCellIndex = 0
    const used = new Set<ITd>()
    for (let r = 0; r < newTrList.length; r++) {
      const tr = newTrList[r]
      const tdList: ITd[] = []
      for (let c = 0; c < newColgroup.length; c++) {
        const td = newGrid[r][c]
        if (!td || used.has(td)) continue
        if (td.id === firstCellId) firstCellIndex = tdList.length
        used.add(td)
        tdList.push(td)
      }
      tr.tdList = tdList
      tdList.forEach((td, d) => {
        td.trIndex = r
        td.tdIndex = d
        for (const item of td.value || []) {
          item.tableId = element.id
          item.trId = tr.id
          item.tdId = td.id
        }
      })
    }
    element.trList = newTrList
    element.colgroup = newColgroup
    this.position.setPositionContext(
      this.position.buildTablePositionContext(
        positionContext,
        element,
        startRowIndex,
        firstCellIndex
      )
    )
    this.draw.render()
    this.tableTool.render()
  }

  public tableTdVerticalAlign(payload: VerticalAlign) {
    const rowCol = this.tableParticle.getRangeRowCol()
    if (!rowCol) return
    for (let r = 0; r < rowCol.length; r++) {
      const row = rowCol[r]
      for (let c = 0; c < row.length; c++) {
        const td = row[c]
        if (
          !td ||
          td.verticalAlign === payload ||
          (!td.verticalAlign && payload === VerticalAlign.TOP)
        ) {
          continue
        }
        // 重设垂直对齐方式
        td.verticalAlign = payload
      }
    }
    const { endIndex } = this.range.getRange()
    this.draw.render({
      curIndex: endIndex
    })
  }

  private getCurrentTableElement(): IElement | null {
    const positionContext = this.position.getPositionContext()
    if (!positionContext.isTable) return null
    const originalElementList = this.draw.getOriginalElementList()
    return (
      this.position.getTableElementByContext(
        originalElementList,
        positionContext
      ) ||
      originalElementList[positionContext.index!] ||
      null
    )
  }

  private getAllTdList(element: IElement): ITd[] {
    const tdList: ITd[] = []
    element.trList?.forEach(tr => tr.tdList.forEach(td => tdList.push(td)))
    return tdList
  }

  /** 单元格当前实际生效的边框：显式 borderTypes 优先，否则按表格级边框推算 */
  public getEffectiveTdBorderTypes(
    td: ITd,
    element: IElement,
    borderType: TableBorder = element.borderType || TableBorder.ALL,
    force = false
  ): TdBorder[] {
    if (!force && td.borderTypes?.length) return [...td.borderTypes]
    if (borderType === TableBorder.EMPTY) return []
    const rowCount = element.trList?.length || 0
    const colCount = element.colgroup?.length || 0
    const rowIndex = td.rowIndex ?? 0
    const colIndex = td.colIndex ?? 0
    const isLastRow = rowIndex + (td.rowspan || 1) >= rowCount
    const isLastCol = colIndex + (td.colspan || 1) >= colCount
    if (borderType === TableBorder.EXTERNAL) {
      const result: TdBorder[] = []
      if (rowIndex === 0) result.push(TdBorder.TOP)
      if (isLastRow) result.push(TdBorder.BOTTOM)
      if (colIndex === 0) result.push(TdBorder.LEFT)
      if (isLastCol) result.push(TdBorder.RIGHT)
      return result
    }
    if (borderType === TableBorder.INTERNAL) {
      const result: TdBorder[] = []
      if (rowIndex > 0) result.push(TdBorder.TOP)
      if (!isLastRow) result.push(TdBorder.BOTTOM)
      if (colIndex > 0) result.push(TdBorder.LEFT)
      if (!isLastCol) result.push(TdBorder.RIGHT)
      return result
    }
    return [TdBorder.TOP, TdBorder.RIGHT, TdBorder.BOTTOM, TdBorder.LEFT]
  }

  private static readonly ALL_TD_BORDERS: TdBorder[] = [
    TdBorder.TOP,
    TdBorder.RIGHT,
    TdBorder.BOTTOM,
    TdBorder.LEFT
  ]

  /** 把整张表当作选区时，单个单元格应生效的边框；外框/内框按选区边界而非整表边界判断 */
  private getSelectionBorderTypes(
    td: ITd,
    payload: TableBorder,
    selectedTdList: ITd[]
  ): TdBorder[] {
    if (payload === TableBorder.EMPTY) return []
    if (payload === TableBorder.ALL || payload === TableBorder.DASH) {
      return [...TableOperate.ALL_TD_BORDERS]
    }
    return TableOperate.ALL_TD_BORDERS.filter(side => {
      const hasSelectedNeighbor =
        this.getAdjacentTdList(td, side, selectedTdList).length > 0
      return payload === TableBorder.INTERNAL
        ? hasSelectedNeighbor
        : !hasSelectedNeighbor
    })
  }

  /** 表格级边框只作用于选中单元格：先把整表固化为单元格边框，再仅改写选区 */
  private applyTableBorderToSelection(
    element: IElement,
    allTdList: ITd[],
    selectedTdList: ITd[],
    payload: TableBorder
  ) {
    const oldBorderType = element.borderType || TableBorder.ALL
    allTdList.forEach(td => {
      td.borderTypes = this.getEffectiveTdBorderTypes(td, element, oldBorderType)
      td.borderDash = oldBorderType === TableBorder.DASH
    })
    element.borderType = TableBorder.EMPTY
    const selectedSet = new Set(selectedTdList)
    selectedTdList.forEach(td => {
      const borderTypes = this.getSelectionBorderTypes(
        td,
        payload,
        selectedTdList
      )
      td.borderTypes = borderTypes
      td.borderDash = payload === TableBorder.DASH
      // 选区边界上被移除的边可能由选区外相邻单元格绘制，需同步移除对边
      TableOperate.ALL_TD_BORDERS.forEach(side => {
        if (borderTypes.includes(side)) return
        const opposite = TableOperate.OPPOSITE_BORDER[side]
        this.getAdjacentTdList(td, side, allTdList)
          .filter(adjacent => !selectedSet.has(adjacent))
          .forEach(adjacent => this.setTdBorder(adjacent, opposite, false))
      })
    })
  }

  private getAdjacentTdList(
    td: ITd,
    side: TdBorder,
    tdList: ITd[]
  ): ITd[] {
    const row = td.rowIndex ?? 0
    const col = td.colIndex ?? 0
    const rowSpan = td.rowspan || 1
    const colSpan = td.colspan || 1
    const rowOverlap = (target: ITd) => {
      const targetRow = target.rowIndex ?? 0
      return (
        targetRow < row + rowSpan && targetRow + (target.rowspan || 1) > row
      )
    }
    const colOverlap = (target: ITd) => {
      const targetCol = target.colIndex ?? 0
      return (
        targetCol < col + colSpan && targetCol + (target.colspan || 1) > col
      )
    }
    const isNeighbor = (target: ITd, predicate: boolean) =>
      target !== td && predicate
    if (side === TdBorder.LEFT) {
      return tdList.filter(
        target =>
          isNeighbor(
            target,
            (target.colIndex ?? 0) + (target.colspan || 1) - 1 === col - 1
          ) && rowOverlap(target)
      )
    }
    if (side === TdBorder.RIGHT) {
      return tdList.filter(
        target =>
          isNeighbor(target, (target.colIndex ?? 0) === col + colSpan) &&
          rowOverlap(target)
      )
    }
    if (side === TdBorder.TOP) {
      return tdList.filter(
        target =>
          isNeighbor(
            target,
            (target.rowIndex ?? 0) + (target.rowspan || 1) - 1 === row - 1
          ) && colOverlap(target)
      )
    }
    return tdList.filter(
      target =>
        isNeighbor(target, (target.rowIndex ?? 0) === row + rowSpan) &&
        colOverlap(target)
    )
  }

  private setTdBorder(td: ITd, side: TdBorder, isSet: boolean) {
    if (!td.borderTypes) td.borderTypes = []
    const index = td.borderTypes.indexOf(side)
    if (isSet) {
      if (!~index) td.borderTypes.push(side)
    } else if (~index) {
      td.borderTypes.splice(index, 1)
    }
  }

  private static readonly OPPOSITE_BORDER: Record<TdBorder, TdBorder> = {
    [TdBorder.TOP]: TdBorder.BOTTOM,
    [TdBorder.BOTTOM]: TdBorder.TOP,
    [TdBorder.LEFT]: TdBorder.RIGHT,
    [TdBorder.RIGHT]: TdBorder.LEFT
  }

  public tableBorderType(payload: TableBorder) {
    const element = this.getCurrentTableElement()
    if (!element) return
    const tdList = this.getAllTdList(element)
    const selectedTdList = this.getSelectedCellTdList(element)
    const hasCustomBorder =
      element.borderType === TableBorder.EMPTY ||
      tdList.some(td => !!td.borderTypes?.length)
    if (
      !selectedTdList.length &&
      !hasCustomBorder &&
      ((!element.borderType && payload === TableBorder.ALL) ||
        element.borderType === payload)
    ) {
      return
    }
    if (selectedTdList.length) {
      this.applyTableBorderToSelection(
        element,
        tdList,
        selectedTdList,
        payload
      )
    } else {
      // 无选区时表格级边框由 element.borderType 单一驱动：清空单元格级边框，
      // 避免两套边框同时绘制，导致后续单元格级开关只改数据、不改变实际线条
      tdList.forEach(td => {
        delete td.borderTypes
        delete td.borderDash
      })
      element.borderType = payload
    }
    const { endIndex } = this.range.getRange()
    this.draw.render({
      curIndex: endIndex
    })
  }

  public tableBorderColor(payload: string) {
    const positionContext = this.position.getPositionContext()
    if (!positionContext.isTable) return
    const { index } = positionContext
    const originalElementList = this.draw.getOriginalElementList()
    const element = originalElementList[index!]
    if (
      (!element.borderColor &&
        payload === this.options.table.defaultBorderColor) ||
      element.borderColor === payload
    ) {
      return
    }
    element.borderColor = payload
    const { endIndex } = this.range.getRange()
    this.draw.render({
      curIndex: endIndex,
      isCompute: false
    })
  }

  public tableTdBorderType(payload: TdBorder) {
    const rowCol = this.tableParticle.getRangeRowCol()
    if (!rowCol) return
    const element = this.getCurrentTableElement()
    if (!element) return
    const allTdList = this.getAllTdList(element)
    // 按单元格编辑时，把表格级边框固化为每个单元格边框，
    // 并切换到单元格边框模式，否则表格级线会覆盖单元格的增删
    if (element.borderType !== TableBorder.EMPTY) {
      allTdList.forEach(td => {
        td.borderTypes =
          td.borderTypes !== undefined
            ? [...td.borderTypes]
            : this.getEffectiveTdBorderTypes(
                td,
                element,
                element.borderType || TableBorder.ALL,
                true
              )
        td.borderDash = element.borderType === TableBorder.DASH
      })
      element.borderType = TableBorder.EMPTY
    }
    const selectedTdList = rowCol.flat()
    const isSetBorderType = selectedTdList.some(
      td => !td.borderTypes?.includes(payload)
    )
    const opposite = TableOperate.OPPOSITE_BORDER[payload]
    selectedTdList.forEach(td => {
      this.setTdBorder(td, payload, isSetBorderType)
      // 相邻单元格共享同一条线，需同步全部对边（rowspan/colspan 时可能多格），
      // 否则未同步的单元格仍会绘制该线，造成选中态与实际渲染不一致
      this.getAdjacentTdList(td, payload, allTdList).forEach(adjacent => {
        this.setTdBorder(adjacent, opposite, isSetBorderType)
      })
    })
    const { endIndex } = this.range.getRange()
    this.draw.render({
      curIndex: endIndex
    })
  }

  public tableTdBorderColor(payload: string) {
    const rowCol = this.tableParticle.getRangeRowCol()
    if (!rowCol) return
    const tdList = rowCol.flat()
    tdList.forEach(td => {
      if (payload) {
        td.borderColor = payload
      } else {
        delete td.borderColor
      }
    })
    const { endIndex } = this.range.getRange()
    this.draw.render({
      curIndex: endIndex,
      isCompute: false
    })
  }

  public tableTdBorderWidth(payload: number) {
    const rowCol = this.tableParticle.getRangeRowCol()
    if (!rowCol) return
    const tdList = rowCol.flat()
    tdList.forEach(td => {
      if (payload) {
        td.borderWidth = payload
      } else {
        delete td.borderWidth
      }
    })
    const { endIndex } = this.range.getRange()
    this.draw.render({
      curIndex: endIndex,
      isCompute: false
    })
  }

  public tableTdSlashType(payload: TdSlash) {
    const rowCol = this.tableParticle.getRangeRowCol()
    if (!rowCol) return
    const tdList = rowCol.flat()
    // 存在则设置单元格斜线类型，否则取消设置
    const isSetTdSlashType = tdList.some(
      td => !td.slashTypes?.includes(payload)
    )
    tdList.forEach(td => {
      if (!td.slashTypes) {
        td.slashTypes = []
      }
      const slashTypeIndex = td.slashTypes.findIndex(type => type === payload)
      if (isSetTdSlashType) {
        if (!~slashTypeIndex) {
          td.slashTypes.push(payload)
        }
      } else {
        if (~slashTypeIndex) {
          td.slashTypes.splice(slashTypeIndex, 1)
        }
      }
      // 不存在斜线设置时删除字段
      if (!td.slashTypes.length) {
        delete td.slashTypes
      }
    })
    const { endIndex } = this.range.getRange()
    this.draw.render({
      curIndex: endIndex
    })
  }

  public tableTdBackgroundColor(payload: string) {
    const rowCol = this.tableParticle.getRangeRowCol()
    if (!rowCol) return
    for (let r = 0; r < rowCol.length; r++) {
      const row = rowCol[r]
      for (let c = 0; c < row.length; c++) {
        const col = row[c]
        col.backgroundColor = payload
      }
    }
    const { endIndex } = this.range.getRange()
    this.range.setRange(endIndex, endIndex)
    this.draw.render({
      isCompute: false
    })
  }

  // 测量单元格内容最大行宽度（未缩放，不含内边距）
  private _measureTdContentWidth(td: ITd): number {
    const ctx = document.createElement('canvas').getContext('2d')!
    const textParticle = this.draw.getTextParticle()
    let maxWidth = 0
    let curWidth = 0
    for (let i = 0; i < td.value.length; i++) {
      const el = td.value[i]
      // 换行结算当前行宽度
      if (el.value === ZERO) {
        maxWidth = Math.max(maxWidth, curWidth)
        curWidth = 0
        continue
      }
      // 仅统计文本元素宽度
      if (el.type && el.type !== ElementType.TEXT) continue
      ctx.font = this.draw.getElementFont(el)
      curWidth += textParticle.measureText(ctx, el).width
    }
    return Math.max(maxWidth, curWidth)
  }

  public tableAutoFitToContent() {
    const positionContext = this.position.getPositionContext()
    if (!positionContext.isTable) return
    const { index } = positionContext
    const originalElementList = this.draw.getOriginalElementList()
    const element = originalElementList[index!]
    if (element?.type !== ElementType.TABLE) return
    const { defaultColMinWidth, tdPadding, overflow } = this.options.table
    const tdPaddingWidth = tdPadding[1] + tdPadding[3]
    const colgroup = element.colgroup!
    // 每列内容最大宽度（跨列单元格跳过：简单策略，不参与列宽计算）
    const contentWidthList: number[] = colgroup.map(() => 0)
    for (let t = 0; t < element.trList!.length; t++) {
      const tdList = element.trList![t].tdList
      for (let d = 0; d < tdList.length; d++) {
        const td = tdList[d]
        if (td.colspan > 1) continue
        const colIndex = td.colIndex!
        const contentWidth = this._measureTdContentWidth(td) + tdPaddingWidth
        if (contentWidth > contentWidthList[colIndex]) {
          contentWidthList[colIndex] = contentWidth
        }
      }
    }
    for (let c = 0; c < colgroup.length; c++) {
      if (contentWidthList[c]) {
        colgroup[c].width = Math.max(defaultColMinWidth, contentWidthList[c])
      }
    }
    // 不允许超出正文区域时压缩至内容区内
    if (!overflow) {
      shrinkColgroupToWidth(
        colgroup,
        this.draw.getOriginalInnerWidth(),
        defaultColMinWidth
      )
      element.translateX = 0
    }
    const { endIndex } = this.range.getRange()
    this.draw.render({ curIndex: endIndex })
    this.tableTool.render()
  }

  public tableAutoFitToPage() {
    const positionContext = this.position.getPositionContext()
    if (!positionContext.isTable) return
    const { index } = positionContext
    const originalElementList = this.draw.getOriginalElementList()
    const element = originalElementList[index!]
    if (element?.type !== ElementType.TABLE) return
    // 表格总宽等比缩放（放大或缩小）至页面内容区宽度
    scaleColgroupToWidth(element.colgroup!, this.draw.getOriginalInnerWidth())
    element.translateX = 0
    const { endIndex } = this.range.getRange()
    this.draw.render({ curIndex: endIndex })
    this.tableTool.render()
  }

  public tableSelectAll() {
    const positionContext = this.position.getPositionContext()
    const { index, tableId, isTable } = positionContext
    if (!isTable || !tableId) return
    const { startIndex, endIndex } = this.range.getRange()
    const originalElementList = this.draw.getOriginalElementList()
    const trList = originalElementList[index!].trList!
    // 最后单元格位置（跳过被rowspan完全覆盖的空行，避免末格索引为-1）
    let endTrIndex = trList.length - 1
    while (endTrIndex > 0 && !trList[endTrIndex].tdList.length) {
      endTrIndex--
    }
    const endTdIndex = trList[endTrIndex].tdList.length - 1
    this.range.replaceRange({
      startIndex,
      endIndex,
      tableId,
      startTdIndex: 0,
      endTdIndex,
      startTrIndex: 0,
      endTrIndex
    })
    this.draw.render({
      isSetCursor: false,
      isCompute: false,
      isSubmitHistory: false
    })
  }
}
