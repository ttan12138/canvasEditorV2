import {
  ControlComponent,
  ControlState,
  ControlType
} from '../../../dataset/enum/Control'
import { EditorMode, EditorZone } from '../../../dataset/enum/Editor'
import { ElementType } from '../../../dataset/enum/Element'
import { LocationPosition } from '../../../dataset/enum/Common'
import { DeepRequired } from '../../../interface/Common'
import {
  IControl,
  IControlChangeOption,
  IControlChangeResult,
  IControlContentChangeResult,
  IControlContext,
  IControlHighlight,
  IControlInitOption,
  IControlInstance,
  IControlOption,
  IControlRuleOption,
  IDestroyControlOption,
  IGetControlValueOption,
  IGetControlValueResult,
  IInitNextControlOption,
  INextControlContext,
  IRepaintControlOption,
  ISetControlExtensionOption,
  ISetControlProperties,
  ISetControlRowFlexOption,
  ISetControlValueOption,
  IControlPlaceholderValue,
  IControlPlaceholderStyleRule,
  IReplaceControlValueOption,
  IReplaceControlValueItem,
  IReplaceControlResult
} from '../../../interface/Control'
import { IEditorData, IEditorOption } from '../../../interface/Editor'
import { IElement, IElementPosition } from '../../../interface/Element'
import { EventBusMap } from '../../../interface/EventBus'
import { IRange } from '../../../interface/Range'
import {
  deepClone,
  isArray,
  isString,
  omitObject,
  pickObject
} from '../../../utils'
import {
  formatElementContext,
  formatElementList,
  getControlPlaceholderStyle,
  getControlPlaceholderElementList,
  getElementListText,
  getNonHideElementIndex,
  isElementTraceDeleted,
  getOutermostOwner,
  pickElementAttr,
  scanToOwner,
  zipElementList,
  IControlPlaceholderStyle
} from '../../../utils/element'
import { EventBus } from '../../event/eventbus/EventBus'
import { Listener } from '../../listener/Listener'
import { RangeManager } from '../../range/RangeManager'
import type { IRenderContext } from '../../render/model/RenderContext'
import { Draw } from '../Draw'
import { CheckboxControl } from './checkbox/CheckboxControl'
import { RadioControl } from './radio/RadioControl'
import { ControlSearch } from './interactive/ControlSearch'
import { ControlBorder } from './richtext/Border'
import { SelectControl } from './select/SelectControl'
import { TextControl } from './text/TextControl'
import { DateControl } from './date/DateControl'
import { NumberControl } from './number/NumberControl'
import { MoveDirection } from '../../../dataset/enum/Observer'
import {
  CONTROL_CONTEXT_ATTR,
  CONTROL_STYLE_ATTR,
  LIST_CONTEXT_ATTR,
  TITLE_CONTEXT_ATTR
} from '../../../dataset/constant/Element'
import { IRowElement } from '../../../interface/Row'
import { RowFlex } from '../../../dataset/enum/Row'
import { ZERO } from '../../../dataset/constant/Common'

interface IMoveCursorResult {
  newIndex: number
  newElement: IElement
}
export class Control {
  private controlBorder: ControlBorder
  private draw: Draw
  private range: RangeManager
  private listener: Listener
  private eventBus: EventBus<EventBusMap>
  private controlSearch: ControlSearch
  private options: DeepRequired<IEditorOption>
  private controlOptions: IControlOption
  private activeControl: IControlInstance | null
  private activeControlValue: IElement[]
  private preElement: IElement | null

  constructor(draw: Draw) {
    this.controlBorder = new ControlBorder(draw)

    this.draw = draw
    this.range = draw.getRange()
    this.listener = draw.getListener()
    this.eventBus = draw.getEventBus()
    this.controlSearch = new ControlSearch(this)

    this.options = draw.getOptions()
    this.controlOptions = this.options.control
    this.activeControl = null
    this.activeControlValue = []
    this.preElement = null
  }

  // 搜索高亮匹配
  public setHighlightList(payload: IControlHighlight[]) {
    this.controlSearch.setHighlightList(payload)
  }

  public computeHighlightList() {
    this.controlSearch.computeHighlightList()
  }

  public renderHighlightList(ctx: IRenderContext, pageNo: number) {
    const highlightMatchResult = this.controlSearch.getHighlightMatchResult()
    if (highlightMatchResult.length) {
      this.controlSearch.renderHighlightList(ctx, pageNo)
    }
  }

  public getDraw(): Draw {
    return this.draw
  }

  // 过滤控件辅助元素（前后缀、背景提示）
  public filterAssistElement(elementList: IElement[]): IElement[] {
    // 打印模式配置
    const { filterEmptyControl } = this.options.modeRule[EditorMode.PRINT]

    return elementList.filter((element, index) => {
      if (element.type === ElementType.TABLE) {
        const trList = element.trList!
        for (let r = 0; r < trList.length; r++) {
          const tr = trList[r]
          for (let d = 0; d < tr.tdList.length; d++) {
            const td = tr.tdList[d]
            td.value = this.filterAssistElement(td.value)
          }
        }
      }
      if (!element.controlId) return true
      if (element.isControlMinWidthPlaceholder) return false
      if (element.control?.minWidth) {
        if (
          element.controlComponent === ControlComponent.PREFIX ||
          element.controlComponent === ControlComponent.POSTFIX
        ) {
          element.value = ''
          return true
        }
      } else {
        // 控件存在值时无需过滤前后文本
        if (
          element.control?.preText &&
          element.controlComponent === ControlComponent.PRE_TEXT
        ) {
          let isExistValue = false
          let start = index + 1
          while (start < elementList.length) {
            const nextElement = elementList[start]
            if (element.controlId !== nextElement.controlId) break
            if (nextElement.controlComponent === ControlComponent.VALUE) {
              isExistValue = true
              break
            }
            start++
          }
          return isExistValue
        }
        if (
          element.control?.postText &&
          element.controlComponent === ControlComponent.POST_TEXT
        ) {
          let isExistValue = false
          let start = index - 1
          while (start >= 0) {
            const preElement = elementList[start]
            if (element.controlId !== preElement.controlId) break
            if (preElement.controlComponent === ControlComponent.VALUE) {
              isExistValue = true
              break
            }
            start--
          }
          return isExistValue
        }
      }
      return (
        element.controlComponent !== ControlComponent.PREFIX &&
        element.controlComponent !== ControlComponent.POSTFIX &&
        (!filterEmptyControl ||
          element.controlComponent !== ControlComponent.PLACEHOLDER)
      )
    })
  }

  // 是否属于控件可以捕获事件的选区
  public getIsRangeCanCaptureEvent(): boolean {
    if (!this.activeControl) return false
    const { startIndex, endIndex } = this.getRange()
    if (!~startIndex && !~endIndex) return false
    const elementList = this.getElementList()
    const startElement = elementList[startIndex]
    // 闭合光标在后缀处
    if (
      startIndex === endIndex &&
      startElement.controlComponent === ControlComponent.POSTFIX
    ) {
      return true
    }
    // 在控件内（嵌套下，选区起止可能属于同一最外层控件的不同子控件）
    const endElement = elementList[endIndex]
    const startOuter = getOutermostOwner(elementList, startIndex)
    const endOuter = getOutermostOwner(elementList, endIndex)
    if (
      startOuter &&
      startOuter === endOuter &&
      endElement.controlComponent !== ControlComponent.POSTFIX
    ) {
      return true
    }
    return false
  }

  // 判断选区是否在后缀处
  public getIsRangeInPostfix(): boolean {
    if (!this.activeControl) return false
    const { startIndex, endIndex } = this.getRange()
    if (startIndex !== endIndex) return false
    const elementList = this.getElementList()
    const element = elementList[startIndex]
    return element.controlComponent === ControlComponent.POSTFIX
  }

  // 判断选区是否在控件内
  public getIsRangeWithinControl(): boolean {
    const { startIndex, endIndex } = this.getRange()
    if (!~startIndex && !~endIndex) return false
    const elementList = this.getElementList()
    const endElement = elementList[endIndex]
    // 嵌套下，选区起止可能属于同一最外层控件的不同子控件
    const startOuter = getOutermostOwner(elementList, startIndex)
    const endOuter = getOutermostOwner(elementList, endIndex)
    if (
      startOuter &&
      startOuter === endOuter &&
      endElement.controlComponent !== ControlComponent.POSTFIX
    ) {
      return true
    }
    return false
  }

  // 判断选区是否在同一控件内（忽略 POSTFIX 锚点）。
  // 供字符格式命令在表单模式下放宽只读判定使用，不改变 getIsRangeWithinControl 语义。
  public getIsRangeWithinControlIgnorePostfix(): boolean {
    const { startIndex, endIndex } = this.getRange()
    if (!~startIndex && !~endIndex) return false
    const elementList = this.getElementList()
    const startOuter = getOutermostOwner(elementList, startIndex)
    const endOuter = getOutermostOwner(elementList, endIndex)
    return !!(startOuter && startOuter === endOuter)
  }

  // 判断选区是否完整包含至少一个控件（同 controlId 的 PREFIX 与 POSTFIX 都在选区内）。
  // 用于「全选 / 选区整体包裹某控件」场景：选区自身不跨控件边界，但包含控件首尾。
  // 供字符格式命令在表单模式下放宽只读判定使用。
  public isSelectionContainsFullControl(): boolean {
    const { startIndex, endIndex } = this.getRange()
    if (!~startIndex || !~endIndex || startIndex >= endIndex) return false
    const elementList = this.getElementList()
    const prefixIds = new Set<string>()
    const postfixIds = new Set<string>()
    for (let i = startIndex + 1; i <= endIndex; i++) {
      const el = elementList[i]
      if (!el?.controlId) continue
      if (el.controlComponent === ControlComponent.PREFIX) {
        prefixIds.add(el.controlId)
      } else if (el.controlComponent === ControlComponent.POSTFIX) {
        postfixIds.add(el.controlId)
      }
    }
    for (const id of prefixIds) {
      if (postfixIds.has(id)) return true
    }
    return false
  }

  // 是否元素包含完整控件元素
  public getIsElementListContainFullControl(elementList: IElement[]): boolean {
    if (!elementList.some(element => element.controlId)) return false
    let prefixCount = 0
    let postfixCount = 0
    for (let e = 0; e < elementList.length; e++) {
      const element = elementList[e]
      if (element.controlComponent === ControlComponent.PREFIX) {
        prefixCount++
      } else if (element.controlComponent === ControlComponent.POSTFIX) {
        postfixCount++
      }
    }
    if (!prefixCount || !postfixCount) return false
    return prefixCount === postfixCount
  }

