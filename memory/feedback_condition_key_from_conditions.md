---
name: 条件变量判定以 conditions 为准
description: 判断某个 name 是否为条件变量，直接从 conditions 块 values[].key 收集，不要依赖写入接口返回值
type: feedback
---

判断一个 name 是否为条件变量（纯数据源 key），必须从 `conditions` 数组的块数据里收集 `values[].key`（可用 `command.getConditions()`），不要依赖 `setConditionValue` 等写入接口的布尔返回值来反推。

**Why:** 用户明确指出"是否为条件变量可以由 conditions 得到"。写入返回值语义含糊（受是否已声明、是否命中等影响），conditions 本身才是权威数据源，判定应只读它。

**How to apply:** 在赋值/替换等流程里需要区分"条件变量（无控件）"与"真实控件占位符"时，先一次性 `collectDeclaredConditionKeys(command)` 得到 Set，用它决定是否跳过 waitControlReady 的 1500ms 兜底等待，而不是看写入是否返回 true。
