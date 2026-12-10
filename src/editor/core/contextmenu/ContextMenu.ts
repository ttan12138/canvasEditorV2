import { NAME_PLACEHOLDER } from '../../dataset/constant/ContextMenu'
import { EDITOR_COMPONENT, EDITOR_PREFIX } from '../../dataset/constant/Editor'
import { EditorComponent, EditorMode } from '../../dataset/enum/Editor'
import { DeepRequired } from '../../interface/Common'
import { IEditorOption } from '../../interface/Editor'
import { IElement } from '../../interface/Element'
import {
  IContextMenuContext,
  IRegisterContextMenu
} from '../../interface/contextmenu/ContextMenu'
import { findParent } from '../../utils'
import { zipElementList } from '../../utils/element'
import { Command } from '../command/Command'
import { Draw } from '../draw/Draw'
import { I18n } from '../i18n/I18n'
import { Position } from '../position/Position'
import { RangeManager } from '../range/RangeManager'
import { controlMenus } from './menus/controlMenus'
import { conditionMenus } from './menus/conditionMenus'
import { globalMenus } from './menus/globalMenus'
import { hyperlinkMenus } from './menus/hyperlinkMenus'
import { imageMenus } from './menus/imageMenus'
import { tableMenus } from './menus/tableMenus'

interface IRenderPayload {
  contextMenuList: IRegisterContextMenu[]
  left: number
  top: number
  parentMenuContainer?: HTMLDivElement
}

export class ContextMenu {
  private options: DeepRequired<IEditorOption>
  private draw: Draw
  private command: Command
  private range: RangeManager
  private position: Position
  private i18n: I18n
  private container: HTMLDivElement
  private contextMenuList: IRegisterContextMenu[]
  private contextMenuContainerList: HTMLDivElement[]
  private contextMenuRelationShip: Map<HTMLDivElement, HTMLDivElement>
  private context: IContextMenuContext | null

  constructor(draw: Draw, command: Command) {
    this.options = draw.getOptions()
    this.draw = draw
    this.command = command
    this.range = draw.getRange()
    this.position = draw.getPosition()
    this.i18n = draw.getI18n()
    this.container = draw.getContainer()
    this.context = null
    // 内部菜单
    this.contextMenuList = [
      ...globalMenus,
      ...tableMenus,
      ...imageMenus,
      ...controlMenus,
      ...conditionMenus,
      ...hyperlinkMenus
    ]
    this.contextMenuContainerList = []
    this.contextMenuRelationShip = new Map()
    this._addEvent()
  }

  public getContextMenuList(): IRegisterContextMenu[] {
    return this.contextMenuList
  }

  private _addEvent() {
    // 菜单权限
    this.container.addEventListener('contextmenu', this._proxyContextMenuEvent)
    // 副作用处理
    document.addEventListener('mousedown', this._handleSideEffect)
  }

  public removeEvent() {
    this.container.removeEventListener(
      'contextmenu',
      this._proxyContextMenuEvent
    )
    document.removeEventListener('mousedown', this._handleSideEffect)
  }

  private _filterMenuList(
    menuList: IRegisterContextMenu[]
  ): IRegisterContextMenu[] {
    const { contextMenuDisableKeys } = this.options
    const renderList: IRegisterContextMenu[] = []
    for (let m = 0; m < menuList.length; m++) {
      const menu = menuList[m]
      if (
        menu.disable ||
        (menu.key && contextMenuDisableKeys.includes(menu.key))
      ) {
        continue
      }
      if (menu.isDivider) {
        renderList.push(menu)
      } else {
        if (menu.when?.(this.context!)) {
          renderList.push(menu)
        }
      }
    }
    return renderList
  }