  public getIsDisabledControl(context: IControlContext = {}): boolean {
    if (this.draw.isDesignMode() || !this.activeControl) return false
    // 需求 11：表单模式下 editable === false 的控件视为不可编辑
    if (
      this.draw.getMode() === EditorMode.FORM &&
      this.activeControl.getElement()?.control?.editable === false
    ) {
      return true
    }
    const { startIndex, endIndex } = context.range || this.range.getRange()
    if (startIndex === endIndex && ~startIndex && ~endIndex) {
      const elementList = context.elementList || this.getElementList()
      const startElement = elementList[startIndex]
      if (startElement.controlComponent === ControlComponent.POSTFIX) {
        return false
      }
    }
    return !!this.activeControl.getElement()?.control?.disabled
  }

  public getIsDisabledPasteControl(context: IControlContext = {}): boolean {
    if (this.draw.isDesignMode() || !this.activeControl) return false
    const { startIndex, endIndex } = context.range || this.range.getRange()
    if (startIndex === endIndex && ~startIndex && ~endIndex) {
      const elementList = context.elementList || this.getElementList()
      const startElement = elementList[startIndex]
      if (startElement.controlComponent === ControlComponent.POSTFIX) {
        return false
      }
    }
    return !!this.activeControl.getElement()?.control?.pasteDisabled
  }

  /**
   * 当前选区是否位于「禁止粘贴图片」的占位符内容内。
   * 图片控件以图片为值，不受该开关限制；开关缺省视为不允许。
   */
  public getIsImagePasteDisabled(): boolean {
    if (this.draw.isDesignMode()) return false
    if (!this.getIsRangeWithinControl()) return false
    const elementList = this.getElementList()
    const { startIndex } = this.range.getRange()
    const element = elementList[startIndex]
    const control =
      this.activeControl?.getElement()?.control ?? element?.control
    if (!control || control.imageControl) return false
    return control.imagePasteEnabled !== true
  }

  // 通过索引找到控件并判断控件是否存在值
  public getIsExistValueByElementListIndex(
    elementList: IElement[],
    index: number
  ): boolean {
    const element = elementList[index]
    // 是否是控件
    if (!element.controlId) return false
    // 单选框、复选框仅需验证控件值
    if (
      element.control?.type === ControlType.CHECKBOX ||
      element.control?.type === ControlType.RADIO
    ) {
      return !!element.control?.code
    }
    // 其他控件需校验文本
    if (element.controlComponent === ControlComponent.VALUE) {
      return true
    }
    if (element.controlComponent === ControlComponent.PLACEHOLDER) {
      return false
    }
    // 向后查找值元素
    if (
      element.controlComponent === ControlComponent.PREFIX ||
      element.controlComponent === ControlComponent.PRE_TEXT
    ) {
      let i = index
      while (i < elementList.length) {
        const next = scanToOwner(elementList, i, 1, element.controlId!)
        if (next < 0 || next >= elementList.length) return false
        const nextElement = elementList[next]
        if (nextElement.controlId !== element.controlId) {
          return false
        }
        if (nextElement.controlComponent === ControlComponent.VALUE) {
          return true
        }
        if (nextElement.controlComponent === ControlComponent.PLACEHOLDER) {
          return false
        }
        i = next
      }
    }
    // 向前查找值元素
    if (
      element.controlComponent === ControlComponent.POSTFIX ||
      element.controlComponent === ControlComponent.POST_TEXT
    ) {
      let i = index
      while (i >= 0) {
        const next = scanToOwner(elementList, i, -1, element.controlId!)
        if (next < 0) return false
        const preElement = elementList[next]
        if (preElement.controlId !== element.controlId) {
          return false
        }
        if (preElement.controlComponent === ControlComponent.VALUE) {
          return true
        }
        if (preElement.controlComponent === ControlComponent.PLACEHOLDER) {
          return false
        }
        i = next
      }
    }
    return false
  }

  public getControlHighlight(elementList: IElement[], index: number) {
    return this.controlSearch.getControlHighlight(elementList, index)
  }

  public getContainer(): HTMLDivElement {
    return this.draw.getContainer()
  }

  public getElementList(): IElement[] {
    return this.draw.getElementList()
  }

  public getPosition(): IElementPosition | null {
    const positionList = this.draw.getPosition().getPositionList()
    const { endIndex } = this.range.getRange()
    return positionList[endIndex] || null
  }

  public getPreY(): number {
    const pageNo = this.getPosition()?.pageNo ?? this.draw.getPageNo()
    return this.draw.getPageOffset(pageNo).y
  }

  public getPreX(): number {
    const pageNo = this.getPosition()?.pageNo ?? this.draw.getPageNo()
    return this.draw.getPageOffset(pageNo).x
  }

  public getRange(): IRange {
    return this.range.getRange()
  }

  public getValueRange(context: IControlContext = {}): IRange | null {
    const elementList = context.elementList || this.getElementList()
    const { startIndex } = context.range || this.getRange()
    const startElement = elementList[startIndex]
    // 向左查找
    let preIndex = startIndex
    while (preIndex > 0) {
      const next = scanToOwner(
        elementList,
        preIndex,
        -1,
        startElement.controlId!
      )
      if (next < 0) break
      const preElement = elementList[next]
      if (
        preElement.controlId !== startElement.controlId ||
        preElement.controlComponent === ControlComponent.PREFIX ||
        preElement.controlComponent === ControlComponent.PRE_TEXT
      ) {
        preIndex = next
        break
      }
      preIndex = next
    }
    // 向右查找
    let nextIndex = startIndex
    while (nextIndex < elementList.length) {
      const next = scanToOwner(
        elementList,
        nextIndex,
        1,
        startElement.controlId!
      )
      if (next < 0 || next >= elementList.length) break
      const nextElement = elementList[next]
      if (
        nextElement.controlId !== startElement.controlId ||
        nextElement.controlComponent === ControlComponent.POSTFIX ||
        nextElement.controlComponent === ControlComponent.POST_TEXT
      ) {
        break
      }
      nextIndex = next
    }
    if (preIndex === nextIndex) return null
    return {
      startIndex: preIndex,
      endIndex: nextIndex
    }
  }

  public shrinkBoundary(context: IControlContext = {}) {
    this.range.shrinkBoundary(context)
  }

  public getActiveControl(): IControlInstance | null {
    return this.activeControl
  }

  public getControlElementList(context: IControlContext = {}): IElement[] {
    const elementList = context.elementList || this.getElementList()
    const { startIndex } = context.range || this.getRange()
    const startElement = elementList[startIndex]
    if (!startElement?.controlId) return []
    const data: IElement[] = [startElement]
    // 向左查找
    let preIndex = startIndex
    while (preIndex > 0) {
      const next = scanToOwner(
        elementList,
        preIndex,
        -1,
        startElement.controlId
      )
      if (next < 0) break
      const preElement = elementList[next]
      if (preElement.controlId !== startElement.controlId) break
      data.unshift(preElement)
      preIndex = next
    }
    // 向右查找（从 startIndex 开始：scanToOwner 内部从 index+direction 起查）
    let nextIndex = startIndex
    while (nextIndex < elementList.length) {
      const next = scanToOwner(
        elementList,
        nextIndex,
        1,
        startElement.controlId
      )
      if (next < 0 || next >= elementList.length) break
      const nextElement = elementList[next]
      if (nextElement.controlId !== startElement.controlId) break
      data.push(nextElement)
      nextIndex = next
    }
    return data
  }

  public updateActiveControlValue() {
    if (this.activeControl) {
      this.activeControlValue = this.getControlElementList()
    }
  }

  public emitControlChange(state: ControlState) {
    if (!this.activeControl) return
    const isSubscribeControlChange = this.eventBus.isSubscribe('controlChange')
    if (!this.listener.controlChange && !isSubscribeControlChange) return
    let control: IControl
    const value = this.activeControlValue
    const activeElement = this.activeControl.getElement()
    if (value?.length) {
      control = zipElementList(value)[0].control!
    } else {
      control = pickElementAttr(deepClone(activeElement)).control!
      control.value = []
    }
    const payload: IControlChangeResult = {
      state,
      control,
      controlId: activeElement.controlId!
    }
    this.listener.controlChange?.(payload)
    if (isSubscribeControlChange) {
      this.eventBus.emit('controlChange', payload)
    }
  }

  public initControl() {
    const elementList = this.getElementList()
    const range = this.getRange()
    const element = elementList[range.startIndex]
    // 判断控件是否已经激活
    if (this.activeControl) {
      // 弹窗类控件唤醒弹窗，后缀处移除弹窗
      if (
        this.activeControl instanceof SelectControl ||
        this.activeControl instanceof DateControl ||
        this.activeControl instanceof NumberControl
      ) {
        if (element.controlComponent === ControlComponent.POSTFIX) {
          this.activeControl.destroy()
        } else {
          this.activeControl.awake()
        }
      }
      // 相同控件元素
      if (this.preElement?.controlId === element.controlId) {
        // 当前元素在尾部：控件失活事件
        if (element.controlComponent === ControlComponent.POSTFIX) {
          this.emitControlChange(ControlState.INACTIVE)
        } else if (
          // 之前元素在尾部 && 当前不在尾部：控件激活事件
          this.preElement?.controlComponent === ControlComponent.POSTFIX
        ) {
          this.emitControlChange(ControlState.ACTIVE)
        }
      }
      // 更新缓存控件数据
      const controlElement = this.activeControl.getElement()
      if (element.controlId === controlElement.controlId) {
        this.updateActiveControlValue()
        this.preElement = element
        return
      }
    }
    // 销毁旧激活控件
    this.destroyControl()
    // 激活控件
    const isReadonly = this.draw.isReadonly()
    if (isReadonly) return
    // 需求 11：表单模式下 editable === false 的控件不可聚焦（点击不激活控件）
    if (
      this.draw.getMode() === EditorMode.FORM &&
      element.control?.editable === false
    ) {
      return
    }
    const control = element.control!
    if (control.type === ControlType.TEXT) {
      this.activeControl = new TextControl(element, this)
    } else if (control.type === ControlType.SELECT) {
      const selectControl = new SelectControl(element, this)
      this.activeControl = selectControl
      selectControl.awake()
    } else if (control.type === ControlType.CHECKBOX) {
      this.activeControl = new CheckboxControl(element, this)
    } else if (control.type === ControlType.RADIO) {
      this.activeControl = new RadioControl(element, this)
    } else if (control.type === ControlType.DATE) {
      const dateControl = new DateControl(element, this)
      this.activeControl = dateControl
      dateControl.awake()
    } else if (control.type === ControlType.NUMBER) {
      const numberControl = new NumberControl(element, this)
      this.activeControl = numberControl
      numberControl.awake()
    }
    // 缓存控件数据
    this.updateActiveControlValue()
    this.preElement = element
    // 激活控件回调
    if (element.controlComponent !== ControlComponent.POSTFIX) {
      this.emitControlChange(ControlState.ACTIVE)
    }
  }

  public destroyControl(options: IDestroyControlOption = {}) {
    if (!this.activeControl) return
    const { isEmitEvent = true } = options
    if (
      this.activeControl instanceof SelectControl ||
      this.activeControl instanceof DateControl ||
      this.activeControl instanceof NumberControl
    ) {
      this.activeControl.destroy()
    }
    // 销毁控件回调
    if (
      isEmitEvent &&
      this.preElement?.controlComponent !== ControlComponent.POSTFIX
    ) {
      this.emitControlChange(ControlState.INACTIVE)
    }
    // 清空变量
    this.preElement = null
    this.activeControl = null
    this.activeControlValue = []
  }

