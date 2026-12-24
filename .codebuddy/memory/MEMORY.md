# Project Memory Index

- [纯文字单元格连续分页约束](project_canvasEditorV2_continuous_table_paging.md) — mergeMain 连续分页启用条件、rowSpan 边界检查、空白单元格聚焦修复与基线失败项
- [文本控件 Delete 后误插占位符修复](project_canvasEditorV2_text_control_delete_placeholder.md) — TextControl.getValue 右向扫描越界导致画布残留占位符的根因与回归
- [残留占位符导致表单模式粘贴失败修复](project_canvasEditorV2_placeholder_selection_paste.md) — POSTFIX/PLACEHOLDER 误入选区拦截粘贴、[pasteDebug] 日志与折叠光标原地打字回归
- [普通文本拖拽锚点多选字符修复](project_canvasEditorV2_plain_text_drag_anchor.md) — 光标位于字符右侧起拖时多选左侧字符的根因、锚点修正与验证
- [替换空占位符只替换尾部字符修复](project_canvasEditorV2_replace_placeholder_shrink.md) — shrinkBoundary 非折叠 PLACEHOLDER 分支误按 value 截断的根因与修复
