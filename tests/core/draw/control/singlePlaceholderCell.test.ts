import { describe, expect, it } from 'vitest'
import { mergeOption } from '@/editor/utils/option'
import { Control } from '@/editor/core/draw/control/Control'
import { ControlComponent } from '@/editor/dataset/enum/Control'
import { EditorMode } from '@/editor/dataset/enum/Editor'
import type { IElement } from '@/editor/interface/Element'
import type { ITd } from '@/editor/interface/table/Td'
import type { IRange, ICellSelection } from '@/editor/interface/Range'

const makeCell = (
  components: Array<[string, ControlComponent | undefined, string?]>
): ITd =>
  ({
    value: components.map(
      ([id, component, value]) =>
        ({
          controlId: id,
          controlComponent: component,
          value
        }) as IElement
    )
  }) as ITd

const singlePlaceholderComponents: Array<
  [string, ControlComponent | undefined, string?]
> = [
  ['c1', ControlComponent.PREFIX],
  ['c1', ControlComponent.PLACEHOLDER],
  ['c1', ControlComponent.POSTFIX]
]

const makeDraw = (options: {
  isTable?: boolean
  td?: ITd | null
  tableId?: string
  trIndex?: number
  tdIndex?: number
  cellSelection?: ICellSelection | null
  range?: Partial<IRange>
}) => {
  const mergedOptions = mergeOption()
  const context = {
    isTable: options.isTable ?? true,
    tableId: options.tableId ?? 'table1',
    trIndex: options.trIndex ?? 0,
    tdIndex: options.tdIndex ?? 0
  }
  const range: IRange = {
    startIndex: -1,
    endIndex: -1,
    ...options.range
  }
  return {
    getOptions: () => mergedOptions,
    getRange: () => ({
      getRange: () => range,
      getCellSelection: () => options.cellSelection ?? null,
      getIsCollapsed: () => range.startIndex === range.endIndex,
      getIsSelection: () => range.startIndex !== range.endIndex,
      getIsCanInput: () => true
    }),
    getListener: () => ({}),
    getEventBus: () => ({ emit: () => {} }),
    getContainer: () => document.createElement('div'),
    getElementList: () => [],
    getOriginalElementList: () => [],
    getPosition: () => ({
      getPositionList: () => [],
      getPositionContext: () => context,
      getTableTdByContext: () => options.td
    }),
    getPageNo: () => 0,
    getPageOffset: () => ({ x: 0, y: 0 }),
    getActiveControl: () => null,
    isDesignMode: () => false,
    getMode: () => EditorMode.WYSIWYG
  } as any
}