  public repaintControl(options: IRepaintControlOption = {}) {
    const {
      curIndex,
      isCompute = true,
      isSubmitHistory = true,
      isSetCursor = true
    } = options
    // 重新渲染
    if (curIndex === undefined) {
      this.range.clearRange()
      this.draw.render({
        isCompute,
        isSubmitHistory,
        isSetCursor: false
      })
    } else {
      this.range.setRange(curIndex, curIndex)
      this.draw.render({
        curIndex,
        isCompute,
        isSetCursor,
        isSubmitHistory
      })
    }
  }

  public emitControlContentChange(options?: IControlChangeOption) {
    const isSubscribeControlContentChange = this.eventBus.isSubscribe(
      'controlContentChange'
    )
    if (
      !isSubscribeControlContentChange &&
      !this.listener.controlContentChange
    ) {
      return
    }
    const controlElement =
      options?.controlElement || this.activeControl?.getElement()
    if (!controlElement) return
    // 控件被删除不触发事件
    const elementList = options?.context?.elementList || this.getElementList()
    const { startIndex } = options?.context?.range || this.getRange()
    if (!elementList[startIndex]?.controlId) return
    // 格式化回调数据
    const controlValue =
      options?.controlValue || this.getControlElementList(options?.context)
    let control: IControl
    if (controlValue?.length) {
      control = zipElementList(controlValue)[0].control!
    } else {
      control = controlElement.control!
      control.value = []
    }
    if (!control) return
    const payload: IControlContentChangeResult = {
      control,
      controlId: controlElement.controlId!
    }
    this.listener.controlContentChange?.(payload)
    if (isSubscribeControlContentChange) {
      this.eventBus.emit('controlContentChange', payload)
    }
  }

  public reAwakeControl() {
    if (!this.activeControl) return
    const elementList = this.getElementList()
    const range = this.getRange()
    const element = elementList[range.startIndex]
    this.activeControl.setElement(element)
    if (
      (this.activeControl instanceof DateControl ||
        this.activeControl instanceof SelectControl ||
        this.activeControl instanceof NumberControl) &&
      this.activeControl.getIsPopup()
    ) {
      this.activeControl.destroy()
      this.activeControl.awake()
    }
  }

  public selectValue(): boolean {
    const elementList = this.getElementList()
    const { startIndex } = this.getRange()
    const startElement = elementList[startIndex]
    if (
      !startElement?.controlId ||
      (startElement.controlComponent !== ControlComponent.VALUE &&
        elementList[startIndex + 1]?.controlComponent ===
          ControlComponent.VALUE)
    ) {
      return false
    }
    // 向左查找
    let preIndex = startIndex
    while (preIndex > 0) {
      const preElement = elementList[preIndex]
      if (preElement.controlComponent !== ControlComponent.VALUE) break
      preIndex--
    }
    // 向右查找
    let nextIndex = startIndex + 1
    while (nextIndex < elementList.length) {
      const nextElement = elementList[nextIndex]
      if (nextElement.controlComponent !== ControlComponent.VALUE) {
        nextIndex--
        break
      }
      nextIndex++
    }
    if (preIndex !== nextIndex) {
      const range = this.range.getRange()
      this.range.replaceRange({
        ...range,
        startIndex: preIndex,
        endIndex: nextIndex
      })
      this.draw.render({
        isCompute: false,
        isSetCursor: false,
        isSubmitHistory: false
      })
      return true
    }
    return false
  }

  public moveCursor(position: IControlInitOption): IMoveCursorResult {
    const { index, trIndex, tdIndex, tdValueIndex } = position
    let elementList = this.draw.getOriginalElementList()
    let element: IElement
    const newIndex = position.isTable ? tdValueIndex! : index
    if (position.isTable) {
      elementList = elementList[index!].trList![trIndex!].tdList[tdIndex!].value
      element = elementList[tdValueIndex!]
    } else {
      element = elementList[index]
    }
    const traceParticle = this.draw.getTraceParticle()
    // 隐藏元素移动光标（设计模式下允许选中）
    if (
      !this.draw.isDesignMode() &&
      (element.hide ||
        element.control?.hide ||
        element.area?.hide ||
        traceParticle.isTraceHidden(element))
    ) {
      const nonHideIndex = getNonHideElementIndex(
        elementList,
        newIndex,
        LocationPosition.BEFORE,
        el => traceParticle.isTraceHidden(el)
      )
      return {
        newIndex: nonHideIndex,
        newElement: elementList[nonHideIndex]
      }
    }
    // 控件内移动光标
    if (element.controlComponent === ControlComponent.VALUE) {
      // VALUE-无需移动
      return {
        newIndex,
        newElement: element
      }
    } else if (element.controlComponent === ControlComponent.POSTFIX) {
      // POSTFIX-移动到最后一个后缀字符后
      let startIndex = newIndex + 1
      while (startIndex < elementList.length) {
        const nextElement = elementList[startIndex]
        if (nextElement.controlId !== element.controlId) {
          return {
            newIndex: startIndex - 1,
            newElement: elementList[startIndex - 1]
          }
        }
        // 全文最后一个元素时移动后缀尾部
        if (startIndex === elementList.length - 1) {
          return {
            newIndex: startIndex,
            newElement: elementList[startIndex]
          }
        }
        startIndex++
      }
    } else if (
      element.controlComponent === ControlComponent.PREFIX ||
      element.controlComponent === ControlComponent.PRE_TEXT
    ) {
      // PREFIX或前文本-移动到最后一个前缀字符后
      let startIndex = newIndex + 1
      while (startIndex < elementList.length) {
        const nextElement = elementList[startIndex]
        if (
          nextElement.controlId !== element.controlId ||
          (nextElement.controlComponent !== ControlComponent.PREFIX &&
            nextElement.controlComponent !== ControlComponent.PRE_TEXT)
        ) {
          return {
            newIndex: startIndex - 1,
            newElement: elementList[startIndex - 1]
          }
        }
        startIndex++
      }
    } else if (
      element.controlComponent === ControlComponent.PLACEHOLDER ||
      element.controlComponent === ControlComponent.POST_TEXT
    ) {
      // PLACEHOLDER或后文本-移动到第一个前缀或内容后
      let startIndex = newIndex - 1
      while (startIndex > 0) {
        const preElement = elementList[startIndex]
        if (
          preElement.controlId !== element.controlId ||
          preElement.controlComponent === ControlComponent.VALUE ||
          preElement.controlComponent === ControlComponent.PREFIX ||
          preElement.controlComponent === ControlComponent.PRE_TEXT
        ) {
          return {
            newIndex: startIndex,
            newElement: elementList[startIndex]
          }
        }
        startIndex--
      }
    }
    return {
      newIndex,
      newElement: element
    }
  }

  // 查找控件前缀/前文本段的起始位置（支持多字符前缀/前文本）
  public getControlStartIndex(
    elementList: IElement[],
    startIndex: number,
    controlId: string
  ): number {
    let index = startIndex
    while (
      index > 0 &&
      elementList[index - 1]?.controlId === controlId &&
      (elementList[index - 1]?.controlComponent === ControlComponent.PREFIX ||
        elementList[index - 1]?.controlComponent === ControlComponent.PRE_TEXT)
    ) {
      index--
    }
    return index
  }

  // 查找控件后文本/后缀段的结束位置（支持多字符后文本/后缀）
  public getControlEndIndex(
    elementList: IElement[],
    startIndex: number,
    controlId: string
  ): number {
    let index = startIndex
    while (
      index < elementList.length - 1 &&
      elementList[index + 1]?.controlId === controlId &&
      (elementList[index + 1]?.controlComponent ===
        ControlComponent.POST_TEXT ||
        elementList[index + 1]?.controlComponent === ControlComponent.POSTFIX)
    ) {
      index++
    }
    return index
  }

  public removeControl(
    startIndex: number,
    context: IControlContext = {}
  ): number | null {
    const elementList = context.elementList || this.getElementList()
    const startElement = elementList[startIndex]
    // 设计模式 || 元素隐藏 => 不验证删除权限
    if (
      !this.draw.isDesignMode() &&
      !startElement?.hide &&
      !startElement?.control?.hide &&
      !startElement?.area?.hide
    ) {
      const { deletable = true } = startElement.control!
      if (!deletable) return null
      // 表单模式控件删除权限验证
      const mode = this.draw.getMode()
      if (
        mode === EditorMode.FORM &&
        this.options.modeRule[mode].controlDeletableDisabled
      ) {
        return null
      }
      // 外层删除时，递归校验内部所有子控件的 deletable
      const ownerId = startElement.controlId!
      let scanIndex = startIndex
      while (scanIndex < elementList.length) {
        const scanEl = elementList[scanIndex]
        // 找到外层 POSTFIX 即结束
        if (
          scanEl.controlId === ownerId &&
          scanEl.controlComponent === ControlComponent.POSTFIX
        ) {
          break
        }
        // 遇到内层控件段 PREFIX，检查该内层控件的 deletable
        if (
          scanEl.controlId !== ownerId &&
          scanEl.controlComponent === ControlComponent.PREFIX &&
          scanEl.control?.deletable === false
        ) {
          return null
        }
        scanIndex++
      }
    }
    let leftIndex = -1
    let rightIndex = -1
    // 向左查找（嵌套感知：跳过内层段落）
    let preIndex = startIndex
    // 起点本身是外层 PREFIX / PRE_TEXT 即为左边界
    if (
      startElement.controlComponent === ControlComponent.PREFIX ||
      startElement.controlComponent === ControlComponent.PRE_TEXT
    ) {
      const start = this.getControlStartIndex(
        elementList,
        preIndex,
        startElement.controlId!
      )
      leftIndex = start - 1
    } else {
      while (preIndex > 0) {
        const next = scanToOwner(
          elementList,
          preIndex,
          -1,
          startElement.controlId!
        )
        if (next < 0) break
        const preElement = elementList[next]
        if (preElement.controlId !== startElement.controlId) {
          leftIndex = next
          break
        }
        // 落到外层 PREFIX / PRE_TEXT 即为左边界
        if (
          preElement.controlComponent === ControlComponent.PREFIX ||
          preElement.controlComponent === ControlComponent.PRE_TEXT
        ) {
          const start = this.getControlStartIndex(
            elementList,
            next,
            startElement.controlId!
          )
          leftIndex = start - 1
          break
        }
        preIndex = next
      }
    }
    // 向右查找（嵌套感知：跳过内层段落）
    let nextIndex = startIndex
    // 起点本身是外层 POSTFIX / POST_TEXT 即为右边界
    if (
      startElement.controlComponent === ControlComponent.POSTFIX ||
      startElement.controlComponent === ControlComponent.POST_TEXT
    ) {
      rightIndex = this.getControlEndIndex(
        elementList,
        nextIndex,
        startElement.controlId!
      )
    } else {
      while (nextIndex < elementList.length) {
        const curElement = elementList[nextIndex]
        // 落到外层 POSTFIX / POST_TEXT 即为右边界
        if (
          curElement.controlComponent === ControlComponent.POSTFIX ||
          curElement.controlComponent === ControlComponent.POST_TEXT
        ) {
          rightIndex = this.getControlEndIndex(
            elementList,
            nextIndex,
            startElement.controlId!
          )
          break
        }
        const next = scanToOwner(
          elementList,
          nextIndex,
          1,
          startElement.controlId!
        )
        if (next >= elementList.length) {
          rightIndex = next - 1
          break
        }
        nextIndex = next
      }
    }
    // 控件在最后
    if (nextIndex >= elementList.length) {
      rightIndex = elementList.length - 1
    }
    if (!~leftIndex && !~rightIndex) return startIndex
    leftIndex = ~leftIndex ? leftIndex : 0
    // 删除元素
    this.draw.deleteElementList(
      elementList,
      leftIndex + 1,
      rightIndex - leftIndex
    )
    return leftIndex
  }

