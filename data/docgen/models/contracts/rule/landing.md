---
slot: landing
carrier: rule
owner: landing
required: true
---

# 契约卡：rule / landing

| 栏 | 内容 |
|---|---|
| 语义 | 判据结论写回哪里的落点声明 |
| 值域 | `landing.target` 取路径引用；`landing.kind` 取 `file` 或 `ledger` |
| 必填空值 | `target` 必填；`kind` 缺省按 `file` 解释 |
| 来源 | `data/docgen/models/rules/jsons/<rule>/index.json` 的 `landing` |
| 失败码 | `CONTENT_NOT_ID`、`FORM_IMPL_IN_DATA` |
| 正反例 | `fixtures/contracts/rule/landing/good.json`、`fixtures/contracts/rule/landing/bad.json` |
