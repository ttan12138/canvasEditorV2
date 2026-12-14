import { version } from '../../../../package.json'
import { WRAP, ZERO } from '../../dataset/constant/Common'
import { resolveCellShow } from './particle/table/linkage'
import { buildChildTableElement } from './particle/table/childTable'

/**
 * 需求 8.4：收集整篇文档（含嵌套子表）中所有 enableLink 单元格的 linkChildIds，
 * 汇总为「联动子单元格」集合，用于跨表格高亮可视化。
 */
function collectLinkTargetIds(elementList: IElement[]): Set<string> {
  const targets = new Set<string>()
  const walk = (list: IElement[]) => {
    for (const el of list) {
      if (el.type === ElementType.TABLE && el.trList) {
        for (const tr of el.trList) {
          for (const td of tr.tdList) {
            if (td.enableLink && td.linkChildIds) {
              for (const cid of td.linkChildIds) targets.add(cid)
            }
            if (td.value) walk(td.value)
          }
        }
      }
    }
  }
  walk(elementList)
  return targets
}
import { RowFlex } from '../../dataset/enum/Row'
import { TextDirection } from '../../dataset/enum/TextDirection'
import {
  getBidiRunDirection,
  getVisualRangeRects
} from '../bidi/resolver/BidiGeometry'
import {
  IAppendElementListOption,
  IComputeRange,
  IComputeRowListPayload,
  IDrawFloatPayload,
  IDrawOption,
  IDrawPagePayload,
  IDrawRowPayload,
  IGetImageOption,
  IGetOriginValueOption,
  IGetValueOption,
  IPainterOption
} from '../../interface/Draw'
import {
  IEditorData,
  IEditorOption,
  IEditorResult,
  ISetValueOption
} from '../../interface/Editor'
import { ISetControlValueOption } from '../../interface/Control'
import {
  IElement,
  IElementFillRect,
  IElementMetrics,
  IElementPosition,
  IElementStyle,
  ISpliceElementListOption,
  IInsertElementListOption
} from '../../interface/Element'
import { IMarkElementListDeletedOption } from '../../interface/Trace'
import { IRow, IRowComputeState, IRowElement } from '../../interface/Row'
import { IColumnLayout, IColumnOption } from '../../interface/Column'
import { ColumnManager } from './column/ColumnManager'
import { IncrementalRowComputer } from './IncrementalRowComputer'
import { ScaledRowComputer } from './ScaledRowComputer'
import { LayoutEngine } from '../layout/LayoutEngine'
import { PageLayoutManager } from '../layout/PageLayout'
import { TextMeasurer } from '../layout/TextMeasurer'
import { createBackend } from '../render/BackendFactory'
import type { IRenderBackend, RenderPage } from '../render/RenderBackend'
import { DisplayList } from '../render/model/DisplayList'
import { IRenderContext } from '../render/model/RenderContext'
import {
  buildLayerKey,
  buildPageKey,
  buildRepeatHeaderKey,
  buildRowKey,
  buildTableFragmentKey,
  buildZoneKey
} from '../render/svg/scene/SceneKey'
import {
  convertStringToBase64,
  deepClone,
  findScrollContainer,
  nextTick
} from '../../utils'
import { Cursor } from '../cursor/Cursor'
import { CanvasEvent } from '../event/CanvasEvent'
import { GlobalEvent } from '../event/GlobalEvent'
import { HistoryManager } from '../history/HistoryManager'
import {
  ElementListSnapshot,
  HistoryDirection,
  restoreHistoryElementList
} from '../history/ElementListSnapshot'
import { Listener } from '../listener/Listener'
import { Position } from '../position/Position'
import { RangeManager } from '../range/RangeManager'
import { Background } from './frame/Background'
import { Highlight } from './richtext/Highlight'
import { Margin } from './frame/Margin'
import { Search } from './interactive/Search'
import { Spellcheck } from './interactive/Spellcheck'
import { Strikeout } from './richtext/Strikeout'
import { Underline } from './richtext/Underline'
import { ElementType } from '../../dataset/enum/Element'
import { TraceType } from '../../dataset/enum/Trace'
import { ImageParticle } from './particle/ImageParticle'
import { LaTexParticle } from './particle/latex/LaTexParticle'
import { TextParticle } from './particle/TextParticle'
import { PageNumber } from './frame/PageNumber'
import { ScrollObserver } from '../observer/ScrollObserver'
import { SelectionObserver } from '../observer/SelectionObserver'
import { TableParticle } from './particle/table/TableParticle'
import { TablePaging } from './particle/table/TablePaging'
import { TableTool } from './particle/table/TableTool'
import { Ruler } from './ruler/Ruler'
import { HyperlinkParticle } from './particle/HyperlinkParticle'
import { HintParticle } from './particle/HintParticle'
import { TraceParticle } from './particle/TraceParticle'
import { LabelParticle } from './particle/LabelParticle'
import { Header } from './frame/Header'
import { SuperscriptParticle } from './particle/SuperscriptParticle'
import { SubscriptParticle } from './particle/SubscriptParticle'
import { SeparatorParticle } from './particle/SeparatorParticle'
import { PageBreakParticle } from './particle/PageBreakParticle'
import { Watermark } from './frame/Watermark'
import { WatermarkLayer } from '../../dataset/enum/Watermark'
import {
  BackendType,
  EditorComponent,
  EditorMode,
  EditorZone,
  PageLayout,
  PageMode,
  PaperDirection,
  WordBreak
} from '../../dataset/enum/Editor'
import { Control } from './control/Control'
import { CascadeManager } from '../cascade/CascadeManager'
import { ConditionManager } from '../condition/ConditionManager'
import { CONDITION_STYLE_KEYS } from '../../interface/Condition'
import { Validate } from '../validate/Validate'
import {
  getSlimCloneElementList,
  pickSurroundElementList,
  zipElementList
} from '../../utils/element'
import { CheckboxParticle } from './particle/CheckboxParticle'
import { RadioParticle } from './particle/RadioParticle'
import { DeepRequired, IPadding } from '../../interface/Common'
import {
  ControlComponent,
  ControlIndentation
} from '../../dataset/enum/Control'
import {
  deleteSurroundElementList,
  formatElementList,
  getIsBlockElement,
  getIsEmbedTable,
  refreshPlaceholderElements
} from '../../utils/element'
import {
  countImagesBeforeTarget,
  getCaptionSpacing,
  getImagePadding,
  substituteImageNo,
  truncateCaptionLines,
  wrapCaptionLines
} from '../../utils/caption'
import { shrinkColgroupToWidth, getTableTopOffset } from '../../utils/table'
import { WorkerManager } from '../worker/WorkerManager'
import { Previewer } from './particle/previewer/Previewer'
import { DateParticle } from './particle/date/DateParticle'
import { IMargin } from '../../interface/Margin'
import { BlockParticle } from './particle/block/BlockParticle'
import { EDITOR_COMPONENT, EDITOR_PREFIX } from '../../dataset/constant/Editor'
import { I18n } from '../i18n/I18n'
import { ImageObserver } from '../observer/ImageObserver'
import { Zone } from '../zone/Zone'
import { Footer } from './frame/Footer'
import {
  IMAGE_ELEMENT_TYPE,
  TEXTLIKE_ELEMENT_TYPE
} from '../../dataset/constant/Element'
import { ListParticle } from './particle/ListParticle'
import { Placeholder } from './frame/Placeholder'
import { EventBus } from '../event/eventbus/EventBus'
import { EventBusMap } from '../../interface/EventBus'
import { Group } from './interactive/Group'
import { Override } from '../override/Override'
import { FlexDirection, ImageDisplay } from '../../dataset/enum/Common'
import {
  PUNCTUATION_REG,
  WHITE_SPACE_REG
} from '../../dataset/constant/Regular'
import { LineBreakParticle } from './particle/LineBreakParticle'
import { WhiteSpaceParticle } from './particle/WhiteSpaceParticle'
import { MouseObserver } from '../observer/MouseObserver'
import { LineNumber } from './frame/LineNumber'
import { PageBorder } from './frame/PageBorder'
import { ITd } from '../../interface/table/Td'
import { Actuator } from '../actuator/Actuator'
import { TableOperate } from './particle/table/TableOperate'
import { Area } from './interactive/Area'
import { AreaTool } from './interactive/AreaTool'
import { Badge } from './frame/Badge'
import { Graffiti } from './graffiti/Graffiti'
import { Magnifier } from './interactive/Magnifier'
import { Accessibility } from '../accessibility/Accessibility'
import { ParagraphDragParticle } from './particle/ParagraphDragParticle'
import { Footnote } from './interactive/Footnote'
import { TextBox } from './interactive/TextBox'
import { TextBoxTool } from './interactive/TextBoxTool'

type DrawRowPayload = IDrawRowPayload & {
  keyContext?: {
    containerKey?: string
    tablePath?: string[]
  }
  isInTable?: boolean
}

export class Draw {
  private container: HTMLDivElement
  private pageContainer: HTMLDivElement
  private backend: IRenderBackend
  private pageNo: number
  private renderCount: number
  private pagePixelRatio: number | null
  private mode: EditorMode
  private options: DeepRequired<IEditorOption>
  private position: Position
  private zone: Zone
  private elementList: IElement[]
  private listener: Listener
  private eventBus: EventBus<EventBusMap>
  private override: Override

  private i18n: I18n
  private canvasEvent: CanvasEvent
  private globalEvent: GlobalEvent
  private cursor: Cursor
  private range: RangeManager
  private margin: Margin
  private background: Background
  private badge: Badge
  private magnifier: Magnifier
  private search: Search
  private spellcheck: Spellcheck
  private group: Group
  private area: Area
  private areaTool: AreaTool
  private underline: Underline
  private strikeout: Strikeout
  private highlight: Highlight
  private historyManager: HistoryManager
  private mainHistorySnapshot: ElementListSnapshot
  // 当前状态相对上一历史状态的正向脏区间，撤销时据此构造反向区间
  private activeHistoryRange: IComputeRange | undefined
  private previewer: Previewer
  private imageParticle: ImageParticle
  private laTexParticle: LaTexParticle
  private textMeasurer: TextMeasurer
  private textParticle: TextParticle
  private tableParticle: TableParticle
  private tablePaging: TablePaging
  private tableTool: TableTool
  private tableOperate: TableOperate
  private pageNumber: PageNumber
  private lineNumber: LineNumber
  private waterMark: Watermark
  private placeholder: Placeholder
  private header: Header
  private footer: Footer
  private hyperlinkParticle: HyperlinkParticle
  private hintParticle: HintParticle
  private traceParticle: TraceParticle
  private labelParticle: LabelParticle
  private dateParticle: DateParticle
  private separatorParticle: SeparatorParticle
  private pageBreakParticle: PageBreakParticle
  private superscriptParticle: SuperscriptParticle
  private subscriptParticle: SubscriptParticle
  private checkboxParticle: CheckboxParticle
  private radioParticle: RadioParticle
  private blockParticle: BlockParticle
  private listParticle: ListParticle
  private lineBreakParticle: LineBreakParticle
  private whiteSpaceParticle: WhiteSpaceParticle
  private control: Control
  private cascadeManager: CascadeManager
  private conditionManager: ConditionManager
  private validate: Validate
  private pageBorder: PageBorder
  private workerManager: WorkerManager
  private scrollObserver: ScrollObserver
  private selectionObserver: SelectionObserver
  private imageObserver: ImageObserver
  private graffiti: Graffiti
  private accessibility: Accessibility
  private paragraphDragParticle: ParagraphDragParticle
  private footnote: Footnote
  private textBox: TextBox
  private textBoxTool: TextBoxTool

  private LETTER_REG: RegExp
  private WORD_LIKE_REG: RegExp
  private rowList: IRow[]
  // 跨页表格拆分前的原始行列表：增量计算以其为基准（片段行不参与复用定位）
  private rawRowList: IRow[]
  private incrementalRowComputer: IncrementalRowComputer
  private scaledRowComputer: ScaledRowComputer
  private layoutEngine: LayoutEngine
  // maxPageNo 截断发生过（elementList 被裁剪导致行/元素失配），禁用增量
  private isElementListTruncated: boolean
  private pageRowList: IRow[][]
  private pageDirectionList: PaperDirection[]
  private pageLayout: PageLayoutManager
  private painterStyle: IElementStyle | null
  private painterOptions: IPainterOption | null
  private visiblePageNoList: number[]
  private intersectionPageNo: number
  private deferredPageResizeSet: Set<number>
  private printModeData: Required<Omit<IEditorData, 'graffiti'>> | null
  private controlMinWidthPlaceholderElementListSet: WeakSet<IElement[]>
  private columnManager: ColumnManager
  private ruler: Ruler

  constructor(
    rootContainer: HTMLElement,
    options: DeepRequired<IEditorOption>,
    data: IEditorData,
    listener: Listener,
    eventBus: EventBus<EventBusMap>,
    override: Override
  ) {
    this.container = this._wrapContainer(rootContainer)
    this.pageNo = 0
    this.renderCount = 0
    this.pagePixelRatio = null
    this.mode = options.mode
    this.options = options
    this.elementList = data.main
    this.pageDirectionList = [options.paperDirection]
    this.listener = listener
    this.eventBus = eventBus
    this.override = override

    this._formatContainer()
    this.pageContainer = this._createPageContainer()
    this.backend = createBackend(options.backend, this.pageContainer)
    this.pageLayout = new PageLayoutManager(this)
    this._createPage(0)

    this.i18n = new I18n(options.locale)
    this.historyManager = new HistoryManager(this)
    this.mainHistorySnapshot = new ElementListSnapshot()
    this.position = new Position(this)
    this.zone = new Zone(this)
    this.range = new RangeManager(this)
    this.margin = new Margin(this)
    this.background = new Background(this)
    this.badge = new Badge(this)
    this.magnifier = new Magnifier(this)
    this.search = new Search(this)
    this.spellcheck = new Spellcheck(this)
    this.group = new Group(this)
    this.area = new Area(this)
    this.areaTool = new AreaTool(this)
    this.underline = new Underline(this)
    this.strikeout = new Strikeout(this)
    this.highlight = new Highlight(this)
    this.previewer = new Previewer(this)
    this.imageParticle = new ImageParticle(this)
    this.laTexParticle = new LaTexParticle(this)
    this.textMeasurer = new TextMeasurer()
    this.textParticle = new TextParticle(this)
    this.tableParticle = new TableParticle(this)
    this.tablePaging = new TablePaging(this)
    this.rawRowList = []
    this.isElementListTruncated = false
    this.incrementalRowComputer = new IncrementalRowComputer(this)
    this.scaledRowComputer = new ScaledRowComputer(this)
    this.tableTool = new TableTool(this)
    this.tableOperate = new TableOperate(this)
    this.pageNumber = new PageNumber(this)
    this.lineNumber = new LineNumber(this)
    this.waterMark = new Watermark(this)
    this.placeholder = new Placeholder(this)
    this.header = new Header(this, data.header)
    this.footer = new Footer(this, data.footer)
    this.hyperlinkParticle = new HyperlinkParticle(this)
    this.hintParticle = new HintParticle(this)
    this.traceParticle = new TraceParticle(this)
    this.labelParticle = new LabelParticle(this)
    this.dateParticle = new DateParticle(this)
    this.separatorParticle = new SeparatorParticle(this)
    this.pageBreakParticle = new PageBreakParticle(this)
    this.superscriptParticle = new SuperscriptParticle()
    this.subscriptParticle = new SubscriptParticle()
    this.checkboxParticle = new CheckboxParticle(this)
    this.radioParticle = new RadioParticle(this)
    this.blockParticle = new BlockParticle(this)
    this.listParticle = new ListParticle(this)
    this.lineBreakParticle = new LineBreakParticle(this)
    this.whiteSpaceParticle = new WhiteSpaceParticle(this)
    this.control = new Control(this)
    this.cascadeManager = new CascadeManager(this)
    this.conditionManager = new ConditionManager(this)
    this.validate = new Validate(this)
    this.pageBorder = new PageBorder(this)
    this.graffiti = new Graffiti(this, data.graffiti)
    this.columnManager = new ColumnManager(this)
    this.ruler = new Ruler(this)
    this.layoutEngine = new LayoutEngine(this)

    this.scrollObserver = new ScrollObserver(this)
    this.selectionObserver = new SelectionObserver(this)
    this.imageObserver = new ImageObserver()
    new MouseObserver(this)

    this.canvasEvent = new CanvasEvent(this)
    this.cursor = new Cursor(this, this.canvasEvent)
    this.canvasEvent.register()
    this.globalEvent = new GlobalEvent(this, this.canvasEvent)
    this.globalEvent.register()

    this.workerManager = new WorkerManager(this)
    new Actuator(this)
    this.accessibility = new Accessibility(this)
    this.paragraphDragParticle = new ParagraphDragParticle(this)
    this.footnote = new Footnote(this)
    this.textBox = new TextBox(this)
    this.textBoxTool = new TextBoxTool(this)

    const { letterClass } = options
    this.LETTER_REG = new RegExp(`[${letterClass.join('')}]`)
    this.WORD_LIKE_REG = new RegExp(
      `${letterClass.map(letter => `[^${letter}][${letter}]`).join('|')}`
    )
    this.rowList = []
    this.pageRowList = []
    this.painterStyle = null
    this.painterOptions = null
    this.visiblePageNoList = []
    this.intersectionPageNo = 0
    this.deferredPageResizeSet = new Set()
    this.printModeData = null
    this.controlMinWidthPlaceholderElementListSet = new WeakSet()

    // 打印模式优先设置打印数据
    if (this.mode === EditorMode.PRINT) {
      this.setPrintData()
    }
    this.render({
      isInit: true,
      isSetCursor: false,
      isFirstRender: true
    })
    // 级联规则初始化全量执行
    this.cascadeManager.executeAll()
  }

  // 设置打印数据
  public setPrintData() {
    this.printModeData = {
      header: this.header.getElementList(),
      main: this.elementList,
      footer: this.footer.getElementList()
    }
    // 过滤控件辅助元素
    const clonePrintModeData = deepClone(this.printModeData)
    const editorDataKeys: (keyof Omit<IEditorData, 'graffiti'>)[] = [
      'header',
      'main',
      'footer'
    ]
    editorDataKeys.forEach(key => {
      clonePrintModeData[key] = this.control.filterAssistElement(
        clonePrintModeData[key]
      )
    })
    this.setEditorData(clonePrintModeData)
  }

  // 还原打印数据
  public clearPrintData() {
    if (this.printModeData) {
      this.setEditorData(this.printModeData)
      this.printModeData = null
    }
  }

  public getLetterReg(): RegExp {
    return this.LETTER_REG
  }

  public isWordLike(word: string): boolean {
    return this.WORD_LIKE_REG.test(word)
  }

  public getMode(): EditorMode {
    return this.mode
  }

  /** 需求 8.4：联动「拾取模式」开关——开启后点击表格单元格仅上报 cellPick 事件 */
  private linkPicking = false
  public setLinkPicking(payload: boolean): void {
    this.linkPicking = payload
  }
  public getLinkPicking(): boolean {
    return this.linkPicking
  }
  /** 需求 8.4：当前正在配置联动的源单元格 id（用于拾取模式下橙色高亮） */
  private linkSourceId: string | null = null
  public setLinkSource(tdId: string | null): void {
    this.linkSourceId = tdId
  }
  public getLinkSource(): string | null {
    return this.linkSourceId
  }

  public setMode(payload: EditorMode) {
    if (this.mode === payload) return
    // 设置打印模式
    if (payload === EditorMode.PRINT) {
      this.setPrintData()
    }
    // 取消打印模式
    if (this.mode === EditorMode.PRINT) {
      this.clearPrintData()
    }
    this.clearSideEffect()
    this.range.clearRange()
    this.mode = payload
    this.options.mode = payload
    // 表单/只读模式立即隐藏表格工具（需求 7.2.1）
    if (payload === EditorMode.FORM || payload === EditorMode.READONLY) {
      this.getTableTool().dispose()
    }
    this.render({
      isSetCursor: false,
      isSubmitHistory: false
    })
  }

  public isReadonly() {
    if (this.area.getActiveAreaInfo()?.area?.mode) {
      return this.area.isReadonly()
    }
    switch (this.mode) {
      case EditorMode.DESIGN:
        return false
      case EditorMode.READONLY:
      case EditorMode.PRINT:
      case EditorMode.GRAFFITI:
      case EditorMode.TRACE:
        return true
      case EditorMode.FORM:
        return !this.control.getIsRangeWithinControl()
      default:
        return false
    }
  }

  public isDisabled() {
    if (this.mode === EditorMode.DESIGN) return false
    const { startIndex, endIndex } = this.range.getRange()
    const elementList = this.getElementList()
    // 优先判断表格单元格
    if (this.getTd()?.disabled) return true
    if (startIndex === endIndex) {
      const startElement = elementList[startIndex]
      const nextElement = elementList[startIndex + 1]
      return !!(
        (startElement?.title?.disabled &&
          nextElement?.title?.disabled &&
          startElement.titleId === nextElement.titleId) ||
        (startElement?.control?.disabled &&
          nextElement?.control?.disabled &&
          startElement.controlId === nextElement.controlId)
      )
    }
    const selectionElementList = elementList.slice(startIndex + 1, endIndex + 1)
    return selectionElementList.some(
      element => element.title?.disabled || element.control?.disabled
    )
  }

