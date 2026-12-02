# 给 AI 看的文字：逻辑必须可判 PRD

> 状态：草稿（待评审）｜日期：2026-12-02
> 上游：`docs/prd/20261201101500-operator-composition-arg-contract/index.md`（L1/L2/L3 覆盖门）、`docs/prd/20261130211230-doc-node-engine-operator-orthogonality/index.md`（节点树）
> 触发事件：Task 8 `boundary` 段迁移中新增 `boundaryText`，把三条禁令当纯文本输出。

## 0 一句话

给 AI 看的内容只有两种承载物：**逻辑**（约束 / 条件 / 过程 / 判定）和**名词**（名字 / 路径 / 术语 / 标识）。逻辑必须由算子承载并能被判据核，纯文字只允许承载名词。

**范围不是「几个特殊算子」**：扫描**全部算子与全部产物**，把每一句「文字在替逻辑打工」的地方挖出来，还原它要表达的逻辑，用现有算子重写；现有算子表达不了才申请新增，并写清逻辑是什么、为何现在没有。**验收口径是语义不变，不是文字不变。**

---

## 1 问题清单

### P-1 把禁令当纯文本输出（触发事件）

`boundaryText` 的产出是一整句：

```
你是只读评审角色：不得创建、修改、删除任何文件；不裁决他人分歧；无中断评审的权力。
```

证据：`output/agents/reviewer-qa.md:75`；算子定义 `src/docgen/models/shared/operators.ts:569`。

前半句是名词（角色），后面三条全是禁令。给它的算子零参数、无 `judge`，等于承认「三条禁令就是一串字」。

### P-2 同一约束已有两份可判版本，边界段是第三份

| 约束 | 可判的那一份 | 边界段那份 |
|---|---|---|
| 不得创建 / 修改 / 删除文件 | `output/agents/reviewer-qa.md:71`「写文件：不得写任何文件」；背后有写权限判定 + `src/docgen/models/agents/test/boundary-copy-consistency.test.ts:27` | `:75`，无判定 |
| 不裁决他人分歧 | `output/agents/reviewer-qa.md:12` | 同上 |
| 不中断评审 | `output/agents/reviewer-qa.md:12` | 同上 |

### P-3 整段外挂：一批 text 算子把整段逻辑一次吐出

| 算子 | 吐出的内容 | 证据 |
|---|---|---|
| `neverItems` | 禁止项，每条「…；出现即违反」 | `output/agents/reviewer-qa.md:27-30` |
| `checklistTable` | 表头含「判定取值：hit / miss / na；miss 须写 reason」 | `output/agents/reviewer-qa.md:38` |
| `outputFormatBody` | 「校验：卡号存在 / 观察记录摘句行号」 | `output/agents/reviewer-qa.md:63` |
| `escalationAftermath` | 「可复原（tracked）→ 复原命令由你给出、用户执行」等条件分支 | `output/agents/detective-observer.md:99-102` |
| `ruleObligationsBlock` | 「义务（全部成立才合规；缺一件 = 不合格）」 | `output/rules/evidence-before-conclusion.md:5` |
| `ruleTriggerLine` | 「触发：说事实或数字时」 | `output/rules/evidence-before-conclusion.md:3` |

### P-4 判定流程缺一个维度

Task 8 的判定表只有三列：参数覆盖 / 组合覆盖 / 原语缺失。三列都在问「这段字怎么产出」，**没有一列问「这段字承载的是逻辑还是名词」**。所以 `boundaryText` 在表上「三步全过」，却被判为不该存在。

### P-5 没有机械门

- text 算子无需声明承载物，新增零参数「取句器」不触发任何检查。
- `render` 里可以写死中文字面量，没有门拦。
- 产物里同一句出现在两个段，没有门报。
- 死资产可复制同一句话而不被发现：`skills/parliament/assets/agent-template.md:31` 是这句话的第四份，零引用、内容已过期。

### P-6 只修清单会治标（本 PRD 要防的坑）

如果方案写成「把某 17 个算子改掉」，下一批会冒出第 18 个。所以方案必须是**扫描方法 + 判定流程 + 检索能力 + 申请规则**；清单只是扫描产物，不写进 PRD 当范围。

---

## 2 目标与非目标

### 2.1 目标

