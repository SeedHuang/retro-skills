---
slot: obligation
carrier: rule
owner: obligations
required: true
---

# 契约卡：rule / obligation

| 栏 | 内容 |
|---|---|
| 语义 | 规则卡的义务条目，每条都必须可判 |
| 值域 | `obligations[].id` 取词表 id；`markers[]` 取字符串枚举 |
| 必填空值 | `id` 必填；`markers` 至少 1 项 |
| 来源 | `data/docgen/models/rules/jsons/<rule>/index.json` 的 `obligations` |
| 失败码 | `CONTRACT_MISSING`、`FORM_IMPL_IN_DATA` |
| 正反例 | `fixtures/contracts/rule/obligation/good.json`、`fixtures/contracts/rule/obligation/bad.json` |
