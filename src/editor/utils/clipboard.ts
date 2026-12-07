import { EDITOR_CLIPBOARD } from '../dataset/constant/Editor'
import { DeepRequired } from '../interface/Common'
import { IEditorOption } from '../interface/Editor'
import { IElement } from '../interface/Element'
import {
  createDomFromElementList,
  getNonDeletedElementList,
  zipElementList
} from './element'

export interface IClipboardData {
  text: string
  elementList: IElement[]
}

export function setClipboardData(data: IClipboardData) {
  localStorage.setItem(
    EDITOR_CLIPBOARD,
    JSON.stringify({
      text: data.text,
      elementList: data.elementList
    })
  )
}

export function getClipboardData(): IClipboardData | null {
  const clipboardText = localStorage.getItem(EDITOR_CLIPBOARD)
  return clipboardText ? JSON.parse(clipboardText) : null
}

export function removeClipboardData() {
  localStorage.removeItem(EDITOR_CLIPBOARD)
}

// 非安全上下文或受限 WebView 中 navigator.clipboard 可能不存在
export function getClipboardApi(): Clipboard | null {
  try {
    return window.navigator?.clipboard || null
  } catch {
    return null
  }
}

// 读取系统剪贴板文本，而非编辑器内部缓存
export async function readSystemClipboardText(): Promise<string> {
  const clipboard = getClipboardApi()
  if (!clipboard?.readText) return ''
  try {
    return (await clipboard.readText()) || ''
  } catch (e) {
    console.warn('Failed to read clipboard text: ' + e)
    return ''
  }
}

// 读取系统剪贴板完整数据（富文本/图片）
export async function readSystemClipboard(): Promise<
  Awaited<ReturnType<Clipboard['read']>> | null
> {
  const clipboard = getClipboardApi()
  if (!clipboard?.read) return null
  try {
    return await clipboard.read()
  } catch (e) {
    console.warn('Failed to read clipboard data: ' + e)
    return null
  }
}

export async function writeClipboardItem(
  text: string,
  html: string,
  elementList: IElement[]
) {
  if (!text && !html && !elementList.length) return
  const plainText = new Blob([text], { type: 'text/plain' })
  const htmlText = new Blob([html], { type: 'text/html' })
  const clipboard = getClipboardApi()
  let isWriteSuccess = false
  if (window.ClipboardItem && clipboard?.write) {
    try {
      // @ts-ignore
      const item = new ClipboardItem({
        [plainText.type]: plainText,
        [htmlText.type]: htmlText
      })
      await clipboard.write([item])
      isWriteSuccess = true
    } catch {
      // 写入失败时降级到 execCommand
    }
  }
  if (!isWriteSuccess) {
    const fakeElement = document.createElement('div')
    fakeElement.setAttribute('contenteditable', 'true')
    fakeElement.innerHTML = html
    document.body.append(fakeElement)
    // add new range
    const selection = window.getSelection()
    const range = document.createRange()
    // 增加尾行换行字符避免dom复制缺失
    const br = document.createElement('span')
    br.innerText = '\n'
    fakeElement.append(br)
    // 扩选选区并执行复制
    range.selectNodeContents(fakeElement)
    selection?.removeAllRanges()
    selection?.addRange(range)
    document.execCommand('copy')
    fakeElement.remove()
  }
  // 编辑器结构化数据
  setClipboardData({ text, elementList })
}

export async function writeElementList(
  elementList: IElement[],
  options: DeepRequired<IEditorOption>
) {
  const clipboardElementList = getNonDeletedElementList(elementList)
  const clipboardDom = createDomFromElementList(clipboardElementList, options)
  // 写入剪贴板
  document.body.append(clipboardDom)
  const text = clipboardDom.innerText
  // 先追加后移除，否则innerText无法解析换行符
  clipboardDom.remove()
  const html = clipboardDom.innerHTML
  if (!text && !html && !clipboardElementList.length) return
  await writeClipboardItem(
    text,
    html,
    zipElementList(clipboardElementList, { isClone: false })
  )
}

export function getIsClipboardContainFile(clipboardData: DataTransfer) {
  let isFile = false
  for (let i = 0; i < clipboardData.items.length; i++) {
    const item = clipboardData.items[i]
    if (item.kind === 'file') {
      isFile = true
      break
    }
  }
  return isFile
}
