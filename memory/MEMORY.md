# Memory Index

## feedback

- [canvasEditorV2 控件子类单测 mock 要点](feedback_canvasEditorV2_control_testing.md) — Control 子类/基类手写 mock 的 9 个坑（index0 哨兵/getValueRange 游标/POSTFIX/容器稳定性）
- [canvasEditorV2 draw/ 渲染类单测 mock 要点](feedback_canvasEditorV2_draw_render_testing.md) — Proxy mock ctx、imageCache 预置、canvas getContext spy 等 4 个坑
- [条件逻辑块脚本写法偏好](feedback_condition_script_style.md) — 脚本直接写 key 名、values 为原始数组，拒绝 values.xxxx 对象写法
- [拒绝给单条赋值接口加 skipWait](feedback_no_skipwait.md) — 赋值性能问题走批量接口内部合并，不改单条 API 签名
- [排查日志定位后需移除](feedback_remove_debug_logs.md) — 确认后清理日志/统计变量/调试结构；EditorDebug/main/vue-demo 的演示日志保留
- [条件变量判定以 conditions 为准](feedback_condition_key_from_conditions.md) — 从块 values[].key 收集，不看写入接口返回值
- [表格单元格级调整语义](feedback_table_cellmode_semantics.md) — cellMode 边框拖动=共享边界移动+仅影响选中行+rowspan 合法性校验
- [工作汇报格式偏好](feedback_work_summary_format.md) — 整理当天工作时按日报形式返回（日期/完成/文件/验证/状态）

## project

- [canvasEditorV2 内容拖拽复制/移动语义](project_canvasEditorV2_drag_semantics.md) — 不可编辑源复制、可编辑源移动；RangeManager 可变选区与源上下文恢复两条不变量
- [canvasEditorV2 单测覆盖率补齐进度](project_canvasEditorV2_test_coverage.md) — 全量 80.87%；含 coverage 清理守卫与 vitest 4.x suite 上下文坑的跑法注意
- [canvasEditorV2 单占位符单元格 Ctrl+A 语义](project_canvasEditorV2_single_placeholder_ctrl_a.md) — 全选单元格全部文本，不做整格选中；整格选中归左边缘热区拖拽
- [canvasEditorV2 选项配置弹窗字段同步与 apply 语义](project_canvasEditorV2_options_dialog_sync.md) — optionGroups 补齐 + apply 以全量 options 为基底、专用命令先行
- [条件逻辑块功能背景](project_conditional_blocks.md) — conditions 的动机、双应用场景、三条写入约束与 extension 标记要求
- [PDF 导出方案决策（svg2pdf.js，待验证）](project_pdf_export_solution.md) — 暂定 svg2pdf.js + SVG 后端输出 base64；当前 main 无冲突，未验证
- [upstream/main 合并风险标记清单](project_upstream_merge_risks.md) — 历史合并决策的回归清单（排查日志已清理）

## reference

- [cvnet canvas-editor 产物路径](reference_cvnet_canvaseditor.md) — lib:copy 同步目标与报告页/模板页关键文件路径
- [官网 canvas-editor 源码路径](reference_official_canvaseditor_source.md) — D:/dataup/test/githubhufe/canvas-editor，对照搜索/替换等官方实现

## 备份

- [知识库记忆备份](knowledge-base-memories.md) — CodeBuddy 持久知识库 3 条历史记录（控件重构、覆盖率排除项、未推送提交映射）
