# 文档节点引擎与算子正交：设计（spec）

> 状态：已定稿（2026-12-01 用户签字）；P4 按段迁移与 `schemaVersion=1` 分支退场已收口，进度与签字见 `docs/devworkflows/20261130211230-doc-node-engine-operator-orthogonality/gate-record.md` ① 与 §4。
> 日期：2026-11-30
> 需求来源：`docs/prd/20261130211230-doc-node-engine-operator-orthogonality/index.md`（下称 PRD）
> 作者：主 agent（spec 作者）；testcase 由 `senior-sdet` 在独立上下文编写，署名见 testcase 文件头
> 范围：布局节点 + 逻辑节点（算子）双注册表、walker、参数 schema、算子三维修正与正交门、错误码与门落点、P0–P4 迁移与回滚。覆盖 PRD §8 的 P0 至 P4 全部阶段。
> 不改：Markdown 序列化层（块函数/转义/表格拼行）；既有错误码的语义（除 §6.3 明列的收窄项）。

## 0 与 PRD 的差异声明（先读）

PRD 的 §11 有 Q-1～Q-7 七条待决。本 spec 一律按 PRD 的建议列落地，**逐条记为假设 H-1～H-7（§13）**。M0 已于 2026-12-01 签字，故这些假设生效（§13 表头同步注明）；用户若否决某条，只改对应假设与受影响条款，不改其余设计。

本 spec 相较 PRD 有三处**收紧或裁定**，都是为了让条款可判定：

| # | PRD 原文 | 本 spec 裁定 | 理由 |
|---|---|---|---|
| S-1 | §9 A-1 用 `NODE_TEXT_LEAK = 0` 观察；§5.4 码表用 `PROSE_VALUE` | 裸字符串的**错误码**统一为 `PROSE_VALUE`；`NODE_TEXT_LEAK` 只作**指标名**（门输出里的计数键），不进 `exitCodes.ts` | 同一失败面两个码会让「该判哪个」二次分叉，与 PRD §5.4 的 M-1 原则冲突 |
| S-2 | §5.4 把「子节点不被父节点允许」并入既有 `UNKNOWN_NODE` | 采纳；但把「节点同时有 `layout` 与 `op` 两键 / 两键都无」也归 `UNKNOWN_NODE`，不再新增 `NODE_SHAPE` 码 | `UNKNOWN_NODE` 在 `clause.ts:46` 已是「节点键不合法」的码，语义可覆盖 |
| S-3 | §6.2 判据 5「跨族同名必须改名或合并」 | 合并：`eq` 等判定算子在两族本就是**同一语义**（证据 §8.5），保留一份、`family` 变 `both`；只有「同名不同义」才改名 | 现行 agent 数据已在用 rule 的 `eq`（§8.5），按「改名」处理会制造两份同义实现 |

## 1 背景与目标

### 1.1 背景

模型 JSON 里同时装着「可判的语义」与「句子的碎片」，而只有前者能被机器判定。现状证据（每条可在仓库复现）：

| # | 事实 | 依据 |
|---|---|---|
| B-1 | agent 的 22 个算子全部只产文案，没有判定函数 | `src/docgen/models/shared/operators.ts:121-145` |
| B-2 | 模型校验对 `op` 只查「是否登记 / 与 action 配套」，从不求值 | `src/docgen/models/agents/verify/checks.ts:474-477`、`src/docgen/models/agents/verify/operators.ts:33-38` |
| B-3 | `seat.description.parts` 是一行拼接，未知槽位静默变空串 | `src/docgen/models/agents/render/sections.ts:322-323` |
| B-4 | 同一段文字写进 `label` 会被拦（`PROSE_VALUE`/`LabelShape`），写进 `description.parts` 就放行 | `src/docgen/models/rules/types/schema.ts:317-335` 对照 `render/sections.ts:388` |
| B-5 | rule 侧 5 个算子与其它算子函数体逐字相同或正好互补 | §8.4 表（逐条给出行号） |
| B-6 | agent 侧 4 个否定对（`fieldEmpty`/`lineAbsent`/`fieldNeq`/`fieldNotIn`）只因 agent 没有 `not` 组合层才不重复 | `operators.ts:121-145`、`src/docgen/models/agents/verify/checks.ts:309-320` |
| B-7 | 声明了类型但无人消费的「装饰性 schema」：`records[*].shape[].type`、`outputFormat.requiredFields[].type` | `render/sections.ts:337`、`:503` |
| B-8 | 布局焊在代码里：三种类型共用 12 段序列，仅 4 段迁到 Block 形态 | `src/docgen/models/agents/render/index.ts:6-16` |
| B-9 | agent 的 `records[*].shape[*].when` 用的是 **rule 的 `eq`**，而 agent 算子表里没有 `eq`，且这类路径没有被算子登记检查覆盖 | `data/docgen/models/agents/jsons/respondent-architect/index.json:557-561`；`verify/operators.ts:28-37` 的扫描面不含 `records[*].shape[*].when` |

B-9 是本次新发现的证据：它同时证明「两族算子是同一套语义」与「算子登记检查有覆盖缺口」。PRD 未列这一条，本 spec 将其纳入失败面（§6.1 F-9）。

取数（PRD 已测，本文引用其值）：18 席 + 5 份 rule；`description.parts` 字面串 43 个（PRD:50）。

### 1.2 目标

按「先可判、再显示」排序：

1. **可判**：每个逻辑节点指向一个登记算子；算子有 `judge`（或显式标 `kind: 'text'` 并写理由）、参数有类型、结构有门；`judge` 在单测层对正反例判成败。
2. **零裸串**：模型里除 `label` / `term`（词表 id）外不出现字面量；字面量只许住在组件实现与词表里。
3. **正交**：同一 `(domain, form, context)` 的两个算子即红；允许场景差异，但必须显式登记。
4. **同源**：渲染与校验走同一个 `walk`，边渲染边收 findings，不允许两套遍历。
5. **可控**：迁移按批，每批以「逐字节一致」或「已声明变更 + 重签基线」为门；双引擎并存，可单席回滚。

## 2 范围与非目标

### 2.1 范围

| 层 | 内容 |
|---|---|
| 数据 | 节点树（`description`、`when`/`assert`、criterion observable）、`schemaVersion`、词表、`positive` 夹具、算子冻结输入集 |
| 代码 | 布局注册表、算子注册表（合并为一张）、参数 schema、`walk`、门 `check-doc-nodes`、错误码登记、双引擎分流、`npm run ops:freeze`（**待新建**） |
| 流程 | P0–P4 五个批次，每批独立出口（§5.2） |
| 资产 | 三个建模技能（`rule-modeling` / `agent-modeling` / `modeling-conventions`）中与新 schema 冲突的段落同步 |

### 2.2 非目标

1. 不引入 mdast / unified 等第三方 AST 库；不追求通用表达式能力。
2. 不改 Markdown 序列化层（块函数、转义、表格拼行）。
3. 不做 J2（产物 facts 抽取器）——`judge` 只到 J1 夹具层（§8.2）。
4. 不做可视化编辑器 / 表单设计器。
5. 不追求措辞审美。
6. 不在本 spec 内迁移 skill 的教程性正文；只迁「判据 / 流程 / 触发条件」三类可判段落（PRD §2 非目标 6）。
7. 不实现 agent 的 `not` 组合层；`fieldEmpty` 等四个否定对在 P1b 只标 `equivalentTo`，不删（§8.6）。

## 3 术语（中文解释）

| 术语 | 中文解释 |
|---|---|
| 布局节点 | 数据里对布局组件的引用（`layout` + `props` + `children`），决定 Markdown 形式（段、列表、表格、句子连接） |
| 逻辑节点 | 数据里对算子的引用（`op` + `args` + `children`），一次实例化；`children` 只放逻辑子节点 |
| 组件 / 节点 | 组件 = 注册表里的实现（改代码）；节点 = 数据里的实例（改数据）。两者不混称 |
| 算子（operator） | 注册表一条登记：`id` / `kind` / `domain` / `form` / `context` / `args` / `judge?` / `render` / `equivalentTo?` |
| 文案组件 | `kind: 'text'` 的算子：只有 `render`、没有 `judge`，不参与正交比对，必须写 `textReason` |
| 三维修正 | 语义（`judge`）× 形态（`form`）× 场景（`context`）；三者同时等价的两个算子即重复 |
| form（出句模板） | 一个 id，对应 `render` 的一种句型；比结构不比字符串 |
| context（场景） | `value` 值级 / `record` 记录级 / `flow` 自带控制流；场景不同不算重复 |
| 参数 schema | 描述 `props` / `args` 每个键的类型与必填性；布局与逻辑共用同一套语言 |
| 组合许可 | 某个布局节点允许哪些子节点；由布局表声明，运行期判，越界即 `UNKNOWN_NODE` |
| J1 夹具 | 判定的输入来自模型内的正反例（`positive` / `negative`），不依赖真实交付物 |
| 冻结输入集 | 每个判定算子的一组固定输入与期望值，用于回归与等价声明；改动需重冻结 |
| DUAL_SOURCE | 同一席同时存在旧 `parts` 与新节点树；不猜优先级，一律红 |
| 逐字节门 | 渲染结果与现卡（已提交产物）完全一致的判定方式，用 `generate --check` 观察 |

