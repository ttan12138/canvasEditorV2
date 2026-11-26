import type { IRange } from './Range'

/** 条件脚本模式：表达式直接求值 / 函数以 values 为参数调用 */
export type ConditionMode = 'expression' | 'function'

/** 条件块的数据源变量（存储形态为数组，执行时转换为 map） */
export interface IConditionValue {
  key: string
  value: unknown
}

export interface IConditionRule {
  mode: ConditionMode
  condition: string
}

/**
 * 受控内容引用。
 * groupId / tableConceptId + tdConceptId 为持久化标识；
 * controlId / placeholder / text / range 为运行时快速命中缓存，不保证跨会话有效。
 */
export interface IConditionController {
  groupId?: string
  tableConceptId?: string
  tdConceptId?: string
  controlId?: string
  placeholder?: string
  text?: string
  range?: IRange
}

/** 可绘制样式白名单（编辑态随机色与报告态运行时样式共用） */
export interface IConditionStyle {
  backgroundColor?: string
  color?: string
  font?: string
  size?: number
  bold?: boolean
  italic?: boolean
  underline?: boolean
  highlight?: string
}

export const CONDITION_STYLE_KEYS: Array<keyof IConditionStyle> = [
  'backgroundColor',
  'color',
  'font',
  'size',
  'bold',
  'italic',
  'underline',
  'highlight'
]

export interface IConditionBlock {
  values: IConditionValue[]
  condition: IConditionRule
  controller: IConditionController[]
  options: {
    /** 编辑态绘制用随机背景色，仅在编辑模式作为 overlay 呈现 */
    style?: IConditionStyle
  }
}

/** 条件脚本执行结果；异常或非法返回值一律按 { show: true } 兜底 */
export interface IConditionResult {
  show: boolean
  background?: string
  styles?: IConditionStyle
}
