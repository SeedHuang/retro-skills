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

- 单一表 `OPERATORS` 103 条（实测取数：`node -e "import('./src/docgen/models/shared/operators.ts').then(m=>console.log(Object.keys(m.OPERATORS).length))"`）：分项按 `operators.ts` 的 `group` / `family` 字段读，本文件不复述分项清单；`eq` 标 `family: 'both'`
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

## 值域契约

- 值域基类与形态词表（`ValueBase` / `AcceptForm`）只在 `src/docgen/models/shared/operators.ts` 定义，见 `operators.ts`；本文件只写规范与判据对照，不重复定义。
- L1 算子（`kind==='judge' && group==='judge' && !compose`）必须声明入参基类 `accepts`；`of` / `field` 的解析目标必须存在——这是门 1 的「值域可解析」判据（`entry` 自述字段已删除）。
- 规范句 ↔ finding 码对照表：

> 下表 9 条是值域门 finding 码的**规范句口径**（本文件是这 9 条的载体，检查器按码名逐条核在）；检查器失败码（`SLOT_UNREGISTERED` / `STRUCT_FIELD_IN_DATA` / `SKILL_REF_BROKEN` 等）的含义与修法统一见 [conclusions.md](conclusions.md)，两套码不重叠、不互相替代。

| 规范句 | finding 码 |
|---|---|
| 入参实到值与该算子声明的基类不符（`undefined` / `null` / 混合数组都算不符） | `INPUT_TYPE_MISMATCH` |
| `of` / `field` 的解析目标在模型里查不到，或 L1 缺 `accepts` 声明 | `INPUT_CONTRACT_UNRESOLVED` |
| 声明的 `accepts` 形态不在该类 `domain` 允许的集合内 | `ACCEPTS_DOMAIN_MISMATCH` |
| 类型边界计数超过基线（`--baseline`）或终态非 0（`--zero`） | `TYPE_BOUNDARY_OVER_BASELINE` |
| 豁免登记了本轮原始 finding 全集里不存在的 `(code,file)` | `WAIVER_ORPHAN` |
| `judge` 函数体读了 `a.text` / `o.text` | `JUDGE_TEXT_PASSTHROUGH` |
| `kind==='judge'` 的算子 `args` 里仍持有 `text` 键 | `JUDGE_HOLDS_TEXT` |
| text 出句算子缺 `judgedBy`，或所指不是已登记 judge | `STATEMENT_INCOMPLETE` |
| 技能正文出现值域术语字面量却无指向 operators.ts 的锚点，或本小节对照表缺码 | `VOCAB_NO_ANCHOR` |

- `INPUT_TYPE_MISMATCH` 的 `<point>` 段取**稳定校验点标识**：`schema.evalCond`（rule 侧 `evalCond` 的 `guardValue`）/ `walk.visit`（agent 侧 `visit` 的同一守卫）；不写行号（行号随改动漂移，两个标识在 `operators.ts` 里是 `GUARD_POINT_RULE` / `GUARD_POINT_AGENT`）。

- 一正一反判例（PRD §4.5）：
  - 正例：`fieldNonEmpty` 的 `of: record.<id>.<field>` 指向已声明字段、`accepts` 为 `record`，取值可解析到「声明 + 字段 + 类型」——不需要豁免。
  - 反例：`gt` 拿 `judge(v: unknown)`，字段名由条件节点临时给、无声明可核，类型靠 `Number()` 兜——这是要修掉的形态；登记豁免不算修。

## 席描述（`seat.description`）与段树（`sections`）

- 单一引擎：`schemaVersion` 一律 `2`，`description` 是节点树（`layout` / `props` / `children` / `op` / `args`）；`1` 的 `parts` 模板已随 P4 收口删除，缺该键（按 1 处理）即 `UNKNOWN_VERSION`
- 分流点唯一：`src/docgen/infra/render.ts` 的 `descriptionOf`；其余模块不得按版本选渲染路径
- 同席同时有 `parts` 与节点树 → `DUAL_SOURCE`；席模型缺 `schemaVersion` 或不为 `2` → `UNKNOWN_VERSION`（都 exit 1）
- 段的清单与顺序见 `data/docgen/models/skeletons/agent/base.json` 的 `sections` 数组（本文件不复述）

## SECTION_OPS

- `src/docgen/models/agents/render/section-ops.ts`：11 项，键 = 节 id，每项只含 `id` / `blocks`；`blocks` 返回 `Block[]`（刻意区别于句子算子的 `render`）
- 不并入 `OPERATORS`，也不出现 `kind: 'section'`；与 `OPERATORS` 键集交集为空（正交门判一面）
- 段内字形归该节算子；节间空行与文末换行归装配器（`src/docgen/infra/render.ts` 的 `assemble`）

## 骨架

- 位置：`data/docgen/models/skeletons/<carrier>/<type>.json`（本期只有 `agent/base.json`，零派生）
- 键白名单 10 个：`version` / `carrier` / `type` / `extends` / `sections` / `id` / `required` / `when` / `after` / `remove`；`when` 元素键只 `path` / `key` / `exists`
- 解析期（`parseSkeleton`，exit 2）：`SKELETON_VERSION` / `SKELETON_OP_UNKNOWN` / `SKELETON_WHEN_ON_REQUIRED` / `SKELETON_PATH_UNKNOWN` / `SKELETON_DUP_ID` / `SKELETON_EXTENDS_UNKNOWN` / `SKELETON_UNKNOWN_FIELD`
- 合并后（exit 1）：`SKELETON_REQUIRED_REMOVED` / `SKELETON_REMOVE_UNKNOWN` / `SKELETON_AFTER_UNKNOWN` / `SKELETON_CYCLE`
- 十条码在门 15 逐条计数（`node scripts/common/checks/check-operator-system.mjs`）；`SKELETON_UNKNOWN_FIELD` 为解析期硬失败，直通 exit 2

## 未知项、产物差集与豁免

- 未知类型 / 节点 / 布局 → `UNKNOWN_TYPE:<type>` / `UNKNOWN_NODE:<path>:<key>` / `MissingComponentData:<section>`
- 模型与产物不一致（多一件 / 少一件都算）→ `OUTPUT_MISMATCH:<id>`
- 观察命令统一为 `npm run check:model`
- 豁免登记：`data/docgen/registry/waivers.json`，一条六字段（`id` `rule` `file` `reason` `owner` `expiresAt`）；`id` 必须是**完整 finding**（`CODE:detail`），裸码前缀（如 `UNKNOWN_NODE`）报 `WAIVER_INVALID_ID` 且不生效；`file` **参与命中**（写模型文件的仓库相对路径，如 `data/docgen/models/agents/jsons/reviewer-qa/index.json`），同一条 finding 在别的文件里不会被吞，缺 `file` 或路径不符一律不生效；定义门 / 产物差集的 finding 无模型文件身份，**不可豁免**；过期 → `WAIVER_EXPIRED:<id>`，缺件 → `WAIVER_INCOMPLETE:<id>`，两者都不享有豁免效力
