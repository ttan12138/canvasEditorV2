---
name: canvasEditorV2 工具栏插入图片入口约定
description: Vue 工具栏图片按钮复用 main.ts 的隐藏 file input + FileReader DataURL + Image 宽高 + executeImage 语义，并禁止在子表单元格插入
type: feedback
---

Vue 工具栏新增的「插入图片」入口需与 `index.html` / `main.ts` 的旧菜单行为保持一致：隐藏 `<input type="file" accept=".png, .jpg, .jpeg, .svg, .gif">`，点击按钮触发 `input.click()`，`FileReader.readAsDataURL` 后创建 `Image`，用 `naturalWidth/naturalHeight` 作为宽高调用 `command.executeImage({ value, width, height })`；成功或失败都清空 input，且在子表单元格中禁止插入。

**Why:** 工具栏与旧 HTML 菜单是同一能力的两个入口，读取方式、宽高来源和重置行为必须一致，否则插入结果或重复选同一文件时会表现不同。

**How to apply:** 新增工具栏插入类按钮时，沿用 `EditorToolbar.vue` 的隐藏输入 + `run(command => ...)` 写法；图标先确认 `Icon.vue` 是否已有对应 key，没有就补同风格 SVG；子表单元格用 `inChildTableCell` 守卫。
