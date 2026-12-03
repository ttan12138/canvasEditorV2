<script setup lang="ts">
import { computed, onMounted, onUnmounted, reactive, ref } from 'vue'
import type Editor from '../editor'
import { RowFlex, VerticalAlign, TdBorder, splitText } from '../editor'
import type { IPositionContext } from '../editor/interface/Position'
import type { ITableCellInfo, ISetCellConfigPayload } from './control'
import { defaultTableOption } from '../editor/dataset/constant/Table'
import { useEditorContext, type ICellConfigApi } from './context'

const ctx = useEditorContext()
const getInstance = () => ctx.getInstance()
const getCommand = () => ctx.getCommand()

// 需求 8：子表列宽的百分比之和（用于预览百分比与最终渲染一致）
const totalWeight = computed(() => {
  const t = dialog.header.reduce((s, c) => s + (Number(c.width) || 0), 0)
  return t || dialog.header.length
})
// 需求 8：预览表宽 = 实际单元格内容宽 - 10；弹窗需据此自适应宽度以避免横向滚动条。
// 基础 460，过宽时扩展到能容纳预览表（含左右内边距与边框），并不超出视口余量。
const dialogWidth = computed(() => {
  const base = 460
  if (!dialog.cellWidth) return base
  const need = dialog.cellWidth - 10 + 60
  const viewMax = (typeof window !== 'undefined' ? window.innerWidth : 1280) - 40
  return Math.max(base, Math.min(need, viewMax))
})
const dialog = reactive({
  open: false,
  tdId: '',
  label: '',
  name: '',
  enableLink: false,
  linkChildIds: [] as string[],
  show: true,
  hasChild: false,
  header: [] as {
    key: string
    name: string
    width: number
    height?: number
    verticalAlign?: VerticalAlign
    borderTypes?: TdBorder[]
    horizontalAlign?: RowFlex
    headerVerticalAlign?: VerticalAlign
    headerBorderTypes?: TdBorder[]
    headerHorizontalAlign?: RowFlex
    fontFamily?: string
    fontSize?: number
    headerFontFamily?: string
    headerFontSize?: number
    wrap?: boolean
    headerWrap?: boolean
  }[],
  rowHeight: 26,
  cellWidth: 0,
  verticalAlign: VerticalAlign.MIDDLE,
  borderTypes: [] as TdBorder[],
  childTdPadding: 0
})

// 需求 8.6：表头行高——引擎取 header[0].height，未配置时回退到内容行高。
// 预览表头行据此高度渲染，保证与画布一致。
const headerRowHeight = computed(
  () => Number(dialog.header[0]?.height) || Number(dialog.rowHeight) || 26
)
// 表头行高双向绑定（控制首列 height，与引擎取 header[0].height 的行为一致）
const headerHeightModel = computed<number | null>({
  get: () => (dialog.header[0]?.height == null ? null : Number(dialog.header[0].height)),
  set: v => {
    if (dialog.header[0]) dialog.header[0].height = v == null ? undefined : Number(v) || undefined
  }
})

// 需求 8：把所有列宽重置为「均分百分比」（合计 100%），用于初始与「加一列」
const resetEqualWidths = () => {
  const n = dialog.header.length
  if (!n) return
  const base = Math.floor(100 / n)
  dialog.header.forEach((h, i) => {
    h.width = i === n - 1 ? 100 - base * (n - 1) : base
  })
}

// 需求 8.4：联动「拾取模式」——开启后隐藏对话框，直接在已有表格上点选单元格设置联动
const picking = ref(false)

const allCells = ref<ITableCellInfo[]>([])

// 组件可能随模板切换反复挂载，同一个 editor 上只注册一次菜单与事件监听，
// 避免右键菜单出现多条「配置单元格(子表/联动)」以及监听器重复触发。
let registeredEditor: Editor | null = null
let registeredHandlers: Array<[string, (payload: any) => void]> = []

const onReady = (editor: Editor) => {
  if (registeredEditor === editor) return
  registeredEditor = editor
  // 注册「配置单元格(子表/联动)」右键菜单项
  editor.register.contextMenuList([
    {
      key: 'CELL_CONFIG',
      name: '配置单元格(子表/联动)',
      // 用上下文里实时计算的 isReadonly / isFormMode 判断编辑态，
      // 不依赖 c.options.mode（executeMode 不会写回 options.mode，仅在初始化传入时才有效）
      when: (c: { isInTable?: boolean; isReadonly?: boolean; isFormMode?: boolean }) =>
        !!c.isInTable && !c.isReadonly && !c.isFormMode,
      callback: () => openCellDialog()
    }
  ])
  // 需求 8.4.2：编辑模式点击「子表占位符」单元格，打开配置对话框
  const placeholderClickHandler = (e: { tdId: string }) => {
    openCellDialog(e.tdId)
  }
  // 需求 8.4：联动拾取模式——在已有表格上点选单元格
  const cellPickHandler = (e: { tdId: string }) => {
    onCellPick(e.tdId)
  }
  editor.eventBus.on('cellPlaceholderClick', placeholderClickHandler)
  editor.eventBus.on('cellPick', cellPickHandler)
  registeredHandlers = [
    ['cellPlaceholderClick', placeholderClickHandler],
    ['cellPick', cellPickHandler]
  ]
}
ctx.onReady(onReady)

