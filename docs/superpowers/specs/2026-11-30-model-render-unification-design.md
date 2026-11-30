# 模型与渲染统一：设计（spec）

> 状态：待评审（spec）
> 日期：2026-11-30
> 来源：`docs/research/20261130114814-model-semantics-consistency/index.md`（v5，结论版）
> 作者：主 agent（spec 作者）；testcase 由 `senior-sdet` 在独立上下文编写，署名见 testcase 文件头
> 范围：rule 与 agent 的模型、算子、渲染、定义、索引；现有三个建模技能的正文与脚本。skill 作为第三类产物不在范围。

## 1 背景与目标

### 1.1 背景

仓库里 rule 与 agent 各自演化，形成两套模型、两套算子、两套渲染路径；模型里写了字段，渲染器可能不读；句子骨架和连接词焊在渲染器里，模型只能填槽；定义只是脚注；索引和清单靠人维护。

关键依据：

- rule 有独立算子表：`src/docgen/models/rules/types/schema.ts:139`。
- agent 有独立算子表，且在函数体内：`src/docgen/models/agents/render/sections.ts:351`。
- 未知算子会漏出英文代号：`src/docgen/models/agents/render/sections.ts:375`。
- 模型有句式模板，渲染器另写一份：`data/docgen/models/agents/jsons/_shared.json:34`、`src/docgen/models/agents/render/sections.ts:515`。
- 定义只是术语解释：`src/docgen/models/rules/types/schema.ts:55`、`src/docgen/models/rules/render/body.ts:41`。
- 注册契约只有两个键：`src/docgen/infra/types.ts:5`；注册时丢 `fields` / `validate`：`src/docgen/models/agents/kind.ts:59-62`。

### 1.2 目标

1. 同一语义只允许一个类型定义、一个渲染实现；领域字段（席位、职责、权限）保持独立。
2. 算子、类型、节点、布局按家族注册；位置只接受对应家族；未知项硬失败。
3. 键策略两边一致；散文按值形态判，整句即红。
4. 定义成为结构体节点：单源存储、模型只存 id、渲染 inline、四条门校验。
5. 索引由脚本生成，不手写；`index:check` 每次重算并比对。
6. 现有三个建模技能完成正文、reference 与脚本迁移，技能之间不复制判据。
7. 建立闭环：每条规则都有检测、阻断、修法、复验；最终用故障注入证明。

## 2 范围与非目标

### 2.1 范围

- 类型家族与注册契约：模型、节点、算子、布局。
- 算子注册表统一与硬失败。
- 未知键拒绝与值形态散文检查。
- 定义结构体、单源、inline、四条门。
- 句式层：主语 + 连接词 + 宾语；连接词受控枚举。
- 索引引擎与适配器、新鲜度检查。
- `modeling-conventions`、`rule-modeling`、`agent-modeling` 的正文、reference 与脚本迁移。
- 故障注入演练。

### 2.2 非目标

- 不做 skill 作为第三类产物（kind、模型、渲染器、基线）。
- 不合并角色字段：`seat`、`duty`、`permissions`、`escalation`、`records` 各留各的。
- 不改评分口径。
- 不新增 P0 之外的算子；需要时记 `docs/after/`。
- 不做巨型 `definitions.json`；不手写索引。
- 不在本轮改业务产物文字，M6 除外；M6 的文字变化与基线重签、变更说明同批。

## 3 输入与输出

### 3.1 输入

- 模型：`data/docgen/models/rules/jsons/*/index.json`、`data/docgen/models/agents/jsons/*/index.json`。
- 注册表：代码模块中的算子、类型、节点、布局定义。
- 需求来源：研究记录 v5 与本次讨论的拍板结果。

### 3.2 输出

- 生成物：`output/rules/*.md`、`output/agents/*.md`（沿用现有路径）。
- 索引：`output/registry/index.json`（新增，gitignore，不进 git）。
- 定义源：`data/docgen/definitions/<namespace>/<id>.json`；命名空间为 `common`、`rule`、`agent`。
- 术语登记源：`data/docgen/terms/<namespace>.json`；字段：id、term、kind、owner、definitionPath、usedBy、status、fingerprint。
- 豁免登记：`data/docgen/registry/waivers.json`；字段：id、rule、file、reason、owner、expiresAt。
- 命令：
  - `npm run index:write` / `npm run index:check`
  - `npm run check:model`（未知键、未知算子、未知类型与节点、值形态、定义四条门）
  - `npm run check:skills`（复制检测、悬空指针、术语登记）
  - `npm run check`（总入口，包含以上全部）
