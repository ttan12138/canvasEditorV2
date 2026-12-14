import { ElementType } from '../../../../dataset/enum/Element'
import { ControlComponent, ControlType } from '../../../../dataset/enum/Control'
import { WRAP, ZERO } from '../../../../dataset/constant/Common'
import { DeepRequired } from '../../../../interface/Common'
import { IEditorOption } from '../../../../interface/Editor'
import { IElement, ITableRowFragment } from '../../../../interface/Element'
import { IPositionContext } from '../../../../interface/Position'
import { IRow } from '../../../../interface/Row'
import { ITd } from '../../../../interface/table/Td'
import { getIsEmbedTable } from '../../../../utils/element'
import { Draw } from '../../Draw'
import { TableParticle } from './TableParticle'

// 表格分页：跨页表格在渲染层的行拆分（分页/分栏片段计算）
// 与 maxPageNo 截断裁剪。数据层始终保持单一表格
export class TablePaging {
  private draw: Draw
  private options: DeepRequired<IEditorOption>
  private tableParticle: TableParticle

  constructor(draw: Draw) {
    this.draw = draw
    this.options = draw.getOptions()
    this.tableParticle = draw.getTableParticle()
  }

  // 表格跨页时在渲染层拆分行：数据层始终保持单一表格，
  // 仅将跨页表格的行记录拆分为按页片段（超高单元格按内容行行内拆分）
  public splitTableRowAcrossPages(rowList: IRow[]): IRow[] {
    const { scale } = this.options
    // 整行取舍容差（文档单位，≈4px）：逐行 px 取整会让“本可放下的整行”累计高出
    // 可用高度最多约数 px，此容差吸收该取整噪声，避免 0.x px 误差误判少放/多放一整行。
    // 拆分与渲染共用同一容差（≈1px），保证拆分点对齐整行且与渲染窗口一致，
    // 不被逐行 px 取整的亚 px 噪声误判少放一整行。
    const TOL_DOC = 1 / scale
    // 分栏布局：行落位以（页码, 栏索引）槽位推进，与 _computePageList 规则一致
    const columnLayout = this.draw.getColumnLayout(this.options.paperDirection)
    const columnCount = columnLayout?.count || 1
    const isColumnEnabled = columnCount > 1
    // 分页结果尚未生成，按分页符跟踪方向
    let curDirection = this.options.paperDirection
    let curPageLimit = this.draw.getHeight(curDirection)
    let pageNo = 0
    let currentColumn = 0
    // 与 _computePageList 保持一致的页面填充累计语义
    let pageHeight = this.draw.getMainOuterHeight(0, curDirection)
    const newRowList: IRow[] = []
    // 是否已发生表格拆分（之后行的栏索引需按实际填充重新推导）
    let hasSplitTable = false
    for (let i = 0; i < rowList.length; i++) {
      const row = rowList[i]
      // 行内表格元素：独占行表格为行内唯一元素，非独占行表格可与文字同行。
      // 一行内存在多个表格时无法按片段拆分，按普通行透传
      const tableIndex = row.elementList.findIndex(
        element => element.type === ElementType.TABLE
      )
      const isMultiTable =
        ~tableIndex &&
        row.elementList.findIndex(
          (element, index) =>
            index > tableIndex && element.type === ElementType.TABLE
        ) !== -1
      const element =
        ~tableIndex && !isMultiTable ? row.elementList[tableIndex] : undefined
      const trList = element?.trList
      // 上一行是分页符则当前行另起新页
      const isPrePageBreak = !!rowList[i - 1]?.isPageBreak
      // 上一行为分页符时进入下一节
      const preBreakDirection = isPrePageBreak
        ? rowList[i - 1].paperDirection || this.options.paperDirection
        : null
      // 推进到下一个槽位：分栏时优先换栏，否则换页
      const advanceSlot = () => {
        if (isColumnEnabled && currentColumn < columnCount - 1) {
          currentColumn++
        } else {
          pageNo++
          currentColumn = 0
        }
        pageHeight = this.draw.getMainOuterHeight(pageNo, curDirection)
      }
      // 非表格行透传（与 _computePageList 一致：显式换栏重置页高，溢出换槽）
      const passThrough = () => {
        if (
          isColumnEnabled &&
          row.columnIndex !== undefined &&
          row.columnIndex > currentColumn &&
          !hasSplitTable
        ) {
          currentColumn = row.columnIndex
          pageHeight = this.draw.getMainOuterHeight(pageNo, curDirection)
        }
        if (
          row.height + (row.offsetY || 0) + pageHeight > curPageLimit ||
          isPrePageBreak
        ) {
          if (preBreakDirection) {
            curDirection = preBreakDirection
            curPageLimit = this.draw.getHeight(curDirection)
          }
          advanceSlot()
        }
        // 拆分后行的栏索引按实际填充重新推导
        if (isColumnEnabled) row.columnIndex = currentColumn
        pageHeight += row.height + (row.offsetY || 0)
        newRowList.push(row)
      }
      const isHiddenTable =
        element?.type === ElementType.TABLE &&
        (element.hide ||
          element.control?.hide ||
          (element.area?.hide && !this.draw.isAreaHideDisabled()) ||
          this.draw.getTraceParticle().isTraceHidden(element)) &&
        !this.draw.isDesignMode()
      if (!element || !trList?.length || isHiddenTable) {
        passThrough()
        continue
      }
      const rowMargin = this.draw.getElementRowMargin(element)
      const rowMarginHeight = rowMargin * 2
      // 非独占行表格：片段行需携带表格前后的同行文字
      const isEmbed = getIsEmbedTable(element)
      const rowElement = row.elementList[tableIndex]
      // 表格可视顶部相对行顶的偏移。非独占行表格拆分后同行文字统一顶端对齐，
      // 否则居中/底端对齐会把片段行撑成整表高度
      const tableTopOffset = isEmbed ? rowMargin : 0
      // 同行文字的上伸与底部（相对行顶）
      let textBottom = 0
      let textAscent = 0
      if (isEmbed) {
        let textDescent = 0
        for (const elementItem of row.elementList) {
          if (elementItem === rowElement) continue
          const { boundingBoxAscent, boundingBoxDescent } = elementItem.metrics
          if (boundingBoxAscent > textAscent) textAscent = boundingBoxAscent
          if (boundingBoxDescent > textDescent) textDescent = boundingBoxDescent
        }
        textBottom = rowMargin + textAscent + textDescent
      }
      // 非独占行表格片段行高：表格可视偏移 + 片段高度，与同行文字取较大值
      const getEmbedFragmentHeight = (fragHeight: number, hasText: boolean) =>
        Math.max(hasText ? textBottom : 0, tableTopOffset + fragHeight) +
        rowMargin
      // 片段上下预留高度（表格可视偏移、行间距、首片段段前偏移、续页回显表头）
      const getEmbedReservedHeight = (
        isFirstFragment: boolean,
        repeatHeightValue: number
      ) =>
        rowMargin +
        tableTopOffset +
        (isFirstFragment ? row.offsetY || 0 : repeatHeightValue * scale)
      // 行高前缀和（未缩放）：拆分循环内直接取行起点，避免重复累计
      const trHeightPrefix: number[] = [0]
      for (let r = 0; r < trList!.length; r++) {
        trHeightPrefix.push(trHeightPrefix[r] + trList![r].height!)
      }
      // 跨行合并单元格索引（rowspan > 1）：整表一次性收集，
      // 拆分适应度计算与片段进位枚举复用，避免逐次全表扫描
      const rowspanTdList: ITd[] = []
      for (const tr of trList!) {
        for (const td of tr.tdList) {
          if (td.rowspan > 1) {
            rowspanTdList.push(td)
          }
        }
      }
      // 整页可用于表格内容的高度（与片段 availableTotal 同口径：curPageLimit 为缩放值，
      // getMainOuterHeight 与 rowMarginHeight 亦按原逻辑参与扣减）
      const pageContentHeight =
        curPageLimit -
        this.draw.getMainOuterHeight(0, curDirection) -
        rowMarginHeight
      // 连续分页（按当前页剩余空间展示纯文字内容行）只放开安全内容：
      // 纯文本、空、非图片文本控件；图片/表格/复选框等仍走原有整行下移语义。
      const isEmptyTextElement = (el: IElement) =>
        el.value === WRAP || el.value === ZERO
      const isContinuousTextElement = (el: IElement) => {
        if (isEmptyTextElement(el)) return true
        if (el.type === ElementType.CONTROL) {
          const control = el.control
          if (
            !control ||
            control.type !== ControlType.TEXT ||
            control.imageControl
          ) {
            return false
          }
          if (
            control.value &&
            !control.value.every(value => isContinuousTextElement(value))
          ) {
            return false
          }
          if (
            Array.isArray(control.placeholder) &&
            !control.placeholder.every(placeholder =>
              isContinuousTextElement(placeholder)
            )
          ) {
            return false
          }
          return true
        }
        if (el.type && el.type !== ElementType.TEXT) return false
        if (!el.controlId && !el.controlComponent) return true
        return (
          el.control?.type === ControlType.TEXT &&
          !el.control.imageControl &&
          (!el.controlComponent ||
            el.controlComponent === ControlComponent.PREFIX ||
            el.controlComponent === ControlComponent.PRE_TEXT ||
            el.controlComponent === ControlComponent.PLACEHOLDER ||
            el.controlComponent === ControlComponent.VALUE ||
            el.controlComponent === ControlComponent.POST_TEXT ||
            el.controlComponent === ControlComponent.POSTFIX)
        )
      }
      const isEmptyTd = (td: ITd) =>
        !td.value.length || td.value.every(isEmptyTextElement)
      const isContinuousTextTd = (td: ITd) =>
        !td.hasChild &&
        !td.childTables &&
        td.value.every(isContinuousTextElement)
      // 拆分相关单元格：本行单元格 + 覆盖本行的跨行合并单元格
      const getSplitRelevantTdList = (trIndex: number) => {
        const tdList = [...trList![trIndex].tdList]
        for (const td of rowspanTdList) {
          if (td.rowIndex! < trIndex && td.rowIndex! + td.rowspan > trIndex) {
            tdList.push(td)
          }
        }
        return tdList
      }
      // 行内拆分条件：
      // 1) 纯文字/空/文本控件且切分边界不跨越 rowSpan 内容行时，按当前页剩余空间拆行；
      // 2) 其它内容仅当整行高度超过一整页可用高度（整页都放不下）时才允许行内拆分；
      //    否则整行移到下一页，避免短行被拆成续排片段后溢出、重叠。
      const canSplitMidRow = (trIndex: number, boundaryY?: number) => {
        const hasContent = getSplitRelevantTdList(trIndex).some(
          td => !!td.rowList?.length
        )
        if (!hasContent) return false
        if (
          boundaryY !== undefined &&
          canUseContinuousSplit(trIndex, boundaryY)
        ) {
          return true
        }
        return trList![trIndex].height! * scale > pageContentHeight
      }
      // 连续拆分行：所有相关单元格均为安全内容，且至少一个非空单元格有内容行
      const isContinuousRow = (trIndex: number) => {
        const tdList = getSplitRelevantTdList(trIndex)
        return (
          tdList.some(td => !isEmptyTd(td) && !!td.rowList?.length) &&
          tdList.every(isContinuousTextTd)
        )
      }
      // 续留行盒最小高度（未缩放，避免产生空盒碎页）
      const { defaultSize } = this.options
      const tdPadding = element.tdPadding ?? this.options.table.tdPadding
      const minContinuationHeight = tdPadding[0] + tdPadding[2] + defaultSize
      // 拆分适应度：窗口内可容纳内容行数、续页是否有剩余内容、内容实际消耗高度
      // 注意：窗口、行高、返回值均为未缩放单位（与 td.y/tr.height 一致）
      const getSplitFitInfo = (
        trIndex: number,
        windowHeight: number,
        visibleTopFull: number,
        isContinuous = false
      ) => {
        const trY = trHeightPrefix[trIndex]
        const tdList = getSplitRelevantTdList(trIndex)
        // 仅当同行存在真实文本时，空单元格才不参与行数约束；
        // 整行皆空仍沿用旧口径，避免改变无内容表格的既有分页行为。
        const hasNonEmptyTd = isContinuous && tdList.some(td => !isEmptyTd(td))
        let fit = 0
        let hasRemaining = false
        let consumedHeight = 0
        for (const td of tdList) {
          // 单元格在整表坐标系中的窗口（可视区与本单元格区域的交集）
          const tdWindowEnd = Math.min(td.height!, trY + windowHeight - td.y!)
          const tdWindowStart = Math.max(0, visibleTopFull - td.y!)
          if (tdWindowEnd <= tdWindowStart) continue
          // 短单元格（无 rowList）按窗口求交被完整绘制在每个片段中，
          // 不参与行内拆分约束，避免 td.rowList 为空导致越界/误判。
          if (!td.rowList?.length) continue
          // 连续分页时同行有真实文本则忽略空 td，否则仅含换行的空 td 会把 fit 限制为 1。
          if (hasNonEmptyTd && isEmptyTd(td)) continue
          // 文档单位整行判定（与渲染共用归一化前缀）：消除缩放浮点/逐行 px
          // 取整误差，保证拆分点对齐整行且与渲染窗口完全一致，不随 scale 抖动。
          const prefix = this.tableParticle.getTdRowDocPrefix(td)
          // 与渲染共用同一整行取舍容差 TOL_DOC，保证拆分点对齐整行且与渲染窗口一致，
          // 不被逐行 px 取整的 ~数 px 噪声误判少放一整行。
          let startLine = 0
          while (
            startLine < prefix.length - 1 &&
            prefix[startLine + 1] <= tdWindowStart + TOL_DOC
          ) {
            startLine++
          }
          let endLine = startLine
          while (
            endLine < prefix.length - 1 &&
            prefix[endLine + 1] <= tdWindowEnd + TOL_DOC
          ) {
            endLine++
          }
          const fitLines = endLine - startLine
          // 本窗口连一整行都放不下：不能在此拆分，交给上层整行下移/续排推进保障
          if (fitLines <= 0) continue
          fit = Math.max(fit, fitLines)
          if (endLine < td.rowList!.length) hasRemaining = true
          // 拆分点（相对行顶）：本单元格顶 + 末包含整行底；对齐整行，不带入下内边距，
          // 续排窗口起点恰为该行底，与下一片段窗口起始行衔接，无重叠无空隙。
          const contentBottom = td.y! + prefix[endLine] - trY
          consumedHeight = Math.max(consumedHeight, contentBottom)
        }
        return { fit, hasRemaining, consumedHeight }
      }
      // 跨行合并单元格的内容行边界是否落在切分边界中间：
      // 边界可传行底（原逻辑）或行内拆分高度（连续分页），
      // 否则续页上移/裁剪会丢文字顶部/底部，应整行移到下一页再按完整行绘制。
      const hasRowspanContentLineCrossing = (
        trIndex: number,
        boundaryY = trHeightPrefix[trIndex + 1]
      ) => {
        for (const td of rowspanTdList) {
          if (td.rowIndex! > trIndex) continue
          if (td.rowIndex! + td.rowspan <= trIndex) continue
          const relativeBoundary = boundaryY - td.y!
          if (
            relativeBoundary <= TOL_DOC ||
            relativeBoundary >= td.height! - TOL_DOC
          ) {
            continue
          }
          const prefix = this.tableParticle.getTdRowDocPrefix(td)
          // prefix[k] 是第 k 行底；内容行区间是 [prefix[k - 1], prefix[k]]。
          // 判断表格行边界是否落在某条内容行内部，必须用相邻两条边界。
          for (let k = 1; k < prefix.length; k++) {
            if (
              prefix[k - 1] < relativeBoundary - TOL_DOC &&
              prefix[k] > relativeBoundary + TOL_DOC
            ) {
              return true
            }
          }
        }
        return false
      }
      const canUseContinuousSplit = (trIndex: number, boundaryY: number) =>
        isContinuousRow(trIndex) &&
        !hasRowspanContentLineCrossing(trIndex, boundaryY)
      const firstRowContentCrossing = hasRowspanContentLineCrossing(0)
      // 表格起始槽位：分页符或当前页容不下第一行时移至下一槽位（可行内拆分则留在当前页）
      let fragPageNo = pageNo
      let fragColumn = currentColumn
      let fragPageHeight = pageHeight
      // 表格显式换栏（栏索引大于当前栏）：从下一栏顶部开始
      if (
        isColumnEnabled &&
        row.columnIndex !== undefined &&
        row.columnIndex > currentColumn
      ) {
        fragColumn = row.columnIndex
        fragPageHeight = this.draw.getMainOuterHeight(fragPageNo, curDirection)
      }
      const tableExceedsCurrentPage =
        fragPageHeight + rowMarginHeight + element.height! * scale >
        curPageLimit
      // 仅当本页剩余高度不足以跨过首行后的下一个表格行边界时，才会把跨行内容行切成半行。
      const firstRowBoundaryWouldCut =
        firstRowContentCrossing &&
        (curPageLimit - fragPageHeight - rowMarginHeight) / scale <
          (trHeightPrefix[2] ?? trHeightPrefix[1] + defaultSize) - TOL_DOC
      // 片段槽位推进：分栏时优先换栏，否则换页
      const advanceFragSlot = () => {
        if (isColumnEnabled && fragColumn < columnCount - 1) {
          fragColumn++
        } else {
          fragPageNo++
          fragColumn = 0
        }
        fragPageHeight = this.draw.getMainOuterHeight(fragPageNo, curDirection)
      }
      if (isPrePageBreak) {
        if (preBreakDirection) {
          curDirection = preBreakDirection
          curPageLimit = this.draw.getHeight(curDirection)
        }
        advanceFragSlot()
      } else if (
        isEmbed
          ? fragPageHeight +
              (row.offsetY || 0) +
              getEmbedFragmentHeight(
                trList[0].height! * scale,
                tableIndex > 0
              ) >
            curPageLimit
          : fragPageHeight + trList![0].height! * scale + rowMarginHeight >
              curPageLimit ||
            (firstRowBoundaryWouldCut && tableExceedsCurrentPage)
      ) {
        const firstTrAvailable = isEmbed
          ? curPageLimit - fragPageHeight - getEmbedReservedHeight(true, 0)
          : curPageLimit - fragPageHeight - rowMarginHeight
        const firstSplitBoundary = trHeightPrefix[0] + firstTrAvailable / scale
        const useContinuousFirst = canUseContinuousSplit(0, firstSplitBoundary)
        const { fit, hasRemaining, consumedHeight } = canSplitMidRow(
          0,
          useContinuousFirst ? firstSplitBoundary : undefined
        )
          ? getSplitFitInfo(0, firstTrAvailable / scale, 0, useContinuousFirst)
          : { fit: 0, hasRemaining: false, consumedHeight: 0 }
        // 第一行可行内拆分时留在当前页（规则同拆分循环）
        let endSplitHeight = -1
        if (fit >= 1) {
          if (hasRemaining) {
            // 容差内不截断到整行边界以下，否则渲染窗口按同行边界切片会与拆分点错位
            endSplitHeight = Math.min(
              consumedHeight,
              firstTrAvailable / scale + TOL_DOC
            )
            if (trList![0].height! - endSplitHeight < minContinuationHeight) {
              endSplitHeight = trList![0].height! - minContinuationHeight
            }
          } else if (
            trList![0].height! - firstTrAvailable / scale >=
            minContinuationHeight
          ) {
            endSplitHeight = firstTrAvailable / scale + TOL_DOC
          }
        }
        // 连续分页最终拆分点仍需保证不切断 rowSpan 内容行
        if (
          endSplitHeight > 0 &&
          useContinuousFirst &&
          hasRowspanContentLineCrossing(0, trHeightPrefix[0] + endSplitHeight)
        ) {
          endSplitHeight = -1
        }
        // 非独占行表格：同行文字本身放不下时（文字决定行高）同样移至下一槽位
        const isEmbedTextOverflow =
          isEmbed &&
          fragPageHeight +
            (row.offsetY || 0) +
            getEmbedFragmentHeight(endSplitHeight * scale, tableIndex > 0) >
            curPageLimit
        if (endSplitHeight <= 0 || isEmbedTextOverflow) {
          advanceFragSlot()
        }
      }
      // 整表未超出当前页时不拆分
      const tableHeight = element.height! * scale
      const isWholeFit = isEmbed
        ? fragPageHeight + (row.offsetY || 0) + row.height <= curPageLimit
        : fragPageHeight + rowMarginHeight + tableHeight <= curPageLimit
      if (isWholeFit) {
        passThrough()
        continue
      }
      // 计算片段（每槽尽量铺满；超高单元格按内容行行内拆分）
      const fragments: {
        startTrIndex: number
        endTrIndex: number
        startSplitTrOffset?: number
        endSplitTrHeight?: number
        columnIndex?: number
      }[] = []
      let start = 0
      // 当前起始行在之前页已消耗的高度（未缩放）
      let pendingOffset = 0
      // 片段落位槽位
      let slotPageNo = fragPageNo
      let slotColumn = fragColumn
      let cutPageHeight = fragPageHeight
      const repeatTrIndexes: number[] = []
      let repeatHeight = 0
      let isSplitAborted = false
      while (start < trList!.length) {
        const isFirstFragment = fragments.length === 0
        if (!isFirstFragment) {
          // 推进到下一个槽位并取其页高
          if (isColumnEnabled && slotColumn < columnCount - 1) {
            slotColumn++
          } else {
            slotPageNo++
            slotColumn = 0
          }
          cutPageHeight = this.draw.getMainOuterHeight(slotPageNo, curDirection)
          if (fragments.length === 1) {
            // 续页回显表头：首页片段范围内的分页重复行
            for (let r = 0; r < fragments[0].endTrIndex; r++) {
              const tr = trList![r]
              if (tr.pagingRepeat) {
                repeatTrIndexes.push(r)
                repeatHeight += tr.height!
              }
            }
            // 回显表头占满续页可用高度时禁用回显：
            // 保证每页至少容纳一行内容，避免续排行拆分无法推进
            if (
              repeatTrIndexes.length &&
              curPageLimit -
                cutPageHeight -
                rowMarginHeight -
                repeatHeight * scale <
                minContinuationHeight * scale
            ) {
              repeatTrIndexes.length = 0
              repeatHeight = 0
            }
          }
        }
        // 预留高度：行间距、续页回显表头（非独占行表格另计表格可视偏移与首片段段前偏移）
        const reserved = isEmbed
          ? getEmbedReservedHeight(isFirstFragment, repeatHeight)
          : rowMarginHeight + (isFirstFragment ? 0 : repeatHeight * scale)
        // 本页可用于表格内容的高度
        const availableTotal = curPageLimit - cutPageHeight - reserved
        // 可用高度不足一行内容（极端页高/页边距）：
        // 放弃拆分，整表按原行透出，避免续排行拆分循环无法推进
        if (availableTotal < minContinuationHeight * scale) {
          isSplitAborted = true
          break
        }
        // 当前片段可视区顶部（整表坐标）
        const visibleTopFull = trHeightPrefix[start] + pendingOffset
        // 续排行仍然超页：按内容行继续行内拆分
        if (pendingOffset > 0) {
          const remainScaled = (trList![start].height! - pendingOffset) * scale
          if (remainScaled > availableTotal) {
            const windowHeight = pendingOffset + availableTotal / scale
            const splitBoundary = trHeightPrefix[start] + windowHeight
            const useContinuous = canUseContinuousSplit(start, splitBoundary)
            const { fit, hasRemaining, consumedHeight } = getSplitFitInfo(
              start,
              windowHeight,
              visibleTopFull,
              useContinuous
            )
            let endOffset = windowHeight
            if (fit >= 1 && hasRemaining) {
              const candidate = Math.min(consumedHeight, windowHeight)
              // 连续分页候选点若切断 rowSpan 内容行，则回退到已校验安全的窗口底
              const isCandidateSafe =
                !useContinuous ||
                !hasRowspanContentLineCrossing(
                  start,
                  trHeightPrefix[start] + candidate
                )
              if (isCandidateSafe) {
                endOffset = candidate
                // 给续留行盒留足最小高度（保底不少于已消耗高度，防止无法推进）
                if (trList![start].height! - endOffset < minContinuationHeight) {
                  endOffset = Math.max(
                    pendingOffset + 1,
                    trList![start].height! - minContinuationHeight
                  )
                }
              }
            }
            // 推进保障：每轮拆分必须消耗新的高度，不允许原地踏步
            if (endOffset <= pendingOffset) {
              endOffset = pendingOffset + 1
            }
            fragments.push({
              startTrIndex: start,
              endTrIndex: start + 1,
              startSplitTrOffset: pendingOffset,
              endSplitTrHeight: endOffset,
              columnIndex: slotColumn
            })
            pendingOffset = endOffset
            continue
          }
        }
        // 起始行（可能为续排行）之后的行逐行填充
        let accHeight =
          pendingOffset > 0
            ? (trList![start].height! - pendingOffset) * scale
            : 0
        let end = pendingOffset > 0 ? start + 1 : start
        let endSplitTrHeight: number | undefined
        let isAbort = false
        let isFinished = false
        while (true) {
          if (end >= trList!.length) {
            isFinished = true
            break
          }
          const trHeight = trList![end].height! * scale
          if (accHeight + trHeight <= availableTotal) {
            accHeight += trHeight
            end++
            continue
          }
          // 当前行放不下：优先尝试行内拆分（纯文字行按剩余空间续排，其它仅超高行）
          const available = availableTotal - accHeight
          const splitBoundary = trHeightPrefix[end] + available / scale
          const useContinuous = canUseContinuousSplit(end, splitBoundary)
          if (canSplitMidRow(end, useContinuous ? splitBoundary : undefined)) {
            const { fit, hasRemaining, consumedHeight } = getSplitFitInfo(
              end,
              available / scale,
              visibleTopFull,
              useContinuous
            )
            let candidate = -1
            if (fit >= 1) {
              if (hasRemaining) {
                // 续页还有内容：拆分点取实际消耗高度，并给续留行盒留足最小高度；
                // 容差内不截断到整行边界以下，保证与渲染窗口切片行数一致
                candidate = Math.min(
                  consumedHeight,
                  available / scale + TOL_DOC
                )
                if (trList![end].height! - candidate < minContinuationHeight) {
                  candidate = trList![end].height! - minContinuationHeight
                }
              } else if (
                trList![end].height! - available / scale >=
                minContinuationHeight
              ) {
                // 内容全部放下且续留行盒非碎页：按可用高度拆分填满页面
                candidate = available / scale + TOL_DOC
              }
            }
            if (
              candidate > 0 &&
              useContinuous &&
              hasRowspanContentLineCrossing(end, trHeightPrefix[end] + candidate)
            ) {
              candidate = -1
            }
            if (candidate > 0) {
              endSplitTrHeight = candidate
              break
            }
          }
          // 行边界切分（跨行合并单元格按窗口裁剪续排）
          if (end <= start) {
            // 首行即无法切分：首个片段即失败则整表放弃拆分，否则剩余行作为末片段
            if (!fragments.length) {
              isAbort = true
            } else {
              end = trList!.length
              isFinished = true
            }
          }
          break
        }
        if (isAbort) {
          isSplitAborted = true
          break
        }
        fragments.push({
          startTrIndex: start,
          endTrIndex: endSplitTrHeight !== undefined ? end + 1 : end,
          startSplitTrOffset: pendingOffset || undefined,
          endSplitTrHeight,
          columnIndex: slotColumn
        })
        start = end
        pendingOffset = endSplitTrHeight ?? 0
        if (isFinished) break
      }
      if (isSplitAborted) {
        passThrough()
        continue
      }
      hasSplitTable = true
      // 发射片段行（首片段外的每个片段各占一个槽位）
      // 非独占行表格：首片段携带表格前文字，末片段携带表格后文字
      const prefixElementList = isEmbed
        ? row.elementList.slice(0, tableIndex)
        : []
      const suffixElementList = isEmbed
        ? row.elementList.slice(tableIndex + 1)
        : []
      // 前缀宽度：续片段以此作为横向偏移，表格位置与首片段保持一致
      const prefixWidth = prefixElementList.reduce(
        (width, elementItem) =>
          width +
          (elementItem.left || 0) +
          (elementItem.translateX || 0) * scale +
          elementItem.metrics.width,
        0
      )
      let skipHeight = 0
      let skipIndex = 0
      for (let f = 0; f < fragments.length; f++) {
        const fragment = fragments[f]
        const isFirstFragment = f === 0
        const isLastFragment = f === fragments.length - 1
        const fragRepeatTrIndexes =
          !isFirstFragment && repeatTrIndexes.length
            ? repeatTrIndexes
            : undefined
        const fragRepeatHeight = fragRepeatTrIndexes ? repeatHeight : 0
        // 片段内容高度：行内拆分行按可见高度计算（与绘制/位置层同一口径）
        const contentHeight = this.tableParticle.getFragmentContentHeight(
          element,
          fragment
        )
        const fragHeight = (contentHeight + fragRepeatHeight) * scale
        const hasText = !!(
          (isFirstFragment && prefixElementList.length) ||
          (isLastFragment && suffixElementList.length)
        )
        newRowList.push({
          ...row,
          height: isEmbed
            ? getEmbedFragmentHeight(fragHeight, hasText)
            : // 片段底部留白同样使用可配置的块间距（非首片段 offsetY 已为 0，仅底部生效）
              fragHeight + this.draw.getTableBlockMargin(element),
          // 非独占行表格：片段行基线与表格度量按顶端对齐重算
          ...(isEmbed ? { ascent: rowMargin + textAscent } : {}),
          offsetY: isFirstFragment ? row.offsetY : 0,
          // 正文首表格固定上移量仅在首片段生效，避免后续页片段重叠页眉
          anchorTopOffset: isFirstFragment ? row.anchorTopOffset : undefined,
          // 列表标记仅在首片段绘制
          isList: isFirstFragment ? row.isList : false,
          // 分栏布局下片段落位到对应栏
          ...(isColumnEnabled ? { columnIndex: fragment.columnIndex } : {}),
          // 续片段从表格元素起始，前缀宽度转为横向偏移
          ...(!isFirstFragment
            ? {
                startIndex: row.startIndex + tableIndex,
                offsetX: (row.offsetX || 0) + prefixWidth,
                width: row.width - prefixWidth
              }
            : {}),
          elementList: [
            ...(isFirstFragment ? prefixElementList : []),
            {
              ...rowElement,
              metrics: {
                width: rowElement.metrics.width,
                height: fragHeight,
                // 非独占行表格：顶部为同行文字上伸，底部为顶部加片段高度
                boundingBoxAscent: isEmbed
                  ? textAscent
                  : rowElement.metrics.boundingBoxAscent,
                boundingBoxDescent: isEmbed
                  ? textAscent + fragHeight
                  : fragHeight
              }
            },
            ...(isLastFragment ? suffixElementList : [])
          ],
          tableFragment: {
            startTrIndex: fragment.startTrIndex,
            endTrIndex: fragment.endTrIndex,
            skipHeight,
            repeatHeight: fragRepeatHeight,
            repeatTrIndexes: fragRepeatTrIndexes,
            startSplitTrOffset: fragment.startSplitTrOffset,
            endSplitTrHeight: fragment.endSplitTrHeight,
            // 带入片段的跨行合并单元格（覆盖片段起始行）
            carriedTds: rowspanTdList.length
              ? rowspanTdList.filter(
                  td =>
                    td.rowIndex! < fragment.startTrIndex &&
                    td.rowIndex! + td.rowspan > fragment.startTrIndex
                )
              : undefined
          }
        })
        // skipHeight 累计下一片段起始行之前的完整行高
        const nextStart = fragments[f + 1]?.startTrIndex ?? 0
        while (skipIndex < nextStart) {
          skipHeight += trList![skipIndex].height!
          skipIndex++
        }
      }
      // 后续行的槽位累计
      pageNo = slotPageNo
      currentColumn = slotColumn
      const lastFragRow = newRowList[newRowList.length - 1]
      pageHeight =
        this.draw.getMainOuterHeight(pageNo, curDirection) +
        lastFragRow.height +
        (lastFragRow.offsetY || 0)
    }
    // 重排行号
    for (let r = 0; r < newRowList.length; r++) {
      newRowList[r].rowIndex = r
    }
    return newRowList
  }