const openCellDialog = (tdId?: string) => {
  const id = tdId ?? getCommand()?.getPositionContext()?.tdId
  if (!id) return
  allCells.value = getCommand()?.getTableCells() ?? []
  getCommand()?.setLinkSource(null) // 非拾取模式不显示联动源高亮
  const cur = allCells.value.find(c => c.tdId === id)
  if (!cur) return
  dialog.open = true
  dialog.tdId = cur.tdId
  dialog.label = cur.label
  dialog.name = cur.name ?? ''
  dialog.enableLink = !!cur.enableLink
  dialog.linkChildIds = [...(cur.linkChildIds ?? [])]
  dialog.show = cur.show ?? true
  dialog.hasChild = !!cur.hasChild
  dialog.header = (cur.childTables?.header ?? []).map(h => ({
    key: h.key,
    name: h.name ?? h.key,
    width: h.width,
    height: h.height,
    verticalAlign: h.verticalAlign,
    borderTypes: h.borderTypes ? [...h.borderTypes] : [TdBorder.TOP, TdBorder.RIGHT, TdBorder.BOTTOM, TdBorder.LEFT],
    horizontalAlign: h.horizontalAlign,
    headerVerticalAlign: h.headerVerticalAlign,
    headerBorderTypes: h.headerBorderTypes ? [...h.headerBorderTypes] : [TdBorder.TOP, TdBorder.RIGHT, TdBorder.BOTTOM, TdBorder.LEFT],
    headerHorizontalAlign: h.headerHorizontalAlign,
    fontFamily: h.fontFamily,
    fontSize: h.fontSize,
    headerFontFamily: h.headerFontFamily,
    headerFontSize: h.headerFontSize,
    wrap: h.wrap,
    headerWrap: h.headerWrap
  }))
  if (dialog.hasChild && !cur.childTables?.header?.length) {
    resetEqualWidths()
  }
  dialog.cellWidth = cur.width ?? 0
  dialog.rowHeight = cur.childTables?.rowHeight ?? 26
  dialog.verticalAlign = cur.verticalAlign ?? VerticalAlign.MIDDLE
  dialog.borderTypes = cur.borderTypes ? [...cur.borderTypes] : []
  dialog.childTdPadding = cur.childTdPadding?.[0] ?? 0
}

// 环校验：若 candidateId 沿 linkChildIds 向下能到达当前单元格，则禁止（8.4.1.4）
const wouldCycle = (candidateId: string): boolean => {
  const byId = new Map(allCells.value.map(c => [c.tdId, c]))
  const visiting = new Set<string>()
  const dfs = (id: string): boolean => {
    if (id === dialog.tdId) return true
    if (visiting.has(id)) return false
    visiting.add(id)
    const cell = byId.get(id)
    for (const child of cell?.linkChildIds ?? []) {
      if (dfs(child)) return true
    }
    visiting.delete(id)
    return false
  }
  return dfs(candidateId)
}

const isChildSelected = (id: string) => dialog.linkChildIds.includes(id)
const toggleChild = (id: string) => {
  if (isChildSelected(id)) {
    dialog.linkChildIds = dialog.linkChildIds.filter(x => x !== id)
  } else if (!wouldCycle(id)) {
    dialog.linkChildIds.push(id)
  }
}

// 需求 8.6：开关单元格某一侧边框
const onBorderToggle = (b: TdBorder, checked: boolean) => {
  if (checked) {
    if (!dialog.borderTypes.includes(b)) dialog.borderTypes.push(b)
  } else {
    dialog.borderTypes = dialog.borderTypes.filter(x => x !== b)
  }
}

// 需求 8.6：开关子表某一列的「表头 / 内容」边框
const onColBorderToggle = (
  col: (typeof dialog.header)[number],
  part: 'header' | 'body',
  b: TdBorder,
  checked: boolean
) => {
  const key = part === 'header' ? 'headerBorderTypes' : 'borderTypes'
  let arr = col[key] ? [...(col[key] as TdBorder[])] : []
  if (checked) {
    if (!arr.includes(b)) arr.push(b)
  } else {
    arr = arr.filter(x => x !== b)
  }
  col[key] = arr.length ? arr : []
}

// 需求 8.6：预览——水平对齐映射到 CSS textAlign
const hAlignToCss = (a?: RowFlex): string =>
  a === RowFlex.CENTER ? 'center' : a === RowFlex.RIGHT ? 'right' : 'left'

// 需求 8.6：预览——垂直对齐映射到 CSS flex align-items。
// 正文 Position._offsetTdPositionByVerticalAlign 仅对 MIDDLE/BOTTOM 偏移，
// TOP 与 undefined 都是顶部对齐，故缺省必须是 flex-start 而非 center。
const vAlignCss = (v?: VerticalAlign): string =>
  v === VerticalAlign.MIDDLE ? 'center' : v === VerticalAlign.BOTTOM ? 'flex-end' : 'flex-start'

// 需求 8.6：预览——按选中边框生成 CSS border（未选时给默认网格线）
const borderCss = (types?: TdBorder[]): Record<string, string> => {
  if (!types?.length) return { border: '1px solid #d0d0d0' }
  const top = types.includes(TdBorder.TOP)
  const right = types.includes(TdBorder.RIGHT)
  const bottom = types.includes(TdBorder.BOTTOM)
  const left = types.includes(TdBorder.LEFT)
  return {
    borderTop: `${top ? 1 : 0}px solid #333`,
    borderRight: `${right ? 1 : 0}px solid #333`,
    borderBottom: `${bottom ? 1 : 0}px solid #333`,
    borderLeft: `${left ? 1 : 0}px solid #333`
  }
}

// 预览——按列（表头/内容分别）生成字体字号 CSS；未设置时回退引擎默认
// （defaultFont = Microsoft YaHei、defaultSize = 16），保证预览与画布渲染一致
const fontCss = (
  col: (typeof dialog.header)[number],
  part: 'header' | 'body'
): Record<string, string> => {
  const family = part === 'header' ? col.headerFontFamily : col.fontFamily
  const size = part === 'header' ? col.headerFontSize : col.fontSize
  const wrap = part === 'header' ? col.headerWrap : col.wrap
  const noWrap = wrap === false
  return {
    fontFamily: family || 'Microsoft YaHei',
    fontSize: `${size || 16}px`,
    // 开启换行时用 pre：换行完全由 splitPreviewLines 生成的 <br> 控制，
    // 浏览器不再自行断行；关闭时用 nowrap + 超出隐藏
    whiteSpace: noWrap ? 'nowrap' : 'pre',
    ...(noWrap ? { overflow: 'hidden' } : {})
  }
}

