# Memory Index

- [canvasEditorV2 控件子类单元测试 mock 要点](feedback_canvasEditorV2_control_testing.md) — 写 Control 子类单测时手写 mock 的 5 个坑（index0 哨兵/getValueRange 游标/POSTFIX 删除/getContainer/setControlProperties）
- [canvasEditorV2 单测覆盖率补齐进度](project_canvasEditorV2_test_coverage.md) — 已交付 Radio+Text/Select/Number/Date/Checkbox 单测；交互层待补；coverage 跑法环境注意
- [条件逻辑块脚本写法偏好](feedback_condition_script_style.md) — 脚本直接写 key 名、values 为原始数组，拒绝 values.xxxx 对象写法
- [拒绝给单条赋值接口加 skipWait](feedback_no_skipwait.md) — 赋值性能问题走批量接口内部合并，不改单条 API 签名
- [条件变量判定以 conditions 为准](feedback_condition_key_from_conditions.md) — 从块 values[].key 收集，不看写入接口返回值
- [条件逻辑块功能背景](project_conditional_blocks.md) — conditions 的动机、双应用场景、三条写入约束与 extension 标记要求
- [cvnet canvas-editor 产物路径](reference_cvnet_canvaseditor.md) — lib:copy 同步目标与报告页/模板页关键文件路径