| # | 目标 | 可观察形态 |
|---|---|---|
| G-1 | 全量扫描，不靠人挑 | 扫描覆盖全部算子（当前 65 条）与全部产物句（当前 19 份 / 1367 句），每项都有承载物结论 |
| G-2 | 逻辑类必须由算子承载并可被判据核 | `carries: 'logic'` 的算子有非空 `judgedBy`；无判据即红 |
| G-3 | 用现有算子重写，语义不变 | 每句有「原句 → 新句 → 承载算子 → 逻辑」映射；映射覆盖 100% 被改句 |
| G-4 | 表达不了才申请新增，且写清理由 | 申请必须含：要表达的逻辑、为什么现有算子不行、影响哪些产物 |
| G-5 | 算子按功能分组，可按组检索 | 每条算子有 `group`；可按组列出与检索，不必遍历全表 |
| G-6 | 判定流程带「内容性质」维度 | 判定表第一列固定为内容性质；gate-record 缺列即不合格 |

### 2.2 非目标

- 不改 L1 / L2 / L3 的定义与门（本 PRD 只加维度，不替换）。
- 不做语义理解：门只判「有没有判据 / 映射是否完整」，不判「判据写得对不对」。
- 不追求「所有文案都由 judge 产出」：名词性内容仍走 text。
- **不要求产物文字不变**：允许改字，只要求语义不变，按批次重签基线。

---

## 2.5 完备性：怎么证明「逻辑都有判据、改写语义不变」

三层，缺一层不算：

| 层 | 判什么 | 怎么测 | 现状 |
|---|---|---|---|
| S1 扫描覆盖 | 每个算子、每句产物都有承载物结论 | 算子扫描表 + 产物逐句扫描表，行数 = 全量 | 0%（无扫描机制） |
| S2 判据在位 | 逻辑类都指向判据 | `carries === 'logic'` 的 `judgedBy` 非空且 id 存在 | 0/17（初测） |
| S3 语义等价 | 被改写的句子语义不变 | 逐句映射表 + 审计签字 | 0/被改句 |

S3 的机器部分只保证「覆盖与对应完整」：每条被改句必须有一条映射记录，新产物里每句必须能回指映射。**语义是否真的等价，由审计签字，机器不假装能判。**

---

## 3 设计

### 3.1 内容二分与判定顺序

给一段文字定性，按顺序问三句，任一「是」即为逻辑：

1. 它输出的句子**改变行为**吗？（禁令、允许、必须）
2. 它输出的句子**带条件**吗？（出现即违反、全部成立才合规、可复原/不可复原）
3. 它输出的句子**描述过程**吗？（由 A 调度做 B、按 A 的 B 做 C 写回 D）

三问都否 → 名词（名字、路径、术语、清单项、标题）。边界情形归逻辑（从严）。

### 3.2 全量扫描

扫描分两侧，都是脚本产出、可复算：

| 侧 | 脚本 | 扫什么 | 输出 |
|---|---|---|---|
| 算子 | `scripts/common/tools/operator-audit.mjs` | `OPERATORS` 全部条目 | `output/registry/operator-audit.json` |
| 产物 | `scripts/common/tools/sentence-audit.mjs` | 19 份产物逐句（沿用 `splitSentences`） | `output/registry/sentence-audit.json` |

**前置能力：算子级 origin**。现在归属只到 `sections.<段名>`（`scripts/common/tools/attribution.mjs:3`），产物侧无法指出「这句是哪个算子吐的」。本 PRD 要求把 origin 下沉到算子：`visit` 已返回 `origin`，增量工作是在段函数拼装时保留每个子的 origin，再写进归属表。**这一步不做，S1 的产物侧就只能到段，扫不出 `boundaryText` 这种「段内整句由一个算子吐」的情况。**

### 3.3 数据结构

#### A. 算子元数据（`src/docgen/models/shared/operators.ts`）

```ts
type OpGroup = 'value' | 'judge' | 'compose' | 'process' | 'render'

interface OperatorMeta {
  id: string
  kind: 'judge' | 'text'
  group: OpGroup                       // 检索维度，见 3.6
  // 以下仅 kind === 'text'
  carries?: 'noun' | 'logic'           // 承载物：名词 / 逻辑
  carriesWhat?: string                 // 名词写「工具名」；逻辑写「禁止写文件」
  nounSource?: string                  // 名词类必填：词表 id 或模型字段路径
  judgedBy?: string[]                  // 逻辑类必填：判据锚（算子 id 或既有判定结构）
  textReason?: 'noun-only'             // 仅名词类；逻辑类必须为空
}
```