## 4 输入与输出

### 4.1 输入

| 输入 | 落点 | 说明 |
|---|---|---|
| 模型 | `data/docgen/models/{rules,agents,skills}/jsons/<id>/index.json` | 新增顶层 `schemaVersion`；`description` 可为节点树 |
| 布局注册表 | `src/docgen/models/shared/layouts.ts`（新建） | 代码即登记，不落 JSON |
| 算子注册表 | `src/docgen/models/shared/operators.ts`（演进为单一表） | 见 §7.3 |
| 词表 | `data/docgen/models/agents/jsons/_shared.json` 的 `vocab` / `actions` / `schedules` / `objectKinds` / `perspectives` | `term` 节点只接受这些表的 key |
| 算子冻结输入集 | `data/docgen/registry/operator-cases.json`（新建） | 见 §8.3 |
| 既有基线 | `data/docgen/models/*/jsons/<id>/_baseline.json` | 重签须写变更说明（复用 `check-baseline-note`） |

### 4.2 输出

| 输出 | 落点 | 观察方式 |
|---|---|---|
| 产物 | `output/rules/*.md`、`output/agents/*.md`（路径不变） | `npm run agents:check` / `rules:check` |
| 门 | `scripts/common/checks/check-doc-nodes.mjs`（新建），接入 `scripts/check-all.mjs` 的 `runCheck` 区（`:751-772`，插在 `runCheck('skill-single-source', ...)` 之后，即 `:765` 与 `:767` 之间）与 `npm run check:model` | `npm run check:model`、`npm run check` |
| 错误码 | `src/docgen/builders/cli/exitCodes.ts` 的 exit 1 组 | 单测断言 `exitCodeFor(code) === 1` |
| 算子索引 | `output/registry/index.json` 的 `operator` 家族新增 `kind/domain/form/context` | `npm run index:check` |
| 变更说明 | `docs/devworkflows/<任务>/gate-record.md` | `npm run check` 的 `baseline-note` 段 |

命令口径：`npm run check:model` 目前只跑 `check-model-values`（`package.json:16`）。本 spec 要求它聚合为「值形态 + 定义四条门 + 产物差集 + 节点/算子结构门」，**不新增命令名**，避免两条入口语义不同。

### 4.3 节点模型与注册表接口

```ts
// 参数面：布局的 props 与逻辑的 args 共用同一套 schema 语言
type Args = Record<string, unknown>

type Doc = Node[]
type Node = LayoutNode | OpNode

interface LayoutNode { layout: LayoutId; props?: Args; children?: Node[] }
interface OpNode { op: OpId; args?: Args; children?: OpNode[] }   // children 只放逻辑子节点（D1）

interface LayoutSpec {
  id: LayoutId
  props: ArgSchema
  // none = 叶子；inline = 子节点拼成一个行内串；each = 每个子节点各占一条（列表项）；block = 块序列
  // 三种「收子节点」的档位都带类型白名单：inline / each 只收行内节点，block 只收块节点
  children: 'none' | 'inline' | 'each' | 'block' | { only: LayoutId[] }
  render: (children: string[], props: Args, ctx: RenderCtx) => string
}

// 行内节点 = 逻辑节点 / term / sentence；块节点 = 除 doc 之外的块级布局
type InlineNode = OpNode | (LayoutNode & { layout: 'term' | 'sentence' })
type BlockNode = LayoutNode & { layout: 'section' | 'para' | 'list' | 'table' | 'frontmatter' | 'not-for' }

interface OpSpec {
  id: OpId                    // 全局唯一
  kind: 'judge' | 'text'
  domain: 'scalar' | 'array' | 'record' | 'command'
  form: FormId                // 与 render 一一对应的出句模板 id
  context: 'value' | 'record' | 'flow'
  args: ArgSchema
  judge?: (v: unknown, a: Args, input?: Record<string, unknown>) => boolean
  render: (a: Args, children: string[], ctx: RenderCtx) => string
  textReason?: string         // kind === 'text' 必填
  equivalentTo?: { id: OpId; reason: string; cases: string }  // cases = 冻结输入集 id
}

interface RenderCtx {
  vocab: (table: string, key: string) => string   // 词表查表；缺项抛 BAD_ARG
  fieldLabel: (rec: string, field?: string) => string | undefined
  recLabel: (id: string) => string
  ref: (path: string) => unknown                  // `namespace.path` 解析
}
```

节点形态判据（顺序固定，先判形态再查登记）：

1. 同时有 `layout` 与 `op` → `UNKNOWN_NODE:<path>:both`。
2. 两者都无 → `UNKNOWN_NODE:<path>:none`。
3. 有 `layout`：未登记 → `UNKNOWN_LAYOUT:<id>`；`props` 键不在 schema → `UNKNOWN_KEY:<path>`；类型不符或必填缺失 → `BAD_ARG:<path>.<key>`；子节点越界 → `UNKNOWN_NODE:<path>`。
4. 有 `op`：未登记 → `UNKNOWN_OPERATOR:<id>`；参数同上；逻辑子节点里出现布局节点 → `UNKNOWN_NODE:<path>`。

`seat.description` 的双源判定式（S-10 落地）：`description` 是对象且**同时**满足「含 `parts` 数组」与「含 `layout` 或 `children` 之一」→ `DUAL_SOURCE`。`schemaVersion=2` 时 `parts` 不得存在、`description` 必须是节点对象；`schemaVersion=1` 时反之。不引入 `description.node` 这种第二字段名。

### 4.4 参数 schema 语言

```ts
type ArgType = 'string' | 'number' | 'boolean' | 'string[]' | 'number[]'
             | 'enum' | 'ref' | 'args' | 'op' | 'fields'
             | 'raw' | 'term' | 'term[]' | 'path'
interface ArgSpec {
  type: ArgType
  required?: boolean
  of?: readonly string[]          // enum 的取值域
  namespace?: RefNamespace        // ref 的命名空间
  schema?: ArgSchema              // args 的子 schema（递归校验用；缺省按空 schema）
}
type ArgSchema = Record<string, ArgSpec>
type RefNamespace = 'trigger' | 'seat' | 'duty' | 'shared' | 'record'
```

- `enum` 必带 `of`；值不在 `of` → `BAD_ARG`。
- `raw`：任意 JSON 值，只判「键存在」，不做类型校验。仅用于「比较值」这类天然任意类型的参数（如 `eq.value`），不得用来装自然语言（裸串仍由 `PROSE_VALUE` 判）。
- `term` / `term[]`：值必须是词表 key（`_shared.json` 的某张表），逐项校验，缺项 → `BAD_ARG`（表头、标题这类「不许裸串」的位置用它）。
- `path`：模型内字段路径（如 `trigger.timing` / `trigger.objects`），必须是该模型里实际存在的路径；不存在 → `BAD_ARG`。它和 `ref` 的区别：`ref` 指的是**登记实体 id**（席、trigger 实体、shared 表项），`path` 指的是**字段位置**，不要求值是实体。
- `ref` 必带 `namespace`，语法固定为 `<namespace>.<path>`，`path` **是该登记表里的实体 id，不是模型字段路径**：
  - `seat.<seatId>` → `SEATS` 表（如 `seat.speaker`）；
  - `shared.<表>.<key>` → `_shared.json` 的五张表（`vocab` / `actions` / `schedules` / `objectKinds` / `perspectives`），是**唯一的三段式**（例：`shared.actions.verify`；`actions` 表实有 `verify`/`summarize`/…，`schedules` 表实有 `speaker`，`schedule` 本身不是任何表里的 key）；
  - `trigger.<triggerId>`、`record.<recordId>`、`duty.<dutyId>` → 该模型内的同名表，单段。
  命名空间越界、`path` 段数不符、实体不在登记表内 → `BAD_ARG`（不静默取空）。PRD:355 的 `by: "seat.schedule"` 属笔误，按本行语法应为 `by: "seat.speaker"`（S-14）。
