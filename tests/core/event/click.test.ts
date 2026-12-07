import { describe, expect, it } from 'vitest'
import {
  getWordRangeByCursor,
  getWordRangeBySegmenter
} from '@/editor/core/event/handlers/click'

const makeHost = (cursorPosition: any, elementList: any[]) =>
  ({
    getDraw: () => ({
      getPosition: () => ({ getCursorPosition: () => cursorPosition }),
      getLetterReg: () => /[a-zA-Z]/,
      getElementList: () => elementList,
      getRange: () => ({
        getRangeParagraphInfo: () => ({
          startIndex: 0,
          elementList
        })
      }),
      getCursor: () => ({ getHitLineStartIndex: () => false })
    })
  }) as any

describe('双击扩选的越界保护', () => {
  it('游标索引超出当前元素列表时返回 null 而不是抛错', () => {
    const host = makeHost(
      { index: 8, value: 'a' },
      [{ value: 'a' }, { value: 'b' }, { value: 'c' }]
    )
    expect(() => getWordRangeByCursor(host)).not.toThrow()
    expect(getWordRangeByCursor(host)).toBeNull()
  })

  it('向上/向下扫描遇到空洞元素时停止扫描', () => {
    const host = makeHost(
      { index: 2, value: 'b' },
      [undefined, { value: 'a' }, { value: 'b' }, undefined, { value: 'c' }]
    )
    expect(() => getWordRangeByCursor(host)).not.toThrow()
    expect(getWordRangeByCursor(host)).toEqual({
      startIndex: 0,
      endIndex: 2
    })
  })

  it('段落元素列表含空洞时分词扩选不抛错', () => {
    const host = makeHost(
      { index: 1, value: 'a' },
      [undefined, { value: 'a' }]
    )
    expect(() => getWordRangeBySegmenter(host)).not.toThrow()
  })
})