// 子表自身「表头/内容单元格」的内边距：必须与画布 buildChildTableElement 的 tdPadding
// （= 父表格 tdPadding，默认 [0,5,0,5]）一致，否则同一文本的可用宽度不同、换行行数会差一行
const nestedTdPadding = defaultTableOption.tdPadding
const nestedTdPaddingCss = nestedTdPadding.map((v: number) => `${v}px`).join(' ')

// 需求 8.7：拥有子表的父单元格内边距（预览容器留白）
const globalTdPaddingCss = defaultTableOption.childTableTdPadding.map((v: number) => `${v}px`).join(' ')

// 预览断行必须与正文 computeRowList 完全一致：正文现在强制 BREAK_ALL（逐字符、
// 用 canvas measureText 累加宽度），故预览也用同一套算法算出每行文本，避免浏览器
// break-all 与 canvas 在标点/字距上的差异。
const measureCanvas = document.createElement('canvas')
const measureCtx = measureCanvas.getContext('2d')
const splitPreviewLines = (
  text: string,
  fontFamily: string,
  fontSize: number,
  maxWidth: number,
  wrap: boolean | undefined
): string[] => {
  if (!text) return ['']
  if (wrap === false || !measureCtx || maxWidth <= 0) return [text]
  measureCtx.font = `${fontSize}px ${fontFamily}`
  const lines: string[] = []
  let line = ''
  let width = 0
  for (const ch of splitText(text)) {
    const chWidth = measureCtx.measureText(ch).width
    if (line && width + chWidth > maxWidth) {
      lines.push(line)
      line = ch
      width = chWidth
    } else {
      line += ch
      width += chWidth
    }
  }
  if (line) lines.push(line)
  return lines.length ? lines : ['']
}
// 每列可用宽 = 列宽 - 单元格左右内边距（与正文 buildChildTableElement 一致）
const previewCellUsableWidth = (col: (typeof dialog.header)[number]): number => {
  const ratio = (Number(col.width) || 1) / totalWeight.value
  const colWidth = dialog.cellWidth > 0 ? dialog.cellWidth * ratio : 0
  return colWidth - (nestedTdPadding[1] + nestedTdPadding[3])
}
const previewLines = (
  col: (typeof dialog.header)[number],
  part: 'header' | 'body'
): string[] => {
  const isHeader = part === 'header'
  const text = isHeader ? (col.name || col.key) : col.key
  const family = (isHeader ? col.headerFontFamily : col.fontFamily) || 'Microsoft YaHei'
  const size = (isHeader ? col.headerFontSize : col.fontSize) || 16
  const wrap = isHeader ? col.headerWrap : col.wrap
  return splitPreviewLines(text, family, size, previewCellUsableWidth(col), wrap)
}

// 单元格所需高度：自动换行时按行数撑开（单行 ≈ 字号 × 1.4 + 上下内边距），
// 不换行时维持配置行高；与正文 computeRowList 多行增高行为一致。
const previewCellHeight = (
  col: (typeof dialog.header)[number],
  part: 'header' | 'body',
  baseHeight: number
): number => {
  const isHeader = part === 'header'
  const wrap = isHeader ? col.headerWrap : col.wrap
  if (wrap === false) return baseHeight
  const size = (isHeader ? col.headerFontSize : col.fontSize) || 16
  const lines = previewLines(col, part).length
  return Math.max(
    baseHeight,
    lines * size * 1.4 + nestedTdPadding[0] + nestedTdPadding[2]
  )
}
// 整行高度取该行所有单元格的最大值：某一格换行变高时，同行的表头/其他格一起变高，
// 与正文同一 tr 内所有 td 等高一致。
const previewHeaderRowHeight = computed(() =>
  Math.max(
    headerRowHeight.value,
    ...dialog.header.map(c => previewCellHeight(c, 'header', headerRowHeight.value))
  )
)
const previewDataRowHeight = computed(() =>
  Math.max(
    Number(dialog.rowHeight) || 26,
    ...dialog.header.map(c => previewCellHeight(c, 'body', Number(dialog.rowHeight) || 26))
  )
)

// 需求 8.6：预览同步画布——子表最外四边（top/bottom/left/right 由位置决定）不绘制
const stripOuterBordersPreview = (
  borders: TdBorder[] | undefined,
  outer: { top: boolean; bottom: boolean; left: boolean; right: boolean }
): TdBorder[] => {
  const arr = borders ?? [TdBorder.TOP, TdBorder.RIGHT, TdBorder.BOTTOM, TdBorder.LEFT]
  return arr.filter(b => {
    if (b === TdBorder.TOP && outer.top) return false
    if (b === TdBorder.BOTTOM && outer.bottom) return false
    if (b === TdBorder.LEFT && outer.left) return false
    if (b === TdBorder.RIGHT && outer.right) return false
    return true
  })
}

// 需求 8.6：点击单元格「设置」按钮弹出边框与对齐设置（替代平铺按钮）
type AlignTarget = { col: (typeof dialog.header)[number]; part: 'header' | 'body'; index: number }
const alignTarget = ref<AlignTarget | null>(null)
const alignPos = ref({ x: 0, y: 0 })
const openAlign = (e: MouseEvent, col: (typeof dialog.header)[number], part: 'header' | 'body', index: number) => {
  alignTarget.value = { col, part, index }
  alignPos.value = { x: e.clientX, y: e.clientY }
}
const curVert = computed(() =>
  alignTarget.value &&
  (alignTarget.value.part === 'header'
    ? alignTarget.value.col.headerVerticalAlign
    : alignTarget.value.col.verticalAlign)
)
const curHori = computed(() =>
  alignTarget.value &&
  (alignTarget.value.part === 'header'
    ? alignTarget.value.col.headerHorizontalAlign
    : alignTarget.value.col.horizontalAlign)
)