- `args` 用于嵌套参数对象（如 `whenEq.then`）：用 `schema` 指向子 schema，递归走同一校验器；`schema` 缺省时只做「必须是对象」。
- `op` 用于「参数位置写算子 id」；未登记 → `UNKNOWN_OPERATOR`。
- `fields` 专供 `frontmatter`：`{ key: string; op?: Args }[]`，逐项按 `key` 必填 + `op` 递归校验（S-05）。
- 必填缺失 → `BAD_ARG:<path>.<key>:missing`；未在 schema 声明的键 → `UNKNOWN_KEY`（沿用既有码，不新造）。

## 5 状态与转移

### 5.1 双引擎与 `schemaVersion`

| 值 | 含义 | 渲染路径 | 校验路径 |
|---|---|---|---|
| `1`（缺省） | 旧形态：`seat.description.parts` —— **P4 收口后已退场**（TC-88） | 无：一律 `UNKNOWN_VERSION:1` | 同左（exit 1） |
| `2` | 新形态：`description` 为节点树 | `walk` | `check-doc-nodes` + `walk` 的 findings |
| 其它 | 未知值 | 不兜底 | `UNKNOWN_VERSION:<值>`（exit 1，§6.2 已登记） |

- 同一模型同时存在 `parts` 与节点树 → `DUAL_SOURCE`（判定式见 §4.3），exit 1，不猜优先级。
- 两条路径共用同一个 `renderModel` 入口（`src/docgen/infra/render.ts:54-77` 的 `renderModel` / `renderModelFrom` 已收敛为一条装配路径）。**分流点唯一**：`descriptionOf(model)` 是唯一「以分流为目的」读 `schemaVersion` 的函数；其余模块（含门）只允许为「版本合法性判定」读该键，不得据此选渲染路径。
- `schemaVersion` 只影响**该模型自身**；P3 试点期间允许新旧并存，P4 收口后全仓席模型一律 `2`。

### 5.2 迁移阶段（状态转移表）

| 阶段 | 进入状态 | 内容 | 出口判据（可观察） |
|---|---|---|---|
| P0 设计定稿 | PRD 已评审、未签字 | 本 spec + testcase + plan 评审通过 | 本 spec 签字；PRD §11 七条有结论 |
| P1a 算子补语义（零输出变化） | P0 完成 | 40 个算子补 `kind/domain/form/context/args`；22 个 agent 算子补 `judge` 或 `textReason`；criterion 补 `positive`；建冻结输入集 | `npm run agents:gate`、`rules:gate` 绿；`agents:baseline:check` / `rules:baseline:check` 绿；`npm run check:model` 绿；正例齐备率 100%；**产物零变化** |
| P1b 算子正交（允许输出变更） | P1a 完成 | 合并为单一算子表；按 §8.4 删/并；`OP_DUPLICATE` 门与冻结回归 | 同义算子 0；`OP_DUPLICATE` 负例红、正例绿；文案变更批次单独重签基线并写说明 |
| P2 引擎旁路 | P1b 完成 | 布局表 + walker + 参数 schema + 单测；**不接生产数据** | 夹具测试绿；旧路径 `npm run check` 绿；`git diff` 不含 `data/docgen/models/**` |
| P3 双席试点 | P2 完成 | 迁移 `detective-observer`（A 族）与 `reviewer-qa`（B 族），`schemaVersion=2` | PRD D-1/D-5 逐字节一致；其余 16 席不受影响；`agents:check` ≤ 233 ms（PRD:527） |
| P4 按段迁移 | P3 完成 | frontmatter → 表格段 → 列表段 → escalation → rule → 16 席 `seat.description`；skill 可判段落判「不适用」（docgen 无 skill kind，PRD 20261112134234 明示不立项 skill 正文生成） | 每段逐字节比对通过；必须改文案的批次单独重签基线；全部迁完后删 `schemaVersion=1` 分支（`Select-String -Path src/docgen -Pattern 'schemaVersion\s*===\s*1'` 0 命中） |

阶段顺序的理由（引用 PRD §8「顺序理由」）：补 `judge` 与参数 schema 是纯增量，是「可判」的最短路径；删算子必然改文案，不能与零变化批次同批；引擎后置，避免把同义算子搬进新架构。

### 5.3 回滚

| 层 | 手段 | 边界 |
|---|---|---|
| 批次 | 每批一次 `git revert`，不跨批 | 与 PRD §8.1 一致 |
| 算子 | 删/改名前的旧 id 写入 `data/docgen/registry/operator-aliases.json`（单向 旧→新） | **只登记「已从表中消失且有后继」的 id**；无后继（如 `empty` → `not(nonEmpty)` 属组合改写）与同名仍在表内者（如 rule 侧删 `countGte`、agent 侧仍叫 `countGte`）都不进别名表，避免单向映射自相矛盾（S-12、S-17）。P4 后转只读存档 |
| 单席（P4 之前） | 把该席 `schemaVersion` 改回 `1` | 不碰代码，不碰其它席 |
| 单席（P4 之后） | **无单席手段**：v1 分支已删，只能按批次 `git revert` 该段迁移提交 | 状态表补此格，避免承诺不存在的能力（S-15） |
| 产物 | `npm run agents:generate` / `rules:generate` 重新生成 | 生成物不入 git，回收价为零 |

## 6 失败面与边界

### 6.1 失败面清单

| # | 失败面 | 检测 | 阻断 | 修法 |
|---|---|---|---|---|
| F-1 | 布局未登记 | `UNKNOWN_LAYOUT` | exit 1 | 补登记或改 id |
| F-2 | 子节点越界 / 节点形态非法 / 未知版本 | `UNKNOWN_NODE` | exit 1 | 按父节点的 `children` 许可改结构 |
| F-3 | 算子未登记 | `UNKNOWN_OPERATOR` | exit 1 | 补登记或改 id |
| F-4 | 参数类型不符 / ref 指向不存在 | `BAD_ARG` | exit 1 | 改值或补登记实体 |
| F-5 | 参数键未声明 / 模型顶层键未声明 | `UNKNOWN_KEY` | exit 1 | 删键或补 schema |
| F-6 | 裸字符串（节点外字面量 / 整句） | `PROSE_VALUE` | exit 1 | 换 `term` / 算子 / 词表项 |
| F-7 | 算子重复（三维等价） | `OP_DUPLICATE` | exit 1 | 删一个，或写 `equivalentTo` 附理由与冻结集 |
| F-8 | 新旧双源 | `DUAL_SOURCE` | exit 1 | 删一侧 |
| F-9 | 算子/节点出现在未扫路径（如 `records[*].shape[*].when`） | 覆盖表（§7.4）逐行列「已扫 / 未扫」，未扫即 `UNKNOWN_NODE:coverage:<path>` 红（**生效时点：P1a 之后**；P1a 之前该负例按「未覆盖」记待办，不得记为已覆盖，S-03） | exit 1 | 补扫描面或改数据落点 |
| F-10 | 布局已登记但 `render` 实现缺失 | `MissingComponentData` | exit 2 | 补实现（环境/配置档） |
| F-11 | 基线漂移但无说明 | `BASELINE_NO_NOTE`（复用） | exit 1 | 写 `gate-record.md` 或还原基线 |
| F-12 | 冻结输入集缺失 / 指纹不符 | `BAD_ARG`（`of: ['operator-cases']`） | exit 1 | 跑 `npm run ops:freeze`（**待新建**，见 §2.1）重冻结并提交 |
| F-13 | 门扫描 0 个模型 | 门自身报「扫描 0 个模型（判据失能）」 | exit 1 | 查路径或目录名（沿用 `check-model-values` 的既有口径） |

### 6.2 错误码表

