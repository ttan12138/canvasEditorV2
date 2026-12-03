import { describe, it, expect } from 'vitest'
import { Draw } from '@/editor/core/draw/Draw'
import { EventBus } from '@/editor/core/event/eventbus/EventBus'
import { Listener } from '@/editor/core/listener/Listener'
import { Override } from '@/editor/core/override/Override'
import { mergeOption } from '@/editor/utils/option'
import { formatElementList } from '@/editor/utils/element'
import { ElementType } from '@/editor/dataset/enum/Element'
import { IElement } from '@/editor/interface/Element'

const PAGE_OPTION = {
  width: 794,
  height: 1123,
  margins: [100, 120, 100, 120] as [number, number, number, number],
  header: { disabled: true },
  footer: { disabled: true }
}

function renderTable(table: IElement): Draw {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const options = mergeOption(PAGE_OPTION)
  const main = [table]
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
  return draw
}

const getTable = (draw: Draw) =>
  draw.getOriginalElementList().find(el => el.type === ElementType.TABLE)!

const cell = (rowspan = 1, colspan = 1): any => ({
  rowspan,
  colspan,
  value: [{ value: '\n' }]
})

describe('表格列边框联动调整（colgroup 联动 + 单元格级）', () => {
  it('colgroup 联动：拖动内部边框仅影响存在该边框的行，跨列单元格保持宽度', () => {
    const table = {
      type: ElementType.TABLE,
      value: '',
      colgroup: [{ width: 50 }, { width: 50 }],
      trList: [
        { height: 30, tdList: [cell(), cell()] },
        { height: 30, tdList: [cell(1, 2)] }
      ]
    } as IElement
    const draw = renderTable(table)
    const element = getTable(draw)

    draw.getTableOperate().resizeTableColumn(element, 50, 70, false)

    expect(element.colgroup!.map(c => c.width)).toEqual([70, 30])
    expect(element.trList![0].tdList.map(td => td.colspan)).toEqual([1, 1])
    expect(element.trList![1].tdList).toHaveLength(1)
    expect(element.trList![1].tdList[0].colspan).toBe(2)

    draw.destroy()
  })

  it('colgroup 联动：超出可移动范围时被夹取（左列不小于最小列宽）', () => {
    const table = {
      type: ElementType.TABLE,
      value: '',
      colgroup: [{ width: 50 }, { width: 50 }],
      trList: [{ height: 30, tdList: [cell(), cell()] }]
    } as IElement
    const draw = renderTable(table)
    const element = getTable(draw)

    draw.getTableOperate().resizeTableColumn(element, 50, 5, false)

    expect(element.colgroup!.map(c => c.width)).toEqual([20, 80])

    draw.destroy()
  })

  it('单元格级共享边界：拖动选中单元格左边缘，两侧共享边界移动、不产生空白', () => {
    const table = {
      type: ElementType.TABLE,
      value: '',
      colgroup: [{ width: 50 }, { width: 50 }],
      trList: [{ height: 30, tdList: [cell(), cell()] }]
    } as IElement
    const draw = renderTable(table)
    const element = getTable(draw)

    // 选中第 1 行第 2 列（索引 1，单元格 B）
    draw.getRange().setCellSelection({
      tableId: element.id!,
      startTrIndex: 0,
      startTdIndex: 1,
      endTrIndex: 0,
      endTdIndex: 1
    })

    // 拖动 B 的左边缘 50 -> 70（共享边界：A 变宽、B 变窄，无空白）
    draw.getTableOperate().resizeTableColumn(element, 50, 70, true)

    expect(element.colgroup!.map(c => c.width)).toEqual([70, 30])
    expect(element.trList![0].tdList).toHaveLength(2)

    draw.destroy()
  })

  it('重建网格：空洞处补占位单元格且保持每行连续', () => {
    const table = {
      type: ElementType.TABLE,
      value: '',
      colgroup: [{ width: 50 }, { width: 50 }],
      trList: [{ height: 30, tdList: [cell(), cell()] }]
    } as IElement
    const draw = renderTable(table)
    const element = getTable(draw)

    const b = element.trList![0].tdList[1]
    b.x = 70
    b.width = 30
    draw.getTableOperate().rebuildTableGrid(element)

    expect(element.colgroup!.map(c => c.width)).toEqual([50, 20, 30])
    expect(element.trList![0].tdList).toHaveLength(3)

    draw.destroy()
  })
})

