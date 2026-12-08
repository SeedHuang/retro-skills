---
slot: triggers
carrier: agent
owner: seat.triggers
required: true
---

# 契约卡：agent / triggers

| 栏 | 内容 |
|---|---|
| 语义 | 席被调用的触发条件列表，一项 = 一个触发事件 |
| 值域 | `triggers[].id` 取词表 id（kebab-case）；`objects` 取对象 id 数组；`kind` 取 `dispatch` 或 `handoff` |
| 必填空值 | `id` 必填且不得空串；`objects` 至少 1 项；缺 `kind` 时按 `dispatch` 解释 |
| 来源 | `data/docgen/models/agents/jsons/<seat>/index.json` 的 `seat.triggers` |
| 失败码 | `SLOT_UNREGISTERED`、`TRIGGER_UNKNOWN`、`VALUE_NOT_IN_VOCAB` |
| 正反例 | `fixtures/contracts/agent/triggers/good.json`、`fixtures/contracts/agent/triggers/bad.json` |
