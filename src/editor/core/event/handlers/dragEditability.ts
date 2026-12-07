import { ControlComponent } from '../../../dataset/enum/Control'
import { EditorMode } from '../../../dataset/enum/Editor'
import { IElement } from '../../../interface/Element'
import { IPositionContext } from '../../../interface/Position'
import { Draw } from '../../draw/Draw'

/** 元素是否属于可编辑控件 */
export function isEditableElement(element?: IElement): boolean {
  if (!element?.controlId) return false
  if (element.control?.editable === false) return false
  if (element.control?.disabled) return false
  return true
}

/**
 * 拖拽源是否可写：可写则移动（删除源内容），不可写则复制。
 * 表单模式下的静态文本、不可编辑控件只能作为复制源；
 * 编辑/设计模式下的普通文本可移动，显式 editable:false 的控件仍按复制处理。
 */
export function isDragSourceWritable(
  draw: Draw,
  elementList: IElement[],
  range: { startIndex: number; endIndex: number }
): boolean {
  const mode = draw.getMode()
  if (mode === EditorMode.READONLY || mode === EditorMode.PRINT) return false
  const { startIndex, endIndex } = range
  if (!~startIndex || !~endIndex) return false
  const selected = elementList.slice(startIndex + 1, endIndex + 1)
  const related = (
    selected.length ? selected : [elementList[startIndex], elementList[endIndex]]
  ).filter(Boolean) as IElement[]
  const controlIds = new Set(
    related.map(el => el.controlId).filter(Boolean) as string[]
  )
  // 静态内容：仅编辑/设计模式允许移动
  if (!controlIds.size) return mode !== EditorMode.FORM
  // 跨控件选区不作为移动源
  if (controlIds.size !== 1) return false
  const controlId = [...controlIds][0]
  return isEditableElement(related.find(el => el.controlId === controlId))
}

/** 当前选区是否位于可编辑区域 */
export function isDragTargetEditable(draw: Draw): boolean {
  const mode = draw.getMode()
  if (mode === EditorMode.READONLY || mode === EditorMode.PRINT) return false
  if (mode !== EditorMode.FORM) return true
  const { startIndex } = draw.getRange().getRange()
  return isEditableElement(draw.getElementList()[startIndex])
}

/** 光标落在单元格前导空元素/后缀时，就近寻找可编辑控件内容作为落点 */
export function findEditableDragTargetIndex(draw: Draw): number {
  const elementList = draw.getElementList()
  const { startIndex } = draw.getRange().getRange()
  const isTargetElement = (element?: IElement) =>
    isEditableElement(element) &&
    element?.controlComponent !== ControlComponent.POSTFIX &&
    element?.controlComponent !== ControlComponent.POST_TEXT
  if (isTargetElement(elementList[startIndex])) return startIndex
  for (let i = startIndex - 1; i >= 0; i--) {
    if (!elementList[i]?.controlId) continue
    return isTargetElement(elementList[i]) ? i : -1
  }
  for (let i = startIndex + 1; i < elementList.length; i++) {
    if (!elementList[i]?.controlId) continue
    return isTargetElement(elementList[i]) ? i : -1
  }
  return -1
}

/** 判断两个拖拽位置上下文是否指向同一单元格 */
export function isSameDragPositionContext(
  source: IPositionContext | null | undefined,
  target: IPositionContext | null | undefined
): boolean {
  if (!source || !target) return false
  if (source.isTable || target.isTable) {
    return !!source.isTable && !!target.isTable && source.tdId === target.tdId
  }
  return source.index === target.index
}
