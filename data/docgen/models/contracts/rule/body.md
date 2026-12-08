---
slot: body
carrier: rule
owner: sections.body
required: false
---

# 契约卡：rule / body

| 栏 | 内容 |
|---|---|
| 语义 | 正文四段（触发 / 义务 / 定义 / 落点）的节点树 |
| 值域 | `sections.body` 的 `op` 取算子表；`args` 的键取该算子的参数表 |
| 必填空值 | `body` 缺省走旧段函数；一旦出现必须是节点树对象 |
| 来源 | `data/docgen/models/rules/jsons/<rule>/index.json` 的 `sections.body` |
| 失败码 | `SLOT_UNREGISTERED` |
| 正反例 | `fixtures/contracts/rule/body/good.json`、`fixtures/contracts/rule/body/bad.json` |