- 检查器：未知键、未知算子、未知节点、值形态、定义四条门、复制检测、悬空指针、术语登记。
- 技能资产：三个建模技能的正文、reference、脚本。

### 3.3 接口

```ts
type Input =
  | { kind: 'value'; value: unknown }
  | { kind: 'field'; record: string; field: string; value: unknown }
  | { kind: 'line'; text: string; lineNo: number }
  | { kind: 'doc'; text: string }
  | { kind: 'refs'; ids: string[] }

interface Verdict { ok: boolean; actual?: unknown; expected?: unknown; reason?: string }

interface Operator<P> {
  id: OpId
  mode: 'executable' | 'manual'
  params: P
  judge?: (input: Input, params: P) => Verdict
  label: (params: P) => string
  cases: { pass: unknown; fail: unknown }
}

interface IndexFamily {
  id: 'operator' | 'model' | 'node' | 'layout' | 'definition' | 'cli' | 'skill'
  source: string[]
  entries: () => Entry[]
  entrySchema: Schema
  checks?: Check[]
  renderView?: (entries: Entry[]) => string
}
```

### 3.4 数据格式与注册源

**定义条目**：`data/docgen/definitions/<namespace>/<id>.json`

```json
{ "id": "common.goodperson", "term": "好学生", "body": [ { "op": "gte", "field": "语文", "value": 90 } ], "owner": "rule-modeling" }
```

- `id` 含命名空间；跨命名空间同名局部名不算重复，只有完整 id 相同才是 `DEF_DUPLICATE`。
- `body` 是节点数组，不是字符串。

**术语条目**：`data/docgen/terms/<namespace>.json`

```json
{ "id": "common.goodperson", "term": "好学生", "kind": "definition", "owner": "rule-modeling", "definitionPath": "data/docgen/definitions/common/goodperson.json", "usedBy": ["rule-modeling"], "status": "referenced", "fingerprint": "sha256:..." }
```

- `status` 取值域：`declared`、`referenced`、`orphan`、`stale`。
- `orphan` 只告警；定义孤儿仍按 A6 判红。

**索引家族源与条目**：

| 家族 | source | entrySchema |
|---|---|---|
| operator | `src/docgen/models/shared/operators.ts` | id、params、mode、judge、cases、family |
| model | `src/docgen/models/rules/types/index.ts`、`src/docgen/models/agents/types/*.ts`、两侧模型 JSON | typeName、fields、validate、owner |
| node | `src/docgen/models/shared/nodes.ts` | kind、fields、allowedSlots |
| layout | `@seedhuang/retro-skills-utils/markdown` 的 Block | name、params |
| definition | `data/docgen/definitions/**/*.json` | id、term、owner、fingerprint |
| cli | `package.json`、`scripts/common/lib/cli-specs.mjs` | command、group、returns、sideEffects |
| skill | 未启用 | `families.skill.enabled = false`，不计入空家族 |

**基线哈希**：`docs/devworkflows/<任务>/baseline-hashes.json`

```json
{ "kind": "agent", "id": "reviewer-audit", "sha256": "...", "command": "npm run agents:baseline:check" }
```

**退出码口径**：

- 上表业务错误码 → exit 1；`MissingComponentData` 保留现有 exit 2（环境/配置档），作为唯一例外。
- 系统错误（ENOENT、TypeError 等）→ exit 2。
- 未映射码按 2 处理；不得把业务失败吞成 0。
- `check:model` 与 `agents:check` / `rules:check` 使用同一校验器：同一失败面必须两边都红，不是任一红。

## 4 状态与转移

