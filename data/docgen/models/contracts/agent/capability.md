---
slot: capability
carrier: agent
owner: seat.capabilities
required: false
---

# 契约卡：agent / capability

| 栏 | 内容 |
|---|---|
| 语义 | 席可执行的能力声明，本期 0 席启用，只冻结格式 |
| 值域 | `capabilities[]` 取词表 id 数组 |
| 必填空值 | 缺省视为空数组；一旦出现就必须 ≥1 项 |
| 来源 | `data/docgen/models/agents/jsons/<seat>/index.json` 的 `seat.capabilities` |
| 失败码 | `SLOT_UNREGISTERED` |
| 正反例 | `fixtures/contracts/agent/capability/good.json`、`fixtures/contracts/agent/capability/bad.json` |
