import { writeElementList } from '../../../utils/clipboard'
import { CanvasEvent } from '../CanvasEvent'

export async function cut(host: CanvasEvent) {
  const draw = host.getDraw()
  const rangeManager = draw.getRange()
  const { startIndex, endIndex, isCrossRowCol } = rangeManager.getRange()
  if (!~startIndex && !~endIndex) return
  // 仅选择时有效：光标闭合且非跨行列选区时不剪切
  if (!isCrossRowCol && startIndex === endIndex) return
  if (draw.isReadonly() || !rangeManager.getIsCanInput()) return
  if (draw.getControl().isSinglePlaceholderCellAllSelected()) return

  const elementList = draw.getElementList()
  const start = startIndex
  const end = endIndex
  const options = draw.getOptions()
  // 写入粘贴板
  await writeElementList(elementList.slice(start + 1, end + 1), options)
  const control = draw.getControl()
  let curIndex: number
  if (control.getActiveControl() && control.getIsRangeWithinControl()) {
    curIndex = control.cut()
    control.emitControlContentChange()
  } else {
    draw.deleteElementList(elementList, start + 1, end - start)
    curIndex = start
  }
  rangeManager.setRange(curIndex, curIndex)
  draw.render({ curIndex })
}
