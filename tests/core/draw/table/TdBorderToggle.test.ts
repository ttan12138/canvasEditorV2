import { describe, expect, it } from 'vitest'
import { TableOperate } from '@/editor/core/draw/particle/table/TableOperate'
import { TableBorder, TdBorder } from '@/editor/dataset/enum/table/Table'
import { makeMockDraw } from '../mock'

const ALL_SIDES = [
  TdBorder.TOP,
  TdBorder.RIGHT,
  TdBorder.BOTTOM,
  TdBorder.LEFT
]

function makeTable(): any {
  const td = (colIndex: number, rowIndex: number): any => ({
    id: `td-${rowIndex}-${colIndex}`,
    value: [{ value: 'x' }],
    rowList: [{ height: 20 }],
    colspan: 1,
    rowspan: 1,
    colIndex,
    rowIndex,
    width: 100,
    height: 40
  })
  return {
    id: 't1',
    type: 'table',
    width: 200,
    height: 80,
    colgroup: [{ width: 100 }, { width: 100 }],
    trList: [
      { tdList: [td(0, 0), td(1, 0)] },
      { tdList: [td(0, 1), td(1, 1)] }
    ]
  }
}

function makeOperate(table: any, selectedTd: any) {
  const draw = makeMockDraw({
    scale: 1,
    table: {
      defaultBorderColor: '#000',
      defaultTrMinHeight: 40,
      defaultColMinWidth: 40,
      tdPadding: [0, 0, 0, 0]
    }
  }) as any
  const elements: any[] = [{ value: 'before' }, table, { value: 'after' }]
  draw.getElementList = () => elements
  draw.getOriginalElementList = () => elements
  draw.render = () => {}
  draw.getRange = () => ({
    getRange: () => ({ startIndex: 1, endIndex: 1 })
  })
  draw.getPosition = () => ({
    getPositionContext: () => ({
      isTable: true,
      index: 1,
      trIndex: selectedTd.rowIndex,
      tdIndex: selectedTd.colIndex
    }),
    getTableElementByContext: () => table
  })
  draw.getTableTool = () => ({})
  draw.getTableParticle = () => ({
    getRangeRowCol: () => [[selectedTd]]
  })
  return new TableOperate(draw)
}

describe('TableOperate 单元格边框开关', () => {
  it('默认全框表格：首次切换固化为单元格边框，并真正移除可见边', () => {
    const table = makeTable()
    const td00 = table.trList[0].tdList[0]
    const td10 = table.trList[1].tdList[0]
    const operate = makeOperate(table, td00)

    expect(operate.getEffectiveTdBorderTypes(td00, table)).toEqual(ALL_SIDES)

    operate.tableTdBorderType(TdBorder.BOTTOM)

    expect(table.borderType).toBe(TableBorder.EMPTY)
    expect(td00.borderTypes).not.toContain(TdBorder.BOTTOM)
    // 共享边由下方单元格绘制，必须同步移除对边
    expect(td10.borderTypes).not.toContain(TdBorder.TOP)
    expect(td00.borderTypes).toContain(TdBorder.RIGHT)

    operate.tableTdBorderType(TdBorder.BOTTOM)
    expect(td00.borderTypes).toContain(TdBorder.BOTTOM)
    expect(td10.borderTypes).toContain(TdBorder.TOP)
  })

  it('表格级无框线时单元格边框仍按显式数据切换', () => {
    const table = makeTable()
    table.borderType = TableBorder.EMPTY
    const td00 = table.trList[0].tdList[0]
    const operate = makeOperate(table, td00)

    expect(operate.getEffectiveTdBorderTypes(td00, table)).toEqual([])
    operate.tableTdBorderType(TdBorder.LEFT)
    expect(td00.borderTypes).toContain(TdBorder.LEFT)
    expect(operate.getEffectiveTdBorderTypes(td00, table)).toContain(
      TdBorder.LEFT
    )
  })
})
