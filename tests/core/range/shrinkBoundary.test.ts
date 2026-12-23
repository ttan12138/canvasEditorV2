import { describe, expect, it, vi } from 'vitest'
import { RangeManager } from '@/editor/core/range/RangeManager'
import { ControlComponent } from '@/editor/dataset/enum/Control'
import { ZERO } from '@/editor/dataset/constant/Common'
import type { IElement } from '@/editor/interface/Element'

const makeElement = (
  controlComponent: ControlComponent,
  value = '',
  controlId: string | undefined = 'c1'
) =>
  ({
    controlComponent,
    controlId,
    value
  }) as IElement

const buildElementList = (): IElement[] => [
  { value: ZERO },
  makeElement(ControlComponent.PREFIX),
  makeElement(ControlComponent.PLACEHOLDER, '_BREAST_'),
  makeElement(ControlComponent.VALUE, '打'),
  makeElement(ControlComponent.VALUE, '实'),
  makeElement(ControlComponent.POSTFIX)
]

const createRangeManager = (elementList: IElement[]) => {
  const draw = {
    getOptions: () => ({}),
    getListener: () => ({}),
    getEventBus: () => ({ emit: vi.fn() }),
    getPosition: () => ({}),
    getHistoryManager: () => ({}),
    getElementList: () => elementList
  } as any
  return new RangeManager(draw)
}

describe('RangeManager.shrinkBoundary', () => {
  it('老数据残留 PLACEHOLDER 时仍收缩到 VALUE 区间', () => {
    const elementList = buildElementList()
    const rangeManager = createRangeManager(elementList)
    const range = { startIndex: 1, endIndex: 5 }
    ;(rangeManager as any).range = range
    rangeManager.shrinkBoundary()
    expect(range).toEqual({ startIndex: 1, endIndex: 4 })
  })

  it('光标落在残留 PLACEHOLDER 上时回退到前缀边界', () => {
    const elementList = buildElementList()
    const rangeManager = createRangeManager(elementList)
    const range = { startIndex: 2, endIndex: 2 }
    ;(rangeManager as any).range = range
    rangeManager.shrinkBoundary()
    expect(range).toEqual({ startIndex: 1, endIndex: 1 })
  })

  it('折叠光标位于 VALUE 时不扩展为选区', () => {
    const elementList = buildElementList()
    const rangeManager = createRangeManager(elementList)
    const range = { startIndex: 4, endIndex: 4 }
    ;(rangeManager as any).range = range
    rangeManager.shrinkBoundary()
    expect(range).toEqual({ startIndex: 4, endIndex: 4 })
  })

  it('选区覆盖 VALUE + POSTFIX 时收缩到最后一个 VALUE', () => {
    const elementList = buildElementList()
    const rangeManager = createRangeManager(elementList)
    const range = { startIndex: 2, endIndex: 5 }
    ;(rangeManager as any).range = range
    rangeManager.shrinkBoundary()
    expect(range).toEqual({ startIndex: 1, endIndex: 4 })
  })
})