  public removePlaceholder(startIndex: number, context: IControlContext = {}) {
    const elementList = context.elementList || this.getElementList()
    const startElement = elementList[startIndex]
    const nextElement = elementList[startIndex + 1]
    if (
      startElement.controlComponent === ControlComponent.PLACEHOLDER ||
      nextElement.controlComponent === ControlComponent.PLACEHOLDER
    ) {
      let isHasSubmitHistory = false
      let index = startIndex
      while (index < elementList.length) {
        const curElement = elementList[index]
        if (curElement.controlId !== startElement.controlId) break
        if (curElement.controlComponent === ControlComponent.PLACEHOLDER) {
          // 删除占位符时替换前一个历史记录
          if (!isHasSubmitHistory) {
            isHasSubmitHistory = true
            this.draw.getHistoryManager().popUndo()
            this.draw.submitHistory(startIndex)
          }
          elementList.splice(index, 1)
        } else {
          index++
        }
      }
    }
  }

  public removePlaceholderInRange(
    elementList: IElement[],
    startIndex: number,
    count: number
  ): number {
    for (let i = startIndex + count - 1; i >= startIndex; i--) {
      if (elementList[i]?.controlComponent === ControlComponent.PLACEHOLDER) {
        elementList.splice(i, 1)
        count--
      }
    }
    return count
  }

  /**
   * 获取控件占位符文字的专属字体/字号：控件上显式设置优先，
   * 其次是当前文档中完全一致的占位符文字样式。
   */
  public getPlaceholderStyleById(
    id: string,
    elementList?: IElement[]
  ): IControlPlaceholderStyle | null {
    const hasStyle = (style: IControlPlaceholderStyle | null) =>
      style?.font !== undefined ||
      style?.size !== undefined ||
      style?.rowMargin !== undefined
    if (elementList) {
      const localStyle = getControlPlaceholderStyle(elementList, id)
      if (hasStyle(localStyle)) return localStyle
    }
    const data = [
      this.draw.getHeaderElementList(),
      this.draw.getOriginalMainElementList(),
      this.draw.getFooterElementList()
    ]
    for (const list of data) {
      const style = getControlPlaceholderStyle(list, id)
      if (hasStyle(style)) return style
    }
    return null
  }

  public addPlaceholder(startIndex: number, context: IControlContext = {}) {
    const elementList = context.elementList || this.getElementList()
    const startElement = elementList[startIndex]
    const control = startElement.control!
    if (!control.placeholder) return
    const placeholderMaxLength = this.options.placeholder.maxLength
    let placeholderList: any[]
    let placeholderColor = this.controlOptions.placeholderColor
    // 占位符显示长度上限：
    //  -1/不设为不限制；正值为截断；
    //  0 为「强制显示 1 个字符但用背景色渲染」——视觉隐藏，保留锚点，修复聚焦问题
    if (placeholderMaxLength === 0) {
      const firstPlaceholderChar = getControlPlaceholderElementList(
        control.placeholder
      )[0]
      placeholderList = [firstPlaceholderChar || ZERO]
      placeholderColor = this.options.background.color
    } else if (placeholderMaxLength && placeholderMaxLength > 0) {
      placeholderList = getControlPlaceholderElementList(
        control.placeholder
      ).slice(0, placeholderMaxLength)
    } else {
      placeholderList = getControlPlaceholderElementList(control.placeholder)
    }
    // 优先使用默认控件样式
    const anchorElementStyleAttr = pickObject(startElement, CONTROL_STYLE_ATTR)
    const placeholderStyle = this.getPlaceholderStyleById(
      startElement.controlId!,
      elementList
    )
    for (let p = 0; p < placeholderList.length; p++) {
      const placeholderElement = placeholderList[p]
      const newElement: IElement = {
        ...anchorElementStyleAttr,
        ...placeholderElement,
        controlId: startElement.controlId,
        type: placeholderElement.type || ElementType.CONTROL,
        control: startElement.control,
        controlComponent: ControlComponent.PLACEHOLDER,
        color: placeholderColor,
        size: placeholderStyle?.size ?? this.options.placeholder.size,
        font: placeholderStyle?.font ?? this.options.placeholder.font,
        rowMargin:
          startElement.control?.placeholderLineHeight ??
          placeholderStyle?.rowMargin
      }
      formatElementContext(elementList, [newElement], startIndex, {
        editorOptions: this.options
      })
      this.draw.spliceElementList(elementList, startIndex + p + 1, 0, [
        newElement
      ])
    }
  }

  public setValue(data: IElement[]): number {
    if (!this.activeControl) {
      throw new Error('active control is null')
    }
    return this.activeControl.setValue(data)
  }

  public setControlProperties(
    properties: Partial<IControl>,
    context: IControlContext = {}
  ) {
    const elementList = context.elementList || this.getElementList()
    const { startIndex } = context.range || this.getRange()
    const startElement = elementList[startIndex]
    startElement.control = {
      ...startElement.control!,
      ...properties
    }
    // 向左查找
    let preIndex = startIndex
    while (preIndex > 0) {
      const next = scanToOwner(
        elementList,
        preIndex,
        -1,
        startElement.controlId!
      )
      if (next < 0) break
      const preElement = elementList[next]
      if (preElement.controlId !== startElement.controlId) break
      preElement.control = {
        ...preElement.control!,
        ...properties
      }
      preIndex = next
    }
    // 向右查找（scanToOwner 从给定索引的下一位开始扫描，
    let nextIndex = startIndex
    while (nextIndex < elementList.length) {
      const next = scanToOwner(
        elementList,
        nextIndex,
        1,
        startElement.controlId!
      )
      if (next < 0 || next >= elementList.length) break
      const nextElement = elementList[next]
      if (nextElement.controlId !== startElement.controlId) break
      nextElement.control = {
        ...nextElement.control!,
        ...properties
      }
      nextIndex = next
    }
  }

  public keydown(evt: KeyboardEvent): number | null {
    if (!this.activeControl) {
      throw new Error('active control is null')
    }
    return this.activeControl.keydown(evt)
  }

  public cut(): number {
    if (!this.activeControl) {
      throw new Error('active control is null')
    }
    return this.activeControl.cut()
  }

  public getValueById(payload: IGetControlValueOption): IGetControlValueResult {
    const { id, groupId, conceptId, areaId } = payload
    const result: IGetControlValueResult = []
    if (!id && !conceptId && !groupId) return result
    const getValue = (elementList: IElement[], zone: EditorZone) => {
      let i = 0
      while (i < elementList.length) {
        const element = elementList[i]
        i++
        // 表格下钻处理
        if (element.type === ElementType.TABLE) {
          const trList = element.trList!
          for (let r = 0; r < trList.length; r++) {
            const tr = trList[r]
            for (let d = 0; d < tr.tdList.length; d++) {
              const td = tr.tdList[d]
              getValue(td.value, zone)
            }
          }
        }
        if (
          !element.control ||
          (groupId && element.control.groupId !== groupId) ||
          (id && element.controlId !== id) ||
          (conceptId && element.control.conceptId !== conceptId) ||
          (areaId && element.areaId !== areaId)
        ) {
          continue
        }
        const { type, code, valueSets } = element.control
        let j = i
        let textControlValue = ''
        const textControlElementList = []
        let hasVisibleControlElement = !isElementTraceDeleted(element)
        while (j < elementList.length) {
          const nextElement = elementList[j]
          if (nextElement.controlId !== element.controlId) break
          const isDeleted = isElementTraceDeleted(nextElement)
          if (!isDeleted) hasVisibleControlElement = true
          if (
            !isDeleted &&
            (type === ControlType.TEXT ||
              type === ControlType.DATE ||
              type === ControlType.NUMBER) &&
            nextElement.controlComponent === ControlComponent.VALUE
          ) {
            // 控件值内的换行在 formatElementList 时已被替换为零宽 ZERO，
            // 取值时还原为 \n，避免多行文本控件的换行丢失
            textControlValue +=
              nextElement.value === ZERO ? '\n' : nextElement.value
            textControlElementList.push(
              omitObject(nextElement, CONTROL_CONTEXT_ATTR)
            )
          }
          j++
        }
        if (!hasVisibleControlElement) {
          i = j
          continue
        }
        if (
          type === ControlType.TEXT ||
          type === ControlType.DATE ||
          type === ControlType.NUMBER
        ) {
          result.push({
            ...element.control,
            zone,
            value: textControlValue || null,
            innerText: textControlValue || null,
            elementList: zipElementList(textControlElementList)
          })
        } else if (
          type === ControlType.SELECT ||
          type === ControlType.CHECKBOX ||
          type === ControlType.RADIO
        ) {
          const innerText = code
            ?.split(',')
            .map(
              selectCode =>
                valueSets?.find(valueSet => valueSet.code === selectCode)?.value
            )
            .filter(Boolean)
            .join('')
          result.push({
            ...element.control,
            zone,
            value: code || null,
            innerText: innerText || null
          })
        }
        i = j
      }
    }
    const data = [
      {
        zone: EditorZone.HEADER,
        elementList: this.draw.getHeaderElementList()
      },
      {
        zone: EditorZone.MAIN,
        elementList: this.draw.getOriginalMainElementList()
      },
      {
        zone: EditorZone.FOOTER,
        elementList: this.draw.getFooterElementList()
      }
    ]
    for (const { zone, elementList } of data) {
      getValue(elementList, zone)
    }
    return result
  }

