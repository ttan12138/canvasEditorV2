import { NumberType } from '../dataset/enum/Common'
import { RowFlex } from '../dataset/enum/Row'

export interface IPageNumber {
  bottom?: number
  size?: number
  font?: string
  color?: string
  rowFlex?: RowFlex
  format?: string
  numberType?: NumberType
  disabled?: boolean
  /** 第一个显示页码的页面上展示的数字。默认：1 */
  startPageNo?: number
  /** 从第几页开始显示页码（0=第一页）。默认：0 */
  fromPageNo?: number
  maxPageNo?: number | null
}