// 字体下拉选项（与工具栏常用字体保持一致）
const FONT_OPTIONS: string[] = [
  'Microsoft YaHei',
  'SimSun',
  '等线',
  'SimHei',
  'KaiTi',
  'FangSong',
  '华文宋体',
  '华文黑体',
  '华文楷体',
  '"PingFang SC"',
  '"Noto Sans SC"',
  'Arial'
]

// 当前弹层单元格（表头/内容分别）的字体/字号
const curFont = computed<string>({
  get: () => {
    const t = alignTarget.value
    if (!t) return ''
    return t.part === 'header' ? (t.col.headerFontFamily ?? '') : (t.col.fontFamily ?? '')
  },
  set: v => {
    const t = alignTarget.value
    if (!t) return
    if (t.part === 'header') t.col.headerFontFamily = v || undefined
    else t.col.fontFamily = v || undefined
  }
})
const curFontSize = computed<number | null>({
  get: () => {
    const t = alignTarget.value
    if (!t) return null
    const v = t.part === 'header' ? t.col.headerFontSize : t.col.fontSize
    return v == null ? null : Number(v)
  },
  set: v => {
    const t = alignTarget.value
    if (!t) return
    const n = v == null ? undefined : Number(v) || undefined
    if (t.part === 'header') t.col.headerFontSize = n
    else t.col.fontSize = n
  }
})
// 当前弹层单元格（表头/内容分别）是否自动换行，缺省 true
const curWrap = computed<boolean>({
  get: () => {
    const t = alignTarget.value
    if (!t) return true
    return (t.part === 'header' ? t.col.headerWrap : t.col.wrap) !== false
  },
  set: v => {
    const t = alignTarget.value
    if (!t) return
    if (t.part === 'header') t.col.headerWrap = v
    else t.col.wrap = v
  }
})
// 字体下拉选项：若当前值不在预设列表内，临时前置，保证 select 能正确回显
const fontOptions = computed(() => {
  const list = [...FONT_OPTIONS]
  const cur = curFont.value
  if (cur && !list.includes(cur)) list.unshift(cur)
  return list
})

const chooseAlign = (axis: 'v' | 'h', val: VerticalAlign | RowFlex) => {
  const t = alignTarget.value
  if (!t) return
  if (axis === 'v') {
    if (t.part === 'header') t.col.headerVerticalAlign = val as VerticalAlign
    else t.col.verticalAlign = val as VerticalAlign
  } else {
    if (t.part === 'header') t.col.headerHorizontalAlign = val as RowFlex
    else t.col.horizontalAlign = val as RowFlex
  }
  alignTarget.value = null
}

// ============ 预览表拖拽（细条手柄，悬停显示，不占单元格空间） ============
const previewTableRef = ref<HTMLTableElement | null>(null)
// 需求 8.6：拖拽的是「两列之间的分隔线」，应只影响相邻两列、且两者宽度和保持不变
let colDrag: {
  leftCol: (typeof dialog.header)[number]
  rightCol: (typeof dialog.header)[number] | null
  startX: number
  startLeft: number
  startRight: number
} | null = null
const onColResizeStart = (e: PointerEvent, col: (typeof dialog.header)[number]) => {
  e.preventDefault()
  e.stopPropagation()
  const idx = dialog.header.indexOf(col)
  // 分隔线属于左侧列，仅当其右侧仍有相邻列时才做「等宽互补」调整
  const rightCol =
    idx >= 0 && idx < dialog.header.length - 1 ? dialog.header[idx + 1] : null
  colDrag = {
    leftCol: col,
    rightCol,
    startX: e.clientX,
    startLeft: Number(col.width) || 1,
    startRight: rightCol ? Number(rightCol.width) || 1 : 0
  }
  window.addEventListener('pointermove', onColResizeMove)
  window.addEventListener('pointerup', onColResizeEnd)
}
const onColResizeMove = (e: PointerEvent) => {
  if (!colDrag || !previewTableRef.value) return
  const w = previewTableRef.value.clientWidth
  const dxPct = ((e.clientX - colDrag.startX) / w) * 100
  // 无右邻列（防御：理论上末列右线已禁用）——仅调整自身
  if (!colDrag.rightCol) {
    colDrag.leftCol.width = Math.max(
      5,
      Math.round((colDrag.startLeft + dxPct) * 10) / 10
    )
    return
  }
  const MIN = 5
  let newLeft = colDrag.startLeft + dxPct
  let newRight = colDrag.startRight - dxPct
  // 夹紧到最小宽度，同时保持两侧宽度和不变（任一侧触底时由另一侧补偿）
  if (newLeft < MIN) {
    newRight -= MIN - newLeft
    newLeft = MIN
  }
  if (newRight < MIN) {
    newLeft -= MIN - newRight
    newRight = MIN
  }
  colDrag.leftCol.width = Math.round(newLeft * 10) / 10
  colDrag.rightCol.width = Math.round(newRight * 10) / 10
}
const onColResizeEnd = () => {
  colDrag = null
  window.removeEventListener('pointermove', onColResizeMove)
  window.removeEventListener('pointerup', onColResizeEnd)
}
let rowDrag: { kind: 'data' | 'header'; startY: number; startH: number } | null = null
const onRowResizeStart = (e: PointerEvent, kind: 'data' | 'header') => {
  e.preventDefault()
  e.stopPropagation()
  const startH = kind === 'header' ? headerRowHeight.value : Number(dialog.rowHeight) || 26
  rowDrag = { kind, startY: e.clientY, startH }
  window.addEventListener('pointermove', onRowResizeMove)
  window.addEventListener('pointerup', onRowResizeEnd)
}
const onRowResizeMove = (e: PointerEvent) => {
  if (!rowDrag) return
  const v = Math.max(10, Math.min(200, Math.round(rowDrag.startH + (e.clientY - rowDrag.startY))))
  if (rowDrag.kind === 'header') headerHeightModel.value = v
  else dialog.rowHeight = v
}
const onRowResizeEnd = () => {
  rowDrag = null
  window.removeEventListener('pointermove', onRowResizeMove)
  window.removeEventListener('pointerup', onRowResizeEnd)
}

