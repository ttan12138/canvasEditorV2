import {
  CONTROL_CONTEXT_ATTR,
  EDITOR_ELEMENT_STYLE_ATTR
} from '../../../dataset/constant/Element'
import { ImageDisplay } from '../../../dataset/enum/Common'
import { ControlComponent, ControlType } from '../../../dataset/enum/Control'
import { ElementType } from '../../../dataset/enum/Element'
import { IElement } from '../../../interface/Element'
import { IPositionContext } from '../../../interface/Position'
import { deepClone, getUUID, omitObject } from '../../../utils'
import {
  formatElementContext,
  formatElementList,
  visitElementTree
} from '../../../utils/element'
import { applyPlaceholderPasteStyle } from '../../../utils/placeholderStyleSync'
import { getTableVisualLeftTop } from '../../../utils/table'
import { CanvasEvent } from '../CanvasEvent'
import { applyControlImageSort } from './controlImageDrag'
import {
  isDragSourceWritable,
  isDragTargetEditable,
  isSameDragPositionContext
} from './dragEditability'
import { resetCellSelectCursor, updateCellSelectCursor } from './cellSelectZone'
import { getPagePointer, IPagePointer } from '../pagePointer'
import { moveParagraphBlock } from '../../draw/particle/ParagraphDragParticle'
import { Draw } from '../../draw/Draw'

type IDragElement = IElement & { dragId: string }

function createDragId(element: IElement): string {
  const dragId = getUUID()
  Reflect.set(element, 'dragId', dragId)
  return dragId
}

function getElementIndexByDragId(dragId: string, elementList: IElement[]) {
  return (<IDragElement[]>elementList).findIndex(el => el.dragId === dragId)
}

// 浮动图片相对坐标的基准：表格可视原点（非独占行表格不贴行顶）
function getFloatTableOrigin(draw: Draw, index: number): [number, number] {
  const tablePosition = draw.getPosition().getOriginalPositionList()[index]
  if (!tablePosition) return [0, 0]
  return getTableVisualLeftTop(
    draw.getOriginalElementList()[index],
    tablePosition
  )
}

// 移动悬浮图片位置
function moveImgPosition(
  element: IElement,
  pointer: IPagePointer,
  host: CanvasEvent,
  cachePositionContext: IPositionContext | null | undefined,
  positionContext: IPositionContext
) {
  const draw = host.getDraw()
  if (
    element.imgDisplay === ImageDisplay.SURROUND ||
    element.imgDisplay === ImageDisplay.FLOAT_TOP ||
    element.imgDisplay === ImageDisplay.FLOAT_BOTTOM
  ) {
    const moveX = pointer.x - host.mouseDownStartPosition!.x!
    const moveY = pointer.y - host.mouseDownStartPosition!.y!
    const imgFloatPosition = element.imgFloatPosition!
    const wasInTable = cachePositionContext?.isTable
    const isNowInTable = positionContext.isTable
    let x = imgFloatPosition.x + moveX
    let y = imgFloatPosition.y + moveY
    const pageNo = pointer.pageNo
    if (wasInTable && !isNowInTable) {
      // 从表格内移动到表格外：相对坐标转为绝对坐标
      const cacheIndex = cachePositionContext?.index
      if (cacheIndex !== undefined) {
        const [tableX, tableY] = getFloatTableOrigin(draw, cacheIndex)
        x = imgFloatPosition.x + tableX + moveX
        y = imgFloatPosition.y + tableY + moveY
      }
    } else if (!wasInTable && isNowInTable) {
      // 从表格外移动到表格内：绝对坐标转为相对坐标
      const nowIndex = positionContext.index
      if (nowIndex !== undefined) {
        const [tableX, tableY] = getFloatTableOrigin(draw, nowIndex)
        x = imgFloatPosition.x + moveX - tableX
        y = imgFloatPosition.y + moveY - tableY
      }
    }
    element.imgFloatPosition = {
      ...imgFloatPosition,
      x,
      y,
      pageNo
    }
  }
  draw.getImageParticle().destroyFloatImage()
}

