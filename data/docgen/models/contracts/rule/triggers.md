---
slot: triggers
carrier: rule
owner: triggers
required: true
---

# 契约卡：rule / triggers

| 栏 | 内容 |
|---|---|
| 语义 | 规则卡的触发条件列表 |
| 值域 | `triggers[].id` 取词表 id；`objects` 取对象 id 数组 |
| 必填空值 | `id` 必填且不得空串；`objects` 至少 1 项 |
| 来源 | `data/docgen/models/rules/jsons/<rule>/index.json` 的 `triggers` |
| 失败码 | `SLOT_UNREGISTERED`、`TRIGGER_UNKNOWN` |
| 正反例 | `fixtures/contracts/rule/triggers/good.json`、`fixtures/contracts/rule/triggers/bad.json` |
