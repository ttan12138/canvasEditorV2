import { afterEach, describe, expect, it, vi } from 'vitest'
import { Draw } from '@/editor/core/draw/Draw'
import { Command } from '@/editor/core/command/Command'
import { CommandAdapt } from '@/editor/core/command/CommandAdapt'
import { Listener } from '@/editor/core/listener/Listener'
import { EventBus } from '@/editor/core/event/eventbus/EventBus'
import { Override } from '@/editor/core/override/Override'
import { pasteElement } from '@/editor/core/event/handlers/paste'
import { mergeOption } from '@/editor/utils/option'
import { formatElementList } from '@/editor/utils/element'
import { applyPlaceholderPasteStyle } from '@/editor/utils/placeholderStyleSync'
import { ControlComponent, ControlType } from '@/editor/dataset/enum/Control'
import { ElementType } from '@/editor/dataset/enum/Element'
import type { IElement } from '@/editor/interface/Element'
import type { IPlaceholderStyleSyncRule } from '@/editor/interface/Editor'

vi.mock('@/editor/core/worker/WorkerManager', () => ({
  WorkerManager: class {
    getGroupIds() {
      return Promise.resolve([])
    }
    getWordCount() {
      return Promise.resolve(0)
    }
    getCatalog() {
      return Promise.resolve(null)
    }
    getValue() {
      return Promise.resolve({ data: { main: [] } })
    }
    destroy() {}
  }
}))

function textControl(controlId: string, placeholder: string): IElement {
  return {
    type: ElementType.CONTROL,
    value: '',
    controlId,
    control: {
      type: ControlType.TEXT,
      value: null,
      placeholder,
      conceptId: controlId
    }
  }
}

function buildContext(rules: IPlaceholderStyleSyncRule[]) {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const options = mergeOption({
    width: 794,
    height: 1123,
    placeholderStyleSync: rules
  })
  const main = [textControl('c1', '姓名'), textControl('c2', '年龄')]
  formatElementList(main, {
    editorOptions: options,
    isForceCompensation: true
  })
  const draw = new Draw(
    container,
    options,
    { header: [{ value: '\n' }], main, footer: [{ value: '\n' }] },
    new Listener(),
    new EventBus(),
    new Override()
  )
  draw.render()
  const command = new Command(new CommandAdapt(draw))
  const destroy = () => {
    draw.destroy()
    if (container.parentNode) container.parentNode.removeChild(container)
  }
  return { draw, command, destroy }
}

function placeholderRange(draw: Draw, controlId: string) {
  const list = draw.getOriginalMainElementList()
  const indexes = list.reduce<number[]>((result, el, index) => {
    if (
      el.controlId === controlId &&
      el.controlComponent === ControlComponent.PLACEHOLDER
    ) {
      result.push(index)
    }
    return result
  }, [])
  expect(indexes.length).toBeGreaterThan(0)
  return { start: indexes[0], end: indexes[indexes.length - 1] }
}

function contentElements(draw: Draw, controlId: string): IElement[] {
  return draw
    .getOriginalMainElementList()
    .filter(
      el =>
        el.controlId === controlId &&
        (el.controlComponent === ControlComponent.PLACEHOLDER ||
          el.controlComponent === ControlComponent.VALUE)
    )
}

