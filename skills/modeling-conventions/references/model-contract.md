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

- 单一表 `OPERATORS` 45 条：rule 14 + agent 22 + 试点 5（3 条 `kind:'text'`、2 条 `kind:'judge'`）+ 段级 4（`fieldValue` / `seatDescription` / `toolsList` / `checklistTable`）；`eq` 标 `family: 'both'`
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

## 席描述（`seat.description`）双引擎

- `schemaVersion`：缺省 1 = `parts` 模板（`{slot}` 填槽）；2 = 节点树（`layout` / `children` / `op`）
- 分流点唯一：`src/docgen/infra/render.ts` 的 `descriptionOf`；其余模块不得按版本选渲染路径
- 同席同时有 `parts` 与节点树 → `DUAL_SOURCE`；席模型缺 `schemaVersion` 或不为 `2` → `UNKNOWN_VERSION`（都 exit 1；`schemaVersion=1` 的 `parts` 分支已在 P4 收口时删除）

## 未知项、产物差集与豁免

- 未知类型 / 节点 / 布局 → `UNKNOWN_TYPE:<type>` / `UNKNOWN_NODE:<path>:<key>` / `MissingComponentData:<section>`
- 模型与产物不一致（多一件 / 少一件都算）→ `OUTPUT_MISMATCH:<id>`
- 观察命令统一为 `npm run check:model`
- 豁免登记：`data/docgen/registry/waivers.json`，一条六字段（`id` `rule` `file` `reason` `owner` `expiresAt`）；过期 → `WAIVER_EXPIRED:<id>`，缺件 → `WAIVER_INCOMPLETE:<id>`，两者都不享有豁免效力
