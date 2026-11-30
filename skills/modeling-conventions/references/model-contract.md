# 模型契约（类型 / 算子 / 定义 / 索引）

> 本文件是四件事的唯一来源摘要：类型家族、算子注册表、定义结构、索引。
> 代码单源：`src/docgen/registry/manifest.ts`、`src/docgen/models/shared/operators.ts`、`src/docgen/models/shared/definitions.ts`。

## 类型家族（`output/registry/index.json` 的 `families`）

| 家族 | id 形态 | 条目键 |
|---|---|---|
| operator | 算子名（`eq` / `fieldNonEmpty`） | `id` `params` `mode` `family` |
| model | 类型名（`RuleModel` / `ReviewerModel`） | `id` `fields` `family` |
| cli | 命令名（`rule-exec`） | `id` `group` `family` |
| skill | 未启用（`enabled = false`，不计入空家族） | — |

## 算子注册表

- rule 18 个：`RULE_OPS`（判定 `fn` + 紧凑渲染 `label`）
- agent 22 个：`AGENT_OPS`（渲染函数，吃 `ctx.fieldLabel` / `ctx.recLabel` / `ctx.renderObs`）
- 未登记即红：rule 报 `UNKNOWN_OPERATOR`（exit 1）；agent 报 `UNKNOWN_OPERATOR:<path>:<op>`
- 新增算子只改 `operators.ts` 一处，然后跑 `npm run index:write`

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
- 短名词（`label` / `name` / `term`）≤ 12 字符；超限视为复合概念，必须定义或改名

## 未知项、产物差集与豁免

- 未知类型 / 节点 / 布局 → `UNKNOWN_TYPE:<type>` / `UNKNOWN_NODE:<path>:<key>` / `MissingComponentData:<section>`
- 模型与产物不一致（多一件 / 少一件都算）→ `OUTPUT_MISMATCH:<id>`
- 观察命令统一为 `npm run check:model`
- 豁免登记：`data/docgen/registry/waivers.json`，一条六字段（`id` `rule` `file` `reason` `owner` `expiresAt`）；过期 → `WAIVER_EXPIRED:<id>`，缺件 → `WAIVER_INCOMPLETE:<id>`，两者都不享有豁免效力
