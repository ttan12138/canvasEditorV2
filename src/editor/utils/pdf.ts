import { jsPDF } from 'jspdf'
import { PaperDirection } from '../dataset/enum/Editor'
import { loadImage } from './index'
import {
  PDF_BUILTIN_FONT_BASE64,
  PDF_BUILTIN_FONT_FAMILY
} from './builtinFont'

// 1px = 0.75pt（96dpi 下 1in = 72pt = 96px）
const PX_TO_PT = 0.75

export interface IPdfBuildOption {
  width: number
  height: number
  direction?: PaperDirection
  pageDirections?: PaperDirection[]
  // 页面图片格式，默认 JPEG（体积小、合成快）；如需无损可传 'PNG'
  imageType?: 'JPEG' | 'PNG'
  imageQuality?: number
  // SVG 回退为位图时的像素比上限
  pixelRatio?: number
}

// 将逐页图片 base64 列表合成为单个 PDF 文档实例
export function buildPdfDocument(
  base64List: string[],
  options: IPdfBuildOption
): jsPDF {
  const {
    width,
    height,
    direction = PaperDirection.VERTICAL,
    pageDirections = [],
    imageType = 'JPEG'
  } = options
  const ptW = width * PX_TO_PT
  const ptH = height * PX_TO_PT
  const getPageSize = (dir: PaperDirection): [number, number] => {
    const landscape = dir === PaperDirection.HORIZONTAL
    return landscape ? [ptH, ptW] : [ptW, ptH]
  }
  const getDirection = (index: number) => pageDirections[index] || direction
  const [firstW, firstH] = getPageSize(getDirection(0))
  const doc = new jsPDF({
    unit: 'pt',
    format: [firstW, firstH],
    compress: true
  })
  base64List.forEach((base64, index) => {
    if (index > 0) {
      const [w, h] = getPageSize(getDirection(index))
      doc.addPage([w, h])
    }
    const img = base64.includes(',') ? base64.split(',')[1] : base64
    const [w, h] = getPageSize(getDirection(index))
    // 'FAST' 加速 PNG 的 zlib 压缩；JPEG 本身已压缩，此参数被忽略但不影响
    doc.addImage(img, imageType, 0, 0, w, h, undefined, 'FAST')
  })
  return doc
}

// 返回 data URI（含 base64 编码的 PDF）：data:application/pdf;charset=utf-8;base64,xxxx
export function pdfToBase64(doc: jsPDF): string {
  // jsPDF 的 datauristring 形如 data:application/pdf;filename=generated.pdf;base64,<data>
  // 取最后一个逗号后的 base64 内容，重新拼成指定格式的 data URI
  const datauri = doc.output('datauristring')
  const base64 = datauri.slice(datauri.lastIndexOf(',') + 1)
  return `data:application/pdf;charset=utf-8;base64,${base64}`
}

// 返回 PDF 的 Blob，配合 URL.createObjectURL 可实现极速下载/预览，避免大段 base64 占用内存
export function pdfToBlob(doc: jsPDF): Blob {
  return doc.output('blob')
}

const PDF_FONT_STYLES = ['normal', 'bold', 'italic', 'bolditalic'] as const
const PDF_IMAGE_QUALITY = 0.85
const PDF_MAX_PIXEL_RATIO = 2

function collectSvgText(pageList: SVGSVGElement[]): string {
  const chars = new Set<string>()
  pageList.forEach(page => {
    const elements = Array.from(
      page.querySelectorAll('text, tspan, textPath, altGlyph')
    )
    elements.forEach(element => {
      const text = element.textContent || ''
      for (let i = 0; i < text.length; i++) {
        chars.add(text.charAt(i))
      }
    })
  })
  return Array.from(chars).join('')
}

function convertBytesToBase64(bytes: Uint8Array): string {
  const chunkSize = 0x8000
  const chunks: string[] = []
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    chunks.push(
      String.fromCharCode(...bytes.subarray(offset, offset + chunkSize))
    )
  }
  return window.btoa(chunks.join(''))
}

function convertBase64ToBytes(base64: string): Uint8Array {
  const binary = window.atob(base64)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i)
  }
  return bytes
}

async function subsetFontBytes(bytes: Uint8Array, text: string) {
  if (!text) return bytes
  const { default: subsetFont } = await import('subset-font')
  return subsetFont(bytes, text, { targetFormat: 'sfnt' })
}

function collectPdfFontStyles(pageList: SVGSVGElement[]): Set<string> {
  const styles = new Set<string>()
  pageList.forEach(page => {
    const elements = [page, ...Array.from(page.querySelectorAll('*'))]
    elements.forEach(element => {
      const font = (element as SVGElement).style?.font || ''
      const isItalic = /\bitalic\b/i.test(font)
      const isBold = /\bbold\b|[1-9]00\b/i.test(font)
      if (isBold && isItalic) {
        styles.add('bolditalic')
      } else if (isBold) {
        styles.add('bold')
      } else if (isItalic) {
        styles.add('italic')
      } else {
        styles.add('normal')
      }
    })
  })
  if (!styles.size) styles.add('normal')
  return styles
}