  public isDesignMode() {
    return this.mode === EditorMode.DESIGN
  }

  public isPrintMode() {
    return this.mode === EditorMode.PRINT
  }

  public isAreaHideDisabled() {
    return (
      this.isDesignMode() ||
      (this.isPrintMode() &&
        this.options.modeRule[EditorMode.PRINT].areaHideDisabled)
    )
  }

  public isGraffitiMode() {
    return this.mode === EditorMode.GRAFFITI
  }

  public isTraceMode() {
    return this.mode === EditorMode.TRACE
  }

  public setTraceEnabled(enabled: boolean) {
    // 留痕查看模式下不允许切换记录开关，避免查看态偷偷改数据
    if (this.mode === EditorMode.TRACE) return
    if (!this.options.trace.disabled === enabled) return
    this.options.trace.disabled = !enabled
    this.render({
      isSetCursor: false,
      isSubmitHistory: false
    })
  }

  public setRulerEnabled(enabled: boolean) {
    if (!this.options.ruler.disabled === enabled) return
    this.ruler.setEnabled(enabled)
  }

  // 删除元素：trace 启用时软删除（保留在原位仅打标），否则硬删除
  public deleteElementList(
    elementList: IElement[],
    index: number,
    count: number = 1,
    options?: IMarkElementListDeletedOption
  ) {
    if (!this.options.trace.disabled) {
      // 留痕删除不移除元素但改变可见性，同样影响布局
      this.incrementalRowComputer.markRangeDirty(elementList, index, count, 0)
      return this.traceParticle.markElementListDeleted(
        elementList.slice(index, index + count),
        options
      )
    } else {
      this.spliceElementList(elementList, index, count, undefined, {
        isIgnoreDeletedRule: options?.isIgnoreDeletedRule
      })
      return []
    }
  }

  public getOriginalWidth(direction = this.options.paperDirection): number {
    const { width, height } = this.options
    return direction === PaperDirection.VERTICAL ? width : height
  }

  public getOriginalHeight(direction = this.options.paperDirection): number {
    const { width, height } = this.options
    return direction === PaperDirection.VERTICAL ? height : width
  }

  public getWidth(direction = this.options.paperDirection): number {
    return Math.floor(this.getOriginalWidth(direction) * this.options.scale)
  }

  public getHeight(direction = this.options.paperDirection): number {
    return Math.floor(this.getOriginalHeight(direction) * this.options.scale)
  }

  public getMainHeight(): number {
    const pageHeight = this.getHeight()
    return pageHeight - this.getMainOuterHeight()
  }

  public getMainOuterHeight(
    pageNo?: number,
    direction?: PaperDirection
  ): number {
    const curDirection =
      direction ||
      (pageNo === undefined
        ? this.options.paperDirection
        : this.getPageDirection(pageNo))
    const margins = this.getMargins(curDirection)
    const headerExtraHeight = this.header.getExtraHeight(pageNo, curDirection)
    const footerExtraHeight = this.footer.getExtraHeight(pageNo, curDirection)
    return margins[0] + margins[2] + headerExtraHeight + footerExtraHeight
  }

  public getCanvasWidth(pageNo = -1): number {
    const pageNoIndex = ~pageNo ? pageNo : this.pageNo
    const canvasPage = this.backend.canvas?.getPage(pageNoIndex)
    if (canvasPage && !this.deferredPageResizeSet.has(pageNoIndex)) {
      return canvasPage.width
    }
    const page = this.backend.getPage(pageNoIndex)
    return Math.floor(
      Number.parseFloat(page.style.width) * this.getPagePixelRatio()
    )
  }

  public getCanvasHeight(pageNo = -1): number {
    const pageNoIndex = ~pageNo ? pageNo : this.pageNo
    const canvasPage = this.backend.canvas?.getPage(pageNoIndex)
    if (canvasPage && !this.deferredPageResizeSet.has(pageNoIndex)) {
      return canvasPage.height
    }
    const page = this.backend.getPage(pageNoIndex)
    return Math.floor(
      Number.parseFloat(page.style.height) * this.getPagePixelRatio()
    )
  }

  public getInnerWidth(direction = this.options.paperDirection): number {
    // Canvas 像素尺寸需要取整，断行版心必须保留连续宽度。
    // 否则缩放复用与完整重排在恰好贴齐行尾时可能得到不同行数。
    const width = this.getOriginalWidth(direction) * this.options.scale
    const margins = this.getMargins(direction)
    return width - margins[1] - margins[3]
  }

  public getColumnLayout(direction?: PaperDirection): IColumnLayout | null {
    return this.columnManager.getLayout(direction)
  }

  public setColumnConfig(config: IColumnOption | null): void {
    if (this.options.pageMode === PageMode.CONTINUITY) return
    this.columnManager.setConfig(config)
  }

  public getOriginalInnerWidth(): number {
    const width = this.getOriginalWidth()
    const margins = this.getOriginalMargins()
    return width - margins[1] - margins[3]
  }

  public getContextInnerWidth(): number {
    const positionContext = this.position.getPositionContext()
    if (positionContext.isTextBox) {
      const layout = this.textBox.getLayoutByContext(
        this.getOriginalElementList(),
        positionContext
      )
      if (layout) {
        return layout.innerWidth / this.options.scale
      }
    }
    if (positionContext.isTable) {
      const elementList = this.getOriginalElementList()
      const td = this.position.getTableTdByContext(elementList, positionContext)
      const tdPadding = td!.tdPadding ?? this.options.table.tdPadding
      return td!.width! - tdPadding[1] - tdPadding[3]
    }
    // 分栏布局下按栏宽计算可用宽度（栏宽为缩放值，还原为未缩放单位）
    const columnLayout = this.getColumnLayout()
    if (columnLayout && columnLayout.count > 1) {
      return columnLayout.width / this.options.scale
    }
    return this.getOriginalInnerWidth()
  }

  public getMargins(direction = this.options.paperDirection): IMargin {
    return <IMargin>(
      this.getOriginalMargins(direction).map(m => m * this.options.scale)
    )
  }

  public getOriginalMargins(direction = this.options.paperDirection): number[] {
    const { margins } = this.options
    return direction === PaperDirection.VERTICAL
      ? margins
      : [margins[1], margins[2], margins[3], margins[0]]
  }

  public getPageDirection(pageNo: number): PaperDirection {
    return this.pageDirectionList[pageNo] || this.options.paperDirection
  }

  public getPageDirectionList(): PaperDirection[] {
    return this.pageDirectionList
  }

  public getPageSize(pageNo: number) {
    const direction = this.getPageDirection(pageNo)
    const margins = this.getMargins(direction)
    const width = this.getWidth(direction)
    return {
      width,
      height: this.getHeight(direction),
      margins,
      innerWidth: this.getInnerWidth(direction)
    }
  }

  // 多页视图读取预计算偏移；单页保持原有的按需计算，避免全页遍历
  public getPageOffset(pageNo: number, isOriginal = false) {
    const offset = this.pageLayout.getOffset(pageNo)
    if (offset) {
      if (isOriginal && this.options.scale !== 1) {
        return {
          x: offset.x / this.options.scale,
          y: offset.y / this.options.scale
        }
      }
      return offset
    }
    const getWidth = (direction: PaperDirection) =>
      isOriginal ? this.getOriginalWidth(direction) : this.getWidth(direction)
    const getHeight = (direction: PaperDirection) =>
      isOriginal ? this.getOriginalHeight(direction) : this.getHeight(direction)
    const pageGap = isOriginal ? this.options.pageGap : this.getPageGap()
    let y = 0
    for (let i = 0; i < pageNo; i++) {
      y += getHeight(this.getPageDirection(i)) + pageGap
    }
    // CSS 会居中较窄页面，浮层坐标需补偿水平偏移
    const direction = this.getPageDirection(pageNo)
    const width = getWidth(direction)
    return {
      x: (this._getPageMaxWidth(isOriginal) - width) / 2,
      y
    }
  }

  public isMultiPageLayout(): boolean {
    return this.pageLayout.isMultiPage()
  }

  private _getPageMaxWidth(isOriginal = false) {
    const width = isOriginal ? this.getOriginalWidth() : this.getWidth()
    const isMixed = this.pageDirectionList.some(
      direction => direction !== this.options.paperDirection
    )
    if (!isMixed) return width
    const height = isOriginal ? this.getOriginalHeight() : this.getHeight()
    return Math.max(width, height)
  }

  public getPageGap(): number {
    return this.options.pageGap * this.options.scale
  }

  public getOriginalPageGap(): number {
    return this.options.pageGap
  }

  public getPageNumberBottom(): number {
    const {
      pageNumber: { bottom },
      scale
    } = this.options
    return bottom * scale
  }

  public getMarginIndicatorSize(): number {
    return this.options.marginIndicatorSize * this.options.scale
  }

  public getDefaultBasicRowMarginHeight(): number {
    return this.options.defaultBasicRowMarginHeight * this.options.scale
  }

  public getHighlightMarginHeight(): number {
    return this.options.highlightMarginHeight * this.options.scale
  }

  public getTdPadding(): IPadding {
    const {
      table: { tdPadding },
      scale
    } = this.options
    return <IPadding>tdPadding.map(m => m * scale)
  }

  public getContainer(): HTMLDivElement {
    return this.container
  }

  public getPageContainer(): HTMLDivElement {
    return this.pageContainer
  }

  public getVisiblePageNoList(): number[] {
    return this.visiblePageNoList
  }

  public setVisiblePageNoList(payload: number[]) {
    this.visiblePageNoList = payload
    if (this.listener.visiblePageNoListChange) {
      this.listener.visiblePageNoListChange(this.visiblePageNoList)
    }
    if (this.eventBus.isSubscribe('visiblePageNoListChange')) {
      this.eventBus.emit('visiblePageNoListChange', this.visiblePageNoList)
    }
  }

  public getIntersectionPageNo(): number {
    return this.intersectionPageNo
  }

  public setIntersectionPageNo(payload: number) {
    this.intersectionPageNo = payload
    if (this.listener.intersectionPageNoChange) {
      this.listener.intersectionPageNoChange(this.intersectionPageNo)
    }
    if (this.eventBus.isSubscribe('intersectionPageNoChange')) {
      this.eventBus.emit('intersectionPageNoChange', this.intersectionPageNo)
    }
  }

  public getPageNo(): number {
    return this.pageNo
  }

  public setPageNo(payload: number) {
    this.pageNo = payload
  }

  public getRenderCount(): number {
    return this.renderCount
  }

  public getPage(pageNo = -1): RenderPage {
    return this.backend.getPage(~pageNo ? pageNo : this.pageNo)
  }

  public getPageList(): RenderPage[] {
    return this.backend.getPageList()
  }

  public getPageCount(): number {
    return this.backend.getPageList().length
  }

  public getTableRowList(sourceElementList: IElement[]): IRow[] {
    const positionContext = this.position.getPositionContext()
    return this.position.getTableTdByContext(
      sourceElementList,
      positionContext
    )!.rowList!
  }

  public getOriginalRowList() {
    const zoneManager = this.getZone()
    if (zoneManager.isHeaderActive()) {
      return this.header.getRowList()
    }
    if (zoneManager.isFooterActive()) {
      return this.footer.getRowList()
    }
    return this.rowList
  }

  public getRowList(): IRow[] {
    const positionContext = this.position.getPositionContext()
    if (positionContext.isTextBox) {
      return this.textBox.getRowListByContext(positionContext)
    }
    if (positionContext.isFootnote) {
      return this.footnote.getVisibleRowListByContext(positionContext)
    }
    return positionContext.isTable
      ? this.getTableRowList(this.getOriginalElementList())
      : this.getOriginalRowList()
  }

  public getPageRowList(): IRow[][] {
    return this.pageRowList
  }

  public getOptions(): DeepRequired<IEditorOption> {
    return this.options
  }

  public isSvgBackend(): boolean {
    return !this.backend.canvas
  }

  public getSearch(): Search {
    return this.search
  }

  public getSpellcheck(): Spellcheck {
    return this.spellcheck
  }

  public getGroup(): Group {
    return this.group
  }

  public getArea(): Area {
    return this.area
  }

  public getFootnote(): Footnote {
    return this.footnote
  }

  public getTextBox(): TextBox {
    return this.textBox
  }

  public getTextBoxTool(): TextBoxTool {
    return this.textBoxTool
  }

  public getAreaTool(): AreaTool {
    return this.areaTool
  }

  public getBadge(): Badge {
    return this.badge
  }

  public getMagnifier(): Magnifier {
    return this.magnifier
  }

  public getHistoryManager(): HistoryManager {
    return this.historyManager
  }

  public getPosition(): Position {
    return this.position
  }

  public getZone(): Zone {
    return this.zone
  }

  public getColumnManager(): ColumnManager {
    return this.columnManager
  }

  public getRange(): RangeManager {
    return this.range
  }

  public getLineBreakParticle(): LineBreakParticle {
    return this.lineBreakParticle
  }

  public getTextMeasurer(): TextMeasurer {
    return this.textMeasurer
  }

  public getTextParticle(): TextParticle {
    return this.textParticle
  }

  public getStrikeout(): Strikeout {
    return this.strikeout
  }

  public getUnderline(): Underline {
    return this.underline
  }

  public getSubscriptParticle(): SubscriptParticle {
    return this.subscriptParticle
  }

  public getSuperscriptParticle(): SuperscriptParticle {
    return this.superscriptParticle
  }

  public getHeaderElementList(): IElement[] {
    return this.header.getElementList()
  }

  public getTableElementList(sourceElementList: IElement[]): IElement[] {
    const positionContext = this.position.getPositionContext()
    return (
      this.position.getTableTdByContext(sourceElementList, positionContext)
        ?.value || []
    )
  }

  public getElementList(): IElement[] {
    const positionContext = this.position.getPositionContext()
    const elementList = this.getOriginalElementList()
    if (positionContext.isTextBox) {
      return this.textBox.getValueListByContext(elementList, positionContext)
    }
    if (positionContext.isFootnote) {
      return this.footnote.getValueListByContext(elementList, positionContext)
    }
    return positionContext.isTable
      ? this.getTableElementList(elementList)
      : elementList
  }

  public getMainElementList(): IElement[] {
    const positionContext = this.position.getPositionContext()
    if (positionContext.isTextBox) {
      return this.textBox.getValueListByContext(
        this.elementList,
        positionContext
      )
    }
    if (positionContext.isFootnote) {
      return this.footnote.getValueListByContext(
        this.elementList,
        positionContext
      )
    }
    return positionContext.isTable
      ? this.getTableElementList(this.elementList)
      : this.elementList
  }

  public isMainElementList(elementList: IElement[]): boolean {
    return elementList === this.elementList
  }

  public getRawRowList(): IRow[] {
    return this.rawRowList
  }

  public getMainRowList(): IRow[] {
    return this.rowList
  }

  public getIncrementalRowComputer(): IncrementalRowComputer {
    return this.incrementalRowComputer
  }

  public getIsElementListTruncated(): boolean {
    return this.isElementListTruncated
  }

  public getIsControlMinWidthPlaceholder(): boolean {
    return this.layoutEngine.getIsControlMinWidthPlaceholder(this.elementList)
  }

  public getOriginalElementList() {
    const zoneManager = this.getZone()
    if (zoneManager.isHeaderActive()) {
      return this.getHeaderElementList()
    }
    if (zoneManager.isFooterActive()) {
      return this.getFooterElementList()
    }
    return this.elementList
  }

  public getOriginalMainElementList(): IElement[] {
    return this.elementList
  }

  public getFooterElementList(): IElement[] {
    return this.footer.getElementList()
  }

  public getTd(): ITd | null {
    const positionContext = this.position.getPositionContext()
    if (!positionContext.isTable) return null
    return this.position.getTableTdByContext(
      this.getOriginalElementList(),
      positionContext
    )
  }

  public insertElementList(
    payload: IElement[],
    options: IInsertElementListOption = {}
  ) {
    if (!payload.length || !this.range.getIsCanInput()) return
    const { startIndex, endIndex } = this.range.getRange()
    if (!~startIndex && !~endIndex) return
    const { isSubmitHistory = true } = options
    formatElementList(payload, {
      isHandleFirstElement: false,
      editorOptions: this.options
    })
    this.traceParticle.markElementListInserted(payload)
    let curIndex = -1
    // 判断是否在控件内
    let activeControl = this.control.getActiveControl()
    // 光标在控件内如果当前没有被激活，需要手动激活
    if (!activeControl && this.control.getIsRangeWithinControl()) {
      this.control.initControl()
      activeControl = this.control.getActiveControl()
    }
    if (activeControl && this.control.getIsRangeWithinControl()) {
      curIndex = activeControl.setValue(payload, undefined, {
        isIgnoreDisabledRule: true
      })
      this.control.emitControlContentChange()
    } else {
      const elementList = this.getElementList()
      const isCollapsed = startIndex === endIndex
      let start = startIndex + 1
      // 光标位于换行符上（段尾 / 空段落）时，将内容插入到该换行符之前（行内），
      // 避免插入到换行之后形成独立空段落，表现为控件 / 文本前后多出空行
      if (isCollapsed && elementList[startIndex]?.value === WRAP) {
        start = startIndex
      }
      if (!isCollapsed) {
        this.deleteElementList(elementList, start, endIndex - startIndex)
      }
      this.spliceElementList(elementList, start, 0, payload)
      curIndex = startIndex + payload.length
      // 列表前如有换行符则删除-因为列表内已存在
      const preElement = elementList[start - 1]
      if (
        payload[0].listId &&
        preElement &&
        !preElement.listId &&
        preElement?.value === ZERO &&
        (!preElement.type || preElement.type === ElementType.TEXT)
      ) {
        elementList.splice(startIndex, 1)
        this.incrementalRowComputer.markRangeDirty(
          elementList,
          startIndex,
          1,
          0
        )
        curIndex -= 1
      }
    }
    if (~curIndex) {
      this.range.setRange(curIndex, curIndex)
      this.render({
        curIndex,
        isSubmitHistory
      })
    }
  }

  public appendElementList(
    elementList: IElement[],
    options: IAppendElementListOption = {}
  ) {
    if (!elementList.length) return
    formatElementList(elementList, {
      isHandleFirstElement: false,
      editorOptions: this.options
    })
    this.traceParticle.markElementListInserted(elementList)
    let curIndex: number
    const { isPrepend, isSubmitHistory = true } = options
    if (isPrepend) {
      this.elementList.splice(1, 0, ...elementList)
      this.incrementalRowComputer.markRangeDirty(
        this.elementList,
        1,
        0,
        elementList.length
      )
      curIndex = elementList.length
    } else {
      const appendStart = this.elementList.length
      this.elementList.push(...elementList)
      this.incrementalRowComputer.markRangeDirty(
        this.elementList,
        appendStart,
        0,
        elementList.length
      )
      curIndex = this.elementList.length - 1
    }
    this.range.setRange(curIndex, curIndex)
    this.render({
      curIndex,
      isSubmitHistory
    })
  }

  // 原地修改元素字段的唯一入口（支持多元素、多字段）：
  // 任一值发生变化时自动标记下次渲染全量计算，调用方无需关心脏区间
  public setElementProperty(
    elementList: IElement | IElement[],
    properties: Partial<IElement>
  ) {
    const list = Array.isArray(elementList) ? elementList : [elementList]
    const keys = Object.keys(properties) as (keyof IElement)[]
    for (const element of list) {
      for (const key of keys) {
        const value = properties[key]
        if (element[key] !== value) {
          element[key] = value as never
          this.incrementalRowComputer.markFullDirty()
        }
      }
    }
  }

  // 原地删除元素字段（同 setElementProperty，支持多元素、多字段）
  public deleteElementProperty(
    elementList: IElement | IElement[],
    keys: (keyof IElement)[]
  ) {
    const list = Array.isArray(elementList) ? elementList : [elementList]
    for (const element of list) {
      for (const key of keys) {
        if (key in element) {
          delete element[key]
          this.incrementalRowComputer.markFullDirty()
        }
      }
    }
  }

