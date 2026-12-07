import { describe, expect, it } from 'vitest'
import { tableMenus } from '@/editor/core/contextmenu/menus/tableMenus'
import { INTERNAL_CONTEXT_MENU_KEY } from '@/editor/dataset/constant/ContextMenu'
import { TdBorder, TdSlash } from '@/editor/dataset/enum/table/Table'
import type {
  IContextMenuContext,
  IRegisterContextMenu
} from '@/editor/interface/contextmenu/ContextMenu'

const {
  TABLE: {
    BORDER,
    BORDER_TD,
    BORDER_TD_TOP,
    BORDER_TD_RIGHT,
    BORDER_TD_BOTTOM,
    BORDER_TD_LEFT,
    BORDER_TD_FORWARD,
    BORDER_TD_BACK
  }
} = INTERNAL_CONTEXT_MENU_KEY

function getBorderChildMenu(key: string): IRegisterContextMenu {
  const menu = tableMenus
    .find(item => item.key === BORDER)
    ?.childMenus?.find(item => item.key === BORDER_TD)
    ?.childMenus?.find(item => item.key === key)
  if (!menu || typeof menu.active !== 'function') {
    throw new Error(`missing active handler: ${key}`)
  }
  return menu
}

function makePayload(
  tdBorderTypes: TdBorder[],
  tdSlashTypes: TdSlash[]
): IContextMenuContext {
  return {
    tdBorderTypes,
    tdSlashTypes
  } as unknown as IContextMenuContext
}

describe('表格单元格边框右键菜单选中态', () => {
  it('与工具栏一致：仅当当前选中单元格均具备该边框时点亮', () => {
    const payload = makePayload(
      [TdBorder.TOP, TdBorder.BOTTOM],
      [TdSlash.FORWARD]
    )
    expect(getBorderChildMenu(BORDER_TD_TOP).active!(payload)).toBe(true)
    expect(getBorderChildMenu(BORDER_TD_BOTTOM).active!(payload)).toBe(true)
    expect(getBorderChildMenu(BORDER_TD_LEFT).active!(payload)).toBe(false)
    expect(getBorderChildMenu(BORDER_TD_RIGHT).active!(payload)).toBe(false)
    expect(getBorderChildMenu(BORDER_TD_FORWARD).active!(payload)).toBe(true)
    expect(getBorderChildMenu(BORDER_TD_BACK).active!(payload)).toBe(false)
  })

  it('非表格场景不显示选中态', () => {
    const payload = makePayload(null, null)
    expect(getBorderChildMenu(BORDER_TD_TOP).active!(payload)).toBe(false)
    expect(getBorderChildMenu(BORDER_TD_BACK).active!(payload)).toBe(false)
  })
})