  /**
   * 需求：计算「可编辑占位符」的内容签名，用于历史记录过滤。
   * 仅纳入 editable !== false 的控件（表单模式下 editable===false 视为不可编辑），
   * 以 placeholder（缺省回落 controlId）为主键，聚合其文本内容 / 选择 code。
   * 非可编辑占位符的变化不会改变该签名，因此不会被计入撤销/重做堆栈。
   * 注意：按 placeholder 聚合可在程序化填充（可能重建并重排文档、重新生成 controlId）后保持稳定。
   */
  public getEditableControlSignature(): string {
    const parts: string[] = []
    const collect = (elementList: IElement[]) => {
      let i = 0
      while (i < elementList.length) {
        const element = elementList[i]
        // 表格下钻处理
        if (element.type === ElementType.TABLE) {
          for (const tr of element.trList ?? []) {
            for (const td of tr.tdList) {
              collect(td.value)
            }
          }
          i++
          continue
        }
        if (!element.control) {
          i++
          continue
        }
        // 仅统计可编辑控件；不可编辑占位符的变化不计入撤销
        if (element.control.editable === false) {
          i++
          continue
        }
        const { type, code } = element.control
        const key = element.control.placeholder || element.controlId || ''
        if (
          type === ControlType.TEXT ||
          type === ControlType.DATE ||
          type === ControlType.NUMBER
        ) {
          let j = i
          let text = ''
          while (j < elementList.length) {
            const next = elementList[j]
            if (next.controlId !== element.controlId) break
            if (
              next.controlComponent === ControlComponent.VALUE &&
              !isElementTraceDeleted(next)
            ) {
              if (next.type === ElementType.IMAGE) {
                // 图片的值、尺寸、内边距、题注都纳入签名，保证用户修改/删除/resize 可撤销；
                // 初始化程序化替换由调用方刷新历史基线，不生成新的检查点。
                const caption = next.imgCaption
                  ? JSON.stringify(next.imgCaption)
                  : ''
                text += [
                  'IMG',
                  next.value,
                  next.width ?? '',
                  next.height ?? '',
                  next.padding?.join(',') ?? '',
                  caption
                ].join('|')
              } else {
                text += next.value
              }
            }
            j++
          }
          parts.push(`${key}:${text}`)
          i = j
        } else if (
          type === ControlType.SELECT ||
          type === ControlType.CHECKBOX ||
          type === ControlType.RADIO
        ) {
          parts.push(`${key}:${code ?? ''}`)
          let j = i
          while (
            j < elementList.length &&
            elementList[j].controlId === element.controlId
          ) {
            j++
          }
          i = j
        } else {
          // 其它控件类型：仅以占位符占位，不比较内容
          let j = i
          while (
            j < elementList.length &&
            elementList[j].controlId === element.controlId
          ) {
            j++
          }
          parts.push(`${key}:OTHER`)
          i = j
        }
      }
    }
    collect(this.draw.getHeaderElementList())
    collect(this.draw.getOriginalMainElementList())
    collect(this.draw.getFooterElementList())
    return parts.sort().join('|')
  }

  public setValueListById(payload: ISetControlValueOption[]) {
    if (!payload.length) return
    let isExistSet = false
    let isExistSubmitHistory = false
    // 设置值
    const setValue = (elementList: IElement[]) => {
      let i = 0
      while (i < elementList.length) {
        const element = elementList[i]
        i++
        // 表格下钻处理
        if (element.type === ElementType.TABLE) {
          const trList = element.trList!
          for (let r = 0; r < trList.length; r++) {
            const tr = trList[r]
            for (let d = 0; d < tr.tdList.length; d++) {
              const td = tr.tdList[d]
              setValue(td.value)
            }
          }
        }
        if (!element.control) continue
        // 获取设置值优先id、conceptId、areaId并于groupId组合设置
        const payloadItem = payload.find(
          p =>
            (!p.groupId || p.groupId === element.control?.groupId) &&
            ((p.id && element.controlId === p.id) ||
              (p.conceptId && element.control!.conceptId === p.conceptId) ||
              (p.areaId && element.areaId === p.areaId))
        )
        if (!payloadItem) continue
        const {
          value,
          isSubmitHistory = true,
          isOverwrite = true
        } = payloadItem
        const { type } = element.control!
        // 当前控件结束索引
        let currentEndIndex = i
        while (currentEndIndex < elementList.length) {
          const nextElement = elementList[currentEndIndex]
          if (nextElement.controlId !== element.controlId) break
          currentEndIndex++
        }
        // 按 VALUE 组件定位选区，避免固定偏移在带 POST_TEXT 时失准。
        // 无值时需覆盖 PLACEHOLDER 组件，否则清空值时旧占位符残留导致重复渲染
        const controlStart = i - 1
        // 不覆盖旧值时跳过已有值的控件
        if (!isOverwrite) {
          let isExistValue = false
          if (
            type === ControlType.SELECT ||
            type === ControlType.CHECKBOX ||
            type === ControlType.RADIO
          ) {
            isExistValue = !!element.control!.code
          } else {
            for (let k = controlStart; k < currentEndIndex; k++) {
              const valueElement = elementList[k]
              if (
                valueElement.controlComponent === ControlComponent.VALUE &&
                !isElementTraceDeleted(valueElement) &&
                valueElement.value
              ) {
                isExistValue = true
                break
              }
            }
          }
          if (isExistValue) {
            i = currentEndIndex
            continue
          }
        }
        // 只要存在一次保存历史均记录
        isExistSet = true
        if (isSubmitHistory) {
          isExistSubmitHistory = true
        }
        let firstValueIndex = -1
        let lastValueIndex = -1
        for (let k = controlStart; k < currentEndIndex; k++) {
          const component = elementList[k].controlComponent
          if (
            component === ControlComponent.VALUE ||
            component === ControlComponent.PLACEHOLDER
          ) {
            if (firstValueIndex === -1) {
              firstValueIndex = k
            }
            lastValueIndex = k
          }
        }
        const fakeRange =
          firstValueIndex !== -1
            ? {
                startIndex: firstValueIndex - 1,
                endIndex: lastValueIndex
              }
            : {
                startIndex: controlStart,
                endIndex: controlStart
              }
        const controlContext: IControlContext = {
          range: fakeRange,
          elementList
        }
        const controlRule: IControlRuleOption = {
          isIgnoreDisabledRule: true,
          isIgnoreDeletedRule: true
        }
        // 先记录占位符文字的专属样式：设置值后占位符元素可能被移除
        const placeholderStyle = this.getPlaceholderStyleById(
          element.controlId!,
          elementList
        )
        if (type === ControlType.TEXT) {
          const formatValue = Array.isArray(value)
            ? value
            : value
              ? [{ value }]
              : []
          if (formatValue.length) {
            formatElementList(formatValue, {
              isHandleFirstElement: false,
              editorOptions: this.options
            })
          }
          const text = new TextControl(element, this)
          this.activeControl = text
          if (formatValue.length) {
            text.setValue(formatValue, controlContext, controlRule)
          } else {
            text.clearValue(controlContext, controlRule)
          }
        } else if (type === ControlType.SELECT) {
          if (Array.isArray(value)) continue
          const select = new SelectControl(element, this)
          this.activeControl = select
          if (value) {
            select.setSelect(value, controlContext, controlRule)
          } else {
            select.clearSelect(controlContext, controlRule)
          }
        } else if (type === ControlType.CHECKBOX) {
          if (Array.isArray(value)) continue
          const checkbox = new CheckboxControl(element, this)
          this.activeControl = checkbox
          const codes = value ? value.split(',') : []
          checkbox.setSelect(codes, controlContext, controlRule)
        } else if (type === ControlType.RADIO) {
          if (Array.isArray(value)) continue
          const radio = new RadioControl(element, this)
          this.activeControl = radio
          const codes = value ? [value] : []
          radio.setSelect(codes, controlContext, controlRule)
        } else if (type === ControlType.DATE) {
          const date = new DateControl(element, this)
          this.activeControl = date
          if (isArray(value)) {
            if (value.length) {
              formatElementList(value, {
                isHandleFirstElement: false,
                editorOptions: this.options
              })
            }
            date.setValue(value, controlContext, controlRule)
          } else if (isString(value)) {
            date.setSelect(value, controlContext, controlRule)
          } else {
            date.clearSelect(controlContext, controlRule)
          }
        } else if (type === ControlType.NUMBER) {
          const formatValue = Array.isArray(value)
            ? value
            : value
              ? [{ value }]
              : []
          if (formatValue.length) {
            formatElementList(formatValue, {
              isHandleFirstElement: false,
              editorOptions: this.options
            })
          }
          const text = new NumberControl(element, this)
          this.activeControl = text
          if (formatValue.length) {
            text.setValue(formatValue, controlContext, controlRule)
          } else {
            text.clearValue(controlContext, controlRule)
          }
        }
        // 占位符文字单独设置的字体/字号优先应用到替换后的值/重新出现的占位符
        if (placeholderStyle?.font || placeholderStyle?.size) {
          let styleIndex = controlStart
          while (
            styleIndex < elementList.length &&
            elementList[styleIndex].controlId === element.controlId
          ) {
            const valueElement = elementList[styleIndex]
            if (
              (valueElement.controlComponent === ControlComponent.VALUE ||
                valueElement.controlComponent ===
                  ControlComponent.PLACEHOLDER) &&
              !isElementTraceDeleted(valueElement) &&
              // 批注内容已按 annotation 配置/最后文字样式定好字号，不能被占位符样式覆盖
              !valueElement.annotation
            ) {
              if (placeholderStyle.font) {
                valueElement.font = placeholderStyle.font
              }
              if (placeholderStyle.size) {
                valueElement.size = placeholderStyle.size
              }
            }
            styleIndex++
          }
        }
        // 控件值变更事件
        this.emitControlContentChange({
          context: controlContext
        })
        // 模拟控件激活后销毁
        this.activeControl = null
        // 修改后控件结束索引
        let newEndIndex = i
        while (newEndIndex < elementList.length) {
          const nextElement = elementList[newEndIndex]
          if (nextElement.controlId !== element.controlId) break
          newEndIndex++
        }
        i = newEndIndex
      }
    }
    // 销毁旧控件
    this.destroyControl({
      isEmitEvent: false
    })
    // 页眉、内容区、页脚同时处理
    const data = [
      this.draw.getHeaderElementList(),
      this.draw.getOriginalMainElementList(),
      this.draw.getFooterElementList()
    ]
    for (const elementList of data) {
      setValue(elementList)
    }
    if (isExistSet) {
      // 不保存历史时需清空之前记录，避免还原
      if (!isExistSubmitHistory) {
        this.draw.getHistoryManager().recovery()
      }
      this.draw.render({
        isSubmitHistory: isExistSubmitHistory,
        isSetCursor: false
      })
    }
  }

