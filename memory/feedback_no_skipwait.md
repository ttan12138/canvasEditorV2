---
name: 拒绝给单条赋值接口加 skipWait 参数
description: 报告页赋值性能优化走批量接口内部合并，不改单条接口签名
type: feedback
---

优化 `setControlValueByPlaceholder` 赋值慢的问题时，用户明确拒绝新增 `skipWait` 参数（"不要增加 skipWait"），要求改为"统一调用一次全部参数的接口"。

**Why:** 用户不愿改变单条接口的语义/签名；`waitControlReady` 对未命中控件的 key 各等 1500ms 导致串行累加，用户更接受在批量接口内部一次性匹配、一次等待。

**How to apply:** 后续遇到"逐条调用导致重复等待/重复渲染"的性能问题，优先在批量接口内部合并匹配与提交，不要给单条 API 加布尔开关参数。