// 需求 8.6：设置弹层——当前单元格生效的边框（表头→headerBorderTypes，内容→borderTypes）
const curBorder = (b: TdBorder): boolean => {
  const t = alignTarget.value
  if (!t) return false
  const key = t.part === 'header' ? 'headerBorderTypes' : 'borderTypes'
  const arr = (t.col[key] as TdBorder[] | undefined) ?? []
  return arr.includes(b)
}
// 需求 8.6：子表最外四边（表头顶/末行底/首列左/末列右）始终不显示，对应勾选禁用
// 注意：内容(body)的「下边框」是行与行之间的分隔线，应可逐列配置；真正的末行最外下边
// 由预览渲染层 stripOuterBordersPreview({ bottom: r === 末行 }) 压制，故此处不禁用 BOTTOM。
const isOuterBorder = (part: 'header' | 'body', index: number, b: TdBorder): boolean => {
  const last = dialog.header.length - 1
  if (part === 'header' && b === TdBorder.TOP) return true
  if (b === TdBorder.LEFT && index === 0) return true
  if (b === TdBorder.RIGHT && index === last) return true
  return false
}
// 需求 8.6：新增列时，默认边框 = 该列位置上所有「非禁用（最外边）」侧都勾选
const defaultBorderTypes = (part: 'header' | 'body', index: number): TdBorder[] => {
  const all: TdBorder[] = [TdBorder.TOP, TdBorder.RIGHT, TdBorder.BOTTOM, TdBorder.LEFT]
  return all.filter(b => !isOuterBorder(part, index, b))
}
const toggleTargetBorder = (b: TdBorder) => {
  const t = alignTarget.value
  if (!t || isOuterBorder(t.part, t.index, b)) return
  onColBorderToggle(t.col, t.part, b, !curBorder(b))
}

// 需求 8.4：联动「拾取模式」——直接在已有表格上点选单元格设置联动子单元格
const onCellPick = (tdId: string) => {
  if (tdId === dialog.tdId) return // 不能关联自身
  if (isChildSelected(tdId)) {
    dialog.linkChildIds = dialog.linkChildIds.filter(x => x !== tdId)
  } else if (!wouldCycle(tdId)) {
    dialog.linkChildIds.push(tdId)
  }
  getCommand()?.setCellConfig({
    tdId: dialog.tdId,
    enableLink: dialog.enableLink,
    linkChildIds: dialog.linkChildIds
  })
}

const startPicking = () => {
  if (!dialog.enableLink) dialog.enableLink = true
  dialog.open = false
  picking.value = true
  getCommand()?.setLinkSource(dialog.tdId) // 橙色高亮联动源单元格
  getCommand()?.setLinkPicking(true)
}

const stopPicking = () => {
  picking.value = false
  getCommand()?.setLinkPicking(false)
  getCommand()?.setLinkSource(null)
  openCellDialog(dialog.tdId) // 重新打开并刷新已选联动
}

const addHeaderCol = () => {
  const idx = dialog.header.length
  dialog.header.push({
    key: `col${idx + 1}`,
    name: '',
    width: 100,
    verticalAlign: VerticalAlign.MIDDLE,
    horizontalAlign: RowFlex.CENTER,
    borderTypes: [],
    headerVerticalAlign: VerticalAlign.MIDDLE,
    headerHorizontalAlign: RowFlex.CENTER,
    headerBorderTypes: []
  })
  const newCol = dialog.header[idx]
  newCol.borderTypes = defaultBorderTypes('body', idx)
  newCol.headerBorderTypes = defaultBorderTypes('header', idx)
  resetEqualWidths()
}
const removeHeaderCol = (i: number) => {
  dialog.header.splice(i, 1)
}

const saveCellConfig = () => {
  const payload: ISetCellConfigPayload = {
    tdId: dialog.tdId,
    enableLink: dialog.enableLink,
    linkChildIds: dialog.linkChildIds,
    show: dialog.show,
    hasChild: dialog.hasChild,
    name: dialog.name || undefined,
    verticalAlign: dialog.verticalAlign,
    borderTypes: dialog.borderTypes,
    childTdPadding: dialog.childTdPadding
      ? [dialog.childTdPadding, dialog.childTdPadding, dialog.childTdPadding, dialog.childTdPadding]
      : undefined
  }
  if (dialog.hasChild) {
    payload.childTables = {
      header: dialog.header.map(h => ({
        key: h.key,
        name: h.name,
        width: Number(h.width) || 100,
        height: h.height,
        verticalAlign: h.verticalAlign,
        borderTypes: h.borderTypes,
        horizontalAlign: h.horizontalAlign,
        headerVerticalAlign: h.headerVerticalAlign,
        headerBorderTypes: h.headerBorderTypes,
        headerHorizontalAlign: h.headerHorizontalAlign,
        fontFamily: h.fontFamily,
        fontSize: h.fontSize,
        headerFontFamily: h.headerFontFamily,
        headerFontSize: h.headerFontSize,
        wrap: h.wrap,
        headerWrap: h.headerWrap
      })),
      rowHeight: Number(dialog.rowHeight) || 26
    }
  }
  getCommand()?.setCellConfig(payload)
  dialog.open = false
}

// 供宿主调用：按 tdId 打开 / 按单元格 name 打开
const open = (tdId?: string) => openCellDialog(tdId)
const openByName = (name: string) => {
  const cells = getCommand()?.getTableCells() ?? []
  const c = cells.find(x => x.name === name)
  if (c) openCellDialog(c.tdId)
  else console.warn('[CellConfigDialog] 未找到单元格 name=' + name)
}

defineExpose({ open, openByName })

