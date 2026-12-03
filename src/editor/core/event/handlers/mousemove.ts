import { ImageDisplay } from '../../../dataset/enum/Common'
import { ControlComponent } from '../../../dataset/enum/Control'
import { ElementType } from '../../../dataset/enum/Element'
import { CanvasEvent } from '../CanvasEvent'
import { showControlImageDropIndicator } from './controlImageDrag'
import {
  resetCellSelectCursor,
  updateCellSelectCursor
} from './cellSelectZone'

export function mousemove(evt: MouseEvent, host: CanvasEvent) {
  const draw = host.getDraw()
  // 需求 4.1：图片排序拖拽过程中显示插入位置指示线
  if (host.controlImageDrag) {
    showControlImageDropIndicator(evt, host)
    return
  }
  // 需求 2.1：单元格级选中拖拽多选（从起始单元格扩展到鼠标所在单元格）
  if (host.cellSelectDrag) {
    draw.setMouseCursor('cell')
    const target = evt.target as HTMLDivElement
    const pageIndex = target.dataset.index
    if (pageIndex) {
      draw.setPageNo(Number(pageIndex))
    }
    const position = draw.getPosition()
    const positionResult = position.getPositionByXY({
      x: evt.offsetX,
      y: evt.offsetY
    })
    if (!~positionResult.index) return
    const { isTable, tdIndex, trIndex, tableId } = positionResult
    if (isTable && tableId === host.cellSelectDrag.tableId) {
      const rangeManager = draw.getRange()
      rangeManager.setRange(
        0,
        0,
        tableId,
        host.cellSelectDrag.startTdIndex,
        tdIndex,
        host.cellSelectDrag.startTrIndex,
        trIndex
      )
      rangeManager.setCellSelection({
        tableId,
        startTrIndex: host.cellSelectDrag.startTrIndex,
        startTdIndex: host.cellSelectDrag.startTdIndex,
        endTrIndex: trIndex!,
        endTdIndex: tdIndex!
      })
      draw.render({
        isSubmitHistory: false,
        isSetCursor: false,
        isCompute: false
      })
    }
    return
  }
  // 留痕模式：hover 到带 trace 标记的元素时显示作者/时间浮窗
  draw.getTraceParticle().handleMouseMove(evt)
  // 悬浮提示：hover 到配置了 hint 的元素时显示提示浮窗
  draw.getHintParticle().handleMouseMove(evt)
  // 是否是拖拽文字
  if (host.isAllowDrag) {
    // 是否允许拖拽到选区
    const x = evt.offsetX
    const y = evt.offsetY
    const { startIndex, endIndex } = host.cacheRange!
    const positionList = host.cachePositionList!
    for (let p = startIndex + 1; p <= endIndex; p++) {
      const {
        coordinate: { leftTop, rightBottom }
      } = positionList[p]
      if (
        x >= leftTop[0] &&
        x <= rightBottom[0] &&
        y >= leftTop[1] &&
        y <= rightBottom[1]
      ) {
        return
      }
    }
    const cacheStartIndex = host.cacheRange?.startIndex
    if (cacheStartIndex) {
      // 浮动元素拖拽调整位置
      const dragElement = host.cacheElementList![cacheStartIndex]
      if (
        dragElement?.type === ElementType.IMAGE &&
        (dragElement.imgDisplay === ImageDisplay.SURROUND ||
          dragElement.imgDisplay === ImageDisplay.FLOAT_TOP ||
          dragElement.imgDisplay === ImageDisplay.FLOAT_BOTTOM)
      ) {
        draw.getPreviewer().clearResizer()
        draw.getImageParticle().dragFloatImage(evt.movementX, evt.movementY)
      }
    }
    host.dragover(evt)
    host.isAllowDrop = true
    return
  }
  if (!host.isAllowSelection || !host.mouseDownStartPosition) {
    updateCellSelectCursor(evt, draw)
    return
  }
  resetCellSelectCursor(draw)
  const target = evt.target as HTMLDivElement
  const pageIndex = target.dataset.index
  // 设置pageNo
  if (pageIndex) {
    draw.setPageNo(Number(pageIndex))
  }
  // 结束位置
  const position = draw.getPosition()
  const positionResult = position.getPositionByXY({
    x: evt.offsetX,
    y: evt.offsetY
  })
  if (!~positionResult.index) return
  const {
    index,
    isTable,
    tdValueIndex,
    tdIndex,
    trIndex,
    tableId,
    trId,
    tdId,
    tablePath
  } = positionResult
  const {
    index: startIndex,
    isTable: startIsTable,
    tdIndex: startTdIndex,
    trIndex: startTrIndex,
    tableId: startTableId
  } = host.mouseDownStartPosition
  const endIndex = isTable ? tdValueIndex! : index
  // 判断是否是表格跨行/列
  const rangeManager = draw.getRange()
  if (
    isTable &&
    startIsTable &&
    startTableId === tableId &&
    (tdIndex !== startTdIndex || trIndex !== startTrIndex)
  ) {
    rangeManager.setRange(
      endIndex,
      endIndex,
      tableId,
      startTdIndex,
      tdIndex,
      startTrIndex,
      trIndex
    )
    position.setPositionContext({
      isTable,
      index,
      trIndex,
      tdIndex,
      tdId,
      trId,
      tableId,
      tablePath
    })
  } else {
    let end = ~endIndex ? endIndex : 0
    // 开始或结束位置存在表格，但是非相同表格则忽略选区设置
    if ((startIsTable || isTable) && startTableId !== tableId) return
    // 开始位置
    let start = startIndex
    if (start > end) {
      ;[start, end] = [end, start]
    }
    if (start === end) return
    // 背景文本禁止选区
    const elementList = draw.getElementList()
    const startElement = elementList[start + 1]
    const endElement = elementList[end]
    if (
      startElement?.controlComponent === ControlComponent.PLACEHOLDER &&
      endElement?.controlComponent === ControlComponent.PLACEHOLDER &&
      startElement.controlId === endElement.controlId
    ) {
      return
    }
    rangeManager.setRange(start, end)
  }
  // 绘制
  draw.render({
    isSubmitHistory: false,
    isSetCursor: false,
    isCompute: false
  })
}