一致性规则（门里判）：

- `kind === 'judge'` → `group ∈ {judge, compose}`，且不得出现 `carries` / `judgedBy`（它本身就是判据）。
- `kind === 'text'` → `group ∈ {value, process, render}`，且 `carries` 必填。
- `carries === 'logic'` → `judgedBy` 非空、`textReason` 为空。
- `carries === 'noun'` → `nounSource` 非空、`textReason === 'noun-only'`。

#### B. 算子扫描产出（`output/registry/operator-audit.json`）

```json
{
  "total": 65,
  "rows": [
    {
      "id": "boundaryText",
      "kind": "text",
      "group": "value",
      "carries": "logic",
      "carriesWhat": "三条禁令（写文件 / 裁决 / 中断）",
      "judgedBy": [],
      "verdict": "logic-no-judge",
      "evidence": "render: (_o, c) => (c as PilotCtx).boundaryText?.() ?? ''"
    }
  ]
}
```

`verdict` 枚举：`ok-noun` / `ok-judge` / `logic-no-judge` / `missing-meta` / `text-render-has-literal`。

#### C. 产物逐句扫描产出（`output/registry/sentence-audit.json`）

```json
{
  "total": 1367,
  "rows": [
    {
      "file": "output/agents/reviewer-qa.md",
      "line": 75,
      "sentence": "你是只读评审角色：不得创建、修改、删除任何文件；不裁决他人分歧；无中断评审的权力。",
      "origin": "sections.boundary",
      "carrier": "boundaryText",
      "carries": "logic",
      "verdict": "logic-by-text"
    }
  ]
}
```

`verdict` 枚举（决定批次优先级）：

| verdict | 含义 | 优先级 |
|---|---|---|
| `unattributed` | 指不到任何算子（段函数硬拼） | P0 |
| `logic-by-text` | 由 text 算子承载逻辑 | P1 |
| `ok` | 名词类，或由 judge / 布局承载 | — |

#### D. 语义映射表（`data/docgen/registry/semantic-map.json`，入库）

```json
{
  "batches": [
    { "id": "X3-boundary", "date": "2026-12-02", "gateRecord": "docs/devworkflows/<stamp>-logic-vs-noun/gate-record.md" }
  ],
  "rows": [
    {
      "file": "output/agents/reviewer-qa.md",
      "before": "你是只读评审角色：不得创建、修改、删除任何文件；不裁决他人分歧；无中断评审的权力。",
      "beforeRef": "git:dd82da24:output/agents/reviewer-qa.md:75",
      "after": "（本段删除；三条禁令由「权限」段与「职责」段承载）",
      "logic": ["不得写文件", "不裁决他人分歧", "无中断评审"],
      "carriers": ["permission:write", "duty:forbid"],
      "batch": "X3-boundary",
      "signedBy": "audit"
    }
  ]
}
```

字段约束：`before` 必须能在 `beforeRef` 指向的版本里定位；`after` 若为删除则写固定标记「（本段删除）」；`carriers` 必须是已存在的判据锚。

#### E. 分组枚举与映射（防两套分类漂移）

| group | 管什么 | 允许的 kind |
|---|---|---|
| `value` | 取值（字段、词表、清单项） | text |
| `judge` | 判定（计数、包含、空值、相等、权限、观测） | judge |
| `compose` | 组合（且 / 或 / 只能其一 / 否定） | judge |
| `process` | 过程与调度（由谁做、按什么做、写回哪） | text |
| `render` | 纯呈现（标题、列表项、格式） | text |

与既有 `domain` / `form` / `context` 的关系：`group` 只作**检索维度**；门里加一条映射校验（每个 domain 只能落到有限 group），冲突时以三维为准并记例外。

#### F. 模型字段分类（`fieldValue` 的边界，对应 Q4）

```json
{
  "fieldTypes": {
    "seat.id": "noun",
    "seat.tier": "noun",
    "seat.description": "text",
    "trigger.timing": "text"
  }
}
```

