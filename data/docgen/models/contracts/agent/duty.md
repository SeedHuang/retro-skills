---
slot: duty
carrier: agent
owner: duty
required: true
---

# 契约卡：agent / duty

| 栏 | 内容 |
|---|---|
| 语义 | 席的职责三元：触发取哪、动作做什么、约束是什么 |
| 值域 | `action.verb` 取动作 id；`action.objects` 取对象 id 数组（并列列举，AND；元素可为字符串或 `{text, examples}`）；`action.emit` 取产出 id 数组；`action.manner.kind` 只取 `criteria`；`action.manner.qualifier` 若出现须为非空字符串 |
| 渲染算子语义类型 | `capabilityAction`、`sdetBrief`、`readingBrief` 为 AND 列表（固定 `、`）；`occasionBrief` 为 OR 列表（前段 `、`、末位 `或`）。算子不接受任何连接符参数，语义不可由入参改变（钉在 `src/docgen/models/agents/test/d-join-structure.test.ts` 的 D-5） |
| 必填空值 | `verb` 必填；`objects` 为空则卡面不出动作句；`emit` 为空按 0 产出口径 |
| 来源 | `data/docgen/models/agents/jsons/<seat>/index.json` 的 `duty` |
| 失败码 | `CONTENT_NOT_ID`、`FORM_IMPL_IN_DATA` |
| 正反例 | `fixtures/contracts/agent/duty/good.json`、`fixtures/contracts/agent/duty/bad.json` |
