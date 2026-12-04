import type { Command } from '../../editor'
import { flattenDefaultPlaceholderKeyGroups } from '../../editor/dataset/constant/PlaceholderKey'
import type {
  IConditionBlock,
  IConditionRule
} from '../../editor/interface/Condition'
import {
  Dialog,
  type IDialogData,
  type IDialogScriptTemplate
} from './Dialog'

export interface IConditionDialogResult {
  keys: string[]
  rule: IConditionRule
}

export interface IOpenConditionDialogOptions {
  mode: 'add' | 'edit'
  index?: number
  onConfirm: (result: IConditionDialogResult) => void
}

const EXPRESSION_TEMPLATES: IDialogScriptTemplate[] = [
  {
    label: '_TYPE_ 等于 1 时显示，否则隐藏',
    value: '{show: _TYPE_ == 1}'
  },
  {
    label: '_TYPE_ 不等于 0 时显示',
    value: '{show: _TYPE_ != 0}'
  },
  {
    label: '_TYPE_ 等于 1 或 2 时显示',
    value: '{show: _TYPE_ == 1 || _TYPE_ == 2}'
  },
  {
    label: '_TYPE_ 等于 1 并且 _STATUS_ 等于 2 时显示',
    value: '{show: _TYPE_ == 1 && _STATUS_ == 2}'
  },
  {
    label: '所有情况都显示（清空规则时用）',
    value: '{show: true}'
  },
  {
    label: '60 分及以上显示',
    value: '{show: Number(_SCORE_) >= 60}'
  },
  {
    label: '60～100 之间（含 60，不含 100）',
    value: '{show: Number(_SCORE_) >= 60 && Number(_SCORE_) < 100}'
  },
  {
    label: '18～60 岁之间',
    value: '{show: Number(_AGE_) >= 18 && Number(_AGE_) <= 60}'
  },
  {
    label: '大于 0 才显示',
    value: '{show: Number(_VALUE_) > 0}'
  },
  {
    label: '小于或等于 0 才显示',
    value: '{show: Number(_VALUE_) <= 0}'
  },
  {
    label: '两项相加超过 100',
    value: '{show: Number(_A_) + Number(_B_) > 100}'
  },
  {
    label: '等于某个值（兼容数字/文字）',
    value: '{show: Number(_TYPE_) == 1}'
  }
]

const FUNCTION_TEMPLATES: IDialogScriptTemplate[] = [
  {
    label: '示例 A：多条件归类',
    value: `(values) => {
  if (_TYPE_ == 1) return { show: true }
  if (_TYPE_ == 2 && _STATUS_ == 3) return { show: true }
  return { show: false }
}`
  },
  {
    label: '示例 B：数值范围',
    value: `(values) => {
  const score = Number(_SCORE_)
  return { show: score >= 60 && score < 100 }
}`
  },
  {
    label: '示例 C：需要遍历所有变量时',
    hint: 'values 原始数组：[{key: "_TYPE_", value: 1}]；可用 values.find(...)',
    value: `(values) => {
  const found = values.find(v => v.key === "_TYPE_")
  return { show: found && found.value == 1 }
}`
  }
]

/** 配置条件逻辑块：数据源 key + 表达式/函数脚本 */
export function openConditionConfigDialog(
  command: Command,
  options: IOpenConditionDialogOptions
): void {
  const existing: IConditionBlock | undefined =
    options.mode === 'edit' && options.index !== undefined
      ? command.getConditions()[options.index]
      : undefined
  const placeholderOptions = flattenDefaultPlaceholderKeyGroups(
    command.getOptions().defaultPlaceholderKeys
  )
  const data: IDialogData[] = [
    {
      type: 'keyPicker',
      label: '数据源 keys（逗号分隔）',
      name: 'keys',
      width: 360,
      value: (existing?.values || []).map(item => item.key).join(', '),
      placeholder: '例如：_TYPE_, _STATUS_',
      keyPickerMode: 'appendList',
      options: placeholderOptions,
      currentPlaceholders: command.getDistinctPlaceholders()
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
      type: 'script',
      label: '条件脚本',
      name: 'condition',
      width: 640,
      height: 160,
      value: existing?.condition.condition || '',
      placeholder:
        '表达式：{show: _TYPE_ == 1}\n函数模式：(values) => ({ show: Number(_VALUE_) > 0 })\n可点击右上角 + 选择快捷模板',
      scriptModeField: 'mode',
      scriptGroups: [
        {
          mode: 'expression',
          label: '表达式模板',
          options: EXPRESSION_TEMPLATES
        },
        {
          mode: 'function',
          label: '函数模板',
          note:
            '函数里除了直接写变量名，还能用 values——它是原始列表，如 [{key: "_TYPE_", value: 1}]。',
          options: FUNCTION_TEMPLATES
        }
      ],
      currentPlaceholderField: 'keys'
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
