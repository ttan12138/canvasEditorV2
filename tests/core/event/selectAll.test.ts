import { describe, expect, it, vi } from 'vitest'
import { CanvasEvent } from '@/editor/core/event/CanvasEvent'

describe('CanvasEvent.selectAll', () => {
  it('单占位符单元格内全选时使用普通文本选区，而不是整格选中', () => {
    const setRange = vi.fn()
    const setCellSelection = vi.fn()
    const render = vi.fn()
    const getSinglePlaceholderTdInfo = vi.fn(() => ({
      tableId: 't1',
      trIndex: 1,
      tdIndex: 2,
      startIndex: 0,
      endIndex: 4
    }))
    const getPositionContext = vi.fn(() => ({ isTable: true }))
    const tableSelectAll = vi.fn()
    const draw = {
      getPageContainer: () => document.createElement('div'),
      getPageList: () => [],
      getRange: () => ({ setRange, setCellSelection }),
      getPosition: () => ({ getPositionContext }),
      getControl: () => ({ getSinglePlaceholderTdInfo }),
      getTableOperate: () => ({ tableSelectAll }),
      render
    } as any
    const host = new CanvasEvent(draw)

    host.selectAll()

    // 只设置单元格内的文本选区，不传表格行列上下文，也不设置单元格级选中
    expect(setRange).toHaveBeenCalledTimes(1)
    expect(setRange).toHaveBeenCalledWith(0, 4)
    expect(setCellSelection).toHaveBeenCalledWith(null)
    expect(tableSelectAll).not.toHaveBeenCalled()
    expect(render).toHaveBeenCalledTimes(1)
  })
})
