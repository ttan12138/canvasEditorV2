import { deepClone } from '../../utils'
import { EditorMode } from '../../dataset/enum/Editor'
import type {
  IConditionBlock,
  IConditionController,
  IConditionResult,
  IConditionRule,
  IConditionStyle,
  IConditionValue
} from '../../interface/Condition'
import { CONDITION_STYLE_KEYS } from '../../interface/Condition'
import type { IElement } from '../../interface/Element'
import type { ITd } from '../../interface/table/Td'
import type { Draw } from '../draw/Draw'

type CompiledCondition = (
  values: IConditionValue[],
  get: (key: string) => unknown
) => unknown

const EMPTY_RESULT: IConditionResult = { show: true }

const IDENTIFIER_REG =
  /^[A-Za-z_$\u4e00-\u9fa5][A-Za-z0-9_$\u4e00-\u9fa5]*$/
const RESERVED_WORDS = new Set([
  'break', 'case', 'catch', 'class', 'const', 'continue', 'debugger',
  'default', 'delete', 'do', 'else', 'enum', 'export', 'extends', 'false',
  'finally', 'for', 'function', 'if', 'import', 'in', 'instanceof', 'new',
  'null', 'return', 'super', 'switch', 'this', 'throw', 'true', 'try',
  'typeof', 'var', 'void', 'while', 'with', 'yield', 'let', 'static',
  'await', 'implements', 'interface', 'package', 'private', 'protected',
  'public', 'values'
])

const isValidIdentifier = (key: string): boolean =>
  IDENTIFIER_REG.test(key) && !RESERVED_WORDS.has(key)

/** 读取元素/单元格 extension 上的条件标记，与 groupIds（编辑器分组功能）完全隔离 */
const getConditionGroupIds = (
  element: { extension?: unknown } | undefined
): string[] => {
  const extension = element?.extension as Record<string, unknown> | undefined
  const ids = extension?.conditionGroupIds
  return Array.isArray(ids)
    ? ids.filter((id): id is string => typeof id === 'string')
    : []
}

/**
 * 条件块管理器：
 * - 标记只写 extension.conditionGroupIds，不触碰 groupIds（避免触发 Group 高亮）
 * - apply() 产出的隐藏集合与运行时样式均为 overlay，不写回正文元素
 * - values 保持原始数组形态传给脚本，同时把 key 注入为局部变量
 */
export class ConditionManager {
  private draw: Draw
  private blocks: IConditionBlock[] = []
  private compiled: Map<string, CompiledCondition> = new Map()
  private results: IConditionResult[] = []
  private hiddenGroupIds: Set<string> = new Set()
  private hiddenTdKeys: Set<string> = new Set()

  constructor(draw: Draw) {
    this.draw = draw
  }

  public setConditions(conditions?: IConditionBlock[]): void {
    this.blocks = deepClone(conditions || [])
    for (const block of this.blocks) {
      block.values = block.values || []
      block.condition = block.condition || {
        mode: 'expression',
        condition: ''
      }
      block.controller = block.controller || []
      block.options = block.options || {}
    }
    this.compiled.clear()
    this.apply()
  }

  public getConditions(): IConditionBlock[] {
    return deepClone(this.blocks)
  }

  public setValue(key: string, value: unknown): boolean {
    let hit = false
    for (const block of this.blocks) {
      for (const item of block.values) {
        if (item.key === key) {
          item.value = value
          hit = true
        }
      }
    }
    return hit
  }

  public setValues(values: Record<string, unknown>): number {
    let count = 0
    for (const [key, value] of Object.entries(values)) {
      if (this.setValue(key, value)) count++
    }
    return count
  }

  public apply(): boolean {
    const previous = JSON.stringify(this.results)
    const results: IConditionResult[] = []
    const hiddenGroupIds = new Set<string>()
    const hiddenTdKeys = new Set<string>()
    for (const block of this.blocks) {
      const result = this.evaluate(block)
      results.push(result)
      if (!result.show) {
        for (const item of block.controller) {
          if (item.groupId) hiddenGroupIds.add(item.groupId)
          if (item.tableConceptId && item.tdConceptId) {
            hiddenTdKeys.add(`${item.tableConceptId}|${item.tdConceptId}`)
          }
        }
      }
    }
    this.results = results
    this.hiddenGroupIds = hiddenGroupIds
    this.hiddenTdKeys = hiddenTdKeys
    return JSON.stringify(results) !== previous
  }