`fieldValue` 只许读 `noun` 字段；读 `text` 字段直接报错并提示「改用对应逻辑算子」。这张表按模型 schema 声明，不靠约定。

### 3.4 重写流程（挖语义 → 按组检索 → 重写或申请）

对 `sentence-audit` 里的每条 `logic-by-text` / `unattributed`，按顺序做四步，结论写进映射表：

1. **挖语义**：这句话要约束 / 表达的是什么？用一句话写出来（例：「本席不得写文件」）。
2. **按组检索**：按 3.6 的分组，只在相关组里找算子（例：「写权限」→ `judge` 组的权限判定）。
3. **能表达就重写**：用现有算子组合出这句话（可用 `allOf` / `not` 等）；**允许改字**。
4. **表达不了才申请新增**：按 3.5 模板提交，获批后才写实现。

### 3.5 新增算子申请模板（缺一不批）

| 字段 | 要写什么 |
|---|---|
| 逻辑 | 这个算子承载的逻辑一句话（例：「本席在给定路径上没有写权限」） |
| 现有为何不行 | 参数覆盖、组合覆盖两步各自为何不成立；附检索过的组名与算子 id |
| 判据 | `judgedBy` 具体判什么、用什么输入（行为事实 / 模型字段） |
| 影响面 | 哪些段、哪几份产物会用到；预计改多少句 |
| 分组 | 归入哪个功能组，组内是否已有近邻 |

### 3.6 分组与检索

为什么分组：65 条算子时逐个看效率低；重写时要先找「同组近邻」再决定复用还是新增。

命令形态：

```powershell
node scripts/common/tools/operator-audit.mjs --group judge
node scripts/common/tools/operator-audit.mjs --group process
node scripts/common/tools/operator-audit.mjs --search 写权限
```

压到五个组（`value` / `judge` / `compose` / `process` / `render`），不单列 `permission` / `observe`——它们本质是判定，作为 `judge` 组内的标签存在，避免「同一条算子两组归属」的争议。

### 3.7 四条门

| 门 | 判据 | 抓什么 |
|---|---|---|
| `TEXT_NO_LITERAL` | text 算子的 `render` 源码内不得出现中文字面量（只能取上下文或引用常量） | 把散文写进算子 |
| `TEXT_CARRIES_REQUIRED` | 每个 text 算子必须有 `carries` + `carriesWhat` + `group`；名词类还要 `nounSource` | 零声明新增算子 |
| `LOGIC_HAS_JUDGE` | `carries === 'logic'` 必须有非空 `judgedBy`，且 id 存在 | 声明成逻辑却没有判据 |
| `SEMANTIC_MAP_COMPLETE` | 被改写的句子必须有映射；新产物每句必须能回指 | 改了字却没有语义账 |

### 3.8 语义映射与终审

- 机器：映射行数 = 被改句数；`after` 在现产物可定位；`before` 在 `beforeRef` 可定位。
- 审计：逐条确认 `logic` 与 `after` 一致、`carriers` 真的承载该逻辑；签字引用映射具体行号，不写「已核对」。

### 3.9 模板与流程

1. **判定表加列**：迁移类任务第一列固定为「内容性质（逻辑 / 名词）」。
2. **gate-record 校验**：`check-gate-record` 增一条：迁移类任务必须有内容性质列与语义映射批次号。
3. **议会必问项**：「这段文字承载的是逻辑还是名词？逻辑有没有对应判据？改字后语义凭什么说没变？」
4. **agent-modeling / rule-modeling**：新增算子 Step 1 先答 3.1 三问，并按 3.5 模板提交。

### 3.10 与 L2 的关系

L2 只要求 `kind: 'text'` 有 `textReason`（为什么不可判）。本 PRD 要求再答「承载逻辑还是名词」：

- `textReason: 'formatting-only'` 只说明「不参与判定」，不说明「该不该判」。
- 合并口径：`carries: 'logic'` 时 `textReason` 必须为空；`carries: 'noun'` 时必须是 `'noun-only'`。

---

## 4 逐问题解法对照

