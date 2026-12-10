import { NBSP, WRAP, ZERO } from '../../dataset/constant/Common'
import {
  AREA_CONTEXT_ATTR,
  EDITOR_ELEMENT_PARAGRAPH_STYLE_ATTR,
  EDITOR_ELEMENT_STYLE_ATTR,
  EDITOR_ROW_ATTR,
  LIST_CONTEXT_ATTR,
  TABLE_CONTEXT_ATTR
} from '../../dataset/constant/Element'
import {
  titleOrderNumberMapping,
  titleSizeMapping
} from '../../dataset/constant/Title'
import { defaultWatermarkOption } from '../../dataset/constant/Watermark'
import {
  ImageDisplay,
  LocationPosition,
  SurroundPosition
} from '../../dataset/enum/Common'
import { ControlComponent, ControlType } from '../../dataset/enum/Control'
import {
  BackendType,
  EditorMode,
  EditorZone,
  PageLayout,
  PageMode,
  PaperDirection
} from '../../dataset/enum/Editor'
import { ElementType } from '../../dataset/enum/Element'
import { buildChildTableElement } from '../draw/particle/table/childTable'
import type {
  ITd,
  ISetCellConfigPayload,
  ITableCellInfo
} from '../../interface/table/Td'
import { EventBus } from '../event/eventbus/EventBus'
import type { EventBusMap } from '../../interface/EventBus'
import { ElementStyleKey } from '../../dataset/enum/ElementStyle'
import { ListStyle, ListType } from '../../dataset/enum/List'
import { MoveDirection } from '../../dataset/enum/Observer'
import { RowFlex } from '../../dataset/enum/Row'
import { TextDirection } from '../../dataset/enum/TextDirection'
import { getVisualRangeRects } from '../bidi/resolver/BidiGeometry'
import { getBidiCaretX } from '../bidi/resolver/BidiCaret'
import {
  TableBorder,
  TableDisplay,
  TdBorder,
  TdSlash
} from '../../dataset/enum/table/Table'
import { TitleLevel } from '../../dataset/enum/Title'
import { VerticalAlign } from '../../dataset/enum/VerticalAlign'
import { ICatalog } from '../../interface/Catalog'
import { DeepRequired } from '../../interface/Common'
import { IComparePayload } from '../../interface/Compare'
import {
  IControl,
  IControlValidateResult,
  IControlPlaceholderValue,
  IGetControlValueOption,
  IGetControlValueResult,
  ILocationControlOption,
  IReplaceControlResult,
  IReplaceControlValueOption,
  IRemoveControlOption,
  RuleContext,
  ISetControlExtensionOption,
  ISetControlHighlightOption,
  ISetControlProperties,
  ISetControlValueOption,
  IValidateOption
} from '../../interface/Control'
import {
  IAppendElementListOption,
  IDrawImagePayload,
  IDrawOption,
  IForceUpdateOption,
  IGetImageOption,
  IGetValueOption,
  IPainterOption
} from '../../interface/Draw'
import {
  IEditorData,
  IEditorHTML,
  IEditorOption,
  IEditorResult,
  IEditorText,
  IFocusOption,
  IPlaceholderStyleSyncTarget,
  ISetValueOption,
  IUpdateOption
} from '../../interface/Editor'
import { IColumnOption } from '../../interface/Column'
import type {
  IConditionBlock,
  IConditionController,
  IConditionRule,
  IConditionStyle
} from '../../interface/Condition'
import {
  IDeleteElementByIdOption,
  IElement,
  IElementPosition,
  IElementStyle,
  IGetElementByIdOption,
  IImageCaption,
  IImageCrop,
  IInsertElementListOption,
  ITabStop,
  IUpdateElementByIdOption
} from '../../interface/Element'
import {
  ICopyOption,
  IPasteOption,
  IPositionContextByEventOption,
  IPositionContextByEventResult,
  ITableInfoByEvent
} from '../../interface/Event'
import { IMargin } from '../../interface/Margin'
import { ILocationPosition, IPositionContext } from '../../interface/Position'
import {
  IGetSurroundElementListOption,
  IRange,
  RangeContext,
  RangeRect
} from '../../interface/Range'
import {
  IReplaceOption,
  ISearchOption,
  ISearchResultContext
} from '../../interface/Search'
import type { ISpellcheckRange } from '../../interface/Spellcheck'
import { ITextDecoration } from '../../interface/Text'
import { IInsertTableOption } from '../../interface/table/Table'
import {
  IGetTitleValueOption,
  IGetTitleValueResult
} from '../../interface/Title'
import { IWatermark } from '../../interface/Watermark'
import {
  cloneProperty,
  deepClone,
  downloadFile,
  findScrollContainer,
  getUUID,
  isNumber,
  isObjectEqual
} from '../../utils'
import { getParagraphNo } from '../../utils/paragraph'
import {
  createDomFromElementList,
  formatElementContext,
  formatElementList,
  isTextLikeElement,
  pickElementAttr,
  getElementListByHTML,
  getTextFromElementList,
  getElementListText,
  getNonDeletedElementList,
  getNonTraceElementList,
  isElementTraceDeleted,
  zipElementList,
  getAnchorElement,
  pickSurroundElementList,
  visitElementTree
} from '../../utils/element'
import { mergeOption } from '../../utils/option'
import {
  collectControlContentElements,
  findPlaceholderStyleRule,
  getPlaceholderControlProperties,
  getPlaceholderTextStyle,
  getPlaceholderTextStyleProperties
} from '../../utils/placeholderStyleSync'
import { print, printSvg } from '../../utils/print'
import {
  buildPdfDocument,
  buildPdfFromSvg,
  pdfToBase64,
  pdfToBlob
} from '../../utils/pdf'
import type { jsPDF } from 'jspdf'
import { compareElementList } from '../../utils/diff'
import { getTableVisualLeftTop } from '../../utils/table'
import { Control } from '../draw/control/Control'
import { Draw } from '../draw/Draw'
import { INavigateInfo, Search } from '../draw/interactive/Search'
import { TableOperate } from '../draw/particle/table/TableOperate'
import { CanvasEvent } from '../event/CanvasEvent'
import { pasteByApi } from '../event/handlers/paste'
import { getPagePointer } from '../event/pagePointer'
import { HistoryManager } from '../history/HistoryManager'
import { I18n } from '../i18n/I18n'
import { Position } from '../position/Position'
import { RangeManager } from '../range/RangeManager'
import { WorkerManager } from '../worker/WorkerManager'
import { Zone } from '../zone/Zone'
import {
  IGetAreaValueOption,
  IGetAreaValueResult,
  IInsertAreaOption,
  ILocationAreaOption,
  IDeleteAreaOption,
  ISetAreaPropertiesOption,
  ISetAreaValueOption
} from '../../interface/Area'
import { IAreaBadge, IBadge } from '../../interface/Badge'
import { IRichtextOption } from '../../interface/Command'
import { WatermarkType } from '../../dataset/enum/Watermark'
import { IPrintOption } from '@/editor/interface/Print'
import {
  IGetFootnoteValueOption,
  IInsertFootnoteOption,
  ILocationFootnoteOption,
  ISetFootnoteValueOption
} from '../../interface/Footnote'
import {
  IGetTextBoxValueOption,
  IInsertTextBoxOption,
  ILocationTextBoxOption,
  ISetTextBoxPropertiesOption,
  ISetTextBoxValueOption
} from '../../interface/TextBox'

export class CommandAdapt {
  private draw: Draw
  private range: RangeManager
  private position: Position
  private historyManager: HistoryManager
  private canvasEvent: CanvasEvent
  private options: DeepRequired<IEditorOption>
  private control: Control
  private workerManager: WorkerManager
  private searchManager: Search
  private i18n: I18n
  private zone: Zone
  private tableOperate: TableOperate

  constructor(draw: Draw) {
    this.draw = draw
    this.range = draw.getRange()
    this.position = draw.getPosition()
    this.historyManager = draw.getHistoryManager()
    this.canvasEvent = draw.getCanvasEvent()
    this.options = draw.getOptions()
    this.control = draw.getControl()
    this.workerManager = draw.getWorkerManager()
    this.searchManager = draw.getSearch()
    this.i18n = draw.getI18n()
    this.zone = draw.getZone()
    this.tableOperate = draw.getTableOperate()
  }

  public mode(payload: EditorMode) {
    const prev = this.draw.getMode()
    this.draw.setMode(payload)
    // 模式切换：重建所有 hasChild 单元格的渲染内容（8.4.2/8.4.3）
    if (prev !== payload) {
      this._rebuildAllChildTds()
      this.draw.render()
    }
  }

  /** 遍历全部区域表格，重建 hasChild 单元格内容（模式切换时调用） */
  private _rebuildAllChildTds(): void {
    const zones: IElement[][] = [
      this.draw.getHeaderElementList(),
      this.draw.getOriginalMainElementList(),
      this.draw.getFooterElementList()
    ]
    for (const zone of zones) {
      for (const el of zone) {
        if (el.type === ElementType.TABLE && el.trList) {
          for (const tr of el.trList) {
            for (const td of tr.tdList) {
              if (td.hasChild) this._rebuildTdValue(td)
            }
          }
        }
      }
    }
  }

  public async cut() {
    const isDisabled = this.draw.isReadonly() || this.draw.isDisabled()
    if (isDisabled) return
    await this.canvasEvent.cut()
  }

  public async copy(payload?: ICopyOption) {
    await this.canvasEvent.copy(payload)
  }

  public paste(payload?: IPasteOption, pasteData?: string) {
    const isDisabled = this.draw.isReadonly() || this.draw.isDisabled()
    if (isDisabled) return
    pasteByApi(this.canvasEvent, payload, pasteData)
  }

  // 无 Clipboard API 时，通过粘贴命令触发原生 paste 事件读取系统剪贴板
  public pasteByCommand() {
    const isDisabled = this.draw.isReadonly() || this.draw.isDisabled()
    if (isDisabled) return
    const agentDom = this.draw.getCursor().getAgentDom()
    agentDom.focus()
    const beforeValue = agentDom.value
    const doc = document as any
    let isPasted = false
    if (typeof doc.execute === 'function') {
      const result = doc.execute('paste')
      if (typeof result === 'string' && result) {
        this.canvasEvent.input(result)
        return
      }
      isPasted = result !== false
    } else {
      isPasted = document.execCommand('paste')
    }
    // 粘贴命令可能直接把文本写进代理 textarea 而不派发带 clipboardData 的 paste 事件
    const pastedText = agentDom.value.slice(beforeValue.length)
    if (pastedText) {
      agentDom.value = ''
      this.canvasEvent.input(pastedText)
      return
    }
    if (!isPasted) {
      pasteByApi(this.canvasEvent)
    }
  }

  public selectAll() {
    this.canvasEvent.selectAll()
  }

  public backspace() {
    if (this.draw.isReadonly()) return
    const elementList = this.draw.getElementList()
    const { startIndex, endIndex } = this.range.getRange()
    const isCollapsed = startIndex === endIndex
    // 首字符禁止删除
    if (
      isCollapsed &&
      elementList[startIndex].value === ZERO &&
      startIndex === 0
    ) {
      return
    }
    if (!isCollapsed) {
      this.draw.deleteElementList(
        elementList,
        startIndex + 1,
        endIndex - startIndex
      )
    } else {
      this.draw.deleteElementList(elementList, startIndex, 1)
    }
    const curIndex = isCollapsed ? startIndex - 1 : startIndex
    this.range.setRange(curIndex, curIndex)
    this.draw.render({ curIndex })
  }

  public setRange(
    startIndex: number,
    endIndex: number,
    tableId?: string,
    startTdIndex?: number,
    endTdIndex?: number,
    startTrIndex?: number,
    endTrIndex?: number
  ) {
    if (startIndex < 0 || endIndex < 0 || endIndex < startIndex) return
    this.range.setRange(
      startIndex,
      endIndex,
      tableId,
      startTdIndex,
      endTdIndex,
      startTrIndex,
      endTrIndex
    )
    const isCollapsed = startIndex === endIndex
    this.draw.render({
      curIndex: isCollapsed ? startIndex : undefined,
      isCompute: false,
      isSubmitHistory: false,
      isSetCursor: isCollapsed
    })
  }

  public replaceRange(range: IRange) {
    this.setRange(
      range.startIndex,
      range.endIndex,
      range.tableId,
      range.startTdIndex,
      range.endTdIndex,
      range.startTrIndex,
      range.endTrIndex
    )
  }

  public setPositionContext(range: IRange) {
    const { tableId, startTrIndex, startTdIndex } = range
    const elementList = this.draw.getOriginalElementList()
    if (tableId) {
      const tableElementIndex = elementList.findIndex(el => el.id === tableId)
      if (!~tableElementIndex) return
      const tableElement = elementList[tableElementIndex]
      const tr = tableElement.trList![startTrIndex!]
      const td = tr.tdList[startTdIndex!]
      this.position.setPositionContext({
        isTable: true,
        index: tableElementIndex,
        trIndex: startTrIndex,
        tdIndex: startTdIndex,
        tdId: td.id,
        trId: tr.id,
        tableId
      })
    } else {
      this.position.setPositionContext({
        isTable: false
      })
    }
  }

  public forceUpdate(options?: IForceUpdateOption) {
    const { isSubmitHistory = false } = options || {}
    this.range.clearRange()
    this.draw.render({
      isSubmitHistory,
      isSetCursor: false
    })
  }

  public blur() {
    this.range.clearRange()
    this.draw.getCursor().recoveryCursor()
  }

  public hideCursor() {
    this.draw.getCursor().recoveryCursor()
  }

  public undo() {
    const isReadonly = this.draw.isReadonly()
    if (isReadonly) return
    this.historyManager.undo()
  }

  public redo() {
    const isReadonly = this.draw.isReadonly()
    if (isReadonly) return
    this.historyManager.redo()
  }

  // 清空当前的可撤销/重做堆栈（需求：提供清空撤销栈接口）
  public clearHistory() {
    this.historyManager.recovery()
  }

  public painter(options: IPainterOption) {
    // 如果单击且已经有样式设置则取消设置
    if (!options.isDblclick && this.draw.getPainterStyle()) {
      this.canvasEvent.clearPainterStyle()
      return
    }
    const selection = this.range.getSelection()
    if (!selection) return
    const painterStyle: IElementStyle = {}
    selection.forEach(s => {
      const painterStyleKeys = [
        ...EDITOR_ELEMENT_STYLE_ATTR,
        ...EDITOR_ELEMENT_PARAGRAPH_STYLE_ATTR
      ]
      painterStyleKeys.forEach(p => {
        const key = p as keyof typeof ElementStyleKey
        if (painterStyle[key] === undefined) {
          Reflect.set(painterStyle, key, s[key])
        }
      })
    })
    this.draw.setPainterStyle(painterStyle, options)
  }

  public applyPainterStyle() {
    const isDisabled = this.draw.isReadonly() || this.draw.isDisabled()
    if (isDisabled) return
    this.canvasEvent.applyPainterStyle()
  }

  // 表单模式下，满足以下任一条件即允许施加字符格式：
  // 1) 选区落在同一控件内（允许 POSTFIX 锚点）；
  // 2) 选区完整包含至少一个控件（全选 / 包裹控件场景）。
  // 仅当不是“真正禁用”（禁用单元格 / 选区含禁用控件元素）时才放行，避免放宽表单模式约定。
  private isFormatAllowedInFormMode(): boolean {
    if (this.draw.getMode() !== EditorMode.FORM) return false
    const control = this.draw.getControl()
    return (
      control.getIsRangeWithinControlIgnorePostfix() ||
      control.isSelectionContainsFullControl()
    )
  }

  // 选中占位符文字设置字体/字号/行高时，始终把本次变更写入当前控件配置，
  // 保证导出 JSON 再导入（占位符字符会被重建）后仍保留样式；
  // 同时按配置把变更同步到当前控件全部文字及关联占位符。
  private syncPlaceholderTextStyle(
    selection: IElement[],
    changedTargets: IPlaceholderStyleSyncTarget[] = [
      'font',
      'size',
      'lineHeight'
    ]
  ) {
    const rules = this.options.placeholderStyleSync
    const placeholderElements = selection.filter(
      el =>
        !!el.controlId &&
        !!el.control?.placeholder &&
        (el.controlComponent === ControlComponent.PLACEHOLDER ||
          el.controlComponent === ControlComponent.VALUE)
    )
    if (!placeholderElements.length) return
    const control = this.draw.getControl()
    const elementLists = [
      this.draw.getHeaderElementList(),
      this.draw.getOriginalMainElementList(),
      this.draw.getFooterElementList()
    ]
    const updates = new Map<string, ISetControlProperties>()
    const appliedControls = new Set<string>()
    let isLayoutDirty = false
    for (const element of placeholderElements) {
      const id = element.controlId!
      if (appliedControls.has(id)) continue
      appliedControls.add(id)
      const rule = findPlaceholderStyleRule(
        rules,
        typeof element.control!.placeholder === 'string'
          ? element.control!.placeholder
          : getElementListText(element.control!.placeholder || [])
      )
      const currentElements = placeholderElements.filter(
        el => el.controlId === id
      )
      // 从刚刚被修改的字符读取样式；不能要求整段样式一致，
      // 否则局部选区修改时永远同步不到变更样式
      const style = getPlaceholderTextStyle(currentElements)
      const hasPlaceholderChar = currentElements.some(
        el => el.controlComponent === ControlComponent.PLACEHOLDER
      )
      if (hasPlaceholderChar || rule?.single) {
        // 当前控件自身记住本次变更；同步规则只决定额外扩散范围
        const persistProperties = getPlaceholderControlProperties(
          style,
          changedTargets
        )
        if (Object.keys(persistProperties).length) {
          updates.set(id, {
            id,
            properties: persistProperties,
            isSubmitHistory: false
          })
        }
      }
      if (!rule?.single) continue
      const singleTargets = rule.singleTargets ?? []
      const singleElementProperties = getPlaceholderTextStyleProperties(
        style,
        singleTargets
      )
      if (Object.keys(singleElementProperties).length) {
        const targetElements = collectControlContentElements(elementLists, [id])
        this.draw.setElementProperty(targetElements, singleElementProperties)
        // 选区样式命令已直接改过元素字段，setElementProperty 可能因值相同不再标脏；
        // 此处强制全量重算，避免表格单元格沿用旧行高/位置导致溢出与重叠
        isLayoutDirty = true
      }
      const singleControlProperties = getPlaceholderControlProperties(
        style,
        singleTargets
      )
      if (Object.keys(singleControlProperties).length) {
        const existingProperties = updates.get(id)?.properties ?? {}
        updates.set(id, {
          id,
          properties: { ...existingProperties, ...singleControlProperties },
          isSubmitHistory: false
        })
      }
      if (!rule.linked) continue
      const linkedTargets = rule.linkedTargets ?? []
      const linkedElementProperties = getPlaceholderTextStyleProperties(
        style,
        linkedTargets
      )
      const linkedControlProperties = getPlaceholderControlProperties(
        style,
        linkedTargets
      )
      const linkedIds = control
        .getControlIdsByPlaceholders(rule.placeholders)
        .filter(linkedId => linkedId !== id)
      if (linkedIds.length && Object.keys(linkedElementProperties).length) {
        this.draw.setElementProperty(
          collectControlContentElements(elementLists, linkedIds),
          linkedElementProperties
        )
        isLayoutDirty = true
      }
      if (Object.keys(linkedControlProperties).length) {
        for (const linkedId of linkedIds) {
          updates.set(linkedId, {
            id: linkedId,
            properties: { ...linkedControlProperties },
            isSubmitHistory: false
          })
        }
      }
    }
    if (isLayoutDirty) {
      this.draw.getIncrementalRowComputer().markFullDirty()
    }
    if (updates.size) {
      control.setPropertiesListById([...updates.values()], { isSilent: true })
    }
  }