  public spliceElementList(
    elementList: IElement[],
    start: number,
    deleteCount: number,
    items?: IElement[],
    options?: ISpliceElementListOption
  ) {
    this.incrementalRowComputer.markRangeDirty(
      elementList,
      start,
      deleteCount,
      items?.length ?? 0
    )
    const { isIgnoreDeletedRule = false } = options || {}
    const { group, modeRule } = this.options
    if (deleteCount > 0) {
      // 当最后元素与开始元素列表信息不一致时：清除当前列表信息
      const endIndex = start + deleteCount
      const endElement = elementList[endIndex]
      const endElementListId = endElement?.listId
      if (
        endElementListId &&
        elementList[start - 1]?.listId !== endElementListId
      ) {
        let startIndex = endIndex
        while (startIndex < elementList.length) {
          const curElement = elementList[startIndex]
          if (
            curElement.listId !== endElementListId ||
            curElement.value === ZERO
          ) {
            break
          }
          // 此处的清理区间已由下方 markRangeDirty 精确覆盖，
          // 不走访问器（避免退化为整页全量计算）
          delete curElement.listId
          delete curElement.listType
          delete curElement.listStyle
          startIndex++
        }
        // 列表信息清理改写了主删除区间之外的元素，扩展脏区间覆盖，
        // 防止增量续算复用到丢失列表缩进/序号的陈旧行
        if (startIndex > endIndex) {
          this.incrementalRowComputer.markRangeDirty(
            elementList,
            endIndex,
            startIndex - endIndex,
            0
          )
        }
      }
      // 非明确忽略删除规则 && 非设计模式 && 非光标在控件内(控件内控制) =》 校验删除规则
      if (
        !isIgnoreDeletedRule &&
        !this.isDesignMode() &&
        !this.control.getIsRangeWithinControl()
      ) {
        const tdDeletable = this.getTd()?.deletable
        let deleteIndex = endIndex - 1
        while (deleteIndex >= start) {
          const deleteElement = elementList[deleteIndex]
          // 删除痕迹不可移除
          if (
            deleteElement?.trace?.length &&
            deleteElement.trace[deleteElement.trace.length - 1].type ===
              TraceType.DELETED
          ) {
            deleteIndex--
            continue
          }
          if (
            deleteElement?.hide ||
            deleteElement?.control?.hide ||
            deleteElement?.area?.hide ||
            (tdDeletable !== false &&
              deleteElement?.control?.deletable !== false &&
              (!deleteElement.controlId ||
                this.mode !== EditorMode.FORM ||
                !modeRule[this.mode].controlDeletableDisabled) &&
              deleteElement?.title?.deletable !== false &&
              (group.deletable !== false || !deleteElement.groupIds?.length) &&
              (deleteElement?.area?.deletable !== false ||
                deleteElement?.areaIndex !== 0))
          ) {
            elementList.splice(deleteIndex, 1)
          }
          deleteIndex--
        }
      } else {
        // 留痕删除记录不可移除
        let deleteIndex = endIndex - 1
        while (deleteIndex >= start) {
          const deleteElement = elementList[deleteIndex]
          if (
            !deleteElement?.trace?.length ||
            deleteElement.trace[deleteElement.trace.length - 1].type !==
              TraceType.DELETED
          ) {
            elementList.splice(deleteIndex, 1)
          }
          deleteIndex--
        }
      }
    }
    // 循环添加，避免使用解构影响性能
    if (items?.length) {
      for (let i = 0; i < items.length; i++) {
        elementList.splice(start + i, 0, items[i])
      }
    }
  }

  public getCanvasEvent(): CanvasEvent {
    return this.canvasEvent
  }

  public getGlobalEvent(): GlobalEvent {
    return this.globalEvent
  }

  public getListener(): Listener {
    return this.listener
  }

  public getEventBus(): EventBus<EventBusMap> {
    return this.eventBus
  }

  public getOverride(): Override {
    return this.override
  }

  public getCursor(): Cursor {
    return this.cursor
  }

  public getPreviewer(): Previewer {
    return this.previewer
  }

  public getImageParticle(): ImageParticle {
    return this.imageParticle
  }

  public getTableTool(): TableTool {
    return this.tableTool
  }

  public getRuler(): Ruler {
    return this.ruler
  }

  public getTableOperate(): TableOperate {
    return this.tableOperate
  }

  public getTableParticle(): TableParticle {
    return this.tableParticle
  }

  public getTablePaging(): TablePaging {
    return this.tablePaging
  }

  public getBlockParticle(): BlockParticle {
    return this.blockParticle
  }

  public getHeader(): Header {
    return this.header
  }

  public getFooter(): Footer {
    return this.footer
  }

  public getHyperlinkParticle(): HyperlinkParticle {
    return this.hyperlinkParticle
  }

  public getHintParticle(): HintParticle {
    return this.hintParticle
  }

  public getTraceParticle(): TraceParticle {
    return this.traceParticle
  }

  public getDateParticle(): DateParticle {
    return this.dateParticle
  }

  public getListParticle(): ListParticle {
    return this.listParticle
  }

  public getParagraphDragParticle(): ParagraphDragParticle {
    return this.paragraphDragParticle
  }

  public getCheckboxParticle(): CheckboxParticle {
    return this.checkboxParticle
  }

  public getRadioParticle(): RadioParticle {
    return this.radioParticle
  }

  public getControl(): Control {
    return this.control
  }

  public getCascadeManager(): CascadeManager {
    return this.cascadeManager
  }

  public getConditionManager(): ConditionManager {
    return this.conditionManager
  }

  /** 构建 td -> 所属表格元素的映射（单次渲染内按需构建一次） */
  private conditionTdTableMap: WeakMap<ITd, IElement> | null = null
  // 单次渲染内每个条件块只绘制一个文字角标
  private conditionBadgeDrawn: Set<number> = new Set()

  private buildConditionTdTableMap(): WeakMap<ITd, IElement> {
    if (this.conditionTdTableMap) return this.conditionTdTableMap
    const map = new WeakMap<ITd, IElement>()
    const walk = (elementList: IElement[]) => {
      for (const element of elementList) {
        if (element.trList) {
          for (const tr of element.trList) {
            for (const td of tr.tdList) {
              map.set(td, element)
              walk(td.value)
            }
          }
        }
      }
    }
    walk(this.getHeaderElementList())
    walk(this.getOriginalMainElementList())
    walk(this.getFooterElementList())
    this.conditionTdTableMap = map
    return map
  }

  private getConditionTableByTd(td: ITd): IElement | undefined {
    return this.buildConditionTdTableMap().get(td)
  }

  /** 载入条件块并求值；初始化与切换文档时调用 */
  public setConditions(conditions?: IEditorResult['conditions']): void {
    this.conditionManager.setConditions(conditions)
    this.render()
  }

  /** 条件值写入后显式提交：一次求值 + 一次重绘 */
  public applyConditions(): boolean {
    const changed = this.conditionManager.apply()
    if (changed) this.render()
    return changed
  }

  public getValidate(): Validate {
    return this.validate
  }

  public getWorkerManager(): WorkerManager {
    return this.workerManager
  }

  public getImageObserver(): ImageObserver {
    return this.imageObserver
  }

  public getI18n(): I18n {
    return this.i18n
  }

  public getGraffiti(): Graffiti {
    return this.graffiti
  }

  public getAccessibility(): Accessibility {
    return this.accessibility
  }

  public getRowCount(): number {
    return this.getRowList().length
  }

  public async getDataURL(payload: IGetImageOption = {}): Promise<string[]> {
    if (!this.backend.canvas) {
      const { mode = this.mode, snapDomFunction } = payload
      const pageList = await this.getSvgPageList(mode)
      if (snapDomFunction) {
        await this.blockParticle.drawIframeToSvgPage(pageList, snapDomFunction)
      }
      return pageList.map(page => {
        const source = new XMLSerializer().serializeToString(page)
        return `data:image/svg+xml;base64,${convertStringToBase64(source)}`
      })
    }
    const { pixelRatio, mode, snapDomFunction, mimeType, quality } = payload
    // 放大像素比
    if (pixelRatio) {
      this.setPagePixelRatio(pixelRatio)
    }
    // 不同模式
    const currentMode = this.mode
    const isSwitchMode = !!mode && currentMode !== mode
    if (isSwitchMode) {
      this.setMode(mode)
    }
    this.render({
      isLazy: false,
      isCompute: false,
      isSetCursor: false,
      isSubmitHistory: false
    })
    await this.imageObserver.allSettled()
    const pageList = this.backend.canvas!.getPageList()
    // 叠加iframe图片
    if (snapDomFunction) {
      await this.blockParticle.drawIframeToPage(pageList, snapDomFunction)
    }
    const dataUrlList = pageList.map(c => {
      const mime = mimeType || 'image/png'
      if (mime === 'image/jpeg') {
        // JPEG 不支持透明通道，先铺白底再绘制，避免透明区域变黑
        const tmp = document.createElement('canvas')
        tmp.width = c.width
        tmp.height = c.height
        const tctx = tmp.getContext('2d')!
        tctx.fillStyle = '#ffffff'
        tctx.fillRect(0, 0, tmp.width, tmp.height)
        tctx.drawImage(c, 0, 0)
        return tmp.toDataURL('image/jpeg', quality ?? 0.92)
      }
      return c.toDataURL()
    })
    // 还原
    if (pixelRatio) {
      this.setPagePixelRatio(null)
    }
    if (isSwitchMode) {
      this.setMode(currentMode)
    }
    return dataUrlList
  }

  public async getSvgPageList(mode: EditorMode): Promise<SVGSVGElement[]> {
    if (this.backend.canvas) {
      throw new Error('SVG page list requires the SVG backend')
    }
    const currentMode = this.mode
    const isSwitchMode = currentMode !== mode
    try {
      if (isSwitchMode) {
        this.setMode(mode)
      }
      this.render({
        isLazy: false,
        isCompute: false,
        isSetCursor: false,
        isSubmitHistory: false
      })
      await this.imageObserver.allSettled()
      this.backend.flush?.()
      return this.backend
        .getPageList()
        .map(page => page.cloneNode(true) as SVGSVGElement)
    } finally {
      if (isSwitchMode) {
        this.setMode(currentMode)
      }
    }
  }

  public getPainterStyle(): IElementStyle | null {
    return this.painterStyle && Object.keys(this.painterStyle).length
      ? this.painterStyle
      : null
  }

  public getPainterOptions(): IPainterOption | null {
    return this.painterOptions
  }

  public setPainterStyle(
    payload: IElementStyle | null,
    options?: IPainterOption
  ) {
    this.painterStyle = payload
    this.painterOptions = options || null
    if (this.getPainterStyle()) {
      this.getPageList().forEach(c => (c.style.cursor = 'copy'))
    }
  }

  public setMouseCursor(cursor: string) {
    this.getPageList().forEach(page => (page.style.cursor = cursor))
  }

  public setDefaultRange() {
    if (!this.elementList.length) return
    setTimeout(() => {
      const curIndex = this.elementList.length - 1
      this.range.setRange(curIndex, curIndex)
      this.range.setRangeStyle()
    })
  }

  public getIsPagingMode(): boolean {
    return this.options.pageMode === PageMode.PAGING
  }

  public setBackend(payload: BackendType): void {
    if (this.options.backend === payload) return
    this.backend.destroy()
    this.backend.getPageList().forEach(page => page.remove())
    this.options.backend = payload
    this.backend = createBackend(payload, this.pageContainer)
    for (let i = 0; i < this.pageRowList.length; i++) {
      this._createPage(i)
    }
    this._updatePageSizes()
    this.render({
      isLazy: false,
      isCompute: false,
      isSetCursor: false,
      isSubmitHistory: false
    })
  }

  public setPageMode(payload: PageMode) {
    if (!payload || this.options.pageMode === payload) return
    this.options.pageMode = payload
    // 纸张大小重置
    if (payload === PageMode.PAGING) {
      const height = this.getHeight()
      const dpr = this.getPagePixelRatio()
      this.backend.resize(0, this.getWidth(), height, dpr)
    } else {
      // 连页模式：移除懒加载监听&清空页眉页脚计算数据
      this._disconnectLazyRender()
      this.header.recovery()
      this.footer.recovery()
      this.zone.setZone(EditorZone.MAIN)
    }
    const { startIndex } = this.range.getRange()
    const isCollapsed = this.range.getIsCollapsed()
    this.render({
      isSetCursor: true,
      curIndex: startIndex,
      isSubmitHistory: false
    })
    // 重新定位避免事件监听丢失
    if (!isCollapsed) {
      this.cursor.drawCursor({
        isShow: false
      })
    }
    // 回调
    setTimeout(() => {
      if (this.listener.pageModeChange) {
        this.listener.pageModeChange(payload)
      }
      if (this.eventBus.isSubscribe('pageModeChange')) {
        this.eventBus.emit('pageModeChange', payload)
      }
    })
  }

  public setPageLayout(payload: PageLayout) {
    if (this.options.pageLayout === payload) return
    this.options.pageLayout = payload
    const { startIndex } = this.range.getRange()
    const isCollapsed = this.range.getIsCollapsed()
    this.render({
      isSetCursor: true,
      curIndex: startIndex,
      isSubmitHistory: false
    })
    if (!isCollapsed) {
      this.cursor.drawCursor({ isShow: false })
    }
    setTimeout(() => {
      if (this.listener.pageLayoutChange) {
        this.listener.pageLayoutChange(payload)
      }
      if (this.eventBus.isSubscribe('pageLayoutChange')) {
        this.eventBus.emit('pageLayoutChange', payload)
      }
    })
  }

  public setPageScale(payload: number, anchorY?: number) {
    const oldScale = this.options.scale
    const isScaleChanged = payload !== oldScale
    // 仅当缩放比例实际变化时，记录缩放前的滚动状态（用于以锚点为中心还原视图位置）
    let scrollContainer: HTMLElement = document.documentElement
    let isDocumentScroll = true
    let viewTop = 0
    let viewHeight = 0
    let anchorRatio = 0
    let anchorOffset = 0
    if (isScaleChanged) {
      scrollContainer = findScrollContainer(this.container)
      isDocumentScroll = scrollContainer === document.documentElement
      viewTop = isDocumentScroll
        ? window.scrollY
        : (scrollContainer as HTMLElement).scrollTop
      viewHeight = isDocumentScroll
        ? Math.max(document.documentElement.clientHeight, window.innerHeight)
        : (scrollContainer as HTMLElement).clientHeight
      const scrollHeightBefore = isDocumentScroll
        ? document.documentElement.scrollHeight
        : (scrollContainer as HTMLElement).scrollHeight
      // 缩放中心：优先用调用方传入的锚点（通常为鼠标指针位置），否则取视图中心
      const anchor = anchorY ?? viewTop + viewHeight / 2
      anchorRatio = scrollHeightBefore > 0 ? anchor / scrollHeightBefore : 0
      // 锚点在视图内的像素偏移（缩放后需保持不变）
      anchorOffset = anchor - viewTop
    }

    const scaleFrom = this.options.scale
    this.options.scale = payload
    // 始终校正页面尺寸与重绘：即使比例未变（如外部注入 options 后调 setScale），
    // 也可能存在排版与画布位图尺寸不一致，需 _updatePageSizes 校正
    this._updatePageSizes(true)
    const cursorPosition = this.position.getCursorPosition()
    this.render({
      isLazy: false,
      isSubmitHistory: false,
      isSetCursor: !!cursorPosition,
      curIndex: cursorPosition?.index,
      scaleFrom
    } as IDrawOption & { scaleFrom?: number })

    // 缩放后（比例变化时）以锚点为中心还原视图位置：
    // 内容整体按 scale 比例缩放，锚点绝对位置同比缩放，使锚点内容停留在视图中原位置
    if (isScaleChanged) {
      const scrollHeightAfter = isDocumentScroll
        ? document.documentElement.scrollHeight
        : (scrollContainer as HTMLElement).scrollHeight
      let newScrollTop = anchorRatio * scrollHeightAfter - anchorOffset
      const maxScrollTop = Math.max(0, scrollHeightAfter - viewHeight)
      newScrollTop = Math.min(Math.max(0, newScrollTop), maxScrollTop)
      if (isDocumentScroll) {
        window.scrollTo({ top: newScrollTop })
      } else {
        ;(scrollContainer as HTMLElement).scrollTo({ top: newScrollTop })
      }
    }

    if (this.listener.pageScaleChange) {
      this.listener.pageScaleChange(payload)
    }
    if (this.eventBus.isSubscribe('pageScaleChange')) {
      this.eventBus.emit('pageScaleChange', payload)
    }
  }

  public getPagePixelRatio(): number {
    return this.pagePixelRatio || window.devicePixelRatio
  }

  public setPagePixelRatio(payload: number | null) {
    if (
      (!this.pagePixelRatio && payload === window.devicePixelRatio) ||
      payload === this.pagePixelRatio
    ) {
      return
    }
    this.pagePixelRatio = payload
    this.setPageDevicePixel()
  }

  public setPageDevicePixel() {
    this._updatePageSizes()
    this.render({
      isSubmitHistory: false,
      isSetCursor: false
    })
  }

  public setPaperSize(width: number, height: number) {
    this.options.width = width
    this.options.height = height
    this._updatePageSizes()
    this.render({
      isSubmitHistory: false,
      isSetCursor: false
    })
  }

  public setPaperDirection(payload: PaperDirection) {
    this.options.paperDirection = payload
    this.render({
      isSubmitHistory: false,
      isSetCursor: false
    })
  }

  // 设置光标所在节的纸张方向，首节修改全局方向
  public setPageDirection(payload: PaperDirection | null) {
    if (
      this.isReadonly() ||
      this.isDisabled() ||
      this.zone.getZone() !== EditorZone.MAIN
    ) {
      return
    }
    const { endIndex } = this.range.getRange()
    let pageBreakElement: IElement | null = null
    for (let i = endIndex; i >= 0; i--) {
      if (this.elementList[i].type === ElementType.PAGE_BREAK) {
        pageBreakElement = this.elementList[i]
        break
      }
    }
    if (!pageBreakElement) {
      if (payload) {
        this.setPaperDirection(payload)
      }
      return
    }
    if (payload) {
      pageBreakElement.paperDirection = payload
    } else {
      delete pageBreakElement.paperDirection
    }
    this.render({ curIndex: endIndex })
  }

  public setPaperMargin(payload: IMargin) {
    this.options.margins = payload
    this.render({
      isSubmitHistory: false,
      isSetCursor: false
    })
  }

  // 占位符选项（size/font/color/maxLength）变更后，原地重建页眉/正文/页脚内的占位符元素，
  // 使 render 立即反映最新配置（控件占位符在格式化时已烤进元素列表，仅 render 不会重跑格式化）
  public refreshPlaceholder(): void {
    refreshPlaceholderElements(this.getHeaderElementList(), this.options)
    refreshPlaceholderElements(this.elementList, this.options)
    refreshPlaceholderElements(this.getFooterElementList(), this.options)
  }

  // 页面几何相关选项（width/height/margins/scale/paperDirection/pagePixelRatio）变更后，
  // 必须重算页面画布与容器尺寸；否则内容会溢出/尺寸异常，需手动缩放（_updatePageSizes 由
  // setPageScale 等触发）才能恢复。executeUpdateOptions 不会自动调用，故在此暴露入口。
  public refreshPageSize(): void {
    this._updatePageSizes()
  }

  /**
   * 需求19：清除所有临时批注样式（由 setControlContentByPlaceholder 追加的内容）。
   * 被清除的元素按 annotationOrigin 恢复原有颜色/背景；字号与字体是内容自身样式，予以保留。
   * 用于：下一次聚焦、下一次设置、打印前、获取值前。
   */
  public clearAnnotationStyles(): void {
    const { defaultColor, defaultFont, defaultSize } = this.options
    const walk = (list: IElement[]) => {
      for (const el of list) {
        if (el.trList) {
          for (const tr of el.trList) {
            for (const td of tr.tdList) {
              walk(td.value ?? [])
            }
          }
        }
        if (el.annotation) {
          const origin = el.annotationOrigin
          // 批注只临时改颜色/背景，字号与字体属于内容自身样式，必须保留，
          // 否则原有小字号会被重置成文档默认大字号。
          const afterColor = origin?.color || defaultColor
          const afterHighlight = origin?.highlight || ''
          const afterFont = origin?.font || el.font || defaultFont
          const afterSize = origin?.size || el.size || defaultSize
          el.annotation = undefined
          el.annotationOrigin = undefined
          el.color = afterColor
          // 背景色由 highlight 承载
          el.highlight = afterHighlight
          el.font = afterFont
          el.size = afterSize
        }
        const controlValue = el.control?.value
        if (controlValue && Array.isArray(controlValue)) {
          walk(controlValue as IElement[])
        }
      }
    }
    walk(this.elementList)
  }

  public getOriginValue(
    options: IGetOriginValueOption = {}
  ): Required<IEditorData> {
    const { pageNo } = options
    let mainElementList = this.elementList
    if (
      Number.isInteger(pageNo) &&
      pageNo! >= 0 &&
      pageNo! < this.pageRowList.length
    ) {
      mainElementList = this.pageRowList[pageNo!].flatMap(
        row => row.elementList
      )
    }
    // 同步block的最新数据
    this.blockParticle.update()
    const data: Required<IEditorData> = {
      header: this.getHeaderElementList(),
      main: mainElementList,
      footer: this.getFooterElementList(),
      graffiti: this.graffiti.getValue()
    }
    return data
  }

  public getValue(options: IGetValueOption = {}): IEditorResult {
    const originData = this.getOriginValue(options)
    const { extraPickAttrs } = options
    const data: IEditorData = {
      header: zipElementList(originData.header, {
        extraPickAttrs
      }),
      main: zipElementList(originData.main, {
        extraPickAttrs,
        isClassifyArea: true
      }),
      footer: zipElementList(originData.footer, {
        extraPickAttrs
      }),
      graffiti: originData.graffiti
    }
    return {
      version,
      data,
      options: deepClone(this.options),
      conditions: this.conditionManager.getConditions()
    }
  }

