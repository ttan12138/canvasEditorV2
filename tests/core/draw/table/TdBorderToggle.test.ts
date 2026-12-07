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

function makeTable(rowCount = 2, colCount = 2): any {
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
    width: 100 * colCount,
    height: 40 * rowCount,
    colgroup: Array.from({ length: colCount }, () => ({ width: 100 })),
    trList: Array.from({ length: rowCount }, (_, rowIndex) => ({
      tdList: Array.from({ length: colCount }, (_, colIndex) =>
        td(colIndex, rowIndex)
      )
    }))
  }
}

function makeOperate(
  table: any,
  selectedTd: any,
  options: { cellSelection?: any; range?: any } = {}
) {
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
    getRange: () => options.range ?? { startIndex: 1, endIndex: 1 },
    getCellSelection: () => options.cellSelection ?? null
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

  it('表格级边框预设后切单元格边框，表格级线不再覆盖实际渲染', () => {
    const table = makeTable()
    table.borderType = TableBorder.INTERNAL
    const td00 = table.trList[0].tdList[0]
    const td10 = table.trList[1].tdList[0]
    const operate = makeOperate(table, td00)

    operate.tableBorderType(TableBorder.ALL)
    expect(table.borderType).toBe(TableBorder.ALL)
    expect(td00.borderTypes).toBeUndefined()

    operate.tableTdBorderType(TdBorder.BOTTOM)
    expect(table.borderType).toBe(TableBorder.EMPTY)
    expect(td00.borderTypes).not.toContain(TdBorder.BOTTOM)
    expect(td10.borderTypes).not.toContain(TdBorder.TOP)
  })

  it('合并单元格的一条共享边同步全部相邻单元格', () => {
    const td = (
      id: string,
      colIndex: number,
      rowIndex: number,
      rowspan: number
    ): any => ({
      id,
      value: [{ value: 'x' }],
      rowList: Array.from({ length: rowspan }, () => ({ height: 20 })),
      colspan: 1,
      rowspan,
      colIndex,
      rowIndex,
      width: 100,
      height: 40 * rowspan
    })
    const table: any = {
      id: 't-rowspan',
      type: 'table',
      width: 200,
      height: 80,
      colgroup: [{ width: 100 }, { width: 100 }],
      trList: [
        { tdList: [td('a', 0, 0, 2), td('b', 1, 0, 1)] },
        { tdList: [td('c', 1, 1, 1)] }
      ]
    }
    const a = table.trList[0].tdList[0]
    const b = table.trList[0].tdList[1]
    const c = table.trList[1].tdList[0]
    const operate = makeOperate(table, a)

    operate.tableTdBorderType(TdBorder.RIGHT)

    expect(a.borderTypes).not.toContain(TdBorder.RIGHT)
    expect(b.borderTypes).not.toContain(TdBorder.LEFT)
    expect(c.borderTypes).not.toContain(TdBorder.LEFT)
  })
})

describe('表格级边框按选区应用', () => {
  const select = (startTrIndex: number, startTdIndex: number, endTrIndex: number, endTdIndex: number) => ({
    tableId: 't1',
    startTrIndex,
    startTdIndex,
    endTrIndex,
    endTdIndex
  })
  const cell = (table: any, row: number, col: number) =>
    table.trList[row].tdList[col]

  it('外侧框线只绘制选区外边界，选区外单元格保持原边框', () => {
    const table = makeTable(3, 3)
    const operate = makeOperate(table, cell(table, 0, 0), {
      cellSelection: select(0, 0, 1, 1)
    })

    operate.tableBorderType(TableBorder.EXTERNAL)

    expect(table.borderType).toBe(TableBorder.EMPTY)
    expect(cell(table, 0, 0).borderTypes).toEqual([
      TdBorder.TOP,
      TdBorder.LEFT
    ])
    expect(cell(table, 1, 0).borderTypes).toEqual([
      TdBorder.BOTTOM,
      TdBorder.LEFT
    ])
    expect(cell(table, 0, 1).borderTypes).toEqual([
      TdBorder.TOP,
      TdBorder.RIGHT
    ])
    expect(cell(table, 1, 1).borderTypes).toEqual([
      TdBorder.RIGHT,
      TdBorder.BOTTOM
    ])
    expect(cell(table, 2, 2).borderTypes).toEqual(ALL_SIDES)
  })

  it('内侧框线只绘制选区内部共享边', () => {
    const table = makeTable(3, 3)
    const operate = makeOperate(table, cell(table, 0, 0), {
      cellSelection: select(0, 0, 1, 1)
    })

    operate.tableBorderType(TableBorder.INTERNAL)

    expect(cell(table, 0, 0).borderTypes).toEqual([
      TdBorder.RIGHT,
      TdBorder.BOTTOM
    ])
    expect(cell(table, 1, 1).borderTypes).toEqual([
      TdBorder.TOP,
      TdBorder.LEFT
    ])
    // 选区外相邻单元格在共享边上的对边需同步移除，否则残留线条
    expect(cell(table, 0, 2).borderTypes).not.toContain(TdBorder.LEFT)
  })

  it('虚框线只把选区单元格标为虚线', () => {
    const table = makeTable(2, 2)
    const operate = makeOperate(table, cell(table, 0, 0), {
      cellSelection: select(0, 0, 0, 0)
    })

    operate.tableBorderType(TableBorder.DASH)

    expect(table.borderType).toBe(TableBorder.EMPTY)
    expect(cell(table, 0, 0).borderTypes).toEqual(ALL_SIDES)
    expect(cell(table, 0, 0).borderDash).toBe(true)
    expect(cell(table, 0, 1).borderDash).toBe(false)
  })

  it('无框线只移除选区边框并同步选区外共享边', () => {
    const table = makeTable(2, 2)
    const operate = makeOperate(table, cell(table, 0, 0), {
      cellSelection: select(0, 0, 0, 0)
    })

    operate.tableBorderType(TableBorder.EMPTY)

    expect(cell(table, 0, 0).borderTypes).toEqual([])
    expect(cell(table, 0, 1).borderTypes).not.toContain(TdBorder.LEFT)
    expect(cell(table, 1, 0).borderTypes).not.toContain(TdBorder.TOP)
  })

  it('无选区时表格级边框仍作用于整张表', () => {
    const table = makeTable()
    const operate = makeOperate(table, cell(table, 0, 0))

    operate.tableBorderType(TableBorder.DASH)

    expect(table.borderType).toBe(TableBorder.DASH)
    expect(cell(table, 0, 0).borderTypes).toBeUndefined()
    expect(cell(table, 0, 0).borderDash).toBeUndefined()
  })
})
