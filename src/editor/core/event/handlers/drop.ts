import { IOverrideResult } from '../../override/Override'
import { CanvasEvent } from '../CanvasEvent'
import { isDragTargetEditable } from './dragEditability'
import { pasteImage } from './paste'

export function drop(evt: DragEvent, host: CanvasEvent) {
  const draw = host.getDraw()
  // 自定义拖放事件
  const { drop } = draw.getOverride()
  if (drop) {
    const overrideResult = drop(evt)
    // 默认阻止默认事件
    if ((<IOverrideResult>overrideResult)?.preventDefault !== false) return
  }
  evt.preventDefault()
  // 外部拖放落点必须是可编辑区域（dragover 已将光标定位到落点）
  if (!isDragTargetEditable(draw)) return
  const data = evt.dataTransfer?.getData('text')
  if (data) {
    host.input(data)
  } else {
    const files = evt.dataTransfer?.files
    if (!files) return
    for (let i = 0; i < files.length; i++) {
      const file = files[i]
      if (file.type.startsWith('image')) {
        pasteImage(host, file)
      }
    }
  }
}
