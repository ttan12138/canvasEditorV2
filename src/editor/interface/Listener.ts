import { EditorZone, PageLayout, PageMode } from '../dataset/enum/Editor'
import { ElementType } from '../dataset/enum/Element'
import { ListStyle, ListType } from '../dataset/enum/List'
import { RowFlex } from '../dataset/enum/Row'
import { TextDirection } from '../dataset/enum/TextDirection'
import { TitleLevel } from '../dataset/enum/Title'
import { IControl, IControlChangeResult, IControlContentChangeResult } from './Control'
import { IEditorResult } from './Editor'
import { IElement, ITabStop } from './Element'
import { IPositionContext } from './Position'
import { IRange } from './Range'
import { ITextDecoration } from './Text'
import type { TdBorder, TdSlash } from '../dataset/enum/table/Table'

export interface IRangeStyle {
  type: ElementType | null
  undo: boolean
  redo: boolean
  painter: boolean
  font: string
  size: number
  bold: boolean
  italic: boolean
  underline: boolean
  strikeout: boolean
  color: string | null
  highlight: string | null
  rowFlex: RowFlex | null
  direction: TextDirection
  rowMargin: number
  spacingBefore: number
  spacingAfter: number
  indentLeft: number
  indentRight: number
  indentFirstLine: number
  tabStops: ITabStop[] | null
  dashArray: number[]
  level: TitleLevel | null
  listType: ListType | null
  listStyle: ListStyle | null
  groupIds: string[] | null
  textDecoration: ITextDecoration | null
  /** 当前光标/选区是否位于表格内 */
  isTable?: boolean
  /** 当前光标/选区是否位于子表容器（hasChild）或子表网格单元格（isChildTableCell）内 */
  isChildTableCell?: boolean
  /** 当前选中单元格均已设置的边框类型；未选中单元格时为 null */
  tdBorderTypes?: TdBorder[] | null
  /** 当前选中单元格均已设置的斜线类型；未选中单元格时为 null */
  tdSlashTypes?: TdSlash[] | null
  extension?: unknown | null
}

export type IRangeStyleChange = (payload: IRangeStyle) => void

export type IVisiblePageNoListChange = (payload: number[]) => void

export type IIntersectionPageNoChange = (payload: number) => void

export type IPageSizeChange = (payload: number) => void

export type IPageScaleChange = (payload: number) => void

export type ISaved = (payload: IEditorResult) => void

export type IContentChange = () => void

export type IRenderChange = () => void

export type IControlChange = (payload: IControlChangeResult) => void

export type IControlContentChange = (
  payload: IControlContentChangeResult
) => void

export type IPageModeChange = (payload: PageMode) => void

export type IPageLayoutChange = (payload: PageLayout) => void

export type IZoneChange = (payload: EditorZone) => void

export type IMouseEventChange = (evt: MouseEvent) => void

export type IInputEventChange = (evt: Event) => void

export interface IPositionContextChangePayload {
  value: IPositionContext
  oldValue: IPositionContext
}

export type IPositionContextChange = (
  payload: IPositionContextChangePayload
) => void

export type IImageSizeChange = (payload: { element: IElement }) => void

export type IImageMousedown = (payload: {
  evt: MouseEvent
  element: IElement
}) => void

export type IImageDblclick = (payload: {
  evt: MouseEvent
  element: IElement
}) => void

export type ILabelMousedown = (payload: {
  evt: MouseEvent
  element: IElement
}) => void

export type IRangeChange = (payload: IRange) => void

/** 需求 4.2：控件内图片删除后的通知载荷 */
export interface IControlImageDelete {
  /** 正在操作的控件占位符 */
  placeholder: string
  /** 当前删除的图像的 base64 */
  deletedImageValue: string
  /** 删除之后的控件的结构 */
  control: IControl
  /** 删除当前图像之后的控件的值 */
  values: IElement[]
}

export type IControlImageDeleteChange = (payload: IControlImageDelete) => void