  // ============ 需求 3：获取所有带 placeholder 的文本控件值 ============
  public getControlsValue(): IControlPlaceholderValue[] {
    const result: IControlPlaceholderValue[] = []
    const collect = (elementList: IElement[], zone: EditorZone) => {
      for (let i = 0; i < elementList.length; i++) {
        const element = elementList[i]
        if (element.type === ElementType.TABLE) {
          for (const tr of element.trList!) {
            for (const td of tr.tdList) {
              collect(td.value, zone)
            }
          }
          continue
        }
        const control = element.control
        if (!control) continue
        const { type, placeholder } = control
        const isTextControl =
          type === ControlType.TEXT ||
          type === ControlType.DATE ||
          type === ControlType.NUMBER
        if (!isTextControl || !placeholder) continue
        // 取该控件当前值
        let value: string | null = null
        let j = i
        while (
          j < elementList.length &&
          elementList[j].controlId === element.controlId
        ) {
          const e = elementList[j]
          if (
            e.controlComponent === ControlComponent.VALUE &&
            !isElementTraceDeleted(e) &&
            (type === ControlType.TEXT ||
              type === ControlType.DATE ||
              type === ControlType.NUMBER)
          ) {
            value = (value ?? '') + e.value
          }
          j++
        }
        result.push({
          name: placeholder,
          value: value || null,
          zone,
          type
        })
        i = j - 1
      }
    }
    collect(this.draw.getHeaderElementList(), EditorZone.HEADER)
    collect(this.draw.getOriginalMainElementList(), EditorZone.MAIN)
    collect(this.draw.getFooterElementList(), EditorZone.FOOTER)
    return result
  }

  // ============ 需求 21：按 placeholder 查找控件 id（用于滚动聚焦） ============
  public getControlIdByPlaceholder(placeholder: string): string | null {
    if (!placeholder) {
      return null
    }
    let foundId: string | null = null
    const collect = (elementList: IElement[]) => {
      for (let i = 0; i < elementList.length; i++) {
        const element = elementList[i]
        if (element.type === ElementType.TABLE) {
          for (const tr of element.trList!) {
            for (const td of tr.tdList) collect(td.value)
          }
          continue
        }
        const control = element.control
        if (!control?.placeholder) continue
        const current =
          typeof control.placeholder === 'string'
            ? control.placeholder
            : getElementListText(control.placeholder)
        if (current === placeholder && !foundId) {
          foundId = element.controlId!
        }
      }
    }
    collect(this.draw.getHeaderElementList())
    if (foundId) return foundId
    collect(this.draw.getOriginalMainElementList())
    if (foundId) return foundId
    collect(this.draw.getFooterElementList())
    return foundId
  }

  // ============ 需求 21：收集文档内所有去重后的占位符（用于工具栏选择） ============
  public getDistinctPlaceholders(): string[] {
    const result: string[] = []
    const collect = (elementList: IElement[]) => {
      for (let i = 0; i < elementList.length; i++) {
        const element = elementList[i]
        if (element.type === ElementType.TABLE) {
          for (const tr of element.trList!) {
            for (const td of tr.tdList) collect(td.value)
          }
          continue
        }
        const placeholder = element.control?.placeholder
        if (!placeholder) continue
        const name =
          typeof placeholder === 'string'
            ? placeholder
            : getElementListText(placeholder)
        if (!result.includes(name)) result.push(name)
      }
    }
    collect(this.draw.getHeaderElementList())
    collect(this.draw.getOriginalMainElementList())
    collect(this.draw.getFooterElementList())
    return result
  }

  /** 按控件 id 读取其占位符名 */
  public getPlaceholderByControlId(id: string): string | null {
    let placeholder: string | null = null
    const collect = (list: IElement[]) => {
      for (const element of list) {
        if (element.type === ElementType.TABLE && element.trList) {
          for (const tr of element.trList) {
            for (const td of tr.tdList) collect(td.value)
          }
          continue
        }
        if (element.controlId === id && element.control?.placeholder) {
          placeholder =
            typeof element.control.placeholder === 'string'
              ? element.control.placeholder
              : getElementListText(element.control.placeholder)
          return
        }
      }
    }
    collect(this.draw.getHeaderElementList())
    if (placeholder) return placeholder
    collect(this.draw.getOriginalMainElementList())
    if (placeholder) return placeholder
    collect(this.draw.getFooterElementList())
    return placeholder
  }

  /** 读取控件上的占位符样式同步配置 */
  public getPlaceholderStyleRuleById(
    id: string
  ): IControlPlaceholderStyleRule | null {
    let rule: IControlPlaceholderStyleRule | null = null
    const collect = (list: IElement[]) => {
      for (const element of list) {
        if (element.type === ElementType.TABLE && element.trList) {
          for (const tr of element.trList) {
            for (const td of tr.tdList) collect(td.value)
          }
          continue
        }
        if (element.controlId === id && element.control?.placeholderStyleRule) {
          rule = element.control.placeholderStyleRule
          return
        }
      }
    }
    collect(this.draw.getHeaderElementList())
    if (rule) return rule
    collect(this.draw.getOriginalMainElementList())
    if (rule) return rule
    collect(this.draw.getFooterElementList())
    return rule
  }

  /** 按占位符名收集控件 id（用于联动样式同步） */
  public getControlIdsByPlaceholders(placeholders: string[]): string[] {
    const result: string[] = []
    const collect = (list: IElement[]) => {
      for (const element of list) {
        if (element.type === ElementType.TABLE && element.trList) {
          for (const tr of element.trList) {
            for (const td of tr.tdList) collect(td.value)
          }
          continue
        }
        const rawPlaceholder = element.control?.placeholder
        const placeholder =
          typeof rawPlaceholder === 'string'
            ? rawPlaceholder
            : getElementListText(rawPlaceholder || [])
        const id = element.controlId
        if (
          id &&
          placeholder &&
          placeholders.includes(placeholder) &&
          !result.includes(id)
        ) {
          result.push(id)
        }
      }
    }
    collect(this.draw.getHeaderElementList())
    collect(this.draw.getOriginalMainElementList())
    collect(this.draw.getFooterElementList())
    return result
  }

  /** 光标所在表格单元格是否只包含一个占位符控件（无论是否有值） */
  public getSinglePlaceholderTdInfo(): {
    tableId?: string
    trIndex: number
    tdIndex: number
    startIndex: number
    endIndex: number
    contentStartIndex: number
    contentEndIndex: number
  } | null {
    const position = this.draw.getPosition()
    const context = position.getPositionContext()
    if (!context.isTable) return null
    const td = position.getTableTdByContext(
      this.draw.getOriginalElementList(),
      context
    )
    if (!td?.value?.length) return null
    const controlIds = new Set<string>()
    // 占位符无值时为 PLACEHOLDER，有值时为 VALUE；老数据中二者可能并存，
    // 此时只以 VALUE 为内容边界，避免残留占位符触发“整格选中”而拦截粘贴。
    // CHECKBOX/RADIO 等其它控件不属于此场景。
    const placeholderIndexList: number[] = []
    const valueIndexList: number[] = []
    for (let i = 0; i < td.value.length; i++) {
      const element = td.value[i]
      if (element.controlComponent === ControlComponent.PLACEHOLDER) {
        placeholderIndexList.push(i)
      } else if (element.controlComponent === ControlComponent.VALUE) {
        valueIndexList.push(i)
      }
      if (!element.controlId) {
        if (element.value && element.value !== ZERO) return null
        continue
      }
      controlIds.add(element.controlId)
    }
    const contentIndexList = valueIndexList.length
      ? valueIndexList
      : placeholderIndexList
    if (!contentIndexList.length || controlIds.size !== 1) return null
    const firstContentIndex = contentIndexList[0]
    const lastContentIndex = contentIndexList[contentIndexList.length - 1]
    console.log(
      '[pasteDebug] tdInfo ' +
        JSON.stringify({
          placeholderIndexList,
          valueIndexList,
          contentIndexList,
          contentStartIndex: Math.max(firstContentIndex - 1, 0),
          contentEndIndex: lastContentIndex
        })
    )
    return {
      tableId: context.tableId,
      trIndex: context.trIndex ?? td.trIndex ?? 0,
      tdIndex: context.tdIndex ?? td.tdIndex ?? 0,
      startIndex: 0,
      endIndex: td.value.length - 1,
      // 选区约定：startIndex 是选区左侧元素，因此文字选区从首个内容元素的
      // 前一位开始，到最后一个内容元素结束，不包含 PREFIX/POSTFIX 结构标记。
      contentStartIndex: Math.max(firstContentIndex - 1, 0),
      contentEndIndex: lastContentIndex
    }
  }

  /** 仅判断“整格对象选中”，文本选区完整覆盖内容不算 */
  public isSinglePlaceholderCellObjectSelected(): boolean {
    const info = this.getSinglePlaceholderTdInfo()
    if (!info) return false
    const cellSelection = this.draw.getRange().getCellSelection()
    return !!(
      cellSelection &&
      cellSelection.tableId === info.tableId &&
      cellSelection.startTrIndex === info.trIndex &&
      cellSelection.startTdIndex === info.tdIndex &&
      cellSelection.endTrIndex === info.trIndex &&
      cellSelection.endTdIndex === info.tdIndex
    )
  }

  /** 当前选区是否完整覆盖“单占位符单元格”的全部内容 */
  public isSinglePlaceholderCellAllSelected(): boolean {
    const info = this.getSinglePlaceholderTdInfo()
    if (!info) {
      console.log('[pasteDebug] allSelected ' + JSON.stringify({
        result: false,
        reason: 'noInfo'
      }))
      return false
    }
    const cellSelection = this.draw.getRange().getCellSelection()
    if (
      cellSelection &&
      cellSelection.tableId === info.tableId &&
      cellSelection.startTrIndex === info.trIndex &&
      cellSelection.startTdIndex === info.tdIndex &&
      cellSelection.endTrIndex === info.trIndex &&
      cellSelection.endTdIndex === info.tdIndex
    ) {
      console.log('[pasteDebug] allSelected ' + JSON.stringify({
        result: true,
        reason: 'cellSelection',
        info
      }))
      return true
    }
    const range = this.draw.getRange().getRange()
    // 鼠标在单元格内拖拽选区时 setRange 未带表格上下文，此时仅校验局部索引；
    // 通过 API 或 Ctrl+A 设置的选区带表格上下文，需同时校验 tableId 与 td/tr 索引，
    // 避免同一表格内其它单元格的局部索引区间误命中。
    if (range.tableId !== undefined) {
      if (
        range.tableId !== info.tableId ||
        (range.startTdIndex !== undefined &&
          range.startTdIndex !== info.tdIndex) ||
        (range.endTdIndex !== undefined && range.endTdIndex !== info.tdIndex) ||
        (range.startTrIndex !== undefined &&
          range.startTrIndex !== info.trIndex) ||
        (range.endTrIndex !== undefined && range.endTrIndex !== info.trIndex)
      ) {
        console.log('[pasteDebug] allSelected ' + JSON.stringify({
          result: false,
          reason: 'contextMismatch',
          info,
          range: {
            startIndex: range.startIndex,
            endIndex: range.endIndex,
            tableId: range.tableId,
            startTdIndex: range.startTdIndex,
            endTdIndex: range.endTdIndex,
            startTrIndex: range.startTrIndex,
            endTrIndex: range.endTrIndex
          }
        }))
        return false
      }
    }
    // 全选现在只覆盖文字内容（不含 PREFIX/POSTFIX），判定时同样以文字
    // 区间为准；老调用方可能没有 content 字段，回退到整格索引保持兼容。
    const contentStartIndex = info.contentStartIndex ?? info.startIndex
    const contentEndIndex = info.contentEndIndex ?? info.endIndex
    const result =
      range.startIndex >= 0 &&
      range.startIndex <= contentStartIndex &&
      // 只有恰好覆盖到最后一个 VALUE 才算整格内容全选；
      // 拖拽多带到 POSTFIX/后置零宽时不拦截，交给选区收缩处理。
      range.endIndex === contentEndIndex
    console.log('[pasteDebug] allSelected ' + JSON.stringify({
      result,
      reason: 'range',
      info,
      range: {
        startIndex: range.startIndex,
        endIndex: range.endIndex,
        tableId: range.tableId
      }
    }))
    return result
  }