| 码 | 出口 | 与既有码的关系 |
|---|---|---|
| `UNKNOWN_LAYOUT` | 1 | 新增。与 `MissingComponentData` 分工：前者「id 未登记」，后者「已登记但实现缺失」 |
| `UNKNOWN_NODE` | 1 | 复用（`clause.ts:46` 已在用），语义统一为「节点键/形态/子节点不合法」 |
| `UNKNOWN_OPERATOR` | 1 | 复用（`exitCodes.ts:21`） |
| `UNKNOWN_KEY` | 1 | 复用（`exitCodes.ts:21`） |
| `BAD_ARG` | 1 | 新增。与 `Schema` 分工：`Schema` 管「缺字段/枚举非法」，`BAD_ARG` 只判「类型不符 / ref 不存在 / 冻结集不符」 |
| `OP_DUPLICATE` | 1 | 新增 |
| `DUAL_SOURCE` | 1 | 新增 |
| `UNKNOWN_VERSION` | 1 | 新增（`schemaVersion` 不在 `1/2` 内；不用「族」代替码名，`exitCodeFor` 只认精确码，S-02） |
| `PROSE_VALUE` | 1 | 复用（`exitCodes.ts:21`）；裸串统一用它（S-1） |
| `MissingComponentData` | 2 | 收窄为「布局已登记、实现缺失」 |
| `BASELINE_NO_NOTE` | 1 | 复用（`exitCodes.ts:28`） |
| `Schema` | 沿用现状（rule 旧路径） | **新门不产出 `Schema`**；rule 侧 `check()` 的 `Schema` 保持原样与原有出口，不在本 spec 的改造面内（S-02 的第三项） |

登记要求：P1a 落地 `UNKNOWN_LAYOUT` / `BAD_ARG` / `DUAL_SOURCE` / `UNKNOWN_VERSION`，P1b 落地 `OP_DUPLICATE`，全部写进 `exitCodes.ts` 的 exit 1 组，并各有一条单测断言 `exitCodeFor(code) === 1`。未登记的码会被 `cli.ts` 兜底成 exit 2（`src/docgen/builders/cli.ts:552-555`），因此「先登记、再写门」是硬顺序。

### 6.3 与既有码的边界（防同义两码）

1. `UNKNOWN_LAYOUT` 不吞 `MissingComponentData`：后者只保留「注册表有、实现函数找不到」。
2. `BAD_ARG` 不吞 `Schema`：rule 侧 `walkCond` 的 `Schema` 仍管「缺 field / 缺 values / 正则非法」，`BAD_ARG` 只在新节点树与参数 schema 上生效。
3. `PROSE_VALUE` 不吞 `LabelShape`：`label` 的短名词判据仍由 `checkLabel` 给出 `LabelShape`，避免改既有 rule 的码。
4. 一码一义：任何新失败面若能用上表覆盖，不得新增码；需要新增时先在 §6.2 加行，再登记 `exitCodes.ts`。

### 6.4 负例注入（每类一条，先红后绿）

| 类 | 注入 | 期望 |
|---|---|---|
| 未登记布局 | `layout: 'ghost'` | `UNKNOWN_LAYOUT` exit 1 |
| 越界子节点 | `table` 下挂 `sentence` | `UNKNOWN_NODE` exit 1 |
| 节点形态非法 | 同时写 `layout` 与 `op` | `UNKNOWN_NODE` exit 1 |
| 参数类型错 | `dispatch.by: 123` | `BAD_ARG` exit 1 |
| ref 越界 | `ref: 'trigger.nope'` | `BAD_ARG` exit 1 |
| 裸字符串 | 节点外写 `"由"` | `PROSE_VALUE` exit 1 |
| 重复算子 | 新增 `countGte2`，三维与 `gte` 相同 | `OP_DUPLICATE` exit 1 |
| 双源 | 同席 `description` 同时含 `parts` 与 `layout`/`children` | `DUAL_SOURCE` exit 1 |
| 未扫路径 | 在 `records[*].shape[*].when` 用未登记算子 | `UNKNOWN_OPERATOR` exit 1 |
| 冻结集缺失 | 删 `operator-cases.json` 中一条 | `BAD_ARG` exit 1 |

豁免：上线初期未迁移席必然全红，用 `data/docgen/registry/waivers.json`（六字段 `id`/`rule`/`file`/`reason`/`owner`/`expiresAt`，过期即红，`check-waivers.mjs` 已实现）。**只许按席登记，不接受目录或通配**（PRD §9.1）；`id` 须是完整 finding（`CODE:detail`），`file` 须写该模型文件的仓库相对路径且参与命中（同 id 跨文件不生效，2026-12-01 收口）；定义门与产物差集的 finding 无模型文件身份，不可豁免。

## 7 组合许可与节点清单

### 7.1 决策（对应 PRD Q-1 / Q-2，假设 H-1 / H-2）

| 决策 | 取值 | 判据 |
|---|---|---|
| D1 嵌套方向 | 布局可含布局/逻辑；逻辑的 children 只含逻辑 | 逻辑节点里出现 `layout` → `UNKNOWN_NODE` |
| D2 文本节点 | 只许 `layout: 'term'` + `props.id`（词表 key） | `term` 的 props 只接受 `id`，且必须在词表内 |
| D3 迁移方式 | 按段迁；每段以「与旧渲染逐字节一致」为门 | 见 §5.2 出口列 |

### 7.2 布局表（首批 11 条）

| id | 形式 | children | 关键 props | 用于 |
|---|---|---|---|---|
| `doc` | 块序列（块间空行） | `block` | — | 全文根 |
| `section` | 二级标题 + 子块 | `block` | `title`（term id） | 12 段 |
| `title` | 一级标题，`# ` 由实现给 | `inline` | — | rule 卡面标题（P4 rule 段引入） |
| `quote` | 引用块，`> ` 由实现给 | `inline` | — | rule 触发行（P4 rule 段引入） |
| `para` | 行内拼接成一段 | `inline` | — | 段内句子 |
| `list` | 无序列表，前缀 `- ` 由实现给 | `each`（每个子节点一项） | — | 禁止项、校验项、产出 |
| `bullets` | 无序列表，前缀 `- ` 由实现给；子节点给多行文本，逐行成项 | `inline` | — | 动态条数的列表（条目来自派生数据，数据侧无法枚举逐项节点；P4 列表类段引入） |
| `steps` | 有序列表，前缀 `N. ` 由实现给；子节点给多行文本，逐行成项 | `inline` | — | 越界处置步骤（P4 escalation 段引入） |
| `table` | 表格（表头 + 行） | `{ only: ['row'] }` | `headers`（类型 `term[]`，逐项词表校验） | 本席清单 |
| `row` | 表格行 | `{ only: ['cell'] }` | — | 表格行 |
| `cell` | 行内 | `inline` | — | 单元格 |
| `frontmatter` | YAML 头 | `none` | `fields`（类型 `fields`，见 §4.4） | 卡面头 |
| `term` | 词表查表（唯一文本节点） | `none` | `id`、`table` | 连接词、量词、短名词 |
| `sentence` | 行内拼接，无分隔符 | `inline` | — | 句子骨架 |
| `not-for` | 「不用于：…」句 | `inline` | — | 席的排除范围（PRD §7.4） |

`clause` 不作为独立布局：PRD §7.4 的句式由 `sentence` + `term(connector)` 表达，`src/docgen/models/shared/clause.ts:37-44` 的连接词表降级为 `term` 的 `table: 'connectors'` 数据。**该收敛记入假设 H-13**（PRD 未明确 clause 在新模型里是布局还是算子）。

### 7.3 算子表形态（P1a 与 P1b 两态）