  public format(options?: IRichtextOption) {
    const { isIgnoreDisabledRule = false } = options || {}
    const isReadonly = this.draw.isReadonly()
    const isDisabledDraw = this.draw.isDisabled()
    const isDisabled = !isIgnoreDisabledRule && (isReadonly || isDisabledDraw)
    if (isDisabled) {
      // 表单模式下，选区落在同一控件内（含 POSTFIX 锚点）允许字符格式化
      const allowByFormControl =
        this.draw.getMode() === EditorMode.FORM &&
        !isDisabledDraw &&
        this.isFormatAllowedInFormMode()
      if (!allowByFormControl) return
    }
    const selection = this.range.getSelectionElementList()
    // 选区设置或设置换行处样式
    let renderOption: IDrawOption = {}
    let changeElementList: IElement[] = []
    if (selection?.length) {
      changeElementList = selection
      renderOption = { isSetCursor: false }
    } else {
      const { endIndex } = this.range.getRange()
      if (!~endIndex) return
      const elementList = this.draw.getElementList()
      const enterElement = elementList[endIndex]
      if (enterElement?.value === ZERO) {
        changeElementList.push(enterElement)
        renderOption = { curIndex: endIndex }
      }
    }
    if (!changeElementList.length) return
    changeElementList.forEach(el => {
      EDITOR_ELEMENT_STYLE_ATTR.forEach(attr => {
        delete el[attr]
      })
    })
    this.draw.render(renderOption)
  }

  public font(payload: string, options?: IRichtextOption) {
    const { isIgnoreDisabledRule = false } = options || {}
    const isReadonly = this.draw.isReadonly()
    const isDisabledDraw = this.draw.isDisabled()
    const isDisabled = !isIgnoreDisabledRule && (isReadonly || isDisabledDraw)
    if (isDisabled) {
      // 表单模式下，选区落在同一控件内（含 POSTFIX 锚点）允许字符格式化
      const allowByFormControl =
        this.draw.getMode() === EditorMode.FORM &&
        !isDisabledDraw &&
        this.isFormatAllowedInFormMode()
      if (!allowByFormControl) return
    }
    const selection = this.range.getSelectionElementList()
    if (selection?.length) {
      selection.forEach(el => {
        el.font = payload
      })
      this.syncPlaceholderTextStyle(selection, ['font'])
      this.draw.render({ isSetCursor: false })
    } else {
      let isSubmitHistory = true
      const { endIndex } = this.range.getRange()
      if (!~endIndex) return
      const elementList = this.draw.getElementList()
      const enterElement = elementList[endIndex]
      this.range.setDefaultStyle({
        font: payload
      })
      if (enterElement?.value === ZERO) {
        enterElement.font = payload
      } else {
        isSubmitHistory = false
      }
      this.draw.render({
        isSubmitHistory,
        curIndex: endIndex,
        isCompute: false
      })
    }
  }

  // 切换 SVG 后端等场景：把页眉、正文、页脚（含表格/值列表）全部字体统一为指定字体
  public setAllFont(font: string) {
    const elementLists = [
      this.draw.getHeader().getElementList(),
      this.draw.getOriginalMainElementList(),
      this.draw.getFooter().getElementList()
    ]
    elementLists.forEach(elementList => {
      visitElementTree(elementList, element => {
        element.font = font
      })
    })
    this.options.defaultFont = font
    this.range.setDefaultStyle({ font })
    this.draw.render({ isSetCursor: false, isSubmitHistory: true })
  }

  public size(payload: number, options?: IRichtextOption) {
    const { isIgnoreDisabledRule = false } = options || {}
    const isReadonly = this.draw.isReadonly()
    const isDisabledDraw = this.draw.isDisabled()
    const isDisabled = !isIgnoreDisabledRule && (isReadonly || isDisabledDraw)
    if (isDisabled) {
      // 表单模式下，选区落在同一控件内（含 POSTFIX 锚点）允许字符格式化
      const allowByFormControl =
        this.draw.getMode() === EditorMode.FORM &&
        !isDisabledDraw &&
        this.isFormatAllowedInFormMode()
      if (!allowByFormControl) return
    }
    const { minSize, maxSize, defaultSize } = this.options
    if (payload < minSize || payload > maxSize) return
    // 选区设置或设置换行处样式
    let renderOption: IDrawOption = {}
    let changeElementList: IElement[] = []
    const selection = this.range.getTextLikeSelectionElementList()
    if (selection?.length) {
      changeElementList = selection
      renderOption = { isSetCursor: false }
    } else {
      const { endIndex } = this.range.getRange()
      if (!~endIndex) return
      const elementList = this.draw.getElementList()
      const enterElement = elementList[endIndex]
      this.range.setDefaultStyle({
        size: payload
      })
      if (enterElement?.value === ZERO) {
        changeElementList.push(enterElement)
        renderOption = { curIndex: endIndex }
      } else {
        this.draw.render({
          curIndex: endIndex,
          isCompute: false,
          isSubmitHistory: false
        })
      }
    }
    if (!changeElementList.length) return
    let isExistUpdate = false
    changeElementList.forEach(el => {
      if (
        (!el.size && payload === defaultSize) ||
        (el.size && el.size === payload)
      ) {
        return
      }
      el.size = payload
      isExistUpdate = true
    })
    if (isExistUpdate) {
      this.syncPlaceholderTextStyle(changeElementList, ['size'])
      this.draw.render(renderOption)
    }
  }

  public sizeAdd(options?: IRichtextOption) {
    const { isIgnoreDisabledRule = false } = options || {}
    const isReadonly = this.draw.isReadonly()
    const isDisabledDraw = this.draw.isDisabled()
    const isDisabled = !isIgnoreDisabledRule && (isReadonly || isDisabledDraw)
    if (isDisabled) {
      // 表单模式下，选区落在同一控件内（含 POSTFIX 锚点）允许字符格式化
      const allowByFormControl =
        this.draw.getMode() === EditorMode.FORM &&
        !isDisabledDraw &&
        this.isFormatAllowedInFormMode()
      if (!allowByFormControl) return
    }
    const { defaultSize, maxSize } = this.options
    const selection = this.range.getTextLikeSelectionElementList()
    // 选区设置或设置换行处样式
    let renderOption: IDrawOption = {}
    let changeElementList: IElement[] = []
    if (selection?.length) {
      changeElementList = selection
      renderOption = { isSetCursor: false }
    } else {
      const { endIndex } = this.range.getRange()
      if (!~endIndex) return
      const elementList = this.draw.getElementList()
      const enterElement = elementList[endIndex]
      // 设置默认样式
      const style = this.range.getDefaultStyle()
      const anchorSize = style?.size || enterElement.size || defaultSize
      this.range.setDefaultStyle({
        size: anchorSize + 2 > maxSize ? maxSize : anchorSize + 2
      })
      if (enterElement?.value === ZERO) {
        changeElementList.push(enterElement)
        renderOption = { curIndex: endIndex }
      } else {
        this.draw.render({
          curIndex: endIndex,
          isCompute: false,
          isSubmitHistory: false
        })
      }
    }
    if (!changeElementList.length) return
    let isExistUpdate = false
    changeElementList.forEach(el => {
      if (!el.size) {
        el.size = defaultSize
      }
      if (el.size >= maxSize) return
      if (el.size + 2 > maxSize) {
        el.size = maxSize
      } else {
        el.size += 2
      }
      isExistUpdate = true
    })
    if (isExistUpdate) {
      // 工具栏加减字号也要把占位符文字的新样式记录到控件配置
      this.syncPlaceholderTextStyle(changeElementList, ['size'])
      this.draw.render(renderOption)
    }
  }

  public sizeMinus(options?: IRichtextOption) {
    const { isIgnoreDisabledRule = false } = options || {}
    const isReadonly = this.draw.isReadonly()
    const isDisabledDraw = this.draw.isDisabled()
    const isDisabled = !isIgnoreDisabledRule && (isReadonly || isDisabledDraw)
    if (isDisabled) {
      // 表单模式下，选区落在同一控件内（含 POSTFIX 锚点）允许字符格式化
      const allowByFormControl =
        this.draw.getMode() === EditorMode.FORM &&
        !isDisabledDraw &&
        this.isFormatAllowedInFormMode()
      if (!allowByFormControl) return
    }
    const { defaultSize, minSize } = this.options
    const selection = this.range.getTextLikeSelectionElementList()
    // 选区设置或设置换行处样式
    let renderOption: IDrawOption = {}
    let changeElementList: IElement[] = []
    if (selection?.length) {
      changeElementList = selection
      renderOption = { isSetCursor: false }
    } else {
      const { endIndex } = this.range.getRange()
      if (!~endIndex) return
      const elementList = this.draw.getElementList()
      const enterElement = elementList[endIndex]
      const style = this.range.getDefaultStyle()
      const anchorSize = style?.size || enterElement.size || defaultSize
      this.range.setDefaultStyle({
        size: anchorSize - 2 < minSize ? minSize : anchorSize - 2
      })
      if (enterElement?.value === ZERO) {
        changeElementList.push(enterElement)
        renderOption = { curIndex: endIndex }
      } else {
        this.draw.render({
          curIndex: endIndex,
          isCompute: false,
          isSubmitHistory: false
        })
      }
    }
    if (!changeElementList.length) return
    let isExistUpdate = false
    changeElementList.forEach(el => {
      if (!el.size) {
        el.size = defaultSize
      }
      if (el.size <= minSize) return
      if (el.size - 2 < minSize) {
        el.size = minSize
      } else {
        el.size -= 2
      }
      isExistUpdate = true
    })
    if (isExistUpdate) {
      // 工具栏加减字号也要把占位符文字的新样式记录到控件配置
      this.syncPlaceholderTextStyle(changeElementList, ['size'])
      this.draw.render(renderOption)
    }
  }

  public bold(options?: IRichtextOption) {
    const { isIgnoreDisabledRule = false } = options || {}
    const isReadonly = this.draw.isReadonly()
    const isDisabledDraw = this.draw.isDisabled()
    const isDisabled = !isIgnoreDisabledRule && (isReadonly || isDisabledDraw)
    if (isDisabled) {
      // 表单模式下，选区落在同一控件内（含 POSTFIX 锚点）允许字符格式化
      const allowByFormControl =
        this.draw.getMode() === EditorMode.FORM &&
        !isDisabledDraw &&
        this.isFormatAllowedInFormMode()
      if (!allowByFormControl) return
    }
    const selection = this.range.getSelectionElementList()
    if (selection?.length) {
      const noBoldIndex = selection.findIndex(s => !s.bold)
      selection.forEach(el => {
        el.bold = !!~noBoldIndex
      })
      this.draw.render({ isSetCursor: false })
    } else {
      let isSubmitHistory = true
      const { endIndex } = this.range.getRange()
      if (!~endIndex) return
      const elementList = this.draw.getElementList()
      const enterElement = elementList[endIndex]
      this.range.setDefaultStyle({
        bold: !(this.range.getDefaultStyle()?.bold ?? enterElement.bold)
      })
      if (enterElement?.value === ZERO) {
        enterElement.bold = !enterElement.bold
      } else {
        isSubmitHistory = false
      }
      this.draw.render({
        isSubmitHistory,
        curIndex: endIndex,
        isCompute: false
      })
    }
  }

  public italic(options?: IRichtextOption) {
    const { isIgnoreDisabledRule = false } = options || {}
    const isReadonly = this.draw.isReadonly()
    const isDisabledDraw = this.draw.isDisabled()
    const isDisabled = !isIgnoreDisabledRule && (isReadonly || isDisabledDraw)
    if (isDisabled) {
      // 表单模式下，选区落在同一控件内（含 POSTFIX 锚点）允许字符格式化
      const allowByFormControl =
        this.draw.getMode() === EditorMode.FORM &&
        !isDisabledDraw &&
        this.isFormatAllowedInFormMode()
      if (!allowByFormControl) return
    }
    const selection = this.range.getSelectionElementList()
    if (selection?.length) {
      const noItalicIndex = selection.findIndex(s => !s.italic)
      selection.forEach(el => {
        el.italic = !!~noItalicIndex
      })
      this.draw.render({ isSetCursor: false })
    } else {
      let isSubmitHistory = true
      const { endIndex } = this.range.getRange()
      if (!~endIndex) return
      const elementList = this.draw.getElementList()
      const enterElement = elementList[endIndex]
      this.range.setDefaultStyle({
        italic: !(this.range.getDefaultStyle()?.italic ?? enterElement.italic)
      })
      if (enterElement?.value === ZERO) {
        enterElement.italic = !enterElement.italic
      } else {
        isSubmitHistory = false
      }
      this.draw.render({
        isSubmitHistory,
        curIndex: endIndex,
        isCompute: false
      })
    }
  }

  public underline(
    textDecoration?: ITextDecoration,
    options?: IRichtextOption
  ) {
    const { isIgnoreDisabledRule = false } = options || {}
    const isReadonly = this.draw.isReadonly()
    const isDisabledDraw = this.draw.isDisabled()
    const isDisabled = !isIgnoreDisabledRule && (isReadonly || isDisabledDraw)
    if (isDisabled) {
      // 表单模式下，选区落在同一控件内（含 POSTFIX 锚点）允许字符格式化
      const allowByFormControl =
        this.draw.getMode() === EditorMode.FORM &&
        !isDisabledDraw &&
        this.isFormatAllowedInFormMode()
      if (!allowByFormControl) return
    }
    const selection = this.range.getSelectionElementList()
    if (selection?.length) {
      // 没有设置下划线、当前与之前有一个设置不存在、文本装饰不一致时重设下划线
      const isSetUnderline = selection.some(
        s =>
          !s.underline ||
          (!textDecoration && s.textDecoration) ||
          (textDecoration && !s.textDecoration) ||
          (textDecoration &&
            s.textDecoration &&
            !isObjectEqual(s.textDecoration, textDecoration))
      )
      selection.forEach(el => {
        el.underline = isSetUnderline
        if (isSetUnderline && textDecoration) {
          el.textDecoration = textDecoration
        } else {
          delete el.textDecoration
        }
      })
      this.draw.render({
        isSetCursor: false,
        isCompute: false
      })
    } else {
      let isSubmitHistory = true
      const { endIndex } = this.range.getRange()
      if (!~endIndex) return
      const elementList = this.draw.getElementList()
      const enterElement = elementList[endIndex]
      this.range.setDefaultStyle({
        underline: !(
          this.range.getDefaultStyle()?.underline ?? enterElement?.underline
        )
      })
      if (enterElement?.value === ZERO) {
        enterElement.underline = !enterElement.underline
      } else {
        isSubmitHistory = false
      }
      this.draw.render({
        isSubmitHistory,
        curIndex: endIndex,
        isCompute: false
      })
    }
  }

  public strikeout(options?: IRichtextOption) {
    const { isIgnoreDisabledRule = false } = options || {}
    const isReadonly = this.draw.isReadonly()
    const isDisabledDraw = this.draw.isDisabled()
    const isDisabled = !isIgnoreDisabledRule && (isReadonly || isDisabledDraw)
    if (isDisabled) {
      // 表单模式下，选区落在同一控件内（含 POSTFIX 锚点）允许字符格式化
      const allowByFormControl =
        this.draw.getMode() === EditorMode.FORM &&
        !isDisabledDraw &&
        this.isFormatAllowedInFormMode()
      if (!allowByFormControl) return
    }
    const selection = this.range.getSelectionElementList()
    if (selection?.length) {
      const noStrikeoutIndex = selection.findIndex(s => !s.strikeout)
      selection.forEach(el => {
        el.strikeout = !!~noStrikeoutIndex
      })
      this.draw.render({
        isSetCursor: false,
        isCompute: false
      })
    } else {
      let isSubmitHistory = true
      const { endIndex } = this.range.getRange()
      if (!~endIndex) return
      const elementList = this.draw.getElementList()
      const enterElement = elementList[endIndex]
      this.range.setDefaultStyle({
        strikeout: !(
          this.range.getDefaultStyle()?.strikeout ?? enterElement.strikeout
        )
      })
      if (enterElement?.value === ZERO) {
        enterElement.strikeout = !enterElement.strikeout
      } else {
        isSubmitHistory = false
      }
      this.draw.render({
        isSubmitHistory,
        curIndex: endIndex,
        isCompute: false
      })
    }
  }

  public superscript(options?: IRichtextOption) {
    const { isIgnoreDisabledRule = false } = options || {}
    const isReadonly = this.draw.isReadonly()
    const isDisabledDraw = this.draw.isDisabled()
    const isDisabled = !isIgnoreDisabledRule && (isReadonly || isDisabledDraw)
    if (isDisabled) {
      // 表单模式下，选区落在同一控件内（含 POSTFIX 锚点）允许字符格式化
      const allowByFormControl =
        this.draw.getMode() === EditorMode.FORM &&
        !isDisabledDraw &&
        this.isFormatAllowedInFormMode()
      if (!allowByFormControl) return
    }
    const selection = this.range.getSelectionElementList()
    if (!selection) return
    const superscriptIndex = selection.findIndex(
      s => s.type === ElementType.SUPERSCRIPT
    )
    selection.forEach(el => {
      // 取消上标
      if (~superscriptIndex) {
        if (el.type === ElementType.SUPERSCRIPT) {
          el.type = ElementType.TEXT
          delete el.actualSize
        }
      } else {
        // 设置上标
        if (
          !el.type ||
          el.type === ElementType.TEXT ||
          el.type === ElementType.SUBSCRIPT
        ) {
          el.type = ElementType.SUPERSCRIPT
        }
      }
    })
    this.draw.render({ isSetCursor: false })
  }