  // ============ 需求 4/5：按 placeholder 查找并替换控件值 ============
  /** 解析图片原始宽高比，用于单元格内图片自适应 */
  private _loadImageSize(
    src: string
  ): Promise<{ width: number; height: number }> {
    return new Promise(resolve => {
      const img = new Image()
      img.onload = () =>
        resolve({ width: img.naturalWidth, height: img.naturalHeight })
      img.onerror = () => resolve({ width: 1, height: 1 })
      img.src = src
    })
  }

  /** 在全部表格中查找 value 等于给定 elementList 的单元格，返回其宽度（含内边距） */
  private _findCellWidth(elementList: IElement[]): {
    width: number
    alone: boolean
  } | null {
    let found: { width: number; alone: boolean } | null = null
    const scan = (list: IElement[]) => {
      if (found) return
      for (const el of list) {
        if (el.type === ElementType.TABLE) {
          for (const tr of el.trList!) {
            for (const td of tr.tdList) {
              if (td.value === elementList) {
                // 独占判定：单元格内只含这一个控件（按 controlId 去重），
                // 而非“仅一个元素带 .control”（控件由 prefix/value/postfix
                // 等多个组件组成，每个都带 .control，会让原判定恒为 false）。
                const controlIds = new Set(
                  td.value
                    .filter(e => e.control && e.controlId)
                    .map(e => e.controlId)
                )
                found = {
                  width: td.width ?? 0,
                  alone: controlIds.size === 1
                }
                return
              }
              scan(td.value)
            }
          }
        }
      }
    }
    scan(this.draw.getHeaderElementList())
    scan(this.draw.getOriginalMainElementList())
    scan(this.draw.getFooterElementList())
    return found
  }

  public async replaceControlValue(
    payload: IReplaceControlValueOption
  ): Promise<IReplaceControlResult> {
    const { name, values = [], value, valueType = 'VALUE', count } = payload
    const matched: {
      controlId: string
      elementList: IElement[]
    }[] = []
    const collect = (elementList: IElement[]) => {
      for (let i = 0; i < elementList.length; i++) {
        const element = elementList[i]
        if (element.type === ElementType.TABLE) {
          for (const tr of element.trList!) {
            for (const td of tr.tdList) collect(td.value)
          }
          continue
        }
        const control = element.control
        if (!control) continue
        if (control.placeholder === name) {
          matched.push({ controlId: element.controlId!, elementList })
          // 跳过同控件其余元素
          let j = i
          while (
            j < elementList.length &&
            elementList[j].controlId === element.controlId
          )
            j++
          i = j - 1
        }
      }
    }
    collect(this.draw.getHeaderElementList())
    collect(this.draw.getOriginalMainElementList())
    collect(this.draw.getFooterElementList())

    let written = 0
    if (!matched.length) return { matched: 0, written: 0 }

    for (const m of matched) {
      let valueElements: IElement[]
      if (valueType === 'IMAGE') {
        const cell = this._findCellWidth(m.elementList)
        const isInCell = !!cell && cell.alone && cell.width > 0
        const cellInnerWidth = isInCell ? cell!.width - 10 : 0 // 默认 tdPadding 左右合计
        // 收集图片源：value 作为单图；values 中 isImage 的项
        const images: IReplaceControlValueItem[] = []
        if (value) images.push({ value })
        for (const v of values) if (v.isImage) images.push(v)
        const elements: IElement[] = []
        for (const img of images) {
          const src = img.value
          const { width: natW, height: natH } = await this._loadImageSize(src)
          const ratio = natH / natW || 1
          let w: number
          let h: number
          const setW = img.width
          const setH = img.height
          if (isInCell) {
            // 需求 5.1
            if (count && count > 0) {
              w = Math.floor(cellInnerWidth / count)
              h = Math.round(w * ratio)
            } else if (setW && setH) {
              if (setW > cellInnerWidth) {
                w = cellInnerWidth
                h = Math.round(setH * (cellInnerWidth / setW))
              } else {
                w = setW
                h = setH
              }
            } else if (setW && !setH) {
              w = Math.min(setW, cellInnerWidth)
              h = Math.round(w * ratio)
            } else if (!setW && setH) {
              h = setH
              w = natW ? Math.round(setH / ratio) : cellInnerWidth
              if (w > cellInnerWidth) {
                w = cellInnerWidth
                h = Math.round(w * ratio)
              }
            } else {
              w = cellInnerWidth
              h = Math.round(w * ratio)
            }
          } else {
            // 需求 5.2：不在单元格内，按给定/原图
            if (setW && setH) {
              w = setW
              h = setH
            } else if (setW && !setH) {
              w = setW
              h = Math.round(setW * ratio)
            } else if (!setW && setH) {
              h = setH
              w = natW ? Math.round(setH / ratio) : natW
            } else {
              w = natW
              h = natH
            }
          }
          // 需求 5.6：仅对“宽度由单元格派生（未显式指定宽）”的单元格图片开启
          // isScaling，按容器实时重算、保持相对比例；显式固定宽高的图片保持
          // isScaling=false，走 element.width*scale 的等比缩放，相对尺寸不变。
          const widthAuto = isInCell && !setW
          const scaleRatio = isInCell ? (count && count > 0 ? 1 / count : 1) : 1
          elements.push({
            type: ElementType.IMAGE,
            value: src,
            width: Math.max(1, Math.round(w)),
            height: Math.max(1, Math.round(h)),
            isWidthAuto: !setW,
            isScaling: widthAuto,
            imgScaleRatio: widthAuto ? scaleRatio : undefined
          } as IElement)
        }
        valueElements = elements
      } else {
        // 需求 4 VALUE 逻辑：value 优先，否则拼接 values 中 VALUE 类型
        let text = value ?? ''
        if (!text && values.length) {
          text = values
            .filter(v => !v.isImage)
            .map(v => v.value)
            .join('')
        }
        valueElements = text ? [{ value: text }] : []
      }
      this.setValueListById([{ id: m.controlId, value: valueElements }])
      written++
    }
    return { matched: matched.length, written }
  }

  public setExtensionListById(payload: ISetControlExtensionOption[]) {
    if (!payload.length) return
    const setExtension = (elementList: IElement[]) => {
      let i = 0
      while (i < elementList.length) {
        const element = elementList[i]
        i++
        // 表格下钻处理
        if (element.type === ElementType.TABLE) {
          const trList = element.trList!
          for (let r = 0; r < trList.length; r++) {
            const tr = trList[r]
            for (let d = 0; d < tr.tdList.length; d++) {
              const td = tr.tdList[d]
              setExtension(td.value)
            }
          }
        }
        if (!element.control) continue
        // 获取设置值优先id、conceptId、areaId并于groupId组合设置
        const payloadItem = payload.find(
          p =>
            (!p.groupId || p.groupId === element.control?.groupId) &&
            ((p.id && element.controlId === p.id) ||
              (p.conceptId && element.control!.conceptId === p.conceptId) ||
              (p.areaId && element.areaId === p.areaId))
        )
        if (!payloadItem) continue
        const { extension } = payloadItem
        // 设置值
        this.setControlProperties(
          {
            extension
          },
          {
            elementList,
            range: { startIndex: i, endIndex: i }
          }
        )
        // 修改后控件结束索引
        let newEndIndex = i
        while (newEndIndex < elementList.length) {
          const nextElement = elementList[newEndIndex]
          if (nextElement.controlId !== element.controlId) break
          newEndIndex++
        }
        i = newEndIndex
      }
    }
    const data = [
      this.draw.getHeaderElementList(),
      this.draw.getOriginalMainElementList(),
      this.draw.getFooterElementList()
    ]
    for (const elementList of data) {
      setExtension(elementList)
    }
  }

  public setPropertiesListById(
    payload: ISetControlProperties[],
    options: { isSilent?: boolean } = {}
  ) {
    if (!payload.length) return
    let isExistUpdate = false
    let isExistSubmitHistory = false
    const setProperties = (elementList: IElement[]) => {
      let i = 0
      while (i < elementList.length) {
        const element = elementList[i]
        i++
        if (element.type === ElementType.TABLE) {
          const trList = element.trList!
          for (let r = 0; r < trList.length; r++) {
            const tr = trList[r]
            for (let d = 0; d < tr.tdList.length; d++) {
              const td = tr.tdList[d]
              setProperties(td.value)
            }
          }
        }
        if (!element.control) continue
        // 获取设置值优先id、conceptId、areaId并于groupId组合设置
        const payloadItem = payload.find(
          p =>
            (!p.groupId || p.groupId === element.control?.groupId) &&
            ((p.id && element.controlId === p.id) ||
              (p.conceptId && element.control!.conceptId === p.conceptId) ||
              (p.areaId && element.areaId === p.areaId))
        )
        if (!payloadItem) continue
        const { properties, isSubmitHistory = true } = payloadItem
        isExistUpdate = true
        if (isSubmitHistory) {
          isExistSubmitHistory = true
        }
        // 设置属性
        this.setControlProperties(
          {
            ...element.control,
            ...properties,
            value: element.control.value
          },
          {
            elementList,
            range: { startIndex: i, endIndex: i }
          }
        )
        // 控件默认样式
        CONTROL_STYLE_ATTR.forEach(key => {
          const controlStyleProperty = properties[key]
          if (controlStyleProperty) {
            Reflect.set(element, key, controlStyleProperty)
          }
        })
        // 修改后控件结束索引
        let newEndIndex = i
        while (newEndIndex < elementList.length) {
          const nextElement = elementList[newEndIndex]
          if (nextElement.controlId !== element.controlId) break
          newEndIndex++
        }
        i = newEndIndex
      }
    }
    // 页眉页脚正文启动搜索
    const pageComponentData: IEditorData = {
      header: this.draw.getHeaderElementList(),
      main: this.draw.getOriginalMainElementList(),
      footer: this.draw.getFooterElementList()
    }
    for (const key in pageComponentData) {
      const elementList =
        pageComponentData[<keyof Omit<IEditorData, 'graffiti'>>key]!
      setProperties(elementList)
    }
    if (!isExistUpdate || options.isSilent) return
    // 强制更新
    for (const key in pageComponentData) {
      const pageComponentKey = <keyof Omit<IEditorData, 'graffiti'>>key
      const elementList = zipElementList(pageComponentData[pageComponentKey]!, {
        isClassifyArea: true,
        extraPickAttrs: ['id']
      })
      pageComponentData[pageComponentKey] = elementList
      formatElementList(elementList, {
        editorOptions: this.options,
        isForceCompensation: true
      })
    }
    this.draw.setEditorData(pageComponentData)
    // 不保存历史时需清空之前记录，避免还原
    if (!isExistSubmitHistory) {
      this.draw.getHistoryManager().recovery()
    }
    this.draw.render({
      isSubmitHistory: isExistSubmitHistory,
      isSetCursor: false
    })
  }

