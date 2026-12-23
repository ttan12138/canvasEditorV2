import { ZERO } from '../../../dataset/constant/Common'
import { VIRTUAL_ELEMENT_TYPE } from '../../../dataset/constant/Element'
import { ElementType } from '../../../dataset/enum/Element'
import { IElement } from '../../../interface/Element'
import { IPasteOption } from '../../../interface/Event'
import {
  getClipboardApi,
  getClipboardData,
  getIsClipboardContainFile,
  readSystemClipboard,
  readSystemClipboardText,
  removeClipboardData
} from '../../../utils/clipboard'
import {
  formatElementContext,
  getElementListByHTML,
  visitElementTree
} from '../../../utils/element'
import { CanvasEvent } from '../CanvasEvent'
import { IOverrideResult } from '../../override/Override'
import { normalizeLineBreak } from '../../../utils'
import { applyPlaceholderPasteStyle } from '../../../utils/placeholderStyleSync'

/** 从粘贴内容中剔除图片元素（含虚拟元素 valueList 内嵌图片） */
function removeImageElement(elementList: IElement[]): IElement[] {
  const result: IElement[] = []
  for (const element of elementList) {
    if (element.type === ElementType.IMAGE) continue
    if (element.valueList?.length) {
      const children = removeImageElement(element.valueList)
      if (children.length) {
        result.push({ ...element, valueList: children })
      }
      continue
    }
    result.push(element)
  }
  return result
}

export function pasteElement(host: CanvasEvent, elementList: IElement[]) {
  const draw = host.getDraw()
  if (
    draw.isReadonly() ||
    draw.isDisabled() ||
    draw.getControl().getIsDisabledPasteControl() ||
    draw.getControl().isSinglePlaceholderCellAllSelected?.()
  ) {
    return
  }
  // 占位符内容未开启图片粘贴时，从粘贴内容中剔除图片（HTML/内部剪贴板）
  if (draw.getControl().getIsImagePasteDisabled?.()) {
    const filtered = removeImageElement(elementList)
    elementList.splice(0, elementList.length, ...filtered)
    if (!elementList.length) return
  }
  const rangeManager = draw.getRange()
  const { startIndex } = rangeManager.getRange()
  const originalElementList = draw.getElementList()
  // 全选粘贴无需格式化上下文
  if (~startIndex && !rangeManager.getIsSelectAll()) {
    // 如果是复制到虚拟元素里，则粘贴列表的虚拟元素需扁平化处理，避免产生新的虚拟元素
    const anchorElement = originalElementList[startIndex]
    if (anchorElement?.titleId || anchorElement?.listId) {
      let start = 0
      while (start < elementList.length) {
        const pasteElement = elementList[start]
        if (anchorElement.titleId && /^\n/.test(pasteElement.value)) {
          break
        }
        if (VIRTUAL_ELEMENT_TYPE.includes(pasteElement.type!)) {
          elementList.splice(start, 1)
          if (pasteElement.valueList) {
            for (let v = 0; v < pasteElement.valueList.length; v++) {
              const element = pasteElement.valueList[v]
              if (element.value === ZERO || element.value === '\n') {
                continue
              }
              elementList.splice(start, 0, element)
              start++
            }
          }
          start--
        }
        start++
      }
    }
    formatElementContext(originalElementList, elementList, startIndex, {
      isBreakWhenWrap: true,
      editorOptions: draw.getOptions()
    })
    applyPlaceholderPasteStyle(
      draw.getOptions().placeholderStyleSync,
      originalElementList,
      startIndex,
      elementList
    )
  }
  // 粘贴是一次新的插入操作，不继承来源元素的留痕作者和时间
  visitElementTree(elementList, element => {
    delete element.trace
  })
  draw.insertElementList(elementList)
}

export function pasteHTML(host: CanvasEvent, htmlText: string) {
  const draw = host.getDraw()
  if (draw.isReadonly() || draw.isDisabled()) return
  const elementList = getElementListByHTML(htmlText, {
    innerWidth: draw.getOriginalInnerWidth()
  })
  pasteElement(host, elementList)
}

