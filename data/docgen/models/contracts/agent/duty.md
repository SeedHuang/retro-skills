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
| 值域 | `action.verb` 取动作 id；`action.objects` 取对象 id 数组；`action.emit` 取产出 id 数组；`action.manner.kind` 只取 `criteria`；`action.manner.qualifier` 若出现须为非空字符串；`action.join` 只取 `anyOf` 或 `list` |
| 必填空值 | `verb` 必填；`objects` 为空则卡面不出动作句；`emit` 为空按 0 产出口径 |
| 来源 | `data/docgen/models/agents/jsons/<seat>/index.json` 的 `duty` |
| 失败码 | `CONTENT_NOT_ID`、`FORM_IMPL_IN_DATA` |
| 正反例 | `fixtures/contracts/agent/duty/good.json`、`fixtures/contracts/agent/duty/bad.json` |