// 将 openByName 注册到 EditorContext，供调试面板（<EditorDebug>）在 <CanvasEditor>
// 内部跨 slot 调用（对话框与调试面板为兄弟节点，无法直接 provide/inject 到彼此）
onMounted(() => {
  const api: ICellConfigApi = { openByName }
  ctx.cellConfig.value = api
})
onUnmounted(() => {
  if (ctx.cellConfig.value?.openByName === openByName) {
    ctx.cellConfig.value = null
  }
  if (registeredEditor) {
    registeredHandlers.forEach(([name, handler]) => {
      registeredEditor!.eventBus.off(name, handler)
    })
    registeredHandlers = []
    registeredEditor = null
  }
})
</script>

<template>
  <!-- 需求 8.4：联动拾取模式提示条（独立于对话框遮罩，拾取时可点击编辑器表格） -->
  <div v-if="picking" class="cc-pick-banner">
    <span>拾取中：请点击表格中的单元格进行关联 / 取消关联（高亮蓝底为已关联子单元格）</span>
    <button type="button" @click="stopPicking">完成拾取</button>
  </div>

  <!-- 需求 8.4：单元格配置对话框 -->
  <div v-if="dialog.open" class="cc-mask" @click.self="dialog.open = false">
    <div class="cc-dialog" :style="{ width: dialogWidth + 'px' }">
      <div class="cc-dialog__title">
        配置单元格 · {{ dialog.label }}
      </div>

      <div class="cc-row">
        <label>子表单占位符</label>
        <input v-model="dialog.name" placeholder="子表单占位符" />
      </div>

      <div class="cc-row">
        <label>开启联动显示控制 </label>
        <input type="checkbox" v-model="dialog.enableLink" />
        <!-- <button v-if="dialog.enableLink" type="button" class="cc-pick-btn" @click="startPicking">在表格上拾取联动子单元格</button> -->
      </div>

      <div class="cc-row" v-if="dialog.enableLink">
        <label>联动子单元格</label>
        <div class="cc-children">
          <label v-for="c in allCells.filter(x => x.tdId !== dialog.tdId && x.hasChild)" :key="c.tdId" class="cc-child"
            :class="{ 'is-cycle': wouldCycle(c.tdId) }" :title="wouldCycle(c.tdId) ? '选择该单元格将形成环路，已禁用' : ''">
            <input type="checkbox" :checked="isChildSelected(c.tdId)"
              :disabled="wouldCycle(c.tdId) && !isChildSelected(c.tdId)" @change="toggleChild(c.tdId)" />
            {{ c.name ? c.name + '（' + c.label + '）' : c.label }}
          </label>
        </div>
      </div>

      <!-- <div class="cc-row">
        <label>是否显示</label>
        <input type="checkbox" v-model="dialog.show" />
        <span class="cc-hint">表单模式生效；编辑模式始终显示</span>
      </div> -->

      <div class="cc-row">
        <label>设置为子表单元格</label>
        <input type="checkbox" v-model="dialog.hasChild" />
      </div>

      <!-- 需求 8.6：单元格外观（仅非子表单元格；子表单元格见下方「列外观」） -->
      <template v-if="!dialog.hasChild">
        <div class="cc-row">
          <label>垂直对齐</label>
          <div class="cc-seg">
            <button type="button" v-for="v in [VerticalAlign.TOP, VerticalAlign.MIDDLE, VerticalAlign.BOTTOM]" :key="v"
              :class="{ 'is-active': dialog.verticalAlign === v }" @click="dialog.verticalAlign = v">
              {{ v === VerticalAlign.TOP ? '上' : v === VerticalAlign.MIDDLE ? '中' : '下' }}
            </button>
          </div>
        </div>
      </template>

      <div class="cc-block" v-if="dialog.hasChild">
        <div class="cc-block__title">子表结构</div>
        <div class="cc-row" style="margin-bottom:8px">
          <!-- <label>行高</label>
          <input v-model.number="dialog.rowHeight" type="number" min="10" max="120" />
          <label>表头行高</label>
          <input v-model.number="headerHeightModel" type="number" min="10" max="120" placeholder="同内容" /> -->
          <button type="button" class="cc-add" @click="addHeaderCol">+ 加一列</button>
        </div>
        <div v-if="dialog.header.length" class="cc-preview-wrap"
          :style="{ width: (dialog.cellWidth > 0 ? dialog.cellWidth + 'px' : '100%'), padding: (dialog.childTdPadding || 0) + 'px' }">
          <div class="cc-preview-inner" :style="{ padding: globalTdPaddingCss }">
            <table class="cc-preview" ref="previewTableRef" style="width:100%">
              <colgroup>
                <col v-for="col in dialog.header" :key="'c-' + col.key"
                  :style="{ width: ((Number(col.width) || 1) / totalWeight * 100) + '%' }" />
              </colgroup>
              <thead>
                <tr class="cc-hrow" :style="{ height: previewHeaderRowHeight + 'px' }">
                  <th v-for="(col, i) in dialog.header" :key="col.key" class="cc-th">
                    <div class="cc-cell"
                      :style="{ ...borderCss(stripOuterBordersPreview(col.headerBorderTypes, { top: true, bottom: false, left: i === 0, right: i === dialog.header.length - 1 })), ...fontCss(col, 'header'), alignItems: vAlignCss(col.headerVerticalAlign), justifyContent: hAlignToCss(col.headerHorizontalAlign), textAlign: hAlignToCss(col.headerHorizontalAlign), height: previewHeaderRowHeight + 'px', padding: nestedTdPaddingCss }"
                      @click.stop="openAlign($event, col, 'header', i)">
                      <span class="cc-cell__txt"><template v-for="(line, li) in previewLines(col, 'header')" :key="li"><br v-if="li > 0" />{{ line }}</template></span>
                    </div>
                    <div v-if="i < dialog.header.length - 1" class="cc-resizer cc-resizer--col"
                      @pointerdown.stop="onColResizeStart($event, col)"></div>
                    <div class="cc-resizer cc-resizer--row" @pointerdown.stop="onRowResizeStart($event, 'header')">
                    </div>
                    <button type="button" class="cc-del-col" @click.stop="removeHeaderCol(i)" title="删除列">×</button>
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="r in 2" :key="'r' + r" class="cc-drow" :style="{ height: previewDataRowHeight + 'px' }">
                  <td v-for="(col, i) in dialog.header" :key="col.key">
                    <div class="cc-cell"
                      :style="{ ...borderCss(stripOuterBordersPreview(col.borderTypes, { top: false, bottom: r === 2, left: i === 0, right: i === dialog.header.length - 1 })), ...fontCss(col, 'body'), alignItems: vAlignCss(col.verticalAlign), justifyContent: hAlignToCss(col.horizontalAlign), textAlign: hAlignToCss(col.horizontalAlign), height: previewDataRowHeight + 'px', padding: nestedTdPaddingCss }"
                      @click.stop="openAlign($event, col, 'body', i)">
                      <span class="cc-cell__txt"><template v-for="(line, li) in previewLines(col, 'body')" :key="li"><br v-if="li > 0" />{{ line }}</template></span>
                    </div>
                    <div v-if="r === 1" class="cc-resizer cc-resizer--row"
                      @pointerdown.stop="onRowResizeStart($event, 'data')"></div>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
        <div class="cc-hint">
          表头为静态文字；<br>
          内容为数据字段，见"子表.xml"的fieldas；<br>
          悬停列右侧竖条拖拽调列宽、悬停行右侧横条拖拽调行高；<br>
          悬停列右上角「×」删除该列；<br>
          点击单元格弹出边框与对齐配置。<br>
          上方「＋加一列」新增列。<br>
        </div>
      </div>

      <!-- 需求 8.6：单元格「设置」弹层——边框显隐 + 垂直/水平对齐（表头/内容分别） -->
      <div v-if="alignTarget" class="cc-align-mask" @click="alignTarget = null"></div>
      <div v-if="alignTarget" class="cc-align-pop" :style="{ left: alignPos.x + 'px', top: alignPos.y + 'px' }"
        @click.stop>
        <div class="cc-pop-title">{{ alignTarget.part === 'header' ? '表头单元格' : '内容单元格' }} · 边框与对齐</div>
        <div class="cc-align-pop__grp" v-if="alignTarget.part === 'header'">
          <span>标题</span>
          <input v-model="alignTarget.col.name" class="cc-pop-input" placeholder="标题" />
        </div>
        <div class="cc-align-pop__grp" v-else>
          <span>key</span>
          <input v-model="alignTarget.col.key" class="cc-pop-input" placeholder="key" />
        </div>
        <div class="cc-align-pop__grp">
          <span>边框</span>
          <label v-for="b in [TdBorder.TOP, TdBorder.RIGHT, TdBorder.BOTTOM, TdBorder.LEFT]" :key="b"
            class="cc-border-opt" :class="{ 'is-disabled': isOuterBorder(alignTarget.part, alignTarget.index, b) }">
            <input type="checkbox" :checked="!isOuterBorder(alignTarget.part, alignTarget.index, b) && curBorder(b)"
              :disabled="isOuterBorder(alignTarget.part, alignTarget.index, b)" @change="toggleTargetBorder(b)" />
            {{ { top: '上', right: '右', bottom: '下', left: '左' }[b] }}
          </label>
        </div>
        <div class="cc-align-pop__grp">
          <span>垂直</span>
          <button type="button" v-for="v in [VerticalAlign.TOP, VerticalAlign.MIDDLE, VerticalAlign.BOTTOM]" :key="v"
            :class="{ 'is-active': curVert === v }" @click="chooseAlign('v', v)">
            {{ v === VerticalAlign.TOP ? '上' : v === VerticalAlign.MIDDLE ? '中' : '下' }}
          </button>
        </div>
        <div class="cc-align-pop__grp">
          <span>水平</span>
          <button type="button" v-for="h in [RowFlex.LEFT, RowFlex.CENTER, RowFlex.RIGHT]" :key="h"
            :class="{ 'is-active': curHori === h }" @click="chooseAlign('h', h)">
            {{ h === RowFlex.LEFT ? '左' : h === RowFlex.CENTER ? '中' : '右' }}
          </button>
        </div>
        <div class="cc-align-pop__grp">
          <span>字体</span>
          <select v-model="curFont" class="cc-pop-input">
            <option value="">默认</option>
            <option v-for="f in fontOptions" :key="f" :value="f">{{ f }}</option>
          </select>
        </div>
        <div class="cc-align-pop__grp">
          <span>字号</span>
          <input v-model.number="curFontSize" class="cc-pop-input" type="number" min="6" max="100"
            placeholder="默认" />
        </div>
        <div class="cc-align-pop__grp">
          <span>换行</span>
          <label class="cc-border-opt">
            <input type="checkbox" v-model="curWrap" />
            自动换行
          </label>
        </div>
      </div>

      <div class="cc-actions">
        <button type="button" @click="saveCellConfig">确认</button>
        <button type="button" @click="dialog.open = false">取消</button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.cc-pick-banner {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  z-index: 1100;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
  padding: 8px 12px;
  background: #193758;
  color: #fff;
  font-size: 13px;
}