export function pasteImage(host: CanvasEvent, file: File | Blob) {
  const draw = host.getDraw()
  if (
    draw.isReadonly() ||
    draw.isDisabled() ||
    draw.getControl().isSinglePlaceholderCellAllSelected?.() ||
    draw.getControl().getIsImagePasteDisabled?.()
  ) {
    return
  }
  // 自定义粘贴图片事件
  const { pasteImage: overridePasteImage } = draw.getOverride()
  if (overridePasteImage) {
    const overrideResult = overridePasteImage(file)
    if ((<IOverrideResult>overrideResult)?.preventDefault !== false) return
  }
  const rangeManager = draw.getRange()
  const { startIndex } = rangeManager.getRange()
  const elementList = draw.getElementList()
  // 创建文件读取器
  const fileReader = new FileReader()
  fileReader.readAsDataURL(file)
  fileReader.onload = () => {
    // 计算宽高
    const image = new Image()
    const value = fileReader.result as string
    image.src = value
    image.onload = () => {
      const imageElement: IElement = {
        value,
        type: ElementType.IMAGE,
        width: image.width,
        height: image.height
      }
      if (~startIndex) {
        formatElementContext(elementList, [imageElement], startIndex, {
          editorOptions: draw.getOptions()
        })
      }
      draw.insertElementList([imageElement])
    }
  }
}

export function pasteByEvent(host: CanvasEvent, evt: ClipboardEvent) {
  const draw = host.getDraw()
  if (draw.isReadonly() || draw.isDisabled()) return
  const isAllSelected = draw
    .getControl()
    .isSinglePlaceholderCellObjectSelected()
  console.log(
    '[pasteDebug] event ' +
      JSON.stringify({
        isAllSelected,
        hasClipboardData: !!evt.clipboardData
      })
  )
  if (isAllSelected) {
    console.log('[pasteDebug] blocked ' + JSON.stringify({ from: 'event' }))
    evt.preventDefault()
    return
  }
  const clipboardData = evt.clipboardData
  if (!clipboardData) return
  // 自定义粘贴事件
  const { paste } = draw.getOverride()
  if (paste) {
    const overrideResult = paste(evt)
    // 默认阻止默认事件
    if ((<IOverrideResult>overrideResult)?.preventDefault !== false) return
  }
  // 优先读取编辑器内部粘贴板数据（粘贴板不包含文件时）
  if (!getIsClipboardContainFile(clipboardData)) {
    const clipboardText = clipboardData.getData('text')
    const editorClipboardData = getClipboardData()
    // 不同系统间默认换行符不同 windows:\r\n mac:\n
    if (
      editorClipboardData &&
      normalizeLineBreak(clipboardText) ===
        normalizeLineBreak(editorClipboardData.text)
    ) {
      pasteElement(host, editorClipboardData.elementList)
      return
    }
  }
  removeClipboardData()
  // 从粘贴板提取数据
  let isHTML = false
  for (let i = 0; i < clipboardData.items.length; i++) {
    const item = clipboardData.items[i]
    if (item.type === 'text/html') {
      isHTML = true
      break
    }
  }
  for (let i = 0; i < clipboardData.items.length; i++) {
    const item = clipboardData.items[i]
    if (item.kind === 'string') {
      if (item.type === 'text/plain' && !isHTML) {
        item.getAsString(plainText => {
          host.input(plainText, true)
        })
        break
      }
      if (item.type === 'text/html' && isHTML) {
        item.getAsString(htmlText => {
          pasteHTML(host, htmlText)
        })
        break
      }
    } else if (item.kind === 'file') {
      if (item.type.includes('image')) {
        const file = item.getAsFile()
        if (file) {
          pasteImage(host, file)
        }
      }
    }
  }
}

