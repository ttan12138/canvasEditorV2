import { PaperDirection } from '../dataset/enum/Editor'
import { RowFlex } from '../dataset/enum/Row'
import {
  IElement,
  IElementMetrics,
  IElementPosition,
  ITableRowFragment
} from './Element'
import { IMargin } from './Margin'
import { ITd } from './table/Td'

export type IRowElement = IElement & {
  metrics: IElementMetrics
  style: string
  left?: number
}

export interface IRow {
  width: number
  height: number
  ascent: number
  rowFlex?: RowFlex
  startIndex: number
  isPageBreak?: boolean
  // 分页符行携带的后续页纸张方向（排版期从分页符元素拷贝）
  paperDirection?: PaperDirection
  isList?: boolean
  listIndex?: number
  offsetX?: number
  offsetY?: number
  // 段后间距（已计入height，绘制选区等视觉效果时需剔除）
  spacingAfter?: number
  elementList: IRowElement[]
  isWidthNotEnough?: boolean
  rowIndex: number
  isSurround?: boolean
  columnIndex?: number
  tableFragment?: ITableRowFragment
  /** 跨页片段行内每个元素的位置，按 elementList 下标对齐 */
  fragmentPositionList?: IElementPosition[]
  // 正文首个内容为表格时的固定上移量（消除与页眉间隙），单位为像素
  anchorTopOffset?: number
  // 片段行的位置信息（由位置计算阶段回填）
  fragmentPosition?: IElementPosition
  // 续页回显表头单元格的一次性位置列表（仅用于绘制，不参与命中）
  repeatTdPositionList?: { td: ITd; positionList: IElementPosition[] }[]
  // 需求：整行内容仅由图片组成时置位，用于绘制阶段去除控件边框的上下行距内缩
  isImageOnlyRow?: boolean
}

// 行计算跨行携带状态的快照：行起始时刻的完整状态，增量续算用它恢复
export interface IRowComputeState {
  rowIndex: number
  x: number
  y: number
  pageNo: number
  pageStartY: number
  direction: PaperDirection
  margins: IMargin
  innerWidth: number
  startX: number
  pageHeight: number
  column: number
  // 控件最小宽度累计
  controlRealWidth: number
  // 列表计数：不同 listId 独立计数
  listIndexMap: Map<string, number>
}