export function mouseup(evt: MouseEvent, host: CanvasEvent) {
  // 需求 2.1：单元格级选中拖拽结束
  if (host.cellSelectDrag) {
    host.cellSelectDrag = null
    host.isAllowSelection = false
    updateCellSelectCursor(evt, host.getDraw())
    return
  }
  resetCellSelectCursor(host.getDraw())
  // 需求 4.1：控件内图片拖拽排序（只读/表单模式）
  if (host.controlImageDrag) {
    applyControlImageSort(evt, host)
    host.controlImageDrag = null
    return
  }
  // 判断是否允许拖放
  if (host.isAllowDrop) {
    const draw = host.getDraw()
    const pointer = getPagePointer(evt, draw.getPageContainer())
    if (!pointer) return
    if (draw.isReadonly() || draw.isDisabled()) {
      host.mousedown(evt)
      return
    }
    if (host.paragraphDrag) {
      const paragraphDrag = host.paragraphDrag
      const paragraphDragParticle = draw.getParagraphDragParticle()
      const targetIndex = paragraphDragParticle.getDropIndex(
        pointer.y,
        pointer.pageNo
      )
      if (targetIndex === null) return
      paragraphDragParticle.clearHover()
      const elementList = draw.getOriginalMainElementList()
      const insertIndex = moveParagraphBlock(
        elementList,
        paragraphDrag,
        targetIndex
      )
      const rangeManager = draw.getRange()
      if (insertIndex === null) {
        if (host.cacheRange) {
          rangeManager.replaceRange(host.cacheRange)
        }
        draw.render({
          isCompute: false,
          isSubmitHistory: false,
          isSetCursor: false
        })
        return
      }
      draw.getIncrementalRowComputer().markFullDirty()
      const blockLength = paragraphDrag.endIndex - paragraphDrag.startIndex
      rangeManager.setRange(
        insertIndex,
        Math.min(insertIndex + blockLength, elementList.length - 1)
      )
      draw.getPosition().setPositionContext({
        isTable: false,
        index: insertIndex
      })
      draw.clearSideEffect()
      draw.render({
        isSetCursor: false
      })
      return
    }
    const position = draw.getPosition()
    const positionList = position.getPositionList()
    const positionContext = position.getPositionContext()
    const rangeManager = draw.getRange()
    const cacheContext = host.cachePositionContext
    if (
      !!cacheContext?.isTextBox !== !!positionContext.isTextBox ||
      (positionContext.isTextBox &&
        cacheContext?.index !== positionContext.index) ||
      !!cacheContext?.isFootnote !== !!positionContext.isFootnote ||
      (positionContext.isFootnote &&
        cacheContext?.footnoteId !== positionContext.footnoteId)
    ) {
      if (cacheContext) {
        position.setPositionContext(cacheContext)
      }
      if (host.cacheRange) {
        rangeManager.replaceRange(host.cacheRange)
      }
      draw.render({
        isCompute: false,
        isSubmitHistory: false
      })
      return
    }
    const cacheRange = host.cacheRange!
    const cacheElementList = host.cacheElementList!
    const cachePositionList = host.cachePositionList!
    const cachePositionContext = host.cachePositionContext
    // RangeManager 会原地更新 getRange() 返回的对象，跨单元格删除源内容时
    // 必须快照目标选区，否则恢复上下文后会把源单元格的表格索引带到目标。
    const range = deepClone(rangeManager.getRange())
    // 表单模式目标必须是可编辑单元格
    if (!isDragTargetEditable(draw)) {
      host.mousedown(evt)
      return
    }
    const isSourceWritable = isDragSourceWritable(
      draw,
      cacheElementList,
      cacheRange
    )
    const isSameContext = isSameDragPositionContext(
      cachePositionContext,
      positionContext
    )
    // 缓存选区的信息
    const isCacheRangeCollapsed = cacheRange.startIndex === cacheRange.endIndex
    // 选区闭合时，起始位置向前移动一位进行扩选
    const cacheStartIndex = isCacheRangeCollapsed
      ? cacheRange.startIndex - 1
      : cacheRange.startIndex
    const cacheEndIndex = cacheRange.endIndex
    // 是否需要拖拽-位置发生改变
    if (
      range.startIndex >= cacheStartIndex &&
      range.endIndex <= cacheEndIndex &&
      host.cachePositionContext?.tdId === positionContext.tdId
    ) {
      // 清除渲染副作用
      draw.clearSideEffect()
      // 浮动元素拖拽需要提交历史
      let isSubmitHistory = false
      let isCompute = false
      if (isCacheRangeCollapsed) {
        // 图片移动
        const dragElement = cacheElementList[cacheEndIndex]
        if (
          dragElement.type === ElementType.IMAGE ||
          dragElement.type === ElementType.LATEX
        ) {
          moveImgPosition(
            dragElement,
            pointer,
            host,
            host.cachePositionContext,
            positionContext
          )
          if (
            dragElement.imgDisplay === ImageDisplay.SURROUND ||
            dragElement.imgDisplay === ImageDisplay.FLOAT_TOP ||
            dragElement.imgDisplay === ImageDisplay.FLOAT_BOTTOM
          ) {
            draw.getPreviewer().drawResizer(dragElement)
            isSubmitHistory = true
          } else {
            const cachePosition = cachePositionList[cacheEndIndex]
            draw.getPreviewer().drawResizer(dragElement, cachePosition)
          }
          // 四周环绕型元素需计算
          isCompute = dragElement.imgDisplay === ImageDisplay.SURROUND
        }
      }
      rangeManager.replaceRange({
        ...cacheRange
      })
      draw.render({
        isCompute,
        isSubmitHistory,
        isSetCursor: false
      })
      return
    }
    // 是否是不可拖拽的控件结构元素
    const sourceDragElementList = cacheElementList.slice(
      cacheStartIndex + 1,
      cacheEndIndex + 1
    )
    const sourceFirstElement = sourceDragElementList[0]
    const sourceLastElement =
      sourceDragElementList[sourceDragElementList.length - 1]
    const isSameControl =
      !!sourceFirstElement?.controlId &&
      sourceFirstElement.controlId === sourceLastElement?.controlId
    // 占位符提示文本不是实际内容：从占位符控件拖出时只搬运真实值/普通文本，
    // 避免把 PREFIX/POSTFIX/PLACEHOLDER 标记一起写入目标造成控件结构异常
    const isContainPlaceholder = sourceDragElementList.some(
      element => element.controlComponent === ControlComponent.PLACEHOLDER
    )
    // 选区落在控件边界（VALUE...POSTFIX / PREFIX...VALUE）时同样只搬运真实内容，
    // 否则边界上的 POSTFIX/PREFIX 会让 VALUE→POSTFIX 这类选区被判定为非法拖拽
    const isValueToPostfix =
      isSameControl &&
      sourceFirstElement.controlComponent === ControlComponent.VALUE &&
      sourceLastElement.controlComponent === ControlComponent.POSTFIX
    const isPrefixToValue =
      isSameControl &&
      (sourceFirstElement.controlComponent === ControlComponent.PREFIX ||
        sourceFirstElement.controlComponent === ControlComponent.PRE_TEXT) &&
      sourceLastElement.controlComponent === ControlComponent.VALUE
    const shouldTrimControlBoundary =
      isContainPlaceholder || isValueToPostfix || isPrefixToValue
    const dragElementList = shouldTrimControlBoundary
      ? sourceDragElementList.filter(
          element =>
            !element.controlId ||
            element.controlComponent === ControlComponent.VALUE
        )
      : sourceDragElementList
    if (!dragElementList.length) {
      draw.clearSideEffect()
      draw.render({
        curIndex: range.startIndex,
        isCompute: false,
        isSubmitHistory: false
      })
      return
    }
    // 裁剪边界后，源删除范围也必须收敛到真实内容，避免把 POSTFIX/PREFIX 一起删掉
    const dragFirstIndex = cacheElementList.indexOf(dragElementList[0])
    const dragLastIndex = cacheElementList.indexOf(
      dragElementList[dragElementList.length - 1]
    )
    const sourceDeleteStartIndex = shouldTrimControlBoundary
      ? Math.max(0, dragFirstIndex - 1)
      : cacheStartIndex
    const sourceDeleteEndIndex = shouldTrimControlBoundary
      ? dragLastIndex
      : cacheEndIndex
    const isContainControl = dragElementList.find(element => element.controlId)
    // 复制拖拽不删除源内容，无需保持源控件结构完整
    if (isContainControl && isSourceWritable) {
      // 仅允许 (最前/后元素不是控件 || 在控件前后 || 文本控件且是值) 拖拽
      // 边界被裁剪时按过滤后的真实内容判断，避免 VALUE→POSTFIX 被误拒
      const cacheStartElement = shouldTrimControlBoundary
        ? dragElementList[0]
        : cacheElementList[cacheStartIndex + 1]
      const cacheEndElement = shouldTrimControlBoundary
        ? dragElementList[dragElementList.length - 1]
        : cacheElementList[cacheEndIndex]
      const isAllowDragControl =
        ((!cacheStartElement.controlId ||
          cacheStartElement.controlComponent === ControlComponent.PREFIX) &&
          (!cacheEndElement.controlId ||
            cacheEndElement.controlComponent === ControlComponent.POSTFIX)) ||
        (cacheStartElement.controlId === cacheEndElement.controlId &&
          cacheStartElement.controlComponent === ControlComponent.PREFIX &&
          cacheEndElement.controlComponent === ControlComponent.POSTFIX) ||
        // 需求 4.1：排除控件内图片（imageControl 为 TEXT 型控件，VALUE 元素是图片，
        // 拖拽移动会拆坏控件值导致图片丢失与命中错位）
        (cacheStartElement.control?.type === ControlType.TEXT &&
          cacheStartElement.controlComponent === ControlComponent.VALUE &&
          cacheStartElement.type !== ElementType.IMAGE &&
          cacheEndElement.control?.type === ControlType.TEXT &&
          cacheEndElement.controlComponent === ControlComponent.VALUE &&
          cacheEndElement.type !== ElementType.IMAGE)
      if (!isAllowDragControl) {
        draw.render({
          curIndex: range.startIndex,
          isCompute: false,
          isSubmitHistory: false
        })
        return
      }
    }
    // 格式化元素
    const control = draw.getControl()
    const elementList = draw.getElementList()
    // 是否排除控件属性（复制拖拽始终排除；移动时按原规则判断）
    const isOmitControlAttr =
      !isSourceWritable ||
      !isContainControl ||
      !!elementList[range.startIndex]?.controlId ||
      !control.getIsElementListContainFullControl(dragElementList)
    const editorOptions = draw.getOptions()
    // 元素属性复制（1.文本提取样式及相关上下文 2.非文本排除相关上下文）
    const replaceElementList = dragElementList.map(el => {
      if (!el.type || el.type === ElementType.TEXT) {
        const newElement: IElement = {
          value: el.value
        }
        const copyAttr = [...EDITOR_ELEMENT_STYLE_ATTR]
        if (!isOmitControlAttr) {
          copyAttr.push(...CONTROL_CONTEXT_ATTR)
        }
        copyAttr.forEach(attr => {
          const value = el[attr] as never
          if (value !== undefined) {
            newElement[attr] = value
          }
        })
        return newElement
      } else {
        let newElement = deepClone(el)
        if (isOmitControlAttr) {
          newElement = omitObject(newElement, CONTROL_CONTEXT_ATTR)
        }
        formatElementList([newElement], {
          isHandleFirstElement: false,
          editorOptions
        })
        return newElement
      }
    })
    formatElementContext(elementList, replaceElementList, range.startIndex, {
      editorOptions: draw.getOptions()
    })
    applyPlaceholderPasteStyle(
      draw.getOptions().placeholderStyleSync,
      elementList,
      range.startIndex,
      replaceElementList
    )
    visitElementTree(replaceElementList, element => {
      delete element.trace
    })
    draw.getTraceParticle().markElementListInserted(replaceElementList)
    // 缓存拖拽选区开始元素、位置、开始结束id
    const cacheStartElement = cacheElementList[cacheStartIndex]
    const cacheStartPosition = cachePositionList[cacheStartIndex]
    const cacheRangeStartId = createDragId(
      cacheElementList[sourceDeleteStartIndex]
    )
    const cacheRangeEndId = createDragId(cacheElementList[sourceDeleteEndIndex])
    // 设置拖拽值
    const replaceLength = replaceElementList.length
    let rangeStart = range.startIndex
    let rangeEnd = rangeStart + replaceLength
    const activeControl = control.getActiveControl()
    const targetControlId = activeControl?.getElement()?.controlId
    if (
      activeControl &&
      elementList[rangeStart]?.controlComponent !== ControlComponent.POSTFIX
    ) {
      rangeEnd = activeControl.setValue(replaceElementList)
      rangeStart = rangeEnd - replaceLength
    } else {
      draw.spliceElementList(elementList, rangeStart + 1, 0, replaceElementList)
    }
    if (!~rangeEnd) {
      draw.render({
        isSetCursor: false
      })
      return
    }
    // 缓存当前开始结束id
    const rangeStartId = createDragId(elementList[rangeStart])
    const rangeEndId = createDragId(elementList[rangeEnd])
    // 删除原有拖拽元素
    const cacheRangeStartIndex = getElementIndexByDragId(
      cacheRangeStartId,
      cacheElementList
    )
    const cacheRangeEndIndex = getElementIndexByDragId(
      cacheRangeEndId,
      cacheElementList
    )
    const cacheEndElement = cacheElementList[cacheRangeEndIndex]
    if (
      cacheEndElement.controlId &&
      cacheEndElement.controlComponent !== ControlComponent.POSTFIX
    ) {
      if (isSourceWritable && isSameContext) {
        rangeManager.replaceRange({
          ...cacheRange,
          startIndex: cacheRangeStartIndex,
          endIndex: cacheRangeEndIndex
        })
        control.getActiveControl()?.cut()
      } else if (isSourceWritable && cachePositionContext) {
        // 跨单元格拖拽：dragover 已将上下文切到目标单元格，
        // 删除源内容前必须切回源上下文并激活源控件，否则会删错位置。
        position.setPositionContext(deepClone(cachePositionContext))
        rangeManager.replaceRange({
          ...cacheRange,
          startIndex: cacheRangeStartIndex,
          endIndex: cacheRangeEndIndex
        })
        control.initControl()
        control.getActiveControl()?.cut()
        // 恢复目标上下文，后续选区/渲染都以目标单元格为准
        position.setPositionContext(deepClone(positionContext))
        rangeManager.replaceRange(range)
        control.initControl()
      }
    } else if (isSourceWritable) {
      // td不可删除判断
      let isTdElementDeletable = true
      if (cachePositionContext?.isTable) {
        const { tableId, trIndex, tdIndex } = cachePositionContext
        const originElementList = draw.getOriginalElementList()
        isTdElementDeletable = !originElementList.some(
          el =>
            el.id === tableId &&
            el?.trList?.[trIndex!]?.tdList?.[tdIndex!]?.deletable === false
        )
      }
      if (isTdElementDeletable) {
        draw.deleteElementList(
          cacheElementList,
          cacheRangeStartIndex + 1,
          cacheRangeEndIndex - cacheRangeStartIndex,
          { tdDeletable: isTdElementDeletable }
        )
      }
    }
    // 重设上下文
    const startElement = elementList[range.startIndex]
    const startPosition = positionList[range.startIndex]
    let positionContextIndex = positionContext.index
    if (positionContextIndex) {
      if (startElement.tableId && !cacheStartElement.tableId) {
        // 表格外移动到表格内&&表格之前
        if (cacheStartPosition.index < positionContextIndex) {
          positionContextIndex -= replaceLength
        }
      } else if (!startElement.tableId && cacheStartElement.tableId) {
        // 表格内移到表格外&&表格之前
        if (startPosition.index < positionContextIndex) {
          positionContextIndex += replaceLength
        }
      }
      position.setPositionContext({
        ...positionContext,
        index: positionContextIndex
      })
    }
    // 重设选区
    const rangeStartIndex = getElementIndexByDragId(rangeStartId, elementList)
    const rangeEndIndex = getElementIndexByDragId(rangeEndId, elementList)
    rangeManager.setRange(
      isCacheRangeCollapsed ? rangeEndIndex : rangeStartIndex,
      rangeEndIndex,
      range.tableId,
      range.startTdIndex,
      range.endTdIndex,
      range.startTrIndex,
      range.endTrIndex
    )
    // 清除渲染副作用
    draw.clearSideEffect()
    // 移动图片
    let imgElement: IElement | null = null
    if (isCacheRangeCollapsed) {
      const elementList = draw.getElementList()
      const dragElement = elementList[rangeEndIndex]
      if (
        dragElement.type === ElementType.IMAGE ||
        dragElement.type === ElementType.LATEX
      ) {
        moveImgPosition(
          dragElement,
          pointer,
          host,
          host.cachePositionContext,
          positionContext
        )
        imgElement = dragElement
      }
    }
    // 重新渲染
    draw.render({
      isSetCursor: false
    })
    // 控件值变更回调：目标控件与源控件可能是不同单元格的两个控件
    if (activeControl) {
      control.emitControlContentChange()
    }
    if (
      isSourceWritable &&
      cacheStartElement.controlId &&
      cacheStartElement.controlId !== targetControlId
    ) {
      control.emitControlContentChange({
        context: {
          range: cacheRange,
          elementList: cacheElementList
        },
        controlElement: cacheStartElement
      })
    }
    // 拖拽后渲染图片工具
    if (imgElement) {
      if (
        imgElement.imgDisplay === ImageDisplay.SURROUND ||
        imgElement.imgDisplay === ImageDisplay.FLOAT_TOP ||
        imgElement.imgDisplay === ImageDisplay.FLOAT_BOTTOM
      ) {
        draw.getPreviewer().drawResizer(imgElement)
      } else {
        const dragPositionList = position.getPositionList()
        const dragPosition = dragPositionList[rangeEndIndex]
        draw.getPreviewer().drawResizer(imgElement, dragPosition)
      }
    }
  } else if (host.isAllowDrag) {
    // 如果是允许拖拽不允许拖放（点击选区时光标闭合）则光标重置
    if (host.cacheRange?.startIndex !== host.cacheRange?.endIndex) {
      host.mousedown(evt)
    }
  }
}