  public setValue(payload: Partial<IEditorData>, options?: ISetValueOption) {
    // 防御：payload 可能为 undefined（如上层数据绑定某一刻未就绪），
    // 避免 deepClone(undefined) 后解构 header 抛 “Cannot destructure ... is undefined”
    const { header, main, footer } = payload ? deepClone(payload) : {}
    if (!header && !main && !footer) return
    const { isSetCursor = false } = options || {}
    const pageComponentData = [header, main, footer]
    pageComponentData.forEach(data => {
      if (!data) return
      formatElementList(data, {
        editorOptions: this.options,
        isForceCompensation: true
      })
    })
    this.setEditorData({
      header,
      main,
      footer
    })
    // 渲染&计算&清空历史记录
    this.historyManager.recovery()
    this.mainHistorySnapshot.reset()
    this.activeHistoryRange = undefined
    const curIndex = isSetCursor
      ? main?.length
        ? main.length - 1
        : 0
      : undefined
    if (curIndex !== undefined) {
      this.range.setRange(curIndex, curIndex)
    }
    this.render({
      curIndex,
      isSetCursor,
      isFirstRender: true
    })
    // 数据替换后级联规则全量重算
    this.cascadeManager.executeAll()
  }

  public setEditorData(payload: Partial<Omit<IEditorData, 'graffiti'>>) {
    const { header, main, footer } = payload
    if (header) {
      this.header.setElementList(header)
    }
    if (main) {
      this.elementList = main
    }
    if (footer) {
      this.footer.setElementList(footer)
    }
  }

  private _wrapContainer(rootContainer: HTMLElement): HTMLDivElement {
    const container = document.createElement('div')
    rootContainer.append(container)
    return container
  }

  private _formatContainer() {
    // 容器宽度需跟随纸张宽度
    this.container.style.position = 'relative'
    this.container.style.width = `${this.getWidth()}px`
    this.container.style.margin = `0 auto`
    this.container.setAttribute(EDITOR_COMPONENT, EditorComponent.MAIN)
  }

  private _createPageContainer(): HTMLDivElement {
    const pageContainer = document.createElement('div')
    pageContainer.classList.add(`${EDITOR_PREFIX}-page-container`)
    this.container.append(pageContainer)
    return pageContainer
  }

  private _createPage(pageNo: number) {
    const { width, height } = this.getPageSize(pageNo)
    // const canvas = document.createElement('canvas')
    // canvas.style.width = `${width}px`
    // canvas.style.height = `${height}px`
    // canvas.style.display = 'block'
    // // canvas 元素的 CSS 背景跟随 options.background.color，
    // // 避免页面间隙/背景图未加载/打印背景禁用时露出硬编码的白色
    // canvas.style.backgroundColor = this.options.background.color
    // // 混排横竖版时各页宽度可能不同，页 canvas 水平居中
    // canvas.style.marginLeft = 'auto'
    // canvas.style.marginRight = 'auto'
    // canvas.style.marginBottom = `${this.getPageGap()}px`
    // canvas.setAttribute('data-index', String(pageNo))
    // this.pageContainer.append(canvas)
    // // 调整分辨率
    // const dpr = this.getPagePixelRatio()
    // canvas.width = width * dpr
    // canvas.height = height * dpr
    // canvas.style.cursor = 'text'
    // const ctx = canvas.getContext('2d')!
    // // 初始化上下文配置
    // this._initPageContext(ctx)
    // // 缓存上下文
    // this.pageList.push(canvas)
    // this.ctxList.push(ctx)
    this.backend.create(
      pageNo,
      width,
      height,
      this.getPageGap(),
      this.getPagePixelRatio()
    )
    // 覆盖 backend 的默认白底，使运行时 background 配置在页面间隙/边缘也生效
    const page = this.backend.getPage(pageNo)
    page.style.backgroundColor = this.options.background.color
    page.style.marginLeft = 'auto'
    page.style.marginRight = 'auto'
    page.style.marginBottom = `${this.getPageGap()}px`
  }

  // 按各页实际尺寸（方向/缩放/DPR）校正页面 canvas 与容器宽度
  private _updatePageSizes(deferOffscreen = false) {
    const dpr = this.getPagePixelRatio()
    const isPagingMode = this.getIsPagingMode()
    const immediatePageNoSet = new Set([
      ...this.visiblePageNoList,
      this.intersectionPageNo - 1,
      this.intersectionPageNo,
      this.intersectionPageNo + 1
    ])
    this.container.style.width = `${this._getPageMaxWidth()}px`
    this.backend.getPageList().forEach((_page, i) => {
      const { width, height } = this.getPageSize(i)
      const isDeferred =
        deferOffscreen && !!this.backend.canvas && !immediatePageNoSet.has(i)
      this.backend.resize(i, width, height, dpr, {
        gap: this.getPageGap(),
        updateCssHeight: isPagingMode,
        deferPixelResize: isDeferred
      })
      if (isDeferred) {
        this.deferredPageResizeSet.add(i)
      } else {
        this.deferredPageResizeSet.delete(i)
      }
    })
  }

  public getElementFont(el: IElement, scale = 1): string {
    const { defaultSize, defaultFont } = this.options
    const font = el.font || defaultFont
    const size = el.actualSize || el.size || defaultSize
    return `${el.italic ? 'italic ' : ''}${el.bold ? 'bold ' : ''}${
      size * scale
    }px ${font}`
  }

  public getElementSize(el: IElement) {
    return el.actualSize || el.size || this.options.defaultSize
  }

  public getElementRowMargin(el: IElement) {
    const {
      defaultSize,
      defaultBasicRowMarginHeight,
      defaultRowMargin,
      scale
    } = this.options
    // 字体在12-30之间，行间距不变，小于12按比例缩小，大于30按比例放大
    const fontSize = el.size || defaultSize
    let ratio = 1
    if (fontSize < 12) {
      ratio = fontSize / 12
    } else if (fontSize > 30) {
      ratio = 1 + (fontSize - 30) / 30
    }
    return (
      defaultBasicRowMarginHeight *
      ratio *
      (el.rowMargin ?? defaultRowMargin) *
      scale
    )
  }

  /** 表格作为块元素与后续内容之间的垂直间距（已乘 scale）。
   *  element.blockMargin 优先于全局 options.table.blockMargin，默认沿用行距 rowMargin。
   *  仅作用于表格底部留白，顶部始终紧贴上一行。 */
  public getTableBlockMargin(element: IElement): number {
    const { scale } = this.options
    return (element.blockMargin ?? this.options.table.blockMargin) * scale
  }

