import { EditorZone } from '../dataset/enum/Editor'
import { SurroundPosition } from '../dataset/enum/Common'
import { IElement, IElementFillRect, IElementStyle } from './Element'

export type BidiCaretAffinity = 'before' | 'after'

export interface IRange {
  startIndex: number
  endIndex: number
  bidiAffinity?: BidiCaretAffinity
  isCrossRowCol?: boolean
  tableId?: string
  startTdIndex?: number
  endTdIndex?: number
  startTrIndex?: number
  endTrIndex?: number
  zone?: EditorZone
}

/** 单元格级选中区域（2.1）：独立于文本选区，用于单元格宽高单独调整 */
export interface ICellSelection {
  tableId: string
  startTrIndex: number
  startTdIndex: number
  endTrIndex: number
  endTdIndex: number
}

export type RangeRowArray = Map<number, number[]>

export type RangeRowMap = Map<number, Set<number>>

export type RangeRect = IElementFillRect

export type RangeContext = {
  isCollapsed: boolean
  startElement: IElement
  endElement: IElement
  startPageNo: number
  endPageNo: number
  startRowNo: number
  endRowNo: number
  startColNo: number
  endColNo: number
  rangeRects: RangeRect[]
  zone: EditorZone
  isTable: boolean
  trIndex: number | null
  tdIndex: number | null
  tableElement: IElement | null
  selectionText: string | null
  selectionElementList: IElement[]
  titleId: string | null
  titleStartPageNo: number | null
  startParagraphNo: number
  endParagraphNo: number
}

export interface IRangeParagraphInfo {
  elementList: IElement[]
  startIndex: number
}

export type IRangeElementStyle = Pick<
  IElementStyle,
  | 'bold'
  | 'color'
  | 'highlight'
  | 'font'
  | 'size'
  | 'italic'
  | 'underline'
  | 'strikeout'
>

export interface IGetSurroundElementListOption {
  direction?: SurroundPosition
  length?: number
}
