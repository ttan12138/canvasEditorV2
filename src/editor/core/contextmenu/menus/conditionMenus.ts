import { EditorMode } from '../../../dataset/enum/Editor'
import type {
  IContextMenuContext,
  IRegisterContextMenu
} from '../../../interface/contextmenu/ContextMenu'
import type { IElement } from '../../../interface/Element'
import type { ITd } from '../../../interface/table/Td'
import type { IConditionStyle } from '../../../interface/Condition'
import type { Command } from '../../command/Command'
import { openConditionConfigDialog } from '../../../../components/dialog/conditionConfigDialog'

const PALETTE = [
  '#fff2cc',
  '#d9ead3',
  '#cfe2f3',
  '#f4cccc',
  '#d9d2e9',
  '#fce5cd'
]

/** 读取 extension 上的条件标记，与编辑器分组 groupIds 完全隔离 */
const getConditionGroupIds = (
  element: { extension?: unknown } | undefined
): string[] => {
  const extension = element?.extension as Record<string, unknown> | undefined
  const ids = extension?.conditionGroupIds
  return Array.isArray(ids)
    ? ids.filter((id): id is string => typeof id === 'string')
    : []
}

/** 表格内右键：startElement 是顶层表格元素，需按 trIndex/tdIndex 取实际单元格 */
function getContextTd(context: IContextMenuContext): ITd | undefined {
  if (!context.isInTable || !context.tableElement) return undefined
  if (context.trIndex == null || context.tdIndex == null) return undefined
  return context.tableElement.trList?.[context.trIndex]?.tdList?.[context.tdIndex]
}

function getSelectionElements(context: IContextMenuContext): IElement[] {
  const endIndex = context.endElement
    ? context.elementList.indexOf(context.endElement)
    : context.startIndex
  const start = Math.max(0, Math.min(context.startIndex, endIndex))
  const end = Math.min(
    context.elementList.length - 1,
    Math.max(context.startIndex, endIndex)
  )
  return context.elementList.slice(start, end + 1)
}

function getMarkState(context: IContextMenuContext) {
  if (context.isInTable) {
    const groupIds = getConditionGroupIds(getContextTd(context))
    return {
      hasTarget: true,
      anyMarked: groupIds.length > 0,
      allMarked: groupIds.length > 0
    }
  }
  const elements = getSelectionElements(context)
  const markedCount = elements.filter(
    element => getConditionGroupIds(element).length > 0
  ).length
  return {
    hasTarget: elements.length > 0,
    anyMarked: markedCount > 0,
    allMarked: markedCount > 0 && markedCount === elements.length
  }
}

function findBlockIndex(
  command: Command,
  context: IContextMenuContext
): number {
  const blocks = command.getConditions()
  const td = getContextTd(context)
  const groupIds = td
    ? getConditionGroupIds(td)
    : getConditionGroupIds(context.startElement || undefined)
  const index = blocks.findIndex(block =>
    block.controller.some(item => item.groupId && groupIds.includes(item.groupId))
  )
  if (index >= 0) return index
  // 单元格场景：startElement 未必带标记，按元素所在 td 反查
  return getSelectionElements(context).reduce((result, element) => {
    if (result >= 0) return result
    const ids = getConditionGroupIds(element)
    return blocks.findIndex(block =>
      block.controller.some(item => item.groupId && ids.includes(item.groupId))
    )
  }, -1)
}

function randomStyle(): IConditionStyle {
  return {
    backgroundColor: PALETTE[Math.floor(Math.random() * PALETTE.length)]
  }
}

const isEdit = (payload: IContextMenuContext): boolean =>
  !payload.isReadonly &&
  payload.editorTextFocus &&
  payload.options.mode === EditorMode.EDIT

export const conditionMenus: IRegisterContextMenu[] = [
  {
    key: 'conditionAdd',
    name: '添加受控逻辑',
    when: payload => {
      if (!isEdit(payload)) return false
      const state = getMarkState(payload)
      return state.hasTarget && !state.anyMarked
    },
    callback: (command, context) => {
      if (!context) return
      openConditionConfigDialog(command, {
        mode: 'add',
        onConfirm: ({ keys, rule }) => {
          const groupId = command.generateConditionGroupId()
          const controller = command.getConditionController(groupId)
          command.markConditionSelection(groupId)
          command.addConditionBlock([controller], keys, rule, randomStyle())
          command.applyConditions()
        }
      })
    }
  },
  {
    key: 'conditionEdit',
    name: '修改受控逻辑',
    when: payload => {
      if (!isEdit(payload)) return false
      return getMarkState(payload).allMarked
    },
    callback: (command, context) => {
      if (!context) return
      const index = findBlockIndex(command, context)
      if (index < 0) return
      openConditionConfigDialog(command, {
        mode: 'edit',
        index,
        onConfirm: ({ keys, rule }) => {
          command.updateConditionBlock(index, { keys, rule })
          command.applyConditions()
        }
      })
    }
  },
  {
    key: 'conditionRemove',
    name: '移除受控逻辑',
    when: payload => {
      if (!isEdit(payload)) return false
      return getMarkState(payload).allMarked
    },
    callback: (command, context) => {
      if (!context) return
      const index = findBlockIndex(command, context)
      if (index < 0) return
      const block = command.getConditions()[index]
      const groupId = block?.controller.find(item => item.groupId)?.groupId
      command.removeConditionBlock(index)
      if (groupId) command.unmarkConditionGroup(groupId)
      command.applyConditions()
    }
  }
]