describe('表格单元格级调整（合并行单元格 rowspan 场景）', () => {
  // 结构：4 列；行0 = [1(rowspan2), 2, 3]；行1 = [4, 5, 6]；行2 = [7, 8, 9]
  const buildTable = (): IElement =>
    ({
      type: ElementType.TABLE,
      value: '',
      colgroup: [
        { width: 50 },
        { width: 50 },
        { width: 50 },
        { width: 50 }
      ],
      trList: [
        { height: 30, tdList: [cell(2, 1), cell(), cell()] },
        { height: 30, tdList: [cell(), cell(), cell()] },
        { height: 30, tdList: [cell(), cell(), cell()] }
      ]
    }) as IElement

  it('问题1/2：拖动选中单元格5右边界，仅影响选中行，9 不动且 5/6 共享边界', () => {
    const draw = renderTable(buildTable())
    const element = getTable(draw)

    // 选中 4、5（行1 第0、1 个单元格）
    draw.getRange().setCellSelection({
      tableId: element.id!,
      startTrIndex: 1,
      startTdIndex: 0,
      endTrIndex: 1,
      endTdIndex: 1
    })

    const td5 = element.trList![1].tdList[1]
    const td6 = element.trList![1].tdList[2]
    const td9 = element.trList![2].tdList[2]
    const x1 = td5.x! + td5.width!
    const td9RightBefore = td9.x! + td9.width!
    const td6LeftBefore = td6.x!

    // 5 右边界向左移动 20
    draw.getTableOperate().resizeTableColumn(element, x1, x1 - 20, true)

    // 9 的右边界不变
    expect(td9.x! + td9.width!).toBeCloseTo(td9RightBefore)
    // 5/6 共享边界：6 的左边界等于 5 的新右边界，不产生空白
    const td5After = element.trList![1].tdList[1]
    const td6After = element.trList![1].tdList[2]
    expect(td6After.x!).toBeCloseTo(td5After.x! + td5After.width!)
    // 6 的左边界整体左移（跟随共享边界）
    expect(td6After.x!).toBeLessThan(td6LeftBefore)
    // 行1 仍为 3 个单元格（无新增空白单元格）
    expect(element.trList![1].tdList).toHaveLength(3)

    draw.destroy()
  })

  it('问题3：拖动选中单元格4左边界，一侧为未选中合并行单元格时应无效', () => {
    const draw = renderTable(buildTable())
    const element = getTable(draw)

    // 选中 4、5
    draw.getRange().setCellSelection({
      tableId: element.id!,
      startTrIndex: 1,
      startTdIndex: 0,
      endTrIndex: 1,
      endTdIndex: 1
    })

    const colgroupBefore = element.colgroup!.map(c => c.width)
    const td4 = element.trList![1].tdList[0]
    const x1 = td4.x! // 4 的左边界，与合并单元格 1 的右边界重合

    // 向右拖动 20，应无效（1 为 rowspan 合并单元格且未选中）
    draw.getTableOperate().resizeTableColumn(element, x1, x1 + 20, true)

    // 表格结构不变
    expect(element.colgroup!.map(c => c.width)).toEqual(colgroupBefore)
    expect(element.trList![1].tdList).toHaveLength(3)

    draw.destroy()
  })

  it('合并单元格边全部选中时允许调整宽度', () => {
    const draw = renderTable(buildTable())
    const element = getTable(draw)

    // 选中合并单元格 1 与行1的单元格 4：x=50 边界在两行都被选中
    draw.getRange().setCellSelection({
      tableId: element.id!,
      startTrIndex: 0,
      startTdIndex: 0,
      endTrIndex: 1,
      endTdIndex: 0
    })

    const merged = element.trList![0].tdList[0]
    const x1 = merged.x! + merged.width!
    const mergedWidthBefore = merged.width!

    draw.getTableOperate().resizeTableColumn(element, x1, x1 + 20, true)

    expect(element.trList![0].tdList[0].width!).toBeCloseTo(
      mergedWidthBefore + 20
    )
    expect(element.trList![1].tdList[0].x!).toBeCloseTo(x1 + 20)

    draw.destroy()
  })

  it('合并单元格边仅有部分行选中时仍禁止调整宽度', () => {
    const draw = renderTable(buildTable())
    const element = getTable(draw)

    // 仅选中行0，合并单元格 1 跨行1的那一段边未被选中
    draw.getRange().setCellSelection({
      tableId: element.id!,
      startTrIndex: 0,
      startTdIndex: 0,
      endTrIndex: 0,
      endTdIndex: 1
    })

    const colgroupBefore = element.colgroup!.map(c => c.width)
    const merged = element.trList![0].tdList[0]
    const x1 = merged.x! + merged.width!

    draw.getTableOperate().resizeTableColumn(element, x1, x1 + 20, true)

    expect(element.colgroup!.map(c => c.width)).toEqual(colgroupBefore)
    expect(element.trList![0].tdList[0].width!).toBeCloseTo(merged.width!)

    draw.destroy()
  })
})