  public getList(): IElement[] {
    const controlElementList: IElement[] = []
    function getControlElementList(elementList: IElement[]) {
      for (let e = 0; e < elementList.length; e++) {
        const element = elementList[e]
        if (element.type === ElementType.TABLE) {
          const trList = element.trList!
          for (let r = 0; r < trList.length; r++) {
            const tr = trList[r]
            for (let d = 0; d < tr.tdList.length; d++) {
              const td = tr.tdList[d]
              const tdElement = td.value
              getControlElementList(tdElement)
            }
          }
        }
        if (element.controlId && !isElementTraceDeleted(element)) {
          // 移除控件所在标题及列表上下文信息
          const controlElement = omitObject(element, [
            ...TITLE_CONTEXT_ATTR,
            ...LIST_CONTEXT_ATTR
          ])
          controlElementList.push(controlElement)
        }
      }
    }
    const data = [
      this.draw.getHeader().getElementList(),
      this.draw.getOriginalMainElementList(),
      this.draw.getFooter().getElementList()
    ]
    for (const elementList of data) {
      getControlElementList(elementList)
    }
    return zipElementList(controlElementList, {
      extraPickAttrs: ['controlId']
    })
  }

  public recordBorderInfo(x: number, y: number, width: number, height: number) {
    this.controlBorder.recordBorderInfo(x, y, width, height)
  }

  public drawBorder(ctx: IRenderContext) {
    this.controlBorder.render(ctx)
  }

  public getPreControlContext(): INextControlContext | null {
    if (!this.activeControl) return null
    const position = this.draw.getPosition()
    const positionContext = position.getPositionContext()
    if (!positionContext) return null
    const controlElement = this.activeControl.getElement()
    // 获取上一个控件上下文本信息
    function getPreContext(
      elementList: IElement[],
      start: number
    ): INextControlContext | null {
      for (let e = start; e > 0; e--) {
        const element = elementList[e]
        // 表格元素
        if (element.type === ElementType.TABLE) {
          const trList = element.trList || []
          for (let r = trList.length - 1; r >= 0; r--) {
            const tr = trList[r]
            const tdList = tr.tdList
            for (let d = tdList.length - 1; d >= 0; d--) {
              const td = tdList[d]
              const context = getPreContext(td.value, td.value.length - 1)
              if (context) {
                return {
                  positionContext: {
                    isTable: true,
                    index: e,
                    trIndex: r,
                    tdIndex: d,
                    tdId: td.id,
                    trId: tr.id,
                    tableId: element.id
                  },
                  nextIndex: context.nextIndex
                }
              }
            }
          }
        }
        if (
          !element.controlId ||
          element.controlId === controlElement.controlId
        ) {
          continue
        }
        // 找到尾部第一个非占位符元素
        let nextIndex = e
        while (nextIndex > 0) {
          const nextElement = elementList[nextIndex]
          if (
            nextElement.controlComponent === ControlComponent.VALUE ||
            nextElement.controlComponent === ControlComponent.PREFIX ||
            nextElement.controlComponent === ControlComponent.PRE_TEXT
          ) {
            break
          }
          nextIndex--
        }
        return {
          positionContext: {
            isTable: false
          },
          nextIndex
        }
      }
      return null
    }
    // 当前上下文控件信息
    const { startIndex } = this.range.getRange()
    const elementList = this.getElementList()
    const context = getPreContext(elementList, startIndex)
    if (context) {
      return {
        positionContext: positionContext.isTable
          ? positionContext
          : context.positionContext,
        nextIndex: context.nextIndex
      }
    }
    // 控件在单元内时继续循环
    if (controlElement.tableId) {
      const originalElementList = this.draw.getOriginalElementList()
      const { index, trIndex, tdIndex } = positionContext
      const trList = originalElementList[index!].trList!
      for (let r = trIndex!; r >= 0; r--) {
        const tr = trList[r]
        const tdList = tr.tdList
        for (let d = tdList.length - 1; d >= 0; d--) {
          if (trIndex === r && d >= tdIndex!) continue
          const td = tdList[d]
          const context = getPreContext(td.value, td.value.length - 1)
          if (context) {
            return {
              positionContext: {
                isTable: true,
                index: positionContext.index,
                trIndex: r,
                tdIndex: d,
                tdId: td.id,
                trId: tr.id,
                tableId: controlElement.tableId
              },
              nextIndex: context.nextIndex
            }
          }
        }
      }
      // 跳出表格继续循环
      const context = getPreContext(originalElementList, index! - 1)
      if (context) {
        return {
          positionContext: {
            isTable: false
          },
          nextIndex: context.nextIndex
        }
      }
    }
    return null
  }

  public getNextControlContext(): INextControlContext | null {
    if (!this.activeControl) return null
    const position = this.draw.getPosition()
    const positionContext = position.getPositionContext()
    if (!positionContext) return null
    const controlElement = this.activeControl.getElement()
    // 获取下一个控件上下文本信息
    function getNextContext(
      elementList: IElement[],
      start: number
    ): INextControlContext | null {
      for (let e = start; e < elementList.length; e++) {
        const element = elementList[e]
        // 表格元素
        if (element.type === ElementType.TABLE) {
          const trList = element.trList || []
          for (let r = 0; r < trList.length; r++) {
            const tr = trList[r]
            const tdList = tr.tdList
            for (let d = 0; d < tdList.length; d++) {
              const td = tdList[d]
              const context = getNextContext(td.value!, 0)
              if (context) {
                return {
                  positionContext: {
                    isTable: true,
                    index: e,
                    trIndex: r,
                    tdIndex: d,
                    tdId: td.id,
                    trId: tr.id,
                    tableId: element.id
                  },
                  nextIndex: context.nextIndex
                }
              }
            }
          }
        }
        if (
          !element.controlId ||
          element.controlId === controlElement.controlId ||
          elementList[e + 1]?.controlComponent === ControlComponent.PREFIX ||
          elementList[e + 1]?.controlComponent === ControlComponent.PRE_TEXT
        ) {
          continue
        }
        return {
          positionContext: {
            isTable: false
          },
          nextIndex: e
        }
      }
      return null
    }
    // 当前上下文控件信息
    const { endIndex } = this.range.getRange()
    const elementList = this.getElementList()
    const context = getNextContext(elementList, endIndex)
    if (context) {
      return {
        positionContext: positionContext.isTable
          ? positionContext
          : context.positionContext,
        nextIndex: context.nextIndex
      }
    }
    // 控件在单元内时继续循环
    if (controlElement.tableId) {
      const originalElementList = this.draw.getOriginalElementList()
      const { index, trIndex, tdIndex } = positionContext
      const trList = originalElementList[index!].trList!
      for (let r = trIndex!; r < trList.length; r++) {
        const tr = trList[r]
        const tdList = tr.tdList
        for (let d = 0; d < tdList.length; d++) {
          if (trIndex === r && d <= tdIndex!) continue
          const td = tdList[d]
          const context = getNextContext(td.value, 0)
          if (context) {
            return {
              positionContext: {
                isTable: true,
                index: positionContext.index,
                trIndex: r,
                tdIndex: d,
                tdId: td.id,
                trId: tr.id,
                tableId: controlElement.tableId
              },
              nextIndex: context.nextIndex
            }
          }
        }
      }
      // 跳出表格继续循环
      const context = getNextContext(originalElementList, index! + 1)
      if (context) {
        return {
          positionContext: {
            isTable: false
          },
          nextIndex: context.nextIndex
        }
      }
    }
    return null
  }

  public initNextControl(option: IInitNextControlOption = {}) {
    const { direction = MoveDirection.DOWN } = option
    let context: INextControlContext | null = null
    if (direction === MoveDirection.UP) {
      context = this.getPreControlContext()
    } else {
      context = this.getNextControlContext()
    }
    if (!context) return
    const { nextIndex, positionContext } = context
    const position = this.draw.getPosition()
    // 设置上下文
    position.setPositionContext(positionContext)
    this.draw.getRange().replaceRange({
      startIndex: nextIndex,
      endIndex: nextIndex
    })
    // 重新渲染并定位
    this.draw.render({
      curIndex: nextIndex,
      isCompute: false,
      isSetCursor: true,
      isSubmitHistory: false
    })
  }

  public setMinWidthControlInfo(option: ISetControlRowFlexOption) {
    const { row, rowElement, controlRealWidth, availableWidth } = option
    if (!rowElement.control?.minWidth) return
    const { scale } = this.options
    const controlMinWidth = rowElement.control.minWidth * scale
    // 设置首字符偏移量：如果控件内设置对齐方式&&存在设置最小宽度
    let controlFirstElement: IRowElement | null = null
    if (
      rowElement.control?.minWidth &&
      (rowElement.control?.rowFlex === RowFlex.CENTER ||
        rowElement.control?.rowFlex === RowFlex.RIGHT)
    ) {
      // 计算当前控件内容宽度是否超出最小宽度设置
      let controlContentWidth = rowElement.metrics.width
      let controlElementIndex = row.elementList.length - 1
      while (controlElementIndex >= 0) {
        const controlRowElement = row.elementList[controlElementIndex]
        controlContentWidth += controlRowElement.metrics.width
        // 找到首字符结束循环
        if (
          row.elementList[controlElementIndex - 1]?.controlComponent ===
          ControlComponent.PREFIX
        ) {
          controlFirstElement = controlRowElement
          break
        }
        controlElementIndex--
      }
      // 计算首字符偏移量
      if (controlFirstElement) {
        if (controlContentWidth < controlMinWidth) {
          if (rowElement.control.rowFlex === RowFlex.CENTER) {
            controlFirstElement.left =
              (controlMinWidth - controlContentWidth) / 2
          } else if (rowElement.control.rowFlex === RowFlex.RIGHT) {
            // 最小宽度 - 实际宽度 - 后缀元素宽度
            controlFirstElement.left =
              controlMinWidth - controlContentWidth - rowElement.metrics.width
          }
        }
      }
    }
    // 设置后缀偏移量：消费小于实际最小宽度
    const extraWidth = controlMinWidth - controlRealWidth
    if (extraWidth > 0) {
      const controlFirstElementLeft = controlFirstElement?.left || 0
      // 超出行宽时截断
      const rowRemainingWidth =
        availableWidth - row.width - rowElement.metrics.width
      const left = Math.min(rowRemainingWidth, extraWidth)
      // 后缀偏移量需减去首字符的偏移量，避免重复偏移
      rowElement.left = left - controlFirstElementLeft
      row.width += left - controlFirstElementLeft
    }
  }
}