  // maxPageNo 截断：按片段边界裁剪表格，保留已展示片段内容。
  // 处理拆分行部分内容、跨越裁剪点的 rowspan 收缩及光标上下文迁移；
  // 返回是否有内容被保留（首个片段即超限时返回 false，应整体删除）
  public truncateTableByFragment(
    element: IElement,
    fragment: ITableRowFragment,
    elementList: IElement[]
  ): boolean {
    const { startTrIndex, startSplitTrOffset, skipHeight } = fragment
    const trList = element.trList!
    const trimmedTdSet = new Set<ITd>()
    let keepTrCount = startTrIndex
    // 裁剪点位于拆分行中间：保留该行已展示的内容行与高度
    if (startSplitTrOffset) {
      const splitTr = trList[startTrIndex]
      for (const td of splitTr.tdList) {
        if (this._trimTdContentToWindow(td, startSplitTrOffset)) {
          trimmedTdSet.add(td)
        }
        td.height = startSplitTrOffset
      }
      splitTr.height = startSplitTrOffset
      splitTr.minHeight = Math.min(
        splitTr.minHeight ?? startSplitTrOffset,
        startSplitTrOffset
      )
      // 跨入拆分行的合并单元格：按同一可见窗口裁剪内容
      const visibleBottom = skipHeight + startSplitTrOffset
      for (let r = 0; r < startTrIndex; r++) {
        for (const td of trList[r].tdList) {
          if (td.rowIndex! + td.rowspan <= startTrIndex) continue
          const windowEnd = visibleBottom - td.y!
          if (windowEnd >= td.height!) continue
          if (this._trimTdContentToWindow(td, windowEnd)) {
            trimmedTdSet.add(td)
          }
        }
      }
      keepTrCount = startTrIndex + 1
    }
    // 首个片段即超限（表格内容未展示）：整体删除
    if (!keepTrCount) return false
    // 行高前缀和：单元格高度按跨度差值计算，避免逐单元格重复求和
    const trHeightPrefix: number[] = [0]
    for (let r = 0; r < keepTrCount; r++) {
      trHeightPrefix.push(trHeightPrefix[r] + trList[r].height!)
    }
    // 跨越裁剪点的跨行合并单元格：收缩跨度；
    // 行高可能已被裁剪缩短（含恰好结束于拆分行的合并单元格），统一按跨度重算高度
    for (let r = 0; r < keepTrCount; r++) {
      for (const td of trList[r].tdList) {
        if (td.rowIndex! + td.rowspan > keepTrCount) {
          td.rowspan = keepTrCount - td.rowIndex!
        }
        td.height =
          trHeightPrefix[td.rowIndex! + td.rowspan] -
          trHeightPrefix[td.rowIndex!]
      }
    }
    element.trList = trList.slice(0, keepTrCount)
    // 同步表格高度（行数已截断，避免导出数据行高不一致）
    element.height = this.tableParticle.getTableHeight(element)
    // 修复截断后的光标上下文与选区索引
    this._repairTableContextAfterTruncate(
      element,
      keepTrCount,
      trimmedTdSet,
      elementList
    )
    return true
  }
  // 按可见窗口裁剪单元格内容与内容行（至少保留一个补偿节点，维持单元格非空约定）
  private _trimTdContentToWindow(td: ITd, windowEnd: number): boolean {
    const originalValueLength = td.value.length
    const { scale } = this.options
    const tdPadding = td.tdPadding ?? this.options.table.tdPadding
    let [, endLine] = this.tableParticle.getTdLineRangeBySplitWindow(
      td,
      0,
      Math.max(0, windowEnd)
    )
    // 裁剪后内容自然高度（内边距 + 内容行）不得超出行盒，
    // 防止下次渲染按内容重新长高导致保留行再次被截断（截断震荡）。
    // 与拆分/渲染共用归一化前缀与同一容差，避免逐行 px 取整在此处再次少裁/多裁一行。
    const rowList = td.rowList!
    const tdPaddingHeight = tdPadding[0] + tdPadding[2]
    let accHeight = 0
    let fitLine = 0
    for (let i = 0; i < endLine; i++) {
      const nextHeight = accHeight + rowList[i].height / scale
      if (tdPaddingHeight + nextHeight > windowEnd) break
      accHeight = nextHeight
      fitLine = i + 1
    }
    endLine = fitLine
    const endElementIndex =
      endLine < rowList.length ? rowList[endLine].startIndex : td.value.length
    if (!endElementIndex) {
      const { trId, tableId } = td.value[0] || {}
      td.value = [{ value: ZERO, tdId: td.id, trId, tableId }]
      // 同步重建内容行，避免位置/绘制使用过期行信息
      td.rowList = this.draw.computeRowList({
        innerWidth: (td.width! - (tdPadding[1] + tdPadding[3])) * scale,
        elementList: td.value,
        isFromTable: true,
        isPagingMode: this.draw.getIsPagingMode()
      })
      return true
    }
    // 内容与内容行同步裁剪，避免位置/绘制使用过期行信息
    td.value = td.value.slice(0, endElementIndex)
    td.rowList = rowList.slice(0, endLine)
    return endElementIndex < originalValueLength
  }
  // maxPageNo 截断后修复表格光标上下文与选区：
  // 被裁剪行的光标迁移到末尾可见单元格并重建干净上下文；
  // 嵌套表格路径失效时折叠到外层单元格；选区索引收缩到保留范围内
  private _repairTableContextAfterTruncate(
    element: IElement,
    keepTrCount: number,
    trimmedTdSet: Set<ITd>,
    elementList: IElement[]
  ) {
    // 跨行列选区存在被删除端点时直接折叠，避免合并单元格下将 tdIndex
    // 误当作物理列号映射到错误单元格（与光标上下文无关，需独立修复）
    const range = this.draw.getRange().getRange()
    if (
      range.isCrossRowCol &&
      range.tableId === element.id &&
      ((range.startTrIndex ?? 0) >= keepTrCount ||
        (range.endTrIndex ?? 0) >= keepTrCount)
    ) {
      const cursorTd = this.draw
        .getPosition()
        .getTableTdByContext(
          elementList,
          this.draw.getPosition().getPositionContext()
        )
      const collapseIndex = Math.max(0, (cursorTd?.value.length ?? 1) - 1)
      this.draw.getRange().setRange(collapseIndex, collapseIndex)
    }
    const positionContext = this.draw.getPosition().getPositionContext()
    if (!positionContext.isTable) return
    // 嵌套表格时以路径根节点（外层表格）判断所在行是否被裁剪
    const pathRoot = positionContext.tablePath?.[0]
    const contextTableIndex = pathRoot ? pathRoot.index : positionContext.index
    const contextTrIndex = pathRoot ? pathRoot.trIndex : positionContext.trIndex
    if (
      contextTableIndex === undefined ||
      elementList[contextTableIndex] !== element
    ) {
      return
    }
    const rootTrIndex = pathRoot?.trIndex ?? positionContext.trIndex
    const rootTdIndex = pathRoot?.tdIndex ?? positionContext.tdIndex
    const rootTd =
      rootTrIndex !== undefined && rootTdIndex !== undefined
        ? element.trList?.[rootTrIndex]?.tdList[rootTdIndex]
        : undefined
    if (rootTd && trimmedTdSet.has(rootTd)) {
      // 当前单元格内容被裁剪后，元素命中状态可能指向已删除内容。
      // 仅保留表格结构定位，避免后续删除/方向键误走图片或控件分支。
      this.draw.getPosition().setPositionContext({
        isTable: true,
        index: positionContext.index,
        trIndex: positionContext.trIndex,
        tdIndex: positionContext.tdIndex,
        tdId: positionContext.tdId,
        trId: positionContext.trId,
        tableId: positionContext.tableId,
        tablePath: positionContext.tablePath
      })
    }
    if (contextTrIndex !== undefined && contextTrIndex >= keepTrCount) {
      // 光标所在行被裁剪：迁移到末尾实际可见单元格（含跨行覆盖该行的单元格）
      const visibleTdList = this.tableParticle.getTdListByRowIndex(
        element.trList!,
        keepTrCount - 1
      )
      const lastTd = visibleTdList[visibleTdList.length - 1]
      if (lastTd) {
        // 构造干净上下文（丢弃旧单元格的元素命中状态），嵌套折叠到外层单元格
        const cleanContext: IPositionContext = {
          isTable: true,
          index: contextTableIndex,
          tablePath: pathRoot ? [pathRoot] : undefined
        }
        this.draw
          .getPosition()
          .setPositionContext(
            this.draw
              .getPosition()
              .buildTablePositionContext(
                cleanContext,
                element,
                lastTd.rowIndex!,
                lastTd.tdIndex!
              )
          )
        // 跨单元格迁移后原选区失效：折叠为末尾内容处的光标
        this.draw
          .getRange()
          .setRange(
            Math.max(0, lastTd.value.length - 1),
            Math.max(0, lastTd.value.length - 1)
          )
      } else {
        this.draw.getPosition().setPositionContext({ isTable: false })
      }
    } else if (pathRoot) {
      // 根行保留但嵌套表格可能已被内容裁剪：校验完整路径，失效则折叠到外层单元格
      const cursorTd = this.draw
        .getPosition()
        .getTableTdByContext(elementList, positionContext)
      if (!cursorTd) {
        const cleanContext: IPositionContext = {
          isTable: true,
          index: contextTableIndex,
          tablePath: [pathRoot]
        }
        this.draw
          .getPosition()
          .setPositionContext(
            this.draw
              .getPosition()
              .buildTablePositionContext(
                cleanContext,
                element,
                pathRoot.trIndex,
                pathRoot.tdIndex
              )
          )
      }
    }
    // 光标所在单元格内容被裁短时，选区索引收缩到保留范围内
    const cursorTd = this.draw
      .getPosition()
      .getTableTdByContext(
        elementList,
        this.draw.getPosition().getPositionContext()
      )
    if (cursorTd) {
      const maxIndex = cursorTd.value.length - 1
      const { startIndex, endIndex, isCrossRowCol } = this.draw
        .getRange()
        .getRange()
      if (
        !isCrossRowCol &&
        maxIndex >= 0 &&
        (startIndex > maxIndex || endIndex > maxIndex)
      ) {
        this.draw
          .getRange()
          .setRange(
            Math.min(startIndex, maxIndex),
            Math.min(endIndex, maxIndex)
          )
      }
    }
  }
}
