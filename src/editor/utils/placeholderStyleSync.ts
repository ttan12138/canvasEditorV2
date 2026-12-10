import { ZERO } from '../dataset/constant/Common'
import { ControlComponent } from '../dataset/enum/Control'
import { ElementType } from '../dataset/enum/Element'
import type { IControl } from '../interface/Control'
import type { IElement } from '../interface/Element'
import type {
  IPlaceholderStyleSyncRule,
  IPlaceholderStyleSyncTarget
} from '../interface/Editor'
import { getElementListText, visitElementTree } from './element'

export interface IPlaceholderTextStyle {
  font?: string
  size?: number
  rowMargin?: number
  color?: string
  highlight?: string
}

const CONTENT_COMPONENTS: ControlComponent[] = [
  ControlComponent.PLACEHOLDER,
  ControlComponent.VALUE
]

function isContentElement(element: IElement): boolean {
  return (
    !!element.controlId &&
    !!element.control?.placeholder &&
    CONTENT_COMPONENTS.includes(element.controlComponent!)
  )
}

export function findPlaceholderStyleRule(
  rules: IPlaceholderStyleSyncRule[] | undefined,
  placeholder: string
): IPlaceholderStyleSyncRule | null {
  if (!rules?.length) return null
  return rules.find(item => item.placeholders.includes(placeholder)) ?? null
}

export function getPlaceholderTextStyle(
  elements: IElement[]
): IPlaceholderTextStyle {
  return {
    font: elements.find(el => el.font !== undefined)?.font,
    size: elements.find(el => el.size !== undefined)?.size,
    rowMargin: elements.find(el => el.rowMargin !== undefined)?.rowMargin,
    color: elements.find(el => el.color !== undefined)?.color,
    highlight: elements.find(el => el.highlight !== undefined)?.highlight
  }
}

export function getPlaceholderTextStyleProperties(
  style: IPlaceholderTextStyle,
  targets: IPlaceholderStyleSyncTarget[]
): Partial<IElement> {
  const properties: Partial<IElement> = {}
  if (targets.includes('font') && style.font !== undefined) {
    properties.font = style.font
  }
  if (targets.includes('size') && style.size !== undefined) {
    properties.size = style.size
  }
  if (targets.includes('lineHeight') && style.rowMargin !== undefined) {
    properties.rowMargin = style.rowMargin
  }
  if (targets.includes('color') && style.color !== undefined) {
    properties.color = style.color
  }
  if (targets.includes('highlight') && style.highlight !== undefined) {
    properties.highlight = style.highlight
  }
  return properties
}

export function getPlaceholderControlProperties(
  style: IPlaceholderTextStyle,
  targets: IPlaceholderStyleSyncTarget[]
): Partial<IControl> {
  const properties: Partial<IControl> = {}
  if (targets.includes('font') && style.font !== undefined) {
    properties.placeholderFont = style.font
  }
  if (targets.includes('size') && style.size !== undefined) {
    properties.placeholderSize = style.size
  }
  if (targets.includes('lineHeight') && style.rowMargin !== undefined) {
    properties.placeholderLineHeight = style.rowMargin
  }
  return properties
}

export function collectControlContentElements(
  elementLists: IElement[][],
  controlIds: string[]
): IElement[] {
  const ids = new Set(controlIds)
  const result: IElement[] = []
  const collect = (list: IElement[]) => {
    for (const element of list) {
      if (element.type === ElementType.TABLE && element.trList) {
        for (const tr of element.trList) {
          for (const td of tr.tdList) collect(td.value)
        }
        continue
      }
      if (ids.has(element.controlId!) && isContentElement(element)) {
        result.push(element)
      }
    }
  }
  for (const elementList of elementLists) collect(elementList)
  return result
}

function isMeaningfulText(element: IElement): boolean {
  return (
    isContentElement(element) &&
    !!element.value &&
    element.value !== ZERO &&
    element.value !== '\n'
  )
}

/** 取光标所在控件内前（后）正文的样式，作为粘贴内容的格式基准 */
export function getPastePlaceholderStyle(
  elementList: IElement[],
  anchorIndex: number
): { controlId: string; placeholder: string; style: IPlaceholderTextStyle } | null {
  const anchor =
    isContentElement(elementList[anchorIndex] ?? { value: '' }) ||
    elementList[anchorIndex]?.controlId
      ? elementList[anchorIndex]
      : elementList[anchorIndex - 1]
  if (!anchor?.controlId || !anchor.control?.placeholder) return null
  const controlId = anchor.controlId
  const before: IElement[] = []
  for (let i = anchorIndex - 1; i >= 0; i--) {
    const element = elementList[i]
    if (element.controlId !== controlId) break
    if (isContentElement(element) && isMeaningfulText(element)) {
      before.push(element)
      break
    }
  }
  const after: IElement[] = []
  const start = elementList[anchorIndex]?.controlId === controlId
    ? anchorIndex
    : anchorIndex + 1
  for (let i = start; i < elementList.length; i++) {
    const element = elementList[i]
    if (element.controlId !== controlId) break
    if (isContentElement(element) && isMeaningfulText(element)) {
      after.push(element)
      break
    }
  }
  return {
    controlId,
    placeholder:
      typeof anchor.control.placeholder === 'string'
        ? anchor.control.placeholder
        : getElementListText(anchor.control.placeholder),
    style: getPlaceholderTextStyle([...before, ...after])
  }
}

/** 粘贴/输入时，按单一样式配置把粘贴内容格式化为当前前（后）正文样式 */
export function applyPlaceholderPasteStyle(
  rules: IPlaceholderStyleSyncRule[] | undefined,
  sourceElementList: IElement[],
  anchorIndex: number,
  pasteElementList: IElement[]
): void {
  const context = getPastePlaceholderStyle(sourceElementList, anchorIndex)
  if (!context) return
  const rule = findPlaceholderStyleRule(rules, context.placeholder)
  if (!rule?.single) return
  const properties = getPlaceholderTextStyleProperties(
    context.style,
    rule.singleTargets ?? []
  )
  if (!Object.keys(properties).length) return
  // 列表/标题是虚拟元素，真实文字在 valueList 中，必须递归写入样式
  visitElementTree(pasteElementList, element => {
    Object.assign(element, properties)
  })
}
