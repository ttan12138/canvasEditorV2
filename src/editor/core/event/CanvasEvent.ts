import { EDITOR_ELEMENT_PARAGRAPH_STYLE_ATTR } from '../../dataset/constant/Element'
import { ElementStyleKey } from '../../dataset/enum/ElementStyle'
import { IElement, IElementPosition } from '../../interface/Element'
import { ICurrentPosition, IPositionContext } from '../../interface/Position'
import { Draw } from '../draw/Draw'
import { Position } from '../position/Position'
import { RangeManager } from '../range/RangeManager'
import { getUUID, threeClick } from '../../utils'
import { IRange, IRangeElementStyle } from '../../interface/Range'
import { mousedown } from './handlers/mousedown'
import { mouseup } from './handlers/mouseup'
import { mouseleave } from './handlers/mouseleave'
import { mousemove } from './handlers/mousemove'
import { keydown } from './handlers/keydown'
import { input } from './handlers/input'
import { cut } from './handlers/cut'
import { copy } from './handlers/copy'
import { drop } from './handlers/drop'
import click, { getWordRangeBySegmenter } from './handlers/click'
import composition from './handlers/composition'
import drag from './handlers/drag'
import { isIOS } from '../../utils/ua'
import { isMod } from '../../utils/hotkey'
import { LocationPosition } from '../../dataset/enum/Common'
import { getPagePointer } from './pagePointer'
import { ICopyOption } from '../../interface/Event'
import type { RenderPage } from '../render/RenderBackend'
import type { IParagraphDragBlock } from '../draw/particle/ParagraphDragParticle'

export interface ICompositionInfo {
  elementList: IElement[]
  startIndex: number
  endIndex: number
  value: string
  defaultStyle: IRangeElementStyle | null
}

export class CanvasEvent {
  public isAllowSelection: boolean
  public isComposing: boolean
  public compositionInfo: ICompositionInfo | null

  public isAllowDrag: boolean
  public isAllowDrop: boolean
  public paragraphDrag: IParagraphDragBlock | null
  public cacheRange: IRange | null
  public cacheElementList: IElement[] | null
  public cachePositionList: IElementPosition[] | null
  public cachePositionContext: IPositionContext | null
  public mouseDownStartPosition: ICurrentPosition | null
  /** 需求 2.1：单元格级选中拖拽状态（左边缘热区按下后拖动多选） */
  public cellSelectDrag: {
    tableId: string
    startTrIndex: number
    startTdIndex: number
  } | null
  /** 需求 4.1/4.5：控件内图片拖拽状态（mousedown 记录源序位，mouseup 消费交换/排序） */
  public controlImageDrag: {
    controlId: string
    sourceOrder: number
    /** 需求 4.1：是否允许拖拽调整顺序（外 20% 区域） */
    canReorder: boolean
    /** 需求 4.5：是否允许拖拽交换位置（中间 60% 区域） */
    canSwap: boolean
  } | null

  private draw: Draw
  private pageContainer: HTMLDivElement
  private pageList: RenderPage[]
  private range: RangeManager
  private position: Position

  constructor(draw: Draw) {
    this.draw = draw
    this.pageContainer = draw.getPageContainer()
    this.pageList = draw.getPageList()
    this.range = this.draw.getRange()
    this.position = this.draw.getPosition()

    this.isAllowSelection = false
    this.isComposing = false
    this.compositionInfo = null
    this.isAllowDrag = false
    this.isAllowDrop = false
    this.paragraphDrag = null
    this.cacheRange = null
    this.cacheElementList = null
    this.cachePositionList = null
    this.cachePositionContext = null
    this.mouseDownStartPosition = null
    this.cellSelectDrag = null
    this.controlImageDrag = null
  }

  public getDraw(): Draw {
    return this.draw
  }

  public register() {
    this.pageContainer.addEventListener('click', this.click.bind(this))
    this.pageContainer.addEventListener('mousedown', this.mousedown.bind(this))
    this.pageContainer.addEventListener('mouseup', this.mouseup.bind(this))
    this.pageContainer.addEventListener(
      'mouseleave',
      this.mouseleave.bind(this)
    )
    this.pageContainer.addEventListener('mousemove', this.mousemove.bind(this))
    this.pageContainer.addEventListener('dblclick', this.dblclick.bind(this))
    this.pageContainer.addEventListener('dragover', this.dragover.bind(this))
    this.pageContainer.addEventListener('drop', this.drop.bind(this))
    threeClick(this.pageContainer, this.threeClick.bind(this))
  }

  public setIsAllowSelection(payload: boolean) {
    this.isAllowSelection = payload
    if (!payload) {
      this.applyPainterStyle()
    }
  }

  public setIsAllowDrag(payload: boolean) {
    this.isAllowDrag = payload
    this.isAllowDrop = payload
    if (!payload) {
      this.paragraphDrag = null
    }
  }

  public clearPainterStyle() {
    this.pageList.forEach(p => {
      p.style.cursor = 'text'
    })
    this.draw.setPainterStyle(null)
  }