  public subscript(options?: IRichtextOption) {
    const { isIgnoreDisabledRule = false } = options || {}
    const isReadonly = this.draw.isReadonly()
    const isDisabledDraw = this.draw.isDisabled()
    const isDisabled = !isIgnoreDisabledRule && (isReadonly || isDisabledDraw)
    if (isDisabled) {
      // 表单模式下，选区落在同一控件内（含 POSTFIX 锚点）允许字符格式化
      const allowByFormControl =
        this.draw.getMode() === EditorMode.FORM &&
        !isDisabledDraw &&
        this.isFormatAllowedInFormMode()
      if (!allowByFormControl) return
    }
    const selection = this.range.getSelectionElementList()
    if (!selection) return
    const subscriptIndex = selection.findIndex(
      s => s.type === ElementType.SUBSCRIPT
    )
    selection.forEach(el => {
      // 取消下标
      if (~subscriptIndex) {
        if (el.type === ElementType.SUBSCRIPT) {
          el.type = ElementType.TEXT
          delete el.actualSize
        }
      } else {
        // 设置下标
        if (
          !el.type ||
          el.type === ElementType.TEXT ||
          el.type === ElementType.SUPERSCRIPT
        ) {
          el.type = ElementType.SUBSCRIPT
        }
      }
    })
    this.draw.render({ isSetCursor: false })
  }

  public color(payload: string | null, options?: IRichtextOption) {
    const { isIgnoreDisabledRule = false } = options || {}
    const isReadonly = this.draw.isReadonly()
    const isDisabledDraw = this.draw.isDisabled()
    const isDisabled = !isIgnoreDisabledRule && (isReadonly || isDisabledDraw)
    if (isDisabled) {
      // 表单模式下，选区落在同一控件内（含 POSTFIX 锚点）允许字符格式化
      const allowByFormControl =
        this.draw.getMode() === EditorMode.FORM &&
        !isDisabledDraw &&
        this.isFormatAllowedInFormMode()
      if (!allowByFormControl) return
    }
    const selection = this.range.getSelectionElementList()
    if (selection?.length) {
      selection.forEach(el => {
        if (payload) {
          el.color = payload
        } else {
          delete el.color
        }
      })
      this.syncPlaceholderTextStyle(selection, ['color'])
      this.draw.render({
        isSetCursor: false,
        isCompute: false
      })
    } else {
      let isSubmitHistory = true
      const { endIndex } = this.range.getRange()
      if (!~endIndex) return
      const elementList = this.draw.getElementList()
      const enterElement = elementList[endIndex]
      this.range.setDefaultStyle({
        color: payload || undefined
      })
      if (enterElement?.value === ZERO) {
        if (payload) {
          enterElement.color = payload
        } else {
          delete enterElement.color
        }
      } else {
        isSubmitHistory = false
      }
      this.draw.render({
        isSubmitHistory,
        curIndex: endIndex,
        isCompute: false
      })
    }
  }

  public highlight(payload: string | null, options?: IRichtextOption) {
    const { isIgnoreDisabledRule = false } = options || {}
    const isReadonly = this.draw.isReadonly()
    const isDisabledDraw = this.draw.isDisabled()
    const isDisabled = !isIgnoreDisabledRule && (isReadonly || isDisabledDraw)
    if (isDisabled) {
      // 表单模式下，选区落在同一控件内（含 POSTFIX 锚点）允许字符格式化
      const allowByFormControl =
        this.draw.getMode() === EditorMode.FORM &&
        !isDisabledDraw &&
        this.isFormatAllowedInFormMode()
      if (!allowByFormControl) return
    }
    const selection = this.range.getSelectionElementList()
    if (selection?.length) {
      selection.forEach(el => {
        if (payload) {
          el.highlight = payload
        } else {
          delete el.highlight
        }
      })
      this.syncPlaceholderTextStyle(selection, ['highlight'])
      this.draw.render({
        isSetCursor: false,
        isCompute: false
      })
    } else {
      let isSubmitHistory = true
      const { endIndex } = this.range.getRange()
      if (!~endIndex) return
      const elementList = this.draw.getElementList()
      const enterElement = elementList[endIndex]
      this.range.setDefaultStyle({
        highlight: payload || undefined
      })
      if (enterElement?.value === ZERO) {
        if (payload) {
          enterElement.highlight = payload
        } else {
          delete enterElement.highlight
        }
      } else {
        isSubmitHistory = false
      }
      this.draw.render({
        isSubmitHistory,
        curIndex: endIndex,
        isCompute: false
      })
    }
  }

  public title(payload: TitleLevel | null) {
    const isReadonly = this.draw.isReadonly()
    const isDisabledDraw = this.draw.isDisabled()
    const isDisabled = isReadonly || isDisabledDraw
    if (isDisabled) {
      // 表单模式下，选区落在同一控件内（含 POSTFIX 锚点）允许设置标题
      const allowByFormControl =
        this.draw.getMode() === EditorMode.FORM &&
        !isDisabledDraw &&
        this.isFormatAllowedInFormMode()
      if (!allowByFormControl) return
    }
    const { startIndex, endIndex } = this.range.getRange()
    if (!~startIndex && !~endIndex) return
    const elementList = this.draw.getElementList()
    // 需要改变的元素列表
    const changeElementList =
      startIndex === endIndex
        ? this.range.getRangeParagraphElementList()
        : elementList.slice(startIndex + 1, endIndex + 1)
    if (!changeElementList || !changeElementList.length) return
    // 设置值
    const titleId = getUUID()
    const titleOptions = this.draw.getOptions().title
    changeElementList.forEach(el => {
      if (!el.type && el.value === ZERO) return
      if (payload) {
        this.draw.setElementProperty(el, { level: payload, titleId })
        if (isTextLikeElement(el)) {
          this.draw.setElementProperty(el, {
            size: titleOptions[titleSizeMapping[payload]],
            bold: true
          })
        }
      } else {
        this.draw.deleteElementProperty(el, [
          'titleId',
          'title',
          'level',
          'size',
          'bold'
        ])
      }
    })
    // 光标定位
    const isSetCursor = startIndex === endIndex
    const curIndex = isSetCursor ? endIndex : startIndex
    this.draw.render({ curIndex, isSetCursor })
  }

  public list(listType: ListType | null, listStyle?: ListStyle) {
    const isReadonly = this.draw.isReadonly()
    const isDisabledDraw = this.draw.isDisabled()
    if (isReadonly || isDisabledDraw) {
      // 表单模式下，选区落在同一控件内（含 POSTFIX 锚点）允许设置列表
      const allowByFormControl =
        this.draw.getMode() === EditorMode.FORM &&
        !isDisabledDraw &&
        this.isFormatAllowedInFormMode()
      if (!allowByFormControl) return
    }
    this.draw.getListParticle().setList(listType, listStyle)
  }

  public rowFlex(payload: RowFlex) {
    const isReadonly = this.draw.isReadonly()
    const isDisabledDraw = this.draw.isDisabled()
    if (isReadonly || isDisabledDraw) {
      // 表单模式下，选区落在同一控件内（含 POSTFIX 锚点）允许设置对齐
      const allowByFormControl =
        this.draw.getMode() === EditorMode.FORM &&
        !isDisabledDraw &&
        this.isFormatAllowedInFormMode()
      if (!allowByFormControl) return
    }
    const { startIndex, endIndex } = this.range.getRange()
    if (!~startIndex && !~endIndex) return
    const paragraphElementList = this.range.getRangeParagraphElementList()
    if (!paragraphElementList) return
    this.draw.setElementProperty(paragraphElementList, { rowFlex: payload })
    // 光标定位
    const isSetCursor = startIndex === endIndex
    const curIndex = isSetCursor ? endIndex : startIndex
    this.draw.render({ curIndex, isSetCursor })
  }

  public direction(payload: TextDirection) {
    const isReadonly = this.draw.isReadonly()
    const isDisabledDraw = this.draw.isDisabled()
    if (isReadonly || isDisabledDraw) {
      // 表单模式下，选区落在同一控件内（含 POSTFIX 锚点）允许设置对齐
      const allowByFormControl =
        this.draw.getMode() === EditorMode.FORM &&
        !isDisabledDraw &&
        this.isFormatAllowedInFormMode()
      if (!allowByFormControl) return
    }
    const { startIndex, endIndex } = this.range.getRange()
    if (!~startIndex && !~endIndex) return
    const paragraphElementList = this.range.getRangeParagraphElementList()
    if (!paragraphElementList) return
    this.draw.setElementProperty(paragraphElementList, { direction: payload })
    const isSetCursor = startIndex === endIndex
    const curIndex = isSetCursor ? endIndex : startIndex
    this.draw.render({ curIndex, isSetCursor })
  }

  public getDirection(): TextDirection {
    return this.range.getDirection()
  }

  public rowMargin(payload: number) {
    const isReadonly = this.draw.isReadonly()
    const isDisabledDraw = this.draw.isDisabled()
    const isDisabled = isReadonly || isDisabledDraw
    if (isDisabled) {
      // 表单模式下，选区落在同一控件内（含 POSTFIX 锚点）允许调整行高
      const allowByFormControl =
        this.draw.getMode() === EditorMode.FORM &&
        !isDisabledDraw &&
        this.isFormatAllowedInFormMode()
      if (!allowByFormControl) return
    }
    const { startIndex, endIndex } = this.range.getRange()
    if (!~startIndex && !~endIndex) return
    const paragraphElementList = this.range.getRangeParagraphElementList()
    if (!paragraphElementList) return
    this.draw.setElementProperty(paragraphElementList, { rowMargin: payload })
    this.syncPlaceholderTextStyle(paragraphElementList, ['lineHeight'])
    // 光标定位
    const isSetCursor = startIndex === endIndex
    const curIndex = isSetCursor ? endIndex : startIndex
    this.draw.render({ curIndex, isSetCursor })
  }

  public spacingBefore(payload: number) {
    const isReadonly = this.draw.isReadonly()
    if (isReadonly) return
    const { startIndex, endIndex } = this.range.getRange()
    if (!~startIndex && !~endIndex) return
    const paragraphElementList = this.range.getRangeParagraphElementList()
    if (!paragraphElementList) return
    paragraphElementList.forEach(element => {
      element.spacingBefore = payload
    })
    // 光标定位
    const isSetCursor = startIndex === endIndex
    const curIndex = isSetCursor ? endIndex : startIndex
    this.draw.render({ curIndex, isSetCursor })
  }

  public spacingAfter(payload: number) {
    const isReadonly = this.draw.isReadonly()
    if (isReadonly) return
    const { startIndex, endIndex } = this.range.getRange()
    if (!~startIndex && !~endIndex) return
    const paragraphElementList = this.range.getRangeParagraphElementList()
    if (!paragraphElementList) return
    paragraphElementList.forEach(element => {
      element.spacingAfter = payload
    })
    // 光标定位
    const isSetCursor = startIndex === endIndex
    const curIndex = isSetCursor ? endIndex : startIndex
    this.draw.render({ curIndex, isSetCursor })
  }

  /**
   * 子表网格内的行/列插入与四边框编辑按外层「子单元格整体」处理：
   * 把上下文重定向到 tablePath[0] 对应的外层表格单元格。
   */
  private _redirectToParentChildCell(): boolean {
    const positionContext = this.position.getPositionContext()
    const tablePath = positionContext.tablePath
    if (!positionContext.isTable || !tablePath || tablePath.length < 2) {
      return false
    }
    const target = this.position.getConditionTdByContext(positionContext)
    if (!target) return false
    const originalElementList = this.draw.getOriginalElementList()
    const index = originalElementList.indexOf(target.table)
    if (!~index) return false
    const trIndex = target.td.trIndex ?? tablePath[0].trIndex
    const tdIndex = target.td.tdIndex ?? tablePath[0].tdIndex
    const tr = target.table.trList?.[trIndex]
    this.position.setPositionContext({
      ...positionContext,
      isTable: true,
      index,
      trIndex,
      tdIndex,
      tdId: target.td.id,
      trId: tr?.id,
      tableId: target.table.id,
      tablePath: [
        {
          ...tablePath[0],
          index,
          trIndex,
          tdIndex,
          tdId: target.td.id,
          trId: tr?.id,
          tableId: target.table.id
        }
      ]
    })
    return true
  }

  public indentLeft(payload: number) {
    const isReadonly = this.draw.isReadonly()
    if (isReadonly) return
    const { startIndex, endIndex } = this.range.getRange()
    if (!~startIndex && !~endIndex) return
    const paragraphElementList = this.range.getRangeParagraphElementList()
    if (!paragraphElementList) return
    paragraphElementList.forEach(element => {
      element.indentLeft = payload
    })
    // 光标定位
    const isSetCursor = startIndex === endIndex
    const curIndex = isSetCursor ? endIndex : startIndex
    this.draw.render({ curIndex, isSetCursor })
  }

  public indentRight(payload: number) {
    const isReadonly = this.draw.isReadonly()
    if (isReadonly) return
    const { startIndex, endIndex } = this.range.getRange()
    if (!~startIndex && !~endIndex) return
    const paragraphElementList = this.range.getRangeParagraphElementList()
    if (!paragraphElementList) return
    paragraphElementList.forEach(element => {
      element.indentRight = payload
    })
    // 光标定位
    const isSetCursor = startIndex === endIndex
    const curIndex = isSetCursor ? endIndex : startIndex
    this.draw.render({ curIndex, isSetCursor })
  }

  public indentFirstLine(payload: number) {
    const isReadonly = this.draw.isReadonly()
    if (isReadonly) return
    const { startIndex, endIndex } = this.range.getRange()
    if (!~startIndex && !~endIndex) return
    const paragraphElementList = this.range.getRangeParagraphElementList()
    if (!paragraphElementList) return
    paragraphElementList.forEach(element => {
      element.indentFirstLine = payload
    })
    // 光标定位
    const isSetCursor = startIndex === endIndex
    const curIndex = isSetCursor ? endIndex : startIndex
    this.draw.render({ curIndex, isSetCursor })
  }

  public setTabStops(payload: ITabStop[]) {
    const isReadonly = this.draw.isReadonly()
    if (isReadonly) return
    const { startIndex, endIndex } = this.range.getRange()
    if (!~startIndex && !~endIndex) return
    const paragraphElementList = this.range.getRangeParagraphElementList()
    if (!paragraphElementList) return
    // 位点按位置有序；空数组清除属性。各元素独立拷贝，避免段间共享引用
    const stops = [...payload].sort((a, b) => a.position - b.position)
    paragraphElementList.forEach(element => {
      element.tabStops = stops.length
        ? stops.map(stop => ({ ...stop }))
        : undefined
    })
    // 光标定位
    const isSetCursor = startIndex === endIndex
    const curIndex = isSetCursor ? endIndex : startIndex
    this.draw.render({ curIndex, isSetCursor })
  }

  public insertTable(row: number, col: number, options?: IInsertTableOption) {
    const isDisabled = this.draw.isReadonly() || this.draw.isDisabled()
    if (isDisabled) return
    const activeControl = this.control.getIsRangeWithinControl()
    if (activeControl) return
    this.tableOperate.insertTable(row, col, options)
  }

  public changeTableDisplay(tableDisplay: TableDisplay) {
    const isReadonly = this.draw.isReadonly()
    if (isReadonly) return
    this.tableOperate.changeTableDisplay(tableDisplay)
  }

  public insertTableTopRow() {
    this._redirectToParentChildCell()
    const isReadonly = this.draw.isReadonly()
    if (isReadonly) return
    this.tableOperate.insertTableTopRow()
  }

  public insertTableBottomRow() {
    this._redirectToParentChildCell()
    const isReadonly = this.draw.isReadonly()
    if (isReadonly) return
    this.tableOperate.insertTableBottomRow()
  }

  public insertTableLeftCol() {
    this._redirectToParentChildCell()
    const isReadonly = this.draw.isReadonly()
    if (isReadonly) return
    this.tableOperate.insertTableLeftCol()
  }

  public insertTableRightCol() {
    this._redirectToParentChildCell()
    const isReadonly = this.draw.isReadonly()
    if (isReadonly) return
    this.tableOperate.insertTableRightCol()
  }

  public deleteTableRow() {
    const isReadonly = this.draw.isReadonly()
    if (isReadonly) return
    this.tableOperate.deleteTableRow()
  }

  public deleteTableCol() {
    const isReadonly = this.draw.isReadonly()
    if (isReadonly) return
    this.tableOperate.deleteTableCol()
  }

  public deleteTable() {
    const isReadonly = this.draw.isReadonly()
    if (isReadonly) return
    this.tableOperate.deleteTable()
  }

  public mergeTableCell() {
    const isReadonly = this.draw.isReadonly()
    if (isReadonly) return
    this.tableOperate.mergeTableCell()
  }

  public cancelMergeTableCell() {
    const isReadonly = this.draw.isReadonly()
    if (isReadonly) return
    this.tableOperate.cancelMergeTableCell()
  }

  public splitVerticalTableCell() {
    const isReadonly = this.draw.isReadonly()
    if (isReadonly) return
    this.tableOperate.splitVerticalTableCell()
  }

  public splitHorizontalTableCell() {
    const isReadonly = this.draw.isReadonly()
    if (isReadonly) return
    this.tableOperate.splitHorizontalTableCell()
  }

  /** 当前光标所在单元格的跨行/跨列数；用于拆分弹窗默认值（即取消合并后的行列数） */
  public getCurrentTableCellSize(): {
    rowCount: number
    colCount: number
  } | null {
    const positionContext = this.position.getPositionContext()
    if (!positionContext.isTable) return null
    const originalElementList = this.draw.getOriginalElementList()
    const element =
      this.position.getTableElementByContext(
        originalElementList,
        positionContext
      ) || originalElementList[positionContext.index!]
    const td =
      element?.trList?.[positionContext.trIndex!]?.tdList?.[
        positionContext.tdIndex!
      ]
    if (!td) return null
    const result = {
      rowCount: td.rowspan || 1,
      colCount: td.colspan || 1
    }
    return result
  }

  /** 将当前单元格均匀拆分成 rowCount × colCount */
  public splitTableCell(payload: { rowCount: number; colCount: number }) {
    const isReadonly = this.draw.isReadonly()
    if (isReadonly) return
    this.tableOperate.splitTableCell(payload)
  }