  public computeRowList(payload: IComputeRowListPayload) {
    const {
      innerWidth,
      elementList,
      isPagingMode = false,
      isFromTable = false,
      startX = 0,
      startY = 0,
      pageHeight = 0,
      surroundElementList = [],
      wordBreak = this.options.wordBreak
    } = payload
    // 需求 8.4：全局联动子单元格集合（仅根调用计算一次，递归向下透传）
    const linkTargetIds =
      payload.linkTargetIds ?? collectLinkTargetIds(elementList)
    const {
      defaultSize,
      scale,
      imgCaption,
      table: { defaultColMinWidth, overflow },
      defaultTabWidth
    } = this.options
    const defaultBasicRowMarginHeight = this.getDefaultBasicRowMarginHeight()
    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d') as CanvasRenderingContext2D
    // 还原最小宽度控件占位
    if (this.controlMinWidthPlaceholderElementListSet.has(elementList)) {
      for (let i = elementList.length - 1; i >= 0; i--) {
        if (elementList[i].isControlMinWidthPlaceholder) {
          elementList.splice(i, 1)
        }
      }
      this.controlMinWidthPlaceholderElementListSet.delete(elementList)
    }
    // 计算列表偏移宽度
    const listStyleMap = this.listParticle.computeListStyle(ctx, elementList)
    const rowList: IRow[] = []
    let layout =
      isPagingMode && !isFromTable ? this.columnManager.getLayout() : null
    let isColumnEnabled = !!layout && layout.count > 1
    const resumeStartIndex = payload.resume?.startIndex ?? 0
    // 断点续算：种子行从恢复点重新参与断行（行首换行符将独立成行，空种子行随后被丢弃）
    if (elementList.length) {
      rowList.push({
        width: 0,
        height: 0,
        ascent: 0,
        elementList: [],
        startIndex: resumeStartIndex,
        rowIndex: payload.resume?.state.rowIndex ?? 0,
        rowFlex:
          elementList[resumeStartIndex]?.rowFlex ||
          elementList[resumeStartIndex + 1]?.rowFlex,
        ...(isColumnEnabled ? { columnIndex: 0 } : {})
      })
    }
    // 起始位置及页码计算
    let x = startX
    let y = startY
    let pageNo = 0
    // 混排横竖版：跟随分页符上的 paperDirection 切换当前节的排版方向
    let currentDirection = this.options.paperDirection
    let currentMargins = this.getMargins(currentDirection)
    let currentInnerWidth = innerWidth
    let currentStartX = startX
    let currentPageHeight = pageHeight
    // 分页模式下按页计算起始 Y（页眉/页脚禁用时该页起始位置上移）
    let pageStartY = startY
    if (isPagingMode && !isFromTable) {
      pageStartY = currentMargins[0] + this.getHeader().getExtraHeight(0)
      y = pageStartY
    }
    // 列表位置
    // 不同 listId 独立计数，避免父列表与子列表序号互相影响
    const listIndexMap: Map<string, number> = new Map()
    // 控件最小宽度
    let controlRealWidth = 0
    // 分栏游标
    let currentColumn = 0
    // 断点续算：恢复快照时刻的跨行状态
    if (payload.resume) {
      const state = payload.resume.state
      x = state.x
      y = state.y
      pageNo = state.pageNo
      pageStartY = state.pageStartY
      currentDirection = state.direction
      currentMargins = state.margins
      currentInnerWidth = state.innerWidth
      currentStartX = state.startX
      currentPageHeight = state.pageHeight
      currentColumn = state.column
      controlRealWidth = state.controlRealWidth
      for (const [listId, count] of state.listIndexMap) {
        listIndexMap.set(listId, count)
      }
      layout = this.columnManager.getLayout(currentDirection)
      isColumnEnabled = !!layout && layout.count > 1
    }
    // 行快照：仅主文档且开启行级增量时记录（未开启时无额外开销）。
    // 闭包捕获的是调用时刻的跨行状态，两个记录点（首行/换行诞生新行）共用
    const isRecordRowSnapshot =
      this.options.lab.incrementalCompute &&
      !isFromTable &&
      elementList === this.elementList
    const buildRowComputeState = (
      rowIndex: number,
      x: number,
      controlWidth: number
    ): IRowComputeState => ({
      rowIndex,
      x,
      y,
      pageNo,
      pageStartY,
      direction: currentDirection,
      margins: currentMargins,
      innerWidth: currentInnerWidth,
      startX: currentStartX,
      pageHeight: currentPageHeight,
      column: currentColumn,
      controlRealWidth: controlWidth,
      listIndexMap: new Map(listIndexMap)
    })
    if (isRecordRowSnapshot && rowList.length) {
      this.incrementalRowComputer.recordSnapshot(
        rowList[0],
        buildRowComputeState(rowList[0].rowIndex, x, controlRealWidth)
      )
    }
    for (let i = resumeStartIndex; i < elementList.length; i++) {
      const curRow: IRow = rowList[rowList.length - 1]
      const element = elementList[i]
      // 断点续算：复杂结构元素不参与增量，由调用方退化为全量计算
      if (payload.resume?.shouldAbort?.(element, i)) break
      // 元素参与计算前的控件最小宽度累计（行快照需要描述行首元素消费前的状态）
      const preControlRealWidth = controlRealWidth
      const rowMargin = this.getElementRowMargin(element)
      const metrics: IElementMetrics = {
        width: 0,
        height: 0,
        boundingBoxAscent: 0,
        boundingBoxDescent: 0
      }
      // 实际可用宽度
      const offsetX =
        curRow.offsetX ||
        (element.listId &&
          (listStyleMap.get(element.listId) || 0) +
            (element.listLevel
              ? this.listParticle.LIST_INDENT_WIDTH * element.listLevel * scale
              : 0)) ||
        0
      const rowMaxWidth =
        isColumnEnabled && layout ? layout.width : currentInnerWidth
      const availableWidth = rowMaxWidth - offsetX
      // 增加起始位置坐标偏移量
      const isStartElement = curRow.elementList.length === 1
      x += isStartElement ? offsetX : 0
      y += isStartElement ? curRow.offsetY || 0 : 0
      if (
        (element.hide ||
          element.control?.hide ||
          this.conditionManager.isElementHidden(element) ||
          (element.area?.hide && !this.isAreaHideDisabled()) ||
          this.traceParticle.isTraceHidden(element)) &&
        !this.isDesignMode()
      ) {
        // 断点续算：行首隐藏元素的高度继承自上一行末元素（续算点上一行由调用方传入）
        const preElement =
          curRow.elementList[curRow.elementList.length - 1] ||
          (i === resumeStartIndex
            ? payload.resume?.preRowLastElement
            : undefined)
        metrics.height =
          preElement?.metrics.height || this.options.defaultSize * scale
        metrics.boundingBoxAscent = preElement?.metrics.boundingBoxAscent || 0
        metrics.boundingBoxDescent = preElement?.metrics.boundingBoxDescent || 0
      } else if (
        element.type === ElementType.IMAGE ||
        element.type === ElementType.LATEX
      ) {
        // 浮动图片无需计算数据
        if (
          element.imgDisplay === ImageDisplay.SURROUND ||
          element.imgDisplay === ImageDisplay.FLOAT_TOP ||
          element.imgDisplay === ImageDisplay.FLOAT_BOTTOM
        ) {
          metrics.width = 0
          metrics.height = 0
          metrics.boundingBoxDescent = 0
        } else {
          // 需求 5.3：图片四向内边距，布局预留 padL+padR（左右）/ padT+padB（上下），
          // 绘制时内缩；上下内边距计入行高，避免与后续内容/分页重叠。
          const {
            padT: padTDoc,
            padR: padRDoc,
            padB: padBDoc,
            padL: padLDoc
          } = getImagePadding(element)
          const padL = padLDoc * scale
          const padR = padRDoc * scale
          const padT = padTDoc * scale
          const padB = padBDoc * scale
          const padLR = padL + padR
          const padTB = padT + padB
          let elementWidth: number
          let elementHeight: number
          if (element.isScaling && element.imgScaleRatio) {
            // 需求 5.6：相对容器（单元格/页面）宽度实时计算，doc 单位、与
            // scale 无关。写入独立临时字段 imgLiveWidth/Height，
            // 不污染 element.width/height（后者被续页/表头/位置列表复用）。
            const containerWidthDoc = availableWidth / scale
            const padLRDoc = (padL + padR) / scale
            // 需求 5.6：先按容器占比（imgScaleRatio=1/count）切分，再在每张图的份额内
            // 扣除左右 padding 实现内缩。若先扣 padding 再乘占比，count>1 时每张图都会
            // 把 padLR 计入自身份额并叠加，导致整体宽度溢出（缩放异常）。
            const targetWdoc = Math.max(
              0,
              containerWidthDoc * element.imgScaleRatio - padLRDoc
            )
            // 以写入时的宽高比保持比例（多次计算后宽高比恒定）
            const aspect =
              element.width! > 0 ? element.height! / element.width! : 0
            const targetHdoc = targetWdoc * aspect
            element.imgLiveWidth = targetWdoc
            element.imgLiveHeight = targetHdoc
            elementWidth = targetWdoc * scale
            elementHeight = targetHdoc * scale
            metrics.width = elementWidth + padLR
            // 上下内边距计入盒高，保证行高/分页预留完整高度
            metrics.height = elementHeight + padTB
            metrics.boundingBoxDescent = elementHeight + padTB
          } else {
            elementWidth = element.width! * scale
            elementHeight = element.height! * scale
            const slotWidth = elementWidth + padLR
            // 图片超出尺寸后自适应（图片大小大于可用宽度时）
            if (slotWidth > availableWidth) {
              const availContent = Math.max(0, availableWidth - padLR)
              const adaptiveHeight =
                (elementHeight * availContent) / elementWidth
              // 写入临时字段，避免污染 element.width/height
              //（后者被续页/表头/位置列表复用，污染会导致分页错乱）
              element.imgLiveWidth = availContent / scale
              element.imgLiveHeight = adaptiveHeight / scale
              metrics.width = availContent + padLR
              metrics.height = adaptiveHeight + padTB
              metrics.boundingBoxDescent = adaptiveHeight + padTB
            } else {
              // 非自适应时清除可能残留的临时尺寸，回退到 element.width/height
              element.imgLiveWidth = undefined
              element.imgLiveHeight = undefined
              metrics.width = slotWidth
              metrics.height = elementHeight + padTB
              metrics.boundingBoxDescent = elementHeight + padTB
            }
          }
          // 增加题注高度（支持多行换行）。必须与 ImageParticle._renderCaption
          // 完全同源：同一字体串/字号回退链/换行宽（paddingX）/行高倍数
          // （lineHeight）/最大行数截断（maxLines），否则两侧行数不一致会重叠或留空。
          if (element.imgCaption?.value) {
            const caption = element.imgCaption
            const fontSize = caption.fontSize ?? caption.size ?? imgCaption.size
            const fontFamily =
              caption.fontFamily || caption.font || imgCaption.font
            const fontWeight = `${caption.fontWeight ?? 'normal'}`
            const fontStyle = caption.fontStyle || 'normal'
            const lineHeight = fontSize * scale * (caption.lineHeight ?? 1.4)
            // 四向间距与绘制侧共用 getCaptionSpacing（兼容旧 marginY/paddingX 单值）
            const capSpacing = getCaptionSpacing(caption)
            const capMarginTop = capSpacing.marginTop * scale
            const capMarginBottom = capSpacing.marginBottom * scale
            const capPaddingLeft = capSpacing.paddingLeft * scale
            const capPaddingRight = capSpacing.paddingRight * scale
            const capMaxLines = caption.maxLines ?? 0
            ctx.font = `${fontStyle} ${fontWeight} ${fontSize * scale}px ${fontFamily}`
            let captionText = caption.value
            if (captionText.includes('{imageNo}')) {
              const elementList = this.getOriginalMainElementList()
              const imageNo =
                Math.max(countImagesBeforeTarget(elementList, element), 0) + 1
              captionText = substituteImageNo(captionText, imageNo)
            }
            const { padL: capPadL, padR: capPadR } = getImagePadding(element)
            // 题注盒宽 = 图像内容宽 + 图片左右内边距（与绘制侧 boxWidth 一致）
            const capBoxWidth =
              (element.imgLiveWidth ?? element.width!) * scale +
              capPadL * scale +
              capPadR * scale
            const capInnerWidth = Math.max(
              capBoxWidth - capPaddingLeft - capPaddingRight,
              1
            )
            const wrapped = wrapCaptionLines(ctx, captionText, capInnerWidth)
            const lines = truncateCaptionLines(
              ctx,
              wrapped,
              capMaxLines,
              capInnerWidth
            )
            const textBlockH = lines.length * lineHeight
            // 预留：上 margin + 文本块 + 下 margin（与绘制盒位置精确对应，
            // 图片下内边距 padB 已计入图片盒 descent，不重复预留）
            metrics.boundingBoxAscent +=
              capMarginTop + textBlockH + capMarginBottom
          }
        }
      } else if (element.type === ElementType.TABLE) {
        // 需求 8.6：单元格内边距优先取表格元素自身 tdPadding，回退到全局 table.tdPadding
        const baseTdPadding = element.tdPadding ?? this.options.table.tdPadding
        // 需求 8.7：仅含子表的单元格使用独立内边距（childTableTdPadding），与常规 tdPadding 解耦
        const childTdPadding =
          this.options.table.childTableTdPadding ?? baseTdPadding
        const tdPaddingHeight = baseTdPadding[0] + baseTdPadding[2]
        // 表格跨页在渲染层拆分行（数据层保持单一表格）
        const trList = element.trList!
        // 需求 8.3：联动驱动的单元格显隐（仅非编辑模式生效；编辑模式始终显示）
        const isEditMode = this.getMode() === EditorMode.EDIT
        const hasLinkage = element.trList!.some(tr =>
          tr.tdList.some(
            td =>
              td.enableLink ||
              td.linkChildIds?.length ||
              td.show !== undefined ||
              td.hasChild
          )
        )
        let showMap: Map<string, boolean> | null = null
        // 需求 8.3：非编辑模式下计算本表联动显隐（编辑模式始终显示）
        if (hasLinkage && !isEditMode) {
          showMap = resolveCellShow(element)
        }
        // 重置tr高度：行高不可低于一个单元格最小高度；
        // 拆分单元格均分出的行通过 forceMinHeight 保留精确高度。
        const tdMinHeight =
          tdPaddingHeight + defaultSize + (rowMargin * 2) / scale
        for (let t = 0; t < trList.length; t++) {
          const tr = trList[t]
          tr.height =
            tr.forceMinHeight && tr.minHeight !== undefined
              ? tr.minHeight
              : Math.max(tdMinHeight, tr.minHeight || 0)
          tr.minHeight = tr.height
        }
        // 表格不允许超出正文区域时：等比例压缩列宽至内容区内，并清除横向偏移
        if (!overflow) {
          shrinkColgroupToWidth(
            element.colgroup!,
            this.getOriginalInnerWidth(),
            defaultColMinWidth
          )
          element.translateX = 0
        }
        // 计算表格行列
        this.tableParticle.computeRowColInfo(element)
        // 计算表格内元素信息
        const hiddenMap = new Map<string, boolean>()
        for (let t = 0; t < trList.length; t++) {
          const tr = trList[t]
          for (let d = 0; d < tr.tdList.length; d++) {
            const td = tr.tdList[d]
            // 需求 8.7：含子表的单元格使用独立内边距（childTdPadding 优先于全局
            // childTableTdPadding，再回退常规 tdPadding），实现「仅子表单元格」单独配置
            const cellPadding = td.hasChild
              ? (td.childTdPadding ?? childTdPadding)
              : baseTdPadding
            const cellPaddingWidth = cellPadding[1] + cellPadding[3]
            const cellPaddingHeight = cellPadding[0] + cellPadding[2]
            // 需求 8.6：把本表决议后的内边距写入单元格，供后续定位/绘制按单元格读取
            td.tdPadding = cellPadding
            // 需求 8.3（非编辑模式联动显隐）与 8.2（表单模式空子表不显示）
            const hidden =
              (showMap ? showMap.get(td.id!) === false : false) ||
              this.conditionManager.isTdHidden(element, td) ||
              (td.hasChild === true &&
                !isEditMode &&
                (!td.childData || td.childData.length === 0))
            hiddenMap.set(td.id!, hidden)
            // 需求 8.4.2/8.4.3：hasChild 单元格渲染「等效结果单元格」网格
            // （编辑模式作为预览，表单模式展示真实数据；点击均打开配置对话框）
            let elementList: IElement[]
            if (td.hasChild) {
              const structure = td.childTables
              if (hidden) {
                // 需求 8.3.2 / 8.2：联动隐藏或空子表时不渲染子表头，留空占位
                elementList = [{ value: ZERO }]
              } else if (structure?.header?.length) {
                // 需求 8.4.2 / 8.1.3：编辑模式仅渲染「占位符/预览」（不承载实际数据），
                // 仅表头网格，无数据行；表单、只读模式才展示真实数据。
                const renderData = isEditMode ? [] : (td.childData ?? [])
                elementList = [
                  buildChildTableElement(structure.header, renderData, {
                    rowHeight: structure.rowHeight,
                    // 8.4.1.4.1：子表格宽度不超过所在单元格内容宽（已扣除容器与子表自身内边距）
                    maxWidth: td.width
                      ? td.width - cellPaddingWidth
                      : undefined,
                    // 需求 8.7：子表自身单元格的内边距用全局 tdPadding（与常规单元格一致），
                    // 而非父级 childTableTdPadding（那是「拥有子表的父单元格」的内边距）。
                    // 父单元格的内边距已通过 maxWidth = td.width - cellPaddingWidth 扣除。
                    tdPadding: baseTdPadding
                  })
                ]
              } else {
                elementList = [
                  {
                    value: `子表：${td.name || td.id}（右键配置）`,
                    color: '#8a8a8a',
                    italic: true
                  } as IElement
                ]
              }
              // 关键：把本帧渲染用的网格写回 td.value，使 drawRow 的 elementList
              // 与 td.rowList 一致，避免索引越界（drawRow 以 td.value 为绘制源）
              td.value = elementList
            } else {
              // 防御：td.value 可能为空/undefined（如刚由命令清空），避免空数组进入 computeListStyle 崩溃
              elementList =
                hidden || !td.value || td.value.length === 0
                  ? [{ value: ZERO }]
                  : td.value
            }
            // 需求 8.4（可视化）：高亮仅在「拾取模式」生效，关闭弹窗即恢复
            // - 橙色：当前正在配置的联动源单元格（linkSourceId）
            // - 蓝色：已被关联为联动子单元格的目标单元格（linkTargetIds）
            // 每次渲染都会执行本块，非拾取时把遗留的高亮色清除回原背景。
            if (td.id) {
              const isSource = this.linkPicking && this.linkSourceId === td.id
              const isTarget = this.linkPicking && linkTargetIds.has(td.id)
              if (isSource) {
                td.backgroundColor = '#ffd9a0'
              } else if (isTarget) {
                td.backgroundColor = '#9ec5ff'
              } else if (
                td.backgroundColor === '#ffd9a0' ||
                td.backgroundColor === '#9ec5ff'
              ) {
                td.backgroundColor = undefined
              }
            }
            const tdInnerWidth = (td.width! - cellPaddingWidth) * scale
            const rowList = this.computeRowList({
              innerWidth: tdInnerWidth,
              elementList,
              isFromTable: true,
              isPagingMode,
              linkTargetIds,
              // 子表单元格逐字符断行，与预览 CSS break-all 一致
              wordBreak: td.isChildTableCell ? WordBreak.BREAK_ALL : undefined
            })
            const rowHeight = rowList.reduce((pre, cur) => pre + cur.height, 0)
            td.rowList = rowList
            // 移除缩放导致的行高变化-渲染时会进行缩放调整
            let curTdHeight = rowHeight / scale + cellPaddingHeight
            // 需求 8.4/8.2：子表单元格应紧贴子表格内容，单元格高度 = 子表格高度
            // （表头 + n 行数据），去除行内 rowMargin 与单元格上下内边距造成的底部空白条。
            // 注意：表格为块元素，行首会强制换行，导致 rowList[0] 往往是空种子行，
            // 真正的子表格位于其后某行，故需在 rowList 中定位 table 元素而非固定取 [0]。
            if (td.hasChild && !hidden) {
              const tableRow = rowList.find(
                row => row.elementList[0]?.type === ElementType.TABLE
              )
              if (tableRow) {
                curTdHeight = tableRow.elementList[0].metrics.height / scale
              }
            }
            // 内容高度大于当前单元格高度需增加
            if (td.height! < curTdHeight) {
              const extraHeight = curTdHeight - td.height!
              const changeTr = trList[t + td.rowspan - 1]
              changeTr.height += extraHeight
              changeTr.tdList.forEach(changeTd => {
                changeTd.height! += extraHeight
                if (!changeTd.realHeight) {
                  changeTd.realHeight = changeTd.height!
                } else {
                  changeTd.realHeight! += extraHeight
                }
              })
            }
            // 当前单元格最小高度及真实高度（包含跨列）
            let curTdMinHeight = 0
            let curTdRealHeight = 0
            let i = 0
            while (i < td.rowspan) {
              const curTr = trList[i + t] || trList[t]
              curTdMinHeight += curTr.minHeight!
              curTdRealHeight += curTr.height!
              i++
            }
            td.realMinHeight = curTdMinHeight
            td.realHeight = curTdRealHeight
            td.mainHeight = curTdHeight
          }
        }
        // 单元格高度大于实际内容高度需减少
        // 按「合并单元格的末行」归组，避免 deepClone 重排后索引错位，
        // 误把需要增高的单元格排除在减少量计算之外导致内容溢出
        for (let t = 0; t < trList.length; t++) {
          let reduceHeight = -1
          for (const tr of trList) {
            for (const td of tr.tdList) {
              const endRowIndex = td.rowIndex! + td.rowspan! - 1
              if (endRowIndex !== t) continue
              const curTdRealHeight = td.realHeight!
              const curTdHeight = td.mainHeight!
              const curTdMinHeight = td.realMinHeight!
              // 获取最大可减少高度
              const curReduceHeight =
                curTdHeight < curTdMinHeight
                  ? curTdRealHeight - curTdMinHeight
                  : curTdRealHeight - curTdHeight
              if (!~reduceHeight || curReduceHeight < reduceHeight) {
                reduceHeight = curReduceHeight
              }
            }
          }
          if (reduceHeight > 0) {
            const changeTr = trList[t]
            changeTr.height -= reduceHeight
            changeTr.tdList.forEach(changeTd => {
              changeTd.height! -= reduceHeight
              changeTd.realHeight! -= reduceHeight
            })
          }
        }
        // 单元格隐藏语义：
        // - 单个单元格隐藏时，仅隐藏内容，宽度/边框占位保留（elementList 已替换为 ZERO）
        // - 整行「已隐藏 + 无内容」的单元格占满该行时，折叠整行
        // - 无受控隐藏的空白行保持原行为，不参与折叠
        if (hiddenMap.size) {
          const isEmptyTd = (td: ITd): boolean => {
            if (td.hasChild) return !td.childData?.length
            return !td.value?.some(
              element => element.value !== ZERO && element.value !== ''
            )
          }
          for (const tr of trList) {
            const anyHidden = tr.tdList.some(td => hiddenMap.get(td.id!))
            const allHidden =
              anyHidden &&
              tr.tdList.every(td => hiddenMap.get(td.id!) || isEmptyTd(td))
            if (allHidden) {
              tr.height = 0
              tr.tdList.forEach(td => {
                td.height = 0
                td.realHeight = 0
                td.mainHeight = 0
              })
            }
          }
        }
        // 需要重新计算表格内值
        this.tableParticle.computeRowColInfo(element)
        // 计算出表格高度
        const tableHeight = this.tableParticle.getTableHeight(element)
        const tableWidth = this.tableParticle.getTableWidth(element)
        element.width = tableWidth
        element.height = tableHeight
        const elementWidth = tableWidth * scale
        const elementHeight = tableHeight * scale
        metrics.width = elementWidth
        metrics.height = elementHeight
        metrics.boundingBoxDescent = elementHeight
        // 与 upstream/main 一致：表格可视顶部贴行顶，负 ascent 仅抵消行距，
        // 单元格内容起点才能与表格背景/边框对齐；块间距只作用于底部。
        const tableBlockMargin =
          elementList[i + 1]?.type === ElementType.TABLE
            ? 0
            : this.getTableBlockMargin(element)
        metrics.boundingBoxAscent = -rowMargin
        metrics.boundingBoxDescent = Math.max(
          0,
          elementHeight + tableBlockMargin - rowMargin
        )
      } else if (element.type === ElementType.SEPARATOR) {
        const {
          separator: { lineWidth: defaultLineWidth }
        } = this.options
        const lineWidth = element.lineWidth || defaultLineWidth
        element.width = availableWidth / scale
        metrics.width = availableWidth
        metrics.height = lineWidth * scale
        metrics.boundingBoxAscent = -rowMargin
        metrics.boundingBoxDescent = -rowMargin + metrics.height
      } else if (element.type === ElementType.PAGE_BREAK) {
        element.width = availableWidth / scale
        metrics.width = availableWidth
        metrics.height = defaultSize
      } else if (
        element.type === ElementType.RADIO ||
        element.controlComponent === ControlComponent.RADIO
      ) {
        const { width, height, gap } = this.options.radio
        const elementWidth = width + gap * 2
        element.width = elementWidth
        metrics.width = elementWidth * scale
        metrics.height = height * scale
      } else if (
        element.type === ElementType.CHECKBOX ||
        element.controlComponent === ControlComponent.CHECKBOX
      ) {
        const { width, height, gap } = this.options.checkbox
        const elementWidth = width + gap * 2
        element.width = elementWidth
        metrics.width = elementWidth * scale
        metrics.height = height * scale
      } else if (element.type === ElementType.TAB) {
        metrics.width = defaultTabWidth * scale
        metrics.height = defaultSize * scale
        metrics.boundingBoxDescent = 0
        metrics.boundingBoxAscent =
          this.textParticle.getBasisWordBoundingBoxAscent(ctx, ctx.font)
      } else if (element.isControlMinWidthPlaceholder) {
        metrics.width = (element.width || 0) * scale
        metrics.height = defaultSize * scale
        ctx.font = this.getElementFont(element)
        const basisMetrics = this.textParticle.measureBasisWord(
          ctx,
          element.font!
        )
        metrics.boundingBoxAscent = basisMetrics.actualBoundingBoxAscent * scale
        metrics.boundingBoxDescent =
          basisMetrics.actualBoundingBoxDescent * scale
      } else if (element.type === ElementType.BLOCK) {
        if (!element.width) {
          metrics.width = availableWidth
        } else {
          const elementWidth = element.width * scale
          metrics.width = Math.min(elementWidth, availableWidth)
        }
        metrics.height = element.height! * scale
        metrics.boundingBoxDescent = metrics.height
        metrics.boundingBoxAscent = 0
      } else if (element.type === ElementType.LABEL) {
        const {
          defaultSize,
          label: { defaultPadding }
        } = this.options
        ctx.font = this.getElementFont(element)
        const fontMetrics = this.textParticle.measureText(ctx, element)
        metrics.width =
          (fontMetrics.width + defaultPadding[1] + defaultPadding[3]) * scale
        metrics.height = (element.size || defaultSize) * scale
        metrics.boundingBoxDescent = 0
        metrics.boundingBoxAscent =
          (defaultPadding[0] + fontMetrics.actualBoundingBoxAscent) * scale
      } else {
        // 设置上下标真实字体尺寸
        const size = element.size || defaultSize
        if (
          element.type === ElementType.SUPERSCRIPT ||
          element.type === ElementType.SUBSCRIPT
        ) {
          element.actualSize = Math.ceil(size * 0.6)
        }
        metrics.height = (element.actualSize || size) * scale
        ctx.font = this.getElementFont(element)
        const fontMetrics = this.textParticle.measureText(ctx, element)
        metrics.width = fontMetrics.width * scale
        if (element.letterSpacing) {
          metrics.width += element.letterSpacing * scale
        }
        // 使用基于字体的基准度量以确保一致的行高，避免字符特定度量导致的布局跳动
        const basisMetrics = this.textParticle.measureBasisWord(
          ctx,
          element.font!
        )
        metrics.boundingBoxAscent = basisMetrics.actualBoundingBoxAscent * scale
        metrics.boundingBoxDescent =
          basisMetrics.actualBoundingBoxDescent * scale
        if (element.type === ElementType.SUPERSCRIPT) {
          metrics.boundingBoxAscent += metrics.height / 2
        } else if (element.type === ElementType.SUBSCRIPT) {
          metrics.boundingBoxDescent += metrics.height / 2
        }
      }
      const ascent =
        !element.hide &&
        !this.traceParticle.isTraceHidden(element) &&
        ((element.imgDisplay !== ImageDisplay.INLINE &&
          element.type === ElementType.IMAGE) ||
          element.type === ElementType.LATEX)
          ? metrics.height + rowMargin
          : metrics.boundingBoxAscent + rowMargin
      let height =
        rowMargin +
        metrics.boundingBoxAscent +
        metrics.boundingBoxDescent +
        rowMargin
      const rowElement: IRowElement = Object.assign(element, {
        metrics,
        left: 0,
        style: this.getElementFont(element, scale)
      })
      // 控件开始时统计宽度，结束时消费最小宽度并补充跨行占位
      if (
        rowElement.control?.minWidth &&
        !rowElement.isControlMinWidthPlaceholder &&
        !this.traceParticle.isTraceHidden(rowElement)
      ) {
        if (rowElement.controlComponent) {
          controlRealWidth += metrics.width
        }
        if (rowElement.controlComponent === ControlComponent.POSTFIX) {
          const controlMinWidth = rowElement.control.minWidth * scale
          const extraWidth = controlMinWidth - controlRealWidth
          const rowRemainingWidth = Math.max(
            availableWidth - curRow.width - rowElement.metrics.width,
            0
          )
          // 设置最小宽度控件属性（字符偏移量）
          this.control.setMinWidthControlInfo({
            row: curRow,
            rowElement,
            availableWidth,
            controlRealWidth
          })
          let placeholderWidth = extraWidth - rowRemainingWidth
          const placeholderList: IElement[] = []
          while (placeholderWidth > 0) {
            const width = Math.min(placeholderWidth, availableWidth)
            placeholderList.push({
              ...rowElement,
              value: '',
              width: width / scale,
              left: 0,
              isControlMinWidthPlaceholder: true
            } as IElement)
            placeholderWidth -= width
          }
          if (placeholderList.length) {
            elementList.splice(i + 1, 0, ...placeholderList)
            this.controlMinWidthPlaceholderElementListSet.add(elementList)
          }
          controlRealWidth = 0
        }
      }
      // 超过限定宽度
      const preElement = elementList[i - 1]
      let nextElement = elementList[i + 1]
      // 累计行宽 + 当前元素宽度 + 排版宽度(英文单词整体宽度 + 后面标点符号宽度)
      let curRowWidth = curRow.width + metrics.width
      if (wordBreak === WordBreak.BREAK_WORD) {
        if (
          (!preElement?.type || preElement?.type === ElementType.TEXT) &&
          (!element.type || element.type === ElementType.TEXT)
        ) {
          // 英文单词
          const word = `${preElement?.value || ''}${element.value}`
          if (this.WORD_LIKE_REG.test(word)) {
            const { width, endElement } = this.textParticle.measureWord(
              ctx,
              elementList,
              i
            )
            // 后面存在元素 && 单词宽度大于行可用宽度，无需折行
            const wordWidth = width * scale
            if (endElement && wordWidth <= availableWidth) {
              curRowWidth += wordWidth
              nextElement = endElement
            }
          }
          // 标点符号
          const punctuationWidth = this.textParticle.measurePunctuationWidth(
            ctx,
            nextElement
          )
          curRowWidth += punctuationWidth * scale
        }
      }
      // 列表信息
      if (element.listId && element.value === ZERO && !element.listWrap) {
        if (listIndexMap.has(element.listId)) {
          listIndexMap.set(
            element.listId,
            (listIndexMap.get(element.listId) ?? 0) + 1
          )
        } else {
          listIndexMap.set(element.listId, 0)
        }
      }
      // 计算四周环绕导致的元素偏移量
      const surroundPosition = this.position.setSurroundPosition({
        pageNo,
        rowElement,
        row: curRow,
        rowElementRect: {
          x,
          y,
          height,
          width: metrics.width
        },
        availableWidth,
        surroundElementList
      })
      x = surroundPosition.x
      curRowWidth += surroundPosition.rowIncreaseWidth
      x += metrics.width
      // 是否强制换行
      const isForceBreak =
        element.type === ElementType.SEPARATOR ||
        element.type === ElementType.TABLE ||
        preElement?.type === ElementType.TABLE ||
        preElement?.type === ElementType.BLOCK ||
        element.type === ElementType.BLOCK ||
        preElement?.type === ElementType.PAGE_BREAK ||
        preElement?.imgDisplay === ImageDisplay.INLINE ||
        element.imgDisplay === ImageDisplay.INLINE ||
        preElement?.listId !== element.listId ||
        (preElement?.areaId !== element.areaId &&
          !(element.area?.hide && !this.isAreaHideDisabled())) ||
        (element.control?.flexDirection === FlexDirection.COLUMN &&
          (element.controlComponent === ControlComponent.CHECKBOX ||
            element.controlComponent === ControlComponent.RADIO) &&
          preElement?.controlComponent === ControlComponent.VALUE) ||
        (i !== 0 &&
          element.value === ZERO &&
          // 控件前后缀以零宽 ZERO 占位（行内锚点），不应当作段落结束符强制换行，
          // 否则会把控件顶到独立行、上下各断出空行
          element.controlComponent !== ControlComponent.PREFIX &&
          element.controlComponent !== ControlComponent.POSTFIX &&
          !(element.area?.hide && !this.isAreaHideDisabled()))
      // 是否宽度不足导致换行
      // 需求 5.6：浮点容差。图片槽宽×张数与容器宽在数学上精确相等
      //（如单元格内 count=4：4×(157+20)×s === 708×s），但 IEEE754 累加在个别
      // scale（如 0.8/1.6）下末位多出 ~1e-13，导致最后一张被误判换行（一行少一张）。
      // 0.01px 容差仅吸收浮点噪声，不影响真实溢出判断（0.01px 视觉不可见）。
      const isWidthNotEnough = curRowWidth > availableWidth + 0.01
      const isWrap = isForceBreak || isWidthNotEnough
      // 新行数据处理
      if (isWrap) {
        const row: IRow = {
          width: metrics.width,
          height,
          startIndex: i,
          elementList: [rowElement],
          ascent,
          rowIndex: curRow.rowIndex + 1,
          rowFlex: elementList[i]?.rowFlex || elementList[i + 1]?.rowFlex,
          isPageBreak: element.type === ElementType.PAGE_BREAK,
          ...(isColumnEnabled ? { columnIndex: currentColumn } : {})
        }
        if (row.isPageBreak && element.paperDirection) {
          row.paperDirection = element.paperDirection
        }
        // 控件缩进
        if (
          rowElement.controlComponent !== ControlComponent.PREFIX &&
          rowElement.control?.indentation === ControlIndentation.VALUE_START
        ) {
          // 查找到非前缀的第一个元素位置
          const preStartIndex = curRow.elementList.findIndex(
            el =>
              el.controlId === rowElement.controlId &&
              el.controlComponent !== ControlComponent.PREFIX
          )
          if (~preStartIndex) {
            const preRowPositionList = this.position.computeRowPosition({
              row: curRow,
              innerWidth: currentInnerWidth
            })
            const valueStartPosition = preRowPositionList[preStartIndex]
            if (valueStartPosition) {
              row.offsetX = valueStartPosition.coordinate.leftTop[0]
            }
          }
        }
        // 列表缩进
        if (element.listId) {
          row.isList = true
          row.offsetX =
            (listStyleMap.get(element.listId!) || 0) +
            (element.listLevel
              ? this.listParticle.LIST_INDENT_WIDTH * element.listLevel * scale
              : 0)
          row.listIndex = listIndexMap.get(element.listId!) ?? 0
        }
        // Y轴偏移量
        row.offsetY =
          !isFromTable &&
          element.area?.top &&
          element.areaId !== elementList[i - 1]?.areaId
            ? element.area.top * scale
            : 0
        // 段前间距：换行符引领的行为新段落首行
        // 换行符归属于新段落元素集合，优先从换行符自身读取
        if (element.value === ZERO && !element.listWrap) {
          row.offsetY +=
            (element.spacingBefore || elementList[i + 1]?.spacingBefore || 0) *
            scale
        }
        // 需求：正文首个内容为表格时，固定上移一个行距，消除其与页眉间的
        // 间隙，使首行表格与分页首行表格表现一致（上移量记入 anchorTopOffset，
        // 由位置层与绘制层统一应用，行高保持不变以避免与下方间距错位）。
        // 注意：formatElementList 会在文档首补偿 ZERO 零宽字符，表格的实际
        // 元素索引通常为 1，故用「当前是首个生成的行」判断而非 i === 0
        if (
          payload.isMainBody &&
          !payload.resume &&
          element.type === ElementType.TABLE &&
          // 文档首补偿的 ZERO 零宽字符会先生成一个空行，故「正文首个内容」
          // 的判断为：表格之前仅存在零宽补偿字符（而非 rowList 为空）
          elementList.slice(0, i).every(el => !el.type && el.value === ZERO)
        ) {
          row.anchorTopOffset =
            this.options.defaultBasicRowMarginHeight *
            this.options.defaultRowMargin
        }
        rowList.push(row)
      } else {
        // 断点续算：种子行吸收行首元素时补齐行出生属性（列表缩进/序号、区域偏移），
        // 与换行分支诞生新行时的赋值保持一致（文档首行与全量计算一致不补齐）
        if (payload.resume && curRow.elementList.length === 0 && i !== 0) {
          if (element.listId) {
            curRow.isList = true
            curRow.offsetX =
              (listStyleMap.get(element.listId) || 0) +
              (element.listLevel
                ? this.listParticle.LIST_INDENT_WIDTH *
                  element.listLevel *
                  scale
                : 0)
            curRow.listIndex = listIndexMap.get(element.listId) ?? 0
          }
          curRow.offsetY =
            !isFromTable &&
            element.area?.top &&
            element.areaId !== elementList[i - 1]?.areaId
              ? element.area.top * scale
              : 0
        }
        curRow.width += metrics.width
        // 减小块元素前第一行空行行高
        if (
          i === 0 &&
          (getIsBlockElement(elementList[1]) || !!elementList[1]?.areaId)
        ) {
          curRow.height = defaultBasicRowMarginHeight
          curRow.ascent = defaultBasicRowMarginHeight
        } else if (curRow.height < height) {
          curRow.height = height
          curRow.ascent = ascent
        }
        curRow.elementList.push(rowElement)
      }
      // 行结束时逻辑
      if (isWrap || i === elementList.length - 1) {
        // 非独占行表格：主排版与 upstream/main 的 LayoutEngine 一样执行行内盒子对齐，
        // 否则表格的 ascent 仍为负，单元格内容会画到单元格上方。
        if (curRow.elementList.some(element => getIsEmbedTable(element))) {
          this.layoutEngine._alignEmbedTableRow(curRow)
        }
        // 段后间距：段落末行增加高度
        // 换行符归属于下一段落元素集合，需从当前段落末尾元素读取
        if (isWrap && element.value === ZERO && !element.listWrap) {
          const spacingAfter = (elementList[i - 1]?.spacingAfter || 0) * scale
          if (spacingAfter) {
            curRow.spacingAfter = spacingAfter
            curRow.height += spacingAfter
          }
        }
        // 行内全部为隐藏元素时 => 行高折叠（仅当行内不止换行符一个元素时）
        if (!this.isDesignMode() && curRow.height > 0) {
          const visibleElements = curRow.elementList.filter(
            el => el.value !== ZERO
          )
          const isAllHidden =
            visibleElements.length > 0 &&
            visibleElements.every(
              el =>
                el.hide ||
                el.control?.hide ||
                this.conditionManager.isElementHidden(el) ||
                (el.area?.hide && !this.isAreaHideDisabled()) ||
                this.traceParticle.isTraceHidden(el)
            )
          if (isAllHidden) {
            curRow.height = 0
          }
        }
        // 需求：整行内容仅由图片组成时，用图片高度直接作为行高、去除上下行距(rowMargin)，
        // 避免图片上下出现多余空白。作用于「整行内容都是图片(无文本)」的场景，
        // 含带题注的图片行：行高 = 最高图片盒 + 最大题注预留（margin/行高/行数），
        // 即图片上下 padding=0 且题注上下 margin=0 时行间无额外间隙
        // （控件内图片默认 imgDisplay 为 undefined，按非内联分支计算，需区分处理）。
        // 与分页无关：仅缩小该行高度，分页依据的同样是该 height 变量，逻辑不变。
        {
          const contentElements = curRow.elementList.filter(el => {
            if (el.value === ZERO) return false
            // 控件边界/前后缀/占位符等结构标记（非 VALUE）不计入内容
            if (
              el.controlComponent &&
              el.controlComponent !== ControlComponent.VALUE
            ) {
              return false
            }
            return true
          })
          const allImage =
            contentElements.length > 0 &&
            contentElements.every(
              el =>
                el.type === ElementType.IMAGE &&
                el.imgDisplay !== ImageDisplay.SURROUND &&
                !el.hide &&
                !this.traceParticle.isTraceHidden(el)
            )
          if (allImage) {
            // 控件内图片默认 imgDisplay 为 undefined => 非内联(浮动)分支：
            //   offsetY = curRow.ascent - metrics.height，需令 ascent = 最高图片盒高
            //   使最高图 offsetY=0（题注自图片盒底起绘，随行高压缩自然贴合）；
            // 内联图片：offsetY = curRow.ascent，令 ascent = 0 即可贴顶。
            const isInline = contentElements.every(
              el => el.imgDisplay === ImageDisplay.INLINE
            )
            const imgH = Math.max(
              ...contentElements.map(el => el.metrics.height)
            )
            const totalH = Math.max(
              ...contentElements.map(
                el => el.metrics.height + el.metrics.boundingBoxAscent
              )
            )
            curRow.height = totalH
            curRow.ascent = isInline ? 0 : imgH
            curRow.isImageOnlyRow = true
            height = totalH
          }
        }
        // 换行原因：宽度不足
        curRow.isWidthNotEnough = isWidthNotEnough && !isForceBreak
        // 两端对齐、分散对齐
        if (
          !curRow.isSurround &&
          (preElement?.rowFlex === RowFlex.JUSTIFY ||
            (preElement?.rowFlex === RowFlex.ALIGNMENT &&
              curRow.isWidthNotEnough))
        ) {
          // 忽略换行符及尾部元素间隔设置
          const rowElementList =
            curRow.elementList[0]?.value === ZERO
              ? curRow.elementList.slice(1)
              : curRow.elementList
          // 仅当存在 2 个及以上真实元素时才需要分配间距，
          // 避免单元素行 (length - 1 === 0) 触发除零得到 NaN/Infinity
          if (rowElementList.length > 1) {
            const gap =
              (availableWidth - curRow.width) / (rowElementList.length - 1)
            for (let e = 0; e < rowElementList.length - 1; e++) {
              const el = rowElementList[e]
              el.metrics.width += gap
            }
          }
          curRow.width = availableWidth
        }
      }
      // 重新计算坐标、页码、下一行首行元素环绕交叉
      if (isWrap) {
        const columnOffset = !layout ? 0 : layout.offsets[currentColumn] || 0
        x = currentStartX + columnOffset
        y += curRow.height
        if (isPagingMode && !isFromTable && currentPageHeight) {
          const isPageBreakElement = element.type === ElementType.PAGE_BREAK
          const nextDirection =
            element.paperDirection || this.options.paperDirection
          if (isPageBreakElement && nextDirection !== currentDirection) {
            // 分页符切换后续节方向，未指定时回到全局方向
            currentDirection = nextDirection
            currentMargins = this.getMargins(currentDirection)
            currentInnerWidth =
              this.getWidth(currentDirection) -
              currentMargins[1] -
              currentMargins[3]
            currentStartX = currentMargins[3]
            currentPageHeight = this.getHeight(currentDirection)
            // 分栏布局随节方向切换
            layout = this.columnManager.getLayout(currentDirection)
            isColumnEnabled = !!layout && layout.count > 1
          }
          const curMainOuterHeight = this.getMainOuterHeight(
            pageNo,
            currentDirection
          )
          const isOverflow =
            y - pageStartY + curMainOuterHeight + height > currentPageHeight
          if (isOverflow || isPageBreakElement) {
            if (
              !isPageBreakElement &&
              isColumnEnabled &&
              layout &&
              currentColumn < layout.count - 1
            ) {
              currentColumn += 1
              y = pageStartY
              x = currentStartX + (layout.offsets[currentColumn] || 0)
            } else {
              // 删除多余四周环绕型元素
              deleteSurroundElementList(surroundElementList, pageNo)
              pageNo += 1
              currentColumn = 0
              pageStartY =
                currentMargins[0] + this.getHeader().getExtraHeight(pageNo)
              y = pageStartY
              x = currentStartX + (layout ? layout.offsets[0] || 0 : 0)
            }
          }
        }
        // 同步新行的栏索引（栏游标可能在翻栏/翻页逻辑中变化）
        const nextRow = rowList[rowList.length - 1]
        if (nextRow && isColumnEnabled && nextRow.columnIndex !== undefined) {
          nextRow.columnIndex = currentColumn
        }
        // 计算下一行第一个元素是否存在环绕交叉
        rowElement.left = 0
        const surroundPosition = this.position.setSurroundPosition({
          pageNo,
          rowElement,
          row: nextRow,
          rowElementRect: {
            x,
            y,
            height,
            width: metrics.width
          },
          availableWidth,
          surroundElementList
        })
        x = surroundPosition.x
        x += metrics.width
        // 行快照：每个新行的起始状态都是增量续算的恢复点。
        // 快照描述行首元素参与计算前的状态（x 不含行首元素宽度）
        if (isRecordRowSnapshot && nextRow) {
          const snapshot = buildRowComputeState(
            nextRow.rowIndex,
            surroundPosition.x,
            preControlRealWidth
          )
          this.incrementalRowComputer.recordSnapshot(
            nextRow,
            snapshot,
            rowElement
          )
          // 断点续算：新行与旧行结构状态收敛即提前结束，其后旧行原样复用
          if (payload.resume?.converge?.(snapshot, rowElement, i)) break
        }
      }
    }
    return rowList
  }

