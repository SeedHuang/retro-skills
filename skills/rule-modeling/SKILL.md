---
name: rule-modeling
description: 把 rule 需求文档拆成判定模型 JSON（触发条件 + 义务 + 叶子算子），渲染成 rules/<id>.md 并过 gate；新建规则与改规则正文都走这里。当用户说「新建规则 / 写一条规则 / 改规则正文 / 把这份需求落成 rule」时使用。Do not use for 能力评测（走 rule-eval）、文档形态体检（走 scs check rules）、skill 或 agent 建模。
---

# rule-modeling：需求文档 → rule 模型 → 正文

输入是 rule 需求文档（PRD / 问题单 / 口述记录都算），不是现成规则文件。新增与修改都走同一条链路：只改模型与判例，`rules/*.md` 由引擎渲染，不手写。

## 适用边界

- 输入是需求文档（PRD / 问题单 / 口述），不是现成 `rules/*.md`；新增与修改同一条链路。
- 只改模型与判例；评测走 `rule-eval`，形态检查走 `scs check rules`，agent 卡走 `agent-modeling`。

## 流程

1. **抽判定树**：需求文档里每句约束落成 `when`（触发条件）+ `assert[]`（义务）。落不下的句子回问需求方，不自行补语义。
2. **落模型**：写 `tools/docgen/models/rules/jsons/<id>/index.json`；新规则同时在 `jsons/rules.json` 的 `rules` 数组登记 id。
3. **落判例**：写 `jsons/<id>/testcase.json`，至少一条 `expect: pass`、一条 `expect: fail`。
4. **预算自查**：渲染正文 100–500 字；单条定义 ≤100 字。超 500 时只提示「建议改用 skill」，是否迁移由用户决定，工具不自动降级。
5. **生成**：`npm run rules:check` → `npm run rules:preview` 看正文 → `npm run rules:generate` 落 `rules/<id>.md`。
6. **过门**：正文有意变更时 `npm run rules:baseline:update` → `npm run rules:gate` → `npm run check`。

## 硬约束

1. **不手写 `rules/*.md`**：正文唯一来源是模型；改措辞就改 `label` / 算子参数，再重新生成。
2. **不改引擎**：schema / 渲染 / 校验只有 `tools/docgen/models/rules/` 一份；要改先改引擎，再回本流程。
3. **label 只许名词短语**：≤12 字符，不含标点、逻辑词（或 / 且 / 任一 / 全部…）、情态词（必须 / 不得 / 确认…）；谓词由算子产出。
4. **字段白名单**：只许 `id` / `impl` / `type` / `scope` / `title` / `when` / `assert` / `definitions` / `renderMeta` / `residual` / `refs` / `landing`；未登记字段一律不加。
5. **义务要可判**：每条 `assert` 带 `probe`；判不了的用 `kind: manual` 交人工，不许留自由字符串。

## 做完核对

1. `npm run rules:check` 退出 0（模型与投影一致）。
2. `npm run rules:gate` 退出 0。
3. `npm run check` 通过。
4. 需求文档的每条约束在 `when` / `assert` 里有对应项；对不上的写出「为什么不做」。

## 字段与判据去哪读

- 字段白名单、算子语义、label 形状：`tools/docgen/models/rules/types/schema.mjs`
- 正文渲染：`tools/docgen/models/rules/render/body.mjs`
- 预算与题库口径：`tools/docgen/models/rules/verify/schema-notes.md`
- 命令全集：`package.json` 的 `rules:*`