export async function pasteByApi(
  host: CanvasEvent,
  options?: IPasteOption,
  pasteData?: string
) {
  const draw = host.getDraw()
  if (draw.isReadonly() || draw.isDisabled()) return
  console.log(
    '[pasteDebug] api ' +
      JSON.stringify({
        pasteDataLength: pasteData?.length ?? null,
        isPlainText: options?.isPlainText ?? false
      })
  )
  // 自定义粘贴事件
  const { paste } = draw.getOverride()
  if (paste) {
    const overrideResult = paste()
    // 默认阻止默认事件
    if ((<IOverrideResult>overrideResult)?.preventDefault !== false) return
  }
  // 无 Clipboard API 时同步触发原生 paste 事件，由 pasteByEvent 读取系统剪贴板
  if (!pasteData) {
    const clipboard = getClipboardApi()
    if (!clipboard?.readText && !clipboard?.read) {
      try {
        const agentDom = draw.getCursor().getAgentDom()
        agentDom.focus()
        const beforeValue = agentDom.value
        const isPasted = document.execCommand('paste')
        const pastedText = agentDom.value.slice(beforeValue.length)
        if (pastedText) {
          agentDom.value = ''
          host.input(pastedText, true)
          return
        }
        if (isPasted) return
      } catch {
        // execCommand 不可用时继续走内部缓存兜底
      }
    }
  }
  // 优先使用传入的剪贴板文本，否则读取系统剪贴板文本
  const clipboardText = pasteData || (await readSystemClipboardText())
  const readClipboardSuccess = !!clipboardText
  // 使用 pasteData 时跳过异步读取，需重新激活光标与选区
  if (pasteData) {
    draw.getCursor().focus()
    const rangeManager = draw.getRange()
    const { startIndex, endIndex } = rangeManager.getRange()
    const position = draw.getPosition()
    const positionList = position.getPositionList()
    if (!position.getCursorPosition()) {
      if (~startIndex && ~endIndex) {
        const cursorIndex = rangeManager.getIsCollapsed()
          ? startIndex
          : endIndex
        if (positionList[cursorIndex]) {
          position.setCursorPosition(positionList[cursorIndex])
        } else {
          const lastIdx = positionList.length - 1
          rangeManager.setRange(lastIdx, lastIdx)
          position.setCursorPosition(positionList[lastIdx])
        }
      } else if (positionList.length) {
        const lastIdx = positionList.length - 1
        rangeManager.setRange(lastIdx, lastIdx)
        position.setCursorPosition(positionList[lastIdx])
      }
    }
  }
  // 系统剪贴板读取失败时回退到编辑器内部粘贴板
  const editorClipboardData = getClipboardData()
  if (editorClipboardData) {
    if (!readClipboardSuccess || !clipboardText) {
      pasteElement(host, editorClipboardData.elementList)
      return
    }
    if (
      normalizeLineBreak(clipboardText) ===
      normalizeLineBreak(editorClipboardData.text)
    ) {
      pasteElement(host, editorClipboardData.elementList)
      return
    }
    removeClipboardData()
  }
  // 传入文本或纯文本模式直接录入，不读取富文本剪贴板
  if (options?.isPlainText || pasteData) {
    if (clipboardText) {
      host.input(clipboardText, true)
    }
    return
  }
  // 读取系统剪贴板完整数据（富文本/图片）
  const clipboardData = await readSystemClipboard()
  if (!clipboardData?.length) {
    if (clipboardText) {
      host.input(clipboardText, true)
    }
    return
  }
  let isHTML = false
  for (const item of clipboardData) {
    if (item.types.includes('text/html')) {
      isHTML = true
      break
    }
  }
  let isPasted = false
  for (const item of clipboardData) {
    if (item.types.includes('text/plain') && !isHTML) {
      const textBlob = await item.getType('text/plain')
      const text = await textBlob.text()
      if (text) {
        host.input(text, true)
        isPasted = true
      }
    } else if (item.types.includes('text/html') && isHTML) {
      const htmlTextBlob = await item.getType('text/html')
      const htmlText = await htmlTextBlob.text()
      if (htmlText) {
        pasteHTML(host, htmlText)
        isPasted = true
      }
    } else if (item.types.some((type: string) => type.startsWith('image/'))) {
      const type = item.types.find((type: string) => type.startsWith('image/'))!
      const imageBlob = await item.getType(type)
      pasteImage(host, imageBlob)
      isPasted = true
    }
  }
  if (!isPasted && clipboardText) {
    host.input(clipboardText, true)
  }
}