describe('单占位符单元格全选判定', () => {
  describe('getSinglePlaceholderTdInfo', () => {
    it('光标在表格内且单元格仅含一个无值占位符时返回单元格信息', () => {
      const td = makeCell(singlePlaceholderComponents)
      const control = new Control(
        makeDraw({ td, tableId: 't1', trIndex: 1, tdIndex: 2 })
      )
      expect(control.getSinglePlaceholderTdInfo()).toEqual({
        tableId: 't1',
        trIndex: 1,
        tdIndex: 2,
        startIndex: 0,
        endIndex: 2,
        contentStartIndex: 0,
        contentEndIndex: 1
      })
    })

    it('光标不在表格内返回 null', () => {
      const control = new Control(
        makeDraw({ isTable: false, td: makeCell(singlePlaceholderComponents) })
      )
      expect(control.getSinglePlaceholderTdInfo()).toBeNull()
    })

    it('单元格已填值（单个 VALUE）时仍返回单元格信息', () => {
      const td = makeCell([
        ['c1', ControlComponent.PREFIX],
        ['c1', ControlComponent.VALUE, 'x'],
        ['c1', ControlComponent.POSTFIX]
      ])
      const control = new Control(makeDraw({ td }))
      expect(control.getSinglePlaceholderTdInfo()).toEqual({
        tableId: 'table1',
        trIndex: 0,
        tdIndex: 0,
        startIndex: 0,
        endIndex: 2,
        contentStartIndex: 0,
        contentEndIndex: 1
      })
    })

    it('单元格已填值（多个 VALUE）时仍返回单元格信息', () => {
      const td = makeCell([
        ['c1', ControlComponent.PREFIX],
        ['c1', ControlComponent.VALUE, 'a'],
        ['c1', ControlComponent.VALUE, 'b'],
        ['c1', ControlComponent.VALUE, 'c'],
        ['c1', ControlComponent.POSTFIX]
      ])
      const control = new Control(makeDraw({ td }))
      expect(control.getSinglePlaceholderTdInfo()).toEqual({
        tableId: 'table1',
        trIndex: 0,
        tdIndex: 0,
        startIndex: 0,
        endIndex: 4,
        contentStartIndex: 0,
        contentEndIndex: 3
      })
    })

    it('复选框/单选控件不属于占位符场景，返回 null', () => {
      const td = makeCell([
        ['c1', ControlComponent.PREFIX],
        ['c1', ControlComponent.CHECKBOX],
        ['c1', ControlComponent.POSTFIX]
      ])
      const radio = makeCell([
        ['c2', ControlComponent.PREFIX],
        ['c2', ControlComponent.RADIO],
        ['c2', ControlComponent.POSTFIX]
      ])
      expect(
        new Control(makeDraw({ td })).getSinglePlaceholderTdInfo()
      ).toBeNull()
      expect(
        new Control(makeDraw({ td: radio })).getSinglePlaceholderTdInfo()
      ).toBeNull()
    })

    it('单元格含多个控件时返回 null', () => {
      const td = makeCell([
        ...singlePlaceholderComponents,
        ['c2', ControlComponent.PREFIX],
        ['c2', ControlComponent.PLACEHOLDER],
        ['c2', ControlComponent.POSTFIX]
      ])
      const control = new Control(makeDraw({ td }))
      expect(control.getSinglePlaceholderTdInfo()).toBeNull()
    })

    it('单元格无占位符时返回 null', () => {
      const td = makeCell([['c1', ControlComponent.PREFIX]])
      const control = new Control(makeDraw({ td }))
      expect(control.getSinglePlaceholderTdInfo()).toBeNull()
    })

    it('单元格含非控件非空文本时返回 null', () => {
      const td = makeCell([
        ...singlePlaceholderComponents,
        ['', undefined, 'x']
      ])
      const control = new Control(makeDraw({ td }))
      expect(control.getSinglePlaceholderTdInfo()).toBeNull()
    })
  })

  describe('isSinglePlaceholderCellAllSelected', () => {
    const td = makeCell(singlePlaceholderComponents)

    it('cellSelection 精确命中该单元格时返回 true', () => {
      const control = new Control(
        makeDraw({
          td,
          tableId: 't1',
          trIndex: 1,
          tdIndex: 2,
          cellSelection: {
            tableId: 't1',
            startTrIndex: 1,
            startTdIndex: 2,
            endTrIndex: 1,
            endTdIndex: 2
          }
        })
      )
      expect(control.isSinglePlaceholderCellAllSelected()).toBe(true)
    })

    it('cellSelection 指向其它单元格时返回 false', () => {
      const control = new Control(
        makeDraw({
          td,
          tableId: 't1',
          trIndex: 1,
          tdIndex: 2,
          cellSelection: {
            tableId: 't1',
            startTrIndex: 1,
            startTdIndex: 0,
            endTrIndex: 1,
            endTdIndex: 0
          }
        })
      )
      expect(control.isSinglePlaceholderCellAllSelected()).toBe(false)
    })

    it('鼠标选区（无表格上下文）覆盖单元格全部局部索引时返回 true', () => {
      const control = new Control(
        makeDraw({
          td,
          range: { startIndex: 0, endIndex: 2 }
        })
      )
      expect(control.isSinglePlaceholderCellAllSelected()).toBe(true)
    })

    it('鼠标选区未覆盖全部文字时返回 false', () => {
      const control = new Control(
        makeDraw({
          td,
          range: { startIndex: 0, endIndex: 0 }
        })
      )
      expect(control.isSinglePlaceholderCellAllSelected()).toBe(false)
    })

    it('全选只覆盖文字（不含 POSTFIX）时仍判定为已全选', () => {
      const valuedTd = makeCell([
        ['c1', ControlComponent.PREFIX],
        ['c1', ControlComponent.VALUE, 'a'],
        ['c1', ControlComponent.VALUE, 'b'],
        ['c1', ControlComponent.POSTFIX]
      ])
      const control = new Control(
        makeDraw({
          td: valuedTd,
          range: { startIndex: 0, endIndex: 2 }
        })
      )
      expect(control.isSinglePlaceholderCellAllSelected()).toBe(true)
    })

    it('带表格上下文的选区需校验 td/tr 索引，其它单元格不误命中', () => {
      const control = new Control(
        makeDraw({
          td,
          tableId: 't1',
          trIndex: 1,
          tdIndex: 2,
          range: {
            startIndex: 0,
            endIndex: 2,
            tableId: 't1',
            startTrIndex: 1,
            startTdIndex: 0,
            endTrIndex: 1,
            endTdIndex: 0
          }
        })
      )
      expect(control.isSinglePlaceholderCellAllSelected()).toBe(false)
    })

    it('带表格上下文的选区命中本单元格时返回 true', () => {
      const control = new Control(
        makeDraw({
          td,
          tableId: 't1',
          trIndex: 1,
          tdIndex: 2,
          range: {
            startIndex: 0,
            endIndex: 2,
            tableId: 't1',
            startTrIndex: 1,
            startTdIndex: 2,
            endTrIndex: 1,
            endTdIndex: 2
          }
        })
      )
      expect(control.isSinglePlaceholderCellAllSelected()).toBe(true)
    })

    it('有值单元格全选后同样判定为已全选', () => {
      const valuedTd = makeCell([
        ['c1', ControlComponent.PREFIX],
        ['c1', ControlComponent.VALUE, 'a'],
        ['c1', ControlComponent.VALUE, 'b'],
        ['c1', ControlComponent.POSTFIX]
      ])
      const control = new Control(
        makeDraw({
          td: valuedTd,
          tableId: 't1',
          trIndex: 1,
          tdIndex: 2,
          cellSelection: {
            tableId: 't1',
            startTrIndex: 1,
            startTdIndex: 2,
            endTrIndex: 1,
            endTdIndex: 2
          }
        })
      )
      expect(control.isSinglePlaceholderCellAllSelected()).toBe(true)
    })

    it('空单元格返回 false', () => {
      const control = new Control(makeDraw({ td: null }))
      expect(control.isSinglePlaceholderCellAllSelected()).toBe(false)
    })
  })
})