  private _computePageList(): IRow[][] {
    const {
      pageMode,
      paperDirection,
      pageNumber: { maxPageNo }
    } = this.options
    const result = this.layoutEngine.computePageList({
      rowList: this.rowList,
      elementList: this.elementList,
      pageMode,
      paperDirection,
      maxPageNo
    })
    this.elementList = result.elementList
    this.pageDirectionList = result.pageDirectionList
    this.isElementListTruncated = result.isElementListTruncated
    if (pageMode === PageMode.CONTINUITY) {
      const height = this.getHeight()
      const marginHeight = this.getMainOuterHeight(0)
      let pageHeight = marginHeight
      // 重置高度
      pageHeight += this.rowList.reduce(
        (pre, cur) => pre + cur.height + (cur.offsetY || 0),
        0
      )
      const pageDom = this.backend.getPage(0)
      const pageDomHeight = Number(pageDom.style.height.replace('px', ''))
      const nextHeight =
        pageHeight > pageDomHeight
          ? pageHeight
          : pageHeight < height
            ? height
            : pageHeight
      this.backend.resizeHeight(0, nextHeight, this.getPagePixelRatio())
    }
    return result.pageRowList
  }

  private _drawHighlight(
    ctx: IRenderContext,
    payload: IDrawRowPayload
  ) {
    const { rowList, positionList, elementList } = payload
    const marginHeight = this.getDefaultBasicRowMarginHeight()
    const highlightMarginHeight = this.getHighlightMarginHeight()
    for (let i = 0; i < rowList.length; i++) {
      const curRow = rowList[i]
      // 内容高度：不含段后间距与区域补高
      const rowContentHeight =
        curRow.height -
        (curRow.spacingAfter || 0) -
        (curRow.areaPadding?.height || 0)
      let preHighlight = ''
      for (let j = 0; j < curRow.elementList.length; j++) {
        const element = curRow.elementList[j]
        // 高亮配置：元素 > 控件配置
        const highlight =
          element.highlight ||
          this.control.getControlHighlight(elementList, curRow.startIndex + j)
        if (highlight) {
          // 高亮元素相连需立即绘制，并记录下一元素坐标
          if (preHighlight && preHighlight !== highlight) {
            this.highlight.render(ctx)
          }
          // 当前元素位置信息记录（表格跨页片段行优先使用按元素保存的片段位置）
          const {
            coordinate: {
              leftTop: [x, y]
            }
          } =
            curRow.fragmentPositionList?.[j] ||
            curRow.fragmentPosition ||
            positionList[curRow.startIndex + j]
          // 元素向左偏移量
          const offsetX = element.left || 0
          this.highlight.recordFillInfo(
            ctx,
            x - offsetX,
            y + marginHeight - highlightMarginHeight, // 先减去行margin，再加上高亮margin
            element.metrics.width + offsetX,
            rowContentHeight - 2 * marginHeight + 2 * highlightMarginHeight,
            highlight,
            undefined,
            !!curRow.direction
          )
        } else if (preHighlight) {
          // 之前是高亮元素，当前不是需立即绘制
          this.highlight.render(ctx)
        }
        preHighlight = highlight
      }
      this.highlight.render(ctx)
    }
  }

