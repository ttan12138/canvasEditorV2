import { describe, it, expect, afterEach } from 'vitest'
import {
  getControlPlaceholderStyle,
  getUniformPlaceholderStyle,
  formatElementList,
  refreshPlaceholderElements
} from '../../../../src/editor/utils/element'
import {
  ControlComponent,
  ControlType
} from '../../../../src/editor/dataset/enum/Control'
import { ElementType } from '../../../../src/editor/dataset/enum/Element'
import { createTestEditor } from '../../../factories/editor'
import { createOptions } from '../../../factories/options'
import { mergeOption } from '../../../../src/editor/utils/option'

describe('控件占位符文字字体/字号', () => {
  let ctx: ReturnType<typeof createTestEditor> | undefined
  afterEach(() => ctx?.destroy())

  const options = mergeOption(createOptions())

  it('只在占位符文字字体字号一致时返回最高优先级样式', () => {
    const elementList = [
      {
        value: '姓',
        controlId: 'c1',
        controlComponent: ControlComponent.PLACEHOLDER,
        font: 'Arial',
        size: 20
      },
      {
        value: '名',
        controlId: 'c1',
        controlComponent: ControlComponent.PLACEHOLDER,
        font: 'Arial',
        size: 20
      }
    ]
    expect(getUniformPlaceholderStyle(elementList, 'c1')).toEqual({
      font: 'Arial',
      size: 20
    })
    elementList[1].font = 'Times New Roman'
    expect(getUniformPlaceholderStyle(elementList, 'c1')).toEqual({
      font: undefined,
      size: 20
    })
  })

  it('控件显式配置优先于元素推导和全局占位符配置', () => {
    const elementList = [
      {
        value: '<',
        controlId: 'c1',
        controlComponent: ControlComponent.PREFIX,
        control: { placeholderFont: 'Arial', placeholderSize: 22 }
      },
      {
        value: '姓',
        controlId: 'c1',
        controlComponent: ControlComponent.PLACEHOLDER,
        font: 'Times New Roman',
        size: 16
      }
    ]
    expect(getControlPlaceholderStyle(elementList, 'c1')).toEqual({
      font: 'Arial',
      size: 22
    })
  })

  it('formatElementList 与 refreshPlaceholderElements 保留控件级占位符样式', () => {
    const elementList = [
      {
        type: ElementType.CONTROL,
        value: '',
        controlId: 'c1',
        control: {
          type: ControlType.TEXT,
          placeholder: '姓名',
          placeholderFont: 'Arial',
          placeholderSize: 22
        }
      }
    ]
    formatElementList(elementList, { editorOptions: options })
    const placeholder = elementList.find(
      el => el.controlComponent === ControlComponent.PLACEHOLDER
    )!
    expect(placeholder.font).toBe('Arial')
    expect(placeholder.size).toBe(22)

    refreshPlaceholderElements(elementList, options)
    const rebuilt = elementList.find(
      el => el.controlComponent === ControlComponent.PLACEHOLDER
    )!
    expect(rebuilt.font).toBe('Arial')
    expect(rebuilt.size).toBe(22)
  })

  it('executeSetControlValue 替换值使用控件占位符字体字号', () => {
    ctx = createTestEditor({
      data: [
        {
          type: ElementType.CONTROL,
          value: '',
          control: {
            conceptId: 'name',
            type: ControlType.TEXT,
            placeholder: '姓名',
            placeholderFont: 'Arial',
            placeholderSize: 22,
            value: null
          }
        }
      ]
    })
    const command = ctx.editor.command
    expect(command.getControlPlaceholderStyle({ id: command.getControlList()[0].controlId! })).toEqual({
      font: 'Arial',
      size: 22
    })
    command.executeSetControlValue({ conceptId: 'name', value: '张三' })
    const result = command.getControlValue({ conceptId: 'name' })!
    expect(result[0].elementList![0].font).toBe('Arial')
    expect(result[0].elementList![0].size).toBe(22)
  })
})
