import type { Command } from '../../editor'
import type { IConditionBlock, IConditionRule } from '../../editor/interface/Condition'
import { Dialog, type IDialogData } from './Dialog'

export interface IConditionDialogResult {
  keys: string[]
  rule: IConditionRule
}

export interface IOpenConditionDialogOptions {
  mode: 'add' | 'edit'
  index?: number
  onConfirm: (result: IConditionDialogResult) => void
}

/** 配置条件逻辑块：数据源 key + 表达式/函数脚本 */
export function openConditionConfigDialog(
  command: Command,
  options: IOpenConditionDialogOptions
): void {
  const existing: IConditionBlock | undefined =
    options.mode === 'edit' && options.index !== undefined
      ? command.getConditions()[options.index]
      : undefined
  const data: IDialogData[] = [
    {
      type: 'text',
      label: '数据源 keys（逗号分隔）',
      name: 'keys',
      width: 360,
      value: (existing?.values || []).map(item => item.key).join(', '),
      placeholder: '例如：TYPE, CONCLUSION'
    },
    {
      type: 'select',
      label: '模式',
      name: 'mode',
      value: existing?.condition.mode || 'expression',
      options: [
        { label: '表达式（返回对象）', value: 'expression' },
        { label: '函数 (values) => 对象', value: 'function' }
      ]
    },
    {
      type: 'textarea',
      label: '条件脚本',
      name: 'condition',
      width: 640,
      height: 160,
      value: existing?.condition.condition || '',
      placeholder:
        '直接使用数据源 key，例如：{ show: TYPE === 1 }\n函数模式：() => ({ show: TYPE > 0 })'
    }
  ]
  new Dialog({
    title: options.mode === 'add' ? '添加受控逻辑' : '修改受控逻辑',
    data,
    width: 720,
    onConfirm: payload => {
      const get = (name: string) =>
        payload.find(item => item.name === name)?.value || ''
      const keys = get('keys')
        .split(',')
        .map(key => key.trim())
        .filter(Boolean)
      const condition = get('condition').trim()
      if (!condition) return
      const modeValue = get('mode')
      options.onConfirm({
        keys,
        rule: {
          mode: modeValue === 'function' ? 'function' : 'expression',
          condition
        }
      })
    }
  })
}