  public drawRow(ctx: IRenderContext, payload: DrawRowPayload) {
    // 优先绘制高亮元素
    this._drawHighlight(ctx, payload)
    // 绘制元素、下划线、删除线、选区
    const {
      scale,
      table: { tdPadding },
      group,
      lineBreak,
      whiteSpace
    } = this.options
    const {
      rowList,
      pageNo,
      elementList,
      positionList,
      startIndex,
      zone,
      keyContext = {},
      isInTable = false,
      isDrawLineBreak = !lineBreak.disabled,
      isDrawWhiteSpace = !whiteSpace.disabled,
      isDrawRange = true
    } = payload
    const isPrintMode = this.isPrintMode()
    const isGraffitiMode = this.isGraffitiMode()
    const { isCrossRowCol, tableId } = this.range.getRange()
    // 单元格级选中区域（2.1）：独立于文本选区渲染
    const cellSelection = this.range.getCellSelection()
    const rowZone = zone ?? EditorZone.MAIN
    const zoneKey = buildZoneKey(rowZone, pageNo)
    const containerKey = keyContext.containerKey ?? zoneKey
    const tablePath = keyContext.tablePath ?? []
    let index = startIndex
    for (let i = 0; i < rowList.length; i++) {
      const curRow = rowList[i]
      const fragment = curRow.tableFragment
      const fragmentKey = fragment
        ? buildTableFragmentKey({
            containerKey,
            // 片段行内的表格元素（非独占行表格前可能有同行文字）
            tableId:
              curRow.elementList.find(
                element => element.type === ElementType.TABLE
              )?.id ?? `table:${curRow.startIndex}`,
            tablePath,
            ...fragment
          })
        : undefined
      if (fragmentKey) {
        ctx.beginGroup?.(fragmentKey, 'table-fragment')
      }
      const rowKey = buildRowKey({
        zoneKey,
        containerKey: fragmentKey ?? containerKey,
        occurrence: i
      })
      ctx.beginGroup?.(rowKey, 'row')
      // 内容高度：不含段后间距与区域补高
      const rowContentHeight =
        curRow.height -
        (curRow.spacingAfter || 0) -
        (curRow.areaPadding?.height || 0)
      // 选区绘制记录
      const rangeRecord: IElementFillRect = {
        x: 0,
        y: 0,
        width: 0,
        height: 0
      }
      const rangePositionList: IElementPosition[] | null = curRow.direction
        ? []
        : null
      let tableRangeElement: IElement | null = null
      let tableRangePosition: IElementPosition | null = null
      for (let j = 0; j < curRow.elementList.length; j++) {
        const element = curRow.elementList[j]
        // 表格跨页片段行：索引以行起始数据索引为基准，
        // 避免同页多片段时选区记录索引漂移
        if (curRow.tableFragment) {
          index = curRow.startIndex + j
        }
        const metrics = element.metrics
        // 当前元素位置信息（表格跨页片段行优先使用按元素保存的片段位置）
        const fragmentPositionByIndex = curRow.fragmentPositionList?.[j]
        const elementPosition =
          fragmentPositionByIndex ||
          curRow.fragmentPosition ||
          positionList[curRow.startIndex + j]
        const {
          ascent: offsetY,
          bidiLevel,
          coordinate: {
            leftTop: [x, y]
          }
        } = elementPosition
        const preElement = curRow.elementList[j - 1]
        // 条件块样式 overlay：编辑态使用随机色，报告态使用脚本返回值；
        // 两条通道互不读取，且只在此处绘制，不写回 element/td 样式字段。
        const conditionIndex =
          this.conditionManager.findBlockIndexByElement(element)
        if (
          conditionIndex >= 0 &&
          !this.conditionManager.isElementHidden(element) &&
          !element.hide &&
          !element.control?.hide
        ) {
          const isEdit = this.getMode() === EditorMode.EDIT
          const background = isEdit
            ? this.conditionManager.getEditStyle(conditionIndex)
                ?.backgroundColor
            : this.conditionManager.getReportStyle(conditionIndex).background
          const conditionMetrics =
            (
              curRow.fragmentPositionList?.[j] ||
              positionList[curRow.startIndex + j]
            )?.metrics || element.metrics
          if (background && conditionMetrics) {
            ctx.fillStyle = background
            ctx.fillRect(
              x,
              y + offsetY - conditionMetrics.boundingBoxAscent,
              conditionMetrics.width,
              conditionMetrics.height
            )
            if (isEdit && !this.conditionBadgeDrawn.has(conditionIndex)) {
              this.conditionBadgeDrawn.add(conditionIndex)
              ctx.fillStyle = '#666666'
              ctx.font = '10px sans-serif'
              ctx.fillText(
                String(conditionIndex + 1),
                x,
                y + offsetY - conditionMetrics.boundingBoxAscent + 10
              )
            }
          }
        }
        // 报告态文字样式：临时覆盖元素样式用于本次绘制，完成后恢复，不写回数据
        const reportStyles =
          conditionIndex >= 0 && this.getMode() !== EditorMode.EDIT
            ? this.conditionManager.getReportStyle(conditionIndex).styles
            : undefined
        const styleBackup: Record<string, unknown> = {}
        if (reportStyles) {
          const elementRecord = element as unknown as Record<string, unknown>
          const styleRecord = reportStyles as unknown as Record<string, unknown>
          for (const key of CONDITION_STYLE_KEYS) {
            if (key === 'backgroundColor') continue
            const value = styleRecord[key]
            if (value === undefined) continue
            styleBackup[key] = elementRecord[key]
            elementRecord[key] = value
          }
        }
        // 元素绘制
        if (
          (element.hide ||
            element.control?.hide ||
            this.conditionManager.isElementHidden(element) ||
            (element.area?.hide && !this.isAreaHideDisabled()) ||
            this.traceParticle.isTraceHidden(element)) &&
          !this.isDesignMode()
        ) {
          // 控件隐藏时不绘制
          this.textParticle.complete()
        } else if (
          // 需求 9：只读模式空控件不显示占位符，仅保留空白；
          // 表单模式下表格内无值控件同样渲染为空
          element.controlComponent === ControlComponent.PLACEHOLDER &&
          (this.getMode() === EditorMode.READONLY ||
            (isInTable && this.getMode() === EditorMode.FORM))
        ) {
          this.textParticle.complete()
        } else if (element.type === ElementType.IMAGE) {
          this.textParticle.complete()
          // 浮动图片单独绘制
          if (
            element.imgDisplay !== ImageDisplay.SURROUND &&
            element.imgDisplay !== ImageDisplay.FLOAT_TOP &&
            element.imgDisplay !== ImageDisplay.FLOAT_BOTTOM
          ) {
            this.imageParticle.render(ctx, element, x, y + offsetY)
          }
        } else if (element.type === ElementType.LATEX) {
          this.textParticle.complete()
          this.laTexParticle.render(ctx, element, x, y + offsetY)
        } else if (element.type === ElementType.TEXT_BOX) {
          // 文本框在前景层单独绘制
          this.textParticle.complete()
        } else if (element.type === ElementType.TABLE) {
          // 表格可视顶部：独占行表格贴行顶，非独占行表格按行内盒子垂直对齐定位
          const tableTop = y + getTableTopOffset(element, elementPosition)
          if (isCrossRowCol) {
            // 非独占行表格与文字同行，不覆盖同行文字已记录的选区起点
            if (!getIsEmbedTable(element)) {
              rangeRecord.x = x
              rangeRecord.y = y
            }
            tableRangeElement = element
            tableRangePosition = elementPosition
          }
          this.tableParticle.render(
            ctx,
            element,
            x,
            tableTop,
            curRow.tableFragment
          )
        } else if (element.type === ElementType.HYPERLINK) {
          if (curRow.direction) {
            // 方向行共享整形和 BiDi run，避免逐元素绘制破坏连写
            if (!element.color) {
              element.color = this.options.defaultHyperlinkColor
            }
            if (element.underline === undefined) element.underline = true
            this.textParticle.record(ctx, element, x, y + offsetY)
          } else {
            // 普通 LTR 保留原超链接绘制路径
            this.textParticle.complete()
            this.hyperlinkParticle.render(ctx, element, x, y + offsetY)
          }
        } else if (element.type === ElementType.LABEL) {
          this.textParticle.complete()
          this.labelParticle.render(
            ctx,
            element,
            x,
            y + offsetY,
            curRow.direction
          )
        } else if (element.type === ElementType.DATE) {
          const nextElement = curRow.elementList[j + 1]
          // LTR 保持原日期分段；方向行与相邻文本共享完整整形 run
          if (
            !curRow.direction &&
            (!preElement || preElement.dateId !== element.dateId)
          ) {
            this.textParticle.complete()
          }
          this.textParticle.record(ctx, element, x, y + offsetY)
          if (
            !curRow.direction &&
            (!nextElement || nextElement.dateId !== element.dateId)
          ) {
            this.textParticle.complete()
          }
        } else if (
          element.type === ElementType.SUPERSCRIPT ||
          element.type === ElementType.FOOTNOTE
        ) {
          this.textParticle.complete()
          this.superscriptParticle.render(
            ctx,
            element,
            x,
            y + offsetY,
            curRow.direction
              ? getBidiRunDirection(bidiLevel, curRow.direction)
              : undefined
          )
        } else if (element.type === ElementType.SUBSCRIPT) {
          this.underline.render(ctx)
          this.textParticle.complete()
          this.subscriptParticle.render(
            ctx,
            element,
            x,
            y + offsetY,
            curRow.direction
              ? getBidiRunDirection(bidiLevel, curRow.direction)
              : undefined
          )
        } else if (element.type === ElementType.SEPARATOR) {
          this.separatorParticle.render(ctx, element, x, y)
        } else if (element.type === ElementType.PAGE_BREAK) {
          if (this.mode !== EditorMode.CLEAN && !isPrintMode) {
            this.pageBreakParticle.render(ctx, element, x, y)
          }
        } else if (
          element.type === ElementType.CHECKBOX ||
          element.controlComponent === ControlComponent.CHECKBOX
        ) {
          this.textParticle.complete()
          this.checkboxParticle.render({
            ctx,
            x,
            y: y + offsetY,
            index: j,
            row: curRow
          })
        } else if (
          element.type === ElementType.RADIO ||
          element.controlComponent === ControlComponent.RADIO
        ) {
          this.textParticle.complete()
          this.radioParticle.render({
            ctx,
            x,
            y: y + offsetY,
            index: j,
            row: curRow
          })
        } else if (element.type === ElementType.TAB) {
          this.textParticle.complete()
          // 制表位命中位点时的前导符填充
          this.textParticle.renderTabLeader(ctx, element, x, y + offsetY)
        } else if (
          !curRow.direction &&
          (element.rowFlex === RowFlex.ALIGNMENT ||
            element.rowFlex === RowFlex.JUSTIFY)
        ) {
          // 如果是两端对齐，因canvas目前不支持letterSpacing需单独绘制文本
          // 先刷出已缓冲内容（如零宽补偿字符 ZERO），再以自身坐标重绘，
          // 避免共享 TextParticle 缓冲导致对齐元素绘制到错误坐标或丢失
          this.textParticle.complete()
          this.textParticle.record(ctx, element, x, y + offsetY)
          this.textParticle.complete()
        } else if (element.type === ElementType.BLOCK) {
          this.textParticle.complete()
          this.blockParticle.render(ctx, pageNo, element, x, y + offsetY)
        } else {
          // 如果当前元素设置左偏移，则上一元素立即绘制
          if (element.left) {
            this.textParticle.complete()
          }
          this.textParticle.record(ctx, element, x, y + offsetY)
          // 如果设置字宽、字间距、标点符号（避免浏览器排版缩小间距）需单独绘制
          if (
            element.width ||
            element.letterSpacing ||
            (!curRow.direction && PUNCTUATION_REG.test(element.value))
          ) {
            this.textParticle.complete()
          }
        }
        // 换行符绘制
        if (
          isDrawLineBreak &&
          !isPrintMode &&
          this.mode !== EditorMode.CLEAN &&
          !curRow.isWidthNotEnough &&
          j === curRow.elementList.length - 1
        ) {
          this.lineBreakParticle.render(
            ctx,
            element,
            x,
            y + rowContentHeight / 2
          )
        }
        // 空白符绘制
        if (isDrawWhiteSpace && WHITE_SPACE_REG.test(element.value)) {
          this.whiteSpaceParticle.render(
            ctx,
            element,
            x,
            y + rowContentHeight / 2
          )
        }
        // 边框绘制（目前仅支持控件）
        if (element.control?.border) {
          // 不同控件边框立刻绘制
          if (
            preElement?.control?.border &&
            preElement.controlId !== element.controlId
          ) {
            this.control.drawBorder(ctx)
          }
          // 当前元素位置信息记录
          const rowMargin = this.getElementRowMargin(element)
          this.control.recordBorderInfo(
            x,
            y + rowMargin,
            element.metrics.width,
            curRow.height - 2 * rowMargin
          )
        } else if (preElement?.control?.border) {
          this.control.drawBorder(ctx)
        }
        // 下划线记录
        if (element.underline || element.control?.underline) {
          // 下标元素下划线单独绘制
          if (
            preElement?.type === ElementType.SUBSCRIPT &&
            element.type !== ElementType.SUBSCRIPT
          ) {
            this.underline.render(ctx)
          }
          // 行间距
          const rowMargin = this.getElementRowMargin(element)
          // 元素向左偏移量
          const offsetX = element.left || 0
          // 下标元素y轴偏移值
          let offsetY = 0
          if (element.type === ElementType.SUBSCRIPT) {
            offsetY = this.subscriptParticle.getOffsetY(element)
          }
          // 占位符不参与颜色计算
          const color = element.control?.underline
            ? this.options.underlineColor
            : element.color
          this.underline.recordFillInfo(
            ctx,
            x - offsetX,
            y + rowContentHeight - rowMargin + offsetY,
            metrics.width + offsetX,
            0,
            color,
            element.textDecoration?.style,
            !!curRow.direction
          )
        } else if (preElement?.underline || preElement?.control?.underline) {
          this.underline.render(ctx)
        }
        // 删除线记录
        if (element.strikeout) {
          // 仅文本类元素支持删除线
          if (!element.type || TEXTLIKE_ELEMENT_TYPE.includes(element.type)) {
            // 字体大小不同时需立即绘制
            if (
              preElement &&
              ((preElement.type === ElementType.SUBSCRIPT &&
                element.type !== ElementType.SUBSCRIPT) ||
                (preElement.type === ElementType.SUPERSCRIPT &&
                  element.type !== ElementType.SUPERSCRIPT) ||
                this.getElementSize(preElement) !==
                  this.getElementSize(element))
            ) {
              this.strikeout.render(ctx)
            }
            // 基线文字测量信息
            const standardMetrics = this.textMeasurer.measureBasis(
              this.getElementFont(element)
            )
            // 文字渲染位置 + 基线文字下偏移量 - 一半文字高度
            let adjustY =
              y +
              offsetY +
              standardMetrics.actualBoundingBoxDescent * scale -
              metrics.height / 2
            // 上下标位置调整
            if (element.type === ElementType.SUBSCRIPT) {
              adjustY += this.subscriptParticle.getOffsetY(element)
            } else if (element.type === ElementType.SUPERSCRIPT) {
              adjustY += this.superscriptParticle.getOffsetY(element)
            }
            this.strikeout.recordFillInfo(
              ctx,
              x,
              adjustY,
              metrics.width,
              undefined,
              undefined,
              undefined,
              !!curRow.direction
            )
          }
        } else if (preElement?.strikeout) {
          this.strikeout.render(ctx)
        }
        // 留痕装饰
        this.traceParticle.render({
          ctx,
          element,
          x,
          y,
          curRow,
          metrics,
          offsetY,
          scale
        })
        // 选区记录
        const {
          zone: currentZone,
          startIndex,
          endIndex
        } = this.range.getRange()
        if (
          isDrawRange &&
          currentZone === zone &&
          startIndex !== endIndex &&
          startIndex <= index &&
          index <= endIndex
        ) {
          const positionContext = this.position.getPositionContext()
          // 表格需限定上下文
          if (
            (!positionContext.isTable && !element.tdId) ||
            positionContext.tdId === element.tdId
          ) {
            // 从行尾开始-绘制最小宽度
            if (startIndex === index) {
              const nextElement = elementList[startIndex + 1]
              if (nextElement && nextElement.value === ZERO) {
                rangeRecord.x =
                  curRow.direction === TextDirection.RTL
                    ? x - this.options.rangeMinWidth
                    : x + metrics.width
                rangeRecord.y = y
                rangeRecord.height = rowContentHeight
                rangeRecord.width += this.options.rangeMinWidth
              }
            } else if (rangePositionList) {
              if (metrics.width || curRow.elementList.length > 1) {
                rangePositionList.push(elementPosition)
              } else {
                rangeRecord.x =
                  curRow.direction === TextDirection.RTL
                    ? x - this.options.rangeMinWidth
                    : x
                rangeRecord.y = y
                rangeRecord.height = rowContentHeight
                rangeRecord.width = this.options.rangeMinWidth
              }
            } else {
              let rangeWidth = metrics.width
              // 最小选区宽度
              if (rangeWidth === 0 && curRow.elementList.length === 1) {
                rangeWidth = this.options.rangeMinWidth
              }
              // 记录第一次位置、行高
              if (!rangeRecord.width) {
                rangeRecord.x = x
                rangeRecord.y = y
                rangeRecord.height = rowContentHeight
              }
              rangeRecord.width += rangeWidth
            }
          }
        }
        // 组信息记录
        if (!group.disabled && element.groupIds) {
          this.group.recordFillInfo(
            element,
            x,
            y,
            metrics.width,
            rowContentHeight
          )
        }
        if (Object.keys(styleBackup).length) {
          const elementRecord = element as unknown as Record<string, unknown>
          for (const [key, value] of Object.entries(styleBackup)) {
            elementRecord[key] = value
          }
        }
        index++
        // 绘制表格内元素
        if (
          element.type === ElementType.TABLE &&
          !element.hide &&
          !this.traceParticle.isTraceHidden(element)
        ) {
          const tdPaddingWidth = tdPadding[1] + tdPadding[3]
          const fragment = curRow.tableFragment
          // 表格数据下标作为兜底标识（片段行起点可能不是表格）
          const tableIdentity = element.id ?? `table:${curRow.startIndex + j}`
          // 续页回显表头内容（使用一次性位置列表，不绘制选区）
          if (curRow.repeatTdPositionList?.length) {
            for (const [
              repeatTdIndex,
              { td, positionList: repeatPositionList }
            ] of curRow.repeatTdPositionList.entries()) {
              const trIndex = td.trIndex ?? 0
              const tdIndex = td.tdIndex ?? repeatTdIndex
              const tdIdentity = td.id ?? `td:${trIndex}:${tdIndex}`
              const repeatKey = buildRepeatHeaderKey({
                fragmentKey: fragmentKey ?? rowKey,
                trIndex,
                tdIndex,
                tdId: td.id
              })
              ctx.beginGroup?.(repeatKey, 'repeat-header')
              this.drawRow(ctx, {
                elementList: td.value,
                positionList: repeatPositionList,
                rowList: td.rowList!,
                pageNo,
                startIndex: 0,
                innerWidth: (td.width! - tdPaddingWidth) * scale,
                zone,
                keyContext: {
                  containerKey: repeatKey,
                  tablePath: [
                    ...tablePath,
                    `${tableIdentity}/tr:${trIndex}/${tdIdentity}`
                  ]
                },
                isInTable: true,
                isDrawLineBreak,
                isDrawRange: false
              })
              ctx.endGroup?.()
            }
          }
          // 遍历片段范围行与进位合并单元格，仅绘制窗口内的内容行
          const fragmentTdList = fragment
            ? this.tableParticle.getFragmentTdList(element, fragment)
            : element.trList!.flatMap(tr => tr.tdList)
          for (const td of fragmentTdList) {
            const tdPaddingWidth =
              (td.tdPadding ??
                element.tdPadding ??
                this.options.table.tdPadding)[1] +
              (td.tdPadding ??
                element.tdPadding ??
                this.options.table.tdPadding)[3]
            let rowList = td.rowList!
            let startIndex = 0
            let clipRect: [number, number, number, number] | null = null
            if (fragment) {
              const [windowStart, windowEnd] =
                this.tableParticle.getTdWindowInFragment(td, element, fragment)
              if (windowEnd <= windowStart) continue
              // 携带到续页的跨行合并单元格必须限制在背景/边框同一窗口内，
              // 否则内容尾部会越出单元格窗口。
              if (td.rowIndex! < fragment.startTrIndex && windowStart > 0) {
                const backgroundOffsetY = this.tableParticle.getTdWindowOffsetY(
                  windowStart,
                  fragment
                )
                clipRect = [
                  Math.round(x + td.x! * scale),
                  Math.round(y + td.y! * scale + backgroundOffsetY),
                  Math.round(td.width! * scale),
                  (windowEnd - windowStart) * scale
                ]
              }
              if (windowStart > 0 || windowEnd < td.height!) {
                const visible = this.tableParticle.getTdVisibleRowListByWindow(
                  td,
                  windowStart,
                  windowEnd,
                  fragment
                )
                rowList = visible.rowList
                startIndex = visible.startIndex
              }
            }
            const trIndex = td.trIndex ?? 0
            const tdIndex = td.tdIndex ?? 0
            const tdIdentity = td.id ?? `td:${trIndex}:${tdIndex}`
            const tdPath = `${tableIdentity}/tr:${trIndex}/${tdIdentity}`
            ctx.save()
            if (clipRect) {
              ctx.beginPath()
              ctx.rect(...clipRect)
              ctx.clip()
            }
            this.drawRow(ctx, {
              elementList: td.value,
              positionList: td.positionList!,
              rowList,
              pageNo,
              startIndex,
              innerWidth: (td.width! - tdPaddingWidth) * scale,
              zone,
              keyContext: {
                containerKey: `${fragmentKey ?? rowKey}/${tdPath}`,
                tablePath: [...tablePath, tdPath]
              },
              isInTable: true,
              isDrawLineBreak
            })
            ctx.restore()
          }
          // 单元格内容（尤其是自适应图片）绘制在边框之后会遮挡上下边框，
          // 内容绘制完成后再描边，保证边框位于最上层
          this.tableParticle.drawBorder(
            ctx as unknown as CanvasRenderingContext2D,
            element,
            x,
            y,
            curRow.tableFragment
          )
        }
      }
      // 绘制列表样式
      if (curRow.isList && curRow.height > 0) {
        this.listParticle.drawListStyle(
          ctx,
          curRow,
          positionList[curRow.startIndex]
        )
      }
      // 绘制文字、边框、下划线、删除线
      this.textParticle.complete()
      this.control.drawBorder(ctx)
      this.underline.render(ctx)
      this.strikeout.render(ctx)
      // 冲刷留痕累积
      this.traceParticle.flush(ctx)
      // 绘制批注样式
      this.group.render(ctx)
      // LTR 不创建视觉选区结果；方向行仅在存在选区位置时计算矩形
      const visualRangeRects = rangePositionList?.length
        ? getVisualRangeRects(rangePositionList, rowContentHeight)
        : null
      const hasRange =
        !isPrintMode &&
        !isGraffitiMode &&
        (Boolean(
          visualRangeRects?.length || (rangeRecord.width && rangeRecord.height)
        ) ||
          (isDrawRange &&
            isCrossRowCol &&
            tableRangeElement &&
            tableRangeElement.id === tableId))
      ctx.beginGroup?.(buildLayerKey(pageNo, 'selection'), 'layer')
      if (hasRange) {
        ctx.beginGroup?.(`${rowKey}:selection`, 'group')
        if (visualRangeRects) {
          for (const rect of visualRangeRects) {
            this.range.render(ctx, rect.x, rect.y, rect.width, rect.height)
          }
        }
        if (rangeRecord.width && rangeRecord.height) {
          const { x, y, width, height } = rangeRecord
          this.range.render(ctx, x, y, width, height)
        }
        if (
          isDrawRange &&
          (isCrossRowCol || !!cellSelection) &&
          tableRangeElement &&
          tableRangeElement.id === (cellSelection?.tableId ?? tableId) &&
          tableRangePosition
        ) {
          const {
            coordinate: {
              leftTop: [x, y]
            }
          } = tableRangePosition
          this.tableParticle.drawRange(
            ctx,
            tableRangeElement,
            x,
            y + getTableTopOffset(tableRangeElement, tableRangePosition),
            curRow.tableFragment
          )
        }
        ctx.endGroup?.()
      }
      ctx.endGroup?.()
      ctx.endGroup?.()
      if (fragmentKey) ctx.endGroup?.()
    }
  }

  private _drawFloat(ctx: IRenderContext, payload: IDrawFloatPayload) {
    const floatPositionList = this.position.getFloatPositionList()
    const { imgDisplays, pageNo } = payload
    for (let e = 0; e < floatPositionList.length; e++) {
      const floatPosition = floatPositionList[e]
      const element = floatPosition.element
      if (
        (pageNo === floatPosition.pageNo ||
          floatPosition.zone === EditorZone.HEADER ||
          floatPosition.zone == EditorZone.FOOTER) &&
        element.imgDisplay &&
        imgDisplays.includes(element.imgDisplay) &&
        element.type === ElementType.IMAGE
      ) {
        const { x, y } = this.position.getFloatPositionCoordinate(floatPosition)
        this.imageParticle.render(ctx, element, x, y)
      }
    }
  }

  private _clearPage(pageNo: number) {
    const canvas = this.backend.canvas
    if (canvas) {
      const ctx = canvas.getContext(pageNo)
      const pageDom = canvas.getPage(pageNo)
      ctx.clearRect(
        0,
        0,
        Math.max(pageDom.width, this.getWidth()),
        Math.max(pageDom.height, this.getHeight())
      )
    }
    this.blockParticle.clear()
  }