| 对象 | 状态 | 事件 | 守卫 |
|---|---|---|---|
| 模型 | 草稿 → 已注册 → 已渲染 → 已校验 → 已基线 | 新增 / 修改 / 生成 / 门禁 | 未注册类型、未知键、未知算子 → 停 |
| 索引 | 最新 → 过期 → 已重写 | 源变 / `index:write` / `index:check` | 缺失、过期、空家族 → 红 |
| 定义 | 文内 → 被引用 → 已提升 → 共享 | 第二个消费者出现 / owner 确认 | 悬空、孤儿、重复、过期 → 红 |
| 技能脚本 | 旧实现 → 适配器 → 重复删除 | 切统一引擎 / 删重复驱动 | 输出与基线不一致 → 停 |
| 基线 | 当前 → 变更 → 重签 | 输出变化 | 无变更说明不得重签 |

状态转移的共同守卫：**先检测、再阻断、再修复、再复验。** 任一环缺失，状态不得前进。

## 5 失败面与边界

| 失败面 | 检测 | 阻断 | 修法 |
|---|---|---|---|
| 未知键 | 模型校验 | `agents:check` / `rules:check` exit 1 | 补注册或删键 |
| 未知算子 | 注册表校验 | 同上 | 补算子或改模型 |
| 未知节点 / 类型 | 注册表校验 | 生成 / 门禁 | 补注册或改模型 |
| 值里有整句 | 值形态检查 | `npm run check` | 改结构或改文案 |
| 悬空定义引用 | 定义四条门 | 门禁 | 补定义或改引用 |
| 孤儿定义 | 定义四条门 | 门禁 | 删除或建立引用 |
| 重复定义 id | 定义四条门 | 门禁 | 合并或改名 |
| 定义索引过期 | 定义四条门 | 门禁 | 重生成索引 |
| 索引缺失 | `index:check` | 门禁 | `npm run index:write` |
| 索引过期 | `index:check` | 门禁 | 同上 |
| 索引家族 0 条 | `index:check` | 门禁 | 修扫描根或补注册 |
| 模型与产物不一致 | 双向对账 | 门禁 | 重生成 |
| 技能复制判据 | 复制检测 | 门禁 | 改指针 |
| 技能悬空指针 | 悬空指针检查 | 门禁 | 修正指向 |
| 术语未登记 | 术语登记检查 | 门禁 | 登记或改纯名词 |
| 基线漂移无说明 | 变更说明检查 | 门禁 | 补变更说明或回退 |

错误码与观察命令：

| 失败面 | 错误码 | 观察命令 |
|---|---|---|
| 未知键 | `UNKNOWN_KEY:<path>` | `npm run check:model` |
| 未知算子 | `UNKNOWN_OPERATOR:<path>:<op>` | `npm run check:model` |
| 未知类型 | `UNKNOWN_TYPE:<type>` | `npm run check:model` |
| 未知节点 | `UNKNOWN_NODE:<path>:<kind>` | `npm run check:model` |
| 未知布局 | `MissingComponentData:<section>` | `npm run check:model`；生成阶段同样报 |
| 整句散文 | `PROSE_VALUE:<path>` | `npm run check:model` |
| 悬空定义 | `DEF_DANGLING:<id>` | `npm run check:model` |
| 孤儿定义 | `DEF_ORPHAN:<id>` | `npm run check:model` |
| 重复定义 | `DEF_DUPLICATE:<id>` | `npm run check:model` |
| 定义索引过期 | `DEF_INDEX_STALE:<id>` | `npm run check:model` |
| 索引缺失 | `INDEX_MISSING` | `npm run index:check` |
| 索引过期 | `INDEX_STALE` | `npm run index:check` |
| 空家族 | `INDEX_EMPTY_FAMILY:<family>` | `npm run index:check` |
| 模型与产物不一致 | `OUTPUT_MISMATCH:<id>` | `npm run check:model` |
| 技能复制 | `SKILL_COPY:<file>` | `npm run check:skills` |
| 悬空指针 | `SKILL_POINTER:<name>` | `npm run check:skills` |
| 术语未登记 | `TERM_UNREGISTERED:<term>` | `npm run check:skills` |
| 基线漂移无说明 | `BASELINE_NO_NOTE:<id>` | `npm run check` |

边界：

- 未知项一律红，不设「新东西先放行」的默认。
- 扫描 0 个文件 = 红，不当作「没有发现问题」。
- 豁免必须带 reason、owner、期限；过期即红。
- 短名词长度上限 12 字符；超限即视为复合概念，必须定义或改名。

