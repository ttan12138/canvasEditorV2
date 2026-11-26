# 知识库记忆备份

以下条目来自 CodeBuddy 持久知识库（非文件记忆目录），属于当前项目上下文，一并备份。

---

## 20191908 — canvas-editor MULTI_CUSTOM_SELECT/CUSTOM_SELECT 控件重构

在 canvas-editor 项目（分支 hotfix/more_control）中完成了 MULTI_CUSTOM_SELECT/CUSTOM_SELECT 控件重构：

1) 移除 control.code 属性，选中状态统一通过 control.values 数组管理（IMultiCustomSelectValue: {value, code, structValues?}）。修改点：MultiCustomSelectControl.clearSelect() 用 repaintControl 替代 setControlProperties({code:null})；CustomSelectControl.clearSelect() 改为 values:null，getCodes() 优先读 values 数组，setSelect() 新增 newValues 构建并保留 structValues；SelectControl.clearSelect/setSelect 同步支持 values；Control.ts 初始化逻辑（约1202-1237行）从 control.code 改为 control.values?.length 判断。

2) MultiCustomSelectControl._createSelectPopupDom() 中分隔符按钮实现实时更新：onclick 里 setControlProperties({multiSelectDelimiter}) + replaceValueElementsFromStructValues + repaintControl，无需点确认。

3) 已有基础设施验证可用：三级编辑逻辑（deleteCharFromStructValues/replaceValueElementsFromStructValues/deriveValueElementsFromValues/matchStructValues/rebuildValuesFromElementList）、文本模式光标跳过边界（right.ts/Position.ts 跳过 PREFIX/POSTFIX）、文本模式删除不删整个控件（backspace.ts 用 spliceElementList 逐字删除）、Draw.setValue→MultiCustomSelectControl.setValue→rebuildValuesFromElementList 实现文本编辑同步 values。

4个修改文件均通过 lint（0 error 0 warning）。注意：项目在 Windows PowerShell 环境，tail 命令不可用。

---

## 88716460 — canvasEditorV2 覆盖率排除项

在 canvasEditorV2 覆盖率攻坚中，发现 `vite.config.ts` 的 coverage.exclude 把若干目标文件目录显式排除在统计外（导致这些文件"看起来 0 覆盖"）：`src/editor/core/draw/particle/latex/**`（含 LaTexUtils）、`src/editor/core/draw/particle/date/**`（含 DatePicker）、`src/editor/core/draw/particle/previewer/**`（含 Previewer）。

前两轮已移除 previewer 排除；2026-11-09 移除 latex 与 date 排除，使 LaTexUtils/DatePicker 能计入覆盖率。

注意：exclude 用小写目录名，而部分文件是 PascalCase 文件名（如 Subscript.ts）因此实际未被排除（历史 SmallParticles 测试能计入覆盖）。未动仍在排除列表的：block/**、graffiti/**、macro/**、contextmenu/**、subscript/superscript/Background/Badge 等小写文件名项、dataset/enum/**、css。

---

## 95245413 — canvasEditorV2 未推送提交与功能映射

canvasEditorV2（D:/dataup/test/newcanvaseditor/canvasEditorV2）main 分支领先 origin/main 的 9 个未推送提交（截至2026-11-06），实现并修复了"需求对照清单 1-21"的大部分内容。提交清单与核心功能/关联需求：

1) b31943f4 配置页&debug页改版、表格之间支持无间隙（需求8.x 子表/联动配置UI、表格渲染去间隙）——改 Draw/TableOperate/TablePaging/常量/CellConfigDialog 等。
2) 5de8aef9 增加图片删除与拖拽、导入docx、禁用启用接口——改 Command/CommandAdapt/ContextMenu/imageMenus/controlImageDrag(Draw/CanvasEvent/mouse*)、新增 EventBus/Listener 接口、docx 插件；对应需求4.1/4.2/4.5(draggable/swappable/canDelete)、11/12(编辑性)。
3) 0f6c80ad 工具栏增加常用字体——index.html、EditorToolbar。
4) 145351a8 优化打包、vue组件导出逻辑——package/vite/copy-lib、click/pdf工具、mock、vue-demo。
5) 209d0e41 替换/取值接口支持 names 批量——index.ts、control.ts（需求3/4）。
6) ba807041 docx导入改进、占位符渲染长度配置、格式刷、护眼模式接口、工具栏图标化——改 CommandAdapt/Draw/Control/Placeholder、docx插件、Icon、OptionsConfigDialog、context；对应需求17(护眼)、占位符显示。
7) 732d9942 巨型fix：存取值接口(3/4/19)、表单模式工具栏(1/7)、编辑性接口(11/12)、表格分页重叠(8)、光标/背景/缩放(18)、自动聚焦滚动(21)、重置堆栈、占位符显示长度、替换图片占位(5)、对齐偶发不显示、图片分页、交换图片(4.5 swappable)、缩放中心、容图浮点偏差、只读模式显示resize(4.4)。
8) 49dbb8cd 题注详细配置(左右上下边距/最多n行/行高/页面布局)、控件右键编辑——Dialog/controlConfigDialog/CommandAdapt/controlMenus/Draw/Control/ImageParticle/Previewer/controlImageDrag、caption.ts。
9) 10267d10 页面布局、图片绘制问题、图片禁用问题(4.4)、表单模式文字录入失败修复(7)——Dialog/Command/CommandAdapt/Draw/Control/CanvasEditor/CellConfigDialog/control.ts/useCanvasEditor。

核心代码位置：src/editor/core/command/CommandAdapt.ts（门面适配：setValue/getEventBus/编辑性/存取值）、core/draw/*（绘制/图片/表格分页）、core/contextmenu/*（右键菜单）、plugins/docx（docx导入）；src/vue/control.ts（setControlValueByPlaceholder/setChildTable 等对外接口）、CanvasEditor/CellConfigDialog/EditorDebug/EditorToolbar/context.ts。

注意：这些提交一旦推送或新增提交，此记录即过时，需重新 git log origin/main..HEAD 核对。
