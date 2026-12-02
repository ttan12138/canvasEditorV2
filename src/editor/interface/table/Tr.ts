import { ITd } from './Td'

export interface ITr {
  id?: string
  extension?: unknown
  externalId?: string
  height: number
  tdList: ITd[]
  minHeight?: number
  /** 拆分单元格均分后的行高，渲染时跳过默认最小行高钳制 */
  forceMinHeight?: boolean
  pagingRepeat?: boolean // 在各页顶端以标题行的形式重复出现
}