.cc-pick-banner button {
  border: 1px solid #fff;
  background: transparent;
  color: #fff;
  border-radius: 4px;
  padding: 2px 10px;
  cursor: pointer;
}

.cc-mask {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.35);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
}

.cc-dialog {
  width: 460px;
  max-height: 86vh;
  overflow: auto;
  background: #fff;
  border-radius: 8px;
  padding: 16px 18px;
  box-shadow: 0 8px 30px rgba(0, 0, 0, 0.2);
  font-size: 13px;
  color: #3d4757;
}

.cc-dialog__title {
  font-size: 15px;
  font-weight: 600;
  margin-bottom: 12px;
}

.cc-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 10px;
}

.cc-row>label {
  flex: none;
  color: #767c85;
  min-width: 64px;
}

.cc-row>input[type='text'],
.cc-row>input:not([type]) {
  flex: 1;
  min-width: 160px;
  height: 28px;
  padding: 0 8px;
  border: 1px solid #d0d3d9;
  border-radius: 4px;
}

.cc-row>input[type='number'] {
  width: 80px;
  height: 28px;
  padding: 0 8px;
  border: 1px solid #d0d3d9;
  border-radius: 4px;
}

.cc-pick-btn {
  height: 26px;
  padding: 0 10px;
  border: 1px solid #193758;
  border-radius: 4px;
  background: #fff;
  color: #193758;
  cursor: pointer;
}