  private evaluate(block: IConditionBlock): IConditionResult {
    const { mode, condition } = block.condition || {}
    if (!condition || !condition.trim()) return EMPTY_RESULT
    try {
      const values = block.values || []
      const declarations: string[] = []
      for (const item of values) {
        if (isValidIdentifier(item.key)) {
          declarations.push(
            `const ${item.key} = get(${JSON.stringify(item.key)});`
          )
        }
      }
      const prefix = declarations.join('\n')
      const cacheKey = `${prefix}::${mode}::${condition}`
      let fn = this.compiled.get(cacheKey)
      if (!fn) {
        const source =
          mode === 'function'
            ? `${prefix}\nreturn (${condition})(values)`
            : `${prefix}\nreturn (${condition})`
        fn = new Function('values', 'get', source) as CompiledCondition
        this.compiled.set(cacheKey, fn)
      }
      const get = (key: string): unknown =>
        values.find(item => item.key === key)?.value
      return this.normalizeResult(fn(values, get))
    } catch (error) {
      console.warn('[condition] 条件脚本执行失败，按 show:true 兜底', error)
      return EMPTY_RESULT
    }
  }

  private normalizeResult(raw: unknown): IConditionResult {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      return EMPTY_RESULT
    }
    const result = raw as Record<string, unknown>
    const show = typeof result.show === 'boolean' ? result.show : true
    const styles: Record<string, unknown> = {}
    const source =
      result.styles && typeof result.styles === 'object'
        ? (result.styles as Record<string, unknown>)
        : {}
    for (const key of CONDITION_STYLE_KEYS) {
      const value = source[key]
      if (value === undefined) continue
      if (key === 'size' && typeof value !== 'number') continue
      if (
        (key === 'bold' || key === 'italic' || key === 'underline') &&
        typeof value !== 'boolean'
      ) {
        continue
      }
      if (
        typeof value === 'string' ||
        typeof value === 'number' ||
        typeof value === 'boolean'
      ) {
        styles[key] = value
      }
    }
    return {
      show,
      background:
        typeof result.background === 'string' ? result.background : undefined,
      styles: Object.keys(styles).length
        ? (styles as unknown as IConditionStyle)
        : undefined
    }
  }

  public isElementHidden(element: IElement): boolean {
    if (this.draw.getMode() === EditorMode.EDIT) return false
    return getConditionGroupIds(element).some(id => this.hiddenGroupIds.has(id))
  }

  public isTdHidden(table: IElement, td: ITd): boolean {
    if (this.draw.getMode() === EditorMode.EDIT) return false
    if (getConditionGroupIds(td).some(id => this.hiddenGroupIds.has(id))) {
      return true
    }
    if (!table.conceptId || !td.conceptId) return false
    return this.hiddenTdKeys.has(`${table.conceptId}|${td.conceptId}`)
  }

  public findBlockIndexByElement(element: IElement): number {
    const groupIds = getConditionGroupIds(element)
    return this.blocks.findIndex(block =>
      block.controller.some(
        item => item.groupId && groupIds.includes(item.groupId)
      )
    )
  }

  public findBlockIndexByTd(table: IElement, td: ITd): number {
    const groupIds = getConditionGroupIds(td)
    const byGroup = this.blocks.findIndex(block =>
      block.controller.some(
        item => item.groupId && groupIds.includes(item.groupId)
      )
    )
    if (byGroup >= 0) return byGroup
    if (!table.conceptId || !td.conceptId) return -1
    return this.blocks.findIndex(block =>
      block.controller.some(
        item =>
          item.tableConceptId === table.conceptId &&
          item.tdConceptId === td.conceptId
      )
    )
  }

  public getResult(index: number): IConditionResult {
    return this.results[index] || EMPTY_RESULT
  }

  /** 表格单元格在编辑态的随机背景色；非编辑模式返回 undefined */
  public getTdEditBackground(table: IElement, td: ITd): string | undefined {
    if (this.draw.getMode() !== EditorMode.EDIT) return undefined
    const index = this.findBlockIndexByTd(table, td)
    if (index < 0) return undefined
    return this.blocks[index]?.options?.style?.backgroundColor
  }

  /** 表格单元格角标序号；非编辑模式或未命中返回 undefined */
  public getTdBadge(table: IElement, td: ITd): number | undefined {
    if (this.draw.getMode() !== EditorMode.EDIT) return undefined
    const index = this.findBlockIndexByTd(table, td)
    return index < 0 ? undefined : index + 1
  }

  public getEditStyle(index: number): IConditionStyle | undefined {
    return this.blocks[index]?.options?.style
  }

  public getBlockCount(): number {
    return this.blocks.length
  }

  public generateGroupId(): string {
    return `cond_${Date.now().toString(36)}_${Math.random()
      .toString(36)
      .slice(2, 8)}`
  }

  /** 规则指纹：同一脚本 + 同一组 key 视为同一条规则，与受控目标无关 */
  private getRuleSignature(keys: string[], rule: IConditionRule): string {
    return JSON.stringify({
      keys: [...keys].sort(),
      mode: rule.mode,
      condition: (rule.condition || '').trim()
    })
  }

  /** 判断两个 controller 是否指向同一受控目标（忽略每次生成的 groupId） */
  private isSameControllerTarget(
    a: IConditionController,
    b: IConditionController
  ): boolean {
    return (
      (!!a.tableConceptId &&
        a.tableConceptId === b.tableConceptId &&
        a.tdConceptId === b.tdConceptId) ||
      (!!a.controlId && a.controlId === b.controlId) ||
      (!!a.placeholder && a.placeholder === b.placeholder) ||
      (!!a.text && a.text === b.text) ||
      (!!a.range &&
        !!b.range &&
        a.range.startIndex === b.range.startIndex &&
        a.range.endIndex === b.range.endIndex)
    )
  }

  public addBlock(
    controller: IConditionController[],
    keys: string[],
    rule: IConditionRule,
    style: IConditionStyle
  ): number {
    const signature = this.getRuleSignature(keys, rule)
    const existingIndex = this.blocks.findIndex(
      block =>
        this.getRuleSignature(
          block.values.map(item => item.key),
          block.condition
        ) === signature
    )
    if (existingIndex >= 0) {
      // 同一规则再次施加到新的选区：合并 controller，避免产生重复的条件块
      const block = this.blocks[existingIndex]
      for (const item of controller) {
        if (
          !block.controller.some(existing =>
            this.isSameControllerTarget(existing, item)
          )
        ) {
          block.controller.push(item)
        }
      }
      this.compiled.clear()
      this.apply()
      return existingIndex
    }
    const values: IConditionValue[] = keys.map(key => ({ key, value: null }))
    this.blocks.push({
      values,
      condition: rule,
      controller,
      options: { style }
    })
    this.compiled.clear()
    this.apply()
    return this.blocks.length - 1
  }

  public updateBlock(
    index: number,
    payload: {
      keys?: string[]
      rule?: IConditionRule
      controller?: IConditionController[]
      style?: IConditionStyle
    }
  ): boolean {
    const block = this.blocks[index]
    if (!block) return false
    if (payload.keys) {
      const oldMap = new Map(block.values.map(item => [item.key, item.value]))
      block.values = payload.keys.map(key => ({
        key,
        value: oldMap.has(key) ? oldMap.get(key) : null
      }))
    }
    if (payload.rule) block.condition = payload.rule
    if (payload.controller) block.controller = payload.controller
    if (payload.style) block.options.style = payload.style
    this.compiled.clear()
    this.apply()
    return true
  }

  public removeBlock(index: number): boolean {
    if (index < 0 || index >= this.blocks.length) return false
    this.blocks.splice(index, 1)
    this.compiled.clear()
    this.apply()
    return true
  }

  public getReportStyle(index: number): IConditionResult {
    const result = this.getResult(index)
    if (!result.background && result.styles?.backgroundColor) {
      return { ...result, background: result.styles.backgroundColor }
    }
    return result
  }
}