  private _proxyContextMenuEvent = (evt: MouseEvent) => {
    // mousedown 在已有选区/跨行列选区时会跳过右键位置更新，
    // 导致右键菜单读到过期的 positionContext（典型表现：点在表格里却是 isTable:false）。
    // 这里按右键坐标主动刷新位置上下文，不触碰光标与选区。
    const target = evt.target as HTMLDivElement
    const pageIndex = target?.dataset?.index
    if (pageIndex) {
      this.draw.setPageNo(Number(pageIndex))
    }
    const positionResult = this.position.getPositionByXY({
      x: evt.offsetX,
      y: evt.offsetY
    })
    if (~positionResult.index) {
      this.position.setPositionContext({
        isTable: positionResult.isTable || false,
        isCheckbox: positionResult.isCheckbox || false,
        isRadio: positionResult.isRadio || false,
        isControl: positionResult.isControl || false,
        isImage: positionResult.isImage || false,
        isLabel: positionResult.isLabel || false,
        isDirectHit: positionResult.isDirectHit || false,
        index: positionResult.index,
        trIndex: positionResult.trIndex,
        tdIndex: positionResult.tdIndex,
        tdId: positionResult.tdId,
        trId: positionResult.trId,
        tableId: positionResult.tableId,
        tablePath: positionResult.tablePath
      })
    }
    this.context = this._getContext()
    const renderList = this._filterMenuList(this.contextMenuList)
    const isRegisterContextMenu = renderList.some(menu => !menu.isDivider)
    if (isRegisterContextMenu) {
      this.dispose()
      this._render({
        contextMenuList: renderList,
        left: evt.x,
        top: evt.y
      })
    }
    evt.preventDefault()
  }

  private _handleSideEffect = (evt: MouseEvent) => {
    if (this.contextMenuContainerList.length) {
      // 点击非右键菜单内
      const target = <Element>(evt?.composedPath()[0] || evt.target)
      const contextMenuDom = findParent(
        target,
        (node: Node & Element) =>
          !!node &&
          node.nodeType === 1 &&
          node.getAttribute(EDITOR_COMPONENT) === EditorComponent.CONTEXTMENU,
        true
      )
      if (!contextMenuDom) {
        this.dispose()
      }
    }
  }

  private _getContext(): IContextMenuContext {
    // 是否是只读模式
    const isReadonly = this.draw.isReadonly()
    // 是否是表单模式
    const isFormMode = this.draw.getMode() === EditorMode.FORM
    const {
      isCrossRowCol: crossRowCol,
      startIndex,
      endIndex
    } = this.range.getRange()
    // 是否存在焦点
    const editorTextFocus = !!(~startIndex || ~endIndex)
    // 是否存在选区
    const editorHasSelection = editorTextFocus && startIndex !== endIndex
    // 是否在表格内
    const positionContext = this.position.getPositionContext()
    const { isTable, trIndex, tdIndex, index, isTextBox, isTextBoxObject } =
      positionContext
    let tableElement: IElement | null = null
    if (isTable) {
      const originalElementList = this.draw.getOriginalElementList()
      const originTableElement = originalElementList[index!] || null
      if (originTableElement) {
        tableElement = zipElementList([originTableElement], {
          extraPickAttrs: ['id']
        })[0]
      }
    }
    // 受控目标 td：嵌套表格取最外层子单元格整体
    const conditionTarget =
      this.position.getConditionTdByContext(positionContext)
    // 右键命中子表容器或子表内部生成的单元格
    const currentTd = isTable
      ? this.position.getTableTdByContext(
          this.draw.getOriginalElementList(),
          positionContext
        )
      : null
    const isInChildTableCell = !!(
      currentTd?.hasChild ||
      currentTd?.isChildTableCell ||
      conditionTarget?.td?.hasChild
    )
    // 是否存在跨行/列
    const isCrossRowCol = isTable && !!crossRowCol
    // 当前元素
    const elementList = this.draw.getElementList()
    const startElement = elementList[startIndex] || null
    const endElement = elementList[endIndex] || null
    // 当前区域
    const zone = this.draw.getZone().getZone()
    // 与工具栏共用同一份边框/斜线选区状态，避免右键菜单选中态与实际渲染不一致
    const tableRangeStyle = this.range.getTableRangeStyle()
    // 需求 4.2/12：将图片控件的删除开关注入上下文，供右键菜单 when 读取
    let imageCanDelete: boolean | undefined
    // 需求 11：将控件可编辑状态注入上下文，供右键菜单 when 读取（不可编辑时禁用删除）
    let editable: boolean | undefined
    if (startElement?.controlId) {
      // 注意：getValueById 对图片控件不返回结果，须直接读元素上的 control 对象
      const control = startElement.control
      imageCanDelete = control?.imageCanDelete
      editable = control?.editable
    }
    return {
      startElement,
      endElement,
      startIndex,
      elementList,
      isReadonly,
      isFormMode,
      editorHasSelection,
      editorTextFocus,
      isCrossRowCol,
      zone,
      isInTable: isTable,
      isInTextBox: !!isTextBox || !!isTextBoxObject,
      isInChildTableCell,
      tdBorderTypes: tableRangeStyle.tdBorderTypes,
      tdSlashTypes: tableRangeStyle.tdSlashTypes,
      trIndex: trIndex ?? null,
      tdIndex: tdIndex ?? null,
      tableElement,
      conditionTd: conditionTarget?.td,
      conditionTable: conditionTarget?.table,
      imageCanDelete,
      editable,
      options: this.options
    }
  }

