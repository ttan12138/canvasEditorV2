import { describe, expect, it, vi } from 'vitest'
import { CanvasEvent } from '@/editor/core/event/CanvasEvent'

describe('CanvasEvent.selectAll', () => {
  it('单占位符单元格内全选时只选中文字内容，不包含控件结构标记', () => {
    const setRange = vi.fn()
    const setCellSelection = vi.fn()
    const render = vi.fn()
    const getSinglePlaceholderTdInfo = vi.fn(() => ({
      tableId: 't1',
      trIndex: 1,
      tdIndex: 2,
      startIndex: 0,
      endIndex: 4,
      contentStartIndex: 0,
      contentEndIndex: 3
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

    // 只选中 VALUE/PLACEHOLDER 文字（0~3），POSTFIX（4）不进选区；
    // 不传表格行列上下文，也不设置单元格级选中
    expect(setRange).toHaveBeenCalledTimes(1)
    expect(setRange).toHaveBeenCalledWith(0, 3)
    expect(setCellSelection).toHaveBeenCalledWith(null)
    expect(tableSelectAll).not.toHaveBeenCalled()
    expect(render).toHaveBeenCalledTimes(1)
  })

  it('旧调用方未提供 content 索引时回退到整格选区', () => {
    const setRange = vi.fn()
    const host = new CanvasEvent({
      getPageContainer: () => document.createElement('div'),
      getPageList: () => [],
      getRange: () => ({ setRange, setCellSelection: vi.fn() }),
      getPosition: () => ({ getPositionContext: () => ({ isTable: true }) }),
      getControl: () => ({
        getSinglePlaceholderTdInfo: () => ({
          startIndex: 0,
          endIndex: 2
        })
      }),
      getTableOperate: () => ({ tableSelectAll: vi.fn() }),
      render: vi.fn()
    } as any)

    host.selectAll()

    expect(setRange).toHaveBeenCalledWith(0, 2)
  })
})