  public applyPainterStyle() {
    const painterStyle = this.draw.getPainterStyle()
    if (!painterStyle) return
    const isDisabled = this.draw.isReadonly() || this.draw.isDisabled()
    if (isDisabled) return
    let selection = this.range.getSelection()
    // 当前不存在选区时：判断光标处是否存词组
    if (!selection) {
      const range = getWordRangeBySegmenter(this)
      if (range) {
        const elementList = this.draw.getElementList()
        selection = elementList.slice(range.startIndex + 1, range.endIndex + 1)
      }
    }
    if (!selection) return
    const paragraphStyleKeys = EDITOR_ELEMENT_PARAGRAPH_STYLE_ATTR
    const painterStyleKeys = Object.keys(painterStyle).filter(
      key => !paragraphStyleKeys.includes(key as keyof IElement)
    )
    selection.forEach(s => {
      painterStyleKeys.forEach(pKey => {
        const key = pKey as keyof typeof ElementStyleKey
        Reflect.set(s, key, painterStyle[key])
      })
    })
    // 目标元素包含一个完整段落时应用标题样式
    const rangeParagraphElementList = this.range.getRangeParagraphElementList()
    const isFullParagraphSelection =
      !!rangeParagraphElementList &&
      rangeParagraphElementList.length === selection.length &&
      rangeParagraphElementList.every(element => selection.includes(element))
    if (isFullParagraphSelection) {
      const titleId = painterStyle.level ? getUUID() : null
      this.draw.setElementProperty(rangeParagraphElementList, {
        rowFlex: painterStyle.rowFlex,
        rowMargin: painterStyle.rowMargin
      })
      if (painterStyle.level && titleId) {
        this.draw.setElementProperty(rangeParagraphElementList, {
          level: painterStyle.level,
          title: painterStyle.title,
          titleId
        })
      } else {
        this.draw.deleteElementProperty(rangeParagraphElementList, [
          'level',
          'title',
          'titleId'
        ])
      }
    }
    this.draw.render({ isSetCursor: false })
    // 清除格式刷
    const painterOptions = this.draw.getPainterOptions()
    if (!painterOptions || !painterOptions.isDblclick) {
      this.clearPainterStyle()
    }
  }

  public selectAll() {
    // 光标在仅含一个占位符的单元格内时，全选该单元格内的全部文本内容。
    // 使用普通文本选区（不带表格行列上下文、不设置单元格级选中），
    // 否则会变成整格高亮，看不到单元格里的内容。
    const singlePlaceholderCell =
      this.draw.getControl().getSinglePlaceholderTdInfo()
    if (singlePlaceholderCell) {
      const {
        startIndex,
        endIndex,
        contentStartIndex,
        contentEndIndex
      } = singlePlaceholderCell
      this.range.setCellSelection(null)
      // 只选中控件内的文字内容，不把 PREFIX/POSTFIX 等结构标记纳入选区，
      // 避免后续拖拽把占位符结构一并带走。
      this.range.setRange(
        contentStartIndex ?? startIndex,
        contentEndIndex ?? endIndex
      )
      this.draw.render({
        isSubmitHistory: false,
        isSetCursor: false,
        isCompute: false
      })
      return
    }
    // 光标在表格内时选择整个表格
    if (this.position.getPositionContext().isTable) {
      this.draw.getTableOperate().tableSelectAll()
    } else {
      const positionList = this.position.getPositionList()
      this.range.setRange(0, positionList.length - 1)
      this.draw.render({
        isSubmitHistory: false,
        isSetCursor: false,
        isCompute: false
      })
    }
  }

  public mousemove(evt: MouseEvent) {
    mousemove(evt, this)
  }

  public mousedown(evt: MouseEvent) {
    mousedown(evt, this)
  }

  public click(evt: MouseEvent) {
    // IOS系统限制非用户主动触发事件的键盘弹出
    if (isIOS && !this.draw.isReadonly()) {
      this.draw.getCursor().getAgentDom().focus()
    }
    if (!isMod(evt)) return
    const pointer = getPagePointer(evt, this.pageContainer)
    if (!pointer) return
    const positionResult = this.position.getPositionByXY({
      x: pointer.x,
      y: pointer.y,
      pageNo: pointer.pageNo
    })
    if (!positionResult.isDirectHit) return
    const footnote = this.draw.getFootnote()
    if (positionResult.isFootnote && positionResult.footnoteId) {
      footnote.locationFootnote(positionResult.footnoteId, {
        position: LocationPosition.BEFORE
      })
      return
    }
    if (positionResult.footnoteId) {
      footnote.locationFootnote(positionResult.footnoteId)
    }
  }

  public mouseup(evt: MouseEvent) {
    mouseup(evt, this)
  }

  public mouseleave(evt: MouseEvent) {
    mouseleave(evt, this)
  }

  public keydown(evt: KeyboardEvent) {
    keydown(evt, this)
  }

  public dblclick(evt: MouseEvent) {
    click.dblclick(this, evt)
  }

  public threeClick() {
    click.threeClick(this)
  }

  public input(data: string, isPaste = false) {
    input(data, this, isPaste)
  }

  public async cut() {
    await cut(this)
  }

  public async copy(options?: ICopyOption) {
    await copy(this, options)
  }

  public compositionstart() {
    composition.compositionstart(this)
  }

  public compositionend(evt: CompositionEvent) {
    composition.compositionend(this, evt)
  }

  public drop(evt: DragEvent) {
    drop(evt, this)
  }

  public dragover(evt: DragEvent | MouseEvent) {
    drag.dragover(evt, this)
  }
}