  public tableTdVerticalAlign(payload: VerticalAlign) {
    const isReadonly = this.draw.isReadonly()
    if (isReadonly) return
    this.tableOperate.tableTdVerticalAlign(payload)
  }

  public tableBorderType(payload: TableBorder) {
    const isReadonly = this.draw.isReadonly()
    if (isReadonly) return
    this.tableOperate.tableBorderType(payload)
  }

  public tableBorderColor(payload: string) {
    const isReadonly = this.draw.isReadonly()
    if (isReadonly) return
    this.tableOperate.tableBorderColor(payload)
  }

  public tableTdBorderType(payload: TdBorder) {
    this._redirectToParentChildCell()
    const isReadonly = this.draw.isReadonly()
    if (isReadonly) return
    this.tableOperate.tableTdBorderType(payload)
  }

  public tableTdBorderColor(payload: string) {
    const isReadonly = this.draw.isReadonly()
    if (isReadonly) return
    this.tableOperate.tableTdBorderColor(payload)
  }

  public tableTdBorderWidth(payload: number) {
    const isReadonly = this.draw.isReadonly()
    if (isReadonly) return
    this.tableOperate.tableTdBorderWidth(payload)
  }

  public tableTdSlashType(payload: TdSlash) {
    const isReadonly = this.draw.isReadonly()
    if (isReadonly) return
    this.tableOperate.tableTdSlashType(payload)
  }

  public tableTdBackgroundColor(payload: string) {
    const isReadonly = this.draw.isReadonly()
    if (isReadonly) return
    this.tableOperate.tableTdBackgroundColor(payload)
  }

  public tableAutoFitToContent() {
    const isReadonly = this.draw.isReadonly()
    if (isReadonly) return
    this.tableOperate.tableAutoFitToContent()
  }

  public tableAutoFitToPage() {
    const isReadonly = this.draw.isReadonly()
    if (isReadonly) return
    this.tableOperate.tableAutoFitToPage()
  }

  public tableSelectAll() {
    this.tableOperate.tableSelectAll()
  }

  public hyperlink(
    payload: Pick<IElement, 'valueList' | 'hyperlinkId' | 'url'>
  ) {
    const { valueList, url, hyperlinkId } = payload
    if (!url || !valueList?.length) return
    const isDisabled = this.draw.isReadonly() || this.draw.isDisabled()
    if (isDisabled) return
    const activeControl = this.control.getIsRangeWithinControl()
    if (activeControl) return
    const { startIndex, endIndex } = this.range.getRange()
    if (!~startIndex && !~endIndex) return
    this.insertElementList([
      {
        type: ElementType.HYPERLINK,
        value: '',
        valueList,
        url,
        hyperlinkId: hyperlinkId || getUUID()
      }
    ])
  }

  public getHyperlinkRange(): [number, number] | null {
    let leftIndex = -1
    let rightIndex = -1
    const { startIndex, endIndex } = this.range.getRange()
    if (!~startIndex && !~endIndex) return null
    const elementList = this.draw.getElementList()
    const startElement = elementList[startIndex]
    if (startElement.type !== ElementType.HYPERLINK) return null
    // 向左查找
    let preIndex = startIndex
    // 确保循环到第一个元素：避免超链接在开头
    while (preIndex >= 0) {
      const preElement = elementList[preIndex]
      if (preElement.hyperlinkId !== startElement.hyperlinkId) {
        leftIndex = preIndex + 1
        break
      }
      preIndex--
    }
    // 向右查找
    let nextIndex = startIndex + 1
    // 确保循环到最后一个元素：避免超链接在最后
    while (nextIndex <= elementList.length) {
      const nextElement = elementList[nextIndex]
      if (nextElement?.hyperlinkId !== startElement.hyperlinkId) {
        rightIndex = nextIndex - 1
        break
      }
      nextIndex++
    }
    if (!~leftIndex || !~rightIndex) return null
    return [leftIndex, rightIndex]
  }

  public deleteHyperlink() {
    const isDisabled = this.draw.isReadonly() || this.draw.isDisabled()
    if (isDisabled) return
    // 获取超链接索引
    const hyperRange = this.getHyperlinkRange()
    if (!hyperRange) return
    const elementList = this.draw.getElementList()
    const [leftIndex, rightIndex] = hyperRange
    // 删除元素
    this.draw.deleteElementList(
      elementList,
      leftIndex,
      rightIndex - leftIndex + 1
    )
    this.draw.getHyperlinkParticle().clearHyperlinkPopup()
    // 重置画布
    const newIndex = leftIndex - 1
    this.range.setRange(newIndex, newIndex)
    this.draw.render({
      curIndex: newIndex
    })
  }

  public cancelHyperlink() {
    const isDisabled = this.draw.isReadonly() || this.draw.isDisabled()
    if (isDisabled) return
    // 获取超链接索引
    const hyperRange = this.getHyperlinkRange()
    if (!hyperRange) return
    const elementList = this.draw.getElementList()
    const [leftIndex, rightIndex] = hyperRange
    // 删除属性
    for (let i = leftIndex; i <= rightIndex; i++) {
      const element = elementList[i]
      delete element.type
      delete element.url
      delete element.hyperlinkId
      delete element.underline
    }
    this.draw.getHyperlinkParticle().clearHyperlinkPopup()
    // 重置画布
    const { endIndex } = this.range.getRange()
    this.draw.render({
      curIndex: endIndex,
      isCompute: false
    })
  }

  public editHyperlink(payload: string) {
    const isDisabled = this.draw.isReadonly() || this.draw.isDisabled()
    if (isDisabled) return
    // 获取超链接索引
    const hyperRange = this.getHyperlinkRange()
    if (!hyperRange) return
    const elementList = this.draw.getElementList()
    const [leftIndex, rightIndex] = hyperRange
    // 替换url
    for (let i = leftIndex; i <= rightIndex; i++) {
      const element = elementList[i]
      element.url = payload
    }
    this.draw.getHyperlinkParticle().clearHyperlinkPopup()
    // 重置画布
    const { endIndex } = this.range.getRange()
    this.draw.render({
      curIndex: endIndex,
      isCompute: false
    })
  }

  public separator(
    dashArray: number[],
    option?: { lineWidth?: number; color?: string }
  ) {
    const isDisabled = this.draw.isReadonly() || this.draw.isDisabled()
    if (isDisabled) return
    const activeControl = this.control.getIsRangeWithinControl()
    if (activeControl) return
    const { startIndex, endIndex } = this.range.getRange()
    if (!~startIndex && !~endIndex) return
    const elementList = this.draw.getElementList()
    let curIndex = -1
    // 光标存在分割线，则判断为修改线段逻辑
    const endElement = elementList[endIndex + 1]
    if (endElement && endElement.type === ElementType.SEPARATOR) {
      if (
        endElement.dashArray &&
        endElement.dashArray.join() === dashArray.join()
      ) {
        return
      }
      const separatorElement: IElement = {
        ...endElement,
        dashArray,
        ...option
      }
      delete separatorElement.trace
      this.draw.deleteElementList(elementList, endIndex + 1, 1)
      this.draw.getTraceParticle().markElementListInserted([separatorElement])
      this.draw.spliceElementList(elementList, endIndex + 1, 0, [
        separatorElement
      ])
      curIndex = endIndex
    } else {
      const newElement: IElement = {
        value: WRAP,
        type: ElementType.SEPARATOR,
        dashArray,
        ...option
      }
      // 从行头增加分割线
      formatElementContext(elementList, [newElement], startIndex, {
        editorOptions: this.options
      })
      if (startIndex !== 0 && elementList[startIndex].value === ZERO) {
        this.draw.spliceElementList(elementList, startIndex, 1, [newElement])
        curIndex = startIndex - 1
      } else {
        this.draw.spliceElementList(elementList, startIndex + 1, 0, [
          newElement
        ])
        curIndex = startIndex
      }
      this.draw.getTraceParticle().markElementListInserted([newElement])
    }
    this.range.setRange(curIndex, curIndex)
    this.draw.render({ curIndex })
  }

  public pageBreak() {
    const isDisabled = this.draw.isReadonly() || this.draw.isDisabled()
    if (isDisabled) return
    const activeControl = this.control.getIsRangeWithinControl()
    if (activeControl) return
    this.insertElementList([
      {
        type: ElementType.PAGE_BREAK,
        value: WRAP
      }
    ])
  }

  public addWatermark(payload: IWatermark) {
    const isReadonly = this.draw.isReadonly()
    if (isReadonly) return
    const options = this.draw.getOptions()
    const { color, size, opacity, font, gap, layer } = defaultWatermarkOption
    options.watermark.data = payload.data
    options.watermark.type = payload.type || WatermarkType.TEXT
    if (payload.width) {
      options.watermark.width = payload.width
    }
    if (payload.height) {
      options.watermark.height = payload.height
    }
    options.watermark.color = payload.color || color
    options.watermark.opacity = payload.opacity || opacity
    options.watermark.size = payload.size || size
    options.watermark.font = payload.font || font
    options.watermark.repeat = !!payload.repeat
    if (payload.numberType) {
      options.watermark.numberType = payload.numberType
    }
    options.watermark.gap = payload.gap || gap
    options.watermark.layer = payload.layer || layer
    this.draw.render({
      isSetCursor: false,
      isSubmitHistory: false,
      isCompute: false
    })
  }

  public deleteWatermark() {
    const isReadonly = this.draw.isReadonly()
    if (isReadonly) return
    const options = this.draw.getOptions()
    if (options.watermark && options.watermark.data) {
      options.watermark = { ...defaultWatermarkOption }
      this.draw.render({
        isSetCursor: false,
        isSubmitHistory: false,
        isCompute: false
      })
    }
  }

  public image(payload: IDrawImagePayload): string | null {
    const isDisabled = this.draw.isReadonly() || this.draw.isDisabled()
    if (isDisabled) return null
    const { startIndex, endIndex } = this.range.getRange()
    if (!~startIndex && !~endIndex) return null
    const imageId = payload.id || getUUID()
    this.insertElementList([
      {
        ...payload,
        id: imageId,
        type: ElementType.IMAGE
      }
    ])
    return imageId
  }

  public search(payload: string | null, options?: ISearchOption) {
    this.searchManager.setSearchKeyword(payload, options)
    this.draw.render({
      isSubmitHistory: false,
      // 搜索输入过程中不能把焦点抢回编辑器，否则搜索框会失焦
      isSetCursor: false,
      isFocus: false
    })
  }

  public setSpellcheckRangeList(payload: ISpellcheckRange[] | null) {
    const shouldRender = this.draw
      .getSpellcheck()
      .setSpellcheckRangeList(payload)
    if (!shouldRender) return
    // 折叠光标原位恢复，选区则保持焦点避免选区被光标覆盖
    const cursorPosition = this.position.getCursorPosition()
    const isCollapsed = this.range.getIsCollapsed()
    this.draw.render({
      isCompute: false,
      isSubmitHistory: false,
      isSetCursor: isCollapsed && !!cursorPosition,
      curIndex: cursorPosition?.index
    })
  }

  public getSpellcheckWordList() {
    return this.draw.getSpellcheck().getSpellcheckWordList()
  }

  public searchNavigatePre() {
    const index = this.searchManager.searchNavigatePre()
    if (index === null) return
    this.draw.render({
      isSetCursor: false,
      isFocus: false,
      isSubmitHistory: false,
      isCompute: false,
      isLazy: false
    })
  }

  public searchNavigateNext() {
    const index = this.searchManager.searchNavigateNext()
    if (index === null) return
    this.draw.render({
      isSetCursor: false,
      isFocus: false,
      isSubmitHistory: false,
      isCompute: false,
      isLazy: false
    })
  }

  public getSearchNavigateInfo(): null | INavigateInfo {
    return this.searchManager.getSearchNavigateInfo()
  }

  public replace(payload: string, option?: IReplaceOption) {
    this.draw.getSearch().replace(payload, option)
  }

  public async print(option?: IPrintOption) {
    // 离屏渲染支持自定义data和option
    if (option?.offscreen) {
      const data = option.data ?? this.draw.getValue().data
      const options = option.options ?? this.draw.getOptions()
      const container = document.createElement('div')
      container.style.position = 'absolute'
      container.style.left = '-9999px'
      container.style.top = '0'
      container.style.visibility = 'hidden'
      document.body.append(container)
      const { default: Editor } = await import('../../index')
      let tempEditor: InstanceType<typeof Editor> | null = null
      try {
        tempEditor = new Editor(container, data, options)
        await tempEditor.command.executePrint()
      } finally {
        tempEditor?.destroy()
        container.remove()
      }
      return
    }
    const { scale, printPixelRatio, paperDirection, width, height } =
      this.options
    try {
      if (scale !== 1) {
        this.draw.setPageScale(1)
      }
      const printOptions = {
        width,
        height,
        direction: paperDirection,
        pageDirections: this.draw.getPageDirectionList(),
        iframeInfoList: this.draw.getBlockParticle().pickIframeInfo()
      }
      if (this.draw.isSvgBackend()) {
        const pageList = await this.draw.getSvgPageList(EditorMode.PRINT)
        await printSvg(pageList, printOptions)
      } else {
        const base64List = await this.draw.getDataURL({
          pixelRatio: printPixelRatio,
          mode: EditorMode.PRINT
        })
        await print(base64List, printOptions)
      }
    } finally {
      if (scale !== 1) {
        this.draw.setPageScale(scale)
      }
    }
  }
  // 生成当前文档的 PDF 文档实例：SVG 模式保留矢量文字，Canvas 模式逐页 JPEG
  // preview=true 时使用较低像素比，适合快速预览
  private async buildPdfDoc(preview = false): Promise<jsPDF> {
    // 需求19：打印前清除临时批注样式（避免临时样式进入打印/PDF 输出）
    this.draw.clearAnnotationStyles()
    const { scale, printPixelRatio, paperDirection, width, height } =
      this.options
    // 预览走较低像素比，显著缩短渲染与合成耗时
    const ratio = preview ? Math.min(2, printPixelRatio) : printPixelRatio
    if (scale !== 1) {
      this.draw.setPageScale(1)
    }
    try {
      const pdfOptions = {
        width,
        height,
        direction: paperDirection,
        pageDirections: this.draw.getPageDirectionList(),
        pixelRatio: ratio
      }
      if (this.draw.isSvgBackend()) {
        const pageList = await this.draw.getSvgPageList(EditorMode.PRINT)
        return await buildPdfFromSvg(pageList, pdfOptions)
      }
      const base64List = await this.draw.getDataURL({
        pixelRatio: ratio,
        mode: EditorMode.PRINT,
        mimeType: 'image/jpeg',
        quality: 0.92
      })
      return buildPdfDocument(base64List, pdfOptions)
    } finally {
      if (scale !== 1) {
        this.draw.setPageScale(scale)
      }
    }
  }

  // 打印预览（调试）：在新标签页打开 PDF，使用 Blob URL 避免大段 base64 卡顿
  public async printPreview(): Promise<void> {
    // 先同步打开空白窗口，避免异步生成后触发浏览器弹窗拦截
    const win = window.open('', '_blank')
    const doc = await this.buildPdfDoc(true)
    const blob = pdfToBlob(doc)
    const url = URL.createObjectURL(blob)
    if (win) {
      win.location.href = url
    } else {
      window.open(url, '_blank')
    }
    setTimeout(() => URL.revokeObjectURL(url), 60000)
  }

  // 生成当前页面 PDF 的 base64 字符串
  // download=true 时直接下载 PDF 文件；false 时仅返回 base64 字符串
  public async printPdf(download = false): Promise<string> {
    const doc = await this.buildPdfDoc(false)
    if (download) {
      // 通过 Blob URL 下载，原生极速且不在内存中留存巨型 base64 字符串
      const blob = pdfToBlob(doc)
      const url = URL.createObjectURL(blob)
      downloadFile(url, 'canvas-editor.pdf')
      setTimeout(() => URL.revokeObjectURL(url), 60000)
      return ''
    }
    return pdfToBase64(doc)
  }

  public replaceImageElement(payload: string) {
    const { startIndex } = this.range.getRange()
    const elementList = this.draw.getElementList()
    const element = elementList[startIndex]
    if (!element || element.type !== ElementType.IMAGE) return
    element.value = payload
    this.draw.render({
      isSetCursor: false
    })
  }

  public saveAsImageElement() {
    const { startIndex } = this.range.getRange()
    const elementList = this.draw.getElementList()
    const element = elementList[startIndex]
    if (!element || element.type !== ElementType.IMAGE) return
    downloadFile(element.value, `${element.id!}.png`)
  }

  public setImageCrop(crop: IImageCrop) {
    const { startIndex } = this.range.getRange()
    const elementList = this.draw.getElementList()
    const element = elementList[startIndex]
    if (!element || element.type !== ElementType.IMAGE) return
    element.imgCrop = crop
    this.draw.render({
      isSetCursor: false,
      isCompute: false
    })
  }

  public setImageCaption(imgCaption: IImageCaption) {
    const { startIndex } = this.range.getRange()
    const elementList = this.draw.getElementList()
    const element = elementList[startIndex]
    if (element?.type !== ElementType.IMAGE) return
    element.imgCaption = imgCaption
    this.draw.render({
      isSetCursor: false
    })
  }

  public changeImageDisplay(element: IElement, display: ImageDisplay) {
    if (element.imgDisplay === display) return
    element.imgDisplay = display
    const { startIndex, endIndex } = this.range.getRange()
    if (
      display === ImageDisplay.SURROUND ||
      display === ImageDisplay.FLOAT_TOP ||
      display === ImageDisplay.FLOAT_BOTTOM
    ) {
      const positionList = this.position.getPositionList()
      const positionContext = this.position.getPositionContext()
      const {
        pageNo,
        coordinate: { leftTop }
      } = positionList[startIndex]
      const tablePosition = positionContext.isTable
        ? this.position.getOriginalPositionList()[positionContext.index!]
        : null
      // 表格内坐标相对表格可视原点（非独占行表格不贴行顶）
      const tableLeftTop = tablePosition
        ? getTableVisualLeftTop(
            this.draw.getOriginalElementList()[positionContext.index!],
            tablePosition
          )
        : null
      element.imgFloatPosition = {
        pageNo,
        x: tableLeftTop ? leftTop[0] - tableLeftTop[0] : leftTop[0],
        y: tableLeftTop ? leftTop[1] - tableLeftTop[1] : leftTop[1]
      }
    } else {
      delete element.imgFloatPosition
    }
    this.draw.getPreviewer().clearResizer()
    this.draw.render({
      isSetCursor: true,
      curIndex: endIndex
    })
  }

