import { ImageDisplay } from '../../../dataset/enum/Common'
import { EditorMode } from '../../../dataset/enum/Editor'
import { ElementType } from '../../../dataset/enum/Element'
import { CanvasEvent } from '../CanvasEvent'
import {
  findEditableDragTargetIndex,
  isDragTargetEditable
} from './dragEditability'
import { getPagePointer } from '../pagePointer'

function dragover(evt: DragEvent | MouseEvent, host: CanvasEvent) {
  const draw = host.getDraw()
  // 表单模式下静态单元格是合法的复制源，不能用当前选区的只读状态拦截
  const isInternalDrag = !!(host.isAllowDrag && host.cacheRange)
  if (isInternalDrag) {
    const isReadonly =
      draw.getMode() === EditorMode.FORM ? false : draw.isReadonly()
    if (isReadonly) return
  }
  // 外部拖拽不能依据当前选区的只读状态提前拦截：目标位置由本次 dragover
  // 决定，且必须先阻止默认行为浏览器才会触发 drop，否则编辑器无响应。
  evt.preventDefault()
  // 非编辑器区禁止拖放
  const pointer = getPagePointer(evt, draw.getPageContainer())
  if (!pointer) return
  draw.setPageNo(pointer.pageNo)
  const position = draw.getPosition()
  const positionList = position.getPositionList()
  const rangeManager = draw.getRange()
  if (host.paragraphDrag) {
    const dropIndex = draw
      .getParagraphDragParticle()
      .getDropIndex(pointer.y, pointer.pageNo)
    if (dropIndex === null) return
    const curIndex = Math.min(dropIndex, positionList.length - 1)
    position.setPositionContext({
      isTable: false,
      index: curIndex
    })
    rangeManager.setRange(curIndex, curIndex)
    position.setCursorPosition(positionList[curIndex])
  } else {
    const positionContext = position.adjustPositionContext({
      x: pointer.x,
      y: pointer.y
    })
    if (!positionContext) return
    const cacheContext = host.cachePositionContext
    if (
      !!cacheContext?.isTextBox !== !!positionContext.isTextBox ||
      (positionContext.isTextBox &&
        cacheContext?.index !== positionContext.index) ||
      !!cacheContext?.isFootnote !== !!positionContext.isFootnote ||
      (positionContext.isFootnote &&
        cacheContext?.footnoteId !== positionContext.footnoteId)
    ) {
      return
    }
    const {
      isTable,
      isFootnote,
      footnoteValueIndex,
      isTextBox,
      textBoxValueIndex,
      tdValueIndex,
      index
    } = positionContext
    const curIndex = isTextBox
      ? textBoxValueIndex!
      : isFootnote
        ? footnoteValueIndex!
        : isTable
          ? tdValueIndex!
          : index
    if (~index) {
      const currentPositionList = position.getPositionList()
      rangeManager.setRange(curIndex, curIndex)
      position.setCursorPosition(currentPositionList[curIndex])
    }
  }
  // 表单模式只接受可编辑单元格作为拖放目标。光标落在单元格前导空元素
  // 或后缀时，就近收敛到可编辑控件内容，避免误判为不可编辑单元格。
  if (!isDragTargetEditable(draw)) {
    const editableIndex = findEditableDragTargetIndex(draw)
    if (~editableIndex) {
      draw.getRange().setRange(editableIndex, editableIndex)
      position.setCursorPosition(positionList[editableIndex])
    }
  }
  if (!isDragTargetEditable(draw)) return
  const cursor = draw.getCursor()
  const {
    cursor: { dragColor, dragWidth, dragFloatImageDisabled }
  } = draw.getOptions()
  // 拖拽图片是否定位光标
  if (dragFloatImageDisabled) {
    const dragElement =
      host.cacheRange && host.cacheElementList?.[host.cacheRange.startIndex]
    if (
      dragElement?.type === ElementType.IMAGE &&
      (dragElement.imgDisplay === ImageDisplay.FLOAT_TOP ||
        dragElement.imgDisplay === ImageDisplay.FLOAT_BOTTOM ||
        dragElement.imgDisplay === ImageDisplay.SURROUND)
    ) {
      return
    }
  }
  cursor.drawCursor({
    width: dragWidth,
    color: dragColor,
    isBlink: false,
    isFocus: false
  })
}

export default {
  dragover
}