.cc-children {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 14px;
  flex: 1;
}

.cc-child {
  display: flex;
  align-items: center;
  gap: 4px;
  cursor: pointer;
}

.cc-child.is-cycle {
  opacity: 0.5;
}

.cc-hint {
  color: #9097a1;
  font-size: 12px;
}

.cc-seg {
  display: flex;
  gap: 4px;
}

.cc-seg button {
  min-width: 30px;
  height: 26px;
  border: 1px solid #d0d3d9;
  border-radius: 4px;
  background: #fff;
  cursor: pointer;
}

.cc-seg button.is-active {
  border-color: #193758;
  background: rgba(25, 55, 88, 0.12);
  color: #193758;
}

.cc-border-opt {
  display: flex;
  align-items: center;
  gap: 2px;
  cursor: pointer;
}

.cc-border-opt.is-disabled {
  opacity: 0.45;
}

.cc-block {
  border: 1px solid #eef1f5;
  border-radius: 6px;
  padding: 10px;
  margin-bottom: 10px;
}

.cc-block__title {
  font-weight: 600;
  margin-bottom: 8px;
}

.cc-add {
  height: 26px;
  padding: 0 10px;
  border: 1px solid #193758;
  border-radius: 4px;
  background: #fff;
  color: #193758;
  cursor: pointer;
}

.cc-preview-wrap {
  overflow-y: auto;
  overflow-x: hidden;
}

.cc-preview-inner {
  background: #fff;
}

.cc-preview {
  border-collapse: collapse;
  /* 列宽严格由 colgroup 决定，长文本（尤其 nowrap 表头）不得撑开列 */
  table-layout: fixed;
}

.cc-th,
.cc-drow td {
  position: relative;
  padding: 0;
}

.cc-cell {
  display: flex;
  box-sizing: border-box;
  min-height: 24px;
  padding: 2px 6px;
  background: #fff;
  cursor: pointer;
}

.cc-cell__txt {
  pointer-events: none;
  user-select: none;
  /* 占满单元格内容宽：让 text-align 逐行对齐，与正文 rowFlex 一致；
     否则 span 宽度由最长行决定，justify-content 再把整块对齐会造成偏移 */
  width: 100%;
  box-sizing: border-box;
}

.cc-resizer {
  position: absolute;
  z-index: 2;
  opacity: 0;
}

.cc-resizer--col {
  top: 0;
  right: -3px;
  width: 6px;
  height: 100%;
  cursor: col-resize;
}

.cc-resizer--row {
  right: 0;
  bottom: -3px;
  width: 100%;
  height: 6px;
  cursor: row-resize;
}

.cc-th:hover>.cc-resizer,
.cc-drow td:hover>.cc-resizer {
  opacity: 1;
  background: rgba(25, 55, 88, 0.18);
}

.cc-del-col {
  position: absolute;
  top: 0;
  right: 0;
  z-index: 3;
  width: 16px;
  height: 16px;
  border: none;
  border-radius: 0 0 0 4px;
  background: rgba(25, 55, 88, 0.7);
  color: #fff;
  font-size: 12px;
  line-height: 16px;
  cursor: pointer;
  opacity: 0;
}

.cc-th:hover>.cc-del-col {
  opacity: 1;
}

.cc-align-mask {
  position: fixed;
  inset: 0;
  z-index: 1050;
}

.cc-align-pop {
  position: fixed;
  z-index: 1051;
  width: 220px;
  padding: 10px 12px;
  background: #fff;
  border: 1px solid #e2e6ed;
  border-radius: 6px;
  box-shadow: 0 6px 24px rgba(0, 0, 0, 0.18);
  font-size: 13px;
}

.cc-pop-title {
  font-weight: 600;
  margin-bottom: 8px;
}

.cc-align-pop__grp {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 8px;
}

.cc-align-pop__grp>span {
  color: #767c85;
  min-width: 32px;
}

.cc-pop-input {
  flex: 1;
  height: 26px;
  padding: 0 6px;
  border: 1px solid #d0d3d9;
  border-radius: 4px;
}

.cc-align-pop__grp button {
  min-width: 28px;
  height: 26px;
  border: 1px solid #d0d3d9;
  border-radius: 4px;
  background: #fff;
  cursor: pointer;
}

.cc-align-pop__grp button.is-active {
  border-color: #193758;
  background: rgba(25, 55, 88, 0.12);
  color: #193758;
}

.cc-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 12px;
}

.cc-actions button {
  height: 30px;
  padding: 0 16px;
  border: 1px solid #d0d3d9;
  border-radius: 4px;
  background: #fff;
  cursor: pointer;
}

.cc-actions button:first-child {
  border-color: #193758;
  background: #193758;
  color: #fff;
}

/* 防御宿主全局 reset 覆盖原生 checkbox */
.cc-dialog input[type='checkbox'] {
  display: inline-block !important;
  width: 14px !important;
  height: 14px !important;
  opacity: 1 !important;
  visibility: visible !important;
  appearance: checkbox !important;
  vertical-align: middle;
  cursor: pointer;
  accent-color: #193758;
}
</style>