| 问题 | 解法 | 落点 |
|---|---|---|
| P-1 禁令当纯文本 | 进 `sentence-audit` 的 P1 清单，按 3.4 重写 | §5.1 |
| P-2 同约束三份 | 语义映射合并为一份承载（指向可判结构），删其余表述 | §3.3-D / §5.1 |
| P-3 整段外挂 | 按段拆成逐条节点，每条挂判据 | §3.2 / §5.2 |
| P-4 流程缺维度 | 判定表加列 + gate-record 校验 + 议会必问 | §3.9 |
| P-5 无门 | 四条门 | §3.7 |
| P-6 只修清单治标 | 扫描方法 + 分组检索 + 申请模板 | §3.2 / §3.5 / §3.6 |

---

## 5 Demo

### 5.1 Demo A：`boundary` 段（删段，语义不变）

**原文**（`output/agents/reviewer-qa.md:75`）：

```
你是只读评审角色：不得创建、修改、删除任何文件；不裁决他人分歧；无中断评审的权力。
```

**第 1 步 挖语义**：本席是只读评审角色；不得写文件；不裁决他人分歧；无中断评审权。

**第 2 步 按组检索**：`judge` 组已有写权限判定（权限段）；`duty` 已有「不裁决 / 不中断」约束（职责段）；角色名属名词，`value` 组可取。

**第 3 步 重写**：删掉该段。三条约束已在「权限」段（`:71`）与「职责」段（`:12`）有承载与判据。

**第 4 步 映射**：

```json
{ "file": "output/agents/reviewer-qa.md",
  "before": "你是只读评审角色：不得创建、修改、删除任何文件；不裁决他人分歧；无中断评审的权力。",
  "beforeRef": "git:dd82da24:output/agents/reviewer-qa.md:75",
  "after": "（本段删除）",
  "logic": ["不得写文件", "不裁决他人分歧", "无中断评审"],
  "carriers": ["permission:write", "duty:forbid"] }
```

> 产物文字会变（少一段），这是本 PRD 与旧口径（逐字节不变）的关键差别。变的是字，不变的是三条约束的含义与它们的可判承载。

### 5.2 Demo B：`neverItems` 单条（整段拆条）

**原文**（`output/agents/reviewer-qa.md:27`）：

```
- 1｜不得留空建议解法栏——建议解法为空（针对问题卡「建议解法」栏）；出现即违反。
```

**第 1 步 挖语义**：禁止项编号 1；判据 = 问题卡「建议解法」栏为空；范围 = 问题卡；处置 = 出现即违反。

**第 2 步 按组检索**：`judge` 组有 `fieldEmpty`（空值判定）；编号与标题属名词（`value`）；「出现即违反」是固定短语，由词表给（`render`）。

**第 3 步 重写**（示意节点树，字段名以落地时为准）：

```json
{ "layout": "list", "children": [ { "layout": "sentence", "children": [
  { "op": "fieldValue", "args": { "path": "record.never.0.no" } },
  { "layout": "term", "props": { "id": "neverSeparator" } },
  { "op": "fieldValue", "args": { "path": "record.never.0.title" } },
  { "op": "fieldEmpty", "args": { "of": "record.never.0.verdict" } }
] } ] }
```

要点：这一行从「一个算子吐整段」变成「名词 + 判定 + 词表短语」三类节点；`fieldEmpty` 是真判据，不是文字。

### 5.3 Demo C：新增算子申请（示例）

假设第 2 步发现「按档位判断某能力是否授予」没有现成算子：

| 字段 | 内容 |
|---|---|
| 逻辑 | 本席在给定档位下是否被授予某能力（如 Write） |
| 现有为何不行 | `judge` 组现有 `fieldEmpty` / `countGte` / `containsAny` 都是字段级判定，无法读「档位 → 能力集」映射；`compose` 组只能组合已有真值 |
| 判据 | 输入 `seat.tier` + 能力名，返回布尔；数据源 `TIERS` 表 |
| 影响面 | 权限段、边界段；预计 9–18 句 |
| 分组 | `judge`（与权限判定同组，不新开 `permission`） |

---

## 6 批次（由扫描输出驱动，不按名单排）