  private _createContextMenuContainer(): HTMLDivElement {
    const contextMenuContainer = document.createElement('div')
    contextMenuContainer.classList.add(`${EDITOR_PREFIX}-contextmenu-container`)
    contextMenuContainer.setAttribute(
      EDITOR_COMPONENT,
      EditorComponent.CONTEXTMENU
    )
    this.container.append(contextMenuContainer)
    return contextMenuContainer
  }

  private _render(payload: IRenderPayload): HTMLDivElement {
    const { contextMenuList, left, top, parentMenuContainer } = payload
    const contextMenuContainer = this._createContextMenuContainer()
    const contextMenuContent = document.createElement('div')
    contextMenuContent.classList.add(`${EDITOR_PREFIX}-contextmenu-content`)
    // 直接子菜单
    let childMenuContainer: HTMLDivElement | null = null
    // 父菜单添加子菜单映射关系
    if (parentMenuContainer) {
      this.contextMenuRelationShip.set(
        parentMenuContainer,
        contextMenuContainer
      )
    }
    for (let c = 0; c < contextMenuList.length; c++) {
      const menu = contextMenuList[c]
      if (menu.isDivider) {
        // 分割线相邻 || 首尾分隔符时不渲染
        if (
          c !== 0 &&
          c !== contextMenuList.length - 1 &&
          !contextMenuList[c - 1]?.isDivider
        ) {
          const divider = document.createElement('div')
          divider.classList.add(`${EDITOR_PREFIX}-contextmenu-divider`)
          contextMenuContent.append(divider)
        }
      } else {
        const menuItem = document.createElement('div')
        menuItem.classList.add(`${EDITOR_PREFIX}-contextmenu-item`)
        const isDisabled =
          typeof menu.disabled === 'function'
            ? menu.disabled(this.context!)
            : menu.disabled === true
        if (isDisabled) {
          menuItem.classList.add('disabled')
        }
        const isActive =
          typeof menu.active === 'function'
            ? menu.active(this.context!)
            : menu.active === true
        if (isActive) {
          menuItem.classList.add('active')
        }
        // 菜单事件
        if (menu.childMenus) {
          const childMenus = this._filterMenuList(menu.childMenus)
          const isRegisterContextMenu = childMenus.some(menu => !menu.isDivider)
          if (isRegisterContextMenu) {
            menuItem.classList.add(`${EDITOR_PREFIX}-contextmenu-sub-item`)
            menuItem.onmouseenter = () => {
              if (isDisabled) return
              this._setHoverStatus(menuItem, true)
              this._removeSubMenu(contextMenuContainer)
              // 子菜单
              const subMenuRect = menuItem.getBoundingClientRect()
              const left = subMenuRect.left + subMenuRect.width
              const top = subMenuRect.top
              childMenuContainer = this._render({
                contextMenuList: childMenus,
                left,
                top,
                parentMenuContainer: contextMenuContainer
              })
            }
            menuItem.onmouseleave = evt => {
              // 移动到子菜单选项选中状态不变化
              if (
                !childMenuContainer ||
                !childMenuContainer.contains(evt.relatedTarget as Node)
              ) {
                this._setHoverStatus(menuItem, false)
              }
            }
          }
        } else {
          menuItem.onmouseenter = () => {
            if (isDisabled) return
            this._setHoverStatus(menuItem, true)
            this._removeSubMenu(contextMenuContainer)
          }
          menuItem.onmouseleave = () => {
            this._setHoverStatus(menuItem, false)
          }
          menuItem.onclick = () => {
            if (isDisabled) return
            if (menu.callback && this.context) {
              menu.callback(this.command, this.context)
            }
            this.dispose()
          }
        }
        // 图标
        const icon = document.createElement('i')
        menuItem.append(icon)
        if (menu.icon) {
          icon.classList.add(`${EDITOR_PREFIX}-contextmenu-${menu.icon}`)
        }
        // 文本
        const span = document.createElement('span')
        const name = menu.i18nPath
          ? this._formatName(this.i18n.t(menu.i18nPath))
          : this._formatName(menu.name || '')
        span.append(document.createTextNode(name))
        menuItem.append(span)
        // 快捷方式提示
        if (menu.shortCut) {
          const span = document.createElement('span')
          span.classList.add(`${EDITOR_PREFIX}-shortcut`)
          span.append(document.createTextNode(menu.shortCut))
          menuItem.append(span)
        }
        contextMenuContent.append(menuItem)
      }
    }
    contextMenuContainer.append(contextMenuContent)
    contextMenuContainer.style.display = 'block'
    this._placeContextMenu(contextMenuContainer, left, top)
    this.contextMenuContainerList.push(contextMenuContainer)
    return contextMenuContainer
  }

