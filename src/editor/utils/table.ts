import { IElement, IElementPosition } from '../interface/Element'
import { IColgroup } from '../interface/table/Colgroup'
import { ITd } from '../interface/table/Td'
import { ITr } from '../interface/table/Tr'
import { getIsEmbedTable } from './element'

export function getColgroupWidth(colgroup: IColgroup[]): number {
  return colgroup.reduce((pre, cur) => pre + cur.width, 0)
}

/** 水平边界判定容差（文档单位，≈0.5px），用于吸收浮点误差 */
export const TABLE_BOUNDARY_EPS = 0.5

/** 判断两个数值是否落在同一水平边界上 */
export function isSameXBoundary(
  a: number,
  b: number,
  eps: number = TABLE_BOUNDARY_EPS
): boolean {
  return Math.abs(a - b) <= eps
}

/**
 * 收集表格所有单元格的水平边界（含表格两端 0 与 tableWidth），去重升序。
 * 用于 1.3 网格重建：以所有行的单元格左右边界的并集作为新列边界。
 */
export function collectTableXBoundaries(
  trList: ITr[],
  tableWidth: number
): number[] {
  const values = new Set<number>()
  values.add(0)
  values.add(tableWidth)
  for (const tr of trList) {
    for (const td of tr.tdList) {
      if (td.x !== undefined) values.add(td.x)
      if (td.x !== undefined && td.width !== undefined) {
        values.add(td.x + td.width)
      }
    }
  }
  const sorted = [...values].sort((a, b) => a - b)
  const result: number[] = []
  for (const value of sorted) {
    if (!result.length || value - result[result.length - 1] > TABLE_BOUNDARY_EPS) {
      result.push(value)
    }
  }
  return result
}

/** 由边界数组推导 colgroup 列宽（相邻边界差值） */
export function boundariesToColgroup(boundaries: number[]): IColgroup[] {
  const colgroup: IColgroup[] = []
  for (let i = 0; i < boundaries.length - 1; i++) {
    colgroup.push({ width: boundaries[i + 1] - boundaries[i] })
  }
  return colgroup
}

/** 查找 value 在边界数组中最接近的下标 */
export function findBoundaryIndex(
  boundaries: number[],
  value: number
): number {
  let best = 0
  let min = Infinity
  for (let i = 0; i < boundaries.length; i++) {
    const diff = Math.abs(boundaries[i] - value)
    if (diff < min) {
      min = diff
      best = i
    }
  }
  return best
}

/** 边框 x1 在某一行两侧的相邻单元格集合 */
export interface IBorderNeighbors {
  tr: ITr
  /** 右边界位于 x1 的单元格（边框左侧） */
  leftTds: ITd[]
  /** 左边界位于 x1 的单元格（边框右侧） */
  rightTds: ITd[]
}

/**
 * 收集存在「单元格边框位于 x1」的行及其左右相邻单元格。
 * 边框位置 x1 由某单元格右边界决定；左单元格为右边界 == x1 的单元格，
 * 右单元格为左边界 == x1 的单元格。
 */
export function collectBorderNeighbors(
  trList: ITr[],
  x1: number
): IBorderNeighbors[] {
  const result: IBorderNeighbors[] = []
  for (const tr of trList) {
    const leftTds: ITd[] = []
    const rightTds: ITd[] = []
    for (const td of tr.tdList) {
      if (td.x === undefined || td.width === undefined) continue
      if (isSameXBoundary(td.x + td.width, x1)) leftTds.push(td)
      if (isSameXBoundary(td.x, x1)) rightTds.push(td)
    }
    if (leftTds.length || rightTds.length) {
      result.push({ tr, leftTds, rightTds })
    }
  }
  return result
}

/**
 * 计算边框 x1 的可移动范围（需求 1.1）：
 * lIndexes 为左侧单元格的左边界集合，rIndexes 为右侧单元格的右边界集合，
 * 范围为 [max(lIndexes) + minWidth, min(rIndexes) - minWidth]。
 * 无相邻单元格时返回空范围 [0, 0]。
 */
export function computeBorderMovableRange(
  neighbors: IBorderNeighbors[],
  minWidth: number
): [number, number] {
  let maxLeft = -Infinity
  let minRight = Infinity
  for (const n of neighbors) {
    for (const td of n.leftTds) {
      if (td.x !== undefined) maxLeft = Math.max(maxLeft, td.x)
    }
    for (const td of n.rightTds) {
      if (td.x !== undefined && td.width !== undefined) {
        minRight = Math.min(minRight, td.x + td.width)
      }
    }
  }
  if (!Number.isFinite(maxLeft) || !Number.isFinite(minRight)) {
    return [0, 0]
  }
  return [maxLeft + minWidth, minRight - minWidth]
}
// 表格可视顶部相对行顶的偏移：
// 独占行表格贴行顶；非独占行表格按行内盒子的垂直对齐度量定位
export function getTableTopOffset(
  element: IElement | undefined,
  position: IElementPosition
): number {
  return getIsEmbedTable(element)
    ? position.ascent - position.metrics.boundingBoxAscent
    : 0
}

// 表格可视原点（表格内浮动元素等相对坐标的基准）
export function getTableVisualLeftTop(
  element: IElement | undefined,
  position: IElementPosition
): [number, number] {
  const [x, y] = position.coordinate.leftTop
  return [x, y + getTableTopOffset(element, position)]
}

// 等比例压缩表格列宽至目标宽度内
// 触及最小宽度的列退出压缩，剩余列继续等比例分摊；
// 全部列到达下限仍超宽时保持原样（不再压缩）。结果幂等，可重复调用
export function shrinkColgroupToWidth(
  colgroup: IColgroup[],
  maxWidth: number,
  minWidth: number
) {
  let totalWidth = getColgroupWidth(colgroup)
  while (totalWidth > maxWidth) {
    // 仍可压缩的列（大于最小宽度）
    const activeCol = colgroup.filter(col => col.width > minWidth)
    // 全部列到达下限仍超宽则保持（不再压缩）
    if (!activeCol.length) return
    const activeTotalWidth = getColgroupWidth(activeCol)
    const targetActiveWidth = maxWidth - (totalWidth - activeTotalWidth)
    // 可压缩列全部置为下限也无法达到目标宽度时，直接置为下限
    if (targetActiveWidth <= 0) {
      activeCol.forEach(col => (col.width = minWidth))
      return
    }
    const ratio = targetActiveWidth / activeTotalWidth
    activeCol.forEach(col => {
      col.width = Math.max(minWidth, col.width * ratio)
    })
    const nextTotalWidth = getColgroupWidth(colgroup)
    // 无实际变化时退出，避免死循环
    if (nextTotalWidth >= totalWidth) return
    totalWidth = nextTotalWidth
  }
}

// 等比例缩放表格列宽至目标宽度（放大或缩小）
export function scaleColgroupToWidth(
  colgroup: IColgroup[],
  targetWidth: number
) {
  const totalWidth = getColgroupWidth(colgroup)
  if (!totalWidth || totalWidth === targetWidth) return
  const ratio = targetWidth / totalWidth
  for (let c = 0; c < colgroup.length; c++) {
    colgroup[c].width *= ratio
  }
}