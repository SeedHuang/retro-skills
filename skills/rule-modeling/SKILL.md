---
name: rule-modeling
description: 把 rule 需求文档拆成判定模型 JSON（触发条件 + 义务 + 叶子算子），渲染成 output/rules/<id>.md 并过 gate；新建规则与改规则正文都走这里。当用户说「新建规则 / 写一条规则 / 改规则正文 / 把这份需求落成 rule」时使用。Do not use for 能力评测（走 rule-eval）、文档形态体检（走 scs check rules）、skill 或 agent 建模。
---

# rule-modeling：需求文档 → rule 模型 → 正文

## 依赖

需要 scs >= 0.2.2：文档里的 `scs` 命令由跨仓 CLI 提供，未安装时按「scs 未安装」报错，不得抛 ENOENT 堆栈。

输入是 rule 需求文档（PRD / 问题单 / 口述记录都算），不是现成规则文件。新增与修改都走同一条链路：只改模型与判例，`output/rules/*.md` 由引擎渲染，不手写。

算子 / 定义 / 索引 / 值形态的契约见 `modeling-conventions` 的 [model-contract.md](../modeling-conventions/references/model-contract.md)；本技能不复制这几类清单。

预演（成立条件无数据）走 probing-with-mvp，不在此复制方法。

## 适用边界

- 输入是需求文档（PRD / 问题单 / 口述），不是现成 `output/rules/*.md`；新增与修改同一条链路。
- 只改模型与判例；评测走 `rule-eval`，形态检查走 `scs check rules`，agent 卡走 `agent-modeling`。

## 流程

1. **抽判定树**：需求文档里每句约束落成 `when`（触发条件）+ `assert[]`（义务）。落不下的句子回问需求方，不自行补语义。
2. **落模型**：写 `data/docgen/models/rules/jsons/<id>/index.json`；新规则同时在 `jsons/rules.json` 的 `rules` 数组登记 id。
3. **落判例**：写 `jsons/<id>/testcase.json`，至少一条 `expect: pass`、一条 `expect: fail`。
4. **预算自查**：渲染正文 100–700 字；单条术语 ≤100 字。超 700 时只提示「建议改用 skill」，是否迁移由用户决定，工具不自动降级。
5. **生成**：`npm run rules:check` → `npm run rules:preview` 看正文 → `npm run rules:generate` 落 `output/rules/<id>.md`。
6. **过门**：正文有意变更时 `npm run rules:baseline:update` → `npm run rules:gate` → `npm run check:impact`，末步 exit 0（提交节点；出处：MAP3 §3 映射表）。

## 硬约束

1. **共用建模约束**：按 `modeling-conventions` 的六条执行（模型唯一源 / 语义落字段 / 不改引擎 / 同域一份模型 / 判例一正一反 / 改完跑三件），缺一条不合格；本技能不复述正文。通用判据见 [decomposition.md](../modeling-conventions/references/decomposition.md)。
2. **label 只许名词短语**：≤12 字符，不含标点、逻辑词（或 / 且 / 任一 / 全部…）、情态词（必须 / 不得 / 确认…）；谓词由算子产出。
3. **字段白名单**：只许 `id` / `impl` / `type` / `scope` / `title` / `when` / `assert` / `renderMeta` / `residual` / `refs` / `landing` / `sections` / `inputSchema`；术语解释写在 `assert[].gloss`，不再建顶层 `definitions`。`sections` 只装呈现结构（`sections.body` 节点树），判据仍只许写在 `when` / `assert`。`inputSchema` 只声明「`field` 收到的值是什么形态」（`AcceptForm` 词表见 `shared/operators.ts`），不写 `nonEmpty` 等断言。
4. **规则特有**：每条 `assert` 必须带 `probe`；判不了的用 `kind: manual` 交人工。

## 做完核对

1. `npm run rules:check` 退出 0（模型与投影一致）。
2. `npm run rules:gate` 退出 0。
3. `npm run check:impact` 退出 0（提交节点；出处：MAP3 §3 映射表）。
4. 需求文档的每条约束在 `when` / `assert` 里有对应项；对不上的写出「为什么不做」。
- [ ] 改动说明或 plan 含「受影响题号：…」行且非空

## 字段与判据去哪读

- 字段白名单、算子语义、label 形状：`src/docgen/models/rules/types/schema.ts`
- 正文渲染：`src/docgen/models/rules/render/body.ts`（带 `sections.body` 的模型走节点树，布局与算子登记表见 `modeling-conventions` 的 [model-contract.md](../modeling-conventions/references/model-contract.md)）
- 预算与题库口径：`src/docgen/models/rules/verify/schema-notes.md`
- 命令全集：`package.json` 的 `rules:*`

## 写作经验（2026-11-19）

1. 义务与承载字段对齐：每条义务的要求必须由明确字段承载（可多个字段）；同一字段被两条义务引用时，其通过条件不得互相冲突；共享的不适用（na）前提不在此限。反例：把「引文逐字」写在义务 7，机检却由义务 1 的 `factQuoteMatches` 判定，两处语义不一致。
2. 口径变更先做影响面枚举：改义务措辞前，在改动说明或 plan 写明「受影响题号：…」行，未写不得合入；实际重判由 rule-eval 在合并后执行。反例：把「引文逐字」并入义务 1 后未列题号，C03/C04/C09 与 C07 的键翻转到合入后才被发现。
3. 预算压缩优先级：字符 / token 超限时先压新加的句子，再考虑提示迁移，不压既有定义；压缩不得改变承载字段与通过条件。反例：「拒绝下结论或请求授权」压成「拒答」，漏掉「请求授权」。