  /**
   * 按点击位置摆放菜单（left/top 为视口坐标）：
   * 纵向优先往下展开；下方放不下而上方放得下则往上展开；
   * 两侧都放不下时取空间大的一侧，并把菜单限高为该侧可用空间（容器自带纵向滚动）。
   * 横向同理，右侧放不下往左，仍放不下贴视口边。
   */
  private _placeContextMenu(
    contextMenuContainer: HTMLDivElement,
    left: number,
    top: number
  ) {
    const style = contextMenuContainer.style
    // 宿主可能在祖先上挂 CSS zoom：style 的 px 会被放大，而事件坐标与视口尺寸不会。
    // 实测一次 100px 的偏移落到视口里是多少，得到换算比例
    style.left = '100px'
    style.top = '0px'
    const scale = contextMenuContainer.getBoundingClientRect().left / 100 || 1
    const gap = 4
    const innerWidth = window.innerWidth
    const innerHeight = window.innerHeight
    const rect = contextMenuContainer.getBoundingClientRect()
    // 纵向
    const spaceBelow = innerHeight - top - gap
    const spaceAbove = top - gap
    let adjustTop: number
    // 限高时把内边距与边框算进去，免得超出可用空间
    style.boxSizing = 'border-box'
    if (rect.height <= spaceBelow) {
      adjustTop = top
    } else if (rect.height <= spaceAbove) {
      adjustTop = top - rect.height
    } else if (spaceBelow >= spaceAbove) {
      adjustTop = top
      style.maxHeight = `${spaceBelow / scale}px`
    } else {
      adjustTop = gap
      style.maxHeight = `${spaceAbove / scale}px`
    }
    // 横向
    let adjustLeft = left
    if (left + rect.width > innerWidth) {
      adjustLeft = left - rect.width
      if (adjustLeft < 0) {
        adjustLeft = Math.max(innerWidth - rect.width - gap, 0)
      }
    }
    style.left = `${adjustLeft / scale}px`
    style.top = `${adjustTop / scale}px`
  }

  private _removeSubMenu(payload: HTMLDivElement) {
    const childMenu = this.contextMenuRelationShip.get(payload)
    if (childMenu) {
      this._removeSubMenu(childMenu)
      childMenu.remove()
      this.contextMenuRelationShip.delete(payload)
    }
  }

  private _setHoverStatus(payload: HTMLDivElement, status: boolean) {
    if (status) {
      payload.parentNode
        ?.querySelectorAll(`.${EDITOR_PREFIX}-contextmenu-item`)
        .forEach(child => child.classList.remove('hover'))
      payload.classList.add('hover')
    } else {
      payload.classList.remove('hover')
    }
  }

  private _formatName(name: string): string {
    const placeholderValues = Object.values(NAME_PLACEHOLDER)
    const placeholderReg = new RegExp(`${placeholderValues.join('|')}`)
    let formatName = name
    if (placeholderReg.test(formatName)) {
      // 选区名称
      const selectedReg = new RegExp(NAME_PLACEHOLDER.SELECTED_TEXT, 'g')
      if (selectedReg.test(formatName)) {
        const selectedText = this.range.toString()
        formatName = formatName.replace(selectedReg, selectedText)
      }
    }
    return formatName
  }

  public registerContextMenuList(payload: IRegisterContextMenu[]) {
    // 外部组件（如 CellConfigDialog）可能在编辑器存活期间重复挂载并注册同一
    // 菜单项，按 key / name 去重，避免右键列表出现多个相同入口。
    for (const menu of payload) {
      const identity = menu.key || menu.name
      if (identity) {
        const index = this.contextMenuList.findIndex(
          item => (item.key || item.name) === identity
        )
        if (index >= 0) {
          this.contextMenuList[index] = menu
          continue
        }
      }
      this.contextMenuList.push(menu)
    }
  }

  public dispose() {
    this.contextMenuContainerList.forEach(child => child.remove())
    this.contextMenuContainerList = []
    this.contextMenuRelationShip.clear()
  }
}