## 6 可观察的验收判据

| # | 判据 | 观察方式 |
|---|---|---|
| A1 | 总门禁通过 | `npm run check` exit 0 |
| A2 | 索引一致 | `npm run index:check` exit 0；手改或删索引 → exit 1 |
| A3 | 未知算子被挡 | 模型写未注册算子 → `agents:check` 或 `rules:check` exit 1，报 `UNKNOWN_OPERATOR` |
| A4 | agent 未知键被挡 | agent 模型多写一个键 → 校验 exit 1 |
| A5 | 整句被挡 | 字段写整句 → 值形态检查 exit 1 |
| A6 | 定义四条门 | 悬空、孤儿、重复、过期四个负例分别 exit 1 |
| A7 | 输出不变 | M0–M5：`npm run agents:baseline:check` 与 `npm run rules:baseline:check` exit 0，生成物逐字节相同；M6：`baseline:update` 与变更说明同批 |
| A8 | 故障注入 | 六类：未注册算子、agent 未知键、整句、悬空定义、手改索引、技能复制判据；注入全红，撤销全绿 |
| A9 | 检查有负例 | 每个新增检查至少一条负例，实现前红、实现后绿 |
| A10 | 文档命名 | `npm run doc:name` exit 0 |

## 7 测试

测什么：覆盖 §5 的每个失败面、§6 的每条验收判据，以及 M0–M6 的里程碑出口。为什么：这些是本设计的唯一安全网；没有负例的检查不能证明闭环成立。

测试用例文件：`docs/superpowers/specs/2026-11-30-model-render-unification-design-testcase.md`

本节不内联用例；用例由 `senior-sdet` 独立编写。

## 8 依据锚

| 结论 | 依据 |
|---|---|
| rule 有独立算子表 | `src/docgen/models/rules/types/schema.ts:139` |
| agent 算子表在函数体内 | `src/docgen/models/agents/render/sections.ts:351` |
| 未知算子漏英文 | `src/docgen/models/agents/render/sections.ts:375` |
| rule 拒绝未登记字段 | `src/docgen/models/rules/types/schema.ts:503-504` |
| agent 不拒绝未知键 | `src/docgen/models/agents/types/base.ts:127`、`:14` |
| 模型模板与渲染器各写一份 | `data/docgen/models/agents/jsons/_shared.json:34`、`src/docgen/models/agents/render/sections.ts:515` |
| 定义只是术语解释 | `src/docgen/models/rules/types/schema.ts:55`、`src/docgen/models/rules/render/body.ts:41` |
| 注册契约只有两键 | `src/docgen/infra/types.ts:5` |
| 注册丢元数据 | `src/docgen/models/agents/kind.ts:59-62` |
| 段返回只查数组 | `src/docgen/infra/render.ts:19`、`:45` |
| 索引只有 CLI 清单且靠手写清单 | `package.json:10`、`scripts/common/tools/build-cli-inventory.mjs:10-28` |
| 既有「不合并模型」决策 | `docs/prd/20261113195604-rule-agent-shared-infra.md:56` |

## 9 依赖与风险

### 9.1 依赖

- Node 与现有 TS 运行方式；现有门禁 `npm run check`、`agents:check/gate`、`rules:check/gate`。
- 基线机制与 `doc:name`。
- `senior-sdet` 独立编写 testcase；`reviewer-audit` 审计 plan 与承接关系。

### 9.2 风险

| 风险 | 影响 | 缓解 |
|---|---|---|
| 输出变化被重签掩盖 | 漂移被当成正常变更 | 重签必须附变更说明，且与改动同批 |
| agent 算子表依赖 helpers | 提出去后签名变化 | 加 `ctx` 参数，先保证输出不变 |
| 先删重复驱动导致技能坏 | 技能不可用 | 先迁移脚本，再删驱动 |
| 索引用源 sha 判新鲜 | 只改注释也红 | 新鲜度比重新生成的条目，不比源 sha |
| 长期分支 | 改到一半无法合并 | 每个里程碑一个分支，出口绿即合并 |
| 范围膨胀 | 做不完 | 新算子/新类型记 after，不在里程碑加 |

## 10 显式假设