  public getImage(payload?: IGetImageOption): Promise<string[]> {
    return this.draw.getDataURL(payload)
  }

  public getOptions(): DeepRequired<IEditorOption> {
    return this.options
  }

  public getValue(options?: IGetValueOption): IEditorResult {
    // 需求19：获取值前清除临时批注样式（避免临时样式进入导出数据）
    this.draw.clearAnnotationStyles()
    return this.draw.getValue(options)
  }

  public getValueAsync(options?: IGetValueOption): Promise<IEditorResult> {
    return this.draw.getWorkerManager().getValue(options)
  }

  public setConditions(conditions?: IConditionBlock[]): void {
    this.draw.setConditions(conditions)
  }

  public getConditions(): IConditionBlock[] {
    return this.draw.getConditionManager().getConditions()
  }

  /** 仅写已声明 key，不触发求值/渲染 */
  public setConditionValue(key: string, value: unknown): boolean {
    return this.draw.getConditionManager().setValue(key, value)
  }

  /** 批量提交：一次求值 + 一次重绘 */
  public applyConditions(): boolean {
    return this.draw.applyConditions()
  }

  public addConditionBlock(
    controller: IConditionController[],
    keys: string[],
    rule: IConditionRule,
    style: IConditionStyle
  ): number {
    return this.draw
      .getConditionManager()
      .addBlock(controller, keys, rule, style)
  }

  public updateConditionBlock(
    index: number,
    payload: {
      keys?: string[]
      rule?: IConditionRule
      controller?: IConditionController[]
      style?: IConditionStyle
    }
  ): boolean {
    return this.draw.getConditionManager().updateBlock(index, payload)
  }

  public removeConditionBlock(index: number): boolean {
    return this.draw.getConditionManager().removeBlock(index)
  }

  public generateConditionGroupId(): string {
    return this.draw.getConditionManager().generateGroupId()
  }

  /** 按当前选区生成 controller：表格场景直接读原始 table/td，避免 zip 副本丢失 trList */
  public getConditionController(
    groupId: string,
    cachedTarget?: { table: IElement; td: ITd } | null
  ): IConditionController {
    const range = this.draw.getRange().getRange()
    const controller: IConditionController = { groupId }
    const position = this.draw.getPosition().getPositionContext()
    // 优先用右键时缓存的目标（对话框确认时 positionContext 可能已变化）
    const target =
      cachedTarget ?? this.draw.getPosition().getConditionTdByContext(position)
    const table = target?.table
    const td = target?.td
    if (range.isCrossRowCol) {
      const rowCol = this.draw.getTableParticle().getRangeRowCol()
      if (rowCol?.length) {
        // tableConceptId 必须指向表格自身的 conceptId，而非单元格的 conceptId，
        // 否则 ConditionManager.isTdHidden 用 (table.conceptId, td.conceptId) 反查时无法命中。
        if (table && !table.conceptId) table.conceptId = groupId
        for (const row of rowCol) {
          for (const td of row) {
            if (!td.conceptId) td.conceptId = groupId
            controller.tdConceptId = controller.tdConceptId || td.conceptId
          }
        }
        if (table) controller.tableConceptId = table.conceptId
        return controller
      }
    }
    if (table && td) {
      if (!table.conceptId) table.conceptId = groupId
      if (!td.conceptId) td.conceptId = groupId
      controller.tableConceptId = table.conceptId
      controller.tdConceptId = td.conceptId
      return controller
    }
    const startElement = this.draw.getElementList()[range.startIndex]
    controller.controlId = startElement?.controlId
    const placeholder = startElement?.control?.placeholder
    controller.placeholder =
      typeof placeholder === 'string'
        ? placeholder
        : getElementListText(placeholder || [])
    controller.text = startElement?.value
    controller.range = { ...range }
    return controller
  }

  /** 在 extension 上追加条件标记，不触碰 groupIds（编辑器分组功能专用） */
  private markConditionExtension(element: IElement, groupId: string): void {
    const extension = (element.extension || {}) as Record<string, unknown>
    const ids = Array.isArray(extension.conditionGroupIds)
      ? extension.conditionGroupIds
      : []
    if (!ids.includes(groupId)) {
      extension.conditionGroupIds = [...ids, groupId]
      this.draw.setElementProperty(element, { extension })
    }
  }

  /** 给选区元素或单元格打持久化标识，供后续稳定反查 */
  public markConditionElements(
    elements: IElement[],
    groupId: string,
    table?: IElement,
    td?: ITd
  ): void {
    if (table && td) {
      if (!table.conceptId) table.conceptId = groupId
      if (!td.conceptId) td.conceptId = groupId
      this.markConditionExtension(td as unknown as IElement, groupId)
      for (const element of td.value || []) {
        this.markConditionExtension(element, groupId)
      }
    } else {
      for (const element of elements) {
        this.markConditionExtension(element, groupId)
      }
    }
    this.draw.render()
  }

  /** 按当前选区/光标位置打标（表格场景使用原始单元格） */
  public markConditionSelection(
    groupId: string,
    cachedTarget?: { table: IElement; td: ITd } | null
  ): void {
    const range = this.draw.getRange().getRange()
    // 跨行/列选区：遍历选中的全部单元格，逐格打标
    if (range.isCrossRowCol) {
      const rowCol = this.draw.getTableParticle().getRangeRowCol()
      if (rowCol) {
        for (const row of rowCol) {
          for (const td of row) {
            if (!td.conceptId) td.conceptId = groupId
            this.markConditionExtension(td as unknown as IElement, groupId)
            for (const element of td.value) {
              this.markConditionExtension(element, groupId)
            }
          }
        }
        this.draw.render()
        return
      }
    }
    const position = this.draw.getPosition().getPositionContext()
    const target =
      cachedTarget ?? this.draw.getPosition().getConditionTdByContext(position)
    if (target) {
      const { table, td } = target
      if (!table.conceptId) table.conceptId = groupId
      if (!td.conceptId) td.conceptId = groupId
      this.markConditionExtension(td as unknown as IElement, groupId)
      for (const element of td.value || []) {
        this.markConditionExtension(element, groupId)
      }
      this.draw.render()
      return
    }
    const list = this.draw.getElementList()
    const start = Math.max(0, Math.min(range.startIndex, range.endIndex))
    const end = Math.max(range.startIndex, range.endIndex)
    for (const element of list.slice(start, end + 1)) {
      this.markConditionExtension(element, groupId)
    }
    this.draw.render()
  }

  /** 移除标识（含表格单元格），避免删除受控逻辑后残留标记 */
  public unmarkConditionGroup(groupId: string): void {
    const unmarkExtension = (element: IElement) => {
      const extension = element.extension as Record<string, unknown> | undefined
      if (!Array.isArray(extension?.conditionGroupIds)) return
      const ids = (extension!.conditionGroupIds as unknown[]).filter(
        id => id !== groupId
      )
      this.draw.setElementProperty(element, {
        extension: { ...extension, conditionGroupIds: ids }
      })
    }
    const walk = (elementList: IElement[]) => {
      for (const element of elementList) {
        unmarkExtension(element)
        for (const tr of element.trList || []) {
          for (const td of tr.tdList) {
            if (td.conceptId === groupId) td.conceptId = undefined
            unmarkExtension(td as unknown as IElement)
            walk(td.value)
          }
        }
      }
    }
    walk(this.draw.getHeaderElementList())
    walk(this.draw.getOriginalMainElementList())
    walk(this.draw.getFooterElementList())
    this.draw.render()
  }

  public getAreaValue(
    options?: IGetAreaValueOption
  ): IGetAreaValueResult | null {
    return this.draw.getArea().getAreaValue(options)
  }

  public getHTML(): IEditorHTML {
    const options = this.options
    const headerElementList = this.draw.getHeaderElementList()
    const mainElementList = this.draw.getOriginalMainElementList()
    const footerElementList = this.draw.getFooterElementList()
    return {
      header: createDomFromElementList(
        getNonDeletedElementList(headerElementList),
        options
      ).innerHTML,
      main: createDomFromElementList(
        getNonDeletedElementList(mainElementList),
        options
      ).innerHTML,
      footer: createDomFromElementList(
        getNonDeletedElementList(footerElementList),
        options
      ).innerHTML
    }
  }

  public getText(): IEditorText {
    const headerElementList = this.draw.getHeaderElementList()
    const mainElementList = this.draw.getOriginalMainElementList()
    const footerElementList = this.draw.getFooterElementList()
    return {
      header: getTextFromElementList(
        getNonDeletedElementList(headerElementList),
        { isClone: false }
      ),
      main: getTextFromElementList(getNonDeletedElementList(mainElementList), {
        isClone: false
      }),
      footer: getTextFromElementList(
        getNonDeletedElementList(footerElementList),
        { isClone: false }
      )
    }
  }

  public getWordCount(): Promise<number> {
    return this.workerManager.getWordCount()
  }

  public getCursorPosition(): IElementPosition | null {
    return this.position.getCursorPosition()
  }

  public getRemainingContentHeight(): number {
    if (!this.draw.getIsPagingMode()) return 0
    const pageRowList = this.draw.getPageRowList()
    const lastPageIndex = pageRowList.length - 1
    const rowList = pageRowList[lastPageIndex] || []
    const usedHeight = rowList.reduce(
      (pre, cur) => pre + cur.height + (cur.offsetY || 0),
      0
    )
    const height = this.draw.getHeight()
    const mainOuterHeight = this.draw.getMainOuterHeight(lastPageIndex)
    const remaining = height - (mainOuterHeight + usedHeight)
    return remaining > 0 ? remaining : 0
  }

  public computeElementListHeight(elementList: IElement[]): number {
    if (!elementList.length) return 0
    const innerWidth = this.draw.getInnerWidth()
    if (innerWidth <= 0) return 0
    const targetElementList = deepClone(elementList)
    formatElementList(targetElementList, {
      isHandleFirstElement: false,
      editorOptions: this.options
    })
    const surroundElementList = pickSurroundElementList(targetElementList)
    const rowList = this.draw.computeRowList({
      innerWidth,
      elementList: targetElementList,
      surroundElementList
    })
    return rowList.reduce(
      (pre, cur) => pre + cur.height + (cur.offsetY || 0),
      0
    )
  }

  public getRange(): IRange {
    return deepClone(this.range.getRange())
  }

  public getRangeText(): string {
    return this.range.toString()
  }

  // 查询指定选区的渲染矩形，不改变当前光标与选区
  public getRangeRects(range: IRange): RangeRect[] {
    const { startIndex, endIndex } = range
    const positionList = this.position.getPositionListByRange(range)
    if (
      !positionList.length ||
      startIndex < -1 ||
      endIndex < startIndex ||
      endIndex >= positionList.length
    ) {
      return []
    }
    if (startIndex === endIndex) {
      const position = positionList[endIndex] || positionList[0]
      const {
        coordinate: { leftTop, rightTop },
        pageNo,
        lineHeight
      } = position
      const pageOffset = this.draw.getPageOffset(pageNo, true)
      const x =
        endIndex < 0
          ? leftTop[0]
          : position.bidiLevel === undefined
            ? rightTop[0]
            : getBidiCaretX(
                position,
                range.bidiAffinity,
                positionList[endIndex + 1]
              )
      return [
        {
          x: x + pageOffset.x,
          y: leftTop[1] + pageOffset.y,
          width: 0,
          height: lineHeight
        }
      ]
    }
    const selectionPositionList = positionList.slice(
      startIndex + 1,
      endIndex + 1
    )
    return getVisualRangeRects(selectionPositionList).map(rect => {
      const { x, y, width, height, pageNo } = rect
      const pageOffset = this.draw.getPageOffset(pageNo, true)
      return {
        x: x + pageOffset.x,
        y: y + pageOffset.y,
        width,
        height
      }
    })
  }

  public getRangeContext(): RangeContext | null {
    const range = this.range.getRange()
    const { startIndex, endIndex } = range
    if (!~startIndex && !~endIndex) return null
    // 选区信息
    const isCollapsed = startIndex === endIndex
    const selectionText = this.range.toString()
    const selectionElementList = zipElementList(
      getNonDeletedElementList(this.range.getSelectionElementList() || []),
      { isClone: false }
    )
    // 元素信息
    const elementList = this.draw.getElementList()
    const startElement = pickElementAttr(
      elementList[isCollapsed ? startIndex : startIndex + 1],
      {
        extraPickAttrs: ['id', 'controlComponent']
      }
    )
    const endElement = pickElementAttr(elementList[endIndex], {
      extraPickAttrs: ['id', 'controlComponent']
    })
    // 页码信息、行信息
    const rowList = this.draw.getRowList()
    const positionList = this.position.getPositionList()
    const startPosition = positionList[startIndex]
    const endPosition = positionList[endIndex]
    const startPageNo = startPosition.pageNo
    const endPageNo = endPosition.pageNo
    const startRowNo = startPosition.rowIndex
    const endRowNo = endPosition.rowIndex
    // 列信息
    const startRow = rowList[startRowNo]
    const endRow = rowList[endRowNo]
    let startColNo = 0
    let endColNo = 0
    // 以光标显示位置为准
    if (!this.draw.getCursor().getHitLineStartIndex()) {
      // 换行符不计算列数量
      startColNo =
        startRow.elementList[0]?.value === ZERO
          ? startPosition.index! - startRow.startIndex
          : startPosition.index! - startRow.startIndex + 1
    }
    // 光标闭合时列位置相同
    if (startPosition === endPosition) {
      endColNo = startColNo
    } else {
      endColNo =
        endRow.elementList[0]?.value === ZERO
          ? endPosition.index! - endRow.startIndex
          : endPosition.index! - endRow.startIndex + 1
    }

    // 坐标信息（相对编辑器书写区），与公共查询共用视觉选区算法
    const rangeRects: RangeRect[] = this.getRangeRects(range)
    // 区域信息
    const zone = this.draw.getZone().getZone()
    // 表格信息
    const { isTable, trIndex, tdIndex, index } =
      this.position.getPositionContext()
    let tableElement: IElement | null = null
    if (isTable) {
      const originalElementList = this.draw.getOriginalElementList()
      const originTableElement = originalElementList[index!] || null
      if (originTableElement) {
        tableElement = zipElementList([originTableElement])[0]
      }
    }
    // 标题信息
    let titleId: string | null = null
    let titleStartPageNo: number | null = null
    let start = startIndex
    while (start > 0) {
      const curElement = elementList[start]
      const preElement = elementList[start - 1]
      if (curElement.titleId && curElement.titleId !== preElement?.titleId) {
        titleId = curElement.titleId
        titleStartPageNo = positionList[start].pageNo
        break
      }
      start--
    }
    // 段落索引
    const startParagraphNo = getParagraphNo(elementList, startIndex)
    const endParagraphNo =
      startIndex === endIndex
        ? startParagraphNo
        : getParagraphNo(elementList, endIndex)
    return deepClone<RangeContext>({
      isCollapsed,
      startElement,
      endElement,
      startPageNo,
      endPageNo,
      startRowNo,
      endRowNo,
      startColNo,
      endColNo,
      rangeRects,
      zone,
      isTable,
      trIndex: trIndex ?? null,
      tdIndex: tdIndex ?? null,
      tableElement,
      selectionText,
      selectionElementList,
      titleId,
      titleStartPageNo,
      startParagraphNo,
      endParagraphNo
    })
  }

  public getRangeRow(): IElement[] | null {
    const rowElementList = this.range.getRangeRowElementList()
    return rowElementList
      ? zipElementList(getNonDeletedElementList(rowElementList), {
          isClone: false
        })
      : null
  }

  public getRangeParagraph(): IElement[] | null {
    const paragraphElementList = this.range.getRangeParagraphElementList()
    return paragraphElementList
      ? zipElementList(getNonDeletedElementList(paragraphElementList), {
          isClone: false
        })
      : null
  }

  public getSurroundElementList(
    option: IGetSurroundElementListOption = {}
  ): IElement[] | null {
    const { startIndex, endIndex } = this.range.getRange()
    if (!~startIndex && !~endIndex) return null
    const { direction = SurroundPosition.BEFORE, length = 1 } = option
    const elementList = this.draw.getElementList()
    // 光标位于元素startIndex与startIndex+1之间，前方向含startIndex自身
    let surroundElementList: IElement[]
    if (direction === SurroundPosition.BEFORE) {
      const end = startIndex + 1
      surroundElementList = elementList.slice(Math.max(0, end - length), end)
    } else {
      surroundElementList = elementList.slice(
        endIndex + 1,
        endIndex + 1 + length
      )
    }
    return zipElementList(getNonDeletedElementList(surroundElementList), {
      isClone: false
    })
  }

  public getKeywordRangeList(payload: string): IRange[] {
    return this.range.getKeywordRangeList(payload)
  }

  public getKeywordContext(payload: string): ISearchResultContext[] | null {
    const rangeList = this.getKeywordRangeList(payload)
    if (!rangeList.length) return null
    const searchResultContextList: ISearchResultContext[] = []
    const positionList = this.position.getOriginalMainPositionList()
    const elementList = this.draw.getOriginalMainElementList()
    for (let r = 0; r < rangeList.length; r++) {
      const range = rangeList[r]
      const { startIndex, endIndex, tableId, startTrIndex, startTdIndex } =
        range
      let keywordPositionList: IElementPosition[] = positionList
      if (range.tableId) {
        const tableElement = elementList.find(el => el.id === tableId)
        if (tableElement) {
          keywordPositionList =
            tableElement.trList?.[startTrIndex!]?.tdList?.[startTdIndex!]
              ?.positionList || []
        }
      }
      // 获取关键词始末位置
      const startPosition = deepClone(keywordPositionList[startIndex])
      const endPosition = deepClone(keywordPositionList[endIndex])
      searchResultContextList.push({
        range,
        startPosition,
        endPosition
      })
    }
    return searchResultContextList
  }

  public pageMode(payload: PageMode) {
    this.draw.setPageMode(payload)
  }

  public pageLayout(payload: PageLayout) {
    this.draw.setPageLayout(payload)
  }

  public setColumns(config: IColumnOption | null) {
    this.draw.setColumnConfig(config)
    this.draw.render({
      isSubmitHistory: false,
      isSetCursor: false
    })
  }

  public getColumns(): IColumnOption | null {
    const layout = this.draw.getColumnLayout()
    if (!layout) return null
    return {
      count: layout.count,
      gap: layout.gap,
      separator: layout.separator
    }
  }

  public pageScale(scale: number) {
    if (scale === this.options.scale) return
    this.draw.setPageScale(scale)
  }

  public pageScaleRecovery() {
    const { scale } = this.options
    if (scale !== 1) {
      this.draw.setPageScale(1)
    }
  }