- **P1a（零输出变化）**：保留 `RULE_OPS` / `AGENT_OPS` 两个导出与现有函数签名，只**增补字段**：`RULE_OPS` 的每个条目加 `kind/domain/form/context/args`（`judge` 仍是现有 `fn`），`AGENT_OPS` 的每个条目改为 `OpSpec` 形状（`render` 承接现有函数体，新增 `judge?`）。下游 `evalCond` / `renderObs` 的调用面不变（`src/docgen/models/rules/types/schema.ts:146`、`render/sections.ts:345`）。
- **P1b（允许输出变更）**：合并为 `OPERATORS: Record<OpId, OpSpec & { family: 'rule' | 'agent' | 'both' }>`；`RULE_OPS` / `AGENT_OPS` 变为派生常量（按 `family` 过滤），导出名与类型保持不变。
- **数量口径**（可判别，S-13）：P1a 时 `18 + 22 = 40`；P1b 删 `empty` / `notMatches` / rule 侧 `countGte` / rule 侧 `countLte` 后为 `14 + 22 = 36`，且 `Object.keys(OPERATORS).length === 36`、`RULE_OPS` 与 `AGENT_OPS` 是同一批对象的子集（同一 id 取到同一引用）。
- **试点算子单列**（H-27）：PRD §7.7 的 5 个新算子（`timingPhrase` / `dispatch` / `dispatchReview` / `workKind` / `reviewKind`）不在 `40` / `36` 口径内，登记时点为 P3 入口前（P1a/P1b 之后再登记，登记后为 `41`）。理由：它们是新增、不改既有产物，混进 P1a 会破坏「零输出变化」的可核性；PRD:432 的「与 P0 一并登记」按本条让位于阶段可核性，记入假设。
- **索引家族退役**（S-16）：`src/docgen/registry/families/operator.ts:25-34` 的手工 `AGENT_PARAMS` 表在 P1a 由 `args` 派生后**删除**；`:42` 写死的 `mode: 'render'` 在 P1b 改为输出 `kind` / `domain` / `form` / `context`，不再输出 `mode`（`mode` 已废，PRD:133）。判据：`npm run index:check` exit 0 且 `output/registry/index.json` 的 operator 条目无 `mode` 键。
- **连带改的既有单测**（S-13）：`src/docgen/models/shared/test/operators.test.ts:12`（`length === 18` → 14）、`:15`（`RULE_OPS.countGte` 删除该断言）、`:20`（`length === 22` 保持）；不新增硬编码总数，只从 `OPERATORS` 派生。

### 7.4 扫描覆盖表（F-9 的判据）

| 数据路径 | 现在是否被算子登记检查覆盖 | 依据 | 本 spec 要求 |
|---|---|---|---|
| `checkCriteria[*].observable` | 是 | `verify/operators.ts:28-37` | 保持 |
| `predicates[*].slots` / `guard` | 是 | 同上 | 保持 |
| `outputFormat.checks[*].observable` | 是 | 同上 | 保持 |
| `records[*].shape[*].when` | **否** | 同文件扫描面不含该路径；数据已用 `eq` | 补扫（P1a） |
| `seat.description.parts` | 否（旧形态） | `render/sections.ts:322` | `schemaVersion=2` 后走 `walk` |
| `must` / `never` / `outputs` / `forms` | 否（无算子） | — | 不要求 |

门的判据：覆盖表里「是」的路径逐条有负例；覆盖表本身是代码常量，新增数据路径必须同步加行，否则报 `UNKNOWN_NODE:coverage:<path>`（与 F-9 同码；`unknownCoverage` 不是码）。

## 8 算子治理

### 8.1 三个维度

| 维度 | 判法 | 现状 |
|---|---|---|
| 语义 | `judge` 函数 + 冻结输入集比对（有限集只能证伪，不能证明等价） | rule 有 `fn`；agent 无判定 |
| 形态 | `form` id 比结构 | 只有 `label` 字符串 |
| 场景 | `context` 枚举 | 维度缺失 |

### 8.2 `judge` 的输入域（只承诺 J1）

| 档 | 输入来源 | 本 spec 是否采纳 |
|---|---|---|
| J1 夹具 | 模型内 `positive` / `negative` | **采纳**，P1a 全量 |
| J2 产物 facts | 产物解析（需抽取器） | 不采纳（§2 非目标 3） |
| J3 人工/AI 阅读 | 中文判据 | 现状，不作为可判依据 |

数据格式（兼容式新增，不改旧字段）：

```json
"negative": { "input": { "issueCardFull": { "quote": "" } }, "expect": "fail", "failsOn": "issueCardFull.quote" },
"positive": { "input": { "issueCardFull": { "quote": "证据行" } }, "expect": "pass" }
```

- 判据：每个 criterion 的 `observable` 每个算子都要被至少一条 `positive` 的 `expect: 'pass'` 与至少一条 `negative` 的 `expect: 'fail'` 覆盖；未覆盖即 `BAD_ARG:<criterion>.<op>:no-case`。
- 边界：J1 只证明「算子语义如声明」，**不证明真实产物合规**；这一句必须原样出现在 spec 与产物文档中（PRD §5.5 决策 3）。

### 8.3 正交门

判据（顺序执行，命中即红）：

1. 同 `(domain, form, context)` 的两个算子，若两者都无 `equivalentTo` 指向对方 → `OP_DUPLICATE:<a>,<b>`。
2. 声明 `equivalentTo` 的算子必须同时具备：`reason` 非空、`cases` 指向 `operator-cases.json` 里存在的冻结集、该冻结集 `fingerprint` 与重算一致。缺一 → `BAD_ARG:<op>.equivalentTo`。
3. `context` 不在 `value|record|flow` → `BAD_ARG`。
4. `kind: 'text'` 不参与第 1 条，但 `textReason` 必须取枚举值之一：`no-input`（没有可判输入）/ `no-truth-source`（没有可判依据）/ `formatting-only`（只做排版）。取其它值或空 → `BAD_ARG:<op>.textReason`。
5. `id` 全局唯一：同一 id 出现两次（含跨族）→ `OP_DUPLICATE`。**例外**：同一实现在两族共用时标 `family: 'both'`，只登记一条（S-3）。
6. **实现指纹**：同 `(domain, context)` 的两个 `kind:'judge'` 算子，若 `judge.toString()` 的 sha256 相同 → `OP_DUPLICATE`。这条专抓 `countGte` ≡ `gte` 这类「函数逐字相同、`form` 不同」的情形，第 1 条抓不到（S-06）。
7. **`form` 来源**：`form` 由人工登记，不从 `render` 派生；一个 `form` id 对应一个 `render` 实现，改 `render` 必须改 `form` id（单测断言 `form → render` 一对一，防止「同形不同 id」绕过第 1 条）。
8. `kind: 'judge'` 的下限（S-07）：`checkCriteria[*].observable` / `predicates[*].slots` / `predicates[*].guard` / `outputFormat.checks[*].observable` 里**实际出现**的算子必须是 `kind:'judge'`；`kind:'text'` 只许用在布局/句子位（如 `timingPhrase`），出现即 `BAD_ARG:<path>:text-op`。

**能力边界（S-20，必须写进文档）**：本门判的是**结构重复**（三维相同 / 实现指纹相同 / 已声明等价证据不齐），**不声称能证明语义等价**。`coversAll` 与 `setSubset` 这类「语义可能互译」的算子只能靠 `equivalentTo` + 冻结集回归（人工声明 + 可复算证据），门只判这两样在不在。因此 §9.1 A-3 的口径是「无未声明重复」，不是「语义等价已被证明」。

冻结输入集文件（一张表，避免 40 个小文件）：

```json
{ "eq": { "fingerprint": "sha256:…", "cases": [ { "value": 0, "args": { "value": 0 }, "expect": true } ] } }
```

### 8.4 现状处置（逐条带证据）

| 类 | 算子 | 现状证据 | 处置 | 批次 | 输出影响 |
|---|---|---|---|---|---|
| 函数逐字相同 | `countGte` ≡ `gte`；`countLte` ≡ `lte` | `operators.ts:56-62` | 删 rule 侧 `countGte`/`countLte`；保留 `gte`/`lte`（PRD Q-5） | P1b | 无（5 份 rule 未使用这两个，取数见 §8.5） |
| 互补（rule 有 `not`） | `empty` | `operators.ts:43-44` | 删，改 `not(nonEmpty)` | P1b | 无（未使用） |
| 互补（rule 有 `not`） | `notMatches` | `operators.ts:54-55` | 删，改 `not(matches)` | P1b | 无（未使用） |
| 互补（rule 有 `not`） | `notContains` | `operators.ts:45-46` | **暂不删**：`evidence-before-conclusion` 正在用（`data/docgen/models/rules/jsons/evidence-before-conclusion/index.json:25`），删除会改该规则渲染文案 | P1b 之后单列 | **有**：须重签基线 + 写说明 |
| 方向可互换 | `coversAll` / `setSubset` | `operators.ts:139-140` | 统一为一个 + 参数顺序（保留 `coversAll`），另一条 `equivalentTo` + 理由 | P1b | 有（改名会改出句） |
| 名实不符 | `textMatches` | `operators.ts:142`；`registry/families/operator.ts` 的 `AGENT_PARAMS` 不读 `pattern` | 改名 `reviewVerdictWord` 或补真实现；二选一在 P1b 定 | P1b | 有 |
| 跨族同名 | `countGte`（rule 判定 / agent 渲染） | `operators.ts:62` 与 `:133` | rule 侧删后只剩 agent 侧一份，`family: 'agent'`，冲突自然消失 | P1b | 无 |
| 跨族共用 | `eq` | agent 数据在用 rule 的 `eq`（`respondent-architect/index.json:557-561`） | 合并为 `family: 'both'`，一处实现 | P1b | 无 |
| 内部带控制流 | `whenEq` / `whenEmpty` | `operators.ts:136-137`；数据用量 24 次 | 登记 `context: 'flow'`；**禁止**与 `guard` 表达同一条分支（门判：同 criterion 内 flow 算子与 `guard` 同时出现 → `OP_DUPLICATE`） | P1b | 无（只加登记） |
| 否定对（agent 无 `not`） | `fieldEmpty` / `lineAbsent` / `fieldNeq` / `fieldNotIn` | `operators.ts:123,131,139,141`；`fieldEmpty` 用量 13 次 | 暂留，标 `equivalentTo` + 理由「agent 无 not 组合层」；P2 若实现 agent `not` 同批删 | P1b 标、P2 判 | 无 |

