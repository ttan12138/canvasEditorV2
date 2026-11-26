---
name: 条件逻辑块脚本写法偏好
description: 用户对 canvas-editor 条件脚本的写法要求——直接写 key 名、values 为原始数组
type: feedback
---

条件逻辑块的脚本中，数据源变量必须能直接写 key 名（如 `TYPE === 1`、`_TYPE_ == 0`），不要要求 `values.TYPE` 这类对象属性写法；函数模式下 `values` 参数是原始数组 `[{key, value}]`，不是 map。

**Why:** 用户先后三次纠正：`values.xxxx` 不是预期格式、预期直接填 `xxxx`、values 本身是数组。这是强偏好，不是一次性要求。

**How to apply:** 设计或修改用户可编写的脚本 DSL 时，把 key 注入为局部变量、保持原始数据结构传参；弹窗 placeholder、文档和示例统一用直接写 key 的形式。
