---
name: cvnet 项目的 canvas-editor 产物路径
description: canvasEditorV2 库产物同步目标与两个应用方关键文件
type: reference
---

canvasEditorV2 通过 `npm run lib:copy` 把 lib 产物同步到：
- `D:\dataup\gitsvn\cvnet\src\crealife\canvasEditor`
- `D:\dataup\gitsvn\CrealifeReport\src\crealifecomp\canvasEditor`

应用方关键文件：
- `D:\dataup\gitsvn\cvnet\src\views\IntraMonitoring\block\report.vue`（报告填充页，READONLY 模式）
- `D:\dataup\gitsvn\cvnet\src\views\reportTemplateSetting\index.vue`（模板编辑页）

改 canvasEditorV2 源码后需执行 `npm run lib:copy` 才能让外部项目看到改动；排查外部项目行为时先确认产物构建时间。