### 8.5 取数（现状用量，用于判「输出是否变化」）

| 对象 | 值 | 命令（仓库根执行） |
|---|---|---|
| rule 模型数 | 5 | `(Get-ChildItem data/docgen/models/rules/jsons -Directory).Count` |
| rule 算子用量 | eq 16 / nonEmpty 9 / containsAny 1 / notForbiddenCommand 1 / notContains 1 / matches 1 | `Select-String -Path data/docgen/models/rules/jsons/*/index.json -Pattern '"op":\s*"([A-Za-z]+)"' \| Group-Object` |
| agent 模型数 | 18 | `(Get-ChildItem data/docgen/models/agents/jsons -Directory \| Where-Object { Test-Path (Join-Path $_.FullName 'index.json') }).Count` |
| agent 算子用量（前六） | fieldNonEmpty 121 / whenEq 24 / allExist 19 / eachHas 15 / fieldEmpty 13 / countGte 13 | 同上，路径换 agents |
| agent 数据里的 `eq` | 各席 `index.json` 3 处（`records[*].shape[*].when`） | `Select-String -Path data/docgen/models/agents/jsons/*/index.json -Pattern '"op":\s*"eq"'` |
| 共享层里的 `eq` | `_shared.json` 6 处 | `Select-String -Path data/docgen/models/agents/jsons/_shared.json -Pattern '"op":\s*"eq"'` |

**结论**：§8.4 中「输出影响=无」的删除项，判据是「5 份 rule 未使用该算子」（上表可复算）；`notContains` 是唯一例外，必须单列批次。

`eq` 合并的边界（S-11）：`_shared.json` 的 6 处与各席 `_baseline.json` 里的同名快照都不属于「模型」的扫描面（前者是共享层，后者是基线快照）；合并 `eq` 只改登记位置、不改判定与出句，故产物与基线均不变，`agents:baseline:check` 必须绿。若 P1b 合并时改了 `eq` 的 `render`，则按「改文案批次」重签基线。

## 9 可观察的验收判据

### 9.1 全局判据（PRD §9 A-1～A-6 的可判定化）

| # | 判据 | 观察方式 | 判定 |
|---|---|---|---|
| A-1 | 模型里不存在裸字符串节点（`label` / `term` 除外） | `npm run check:model` 输出里 `NODE_TEXT_LEAK` 计数 | = 0 |
| A-2 | 所有节点在注册表内、参数类型相符、无新旧双源 | `npm run check:model` 的 `UNKNOWN_LAYOUT` / `UNKNOWN_NODE` / `BAD_ARG` / `DUAL_SOURCE` 计数 | 全为 0 |
| A-3 | 同 `(domain, form, context)` 算子已删或已声明差异（附理由与冻结集） | `OP_DUPLICATE` 计数 | = 0 |
| A-4 | rule / agent / skill 走同一个 `walk` | `Select-String -Path src/docgen -Pattern 'function walk\(' -Recurse` 命中数 | = 1 |
| A-5 | 迁移期除已声明批次外产物逐字节不变 | `npm run agents:check`、`rules:check`、`agents:baseline:check`、`rules:baseline:check` | exit 0 |
| A-6 | 「可判」边界显式：J1 齐、J2 未实现 | 每条 criterion 有 `positive`；`docs/prd` / `docs/guide` / `skills` / 仓根 `README*` 中每处「已可判」必须带 J1 限定（`J1` 或 `夹具`），否则红（`npm run check` 的 `a6-wording` 段）；判据载体（本 spec / testcase / plan）、审计与台账须引用原句，不计入扫描（口径见 gate-record §4.1） | `a6-wording ok` |

### 9.2 试点判据（PRD §7.6 D-1～D-5）

| # | 判据 | 观察方式 |
|---|---|---|
| D-1 | `detective-observer` 的 description 与现卡逐字节一致 | `node src/docgen/builders/cli.ts generate --kind agent --name detective-observer --check` → exit 0 |
| D-2 | 目标 JSON 零裸字符串 | `npm run check:model` 的 `NODE_TEXT_LEAK` = 0（该席） |
| D-3 | `slot` / `ref` 写错必须报错 | 注入未登记 ref → `BAD_ARG` exit 1 |
| D-4 | 未参与试点的 16 席不受影响 | `npm run check` 全绿；`agents:check` exit 0 |
| D-5 | `reviewer-qa` 的 description 与现卡逐字节一致 | `node src/docgen/builders/cli.ts generate --kind agent --name reviewer-qa --check` → exit 0 |

### 9.3 阶段判据

| # | 判据 | 观察方式 |
|---|---|---|
| P1a-E1 | 40 个算子都有 `kind`，`judge` 或 `textReason` 二选一；且被 observable / slots / guard / outputFormat.checks 实际用到的算子必须 `kind:'judge'`（S-07 的可判下限） | `node --test src/docgen/models/shared/test/operators-registry.test.ts`（待新建） |
| P1a-E2 | 每条 criterion 有 `positive`，正例齐备率 100% | `npm run check:model`（`BAD_ARG:*:no-case` = 0） |
| P1a-E3 | 产物零变化 | 四条 gate/baseline 命令 exit 0，且 `git status --short output/` 为空 |
| P1b-E1 | 单一算子表且数量可判别：`Object.keys(OPERATORS).length === 36`，`RULE_OPS` 14 条、`AGENT_OPS` 22 条且为同一批对象的子集 | `node --test src/docgen/models/shared/test/operators.test.ts`（既有文件，按 §7.3 改为派生断言） |
| P1b-E2 | 冻结输入集齐、指纹一致、无实现指纹重复 | `npm run check:model`（`BAD_ARG:*.equivalentTo` = 0、`OP_DUPLICATE` = 0） |
| P2-E1 | walker 与布局表在夹具上等价渲染 | `node --test src/docgen/models/shared/test/walk.test.ts`（待新建） |
| P2-E2 | 未接生产数据 | `git diff --stat data/docgen/models/` 为空 |
| P3-E1 | 试点两席 D-1/D-5 通过；性能 ≤ 1.5 × 基线 | 两条 `generate --check`；基线 = `Measure-Command { node src/docgen/builders/cli.ts generate --kind agent --check }`（本机 2026-11-30 实测 147 ms，阈值 ≤ 221 ms；PRD:527 的 233 ms 是按其 155 ms 基线换算的同一口径，S-09） |
| P4-E1 | 每段迁移后 `agents:check`/`rules:check` exit 0；改文案批次有 `BASELINE_NO_NOTE` 说明 | 命令 + `npm run check` |

## 10 测试与门落点

| 层 | 内容 | 落点 |
|---|---|---|
| 结构门 | 节点形态、登记、参数、覆盖表、双源、裸串 | `scripts/common/checks/check-doc-nodes.mjs`（新建）+ `check-doc-nodes.test.mjs`（新建） |
| 注册表门 | 字段齐备、`kind`/`textReason`、`form` 一对一、数量口径 | `src/docgen/models/shared/test/operators-registry.test.ts`（新建） |
| 语义单测 | 每个判定算子的正反例与冻结集 | `src/docgen/models/shared/test/operators-semantics.test.ts`（新建） |
| 正交单测 | 三维比对、实现指纹、`equivalentTo` 证据齐备 | `src/docgen/models/shared/test/operators-orthogonality.test.ts`（新建） |
| walker 单测 | 11 条布局 × 允许/越界子节点 × 参数错 | `src/docgen/models/shared/test/walk.test.ts`（新建） |
| 回归 | 逐字节门（`--check`）与基线 | 既有命令，不新增 |
| 注入 | §6.4 十类，先红后绿 | `docs/devworkflows/<任务>/gate-record.md` |