  private _drawPage(payload: IDrawPagePayload) {
    const { elementList, positionList, rowList, pageNo } = payload
    if (this.deferredPageResizeSet.delete(pageNo)) {
      const { width, height } = this.getPageSize(pageNo)
      this.backend.resize(pageNo, width, height, this.getPagePixelRatio(), {
        gap: this.getPageGap(),
        updateCssHeight: this.getIsPagingMode()
      })
    }
    const {
      inactiveAlpha,
      pageMode,
      header,
      footer,
      pageNumber,
      lineNumber,
      pageBorder
    } = this.options
    const isPrintMode = this.mode === EditorMode.PRINT
    const isContinuityMode = pageMode === PageMode.CONTINUITY
    const { innerWidth } = this.getPageSize(pageNo)
    // 注入条件块表格单元格 overlay（编辑态随机色 / 报告态脚本背景）
    this.tableParticle.setConditionOverlay({
      mode: this.mode,
      getBackground: td => {
        const table = this.getConditionTableByTd(td)
        if (!table) return undefined
        return this.getMode() === EditorMode.EDIT
          ? this.conditionManager.getTdEditBackground(table, td)
          : this.conditionManager.getReportStyle(
              this.conditionManager.findBlockIndexByTd(table, td)
            ).background
      },
      getBadge: td => {
        const table = this.getConditionTableByTd(td)
        return table ? this.conditionManager.getTdBadge(table, td) : undefined
      }
    })
    const ctx = new DisplayList()
    this._clearPage(pageNo)
    ctx.beginGroup(buildPageKey(pageNo), 'page')
    ctx.beginGroup(buildLayerKey(pageNo, 'background'), 'layer')
    // 判断当前激活区域-非正文区域时元素透明度降低
    ctx.globalAlpha = !this.zone.isMainActive() ? inactiveAlpha : 1
    // 绘制背景
    if (
      !isPrintMode ||
      !this.options.modeRule[EditorMode.PRINT]?.backgroundDisabled
    ) {
      this.background.render(ctx, pageNo)
    }
    // 绘制区域
    if (!isPrintMode) {
      this.area.render(ctx, pageNo)
    }
    // 绘制分栏分隔线
    this.columnManager.drawSeparator(ctx, pageNo)
    // 绘制水印（底层）
    if (
      !isContinuityMode &&
      this.options.watermark.data &&
      this.options.watermark.layer === WatermarkLayer.BOTTOM
    ) {
      this.waterMark.render(ctx, pageNo)
    }
    // 绘制页边距
    if (!isPrintMode) {
      this.margin.render(ctx, pageNo)
    }
    // 渲染衬于文字下方元素
    this._drawFloat(ctx, {
      pageNo,
      imgDisplays: [ImageDisplay.FLOAT_BOTTOM]
    })
    ctx.endGroup()
    ctx.beginGroup(buildLayerKey(pageNo, 'control-highlight'), 'layer')
    // 控件高亮
    if (!isPrintMode) {
      this.control.renderHighlightList(ctx, pageNo)
    }
    ctx.endGroup()
    ctx.beginGroup(buildLayerKey(pageNo, 'content'), 'layer')
    // 渲染元素
    const index = rowList[0]?.startIndex
    this.drawRow(ctx, {
      elementList,
      positionList,
      rowList,
      pageNo,
      startIndex: index,
      innerWidth,
      zone: EditorZone.MAIN,
      // 文本框内的选区下标为 valueList 下标，不作用于正文
      isDrawRange: !this.position.getPositionContext().isTextBox
    })
    if (this.getIsPagingMode()) {
      this.footnote.render(ctx, pageNo)
      // 绘制页眉
      if (!header.disabled) {
        this.header.render(ctx, pageNo)
      }
      // 绘制页码
      if (!pageNumber.disabled) {
        this.pageNumber.render(ctx, pageNo)
      }
      // 绘制页脚
      if (!footer.disabled) {
        this.footer.render(ctx, pageNo)
      }
    }
    ctx.endGroup()
    ctx.beginGroup(buildLayerKey(pageNo, 'foreground'), 'layer')
    // 渲染浮于文字上方元素
    this._drawFloat(ctx, {
      pageNo,
      imgDisplays: [ImageDisplay.FLOAT_TOP, ImageDisplay.SURROUND]
    })
    // 渲染文本框
    this.textBox.render(ctx, pageNo)
    ctx.endGroup()
    ctx.beginGroup(buildLayerKey(pageNo, 'search'), 'layer')
    // 搜索匹配绘制
    if (!isPrintMode && this.search.getSearchKeyword()) {
      this.search.render(ctx, pageNo)
    }
    ctx.endGroup()
    ctx.beginGroup(buildLayerKey(pageNo, 'decoration'), 'layer')
    // 拼写检查错词绘制
    if (!isPrintMode && this.spellcheck.getSpellcheckRangeList().length) {
      this.spellcheck.render(ctx, pageNo)
    }
    // 绘制空白占位符
    if (this.elementList.length <= 1 && !this.elementList[0]?.listId) {
      this.placeholder.render(ctx)
    }
    // 渲染行数
    if (!lineNumber.disabled) {
      this.lineNumber.render(ctx, pageNo)
    }
    // 段落拖拽手柄
    this.paragraphDragParticle.render(ctx, pageNo)
    // 绘制页面边框
    if (!pageBorder.disabled) {
      this.pageBorder.render(ctx, pageNo)
    }
    // 绘制签章
    this.badge.render(ctx, pageNo)
    ctx.endGroup()
    ctx.beginGroup(buildLayerKey(pageNo, 'graffiti'), 'layer')
    // 绘制涂鸦
    if (this.isGraffitiMode()) {
      this.graffiti.render(ctx, pageNo)
    }
    ctx.endGroup()
    ctx.beginGroup(buildLayerKey(pageNo, 'watermark'), 'layer')
    // 绘制水印（顶层）
    if (
      !isContinuityMode &&
      this.options.watermark.data &&
      this.options.watermark.layer === WatermarkLayer.TOP
    ) {
      this.waterMark.render(ctx, pageNo)
    }
    ctx.endGroup()
    ctx.endGroup()
    this.backend.renderPage(pageNo, ctx)
  }

  private _disconnectLazyRender() {
    this.backend.disconnectVisibility()
  }

  private _lazyRender() {
    const positionList = this.position.getOriginalMainPositionList()
    const elementList = this.getOriginalMainElementList()
    const renderedPageNoSet = new Set<number>()
    const drawPage = (pageNo: number) => {
      if (renderedPageNoSet.has(pageNo) || !this.pageRowList[pageNo]) return
      renderedPageNoSet.add(pageNo)
      this._drawPage({
        elementList,
        positionList,
        rowList: this.pageRowList[pageNo],
        pageNo
      })
    }
    // 可见性回调是异步的，输入时先绘制光标页和已知可见页，
    // 避免逐字重建观察器让字符反馈延迟到后续帧
    const immediatePageNoSet = new Set([
      ...this.visiblePageNoList,
      this.intersectionPageNo,
      this.pageNo,
      this.position.getCursorPosition()?.pageNo
    ])
    immediatePageNoSet.forEach(pageNo => {
      if (pageNo !== undefined) drawPage(pageNo)
    })
    // 滚动进入新页面时再补绘；同一批次已同步绘制的页面不重复绘制
    this.backend.observeVisibility(drawPage)
  }

  private _immediateRender() {
    const positionList = this.position.getOriginalMainPositionList()
    const elementList = this.getOriginalMainElementList()
    for (let i = 0; i < this.pageRowList.length; i++) {
      this._drawPage({
        elementList,
        positionList,
        rowList: this.pageRowList[i],
        pageNo: i
      })
    }
  }

  public render(payload?: IDrawOption) {
    this.renderCount++
    // 文档结构可能变化，重建条件单元格映射与角标去重集合
    this.conditionTdTableMap = null
    this.conditionBadgeDrawn.clear()
    // 同步已存在页面元素的 CSS 背景色，使其在页面间隙/边缘处
    // 与 options.background.color 保持一致（运行时切换 background 也生效）
    const cssBgColor = this.options.background.color
    for (const canvas of this.backend.getPageList()) {
      if (canvas.style.backgroundColor !== cssBgColor) {
        canvas.style.backgroundColor = cssBgColor
      }
    }
    const { header, footer } = this.options
    const {
      isSubmitHistory = true,
      isSetCursor = true,
      isCompute = true,
      isLazy = true,
      isInit = false,
      isSourceHistory = false,
      isFirstRender = false,
      isFocus = true,
      scaleFrom
    } = (payload || {}) as IDrawOption & { scaleFrom?: number }
    let { curIndex } = payload || {}
    let historyDirtyRange: IComputeRange | undefined
    // 非历史回写（如级联计算）可能修改最后快照之外的元素，撤销时不得
    // 再使用该快照的局部区间；下次用户编辑会重新建立有效区间
    if (isCompute && !isSubmitHistory && !isSourceHistory) {
      this.activeHistoryRange = undefined
    }
    const innerWidth = this.getInnerWidth()
    const isPagingMode = this.getIsPagingMode()
    // 缓存当前页数信息
    const oldPageSize = this.pageRowList.length
    const oldPageDirectionList = this.pageDirectionList
    // 计算文档信息
    if (isCompute) {
      // 清空拼写检查错词信息
      this.spellcheck.setSpellcheckRangeList(null)
      // 清空浮动元素位置信息
      this.position.setFloatPositionList([])
      if (isPagingMode) {
        // 分栏信息
        this.columnManager.compute()
        // 页眉信息
        if (!header.disabled) {
          this.header.compute()
        }
        // 页脚信息
        if (!footer.disabled) {
          this.footer.compute()
        }
      }
      // 行信息
      const margins = this.getMargins()
      const pageHeight = this.getHeight()
      const extraHeight = this.header.getExtraHeight()
      const startX = margins[3]
      const startY = margins[0] + extraHeight
      const surroundElementList = pickSurroundElementList(this.elementList)
      const rowComputePayload: IComputeRowListPayload = {
        startX,
        startY,
        pageHeight,
        isPagingMode,
        innerWidth,
        surroundElementList,
        elementList: this.elementList,
        isMainBody: true
      }
      const dirtyRange = this.incrementalRowComputer.consumeDirtyRange()
      const scaledRowList =
        scaleFrom === undefined
          ? null
          : this.scaledRowComputer.tryScale(scaleFrom, rowComputePayload)
      // 缩放只复用断行；普通编辑仍从受影响行续算至收敛
      const incrementalResult = scaledRowList
        ? null
        : this.incrementalRowComputer.tryCompute(dirtyRange, rowComputePayload)
      // 只有增量排版成功，脏区间才足以证明区间外数据未被修改
      historyDirtyRange = incrementalResult ? dirtyRange : undefined
      if (!incrementalResult) {
        this.footnote.recovery()
      }
      const computeMainLayout = () => {
        this.rawRowList =
          scaledRowList ??
          incrementalResult?.rowList ??
          this.computeRowList(rowComputePayload)
        // 分页模式下跨页表格在渲染层拆分为按页片段行
        if (isPagingMode) {
          this.rowList = this.tablePaging.splitTableRowAcrossPages(
            this.rawRowList
          )
        } else {
          this.rowList = this.rawRowList
        }
        // 页面信息（maxPageNo 截断会重置该标志）
        this.isElementListTruncated = false
        this.pageRowList = this._computePageList()
        this.footnote.compute()
      }
      computeMainLayout()
      // 脚注高度会反向影响正文分页，含脚注时再进行一次高度回流
      if (isPagingMode && this.footnote.isReferenceExist()) {
        computeMainLayout()
      }
      this.incrementalRowComputer.observeLayout()
      // 位置信息（增量行计算成功时，首个变动行之前的页位置可复用缓存）
      const fromPageNo = incrementalResult
        ? this.incrementalRowComputer.findPageNoOfRow(
            incrementalResult.firstChangedRow
          )
        : undefined
      this.position.computePositionList({
        fromPageNo,
        isReuseUnchangedPages: !!incrementalResult
      })
      // 区域信息
      this.area.compute()
      // 文本框信息
      this.textBox.compute(!!incrementalResult)
      if (!this.isPrintMode()) {
        // 搜索信息
        const searchKeyword = this.search.getSearchKeyword()
        if (searchKeyword) {
          this.search.compute(searchKeyword)
        }
        // 控件关键词高亮
        this.control.computeHighlightList()
      }
      // 涂鸦信息
      if (this.isGraffitiMode()) {
        this.graffiti.compute()
      }
    }
    // 清除光标等副作用
    this.imageObserver.clearAll()
    this.cursor.recoveryCursor()
    // 创建纸张
    for (let i = 0; i < this.pageRowList.length; i++) {
      if (!this.backend.getPage(i)) {
        this._createPage(i)
      }
    }
    // 移除多余页
    const curPageCount = this.pageRowList.length
    const prePageCount = this.backend.getPageList().length
    if (prePageCount > curPageCount) {
      const deleteCount = prePageCount - curPageCount
      for (let i = curPageCount; i < prePageCount; i++) {
        this.deferredPageResizeSet.delete(i)
      }
      this.backend
        .getPageList()
        .splice(curPageCount, deleteCount)
        .forEach(page => page.remove())
    }
    const isPageDirectionChanged =
      oldPageDirectionList.length !== this.pageDirectionList.length ||
      oldPageDirectionList.some(
        (direction, index) => direction !== this.pageDirectionList[index]
      )
    if (isPageDirectionChanged) {
      this._updatePageSizes()
    }
    const isMultiplePageLayout =
      isPagingMode && this.options.pageLayout === PageLayout.MULTIPLE
    if (isMultiplePageLayout || this.pageLayout.isActive()) {
      this.pageLayout.update({
        pageList: this.backend.getPageList(),
        pageWidth: this.getWidth(),
        pageHeight: this.getHeight(),
        pageGap: this.getPageGap(),
        minPageWidth: this._getPageMaxWidth(),
        isMultiple: isMultiplePageLayout,
        isPageDirectionChanged
      })
    }
    // 绘制元素
    // 连续页因为有高度的变化会导致canvas渲染空白，需立即渲染，否则会出现闪动
    if (isLazy && isPagingMode) {
      this._lazyRender()
    } else {
      this._immediateRender()
    }
    // 光标重绘
    if (isSetCursor) {
      curIndex = this.setCursor(curIndex, isFocus)
    } else if (isFocus && this.range.getIsSelection()) {
      // 存在选区时仅定位避免事件无法捕获；isFocus=false 用于搜索等外部输入场景
      this.cursor.focus()
    }
    // 历史记录用于undo、redo（非首次渲染内容变更 || 第一次存在光标时）
    if (
      (isSubmitHistory && !isFirstRender) ||
      (curIndex !== undefined && this.historyManager.isStackEmpty())
    ) {
      this.submitHistory(curIndex, historyDirtyRange)
    }
    if (isCompute && this.eventBus.isSubscribe('renderChange')) {
      this.eventBus.emit('renderChange')
    }
    // 信息变动回调
    nextTick(() => {
      // 选区样式
      this.range.setRangeStyle()
      // 重新唤起弹窗类控件
      if (isCompute && this.control.getActiveControl()) {
        this.control.reAwakeControl()
      }
      // 表格工具重新渲染
      if (
        isCompute &&
        !this.isReadonly() &&
        this.position.getPositionContext().isTable
      ) {
        this.tableTool.render()
      }
      // 区域工具重新渲染
      if (isCompute && !this.isReadonly()) {
        this.areaTool.render()
      }
      // 文本框工具重新渲染
      this.textBoxTool.render()
      // 页眉指示器重新渲染
      if (isCompute && !this.zone.isMainActive()) {
        this.zone.drawZoneIndicator()
      }
      // 标尺重新渲染
      this.ruler.render()
      // 页数改变
      if (oldPageSize !== this.pageRowList.length) {
        if (this.listener.pageSizeChange) {
          this.listener.pageSizeChange(this.pageRowList.length)
        }
        if (this.eventBus.isSubscribe('pageSizeChange')) {
          this.eventBus.emit('pageSizeChange', this.pageRowList.length)
        }
      }
      // 文档内容改变
      if ((isSubmitHistory || isSourceHistory) && !isInit) {
        if (this.listener.contentChange) {
          this.listener.contentChange()
        }
        if (this.eventBus.isSubscribe('contentChange')) {
          this.eventBus.emit('contentChange')
        }
      }
    })
  }

  public setCursor(curIndex: number | undefined, isFocus = true) {
    const positionContext = this.position.getPositionContext()
    const positionList = this.position.getPositionList()
    if (positionContext.isTable) {
      const elementList = this.getOriginalElementList()
      const tableTd = this.position.getTableTdByContext(
        elementList,
        positionContext
      )
      const tablePositionList = tableTd?.positionList
      if (tablePositionList?.length) {
        if (curIndex === undefined) {
          curIndex = tablePositionList.length - 1
        } else if (curIndex > tablePositionList.length - 1) {
          // 光标索引超出单元格位置（如内容被截断）：收缩到末尾有效位置
          curIndex = tablePositionList.length - 1
        }
      }
      const tablePosition =
        tableTd && curIndex !== undefined
          ? this.position.getTableCellPositionByValueIndex(
              tableTd,
              curIndex,
              this.getPageNo()
            )
          : tablePositionList?.[curIndex!]
      this.position.setCursorPosition(tablePosition || null)
      // 跨页表格光标所在片段可能变化，光标确定后重新锚定表格工具
      this.tableTool.render()
    } else {
      this.position.setCursorPosition(
        curIndex !== undefined ? positionList[curIndex] : null
      )
    }
    // 光标位置确定后重新锚定区域工具
    this.areaTool.render()
    // 选中整个文本框时不展示光标
    let isShowCursor = !positionContext.isTextBoxObject
    // 定位到图片元素并且位置发生变化
    if (
      curIndex !== undefined &&
      positionContext.isImage &&
      positionContext.isDirectHit
    ) {
      const elementList = this.getElementList()
      const element = elementList[curIndex]
      if (IMAGE_ELEMENT_TYPE.includes(element.type!)) {
        isShowCursor = false
        const position = this.position.getCursorPosition()
        this.previewer.updateResizer(element, position)
      }
    }
    this.cursor.drawCursor({
      isShow: isShowCursor,
      isFocus
    })
    return curIndex
  }

  /** 读取指定图片控件（缺省全部）的值，用于初始化替换后刷新历史基线 */
  public getImageControlValues(ids?: string[]): Map<string, IElement[]> | null {
    const idList = ids?.length
      ? ids
      : Array.from(
          new Set(
            this.control
              .getList()
              .map(element => element.controlId)
              .filter((id): id is string => !!id)
          )
        )
    const imageValues = new Map<string, IElement[]>()
    for (const id of idList) {
      const values = this.control.getValueById({ id })
      const elementList = values.find(
        value =>
          value.imageControl === true ||
          !!value.elementList?.some(
            element => element.type === ElementType.IMAGE
          )
      )?.elementList
      if (!elementList?.length) continue
      imageValues.set(id, deepClone(elementList))
    }
    return imageValues.size ? imageValues : null
  }

  /** 回填图片值且不产生历史检查点、不清空重做栈 */
  public restoreImageControlValues(values: Map<string, IElement[]> | null) {
    if (!values?.size) return
    const payload: ISetControlValueOption[] = []
    values.forEach((elementList, id) => {
      payload.push({ id, value: elementList })
    })
    if (!payload.length) return
    const originMaxRecordCount = this.options.historyMaxRecordCount
    try {
      this.options.historyMaxRecordCount = 0
      this.control.setValueListById(payload)
    } finally {
      this.options.historyMaxRecordCount = originMaxRecordCount
    }
  }

  /** 初始化图片替换后调用，仅刷新目标控件在已有检查点中的图片基线 */
  public rebaseHistoryImageValues(ids?: string[]) {
    const values = this.getImageControlValues(ids)
    if (values) {
      this.historyManager.rebaseImageValues(values)
    }
  }

  public submitHistory(
    curIndex: number | undefined,
    dirtyRange?: IComputeRange
  ) {
    if (this.options.historyMaxRecordCount === 0) return
    // 需求：仅记录可编辑占位符的变化。空栈（首次基线）始终入栈。
    let curSig: string | null = null
    if (this.options.historyRecordEditableOnly) {
      curSig = this.control.getEditableControlSignature()
      const topSig = this.historyManager.getTopUndoSignature()
      if (topSig !== null && topSig === curSig) {
        return
      }
    }
    const positionContext = this.position.getPositionContext()
    // 只有连续的正向编辑才允许共享上一份快照；缩放、级联回写等
    // 非历史渲染会使该衔接失效，下一次记录必须重新捕获全文
    const snapshotRange = this.activeHistoryRange ? dirtyRange : undefined
    const oldElementList = this.mainHistorySnapshot.capture(
      this.elementList,
      snapshotRange
    )
    const oldHeaderElementList = getSlimCloneElementList(
      this.header.getElementList()
    )
    const oldFooterElementList = getSlimCloneElementList(
      this.footer.getElementList()
    )
    const oldRange = deepClone(this.range.getRange())
    const pageNo = this.pageNo
    const oldPositionContext = deepClone(positionContext)
    const zone = this.zone.getZone()
    this.activeHistoryRange = dirtyRange
    this.historyManager.execute((direction: HistoryDirection) => {
      // 撤销/重做后当前快照可能来自另一个历史分支，后续分支编辑
      // 必须重新建立全文快照，不能沿用被废弃分支的局部副本
      this.mainHistorySnapshot.reset()
      // 撤销使用当前较新状态的正向区间，重做使用目标状态自身保存的区间
      const forwardRange =
        direction === 'undo' ? this.activeHistoryRange : dirtyRange
      const restored = restoreHistoryElementList(
        this.elementList,
        oldElementList,
        forwardRange,
        direction
      )
      this.zone.setZone(zone)
      this.setPageNo(pageNo)
      this.position.setPositionContext(deepClone(oldPositionContext))
      this.header.setElementList(deepClone(oldHeaderElementList))
      this.footer.setElementList(deepClone(oldFooterElementList))
      this.elementList = restored.elementList
      if (
        restored.deleteCount !== undefined &&
        restored.insertCount !== undefined
      ) {
        this.incrementalRowComputer.markRangeDirty(
          this.elementList,
          forwardRange!.startIndex,
          restored.deleteCount,
          restored.insertCount
        )
      } else {
        this.incrementalRowComputer.markFullDirty()
      }
      this.activeHistoryRange = dirtyRange
      this.range.replaceRange(deepClone(oldRange))
      this.render({
        curIndex,
        isSubmitHistory: false,
        isSourceHistory: true
      })
    }, curSig ?? undefined)
  }

  public destroy() {
    this.pageLayout.destroy()
    this.container.remove()
    this.globalEvent.removeEvent()
    this.scrollObserver.removeEvent()
    this.selectionObserver.removeEvent()
    this.workerManager.destroy()
    this.magnifier.destroy()
    this.accessibility.destroy()
    this.ruler.dispose()
    this.backend.destroy()
  }

  public clearSideEffect() {
    // 预览工具组件
    this.getPreviewer().clearResizer()
    // 表格工具组件
    this.getTableTool().dispose()
    // 区域工具组件
    this.getAreaTool().dispose()
    // 文本框工具组件
    this.textBoxTool.dispose()
    // 超链接弹窗
    this.getHyperlinkParticle().clearHyperlinkPopup()
    // 悬浮提示弹窗
    this.getHintParticle().clearHintPopup()
    // 留痕悬浮弹窗
    this.getTraceParticle().clearTracePopup()
    // 日期控件
    this.getDateParticle().clearDatePicker()
  }
}
