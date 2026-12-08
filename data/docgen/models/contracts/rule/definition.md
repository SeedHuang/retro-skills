---
slot: definition
carrier: rule
owner: obligations[].gloss
required: false
---

# 契约卡：rule / definition

| 栏 | 内容 |
|---|---|
| 语义 | 义务里术语的定义，读判据前先看 |
| 值域 | `gloss[].term` 取词表 id；`gloss[].text` 取引用 |
| 必填空值 | `term` 必填；`text` 必须可解析到已登记条目 |
| 来源 | `data/docgen/models/rules/jsons/<rule>/index.json` 的 `obligations[].gloss` |
| 失败码 | `CONTENT_NOT_ID` |
| 正反例 | `fixtures/contracts/rule/definition/good.json`、`fixtures/contracts/rule/definition/bad.json` |
