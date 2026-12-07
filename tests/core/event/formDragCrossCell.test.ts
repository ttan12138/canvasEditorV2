import { describe, expect, it, vi } from 'vitest'
import { EditorMode } from '@/editor/dataset/enum/Editor'
import { ControlComponent, ControlType } from '@/editor/dataset/enum/Control'
import { ElementType } from '@/editor/dataset/enum/Element'
import { mouseup } from '@/editor/core/event/handlers/mouseup'

vi.mock('@/editor/core/event/handlers/cellSelectZone', () => ({
  resetCellSelectCursor: () => {},
  updateCellSelectCursor: () => {}
}))

vi.mock('@/editor/utils/element', () => ({
  formatElementContext: () => {},
  formatElementList: () => {},
  visitElementTree: (
    list: any[],
    callback: (element: any) => void
  ) => list.forEach(callback)
}))

const element = (value: string, extra: Record<string, any> = {}): any => ({
  value,
  type: ElementType.TEXT,
  ...extra
})

function makeEnv(sourceElements: any[], options: any = {}) {
  const controlA = { type: ControlType.TEXT, editable: true }
  const controlB = {
    type: ControlType.TEXT,
    editable: true,
    placeholder: '_PATAGE_'
  }
  const sourceList = sourceElements
  const targetList = [
    element('', {
      controlId: 'B',
      controlComponent: ControlComponent.PREFIX,
      control: controlB
    }),
    element('目标', {
      controlId: 'B',
      controlComponent: ControlComponent.VALUE,
      control: controlB
    }),
    element('', {
      controlId: 'B',
      controlComponent: ControlComponent.POSTFIX,
      control: controlB
    })
  ]
  const sourceContext: any = {
    isTable: true,
    index: 0,
    trIndex: 0,
    tdIndex: 0,
    tdId: 'tdA',
    tableId: 'table'
  }
  const targetContext: any = {
    isTable: true,
    index: 0,
    trIndex: 0,
    tdIndex: 1,
    tdId: 'tdB',
    tableId: 'table'
  }
  const sourceRange: any = {
    startIndex: 0,
    endIndex: sourceList.length - 1,
    tableId: 'table',
    startTrIndex: 0,
    endTrIndex: 0,
    startTdIndex: 0,
    endTdIndex: 0
  }
  const targetRange: any = {
    startIndex: 1,
    endIndex: 1,
    tableId: 'table',
    startTrIndex: 0,
    endTrIndex: 0,
    startTdIndex: 1,
    endTdIndex: 1
  }
  let currentRange = targetRange
  let context = targetContext
  let activeControl: any = null

  const sourceControl: any = {
    getElement: () => sourceList[0],
    setValue: vi.fn(),
    cut: () => {
      const { startIndex, endIndex } = currentRange
      sourceList.splice(startIndex + 1, endIndex - startIndex)
      return startIndex
    }
  }
  const targetControl: any = {
    getElement: () => targetList[0],
    setValue: (data: any[]) => {
      const insertAt = currentRange.startIndex + 1
      data.forEach((item, i) => {
        targetList.splice(insertAt + i, 0, {
          ...item,
          controlId: 'B',
          controlComponent: ControlComponent.VALUE,
          control: controlB
        })
      })
      return insertAt + data.length - 1
    },
    cut: vi.fn()
  }
  const control = {
    getActiveControl: () => activeControl,
    getIsElementListContainFullControl: () => false,
    initControl: () => {
      const currentList = context.tdId === 'tdA' ? sourceList : targetList
      const currentElement = currentList[currentRange.startIndex]
      if (currentElement?.controlId === 'A') {
        activeControl = sourceControl
      } else if (currentElement?.controlId === 'B') {
        activeControl = targetControl
      } else {
        activeControl = null
      }
    },
    destroyControl: () => {
      activeControl = null
    },
    emitControlContentChange: vi.fn()
  }
  const rangeManager = {
    getRange: () => currentRange,
    replaceRange: (range: any) => {
      // 与 RangeManager 一致：原地更新 getRange() 返回的对象
      Object.assign(currentRange, range)
      control.initControl()
    },
    setRange: (
      startIndex: number,
      endIndex: number,
      tableId?: string,
      startTdIndex?: number,
      endTdIndex?: number,
      startTrIndex?: number,
      endTrIndex?: number
    ) => {
      Object.assign(currentRange, {
        startIndex,
        endIndex,
        tableId,
        startTdIndex,
        endTdIndex,
        startTrIndex,
        endTrIndex
      })
      control.initControl()
    }
  }
  const positionList = Array.from({ length: 20 }, (_, i) => ({
    index: i,
    coordinate: { leftTop: [0, 0], rightBottom: [10, 10] }
  })) as any
  const position = {
    getPositionContext: () => context,
    setPositionContext: (next: any) => {
      context = next
    },
    getPositionList: () => positionList
  }
  const draw = {
    isReadonly: () => false,
    isDisabled: () => false,
    getMode: () => EditorMode.FORM,
    getOptions: () => options,
    getPosition: () => position,
    getRange: () => rangeManager,
    getElementList: () => (context.tdId === 'tdA' ? sourceList : targetList),
    getOriginalElementList: () => [],
    getControl: () => control,
    getTraceParticle: () => ({ markElementListInserted: () => {} }),
    getPreviewer: () => ({ drawResizer: () => {} }),
    clearSideEffect: vi.fn(),
    render: vi.fn(),
    spliceElementList: (
      list: any[],
      start: number,
      count: number,
      items: any[] = []
    ) => list.splice(start, count, ...items),
    deleteElementList: (list: any[], start: number, count: number) =>
      list.splice(start, count)
  }
  const host: any = {
    getDraw: () => draw,
    isAllowDrag: true,
    isAllowDrop: true,
    cacheRange: sourceRange,
    cacheElementList: sourceList,
    cachePositionList: positionList,
    cachePositionContext: sourceContext,
    mousedown: vi.fn(),
    cellSelectDrag: null,
    controlImageDrag: null
  }
  activeControl = targetControl
  return {
    host,
    sourceList,
    targetList,
    control,
    rangeManager,
    evt: { offsetX: 10, offsetY: 10, target: { dataset: {} } } as any
  }
}

