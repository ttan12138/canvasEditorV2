import { describe, expect, it } from 'vitest'
import {
  boundariesToColgroup,
  collectBorderNeighbors,
  collectTableXBoundaries,
  computeBorderMovableRange,
  findBoundaryIndex,
  getColgroupWidth,
  shrinkColgroupToWidth,
  scaleColgroupToWidth
} from '@/editor/utils/table'
import type { IColgroup } from '@/editor/interface/table/Colgroup'
import type { ITr } from '@/editor/interface/table/Tr'

/** 构造带 x/width 的单元格（供边界/联动纯函数测试） */
const td = (x: number, width: number) => ({ x, width, colspan: 1, rowspan: 1, value: [] })

const makeColgroup = (widths: number[]): IColgroup[] =>
  widths.map(width => ({ width }))

describe('utils/table 列宽计算', () => {
  describe('getColgroupWidth', () => {
    it('汇总列宽', () => {
      expect(getColgroupWidth(makeColgroup([100, 200, 300]))).toBe(600)
    })
    it('空列组返回 0', () => {
      expect(getColgroupWidth([])).toBe(0)
    })
  })

  describe('scaleColgroupToWidth', () => {
    it('等比例放大', () => {
      const colgroup = makeColgroup([100, 100])
      scaleColgroupToWidth(colgroup, 400)
      expect(colgroup.map(c => c.width)).toEqual([200, 200])
    })

    it('等比例缩小', () => {
      const colgroup = makeColgroup([100, 100])
      scaleColgroupToWidth(colgroup, 100)
      expect(colgroup.map(c => c.width)).toEqual([50, 50])
    })

    it('目标宽度与当前相同则不处理', () => {
      const colgroup = makeColgroup([100, 100])
      scaleColgroupToWidth(colgroup, 200)
      expect(colgroup.map(c => c.width)).toEqual([100, 100])
    })

    it('总宽为 0 时不处理', () => {
      const colgroup = makeColgroup([0, 0])
      scaleColgroupToWidth(colgroup, 100)
      expect(colgroup.map(c => c.width)).toEqual([0, 0])
    })
  })

  describe('shrinkColgroupToWidth', () => {
    it('超宽时按比例压缩到目标宽度', () => {
      const colgroup = makeColgroup([200, 200, 200]) // 600
      shrinkColgroupToWidth(colgroup, 300, 50)
      expect(getColgroupWidth(colgroup)).toBeCloseTo(300, 5)
      // 各列等比压缩
      expect(colgroup.every(c => c.width >= 50)).toBe(true)
    })

    it('已在目标宽度内则不压缩', () => {
      const colgroup = makeColgroup([100, 100])
      shrinkColgroupToWidth(colgroup, 300, 50)
      expect(colgroup.map(c => c.width)).toEqual([100, 100])
    })

    it('全部列触及最小宽度仍超宽时保持原样', () => {
      const colgroup = makeColgroup([100, 100]) // 200，均>50
      // 目标远小于可压缩下限总和(100)，应直接置为下限或保持
      shrinkColgroupToWidth(colgroup, 10, 50)
      expect(getColgroupWidth(colgroup)).toBeGreaterThanOrEqual(100)
    })

    it('幂等：重复调用结果一致', () => {
      const colgroup = makeColgroup([200, 200, 200])
      shrinkColgroupToWidth(colgroup, 300, 50)
      const first = colgroup.map(c => c.width)
      shrinkColgroupToWidth(colgroup, 300, 50)
      expect(colgroup.map(c => c.width)).toEqual(first)
    })
  })

  describe('collectTableXBoundaries', () => {
    it('收集所有单元格水平边界并去重升序（含表格两端）', () => {
      const trList: ITr[] = [
        { height: 10, tdList: [td(0, 50), td(50, 50)] },
        { height: 10, tdList: [td(0, 100)] }
      ]
      expect(collectTableXBoundaries(trList, 100)).toEqual([0, 50, 100])
    })

    it('含空洞时边界并集包含额外列边界', () => {
      const trList: ITr[] = [
        { height: 10, tdList: [td(0, 50), td(70, 30)] }
      ]
      expect(collectTableXBoundaries(trList, 100)).toEqual([0, 50, 70, 100])
    })
  })

  describe('boundariesToColgroup / findBoundaryIndex', () => {
    it('由边界数组推导 colgroup 列宽', () => {
      expect(boundariesToColgroup([0, 50, 70, 100])).toEqual([
        { width: 50 },
        { width: 20 },
        { width: 30 }
      ])
    })

    it('查找最接近边界下标', () => {
      const boundaries = [0, 50, 70, 100]
      expect(findBoundaryIndex(boundaries, 0)).toBe(0)
      expect(findBoundaryIndex(boundaries, 55)).toBe(1)
      expect(findBoundaryIndex(boundaries, 100)).toBe(3)
    })
  })

  describe('collectBorderNeighbors / computeBorderMovableRange', () => {
    it('仅收集存在边框位于 x1 的行', () => {
      // 行0在 x=50 有边框，行1被跨列合并（0-100）无边框
      const trList: ITr[] = [
        { height: 10, tdList: [td(0, 50), td(50, 50)] },
        { height: 10, tdList: [td(0, 100)] }
      ]
      const neighbors = collectBorderNeighbors(trList, 50)
      expect(neighbors).toHaveLength(1)
      expect(neighbors[0].leftTds).toHaveLength(1)
      expect(neighbors[0].rightTds).toHaveLength(1)
      expect(neighbors[0].leftTds[0].x).toBe(0)
      expect(neighbors[0].rightTds[0].x).toBe(50)
    })

    it('可移动范围为 [max(left.x)+minWidth, min(right.right)-minWidth]', () => {
      const trList: ITr[] = [
        { height: 10, tdList: [td(0, 50), td(50, 50)] },
        { height: 10, tdList: [td(0, 100)] }
      ]
      const neighbors = collectBorderNeighbors(trList, 50)
      expect(computeBorderMovableRange(neighbors, 20)).toEqual([20, 80])
    })

    it('无相邻单元格时返回空范围', () => {
      expect(computeBorderMovableRange([], 20)).toEqual([0, 0])
    })
  })
})
