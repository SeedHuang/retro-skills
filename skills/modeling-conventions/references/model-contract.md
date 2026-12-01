# 模型契约（类型 / 算子 / 定义 / 索引）

> 本文件是四件事的唯一来源摘要：类型家族、算子注册表、定义结构、索引。
> 代码单源：`src/docgen/registry/manifest.ts`、`src/docgen/models/shared/operators.ts`、`src/docgen/models/shared/definitions.ts`。

## 类型家族（`output/registry/index.json` 的 `families`）

| 家族 | id 形态 | 条目键 |
|---|---|---|
| operator | 算子名（`eq` / `fieldNonEmpty`） | `id` `args` `kind` `domain` `form` `context` `family` |
| model | 类型名（`RuleModel` / `ReviewerModel`） | `id` `fields` `family` |
| cli | 命令名（`rule-exec`） | `id` `group` `family` |
| skill | 未启用（`enabled = false`，不计入空家族） | — |

## 算子注册表

- 单一表 `OPERATORS` 60 条：rule 14 + agent 22 + 试点 5（3 条 `kind:'text'`、2 条 `kind:'judge'`）+ 段级 14（frontmatter 3 / 表格 1 / 列表 3 / escalation 2 / rule 卡面 5）+ 席描述 5（`triggerPhrases` / `respondentBrief` / `readingBrief` / `occasionBrief` / `sdetBrief`）；`eq` 标 `family: 'both'`
- 布局注册表 `LAYOUTS` 16 条（`src/docgen/models/shared/layouts.ts`）：`doc` / `section` / `title` / `quote` / `para` / `list` / `bullets` / `steps` / `table` / `row` / `cell` / `frontmatter` / `term` / `sentence` / `bold` / `not-for`；Markdown 前缀（`# ` / `> ` / `- ` / `N. ` / 表格竖线 / `**` 加粗）只由布局产出
- 派生视图 `RULE_OPS`（14）与 `AGENT_OPS`（22）是同一批对象的子集，不另存 id
- 每条登记 `kind`（judge/text）/ `domain` / `form` / `context` / `args`（参数 schema）/ `judge` 或 `textReason`；重复由 `assertOrthogonal` 判（`OP_DUPLICATE` / `BAD_ARG:*.form` / `BAD_ARG:*.equivalentTo`）
- 未登记即红：rule 报 `UNKNOWN_OPERATOR`（exit 1）；agent 报 `UNKNOWN_OPERATOR:<path>:<op>`
- 新增算子只改 `operators.ts` 一处，补 `data/docgen/registry/operator-cases.json` 的冻结集，然后跑 `npm run ops:freeze; npm run index:write`

## 定义

- 结构：`{ id, term, body }`，`body` 是结构块；引用只写 `ref`
- 位置：`data/docgen/definitions/<common|rule|agent>/<name>.json`
- 四条门：`DEF_DANGLING` / `DEF_ORPHAN` / `DEF_DUPLICATE` / `DEF_INDEX_STALE`（观察命令 `npm run check:model`）

## 索引

- `npm run index:write` 生成，`npm run index:check` 校验
- 失败码：`INDEX_MISSING` / `INDEX_STALE` / `INDEX_EMPTY_FAMILY`
- 手改索引 = 下一次 `index:check` 必红

## 值形态

- 字符串叶子含「句末标点 + 谓语 / 情态词」= 整句 → `PROSE_VALUE`
- 节点树里只许登记过的布局与算子：裸字符串（节点外写字面串）→ `PROSE_VALUE`；越界子节点 → `UNKNOWN_NODE`
- 短名词（`label` / `name` / `term`）≤ 12 字符；超限视为复合概念，必须定义或改名

## 席描述（`seat.description`）与段树（`sections`）

- 单一引擎：`schemaVersion` 一律 `2`，`description` 是节点树（`layout` / `props` / `children` / `op` / `args`）；`1` 的 `parts` 模板已随 P4 收口删除，缺该键（按 1 处理）即 `UNKNOWN_VERSION`
- 分流点唯一：`src/docgen/infra/render.ts` 的 `descriptionOf`；其余模块不得按版本选渲染路径
- 同席同时有 `parts` 与节点树 → `DUAL_SOURCE`；席模型缺 `schemaVersion` 或不为 `2` → `UNKNOWN_VERSION`（都 exit 1）
- 段树 `sections.<段名>`：agent 为 `frontmatter` / `checklist` / `never` / `outputFormat` / `outputs` / `escalation`，rule 为 `body`；**存在即走 `walk`**（布局 + 算子），缺省走旧段函数——分流只看段键有无，不看版本

## 未知项、产物差集与豁免

- 未知类型 / 节点 / 布局 → `UNKNOWN_TYPE:<type>` / `UNKNOWN_NODE:<path>:<key>` / `MissingComponentData:<section>`
- 模型与产物不一致（多一件 / 少一件都算）→ `OUTPUT_MISMATCH:<id>`
- 观察命令统一为 `npm run check:model`
- 豁免登记：`data/docgen/registry/waivers.json`，一条六字段（`id` `rule` `file` `reason` `owner` `expiresAt`）；`id` 必须是**完整 finding**（`CODE:detail`），裸码前缀（如 `UNKNOWN_NODE`）报 `WAIVER_INVALID_ID` 且不生效；`file` **参与命中**（写模型文件的仓库相对路径，如 `data/docgen/models/agents/jsons/reviewer-qa/index.json`），同一条 finding 在别的文件里不会被吞，缺 `file` 或路径不符一律不生效；定义门 / 产物差集的 finding 无模型文件身份，**不可豁免**；过期 → `WAIVER_EXPIRED:<id>`，缺件 → `WAIVER_INCOMPLETE:<id>`，两者都不享有豁免效力
