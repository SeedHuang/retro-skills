---
slot: boundary
carrier: agent
owner: duty.constraint
required: false
---

# 契约卡：agent / boundary

| 栏 | 内容 |
|---|---|
| 语义 | 席的越界声明：正文之外那部分用引用登记，不写自由文本 |
| 值域 | `items[]` 取词表 id 数组；`routeTo` 取席 id |
| 必填空值 | 无越界声明时整栏缺省；一旦出现 `items` 必须 ≥1 项 |
| 来源 | `data/docgen/models/agents/jsons/<seat>/index.json` 的 `duty.constraint` 与 `notFor` |
| 失败码 | `CONTENT_NOT_ID` |
| 正反例 | `fixtures/contracts/agent/boundary/good.json`、`fixtures/contracts/agent/boundary/bad.json` |