**聚合方式（可观察）**：`npm run check:model` 的 scripts 值改为串行两条命令——`node scripts/common/checks/check-model-values.mjs && node scripts/common/checks/check-doc-nodes.mjs`。新门在 `ok` 行输出机器可读计数，格式固定为

```
check-doc-nodes ok（23 个模型 / NODE_TEXT_LEAK=0 UNKNOWN_LAYOUT=0 UNKNOWN_NODE=0 UNKNOWN_OPERATOR=0 BAD_ARG=0 DUAL_SOURCE=0 OP_DUPLICATE=0 UNKNOWN_VERSION=0）
```

逐席子集固定为同一行格式，模型数记 1，并带 `model=<id>`：

```
check-doc-nodes ok（1 个模型 / model=detective-observer NODE_TEXT_LEAK=0 UNKNOWN_LAYOUT=0 UNKNOWN_NODE=0 UNKNOWN_OPERATOR=0 BAD_ARG=0 DUAL_SOURCE=0 OP_DUPLICATE=0 UNKNOWN_VERSION=0）
```

失败时逐行输出 `<码>:<path>`，并以 exit 1 结束；**扫描 0 个模型**时输出「check-doc-nodes 扫描 0 个模型（判据失能）」并 exit 1（F-13）。

门的分工（防重复判据）：

| 检查器 | 判什么 | 不判什么 |
|---|---|---|
| `check-model-values`（既有） | 值形态、定义四条门、产物差集 | 节点结构、算子参数 |
| `check-model-prose`（既有） | 说明键、说明字段里的算子词 | 节点结构 |
| `check-doc-nodes`（新建） | 节点形态、登记、参数、覆盖、双源、正交 | 值形态（委托前者）、散文说明（委托前者） |

## 11 依据锚

| 结论 | 锚 |
|---|---|
| agent 算子只出文案 | `src/docgen/models/shared/operators.ts:121-145` |
| 校验不求值 | `src/docgen/models/agents/verify/checks.ts:474-477`、`verify/operators.ts:33-38` |
| parts 拼接与静默空串 | `src/docgen/models/agents/render/sections.ts:322-323`、`:388` |
| label 的散文判据 | `src/docgen/models/rules/types/schema.ts:317-335` |
| rule 算子表与重复实现 | `src/docgen/models/shared/operators.ts:41-89` |
| agent 算子表 | `src/docgen/models/shared/operators.ts:121-145` |
| 布局焊在代码 | `src/docgen/models/agents/render/index.ts:6-16` |
| 连接词受控枚举 | `src/docgen/models/shared/clause.ts:7-44` |
| agent 用 rule 的 eq | `data/docgen/models/agents/jsons/respondent-architect/index.json:557-561` |
| 共享层 6 处 eq | `data/docgen/models/agents/jsons/_shared.json`（`"op": "eq"` 6 处） |
| rule 使用 notContains | `data/docgen/models/rules/jsons/evidence-before-conclusion/index.json:25` |
| negative 夹具形态 | `data/docgen/models/agents/jsons/reviewer-qa/index.json`（`checkCriteria.qa.verifiable.negative`） |
| 单装配路径与分流点 | `src/docgen/infra/render.ts:54-77`（`renderModel` / `renderModelFrom`；文件共 78 行） |
| 既有算子表单测（P1b 连带改） | `src/docgen/models/shared/test/operators.test.ts:12`、`:15`、`:20` |
| 索引家族手写 params 与 mode | `src/docgen/registry/families/operator.ts:25-34`、`:42` |
| 未映射码兜底 exit 2 | `src/docgen/builders/cli.ts:552-555` |
| 既有码登记表 | `src/docgen/builders/cli/exitCodes.ts:20-33` |
| 豁免六字段与过期 | `scripts/common/checks/check-waivers.mjs:11-20` |
| 总入口接线位置 | `scripts/check-all.mjs:751-772`（插入点 `:765` 之后、`:767` 之前） |
| `check:model` 现值 | `package.json:16`（当前只跑 `check-model-values`） |
| 命令名 | `package.json:14-39` |
| 性能预算 | PRD:519-527；本机实测 `generate --kind agent --check` 147 ms |
| 七条待决 | PRD:540-550 |

## 12 依赖与风险

### 12.1 依赖

| 依赖 | 用途 | 缺失后果 |
|---|---|---|
| `src/docgen/infra/render.ts` 的单装配路径 | 双引擎分流点 | 两套渲染会漂移 |
| `release` 前的基线机制（`infra/baseline.ts`） | 逐字节门与重签 | 无法证明零变化 |
| `check-waivers.mjs` | 未迁移席的过渡放行 | 门一上线全仓红，无法分批 |
| `check-baseline-note.mjs` | 改文案批次必须有说明 | 重签被洗成「正常」 |
| 词表（`_shared.json` 的 `vocab` 等） | `term` 节点的唯一文本来源 | 文本会重新写回数据 |

### 12.2 风险

| 风险 | 影响 | 缓解 |
|---|---|---|
| `judge` 只到 J1，产品仍不可判 | 中高 | 验收 A-6 与文档显式标注；J2 单独立项（PRD Q-6） |
| 新增 22 条语义可能写错 | 中 | 每条配正反例；冻结集回归；分批（先 observable 真用的 9 个算子） |
| 布局粒度过粗 → 退回拼串 / 过细 → 数据爆炸 | 中高 | 首批锁 11 条；新增布局必须同时在 §7.2 加行并补夹具 |
| 删算子改文案 | 中 | 按 §8.4「输出影响」列分批次；有影响者单独重签 |
| 双引擎并存期出现两套真相 | 中 | `DUAL_SOURCE` 门 + 单席回滚 + 分流点只有一处 |
| 覆盖表本身漏行（F-9 复发） | 中 | 覆盖表是代码常量，新增数据路径必须加行；未加行 → `UNKNOWN_NODE:coverage:<path>` 红 |
| 用 `kind:'text'` 批量逃避可判 | 中高 | §8.3 判据 8：observable 位置只许 judge；`textReason` 列枚举；P1a-E1 双判据 |
| 实现指纹受格式化影响（缩进变了就不同） | 低 | 指纹只用于「完全相同」的强证据，不做「不同即合规」的推断；格式化变更本身也要过 review |
| 门输出格式被改坏导致验收不可观察 | 中 | §10 固定 `ok` 行格式；TC-11/12/18 以其为判据；改格式须同步 testcase |
| 性能回退 | 低 | P3 出口设 1.5 × 本机基线（现 147 ms → ≤ 221 ms，PRD:519-527） |

## 13 显式假设（未签字前不是结论；C-1 / C-2 已写成结论，M0 已于 2026-12-01 签字，故生效）

