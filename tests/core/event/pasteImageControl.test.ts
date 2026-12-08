import { describe, expect, it, vi } from 'vitest'
import { buildControlDialogData } from '@/components/dialog/controlConfigDialog'
import { Control } from '@/editor/core/draw/control/Control'
import { ControlComponent, ControlType } from '@/editor/dataset/enum/Control'
import { ElementType } from '@/editor/dataset/enum/Element'
import { EditorMode } from '@/editor/dataset/enum/Editor'
import { pasteElement, pasteImage } from '@/editor/core/event/handlers/paste'
import { mergeOption } from '@/editor/utils/option'

vi.mock('@/editor/utils/element', async importOriginal => {
  const actual = await importOriginal<any>()
  return {
    ...actual,
    formatElementContext: () => {},
    visitElementTree: (list: any[], cb: (element: any) => void) =>
      list.forEach(cb)
  }
})

const makeControlEnv = (options: {
  elementList: any[]
  startIndex?: number
  imageControl?: boolean
  imagePasteEnabled?: boolean
}) => {
  const range = {
    startIndex: options.startIndex ?? 1,
    endIndex: options.startIndex ?? 1
  }
  const controlConfig = {
    type: ControlType.TEXT,
    imageControl: options.imageControl,
    imagePasteEnabled: options.imagePasteEnabled
  }
  const draw = {
    getOptions: () => mergeOption(),
    getRange: () => ({
      getRange: () => range,
      getCellSelection: () => null,
      getIsCollapsed: () => true,
      getIsSelection: () => false,
      getIsCanInput: () => true
    }),
    getListener: () => ({}),
    getEventBus: () => ({ emit: () => {} }),
    getContainer: () => document.createElement('div'),
    getElementList: () => options.elementList,
    getOriginalElementList: () => options.elementList,
    getPosition: () => ({
      getPositionList: () => [],
      getPositionContext: () => ({ isTable: false }),
      getTableTdByContext: () => null
    }),
    getPageNo: () => 0,
    getPageOffset: () => ({ x: 0, y: 0 }),
    getActiveControl: () => null,
    isDesignMode: () => false,
    getMode: () => EditorMode.FORM
  } as any
  const control = new Control(draw)
  ;(control as any).activeControl = {
    getElement: () => ({ control: controlConfig, controlId: 'c1' })
  }
  return control
}

const controlElementList = [
  {
    value: '',
    controlId: 'c1',
    controlComponent: ControlComponent.PREFIX
  },
  {
    value: 'a',
    controlId: 'c1',
    controlComponent: ControlComponent.VALUE
  },
  {
    value: '',
    controlId: 'c1',
    controlComponent: ControlComponent.POSTFIX
  }
]

describe('占位符弹窗图片粘贴开关', () => {
  it('弹窗提供开关且默认关闭，编辑时回填已有配置', () => {
    const data = buildControlDialogData()
    const item = data.find(d => d.name === 'imagePasteEnabled')
    expect(item).toBeDefined()
    expect(item?.type).toBe('switch')
    expect(item?.value).toBe('false')
    expect(item?.showIf).toEqual({ field: 'imageControl', equals: false })

    const existingData = buildControlDialogData({
      imagePasteEnabled: true
    } as any)
    expect(
      existingData.find(d => d.name === 'imagePasteEnabled')?.value
    ).toBe('true')
  })
})

describe('Control.getIsImagePasteDisabled', () => {
  it('普通占位符默认禁止粘贴图片', () => {
    expect(
      makeControlEnv({ elementList: controlElementList }).getIsImagePasteDisabled()
    ).toBe(true)
  })

  it('开关打开后允许粘贴图片', () => {
    expect(
      makeControlEnv({
        elementList: controlElementList,
        imagePasteEnabled: true
      }).getIsImagePasteDisabled()
    ).toBe(false)
  })

  it('图片控件不受开关限制', () => {
    expect(
      makeControlEnv({
        elementList: controlElementList,
        imageControl: true
      }).getIsImagePasteDisabled()
    ).toBe(false)
  })

  it('光标在控件后缀或控件外时不拦截', () => {
    expect(
      makeControlEnv({
        elementList: controlElementList,
        startIndex: 2
      }).getIsImagePasteDisabled()
    ).toBe(false)
    expect(
      makeControlEnv({
        elementList: [{ value: 'x' }, { value: 'y' }],
        startIndex: 0
      }).getIsImagePasteDisabled()
    ).toBe(false)
  })
})

describe('粘贴入口按开关拦截图片', () => {
  it('禁止时不创建 FileReader 读取粘贴图片', () => {
    const readAsDataURL = vi.spyOn(FileReader.prototype, 'readAsDataURL')
    const draw = {
      isReadonly: () => false,
      isDisabled: () => false,
      getOverride: () => ({}),
      getControl: () => ({
        isSinglePlaceholderCellAllSelected: () => false,
        getIsImagePasteDisabled: () => true
      })
    } as any
    pasteImage({ getDraw: () => draw } as any, new Blob(['x']) as any)
    expect(readAsDataURL).not.toHaveBeenCalled()
    readAsDataURL.mockRestore()
  })

  it('允许时正常读取粘贴图片', () => {
    const readAsDataURL = vi
      .spyOn(FileReader.prototype, 'readAsDataURL')
      .mockImplementation(() => {})
    const draw = {
      isReadonly: () => false,
      isDisabled: () => false,
      getOverride: () => ({}),
      getRange: () => ({
        getRange: () => ({ startIndex: 0, endIndex: 0 })
      }),
      getElementList: () => [{ value: 'a' }],
      getOptions: () => ({}),
      getControl: () => ({
        isSinglePlaceholderCellAllSelected: () => false,
        getIsImagePasteDisabled: () => false
      })
    } as any
    pasteImage({ getDraw: () => draw } as any, new Blob(['x']) as any)
    expect(readAsDataURL).toHaveBeenCalled()
    readAsDataURL.mockRestore()
  })

  it('富文本/内部剪贴板粘贴时剔除图片元素，保留文本', () => {
    const insertElementList = vi.fn()
    const draw = {
      isReadonly: () => false,
      isDisabled: () => false,
      getControl: () => ({
        getIsDisabledPasteControl: () => false,
        isSinglePlaceholderCellAllSelected: () => false,
        getIsImagePasteDisabled: () => true
      }),
      getRange: () => ({
        getRange: () => ({ startIndex: 0, endIndex: 0 }),
        getIsSelectAll: () => false
      }),
      getElementList: () => [{ value: 'a' }],
      getOptions: () => ({}),
      insertElementList
    } as any
    pasteElement({ getDraw: () => draw } as any, [
      { value: '文' },
      { value: 'data:image/png;base64,x', type: ElementType.IMAGE }
    ])
    expect(insertElementList).toHaveBeenCalledWith([{ value: '文' }])
  })
})
