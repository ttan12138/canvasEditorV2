export interface IDialogDragOptions {
  /** 可拖动区域，通常是标题栏 */
  handle: HTMLElement
  /** 被移动元素 */
  target: HTMLElement
  /** 返回 true 时不启动拖动（如关闭按钮） */
  shouldIgnore?: (event: MouseEvent) => boolean
}

/**
 * 为弹窗标题栏添加拖动定位；通过 transform 平移，不影响原有居中布局。
 * 拖动范围限制在视口内，避免把弹窗拖出可视区域。
 */
export function createDialogDrag(options: IDialogDragOptions) {
  let offsetX = 0
  let offsetY = 0
  let startX = 0
  let startY = 0
  let baseX = 0
  let baseY = 0
  let originLeft = 0
  let originTop = 0
  let originWidth = 0
  let originHeight = 0
  let dragging = false

  const apply = () => {
    options.target.style.transform = `translate(${offsetX}px, ${offsetY}px)`
  }

  const clamp = (value: number, min: number, max: number) =>
    Math.min(Math.max(value, min), Math.max(min, max))

  const onMouseMove = (event: MouseEvent) => {
    if (!dragging) return
    offsetX = clamp(
      baseX + event.clientX - startX,
      -originLeft,
      window.innerWidth - originLeft - originWidth
    )
    offsetY = clamp(
      baseY + event.clientY - startY,
      -originTop,
      window.innerHeight - originTop - originHeight
    )
    apply()
  }

  const onMouseUp = () => {
    if (!dragging) return
    dragging = false
    document.removeEventListener('mousemove', onMouseMove)
    document.removeEventListener('mouseup', onMouseUp)
  }

  const onMouseDown = (event: MouseEvent) => {
    if (event.button !== 0 || options.shouldIgnore?.(event)) return
    event.preventDefault()
    const rect = options.target.getBoundingClientRect()
    // 当前 rect 含已有 transform，反推未平移时的原始位置用于视口钳制
    originLeft = rect.left - offsetX
    originTop = rect.top - offsetY
    originWidth = rect.width
    originHeight = rect.height
    startX = event.clientX
    startY = event.clientY
    baseX = offsetX
    baseY = offsetY
    dragging = true
    document.addEventListener('mousemove', onMouseMove)
    document.addEventListener('mouseup', onMouseUp)
  }

  options.handle.addEventListener('mousedown', onMouseDown)

  return {
    reset() {
      if (dragging) onMouseUp()
      offsetX = 0
      offsetY = 0
      apply()
    },
    destroy() {
      onMouseUp()
      options.handle.removeEventListener('mousedown', onMouseDown)
    }
  }
}