| # | 假设 | 来源 | 若被否决的影响 |
|---|---|---|---|
| H-1 | 逻辑节点不含布局节点（Q-1 取「不允许」） | PRD:544 | 改 §7.1 D1 与 walker 的 children 许可 |
| H-2 | 允许受控 `term` 文本节点，只接受词表 id（Q-2 取「允许」） | PRD:545 | 连接词/量词无处安放，需新增布局 |
| H-3 | `context` 取 `value` / `record` / `flow` 三段（Q-3 取建议） | PRD:546 | 改 §3 术语与 §8.1 |
| H-4 | rule 侧删 `empty` / `notMatches`；`notContains` 暂留（Q-4 建议 + §8.5 取数修正）。**结论见 §13.1 C-1** | PRD:547、§8.5 | 删 `notContains` 会让 1 份规则变文案 |
| H-5 | 保留 `gte` / `lte`，删 `countGte` / `countLte`（Q-5 取建议） | PRD:548 | 计数语境需另找表达 |
| H-6 | 不做 J2 facts 抽取器（Q-6 取「单独立项」） | PRD:549 | 验收 A-6 需重写 |
| H-7 | 逻辑节点要输出列表时，在实现内调用列表渲染，不让逻辑节点带布局子节点（Q-7 取前者） | PRD:550 | 同 H-1 |
| H-8 | 本 spec 覆盖 P0–P4 全阶段；J2 与 skill 教程性正文除外 | 本轮指令 | 范围收缩，批次减少 |
| H-9 | `NODE_TEXT_LEAK` 只作指标名，错误码用 `PROSE_VALUE`（S-1） | 本文 §0 | 需在 `exitCodes.ts` 增设该码 |
| H-10 | `clause` 收敛为 `sentence` + `term(connectors)`，不设独立布局 | 本文 §7.2 | 需新增第 12 条布局 |
| H-11 | 算子 `args` 一律用 §4.4 的 schema 语言，不接第三方 JSON Schema | PRD §2 非目标 1 | 需引入依赖 |
| H-12 | 冻结输入集用单文件 `operator-cases.json`，每算子 ≥ 3 例 | 本文 §8.3 | 需改成每算子一文件 |
| H-13 | 迁移期允许新旧并存；P4 完成后删 `schemaVersion=1` 分支 | PRD §8.1 | 长期双轨维护成本；且 P4 后单席回滚手段消失（§5.3 已写明） |
| H-14 | 本 spec 不承诺产物文字变化为零（P1b/P4 明确允许变更批次） | PRD §2 非目标 5 | 需收窄 P1b 的删除范围 |
| H-15 | 布局 `children` 取 5 档（`none`/`inline`/`each`/`block`/`{only}`），`each` 专表「每个子节点一条」 | 本文 §4.3（S-04） | 列表类布局无法与行内拼接区分 |
| H-16 | `ref` 第二段是登记表里的实体 id，不是模型字段路径（如 `seat.speaker`，不是 `seat.schedule`） | 本文 §4.4（S-14） | PRD 示例与 ref 校验会互相矛盾 |
| H-17 | `UNKNOWN_VERSION` 是独立码，归 `UNKNOWN_NODE` 族只是说明同类，不是码名 | 本文 §5.1（S-02） | `exitCodeFor` 只认精确码，登记错名会兜底 exit 2 |
| H-18 | 别名表只登记「已从表中消失」的 id；同名仍在表内者不登记 | 本文 §5.3（S-12） | 单向映射会出现自相矛盾 |
| H-19 | `kind:'text'` 只允许在布局/句子位，criterion 的 observable 必须是 judge | 本文 §8.3 判据 8（S-07） | P1a 可被「全标 text」平凡满足 |
| H-20 | 正交门增加「实现指纹」维度（`judge.toString()` 哈希） | 本文 §8.3 判据 6（S-06） | 函数逐字相同但 form 不同的重复抓不到 |
| H-21 | 门输出含机器可读计数键（`NODE_TEXT_LEAK=0` 等），`check:model` 由两条命令串联 | 本文 §10 | 验收判据无法机械观察 |
| H-22 | `inline` / `each` / `block` 三档各带子节点类型白名单（行内 vs 块级），`each` 不放开任意类型 | 本文 §4.3（S-23） | `list` 挂 `table` 是否越界无法判 |
| H-23 | `ref` 只有 `shared` 是三段式，其余命名空间是两段式 | 本文 §4.4（S-22） | ref 校验规则与示例不一致 |
| H-24 | 别名表只收「已消失且有后继」的 id；无后继的删除只在 §8.4 留档 | 本文 §5.3（S-17） | `empty` 这类删除无处登记，被误当遗漏 |
| H-25 | 正交门只判结构重复，不声称语义等价已证；语义等价靠 `equivalentTo` + 冻结集 | 本文 §8.3（S-20） | 验收会被误读成「语义已证明」 |
| H-26 | `ArgType` 含 `raw`（任意 JSON，仅比较值）与 `term` / `term[]`（词表 key）；`args` 用 `schema` 指向子 schema | 本文 §4.4（P0-02、P2-11） | `eq` 的标量值与表头词表校验无法表达 |
| H-27 | PRD §7.7 的 5 个试点算子单列为 P3 前置批次，不并入 P1a 的 40 口径。**结论见 §13.1 C-2** | 本文 §7.3 | PRD「与 P0 一并登记」被推迟，需在 M0 签字时确认 |
| H-28 | 新增 `path` 参数类型（模型内字段路径），与 `ref`（登记实体 id）分工；trigger 的字段用 `path`，不再用 `ref/trigger` | 本文 §4.4（P1-N4） | 试点夹具的 `trigger.timing` 会被 `ref` 判红 |

### 13.1 已写死的结论（H-4 / H-27，签字后生效）

#### C-1（H-4）：`notContains` 不随 P1b 删除，单列改文案批次

| 项 | 内容 |
|---|---|
| 结论 | P1b **只删** `empty` 与 `notMatches`（这两项 5 份 rule 均未使用，删了产物不变）；`notContains` **保留**，另起一个「改文案批次」删除，该批与 P1b 分开提交 |
| 依据 | `data/docgen/models/rules/jsons/evidence-before-conclusion/index.json:23-30` 正在用 `notContains`（判据：出处锚不得含 `→` / `（` / `「`）；`empty` / `notMatches` 的零用量见 §8.5 取数 |
| 落点 | §8.4 第 4 行标「P1b 之后单列」；该批必须重签 `evidence-before-conclusion` 的 `_baseline.json`，并在 `docs/devworkflows/<任务>/gate-record.md` 写该 id 的变更说明（否则 `baseline-note` 判红） |
| 为什么不并进 P1b | P1b 的出口判据含「零输出变化」（`agents:baseline:check` / `rules:baseline:check` 全绿）。删 `notContains` 必然改该规则出句（`不含任一：…` → `not(containsAny)` 的另一套文案），混进去这条出口就不可核 |
| 否决后的改动面 | 改为 P1b 同批删：P1b 出口删除「零输出变化」一条、改为「除 `evidence-before-conclusion` 外零变化」；同批重签基线 + 写说明；§8.4 与 plan Task 8 的删除清单同步加一项 |

#### C-2（H-27）：5 个试点算子不随 P0/P1a 登记，走 P3 前置批（登记后 41）

| 项 | 内容 |
|---|---|
| 结论 | P0 只定字段与码表；P1a 仍是 **40**（18 rule + 22 agent）、P1b 仍是 **36**；`timingPhrase` / `dispatch` / `dispatchReview` / `workKind` / `reviewKind` 在 **P3 前置批**（plan Task 11A）登记，登记后 `OPERATORS` = **41** |
| 依据 | §7.3 数量口径；testcase TC-22 断言 P1a = 40、TC-25 断言 P1b = 36；这 5 个算子只有 P3 的两席试点（`detective-observer` / `reviewer-qa`）会用到，试点前登记无消费方 |
| 落点 | plan Task 11A（含注册表单测、冻结集、`OPERATORS` 36→41）；Task 12 的两席夹具依赖它先完成 |
| 为什么不随 P0 一并登记 | PRD:432 要求「与 P0 一并登记」，但提前登记会让 P1a 的 40 变成 45，直接打红 TC-22；且把「试点期才用的组件」混进「可判语义盘点批」，P1a 的零输出变化判据会多出一层无关变量 |
| 否决后的改动面 | 把 Task 11A 并入 Task 4：数字改 **45（P1a）/ 41（P1b）**；同步改 testcase TC-22（40→45）与 TC-25（36→41）；P1a 出口补「5 个试点算子是否也要求 `judge`」的判据（其中 3 个 text 需给 `textReason` 枚举值） |

## 14 里程碑、交付物与不接受项

| 里程碑 | 交付物 | 完成判据 |
|---|---|---|
| M0（P0） | 本 spec + testcase + plan + 审计 | 审计 P0/P1 清零；用户签字（2026-12-01 已签） |
| M1（P1a） | 算子字段与 `judge`、`positive` 数据、冻结集 | §9.3 P1a-E1～E3 |
| M2（P1b） | 单一算子表、正交门、别名表 | §9.3 P1b-E1～E2 |
| M3（P2） | 布局表 + walker + 单测 | §9.3 P2-E1～E2 |
| M4（P3） | 两席试点 + 性能 | §9.2 D-1～D-5、§9.3 P3-E1 |
| M5（P4） | 按段迁移 + 文档同步 | §9.3 P4-E1 |

**不接受项**

1. 检查写了但没有负例（每类失败面至少一条注入）。
2. 用「AI 读一遍」替代可判：任何「已可判」的表述必须指明是 J1。
3. 把字面量塞进 `args` / `props` 规避门。
4. 迁移批次混装「零变化」与「改文案」。
5. 未登记错误码就写门（会被兜底成 exit 2）。
6. 豁免按目录或通配登记。
7. 以「以后再补」形式留下未映射的失败面。