describe('占位符样式同步', () => {
  let destroy: (() => void) | null = null
  afterEach(() => {
    destroy?.()
    destroy = null
  })

  it('单一样式：把当前占位符全部文字同步为变更样式', () => {
    const ctx = buildContext([
      {
        placeholders: ['姓名', '年龄'],
        single: true,
        singleTargets: ['font'],
        linked: false,
        linkedTargets: []
      }
    ])
    destroy = ctx.destroy
    const range = placeholderRange(ctx.draw, 'c1')
    ctx.command.executeSetRange(range.start, range.end)
    ctx.command.executeFont('Arial')

    expect(contentElements(ctx.draw, 'c1').every(el => el.font === 'Arial')).toBe(
      true
    )
    expect(contentElements(ctx.draw, 'c2').every(el => el.font === 'Arial')).toBe(
      false
    )
  })

  it('联动样式：同步其他关联占位符全部文字', () => {
    const ctx = buildContext([
      {
        placeholders: ['姓名', '年龄'],
        single: true,
        singleTargets: ['font'],
        linked: true,
        linkedTargets: ['font']
      }
    ])
    destroy = ctx.destroy
    const range = placeholderRange(ctx.draw, 'c1')
    ctx.command.executeSetRange(range.start, range.end)
    ctx.command.executeFont('Arial')

    expect(contentElements(ctx.draw, 'c1').every(el => el.font === 'Arial')).toBe(
      true
    )
    expect(contentElements(ctx.draw, 'c2').every(el => el.font === 'Arial')).toBe(
      true
    )
  })

  it('按 targets 限制：字号变更只同步配置勾选的样式维度', () => {
    const ctx = buildContext([
      {
        placeholders: ['姓名', '年龄'],
        single: true,
        singleTargets: ['font'],
        linked: true,
        linkedTargets: ['size']
      }
    ])
    destroy = ctx.destroy
    const range = placeholderRange(ctx.draw, 'c1')
    ctx.command.executeSetRange(range.start, range.end)
    ctx.command.executeSize(24)

    expect(contentElements(ctx.draw, 'c1').some(el => el.size === 24)).toBe(true)
    expect(contentElements(ctx.draw, 'c2').every(el => el.size === 24)).toBe(true)
  })

  it('表格单元格内同步字号后 positionList 与元素列表保持一致', () => {
    const rules: IPlaceholderStyleSyncRule[] = [
      {
        placeholders: ['姓名', '年龄'],
        single: true,
        singleTargets: ['size'],
        linked: false,
        linkedTargets: []
      }
    ]
    const container = document.createElement('div')
    document.body.appendChild(container)
    const options = mergeOption({
      width: 794,
      height: 1123,
      placeholderStyleSync: rules
    })
    const main = [
      {
        id: 'table-style-sync',
        type: ElementType.TABLE,
        value: '',
        colgroup: [{ width: 300 }],
        trList: [
          {
            height: 40,
            tdList: [
              { colspan: 1, rowspan: 1, value: [textControl('c1', '姓名')] }
            ]
          }
        ]
      }
    ] as unknown as IElement[]
    formatElementList(main, {
      editorOptions: options,
      isForceCompensation: true
    })
    const draw = new Draw(
      container,
      options,
      { header: [{ value: '\n' }], main, footer: [{ value: '\n' }] },
      new Listener(),
      new EventBus(),
      new Override()
    )
    draw.render()
    const command = new Command(new CommandAdapt(draw))
    destroy = () => {
      draw.destroy()
      if (container.parentNode) container.parentNode.removeChild(container)
    }

    const table = draw
      .getOriginalMainElementList()
      .find(el => el.type === ElementType.TABLE)!
    const td = table.trList![0].tdList[0]
    const indexes = td.value.reduce<number[]>((result, el, index) => {
      if (el.controlComponent === ControlComponent.PLACEHOLDER) {
        result.push(index)
      }
      return result
    }, [])
    expect(indexes.length).toBeGreaterThan(0)
    command.executeSetPositionContext({
      startIndex: indexes[0] - 1,
      endIndex: indexes[indexes.length - 1],
      tableId: table.id,
      startTrIndex: 0,
      startTdIndex: 0
    } as any)
    // RangeManager 的 startIndex 是选区前一个元素，故从首个占位符前一位开始
    command.executeSetRange(indexes[0] - 1, indexes[indexes.length - 1])
    command.executeSize(48)

    expect(
      td.value
        .filter(
          el => el.controlComponent === ControlComponent.PLACEHOLDER
        )
        .every(el => el.size === 48)
    ).toBe(true)
    expect(td.positionList.length).toBe(td.value.length)
  })

  it('粘贴：按当前占位符前后正文样式格式化粘贴内容', () => {
    const ctx = buildContext([
      {
        placeholders: ['姓名', '年龄'],
        single: true,
        singleTargets: ['font', 'size', 'lineHeight'],
        linked: false,
        linkedTargets: []
      }
    ])
    destroy = ctx.destroy
    const range = placeholderRange(ctx.draw, 'c1')
    const source = contentElements(ctx.draw, 'c1')
    source.forEach(el => {
      el.font = 'Arial'
      el.size = 28
      el.rowMargin = 12
    })
    ctx.command.executeSetRange(range.start, range.start)
    const pastedSource = [
      { value: '张', font: 'Other', size: 16, rowMargin: 4 }
    ] as IElement[]
    applyPlaceholderPasteStyle(
      ctx.draw.getOptions().placeholderStyleSync,
      ctx.draw.getElementList(),
      range.start,
      pastedSource
    )
    expect(pastedSource[0]).toMatchObject({
      font: 'Arial',
      size: 28,
      rowMargin: 12
    })
    const listSource = [
      {
        type: ElementType.LIST,
        value: '\n',
        valueList: [
          { value: '李', font: 'Other', size: 16, rowMargin: 4 }
        ]
      }
    ] as IElement[]
    applyPlaceholderPasteStyle(
      ctx.draw.getOptions().placeholderStyleSync,
      ctx.draw.getElementList(),
      range.start,
      listSource
    )
    expect(listSource[0].valueList![0]).toMatchObject({
      font: 'Arial',
      size: 28,
      rowMargin: 12
    })
    pasteElement({ getDraw: () => ctx.draw } as any, [
      {
        type: ElementType.LIST,
        value: '\n',
        valueList: [
          { value: '张', font: 'Other', size: 16, rowMargin: 4 }
        ]
      }
    ] as IElement[])

    const pasted = contentElements(ctx.draw, 'c1').find(
      el => el.value === '张' || el.valueList?.some(item => item.value === '张')
    )
    const pastedItem = pasted?.value === '张'
      ? pasted
      : pasted?.valueList?.find(item => item.value === '张')
    expect(pastedItem).toMatchObject({
      font: 'Arial',
      size: 28,
      rowMargin: 12
    })
  })

  it('粘贴/拖拽：按单一样式配置格式化文字色与背景色', () => {
    const ctx = buildContext([
      {
        placeholders: ['姓名', '年龄'],
        single: true,
        singleTargets: ['color', 'highlight'],
        linked: false,
        linkedTargets: []
      }
    ])
    destroy = ctx.destroy
    const range = placeholderRange(ctx.draw, 'c1')
    const source = contentElements(ctx.draw, 'c1')
    source.forEach(el => {
      el.color = '#123456'
      el.highlight = '#abcdef'
    })
    ctx.command.executeSetRange(range.start, range.start)
    // 与粘贴、拖拽共用的格式化入口
    const pastedSource = [
      { value: '张', color: '#ffffff', highlight: '#000000' }
    ] as IElement[]
    applyPlaceholderPasteStyle(
      ctx.draw.getOptions().placeholderStyleSync,
      ctx.draw.getElementList(),
      range.start,
      pastedSource
    )
    expect(pastedSource[0]).toMatchObject({
      color: '#123456',
      highlight: '#abcdef'
    })
    // 真正走粘贴路径
    pasteElement({ getDraw: () => ctx.draw } as any, [
      { value: '李', color: '#ffffff', highlight: '#000000' }
    ] as IElement[])
    const pasted = contentElements(ctx.draw, 'c1').find(
      el => el.value === '李'
    )
    expect(pasted).toMatchObject({
      color: '#123456',
      highlight: '#abcdef'
    })
  })

  it('无同步配置时，占位符字体变更导出 JSON 再导入仍保留', () => {
    const ctx = buildContext([])
    destroy = ctx.destroy
    const range = placeholderRange(ctx.draw, 'c1')
    ctx.command.executeSetRange(range.start, range.end)
    ctx.command.executeFont('RoundtripFont')

    const exported = JSON.parse(
      JSON.stringify(ctx.draw.getValue())
    ) as ReturnType<Draw['getValue']>
    const controlElement = exported.data.main.find(
      el => el.control?.placeholder === '姓名'
    )
    expect(controlElement?.control?.placeholderFont).toBe('RoundtripFont')

    const restored = JSON.parse(
      JSON.stringify(exported.data.main)
    ) as IElement[]
    formatElementList(restored, {
      editorOptions: ctx.draw.getOptions(),
      isForceCompensation: true
    })
    const placeholders = restored.filter(
      el =>
        el.control?.placeholder === '姓名' &&
        el.controlComponent === ControlComponent.PLACEHOLDER
    )
    expect(placeholders.length).toBeGreaterThan(0)
    expect(placeholders.every(el => el.font === 'RoundtripFont')).toBe(true)
  })
})
