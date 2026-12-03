import { EditorMode } from '../../../dataset/enum/Editor'
import {
  ICurrentPosition,
  IPositionContext
} from '../../../interface/Position'
import { Draw } from '../../draw/Draw'
import { Position } from '../../position/Position'

export function isInCellSelectZone(
  evt: MouseEvent,
  draw: Draw,
  position: Position,
  positionResult: ICurrentPosition
): boolean {
  const { isTable, trIndex, tdIndex } = positionResult
  if (
    !isTable ||
    trIndex === undefined ||
    tdIndex === undefined ||
    draw.getMode() !== EditorMode.EDIT ||
    draw.isReadonly()
  ) {
    return false
  }
  const context: IPositionContext = {
    isTable: true,
    index: positionResult.index,
    trIndex,
    tdIndex,
    tdId: positionResult.tdId,
    trId: positionResult.trId,
    tableId: positionResult.tableId,
    tablePath: positionResult.tablePath
  }
  const elementList = draw.getOriginalElementList()
  const table = position.getTableElementByContext(elementList, context)
  const tablePosition = position.getTableElementPositionByContext(
    elementList,
    position.getOriginalPositionList(),
    context
  )
  const td = table?.trList?.[trIndex]?.tdList?.[tdIndex]
  if (td?.x === undefined || !tablePosition) return false
  const scale = draw.getOptions().scale || 1
  const cellLeftX = tablePosition.coordinate.leftTop[0] + td.x * scale
  const zone = (draw.getOptions().table.cellSelectZone ?? 5) * scale
  return evt.offsetX >= cellLeftX && evt.offsetX <= cellLeftX + zone
}

export function resetCellSelectCursor(draw: Draw) {
  const bodyCursor = document.body.style.cursor
  if (bodyCursor === 'col-resize' || bodyCursor === 'row-resize') return
  if (draw.getPainterStyle()) return
  if (draw.getPage().style.cursor === 'cell') {
    draw.setMouseCursor('text')
  }
}

export function updateCellSelectCursor(
  evt: MouseEvent,
  draw: Draw,
  isSelecting = false
) {
  const bodyCursor = document.body.style.cursor
  if (bodyCursor === 'col-resize' || bodyCursor === 'row-resize') return
  if (draw.getPainterStyle()) return
  const target = evt.target as HTMLDivElement | null
  const pageIndex = target?.dataset?.index
  if (pageIndex) draw.setPageNo(Number(pageIndex))
  const position = draw.getPosition()
  const positionResult = position.getPositionByXY({
    x: evt.offsetX,
    y: evt.offsetY
  })
  const inZone =
    !isSelecting &&
    ~positionResult.index &&
    isInCellSelectZone(evt, draw, position, positionResult)
  if (inZone) {
    draw.setMouseCursor('cell')
  } else if (draw.getPage().style.cursor === 'cell') {
    draw.setMouseCursor('text')
  }
}