async function registerPdfFont(
  pdf: jsPDF,
  usedStyles: Set<string>,
  svgText: string
) {
  const bytes = convertBase64ToBytes(PDF_BUILTIN_FONT_BASE64)
  let base64 = convertBytesToBase64(bytes)
  try {
    const subset = await subsetFontBytes(bytes, svgText)
    base64 = convertBytesToBase64(subset)
  } catch {
    // 子集化失败时仍使用原字体，避免字体加载成功却无法打印
  }
  const fileName = `${PDF_BUILTIN_FONT_FAMILY}.ttf`
  pdf.addFileToVFS(fileName, base64)
  PDF_FONT_STYLES.filter(style => usedStyles.has(style)).forEach(style => {
    pdf.addFont(fileName, PDF_BUILTIN_FONT_FAMILY, style, undefined, 'Identity-H')
  })
}

function replaceSvgFontFamily(svg: SVGSVGElement) {
  const elements = [svg, ...Array.from(svg.querySelectorAll('*'))]
  elements.forEach(element => {
    const style = (element as SVGElement).style
    if (!style) return
    const isTextNode = /^(text|tspan|textpath|altglyph)$/i.test(
      element.tagName
    )
    if (isTextNode) style.fontFamily = PDF_BUILTIN_FONT_FAMILY
  })
}

async function convertSvgToImage(
  svg: SVGSVGElement,
  width: number,
  height: number,
  pixelRatio: number
): Promise<string> {
  const clone = svg.cloneNode(true) as SVGSVGElement
  clone.setAttribute('width', String(width))
  clone.setAttribute('height', String(height))
  clone.style.width = `${width}px`
  clone.style.height = `${height}px`
  clone.style.margin = '0'
  const source = new XMLSerializer().serializeToString(clone)
  const image = await loadImage(
    `data:image/svg+xml;charset=utf-8,${encodeURIComponent(source)}`
  )
  const canvas = document.createElement('canvas')
  const ratio = Math.min(pixelRatio, PDF_MAX_PIXEL_RATIO)
  canvas.width = Math.round(width * ratio)
  canvas.height = Math.round(height * ratio)
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height)
  return canvas.toDataURL('image/jpeg', PDF_IMAGE_QUALITY)
}

function getSvgPdfPageSetup(
  width: number,
  height: number,
  direction?: PaperDirection
) {
  const isLandscape = direction === PaperDirection.HORIZONTAL
  return {
    unit: 'px' as const,
    format: [width, height] as [number, number],
    orientation: isLandscape ? ('landscape' as const) : ('portrait' as const)
  }
}

function createSvgPdfDocument(
  JSPDF: typeof import('jspdf')['jsPDF'],
  options: IPdfBuildOption
) {
  const {
    width,
    height,
    direction = PaperDirection.VERTICAL,
    pageDirections
  } = options
  const firstSetup = getSvgPdfPageSetup(
    width,
    height,
    pageDirections?.[0] || direction
  )
  const pdf = new JSPDF({
    unit: firstSetup.unit,
    format: firstSetup.format,
    orientation: firstSetup.orientation,
    compress: true
  })
  pdf.setProperties({ title: document.title })
  return pdf
}

function appendSvgPdfPage(
  pdf: jsPDF,
  options: IPdfBuildOption,
  pageIndex: number
) {
  if (pageIndex === 0) return
  const {
    width,
    height,
    direction = PaperDirection.VERTICAL,
    pageDirections
  } = options
  const setup = getSvgPdfPageSetup(
    width,
    height,
    pageDirections?.[pageIndex] || direction
  )
  pdf.addPage(setup.format, setup.orientation)
}

// SVG 模式逐页生成 PDF：优先保留矢量文字，失败时回退为位图
export async function buildPdfFromSvg(
  pageList: SVGSVGElement[],
  options: IPdfBuildOption
): Promise<jsPDF> {
  const { pixelRatio = 1 } = options
  const [jspdfModule] = await Promise.all([
    import('jspdf'),
    import('svg2pdf.js')
  ])
  const { jsPDF: JSPDF } = jspdfModule as typeof import('jspdf')
  const pdf = createSvgPdfDocument(JSPDF, options)
  const usedStyles = collectPdfFontStyles(pageList)
  const svgText = collectSvgText(pageList)
  await registerPdfFont(pdf, usedStyles, svgText)
  for (let pageIndex = 0; pageIndex < pageList.length; pageIndex++) {
    appendSvgPdfPage(pdf, options, pageIndex)
    const page = pageList[pageIndex].cloneNode(true) as SVGSVGElement
    const pageWidth = pdf.internal.pageSize.getWidth()
    const pageHeight = pdf.internal.pageSize.getHeight()
    replaceSvgFontFamily(page)
    try {
      await pdf.svg(page, {
        x: 0,
        y: 0,
        width: pageWidth,
        height: pageHeight
      })
    } catch {
      const image = await convertSvgToImage(
        page,
        pageWidth,
        pageHeight,
        pixelRatio
      )
      pdf.addImage(image, 'JPEG', 0, 0, pageWidth, pageHeight)
    }
  }
  return pdf
}