  public pageScaleMinus() {
    const { scale } = this.options
    const nextScale = scale * 10 - 1
    if (nextScale >= 5) {
      this.draw.setPageScale(nextScale / 10)
    }
  }

  public pageScaleAdd() {
    const { scale } = this.options
    const nextScale = scale * 10 + 1
    if (nextScale <= 30) {
      this.draw.setPageScale(nextScale / 10)
    }
  }

  public paperSize(width: number, height: number) {
    this.draw.setPaperSize(width, height)
  }

  public paperDirection(payload: PaperDirection) {
    this.draw.setPaperDirection(payload)
  }

  public pageDirection(payload: PaperDirection | null) {
    this.draw.setPageDirection(payload)
  }

  public getPaperMargin(): number[] {
    return this.options.margins
  }

  public setPaperMargin(payload: IMargin) {
    return this.draw.setPaperMargin(payload)
  }

  public setMainBadge(payload: IBadge | null) {
    this.draw.getBadge().setMainBadge(payload)
    this.draw.render({
      isCompute: false,
      isSubmitHistory: false
    })
  }

  public setAreaBadge(payload: IAreaBadge[]) {
    this.draw.getBadge().setAreaBadgeMap(payload)
    this.draw.render({
      isCompute: false,
      isSubmitHistory: false
    })
  }

  public insertElementList(
    payload: IElement[],
    options: IInsertElementListOption = {}
  ) {
    if (!payload.length) return
    const isDisabled = this.draw.isReadonly() || this.draw.isDisabled()
    if (isDisabled) return
    const { isReplace = true, ignoreContextKeys } = options
    // 如果配置不替换时，需收缩选区至末尾
    if (!isReplace) {
      this.range.shrinkRange()
    }
    const cloneElementList = deepClone(payload)
    // 格式化上下文信息
    const { startIndex } = this.range.getRange()
    const elementList = this.draw.getElementList()
    formatElementContext(elementList, cloneElementList, startIndex, {
      ignoreContextKeys,
      isBreakWhenWrap: true,
      editorOptions: this.options
    })
    this.draw.insertElementList(cloneElementList, options)
  }

  public appendElementList(
    elementList: IElement[],
    options?: IAppendElementListOption
  ) {
    if (!elementList.length) return
    const isReadonly = this.draw.isReadonly()
    if (isReadonly) return
    const cloneElementList = deepClone(elementList)
    this.draw.appendElementList(cloneElementList, options)
  }

  public updateElementById(payload: IUpdateElementByIdOption) {
    const { id, conceptId } = payload
    if (!id && !conceptId) return
    const updateElementInfoList: {
      elementList: IElement[]
      index: number
    }[] = []
    function getElementInfoById(elementList: IElement[]) {
      let i = 0
      while (i < elementList.length) {
        const element = elementList[i]
        i++
        if (isElementTraceDeleted(element)) continue
        if (element.type === ElementType.TABLE) {
          const trList = element.trList!
          for (let r = 0; r < trList.length; r++) {
            const tr = trList[r]
            for (let d = 0; d < tr.tdList.length; d++) {
              const td = tr.tdList[d]
              getElementInfoById(td.value)
            }
          }
        }
        if (
          (id && element.id === id) ||
          (conceptId && element.conceptId === conceptId)
        ) {
          updateElementInfoList.push({
            elementList,
            index: i - 1
          })
        }
      }
    }
    // 优先正文再页眉页脚
    const data = [
      this.draw.getOriginalMainElementList(),
      this.draw.getHeaderElementList(),
      this.draw.getFooterElementList()
    ]
    for (const elementList of data) {
      getElementInfoById(elementList)
    }
    // 更新内容
    if (!updateElementInfoList.length) return
    for (let i = 0; i < updateElementInfoList.length; i++) {
      const { elementList, index } = updateElementInfoList[i]
      // 重新格式化元素
      const oldElement = elementList[index]
      // 简易独立元素直接修改属性，不走格式化
      if (
        oldElement.type === ElementType.BLOCK ||
        oldElement.type === ElementType.IMAGE ||
        oldElement.type === ElementType.LATEX
      ) {
        elementList[index] = {
          ...oldElement,
          ...payload.properties,
          type: oldElement.type
        }
      } else {
        const newElement = zipElementList(
          [
            {
              ...oldElement,
              ...payload.properties
            }
          ],
          {
            extraPickAttrs: ['id']
          }
        )
        // 区域上下文提取
        cloneProperty<IElement>(AREA_CONTEXT_ATTR, oldElement, newElement[0])
        formatElementList(newElement, {
          isHandleFirstElement: false,
          editorOptions: this.options
        })
        elementList[index] = newElement[0]
      }
    }
    this.draw.render({
      isSetCursor: false
    })
  }

  public deleteElementById(payload: IDeleteElementByIdOption) {
    const { id, conceptId } = payload
    if (!id && !conceptId) return
    let isExistDelete = false
    const deleteElement = (elementList: IElement[]) => {
      let i = 0
      while (i < elementList.length) {
        const element = elementList[i]
        if (element.type === ElementType.TABLE) {
          const trList = element.trList!
          for (let r = 0; r < trList.length; r++) {
            const tr = trList[r]
            for (let d = 0; d < tr.tdList.length; d++) {
              const td = tr.tdList[d]
              deleteElement(td.value)
            }
          }
        }
        if (
          (id && element.id === id) ||
          (conceptId && element.conceptId === conceptId)
        ) {
          isExistDelete = true
          const length = elementList.length
          this.draw.deleteElementList(elementList, i, 1, {
            isIgnoreDeletedRule: true
          })
          // 硬删除splice后下一元素滑入当前位置，i保持不变；软删除（留痕）元素保留原位才推进
          if (elementList.length === length) {
            i++
          }
          continue
        }
        i++
      }
    }
    // 优先正文再页眉页脚
    const data = [
      this.draw.getOriginalMainElementList(),
      this.draw.getHeaderElementList(),
      this.draw.getFooterElementList()
    ]
    for (const elementList of data) {
      deleteElement(elementList)
    }
    if (!isExistDelete) return
    this.draw.render({
      isSetCursor: false
    })
  }

  public getElementById(payload: IGetElementByIdOption): IElement[] {
    const { id, conceptId } = payload
    const result: IElement[] = []
    if (!id && !conceptId) return result
    const getElement = (elementList: IElement[]) => {
      let i = 0
      while (i < elementList.length) {
        const element = elementList[i]
        i++
        if (isElementTraceDeleted(element)) continue
        if (element.type === ElementType.TABLE) {
          const trList = element.trList!
          for (let r = 0; r < trList.length; r++) {
            const tr = trList[r]
            for (let d = 0; d < tr.tdList.length; d++) {
              const td = tr.tdList[d]
              getElement(td.value)
            }
          }
        }
        if (
          (id && element.id !== id) ||
          (conceptId && element.conceptId !== conceptId)
        ) {
          continue
        }
        result.push(element)
      }
    }
    const data = [
      this.draw.getHeaderElementList(),
      this.draw.getOriginalMainElementList(),
      this.draw.getFooterElementList()
    ]
    for (const elementList of data) {
      getElement(elementList)
    }
    return zipElementList(result, {
      extraPickAttrs: ['id']
    })
  }

  public setValue(payload: Partial<IEditorData>, options?: ISetValueOption) {
    this.draw.setValue(payload, options)
  }

  /**
   * 需求 8.5：按单元格 name 更新子表数据。
   * data 行数 = 【表数据】行数；支持二维数组与对象数组两种形式（对象数组按表头 key 映射）。
   * 写入后触发联动重算与重绘。
   */
  public setChildTable(payload: {
    name: string
    data: unknown[][] | Record<string, unknown>[]
  }): void {
    const { name, data } = payload
    // 需求 8.5：数据恒写入 td.childData，不依赖当前模式。
    // 编辑模式仍只渲染表头占位符（由 Draw.computeRowList 按 isEditMode 控制），
    // 但数据必须保留下来，否则切换表单/打印预览时子表会因空数据被隐藏。
    const zones: IElement[][] = [
      this.draw.getHeaderElementList(),
      this.draw.getOriginalMainElementList(),
      this.draw.getFooterElementList()
    ]
    for (const zone of zones) {
      const td = this._findTdByName(zone, name)
      if (td) {
        this._applyChildTable(td, data)
        this.draw.render()
        break
      }
    }
  }

  private _findTdByName(elementList: IElement[], name: string): ITd | null {
    for (const el of elementList) {
      if (el.type === ElementType.TABLE && el.trList) {
        for (const tr of el.trList) {
          for (const td of tr.tdList) {
            if (td.name === name) return td
          }
        }
      }
    }
    return null
  }

  private _applyChildTable(
    td: ITd,
    data: unknown[][] | Record<string, unknown>[]
  ): void {
    const structure = td.childTables
    if (!structure || !structure.header?.length) return
    const header = structure.header
    // 对象数组：每条对象 key 需与子表表头 key 匹配，按表头 key 顺序映射为行（缺失 key 取空值）
    const normalized: unknown[][] =
      data.length && !Array.isArray(data[0])
        ? (data as Record<string, unknown>[]).map(obj =>
            header.map(col => obj?.[col.key])
          )
        : (data as unknown[][])
    td.childData = normalized
    td.hasChild = true
    this._rebuildTdValue(td)
  }

  /**
   * 需求 8.4.2 / 8.4.3 / 8.2：按模式重建 hasChild 单元格的渲染内容。
   * - 非子表单元格：保留原 value，不修改（避免清空文本或产生空数组导致崩溃）
   * - 编辑模式：由 Draw.computeRowList 直接渲染网格占位符，不改 value
   * - 表单/只读模式：仅在确有子表结构时构建子表（n*(m+1) 格子）；表数据为空则 show=false
   */
  private _rebuildTdValue(td: ITd): void {
    if (!td.hasChild) return
    if (this.draw.getMode() === EditorMode.EDIT) return
    const structure = td.childTables
    if (structure?.header?.length) {
      const data = td.childData ?? []
      td.value = [
        buildChildTableElement(structure.header, data, {
          rowHeight: structure.rowHeight
        })
      ]
      // 需求 8.5 / 8.2：表数据非空则显示；为空则隐藏（编辑模式始终显示由 8.1.3 保证，
      // 此处仅非编辑模式生效）。写入数据后即便此前因空数据被隐藏，也应重新显示。
      td.show = data.length > 0
    } else {
      // 有 hasChild 但无结构：渲染为空白占位（有效单元素，避免空数组崩溃）
      td.value = [{ value: ZERO }]
    }
  }

  /**
   * 需求 8.4：保存单元格联动/子表配置。
   */
  public setCellConfig(payload: ISetCellConfigPayload): void {
    const zones: IElement[][] = [
      this.draw.getHeaderElementList(),
      this.draw.getOriginalMainElementList(),
      this.draw.getFooterElementList()
    ]
    let applied = false
    for (const zone of zones) {
      const td = this._findTdById(zone, payload.tdId)
      if (td) {
        this._mergeCellConfig(td, payload)
        // 联动/子表配置变化需重建单元格渲染内容（8.4.2/8.4.3）
        if (
          payload.hasChild !== undefined ||
          payload.childTables !== undefined
        ) {
          this._rebuildTdValue(td)
        }
        applied = true
        break
      }
    }
    if (applied) this.draw.render()
  }

  private _findTdById(elementList: IElement[], tdId: string): ITd | null {
    for (const el of elementList) {
      if (el.type === ElementType.TABLE && el.trList) {
        for (const tr of el.trList) {
          for (const td of tr.tdList) {
            if (td.id === tdId) return td
          }
        }
      }
    }
    return null
  }

  private _mergeCellConfig(td: ITd, payload: ISetCellConfigPayload): void {
    if (payload.enableLink !== undefined) td.enableLink = payload.enableLink
    if (payload.linkChildIds !== undefined)
      td.linkChildIds = payload.linkChildIds
    if (payload.show !== undefined) td.show = payload.show
    if (payload.hasChild !== undefined) td.hasChild = payload.hasChild
    if (payload.childTables !== undefined) td.childTables = payload.childTables
    if (payload.name !== undefined) td.name = payload.name
    if (payload.verticalAlign !== undefined)
      td.verticalAlign = payload.verticalAlign
    if (payload.borderTypes !== undefined) td.borderTypes = payload.borderTypes
    // 需求 8.7：仅含子表单元格的独立内边距（未设置则回退到全局 childTableTdPadding / tdPadding）
    if (payload.childTdPadding !== undefined)
      td.childTdPadding = payload.childTdPadding
  }

  public removeControl(payload?: IRemoveControlOption) {
    if (payload?.id || payload?.conceptId) {
      const { id, conceptId } = payload
      let isExistRemove = false
      const remove = (elementList: IElement[]) => {
        let i = elementList.length - 1
        while (i >= 0) {
          const element = elementList[i]
          if (element.type === ElementType.TABLE) {
            const trList = element.trList!
            for (let r = 0; r < trList.length; r++) {
              const tr = trList[r]
              for (let d = 0; d < tr.tdList.length; d++) {
                const td = tr.tdList[d]
                remove(td.value)
              }
            }
          }
          i--
          if (
            !element.control ||
            (id && element.controlId !== id) ||
            (conceptId && element.control.conceptId !== conceptId)
          ) {
            continue
          }
          isExistRemove = true
          this.draw.deleteElementList(elementList, i + 1, 1, {
            isIgnoreDeletedRule: true
          })
        }
      }
      const data = [
        this.draw.getHeaderElementList(),
        this.draw.getOriginalMainElementList(),
        this.draw.getFooterElementList()
      ]
      for (const elementList of data) {
        remove(elementList)
      }
      if (isExistRemove) {
        this.draw.render({
          isSetCursor: false
        })
      }
    } else {
      const { startIndex, endIndex } = this.range.getRange()
      if (startIndex !== endIndex) return
      const elementList = this.draw.getElementList()
      const element = elementList[startIndex]
      if (!element.controlId) return
      // 删除控件
      const control = this.draw.getControl()
      const newIndex = control.removeControl(startIndex)
      if (newIndex === null) return
      // 重新渲染
      this.range.setRange(newIndex, newIndex)
      this.draw.render({
        curIndex: newIndex
      })
    }
  }

  public translate(path: string): string {
    return this.i18n.t(path)
  }

  public setLocale(payload: string) {
    this.i18n.setLocale(payload)
  }

  public getLocale(): string {
    return this.i18n.getLocale()
  }

  public getCatalog(): Promise<ICatalog | null> {
    return this.workerManager.getCatalog()
  }

  public locationCatalog(titleId: string) {
    const elementList = this.draw.getOriginalElementList()

    function getPosition(
      elementList: IElement[],
      titleId: string
    ): (IRange & IPositionContext) | null {
      for (let e = 0; e < elementList.length; e++) {
        const element = elementList[e]
        if (element.type === ElementType.TABLE) {
          const trList = element.trList!
          for (let r = 0; r < trList.length; r++) {
            const tr = trList[r]
            for (let d = 0; d < tr.tdList.length; d++) {
              const td = tr.tdList[d]
              const range = getPosition(td.value, titleId)
              if (range) {
                return {
                  ...range,
                  isTable: true,
                  index: e,
                  trIndex: r,
                  tdIndex: d,
                  tdId: td.id,
                  trId: tr.id,
                  tableId: element.id
                }
              }
            }
          }
        }
        // 找到标题末尾
        if (element.titleId === titleId) {
          let newIndex = e
          while (newIndex < elementList.length) {
            if (elementList[newIndex + 1]?.titleId !== titleId) {
              return {
                isTable: false,
                startIndex: newIndex,
                endIndex: newIndex
              }
            }
            newIndex++
          }
        }
      }
      return null
    }

    const context = getPosition(elementList, titleId)
    if (!context) return
    const {
      isTable,
      index,
      startTdIndex,
      endTdIndex,
      startTrIndex,
      endTrIndex,
      trIndex,
      tdIndex,
      tdId,
      trId,
      tableId,
      endIndex
    } = context
    this.position.setPositionContext({
      isTable,
      index,
      trIndex,
      tdIndex,
      tdId,
      trId,
      tableId
    })
    this.range.setRange(
      endIndex,
      endIndex,
      tableId,
      startTdIndex,
      endTdIndex,
      startTrIndex,
      endTrIndex
    )
    this.draw.render({
      curIndex: endIndex,
      isCompute: false,
      isSubmitHistory: false
    })
  }

  public wordTool() {
    const elementList = this.draw.getMainElementList()
    let isApply = false
    for (let i = 0; i < elementList.length; i++) {
      const element = elementList[i]
      // 删除空行、行首空格
      if (element.value === ZERO) {
        while (i + 1 < elementList.length) {
          const nextElement = elementList[i + 1]
          if (nextElement.value !== ZERO && nextElement.value !== NBSP) break
          elementList.splice(i + 1, 1)
          isApply = true
        }
      }
    }
    if (!isApply) {
      // 避免输入框光标丢失
      const isCollapsed = this.range.getIsCollapsed()
      this.draw.getCursor().drawCursor({
        isShow: isCollapsed
      })
    } else {
      this.draw.render({
        isSetCursor: false
      })
    }
  }

  public setHTML(payload: Partial<IEditorHTML>) {
    const { header, main, footer } = payload
    const innerWidth = this.draw.getOriginalInnerWidth()
    // 不设置值时数据为undefined，避免覆盖当前数据
    const getElementList = (htmlText?: string) =>
      htmlText !== undefined
        ? getElementListByHTML(htmlText, {
            innerWidth
          })
        : undefined
    this.setValue({
      header: getElementList(header),
      main: getElementList(main),
      footer: getElementList(footer)
    })
  }

  public setGroup(): string | null {
    return this.draw.getGroup().setGroup()
  }

  public deleteGroup(groupId: string) {
    this.draw.getGroup().deleteGroup(groupId)
  }

  public getGroupIds(): Promise<string[]> {
    return this.draw.getWorkerManager().getGroupIds()
  }