| 批 | 选什么 | 出口 |
|---|---|---|
| X0 | 立扫描与分组：算子级 origin 下沉、`operator-audit.mjs`、`sentence-audit.mjs`、`group` 字段、判定表加列 | 两份扫描覆盖 100%（自检：算子行数 = 65、句子数 = 1367） |
| X1 | 立门：四条门先全红 | 每门有红→绿各一次证据 |
| X2 | `unattributed`（P0）全量 | 该类计数归零 |
| X3 | `logic-by-text` 且同语义已有判据（P1-a） | 改为引用，映射行齐 |
| X4 | `logic-by-text` 且无判据（P1-b），含新增算子申请 | 每条附 3.5 模板；该类计数归零 |
| X5 | 名词类补声明（P2）+ 重签基线 + 删死资产 + 语义终审 | 映射完整；审计签字 |

每批的提交单位仍是「一段」，但**选哪些段由扫描结果决定**，PRD 不预写。Task 8 剩余 5 段在扫描后并入 X2～X4 对应批。

---

## 7 验收标准

| # | 判据 | 命令 / 观察 |
|---|---|---|
| V-1 | 扫描覆盖全量 | `operator-audit.mjs` 首行 `operators 65/65`；`sentence-audit.mjs` 首行 `sentences 1367/1367` |
| V-2 | 逻辑类判据齐 | `LOGIC_HAS_JUDGE` = 0 |
| V-3 | 语义映射完整 | `SEMANTIC_MAP_COMPLETE` = 0；映射行数 = 被改句数 |
| V-4 | `render` 无中文字面量 | `TEXT_NO_LITERAL` = 0 |
| V-5 | 分组可检索 | `--group judge` 与 `--search 写权限` 均返回组内结果 |
| V-6 | 判定表带内容性质列 | `check-gate-record` 对迁移类任务报 0 |
| V-7 | 全量 | `npm run check` 末行 `check 全部通过` |
| V-8 | 语义终审 | 审计按 3.8 逐条确认，签字入 gate-record |

---

## 8 风险

| 风险 | 触发信号 | 处置 |
|---|---|---|
| 判据膨胀（每句一个 judge） | `OPERATORS` 暴涨、`OP_DUPLICATE` 频报 | 以「行为事实」为单位建判据（写文件 / 跑命令 / 裁决 / 中断），不按句子建 |
| 语义等价被自证 | 映射表只有申报人签字 | 审计独立核对；机器只保证覆盖 |
| 产物文字变化引发下游断链 | 外部脚本按旧字面匹配 | 语义映射表 + 批次公告；不承诺字节稳定 |
| 分组与既有三维冲突 | 同一条算子两处分类不一致 | `group` 只作检索；冲突以三维为准并记例外 |
| 扫描脚本退化为人工白名单 | 脚本里出现写死的 id 列表 | 扫描必须从 `OPERATORS` 与产物枚举，禁止白名单 |
| 算子级 origin 下沉拖慢渲染 | 生成耗时明显上升 | 只在归属表构建期打标，不进产物路径；压测阈值沿用生成门 |

---

## 9 决策与待确认

| # | 问题 | 我的建议 | 理由与影响 |
|---|---|---|---|
| Q1 | `boundary` 段：改指针句还是删段 | **删段** | 三条禁令已有可判承载；需回滚 Task 1 的 `boundaryText`（保留 Task 0 接线），9 席产物文字减少 |
| Q2 | 语义等价终审由谁签 | **审计签** | 机器只能保证覆盖；审计需引用映射行号，不得只写「已核对」 |
| Q3 | X3/X4 与 Task 8 剩余 5 段合并执行 | **合并，一段一提交** | 避免同一批文件改两遍、基线签两遍；接受产物文字变化 |
| Q4 | `fieldValue` 是否限制名词字段 | **限制** | 否则它是任意文本的合法逃逸口；需给模型字段补 `fieldTypes` |
| Q5 | 分组名沿用七个还是合并 | **压到五个** | `permission` / `observe` 本质是判定，降为 `judge` 组内标签，避免归属争议 |

---

## 参考

- `docs/prd/20261201101500-operator-composition-arg-contract/index.md`（L1/L2/L3）
- `docs/superpowers/plans/2026-12-01-task8-agent-data-migration.md`（六段迁移）
- `docs/devworkflows/20261202082906-task8-section-migration/gate-record.md`（`boundaryText` 引入记录）
- `skills/parliament/assets/agent-template.md`（死资产）