describe('表单模式跨单元格拖拽', () => {
  it('可编辑单元格之间拖拽：目标插入内容且源单元格删除内容', () => {
    const ctrl = { type: ControlType.TEXT, editable: true }
    const { host, sourceList, targetList, control, rangeManager, evt } = makeEnv([
      element('', {
        controlId: 'A',
        controlComponent: ControlComponent.PREFIX,
        control: ctrl
      }),
      element('源', {
        controlId: 'A',
        controlComponent: ControlComponent.VALUE,
        control: ctrl
      }),
      element('文', {
        controlId: 'A',
        controlComponent: ControlComponent.VALUE,
        control: ctrl
      }),
      element('', {
        controlId: 'A',
        controlComponent: ControlComponent.POSTFIX,
        control: ctrl
      })
    ])
    // 选区结束于最后一个 VALUE，不包含控件后缀
    host.cacheRange.endIndex = 2
    mouseup(evt, host)
    expect(targetList.map(el => el.value)).toEqual(['', '目标', '源', '文', ''])
    expect(sourceList.map(el => el.value)).toEqual(['', ''])
    expect(control.emitControlContentChange).toHaveBeenCalledTimes(2)
    // 删除源内容时原位修改 range 对象，不能把最终选区带回源单元格
    expect(rangeManager.getRange().startTdIndex).toBe(1)
    expect(rangeManager.getRange().endTdIndex).toBe(1)
  })

  it('静态单元格拖拽到可编辑单元格：复制内容且不删除源', () => {
    const { host, sourceList, targetList, control, evt } = makeEnv([
      element('锚'),
      element('静'),
      element('态')
    ])
    mouseup(evt, host)
    expect(targetList.map(el => el.value)).toEqual(['', '目标', '静', '态', ''])
    expect(sourceList.map(el => el.value)).toEqual(['锚', '静', '态'])
    expect(control.emitControlContentChange).toHaveBeenCalledTimes(1)
  })

  it('不可编辑控件（含后缀）拖拽到可编辑单元格：复制真实内容且不拆源控件', () => {
    const ctrl = { type: ControlType.TEXT, editable: false }
    const { host, sourceList, targetList, evt } = makeEnv([
      element('', {
        controlId: 'A',
        controlComponent: ControlComponent.PREFIX,
        control: ctrl
      }),
      element('只', {
        controlId: 'A',
        controlComponent: ControlComponent.VALUE,
        control: ctrl
      }),
      element('读', {
        controlId: 'A',
        controlComponent: ControlComponent.VALUE,
        control: ctrl
      }),
      element('', {
        controlId: 'A',
        controlComponent: ControlComponent.POSTFIX,
        control: ctrl
      })
    ])
    mouseup(evt, host)
    expect(targetList.map(el => el.value)).toEqual(['', '目标', '只', '读', ''])
    expect(sourceList.map(el => el.value)).toEqual(['', '只', '读', ''])
  })

  it('拖拽文字落入占位符时按单一样式格式化', () => {
    const { host, targetList, evt } = makeEnv(
      [
        element('', {
          controlId: 'A',
          controlComponent: ControlComponent.PREFIX,
          control: { type: ControlType.TEXT, editable: true }
        }),
        element('源', {
          size: 16,
          controlId: 'A',
          controlComponent: ControlComponent.VALUE,
          control: { type: ControlType.TEXT, editable: true }
        }),
        element('文', {
          size: 16,
          controlId: 'A',
          controlComponent: ControlComponent.VALUE,
          control: { type: ControlType.TEXT, editable: true }
        }),
        element('', {
          controlId: 'A',
          controlComponent: ControlComponent.POSTFIX,
          control: { type: ControlType.TEXT, editable: true }
        })
      ],
      {
        placeholderStyleSync: [
          {
            placeholders: ['_PATAGE_'],
            single: true,
            singleTargets: ['size'],
            linked: false,
            linkedTargets: []
          }
        ]
      }
    )
    targetList[1].size = 70
    host.cacheRange.endIndex = 2
    mouseup(evt, host)
    expect(targetList.map(el => el.value)).toEqual(['', '目标', '源', '文', ''])
    expect(targetList[2].size).toBe(70)
    expect(targetList[3].size).toBe(70)
  })

  it('从占位符控件拖出时只搬运真实内容，不搬运占位符文本与结构', () => {
    const ctrl = { type: ControlType.TEXT, editable: true }
    const { host, targetList, evt } = makeEnv([
      element('', {
        controlId: 'A',
        controlComponent: ControlComponent.PREFIX,
        control: ctrl
      }),
      element('占', {
        controlId: 'A',
        controlComponent: ControlComponent.PLACEHOLDER,
        control: ctrl
      }),
      element('位', {
        controlId: 'A',
        controlComponent: ControlComponent.PLACEHOLDER,
        control: ctrl
      }),
      element('内', {
        controlId: 'A',
        controlComponent: ControlComponent.VALUE,
        control: ctrl
      }),
      element('容', {
        controlId: 'A',
        controlComponent: ControlComponent.VALUE,
        control: ctrl
      }),
      element('', {
        controlId: 'A',
        controlComponent: ControlComponent.POSTFIX,
        control: ctrl
      })
    ])
    host.cacheRange.endIndex = 5
    mouseup(evt, host)
    expect(targetList.map(el => el.value)).toEqual(['', '目标', '内', '容', ''])
    expect(
      targetList.some(el => el.controlComponent === ControlComponent.PLACEHOLDER)
    ).toBe(false)
  })

  it('选区仅含占位符时不执行拖拽', () => {
    const ctrl = { type: ControlType.TEXT, editable: true }
    const { host, sourceList, targetList, evt } = makeEnv([
      element('', {
        controlId: 'A',
        controlComponent: ControlComponent.PREFIX,
        control: ctrl
      }),
      element('占', {
        controlId: 'A',
        controlComponent: ControlComponent.PLACEHOLDER,
        control: ctrl
      }),
      element('位', {
        controlId: 'A',
        controlComponent: ControlComponent.PLACEHOLDER,
        control: ctrl
      }),
      element('', {
        controlId: 'A',
        controlComponent: ControlComponent.POSTFIX,
        control: ctrl
      })
    ])
    mouseup(evt, host)
    expect(targetList.map(el => el.value)).toEqual(['', '目标', ''])
    expect(sourceList.map(el => el.value)).toEqual(['', '占', '位', ''])
  })

  it('选区结束于控件后缀时只搬运真实内容并保留源控件边界', () => {
    const ctrl = { type: ControlType.TEXT, editable: true }
    const { host, sourceList, targetList, evt } = makeEnv([
      element('', {
        controlId: 'A',
        controlComponent: ControlComponent.PREFIX,
        control: ctrl
      }),
      element('异', {
        controlId: 'A',
        controlComponent: ControlComponent.VALUE,
        control: ctrl
      }),
      element('常', {
        controlId: 'A',
        controlComponent: ControlComponent.VALUE,
        control: ctrl
      }),
      element('f', {
        controlId: 'A',
        controlComponent: ControlComponent.VALUE,
        control: ctrl
      }),
      element('f', {
        controlId: 'A',
        controlComponent: ControlComponent.VALUE,
        control: ctrl
      }),
      element('', {
        controlId: 'A',
        controlComponent: ControlComponent.POSTFIX,
        control: ctrl
      })
    ])
    mouseup(evt, host)
    expect(targetList.map(el => el.value)).toEqual([
      '',
      '目标',
      '异',
      '常',
      'f',
      'f',
      ''
    ])
    expect(sourceList.map(el => el.value)).toEqual(['', ''])
    expect(
      sourceList.map(el => el.controlComponent)
    ).toEqual([ControlComponent.PREFIX, ControlComponent.POSTFIX])
  })
})