  public getGroupRectList(groupId: string): RangeRect[] | null {
    const elementList = this.draw.getOriginalMainElementList()
    const context = this.draw
      .getGroup()
      .getContextByGroupId(elementList, groupId)
    if (!context) return null
    const { isTable, index, trIndex, tdIndex, endIndex } = context
    // 组所在的元素列表（主体或表格单元格内）
    const groupElementList = isTable
      ? elementList[index!].trList![trIndex!].tdList[tdIndex!].value
      : elementList
    // 组的起始索引
    let startIndex = endIndex
    while (
      startIndex > 0 &&
      groupElementList[startIndex - 1]?.groupIds?.includes(groupId)
    ) {
      startIndex--
    }
    // 组的位置信息列表
    const positionList = isTable
      ? this.position.getTableTdByContext(elementList, context)?.positionList ||
        []
      : this.position.getOriginalMainPositionList()
    const groupPositionList = positionList.slice(startIndex, endIndex + 1)
    if (!groupPositionList.length) return null
    // 坐标信息（相对编辑器书写区，与 getRangeContext 的 rangeRects 坐标基准一致），
    // 跨行/跨页拆分为多个矩形
    const rectList: RangeRect[] = []
    let currentRowNo: number | null = null
    let currentPageNo: number | null = null
    let currentX = 0
    let rect: RangeRect | null = null
    for (let p = 0; p < groupPositionList.length; p++) {
      const {
        rowNo,
        pageNo,
        coordinate: { leftTop, rightTop },
        lineHeight
      } = groupPositionList[p]
      if (currentRowNo !== rowNo || currentPageNo !== pageNo) {
        if (rect) {
          rectList.push(rect)
        }
        const pageOffset = this.draw.getPageOffset(pageNo, true)
        rect = {
          x: leftTop[0] + pageOffset.x,
          y: leftTop[1] + pageOffset.y,
          width: rightTop[0] - leftTop[0],
          height: lineHeight
        }
        currentRowNo = rowNo
        currentPageNo = pageNo
        currentX = leftTop[0]
      } else {
        rect!.width = rightTop[0] - currentX
      }
    }
    if (rect) {
      rectList.push(rect)
    }
    return rectList
  }

  public locationGroup(groupId: string) {
    const elementList = this.draw.getOriginalMainElementList()
    const context = this.draw
      .getGroup()
      .getContextByGroupId(elementList, groupId)
    if (!context) return
    const { isTable, index, trIndex, tdIndex, tdId, trId, tableId, endIndex } =
      context
    this.position.setPositionContext({
      isTable,
      index,
      trIndex,
      tdIndex,
      tdId,
      trId,
      tableId
    })
    this.range.setRange(endIndex, endIndex)
    this.draw.render({
      curIndex: endIndex,
      isCompute: false,
      isSubmitHistory: false
    })
  }

  public setZone(zone: EditorZone) {
    this.draw.getZone().setZone(zone)
  }

  public getControlValue(
    payload: IGetControlValueOption
  ): IGetControlValueResult | null {
    return this.draw.getControl().getValueById(payload)
  }

  // 读取控件占位符文字专属字体/字号（无统一设置时返回 null）
  public getControlPlaceholderStyle(payload: { id: string }) {
    return this.draw.getControl().getPlaceholderStyleById(payload.id)
  }

  /**
   * 初始化图片替换：内部写入不生成撤销检查点，结束后仅把目标控件的当前图片值
   * 刷入已有检查点，避免之后撤销文本时把初始化的图片一起还原。
   */
  public executeInitialImageReplacement(ids: string[], fn: () => void) {
    const options = this.options
    const originMaxRecordCount = options.historyMaxRecordCount
    options.historyMaxRecordCount = 0
    try {
      fn()
    } finally {
      options.historyMaxRecordCount = originMaxRecordCount
      this.draw.rebaseHistoryImageValues(ids)
    }
  }

  public setControlValue(payload: ISetControlValueOption) {
    this.draw.getControl().setValueListById([payload])
  }

  public setControlValueList(payload: ISetControlValueOption[]) {
    this.draw.getControl().setValueListById(payload)
  }

  // 需求19：清除所有临时批注样式（setControlContentByPlaceholder 追加的内容），并触发重绘
  public clearAnnotation() {
    this.draw.clearAnnotationStyles()
    this.draw.render({ isSubmitHistory: false })
  }

  // 需求 3：获取所有带 placeholder 的文本控件值
  public getControlsValue(): IControlPlaceholderValue[] {
    return this.draw.getControl().getControlsValue()
  }

  // 需求 4/5：按 placeholder 查找并替换控件值（含图片单元格自适应）
  public replaceControlValue(
    payload: IReplaceControlValueOption
  ): Promise<IReplaceControlResult> {
    return this.draw.getControl().replaceControlValue(payload)
  }

  public setControlExtension(payload: ISetControlExtensionOption) {
    this.draw.getControl().setExtensionListById([payload])
  }

  public setControlExtensionList(payload: ISetControlExtensionOption[]) {
    this.draw.getControl().setExtensionListById(payload)
  }

  public setControlProperties(payload: ISetControlProperties) {
    this.draw.getControl().setPropertiesListById([payload])
  }

  // 需求 4.2：删除图片控件内指定图片并通知宿主（只读/表单模式右键删除）
  public deleteControlImage(payload: {
    controlId: string
    /** 图片元素在当前渲染元素列表中的索引 */
    elementIndex: number
    /** 当前删除的图像 base64 */
    deletedImageValue: string
  }) {
    const { controlId, elementIndex, deletedImageValue } = payload
    // 计算被删图片在控件值内的序位
    const elementList = this.draw.getElementList()
    let order = -1
    let count = 0
    for (let i = 0; i < elementList.length; i++) {
      const el = elementList[i]
      if (el.controlId === controlId && el.type === ElementType.IMAGE) {
        if (i === elementIndex) order = count
        count++
      }
    }
    if (!~order) return
    const results = this.getControlValue({ id: controlId })
    if (!results?.length) return
    const target = results[0]
    const imageElements = (target.elementList ?? []).filter(
      el => el.type === ElementType.IMAGE
    )
    if (order >= imageElements.length) return
    const remainImages = imageElements.filter((_, i) => i !== order)
    this.setControlValue({
      id: controlId,
      value: deepClone(remainImages),
      isSubmitHistory: false
    })
    const eventBus = this.draw.getEventBus()
    if (eventBus.isSubscribe('controlImageDelete')) {
      eventBus.emit('controlImageDelete', {
        placeholder:
          typeof target.placeholder === 'string'
            ? target.placeholder
            : getElementListText(target.placeholder || []),
        deletedImageValue,
        control: target as unknown as IControl,
        values: remainImages
      })
    }
  }

  public setControlPropertiesList(payload: ISetControlProperties[]) {
    this.draw.getControl().setPropertiesListById(payload)
  }

  public updateRuleContext(payload: RuleContext) {
    this.draw.getCascadeManager().updateRuleContext(payload)
  }

  public validate(payload?: IValidateOption): IControlValidateResult[] {
    return this.draw.getValidate().execute(payload)
  }

  public clearValidate() {
    this.draw.getValidate().clearHighlight()
  }

  public setControlHighlight(payload: ISetControlHighlightOption) {
    this.draw.getControl().setHighlightList(payload)
    this.draw.render({
      isSubmitHistory: false
    })
  }

  public setBackend(payload: BackendType): void {
    this.draw.setBackend(payload)
  }

  public updateOptions(payload: IUpdateOption) {
    const newOption = mergeOption(payload)
    const prevBackend = this.options.backend
    Object.entries(newOption).forEach(([key, value]) => {
      // backend 只能通过 Draw.setBackend 同步切换渲染器，不能直接改配置
      if (key === 'backend') return
      Reflect.set(this.options, key, value)
    })
    if (payload.backend && payload.backend !== prevBackend) {
      this.draw.setBackend(payload.backend)
    } else {
      this.options.backend = prevBackend
    }
    // 占位符配置（size/font/color/maxLength）变更需重建占位符元素，使 render 立即生效
    if (payload.placeholder) {
      this.draw.refreshPlaceholder()
    }
    // 页面几何相关选项变更后必须重算页面画布与容器尺寸，否则内容溢出/尺寸异常
    // （仅在相关字段存在时才重算，避免无谓的 canvas 上下文重建）
    const pageSizeKeys = [
      'width',
      'height',
      'margins',
      'scale',
      'paperDirection',
      'pagePixelRatio'
    ]
    if (pageSizeKeys.some(key => key in payload)) {
      this.draw.refreshPageSize()
    }
    this.forceUpdate()
  }

  public getControlList(): IElement[] {
    return this.draw.getControl().getList()
  }

  /**
   * 需求 11：设置【全部】控件的可编辑状态。
   * 直接遍历文档内（含表格单元格）所有控件对象上的 control.editable，
   * 不依赖 controlId——模板加载初期 controlId 尚未分配时 getControlList 可能返回空，
   * 但初始化展开后会复用同一个 control 对象引用，因此此处写入的 editable 会在渲染后生效。
   * @returns 命中的控件数量
   */
  // 需求 11：记录“全部控件可编辑”的期望状态（sticky）。
  // 文档（重新）加载会重建控件对象导致 editable 被重置，因此每次内容变化后按此值持续重设，
  // 使只读锁定在 setData 重载后依然生效。最后一次调用决定最终值（last-call-wins）。
  private _desiredAllEditable: boolean | null = null
  private _allEditableStickyBound = false
  // 白名单解锁的 sticky 状态：每次内容变化（如 setData 重载）后，
  // 在“全部锁定”重设之后重新应用白名单解锁，避免白名单解锁被覆盖
  private _desiredEditableWhitelist: string[] | null = null
  private _desiredWhitelistEditable: boolean | null = null
  // 图片控件的 sticky 可编辑状态：一键设置全部图片控件可编辑/不可编辑，
  // 在“全部锁定”sticky 重设后仍保持，避免被覆盖
  private _desiredImageEditable: boolean | null = null

  public setAllControlsEditable(editable: boolean): number {
    this._desiredAllEditable = editable
    const count = this._applyAllEditable(editable)
    this._ensureAllEditableSticky()
    return count
  }

  private _applyAllEditable(editable: boolean): number {
    // 注意：getMainElementList() 是位置上下文敏感的（光标在表格内时只返回当前单元格
    // 的 td.value），会导致遍历漏掉大量控件。主列表必须用 getOriginalMainElementList()。
    const lists: IElement[][] = [
      this.draw.getHeader().getElementList(),
      this.draw.getOriginalMainElementList(),
      this.draw.getFooter().getElementList()
    ]
    let count = 0
    let changed = 0
    const walk = (elementList: IElement[]) => {
      for (const element of elementList) {
        if (element.type === ElementType.TABLE && element.trList) {
          for (const tr of element.trList) {
            for (const td of tr.tdList) {
              walk(td.value)
            }
          }
        }
        if (element.control) {
          count++
          if (element.control.editable !== editable) {
            element.control.editable = editable
            changed++
          }
        }
      }
    }
    for (const list of lists) walk(list)
    // 仅在实际发生变化时重渲染，避免每次内容变化都触发无谓刷新
    if (changed) this.forceUpdate()
    return count
  }

  // 按“全部锁定值 + 白名单解锁”的最终状态一次性设置控件 editable。
  // 仅在值变化时修改并 forceUpdate，避免 sticky 在每次 contentChange（含用户输入）时
  // 反复翻转 editable 导致重渲染、光标丢失。
  private _applyEditableState(): void {
    const allEditable = this._desiredAllEditable
    const whitelist = this._desiredEditableWhitelist
    const wlEditable = this._desiredWhitelistEditable ?? true
    const lists: IElement[][] = [
      this.draw.getHeader().getElementList(),
      this.draw.getOriginalMainElementList(),
      this.draw.getFooter().getElementList()
    ]
    let changed = 0
    const walk = (elementList: IElement[]) => {
      for (const element of elementList) {
        if (element.type === ElementType.TABLE && element.trList) {
          for (const tr of element.trList) {
            for (const td of tr.tdList) {
              walk(td.value)
            }
          }
        }
        if (element.control) {
          const ph =
            typeof element.control.placeholder === 'string'
              ? element.control.placeholder
              : getElementListText(element.control.placeholder || [])
          const inWhitelist = !!(whitelist && ph && whitelist.includes(ph))
          const isImage = element.control.imageControl === true
          // 优先级：占位符白名单 > 图片控件显式设置 > 全部锁定值（null 表示不干预）
          let target: boolean | null
          if (inWhitelist) {
            target = wlEditable
          } else if (isImage && this._desiredImageEditable !== null) {
            target = this._desiredImageEditable
          } else {
            target = allEditable
          }
          if (target !== null && element.control.editable !== target) {
            element.control.editable = target
            changed++
          }
        }
      }
    }
    for (const list of lists) walk(list)
    if (changed) this.forceUpdate()
  }

  private _ensureAllEditableSticky(): void {
    if (this._allEditableStickyBound) return
    this._allEditableStickyBound = true
    const handler = () => {
      if (this._desiredAllEditable === null) {
        this.draw.getEventBus().off('contentChange', handler)
        this._allEditableStickyBound = false
        return
      }
      // 按“全部锁定 + 白名单解锁”的最终状态一次性设置，仅在值变化时改并 forceUpdate，
      // 避免每次输入（contentChange）时反复翻转 editable 导致重渲染、光标丢失
      this._applyEditableState()
    }
    this.draw.getEventBus().on('contentChange', handler)
  }

  /**
   * 需求 11（补充）：一键设置【全部图片控件】（control.imageControl === true）是否可编辑。
   * 通过 _desiredImageEditable 参与 sticky，重载/内容变化后依然保持，避免被“全部锁定”覆盖。
   * @returns 命中的图片控件数量
   */
  public setAllImageControlsEditable(editable: boolean): number {
    this._desiredImageEditable = editable
    const count = this._applyImageEditable(editable)
    this._ensureAllEditableSticky()
    return count
  }

  // 遍历文档，对 imageControl === true 的控件设置 editable（仅在值变化时改并刷新）
  private _applyImageEditable(editable: boolean): number {
    const lists: IElement[][] = [
      this.draw.getHeader().getElementList(),
      this.draw.getOriginalMainElementList(),
      this.draw.getFooter().getElementList()
    ]
    let count = 0
    let changed = 0
    const walk = (elementList: IElement[]) => {
      for (const element of elementList) {
        if (element.type === ElementType.TABLE && element.trList) {
          for (const tr of element.trList) {
            for (const td of tr.tdList) {
              walk(td.value)
            }
          }
        }
        if (element.control && element.control.imageControl === true) {
          count++
          if (element.control.editable !== editable) {
            element.control.editable = editable
            changed++
          }
        }
      }
    }
    for (const list of lists) walk(list)
    if (changed) this.forceUpdate()
    return count
  }

  /**
   * 需求 11：按占位符集合设置控件可编辑状态（不依赖 controlId，直接遍历文档设置）。
   * @returns 命中的控件数量
   */
  public setControlsEditableByPlaceholders(
    placeholders: string[],
    editable: boolean
  ): number {
    // 记录白名单状态，供 sticky 在每次内容变化后重新应用（避免被全部锁定覆盖）
    this._desiredEditableWhitelist = placeholders
    this._desiredWhitelistEditable = editable
    const names = new Set(placeholders)
    const apply = (): {
      count: number
      allPlaceholders: string[]
      hits: string[]
    } => {
      const lists: IElement[][] = [
        this.draw.getHeader().getElementList(),
        this.draw.getOriginalMainElementList(),
        this.draw.getFooter().getElementList()
      ]
      let count = 0
      const allPlaceholders: string[] = []
      const hits: string[] = []
      const walk = (elementList: IElement[]) => {
        for (const element of elementList) {
          if (element.type === ElementType.TABLE && element.trList) {
            for (const tr of element.trList) {
              for (const td of tr.tdList) {
                walk(td.value)
              }
            }
          }
          if (element.control && element.control.placeholder) {
            const ph =
              typeof element.control.placeholder === 'string'
                ? element.control.placeholder
                : getElementListText(element.control.placeholder)
            if (!allPlaceholders.includes(ph)) allPlaceholders.push(ph)
            if (names.has(ph)) {
              element.control.editable = editable
              count++
              if (!hits.includes(ph)) hits.push(ph)
            }
          }
        }
      }
      for (const list of lists) walk(list)
      if (count) this.forceUpdate()
      return { count, allPlaceholders, hits }
    }
    const { count } = apply()
    if (count) {
      // 命中即确保 sticky handler 注册（含白名单重设逻辑）
      this._ensureAllEditableSticky()
      return count
    }
    // 与 setAllControlsEditable 同理：文档未加载时延迟到 contentChange 后再试
    const eventBus = this.draw.getEventBus()
    let tries = 0
    const retry = () => {
      if (tries++ >= 5) {
        eventBus.off('contentChange', retry)
        return
      }
      const r = apply()
      if (r.count) {
        // 命中后确保 sticky handler 注册
        this._ensureAllEditableSticky()
        eventBus.off('contentChange', retry)
      }
    }
    eventBus.on('contentChange', retry)
    return count
  }

  /**
   * 暴露事件总线，供上层在控件渲染完成后监听 contentChange 等事件
   */
  public getEventBus(): EventBus<EventBusMap> {
    return this.draw.getEventBus()
  }