以下为未最终确认的推断，按此设计；变更则同步修 spec。

1. 共享定义的命名空间按归属域分（common / rule / agent），源文件落 `data/docgen/definitions/<namespace>/<id>.json`；owner 是第一个定义者；脚本按引用数提示提升。
2. 连接词枚举放共享句式注册表，模型只引用 id。
3. 索引产物不进 git；索引是常驻能力（`index:write` / `index:check`）。
4. 技能脚本保留为薄适配器，逐步收编到统一 CLI（`src/docgen/builders/cli.ts`）。
5. `label-only` 不作为长期形态；改为 `manual`，必须给 `prompt`、`passWhen`、`failWhen`、`evidence`。
6. 基线重签接受；每次重签附变更说明。
7. 技能批 1 暂缓，等产品功能收集与技术评审后作为开工第一项。
8. 豁免登记落 `data/docgen/registry/waivers.json`，过期即红。
9. 索引里的 `skill` 家族在 skill kind 进场前保持 `enabled: false`，不算空家族。

## 11 里程碑

| 里程碑 | 结果 | 出口 |
|---|---|---|
| M0 | 决策与基线冻结 | `npm run check` 绿；哈希留档到 `docs/devworkflows/<任务>/baseline-hashes.json` |
| M1 | 算子未知即红 | 未知算子用例让两个检查 exit 1 |
| M2 | 索引最小闭环 | `index:check` 能抓缺失、过期、空家族 |
| M3 | 键与散文 | agent 未知键、整句都红 |
| M4 | 定义四条门 | 四类负例分别红 |
| M5 | 技能最小闭环 | 复制判据、悬空指针都红 |
| M6 | 全量迁移与演练 | 六类故障注入（未注册算子、未知键、整句、悬空定义、手改索引、技能复制）全红；撤销后全绿 |

## 12 交付物与不接受项

交付物：spec、testcase、plan、实现代码、测试、索引、技能资产、`gate-record.md`、故障注入记录。

不接受：

- 检查写了但没有负例。
- 索引提交进 git 但没有新鲜度门。
- 重签基线没有变更说明。
- 技能里继续复制判据。
- 未知项被静默放行。

## 13 M6 句式节点与连接词枚举（补充）

> 本节补齐 M6 的接口定义；M6 仍另立 plan，不在 M0–M5 执行。本节追加在文末，不改动前文行号。

### 13.1 节点

```ts
type Node =
  | { op: string; field?: string; value?: unknown }
  | { anyOf: Node[] }
  | { allOf: Node[] }
  | { not: Node }

const CONNECTORS = ['because', 'therefore', 'unless', 'if', 'and', 'or'] as const
type ConnectorId = (typeof CONNECTORS)[number]

interface Clause {
  kind: 'clause'
  subject: Node | { ref: string } | string
  connector: ConnectorId
  object?: Node | { ref: string } | string
}
```

- `subject` / `object` 只能是节点、定义引用或纯名词；自由字符串不允许。
- `connector` 只能是 `CONNECTORS` 的成员；中文文案由渲染器常量表给出，模型不存中文连接词。
- 出现位置：`assert[i].clause` 与 `when.clause`（可选）；`label` / `name` 仍是短名词，不承担句子。

### 13.2 连接词表

| id | 中文 | 用途 |
|---|---|---|
| because | 因为 | 原因 |
| therefore | 所以 | 结果 |
| unless | 除非 | 例外 |
| if | 如果 | 条件 |
| and | 并且 | 并列 |
| or | 或者 | 任选 |

### 13.3 渲染与校验

- `renderClause(c)`：主语 + 连接词 + 宾语；标点由渲染器常量表给出，模型不写。
- 未知连接词：`UNKNOWN_NODE:<path>:connector:<id>`（沿用现有码，不新增）。
- 主语或宾语为自由字符串：`PROSE_VALUE:<path>`。
- 退役：`noteTemplate`、`description.template`、`literal`、整句模板在 M6 删除；旧值只允许去 git 历史查。

### 13.4 验收

- TC-25 与 TC-26 可执行；M6 输出变化与 baseline 重签、变更说明同批。
- 类型契约：`Clause` 与 `ConnectorId` 纳入 §3.3 的类型契约用例（TC-112、TC-113）。
