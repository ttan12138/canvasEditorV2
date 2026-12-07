import { afterEach, describe, expect, it, vi } from 'vitest'
import { createDialogDrag } from '@/utils/dragDialog'

function makeElements() {
  const handle = document.createElement('div')
  const target = document.createElement('div')
  document.body.append(handle, target)
  vi.spyOn(target, 'getBoundingClientRect').mockReturnValue({
    left: 100,
    top: 100,
    width: 200,
    height: 100,
    right: 300,
    bottom: 200,
    x: 100,
    y: 100,
    toJSON: () => ({})
  } as DOMRect)
  return { handle, target }
}

function mouse(type: string, x: number, y: number, target: EventTarget) {
  target.dispatchEvent(
    new MouseEvent(type, { bubbles: true, button: 0, clientX: x, clientY: y })
  )
}

describe('createDialogDrag', () => {
  afterEach(() => {
    document.body.innerHTML = ''
    vi.restoreAllMocks()
  })

  it('按标题栏拖动平移弹窗，并限制在视口内', () => {
    const { handle, target } = makeElements()
    const drag = createDialogDrag({ handle, target })

    mouse('mousedown', 150, 150, handle)
    mouse('mousemove', 250, 180, document)
    expect(target.style.transform).toBe('translate(100px, 30px)')

    mouse('mousemove', 3000, 3000, document)
    expect(target.style.transform).toBe(
      `translate(${window.innerWidth - 100 - 200}px, ${
        window.innerHeight - 100 - 100
      }px)`
    )

    drag.destroy()
  })

  it('reset 恢复居中位置，destroy 后不再响应拖动', () => {
    const { handle, target } = makeElements()
    const drag = createDialogDrag({ handle, target })

    mouse('mousedown', 150, 150, handle)
    mouse('mousemove', 190, 170, document)
    drag.reset()
    expect(target.style.transform).toBe('translate(0px, 0px)')

    drag.destroy()
    mouse('mousedown', 150, 150, handle)
    mouse('mousemove', 250, 250, document)
    expect(target.style.transform).toBe('translate(0px, 0px)')
  })

  it('shouldIgnore 命中时不启动拖动', () => {
    const { handle, target } = makeElements()
    const close = document.createElement('i')
    handle.append(close)
    const drag = createDialogDrag({
      handle,
      target,
      shouldIgnore: event => !!(event.target as HTMLElement)?.closest('i')
    })

    mouse('mousedown', 150, 150, close)
    mouse('mousemove', 250, 250, document)
    expect(target.style.transform).toBe('')

    drag.destroy()
  })
})