  public locationControl(controlId: string, options?: ILocationControlOption) {
    function location(
      elementList: IElement[],
      zone: EditorZone
    ): ILocationPosition | null {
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
              const locationContext = location(td.value, zone)
              if (locationContext) {
                return {
                  ...locationContext,
                  positionContext: {
                    isTable: true,
                    index: i - 1,
                    trIndex: r,
                    tdIndex: d,
                    tdId: td.id,
                    trId: tr.id,
                    tableId: element.id
                  }
                }
              }
            }
          }
        }
        if (element?.controlId !== controlId) continue
        let curIndex = i - 1
        if (options?.position === LocationPosition.OUTER_AFTER) {
          // 控件外面最后
          if (
            !(
              element.controlComponent === ControlComponent.POSTFIX &&
              elementList[i + 1]?.controlComponent !==
                ControlComponent.POST_TEXT
            )
          ) {
            continue
          }
        } else if (options?.position === LocationPosition.OUTER_BEFORE) {
          // 控件外面最前
          curIndex -= 1
        } else if (options?.position === LocationPosition.AFTER) {
          // 控件内部最后
          curIndex -= 1
          if (
            element.controlComponent !== ControlComponent.PLACEHOLDER &&
            element.controlComponent !== ControlComponent.POSTFIX &&
            element.controlComponent !== ControlComponent.POST_TEXT
          ) {
            continue
          }
        } else {
          // 控件内部最前（默认）
          if (
            (element.controlComponent !== ControlComponent.PREFIX &&
              element.controlComponent !== ControlComponent.PRE_TEXT) ||
            elementList[i]?.controlComponent === ControlComponent.PREFIX ||
            elementList[i]?.controlComponent === ControlComponent.PRE_TEXT
          ) {
            continue
          }
        }
        return {
          zone,
          range: {
            startIndex: curIndex,
            endIndex: curIndex
          },
          positionContext: {
            isTable: false
          }
        }
      }
      return null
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
    for (const context of data) {
      const locationContext = location(context.elementList, context.zone)
      if (locationContext) {
        // 设置区域、上下文、光标信息
        this.setZone(locationContext.zone)
        this.position.setPositionContext(locationContext.positionContext)
        this.range.replaceRange(locationContext.range)
        this.draw.render({
          curIndex: locationContext.range.startIndex,
          isCompute: false,
          isSubmitHistory: false
        })
        break
      }
    }
  }

  public insertControl(payload: IElement) {
    const isDisabled = this.draw.isReadonly() || this.draw.isDisabled()
    if (isDisabled) return
    const cloneElement = deepClone(payload)
    // 格式化上下文信息
    const { startIndex } = this.range.getRange()
    const elementList = this.draw.getElementList()
    // 仅允许 TEXT 控件作为外层嵌套其他控件
    const anchorElement = elementList[startIndex]
    if (
      anchorElement?.controlId &&
      anchorElement.control?.type !== ControlType.TEXT &&
      cloneElement.type === ElementType.CONTROL &&
      elementList[startIndex + 1]?.controlId === anchorElement.controlId
    ) {
      return
    }
    const copyElement = getAnchorElement(elementList, startIndex)
    if (!copyElement) return
    const cloneAttr = [
      ...TABLE_CONTEXT_ATTR,
      ...EDITOR_ROW_ATTR,
      ...LIST_CONTEXT_ATTR,
      ...AREA_CONTEXT_ATTR
    ]
    cloneProperty<IElement>(cloneAttr, copyElement, cloneElement)
    // 插入控件（插入位置由 Draw.insertElementList 统一处理：光标落在换行符上
    // 时插入到换行之前，避免控件落入独立空段落而前后出现空行）
    this.draw.insertElementList([cloneElement])
  }

  public jumpControl(payload?: { direction?: MoveDirection }) {
    this.draw.getControl().initNextControl({
      direction: payload?.direction
    })
  }

  // 需求 21：按占位符滚动聚焦到其所在行。
  // 不传 placeholder 时，从 options.focusPlaceholder 读取配置（并受 modes 模式门控）；
  // 传入 placeholder 时直接使用（用于工具栏手动触发，跳过模式门控）。
  public scrollToPlaceholder(placeholder?: string, isFocus = true): boolean {
    const focusCfg = this.options.focusPlaceholder
    const targetPlaceholder = placeholder || focusCfg?.placeholder
    if (!targetPlaceholder) {
      return false
    }
    // 仅当从 option 读取（未显式传入）且配置了 modes 时，按当前模式门控
    if (
      !placeholder &&
      focusCfg?.modes &&
      focusCfg.modes.length > 0 &&
      !focusCfg.modes.includes(this.draw.getMode())
    ) {
      return false
    }
    // 是否聚焦：显式传参时用参数；从 option 读取时用配置（默认 true）
    const resolvedFocus = placeholder ? isFocus : (focusCfg?.isFocus ?? true)
    const controlId = this.draw
      .getControl()
      .getControlIdByPlaceholder(targetPlaceholder)
    if (!controlId) {
      return false
    }
    // 定位 zone/context/range（locationControl 基于原始列表定位，下面用渲染列表校正）
    this.locationControl(controlId)
    // 用「当前渲染元素列表」查找控件索引，确保与重算后的 positionList 对齐
    // （locationControl 基于原始元素列表定位，其索引可能与渲染后 positionList 错位，
    //  尤其是表格单元格内控件：表格 setCursor 走 getTableTdByContext(...).positionList[curIndex]）
    const elementList = this.draw.getElementList()
    let targetIndex = -1
    for (let i = 0; i < elementList.length; i++) {
      const el = elementList[i]
      if (el.controlId !== controlId) continue
      if (
        el.controlComponent === ControlComponent.PREFIX ||
        el.controlComponent === ControlComponent.PRE_TEXT
      ) {
        targetIndex = i
        break
      }
      if (targetIndex === -1) targetIndex = i
    }
    if (targetIndex >= 0) {
      this.range.replaceRange({
        startIndex: targetIndex,
        endIndex: targetIndex
      })
    }
    // 强制全量重算，刷新 positionList（含表格单元格）；isFocus 透传以控制是否聚焦
    this.draw.render({
      curIndex:
        targetIndex >= 0 ? targetIndex : this.range.getRange().startIndex,
      isCompute: true,
      isSetCursor: true,
      isSubmitHistory: false,
      isFocus: resolvedFocus
    })
    // 取重算后的光标坐标（setCursor 已按 zone/表格上下文正确设定），优先用光标坐标，
    // 回退到 positionList[targetIndex]，避免列表/渲染索引错位取到错误坐标
    const cursorPosition = this.position.getCursorPosition()
    const positionList = this.position.getPositionList()
    const fallbackPosition = targetIndex >= 0 ? positionList[targetIndex] : null
    const targetPosition = cursorPosition || fallbackPosition
    if (!targetPosition) {
      return false
    }
    // 直接滚动：显式设置滚动容器 scrollTop，使目标上边缘对齐到滚动容器可视区上边缘
    // （工具栏位于滚动容器之外，顶对齐即天然位于工具栏下方）。绕开 moveCursorToVisible 的「已在可视区」判定，保证一定能滚动到位
    const scrollContainer = findScrollContainer(this.draw.getContainer())
    const isDocumentScroll = scrollContainer === document.documentElement
    const scRect = scrollContainer.getBoundingClientRect()
    const pageOffset = this.draw.getPageOffset(targetPosition.pageNo).y
    const targetTop = targetPosition.coordinate.leftTop[1]
    let targetContentTop: number
    if (isDocumentScroll) {
      // 文档滚动：目标相对文档内容顶部的偏移 = 编辑器容器文档坐标 + 页偏移 + 元素偏移
      const innerTopInDoc =
        this.draw.getContainer().getBoundingClientRect().top +
        document.documentElement.scrollTop
      targetContentTop = innerTopInDoc + pageOffset + targetTop
    } else {
      // 容器滚动：编辑器容器即滚动容器的直接子元素，内容顶部偏移为 0，
      // targetContentTop 即目标在滚动内容中的偏移；令 scrollTop = 该偏移即可顶对齐
      targetContentTop = pageOffset + targetTop
    }
    // 期望 scrollTop = 目标内容偏移（顶对齐），并夹紧到 [0, 最大可滚动距离]
    const maxScrollTop = Math.max(
      0,
      scrollContainer.scrollHeight - scRect.height
    )
    const desiredScrollTop = Math.min(
      Math.max(0, targetContentTop),
      maxScrollTop
    )
    scrollContainer.scrollTo({ top: desiredScrollTop })
    // 聚焦（默认聚焦；resolvedFocus=false 时仅滚动不聚焦，render 已据 resolvedFocus 控制是否聚焦）
    if (resolvedFocus) {
      this.draw.getCursor().focus()
    }
    return true
  }

  // 需求 21：收集文档内去重占位符（用于工具栏选择聚焦目标）
  public getDistinctPlaceholders(): string[] {
    return this.draw.getControl().getDistinctPlaceholders()
  }

  // 按占位符名收集控件 id（联动样式配置使用）
  public getControlIdsByPlaceholders(placeholders: string[]): string[] {
    return this.draw.getControl().getControlIdsByPlaceholders(placeholders)
  }

  public getContainer(): HTMLDivElement {
    return this.draw.getContainer()
  }

  public getTitleValue(
    payload: IGetTitleValueOption
  ): IGetTitleValueResult | null {
    const { conceptId } = payload
    const result: IGetTitleValueResult = []
    const getValue = (elementList: IElement[], zone: EditorZone) => {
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
              getValue(td.value, zone)
            }
          }
        }
        if (isElementTraceDeleted(element)) continue
        if (element?.title?.conceptId !== conceptId) continue
        // 先查找到标题，后循环至同级或上级标题处停止
        const valueList: IElement[] = []
        let j = i
        while (j < elementList.length) {
          const nextElement = elementList[j]
          j++
          if (element.titleId === nextElement.titleId) continue
          if (
            nextElement.level &&
            titleOrderNumberMapping[nextElement.level] <=
              titleOrderNumberMapping[element.level!]
          ) {
            break
          }
          valueList.push(nextElement)
        }
        const nonDeletedValueList = getNonDeletedElementList(valueList)
        result.push({
          ...element.title!,
          value: getTextFromElementList(nonDeletedValueList),
          elementList: zipElementList(nonDeletedValueList, { isClone: false }),
          zone
        })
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

  public getPositionContextByEvent(
    evt: MouseEvent,
    options: IPositionContextByEventOption = {}
  ): IPositionContextByEventResult | null {
    const pointer = getPagePointer(evt, this.draw.getPageContainer())
    if (!pointer) return null
    const { isMustDirectHit = true } = options
    const positionContext = this.position.getPositionByXY({
      x: pointer.x,
      y: pointer.y,
      pageNo: pointer.pageNo
    })
    const {
      isDirectHit,
      isTable,
      index,
      trIndex,
      tdIndex,
      tdValueIndex,
      zone
    } = positionContext
    // 非直接命中或选区不一致时返回空值
    if (
      (isMustDirectHit && !isDirectHit) ||
      (zone && zone !== this.zone.getZone())
    ) {
      return null
    }
    // 命中元素信息
    let tableInfo: ITableInfoByEvent | null = null
    let element: IElement | null = null
    const elementList = this.draw.getOriginalElementList()
    let position: IElementPosition | null = null
    const positionList = this.position.getOriginalPositionList()
    if (isTable) {
      const td = elementList[index!].trList?.[trIndex!].tdList[tdIndex!]
      element = td?.value[tdValueIndex!] || null
      position = td?.positionList?.[tdValueIndex!] || null
      tableInfo = {
        element: elementList[index!],
        trIndex: trIndex!,
        tdIndex: tdIndex!
      }
    } else {
      element = elementList[index] || null
      position = positionList[index] || null
    }
    // 元素包围信息
    let rangeRect: RangeRect | null = null
    if (position) {
      const {
        pageNo,
        coordinate: { leftTop, rightTop },
        lineHeight
      } = position
      const pageOffset = this.draw.getPageOffset(pageNo, true)
      rangeRect = {
        x: leftTop[0] + pageOffset.x,
        y: leftTop[1] + pageOffset.y,
        width: rightTop[0] - leftTop[0],
        height: lineHeight
      }
    }
    return {
      pageNo: pointer.pageNo,
      element,
      rangeRect,
      tableInfo
    }
  }

  /** 需求 8.4：获取当前光标所在的单元格上下文（含 tdId/trId/tableId） */
  public getPositionContext(): IPositionContext {
    return this.position.getPositionContext()
  }

  /**
   * 需求 8.4：列出文档所有单元格及其当前联动/子表配置，
   * 供右键对话框做「定位当前单元格」与「联动子单元格候选」展示。
   */
  public getTableCells(): ITableCellInfo[] {
    const result: ITableCellInfo[] = []
    const zones = [
      this.draw.getHeaderElementList(),
      this.draw.getOriginalMainElementList(),
      this.draw.getFooterElementList()
    ]
    zones.forEach((elementList, zoneIndex) => {
      elementList.forEach(el => {
        if (el.type === ElementType.TABLE && el.trList) {
          el.trList.forEach((tr, trIndex) => {
            tr.tdList.forEach((td, tdIndex) => {
              result.push({
                tdId: td.id ?? '',
                name: td.name,
                label: `表${zoneIndex + 1} R${trIndex + 1}C${tdIndex + 1}`,
                enableLink: td.enableLink,
                linkChildIds: td.linkChildIds,
                show: td.show,
                hasChild: td.hasChild,
                childTables: td.childTables,
                width: td.width,
                verticalAlign: td.verticalAlign,
                borderTypes: td.borderTypes,
                childTdPadding: td.childTdPadding
              })
            })
          })
        }
      })
    })
    return result
  }

  /** 需求 8.4：联动「拾取模式」开关——开启后点击表格单元格仅上报 cellPick 事件 */
  public setLinkPicking(payload: boolean): void {
    this.draw.setLinkPicking(payload)
  }
  /** 需求 8.4：设置当前联动源单元格（拾取模式下橙色高亮） */
  public setLinkSource(tdId: string | null): void {
    this.draw.setLinkSource(tdId)
  }

  public insertTitle(payload: IElement) {
    const isDisabled = this.draw.isReadonly() || this.draw.isDisabled()
    if (isDisabled) return
    const cloneElement = deepClone(payload)
    // 格式化上下文信息
    const { startIndex } = this.range.getRange()
    const elementList = this.draw.getElementList()
    const copyElement = getAnchorElement(elementList, startIndex)
    if (!copyElement) return
    const cloneAttr = [
      ...TABLE_CONTEXT_ATTR,
      ...EDITOR_ROW_ATTR,
      ...LIST_CONTEXT_ATTR,
      ...AREA_CONTEXT_ATTR
    ]
    cloneElement.valueList?.forEach(valueItem => {
      cloneProperty<IElement>(cloneAttr, copyElement, valueItem)
    })
    // 插入标题
    this.draw.insertElementList([cloneElement])
  }

  public focus(payload?: IFocusOption) {
    // 需求19：聚焦时清除临时批注样式（用户开始编辑即视为临时标注结束）
    this.draw.clearAnnotationStyles()
    const {
      position = LocationPosition.AFTER,
      isMoveCursorToVisible = true,
      rowNo,
      range
    } = payload || {}
    let curIndex = -1
    if (range) {
      // 根据选区定位
      this.range.replaceRange(range)
      curIndex =
        position === LocationPosition.BEFORE ? range.startIndex : range.endIndex
    } else if (isNumber(rowNo)) {
      // 根据行号定位
      const rowList = this.draw.getOriginalRowList()
      curIndex =
        position === LocationPosition.BEFORE
          ? rowList[rowNo]?.startIndex
          : rowList[rowNo + 1]?.startIndex - 1
      if (!isNumber(curIndex)) return
      this.range.setRange(curIndex, curIndex)
    } else {
      // 默认文档首尾
      curIndex =
        position === LocationPosition.BEFORE
          ? 0
          : this.draw.getOriginalMainElementList().length - 1
      this.range.setRange(curIndex, curIndex)
    }
    // 光标存在且闭合时定位
    const renderParams: IDrawOption = {
      isCompute: false,
      isSetCursor: false,
      isSubmitHistory: false
    }
    if (isMoveCursorToVisible && ~curIndex && this.range.getIsCollapsed()) {
      renderParams.curIndex = curIndex
      renderParams.isSetCursor = true
    }
    this.draw.render(renderParams)
  }

  public insertArea(payload: IInsertAreaOption) {
    return this.draw.getArea().insertArea(payload)
  }

  public insertFootnote(payload: IInsertFootnoteOption) {
    return this.draw.getFootnote().insertFootnote(payload)
  }

  public setFootnoteValue(payload: ISetFootnoteValueOption) {
    return this.draw.getFootnote().setFootnoteValue(payload)
  }

  public getFootnoteValue(payload: IGetFootnoteValueOption) {
    return this.draw.getFootnote().getFootnoteValue(payload)
  }

  public locationFootnote(id: string, options?: ILocationFootnoteOption) {
    return this.draw.getFootnote().locationFootnote(id, options)
  }

  public insertTextBox(payload: IInsertTextBoxOption = {}) {
    return this.draw.getTextBox().insertTextBox(payload)
  }

  public setTextBoxValue(payload: ISetTextBoxValueOption) {
    this.draw.getTextBox().setTextBoxValue(payload)
  }

  public getTextBoxValue(payload: IGetTextBoxValueOption) {
    return this.draw.getTextBox().getTextBoxValue(payload)
  }

  public setTextBoxProperties(payload: ISetTextBoxPropertiesOption) {
    this.draw.getTextBox().setTextBoxProperties(payload)
  }

  public locationTextBox(id: string, options?: ILocationTextBoxOption) {
    this.draw.getTextBox().locationTextBox(id, options)
  }

  public deleteTextBox() {
    this.draw.getTextBox().deleteTextBox()
  }

  public setAreaValue(payload: ISetAreaValueOption) {
    return this.draw.getArea().setAreaValue(payload)
  }

  public setAreaProperties(payload: ISetAreaPropertiesOption) {
    this.draw.getArea().setAreaProperties(payload)
  }

  public deleteArea(options?: IDeleteAreaOption) {
    this.draw.getArea().deleteArea(options)
  }

  public locationArea(areaId: string, options?: ILocationAreaOption) {
    // 区域在最后时，如果后面没有元素是否追加换行符
    if (
      options?.isAppendLastLineBreak &&
      options?.position === LocationPosition.OUTER_AFTER
    ) {
      const elementList = this.draw.getOriginalMainElementList()
      if (elementList[elementList.length - 1].areaId === areaId) {
        this.draw.appendElementList(
          [
            {
              value: ZERO
            }
          ],
          {
            isSubmitHistory: false
          }
        )
      }
    }
    // 获取区域位置
    const context = this.draw.getArea().getContextByAreaId(areaId, options)
    if (!context) return
    const {
      range: { endIndex }
    } = context
    this.position.setPositionContext({
      isTable: false
    })
    this.range.setRange(endIndex, endIndex)
    this.draw.render({
      curIndex: endIndex,
      isSetCursor: true,
      isCompute: false,
      isSubmitHistory: false
    })
  }

  // 清空涂鸦信息
  public clearGraffiti() {
    this.draw.getGraffiti().clear()
    // 涂鸦模式下重新渲染
    if (this.draw.isGraffitiMode()) {
      this.draw.render({
        isCompute: false,
        isSetCursor: false,
        isSubmitHistory: false
      })
    }
  }

  // 切换留痕记录开关；payload 省略时切换当前状态
  public toggleTrace(payload?: boolean) {
    const next =
      payload === undefined ? this.draw.getOptions().trace.disabled : payload
    this.draw.setTraceEnabled(next)
  }

  // 对比两个版本的文档数据，切换到留痕模式展示内容差异
  public compare(payload: IComparePayload) {
    // 缺省取当前编辑器内容时先清洗：剔除软删除元素、剥离留痕记录，保证幂等
    const newData =
      payload.newData ?? getNonTraceElementList(this.getValue().data.main)
    const merged = compareElementList(payload.oldData, newData)
    this.draw.setValue({ main: merged })
    this.draw.setMode(EditorMode.TRACE)
  }

  // 切换标尺显示；payload 省略时切换当前状态
  public toggleRuler(payload?: boolean) {
    const next =
      payload === undefined ? this.draw.getOptions().ruler.disabled : payload
    this.draw.setRulerEnabled(next)
  }
}
