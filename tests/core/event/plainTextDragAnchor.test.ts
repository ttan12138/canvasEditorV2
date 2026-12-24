import { describe, expect, it } from 'vitest'
import { resolvePlainTextDragAnchor } from '@/editor/core/event/handlers/mousedown'
import type { IElementPosition } from '@/editor/interface/Element'

function makeCursor(index: number, leftX: number, rightX: number) {
  return {
    index,
    value: 'C',
    pageNo: 0,
    rowIndex: 0,
    rowNo: 0,
    ascent: 0,
    lineHeight: 20,
    left: leftX,
    metrics: {} as any,
    isFirstLetter: false,
    isLastLetter: false,
    coordinate: {
      leftTop: [leftX, 10],
      leftBottom: [leftX, 30],
      rightTop: [rightX, 10],
      rightBottom: [rightX, 30]
    }
  } as IElementPosition
}

function makePointer(x: number, y = 20) {
  return { x, y, pageNo: 0, page: {} as any }
}

describe('resolvePlainTextDragAnchor', () => {
  const cursor = makeCursor(3, 30, 38)

  it('贴近当前光标右缘时沿用已有光标索引', () => {
    expect(resolvePlainTextDragAnchor(2, cursor, makePointer(36), true)).toBe(3)
  })

  it('明显点在字符左侧时保持命中索引', () => {
    expect(resolvePlainTextDragAnchor(2, cursor, makePointer(20), true)).toBe(2)
  })

  it('不在同一行时保持命中索引', () => {
    expect(resolvePlainTextDragAnchor(2, cursor, makePointer(36, 100), true)).toBe(2)
  })

  it('非普通文本场景不修正锚点', () => {
    expect(resolvePlainTextDragAnchor(2, cursor, makePointer(36), false)).toBe(2)
  })

  it('命中索引与光标一致时保持不变', () => {
    expect(resolvePlainTextDragAnchor(3, cursor, makePointer(36), true)).toBe(3)
  })

  it('按下点落在光标所在中文字符左半边时沿用光标，不多选左侧字符', () => {
    const wideCursor = makeCursor(4, 108, 124)
    expect(resolvePlainTextDragAnchor(3, wideCursor, makePointer(114), true)).toBe(4)
  })

  it('按下点落在前一字符右半边时保持命中索引', () => {
    const wideCursor = makeCursor(4, 108, 124)
    expect(resolvePlainTextDragAnchor(3, wideCursor, makePointer(100), true)).toBe(3)
  })
})
