import { Command } from '../../core/command/Command'
import { EditorZone } from '../../dataset/enum/Editor'
import { DeepRequired } from '../Common'
import { IEditorOption } from '../Editor'
import { IElement } from '../Element'
import type { ITd } from '../table/Td'
import { TdBorder, TdSlash } from '../../dataset/enum/table/Table'

export interface IContextMenuContext {
  startElement: IElement | null
  endElement: IElement | null
  /** 当前右键元素索引（渲染元素列表下标，用于控件内图片定位） */
  startIndex: number
  /** 当前渲染元素列表（与 startIndex 配套定位控件内图片序位） */
  elementList: IElement[]
  isReadonly: boolean
  isFormMode: boolean
  editorHasSelection: boolean
  editorTextFocus: boolean
  isInTable: boolean
  /** 右键命中子表容器或其内部生成的子表单元格 */
  isInChildTableCell?: boolean
  /** 当前选中单元格均已设置的边框/斜线；未选中单元格时为 null */
  tdBorderTypes?: TdBorder[] | null
  tdSlashTypes?: TdSlash[] | null
  // 光标在文本框内容内或文本框被选中
  isInTextBox: boolean
  isCrossRowCol: boolean
  zone: EditorZone
  /** 需求 4.2/12：图片控件右键删除开关（控件级 imageCanDelete，由上下文注入） */
  imageCanDelete?: boolean
  /** 需求 11：控件可编辑状态（控件级 editable，由上下文注入；false 禁用删除等） */
  editable?: boolean
  trIndex: number | null
  tdIndex: number | null
  tableElement: IElement | null
  /** 受控逻辑目标单元格（嵌套表格时为最外层子单元格整体） */
  conditionTd?: ITd
  /** 受控逻辑目标单元格所属的直接表格 */
  conditionTable?: IElement
  options: DeepRequired<IEditorOption>
}

export interface IRegisterContextMenu {
  key?: string
  i18nPath?: string
  isDivider?: boolean
  icon?: string
  name?: string
  shortCut?: string
  /** 为 true 时完全不渲染该菜单项 */
  disable?: boolean
  /** 为 true 时渲染但置灰不可点击 */
  disabled?: boolean | ((payload: IContextMenuContext) => boolean)
  /** 为 true 时渲染选中态（边框/斜线开关等） */
  active?: boolean | ((payload: IContextMenuContext) => boolean)
  when?: (payload: IContextMenuContext) => boolean
  callback?: (command: Command, context: IContextMenuContext) => void
  childMenus?: IRegisterContextMenu[]
}

export interface IContextmenuLang {
  global: {
    cut: string
    copy: string
    paste: string
    selectAll: string
    print: string
  }
  control: {
    delete: string
  }
  hyperlink: {
    delete: string
    cancel: string
    edit: string
  }
  image: {
    change: string
    saveAs: string
    textWrap: string
    textWrapType: {
      embed: string
      upDown: string
      surround: string
      floatTop: string
      floatBottom: string
    }
  }
  table: {
    insertRowCol: string
    insertTopRow: string
    insertBottomRow: string
    insertLeftCol: string
    insertRightCol: string
    deleteRowCol: string
    deleteRow: string
    deleteCol: string
    deleteTable: string
    mergeCell: string
    mergeCancelCell: string
  }
}
