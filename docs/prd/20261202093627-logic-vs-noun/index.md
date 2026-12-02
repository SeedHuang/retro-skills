# 给 AI 看的文字：逻辑必须可判 PRD

> 状态：草稿（待评审）｜日期：2026-12-02
> 上游：`docs/prd/20261201101500-operator-composition-arg-contract/index.md`（L1/L2/L3 覆盖门）、`docs/prd/20261130211230-doc-node-engine-operator-orthogonality/index.md`（节点树）
> 触发事件：Task 8 `boundary` 段迁移中新增 `boundaryText`，把三条禁令当纯文本输出。

## 0 一句话

给 AI 看的内容只有两种承载物：**逻辑**（约束 / 条件 / 过程 / 判定）和**名词**（名字 / 路径 / 术语 / 标识）。逻辑必须由算子承载并能被判据核，纯文字只允许承载名词。

要做到这一点，前提是**先有一套完整的基础算子体系**：基础原语按类型划分、形状统一、职责唯一，复合型判据只能由原语加组合算子拼出来，陈述才由布局与句框负责。**缺的类型要补，错的原语要改**，而不是遇到一句话就造一个算子。

## 1 问题清单

### P-1 把禁令当纯文本输出（触发事件）

`boundaryText` 的产出是一整句：

```
你是只读评审角色：不得创建、修改、删除任何文件；不裁决他人分歧；无中断评审的权力。
```

证据：`output/agents/reviewer-qa.md:75`；算子定义 `src/docgen/models/shared/operators.ts:569`。

前半句是名词，后面三条全是禁令。给它的算子零参数、无 `judge`，等于承认「三条禁令就是一串字」。

### P-2 同一约束已有两份可判版本，边界段是第三份

| 约束 | 可判的那一份 | 边界段那份 |
|---|---|---|
| 不得创建 / 修改 / 删除文件 | `output/agents/reviewer-qa.md:71`；背后有写权限判定 + `src/docgen/models/agents/test/boundary-copy-consistency.test.ts:27` | `:75`，无判定 |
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

### P-4 基础原语不齐：缺一类，就退化成一堆句子

| 原语类 | 现有 | 缺口 |
|---|---|---|
| 比较 | `gt` / `gte` / `lt` / `lte`（参数只有 `value`，**无 `of`**，只能判传入值） | 指不到字段 |
| 计数 | `countGte` / `countEq` / `distinctGte`（带 `of`） | — |
| 集合 | `containsAny` / `includesAll` / `setSubset` | — |
| 存在 / 空 | `fieldEmpty` / `fieldNonEmpty` / `lineExists` / `refExists` | — |
| 枚举 | `fieldEnumIn` / `fieldNotIn` | — |
| **区间** | **无** | 「从 10 行至 20 行」只能写散文 |
| **单位 / 量纲** | **无** | 数值只有 `number`，没有「行 / 项 / 个」 |
| **时序** | **无** | 「先…后…」只能写散文 |

因果链：区间与单位缺失 → 这类事实只能写进句子 → 于是出现 `quoteInLine` / `escalationAftermath` 这种「整句算子」补位 → 逻辑重新回到文字里。

### P-5 同类原语形状不统一（错的要改）

| 现象 | 例子 | 后果 |
|---|---|---|
| 同类不同参 | `gt` 只有 `value`；`countGte` 有 `of` | 同样是比较，一个能指字段、一个不能，复合判据拼不出来 |
| 单算子多职责 | `notForbiddenCommand` 收 `allow / forbid / mode / conflict / default / precedence` 六个参数 | 一个算子同时做「解析、判冲突、给默认值」，违背单一职责，无法与其他原语组合 |
| 判定与陈述混在一处 | `whenEq` / `whenEmpty` 带 `then` | 条件与结果耦在一个节点里，`allOf` 无法在外层组合 |

### P-6 判定流程缺一个维度

判定表只有参数覆盖 / 组合覆盖 / 原语缺失三列，三列都在问「这段字怎么产出」，**没有一列问「这段字承载逻辑还是名词」，也没有一列问「它属于哪类原语」**。所以 `boundaryText` 三步全过，却本不该存在。

### P-7 只修清单会治标

写成「把某 17 个算子改掉」，下一批会冒出第 18 个。方案必须是**体系（类型 + 不变量 + 自检 + 演进规则）+ 扫描方法 + 申请门槛**；清单只是扫描产物。

## 2 目标与非目标

### 2.1 目标

| # | 目标 | 可观察形态 |
|---|---|---|
| G-1 | 建立基础算子体系 | 类型表、六条不变量、四张自检表全部落成文件与门 |
| G-2 | 补缺的类型 | 产物里「只能写散文的逻辑」按类型归集后，空类型 = 0 |
| G-3 | 改正错的形状 | 同类原语参数形状一致；多职责算子拆分；判定与陈述解耦 |
| G-4 | 全量扫描 | 覆盖全部算子（当前 65 条）与全部产物句（19 份 / 1367 句） |
| G-5 | 复合判据只由原语拼 | 新增算子必须归入某类，且写明类内差异 |
| G-6 | 语义不变 | 每句有「原句 → 新句 → 逻辑 → 承载」映射；覆盖 100% 被改句 |
| G-7 | 分组检索 | 每条算子有 `group`，可按组与关键词检索 |
| G-8 | 流程带维度 | 判定表首两列固定为「内容性质」「原语类型」 |

### 2.2 非目标

- 不改 L1 / L2 / L3 的定义与门（本 PRD 加维度，不替换）。
- 不做语义理解：门只判「有没有判据 / 分类是否完整」，不判「判据写得对不对」。
- 不追求所有文案都由 judge 产出：名词与格式仍走 text。
- **不要求产物文字不变**：允许改字，只要求语义不变，按批次重签基线。

## 2.5 完备性：四层都可核

| 层 | 判什么 | 怎么测 | 现状 |
|---|---|---|---|
| S1 扫描覆盖 | 每个算子、每句产物都有结论 | 两侧扫描表行数 = 全量 | 0% |
| S2 体系完整 | 类型齐、形状统一、职责唯一 | 四张自检表 + 四条不变量门 | 0/4 |
| S3 判据在位 | 逻辑类都指向判据 | `carries === 'logic'` 的 `judgedBy` 非空 | 0/17（初测） |
| S4 语义等价 | 被改句语义不变 | 逐句映射表 + 审计签字 | 0/被改句 |

S4 的机器部分只保证「覆盖与对应完整」；语义是否等价由审计签字，机器不假装能判。

## 3 设计

### 3.1 三层分工

| 层 | 职责 | 允许的算子 | 禁止 |
|---|---|---|---|
| L0 取值 | 把字段 / 记录 / 词表 / 常量取出来 | `value` 组 | 不得判定 |
| L1 判定 | 回答一个是非问题（比较、区间、集合、存在、计数、枚举、时序） | `judge` 组原语 | 不得陈述整句、不得一次做多件事 |
| L2 复合 | 只会把 L1 的真值连起来（且 / 或 / 只能其一 / 否定） | `compose` 组 | 不得直接产文本 |
| L3 陈述 | 把 L0 / L1 的结果说成话（布局 + 句框） | `process` / `render` 组 | 不得承载判定 |

复合型判断不是新原语：它是 L1 + L2 的组合。复合型陈述不是新判据：它是 L3 对 L1 结果的表达。

### 3.2 基础算子体系：分类与不变量

#### 3.2.1 类型表

| 类型 | 回答什么问题 | 参数形状（统一） | 现有 | 缺口 |
|---|---|---|---|---|
| `value` | 取哪个值 | `of` / `path` | `fieldValue`、词表取值 | 名词字段白名单（§3.9-F） |
| `compare` | 与阈值比 | `of` + `value` + 可选 `unit` | `gt/gte/lt/lte`（缺 `of`）、`countGte`（有 `of`） | 形状统一 |
| `range` | 是否落在 x..y | `of` + `from` + `to` + `unit` | 无 | **整类缺** |
| `set` | 属于 / 包含 / 互斥 / 子集 | `of` + `values` 或 `allowed/within` | `containsAny`、`includesAll`、`setSubset` | 形状统一 |
| `exist` | 有没有 / 空不空 | `of` | `fieldEmpty`、`fieldNonEmpty`、`lineExists`、`refExists` | — |
| `count` | 有多少 | `of` + `value` + 可选 `by` | `countGte`、`countEq`、`distinctGte` | — |
| `enum` | 是否属于枚举 | `of` + `values` | `fieldEnumIn`、`fieldNotIn` | — |
| `order` | 先后 / 时序 | `of` + `before/after` | 无 | **整类缺** |
| `scope` | 作用于哪些对象 | `of` + `within` | `setSubset.within` 局部有 | 通用范围限定缺 |

`unit` 不是独立类型，是所有数值参数的公共修饰（行 / 项 / 个 / 次）。

#### 3.2.2 六条不变量（每条对应一个门）

| # | 不变量 | 判据 | 对应门 |
|---|---|---|---|
| I1 单一入口 | 每个 L1 原语必须能指到取值（有 `of` 或等价入口），不允许只能判传入值 | 扫 `judge` 类 args，缺 `of` 且不在白名单 → 红 | `PRIMITIVE_ENTRY` |
| I2 单一职责 | 一个原语只回答一个问题；参数不超过「判定所需」 | 参数超过 3 个且无归类说明 → 红 | `PRIMITIVE_ONE_JOB` |
| I3 同类同形 | 同类原语的公共参数同名同类型 | 同类内参数集差异 → 红 | `PRIMITIVE_SHAPE` |
| I4 可组合 | 任意 L1 输出可被 L2 消费 | 两两组合测试形状类失败 = 0 | `PRIMITIVE_COMPOSABLE` |
| I5 可陈述 | 每个 L1 至少有陈述路径（render 或可组合出句子） | 无 render 且无句框映射 → 红 | `PRIMITIVE_SAYABLE` |
| I6 名词不进判定 | text 只承载名词与格式 | `carries` 声明 + `TEXT_NO_LITERAL` | `TEXT_CARRIES_REQUIRED` |

### 3.3 缺口怎么找（从散文反推类型）

单条散文不足以决定加算子；要先把散文归到类型，再看该类型是否有算子：

1. 从产物取一句「文字在替逻辑打工」的句子；
2. 写出它要回答的问题（例：「这个值是否落在 10–20 行」）；
3. 把问题归到 §3.2.1 的某一类型（例：`range`）；
4. 该类型有算子 → 用现有算子重写；该类型无算子 → **补这一类**；
5. 归不进任何类型 → 才讨论「新增类型」，且要过议会（门槛见 §3.6）。

这样「缺的」是按类型补，不是按句子补；`boundaryText` 这类会被归到「不是原语，是陈述」，不进原语层。

### 3.4 错的怎么改（四类错误与改法）

| 错误 | 例子 | 改法 |
|---|---|---|
| E1 形状不统一 | `gt` 无 `of`，与 `countGte` 不一致 | 统一加 `of`；确属「只判传入值」的场景，标注为 L2 内部使用并禁止在 agent 侧出现 |
| E2 多职责 | `notForbiddenCommand` 六参数 | 拆成：命令解析（L0）+ 白名单判定（L1 `set`）+ 冲突裁决（L2 `oneOf`） |
| E3 判定与陈述耦合 | `whenEq` / `whenEmpty` 的 `then` | 条件归 L1，结果归 L3；`allOf` 在外层组合 |
| E4 陈述承载判定 | `neverItems` / `boundaryText` 等整段外挂 | 判定归 L1，条目文本归 L3（名词 + 词表） |

改正的判据不是「感觉更干净」，而是 §3.2.2 的不变量门由红转绿。

### 3.5 体系自检（四张表，可复算）

| 表 | 内容 | 判据 |
|---|---|---|
| 类型覆盖表 | 每个类型：现有算子数 / 产物中该类语义的句数 | 有语义但算子数 = 0 → 缺口 |
| 形状一致表 | 同类原语的参数集 | 同类内差异 = 0 |
| 正交表 | 同类两两 `domain/form/context` 指纹 | 重复 = 0（沿用 `assertOrthogonal`） |
| 陈述覆盖表 | 每个 L1 的陈述路径 | 无陈述路径 = 0 |

### 3.6 演进规则

1. **新增原语**：必须归入 §3.2.1 的某一类型，并给「类内已有谁、差异是什么」；归不进去 = 不批。
2. **新增类型**：门槛更高——必须给出「现有九类为何都装不下」的论证，并经议会评审；一个批次最多新增一个类型。
3. **禁止**：新增「整句判据」或「段级取句器」；`carries: 'logic'` 的 text 算子一律不批。
4. **每次新增后**：四张自检表重跑，任一红即回退。

### 3.7 内容二分与判定顺序

给一段文字定性，按顺序问三句，任一「是」即为逻辑：

1. 它改变行为吗？（禁令、允许、必须）
2. 它带条件吗？（出现即违反、全部成立才合规、可复原/不可复原）
3. 它描述过程吗？（由 A 调度做 B、按 A 的 B 做 C 写回 D）

三问都否 → 名词。边界情形归逻辑（从严）。

### 3.8 全量扫描

| 侧 | 脚本 | 扫什么 | 输出 |
|---|---|---|---|
| 算子 | `scripts/common/tools/operator-audit.mjs` | `OPERATORS` 全部条目 | `output/registry/operator-audit.json` |
| 产物 | `scripts/common/tools/sentence-audit.mjs` | 19 份产物逐句 | `output/registry/sentence-audit.json` |

**前置能力：算子级 origin**。归属现在只到 `sections.<段名>`（`scripts/common/tools/attribution.mjs:3`），产物侧无法指出「这句是哪个算子吐的」。`visit` 已返回 `origin`，增量工作是在段函数拼装时保留每个子的 origin 并写进归属表。不做这一步，`sentence-audit` 就只能到段。

### 3.9 数据结构

#### A. 算子元数据（`src/docgen/models/shared/operators.ts`）

```ts
type OpGroup = 'value' | 'judge' | 'compose' | 'process' | 'render'
type PrimitiveType = 'value' | 'compare' | 'range' | 'set' | 'exist' | 'count' | 'enum' | 'order' | 'scope'

interface OperatorMeta {
  id: string
  kind: 'judge' | 'text'
  group: OpGroup
  primitive?: PrimitiveType          // 仅 judge：它属于哪类原语
  // 以下仅 kind === 'text'
  carries?: 'noun' | 'logic'
  carriesWhat?: string
  nounSource?: string
  judgedBy?: string[]
  textReason?: 'noun-only'
}
```

一致性规则：`judge` → `group ∈ {judge, compose}` 且 `primitive` 必填；`text` → `group ∈ {value, process, render}` 且 `carries` 必填；`carries === 'logic'` → `judgedBy` 非空、`textReason` 为空。

#### B. 算子扫描产出（`output/registry/operator-audit.json`）

```json
{ "total": 65,
  "rows": [ { "id": "gt", "kind": "judge", "group": "judge", "primitive": "compare",
              "args": ["value"], "verdict": "primitive-entry-missing",
              "evidence": "args: { value: number }" } ] }
```

`verdict` 枚举：`ok` / `primitive-entry-missing` / `primitive-multi-job` / `primitive-shape-drift` / `logic-no-judge` / `missing-meta` / `text-render-has-literal`。

#### C. 产物逐句扫描产出（`output/registry/sentence-audit.json`）

```json
{ "total": 1367,
  "rows": [ { "file": "output/agents/reviewer-qa.md", "line": 75,
              "sentence": "你是只读评审角色：…", "origin": "sections.boundary",
              "carrier": "boundaryText", "carries": "logic",
              "primitive": null, "verdict": "logic-by-text" } ] }
```

`verdict`：`unattributed`（P0）/ `logic-by-text`（P1）/ `ok`。

#### D. 语义映射表（`data/docgen/registry/semantic-map.json`，入库）

```json
{ "batches": [ { "id": "X3-boundary", "date": "2026-12-02", "gateRecord": "docs/devworkflows/<stamp>-logic-vs-noun/gate-record.md" } ],
  "rows": [ { "file": "output/agents/reviewer-qa.md",
              "before": "你是只读评审角色：…", "beforeRef": "git:dd82da24:output/agents/reviewer-qa.md:75",
              "after": "（本段删除）",
              "logic": ["不得写文件", "不裁决他人分歧", "无中断评审"],
              "carriers": ["permission:write", "duty:forbid"], "batch": "X3-boundary" } ] }
```

#### E. 分组与类型的关系

| group | 允许 `primitive` | 说明 |
|---|---|---|
| `value` | `value` | 取值，不判定 |
| `judge` | `compare` / `range` / `set` / `exist` / `count` / `enum` / `order` / `scope` | 原语判定 |
| `compose` | —（组合算子本身不属原语） | 只连真值 |
| `process` | —（text） | 过程陈述 |
| `render` | —（text） | 格式与名词 |

`group` 只作检索维度，不替代既有 `domain/form/context`；门里加映射校验，冲突以三维为准并记例外。

#### F. 模型字段分类（`fieldValue` 的边界）

```json
{ "fieldTypes": { "seat.id": "noun", "seat.tier": "noun", "seat.description": "text" } }
```

`fieldValue` 只许读 `noun` 字段；读 `text` 字段报错并提示「改用对应逻辑算子」。

### 3.10 重写流程

1. **挖语义**：这句话要回答什么问题（例：「值是否落在 10–20 行」）。
2. **归类型**：按 §3.3 归到某一原语类型。
3. **按组检索**：只在该类型与相关组里找算子。
4. **能表达就重写**：L1 原语 + L2 组合 → L3 陈述；允许改字。
5. **表达不了才申请**：按 §3.11 模板，写明类型、类内差异、为何前两步不成立。

### 3.11 新增算子申请模板（缺一不批）

| 字段 | 要写什么 |
|---|---|
| 类型 | 归入九类中的哪一类 |
| 逻辑 | 它回答的是非问题（一句话） |
| 类内差异 | 同类已有谁、差在哪 |
| 为何不能复用 | 参数覆盖、组合覆盖各自为何不成立；附检索过的组名与 id |
| 判据 | `judgedBy` 判什么、输入是什么 |
| 陈述 | 它如何被说成话（render 或句框） |
| 影响面 | 哪些段、几份产物、预计改多少句 |

### 3.12 分组与检索

```powershell
node scripts/common/tools/operator-audit.mjs --group judge
node scripts/common/tools/operator-audit.mjs --primitive range
node scripts/common/tools/operator-audit.mjs --search 写权限
```

五个组、九类原语；`permission` / `observe` 不单列，作为 `judge` 组内标签。

### 3.13 门（六条）

| 门 | 判据 |
|---|---|
| `PRIMITIVE_ENTRY` | 每个 L1 原语有 `of` 或等价取值入口 |
| `PRIMITIVE_ONE_JOB` | 参数数 ≤ 3，或给出归类说明 |
| `PRIMITIVE_SHAPE` | 同类原语公共参数同名同类型 |
| `PRIMITIVE_SAYABLE` | 每个 L1 有陈述路径 |
| `TEXT_NO_LITERAL` | text 的 `render` 无中文字面量 |
| `TEXT_CARRIES_REQUIRED` | text 必有 `carries` + `carriesWhat` + `group`；名词类加 `nounSource` |
| `LOGIC_HAS_JUDGE` | `carries === 'logic'` 必有非空 `judgedBy` |
| `SEMANTIC_MAP_COMPLETE` | 被改句有映射，新产物每句可回指 |

### 3.14 语义映射与终审

- 机器：映射行数 = 被改句数；`after` 在现产物可定位；`before` 在 `beforeRef` 可定位。
- 审计：逐条确认 `logic` 与 `after` 一致、`carriers` 真承载该逻辑；签字引用映射行号。

### 3.15 模板与流程

1. 判定表首两列固定为「内容性质」「原语类型」。
2. `check-gate-record` 增一条：迁移类任务必须有这两列与映射批次号。
3. 议会必问：「承载的是逻辑还是名词？属于哪类原语？该类现有谁、差异是什么？改字后语义凭什么没变？」
4. `agent-modeling` / `rule-modeling`：新增算子先答 §3.7 三问 + §3.11 模板。

### 3.16 与 L2 的关系

L2 的 `textReason` 只说明「不参与判定」，不说明「该不该判」。合并口径：`carries: 'logic'` 时 `textReason` 必须为空；`carries: 'noun'` 时为 `'noun-only'`。

## 4 逐问题解法对照

| 问题 | 解法 | 落点 |
|---|---|---|
| P-1 禁令当纯文本 | 归类型 → L1 判定 + L3 陈述重写 | §5.1 |
| P-2 同约束三份 | 映射合并为一份承载 | §3.9-D / §5.1 |
| P-3 整段外挂 | 拆条：L1 判据 + L3 名词 | §5.2 |
| P-4 原语缺类 | 按类型补（区间 / 单位 / 时序 / 范围） | §3.2.1 / §3.3 |
| P-5 形状不统一 | E1～E4 改法 | §3.4 |
| P-6 流程缺维度 | 判定表两列 + 门 | §3.15 |
| P-7 只修清单 | 体系 + 扫描 + 申请门槛 | §3.2 / §3.6 / §3.11 |

## 5 Demo

### 5.1 Demo A：`boundary` 段（删段，语义不变）

原文（`output/agents/reviewer-qa.md:75`）：

```
你是只读评审角色：不得创建、修改、删除任何文件；不裁决他人分歧；无中断评审的权力。
```

- **挖语义**：本席只读；不得写文件；不裁决他人分歧；无中断评审权。
- **归类型**：三条都是 `scope` / `exist` 类判定（能力是否被授予、行为是否发生），不是新类型。
- **重写**：删该段；三条约束在「权限」段（`:71`，写权限判定）与「职责」段（`:12`）已有承载。
- **映射**：见 §3.9-D 的示例行。

### 5.2 Demo B：`neverItems` 单条（整段拆条）

原文（`output/agents/reviewer-qa.md:27`）：

```
- 1｜不得留空建议解法栏——建议解法为空（针对问题卡「建议解法」栏）；出现即违反。
```

- **挖语义**：禁止项 1；问题 = 「建议解法」栏是否为空；范围 = 问题卡；处置 = 出现即违反。
- **归类型**：`exist`（空值判定）+ `scope`（作用于问题卡）。
- **重写**（示意）：

```json
{ "layout": "list", "children": [ { "layout": "sentence", "children": [
  { "op": "fieldValue", "args": { "path": "record.never.0.no" } },
  { "layout": "term", "props": { "id": "neverSeparator" } },
  { "op": "fieldValue", "args": { "path": "record.never.0.title" } },
  { "op": "fieldEmpty", "args": { "of": "record.never.0.verdict" } }
] } ] }
```

这一行从「一个算子吐整段」变成「名词 + 判据 + 词表短语」。

### 5.3 Demo C：区间事实（说明体系怎么决定「补不补」）

要表达「从 10 行至 20 行」，先按 §3.3 归类型：`range`。

| 问 | 答 |
|---|---|
| 判定能不能复用 | 能：`allOf(gte(10), lte(20))` 可判真假 |
| 陈述能不能复用 | 不能：现有句框没有「从 x 至 y」，且 x/y 必须成对出现 |
| 结论 | 判定可不新增；但「区间」这个整体事实（成对 + 单位）需要 `range` 类型承载，否则数据里只剩两个孤立阈值 |

这说明体系的作用：**先判「类型缺不缺」，再判「判定能不能组合」，最后判「陈述需不需要新句框」**。三步都过不了才新增，且新增的是类型能力，不是某句话。

### 5.4 Demo D：新增申请长什么样

| 字段 | 内容 |
|---|---|
| 类型 | `range` |
| 逻辑 | 某值是否落在 `from`～`to`（含单位）之间 |
| 类内差异 | `compare` 只有单阈值；`count` 数个数；都不表达「成对边界 + 单位」 |
| 为何不能复用 | 判定可由 `allOf(gte, lte)` 拼；陈述不能（无「从…至…」句框，且单位无处放） |
| 判据 | 输入 `of` 取到的数值 + `from` / `to` / `unit` |
| 陈述 | `从 ${from}${unit}至 ${to}${unit}` |
| 影响面 | 引文位置、证据锚、越界记录；预计 20–40 句 |

## 6 批次（由扫描与体系自检驱动）

| 批 | 选什么 | 出口 |
|---|---|---|
| X0 | 立体系骨架：类型表 / 六条不变量 / 算子级 origin / 两个扫描器 / 判定表两列 | 四张自检表可出数；扫描覆盖 100%（65 / 1367） |
| X1 | 立门：八条门先全红 | 每门有红→绿各一次证据 |
| X2 | 改正 E1～E4（形状统一、拆多职责、解耦、去整段外挂） | 不变量门转绿 |
| X3 | 补缺类型（区间 / 单位 / 时序 / 范围），按 §3.11 逐条申请 | 类型覆盖表空类型 = 0 |
| X4 | `unattributed`（P0）+ `logic-by-text`（P1）逐段重写 | 两类计数归零；映射行齐 |
| X5 | 名词补声明 + 重签基线 + 删死资产 + 语义终审 | 映射完整；审计签字 |

提交单位仍是「一段」，选哪些段由扫描与自检结果决定，PRD 不预写。Task 8 剩余 5 段并入 X2～X4 对应批。

## 7 验收标准

| # | 判据 | 命令 / 观察 |
|---|---|---|
| V-1 | 扫描覆盖全量 | `operators 65/65`；`sentences 1367/1367` |
| V-2 | 类型无空缺 | 类型覆盖表「有语义但无算子」= 0 |
| V-3 | 形状一致 | `PRIMITIVE_SHAPE` = 0 |
| V-4 | 职责唯一 | `PRIMITIVE_ONE_JOB` = 0 |
| V-5 | 可组合 | 两两组合形状类失败 = 0 |
| V-6 | 可陈述 | `PRIMITIVE_SAYABLE` = 0 |
| V-7 | 名词不承载逻辑 | `LOGIC_HAS_JUDGE` = 0；`TEXT_NO_LITERAL` = 0 |
| V-8 | 语义映射完整 | `SEMANTIC_MAP_COMPLETE` = 0；行数 = 被改句数 |
| V-9 | 全量 | `npm run check` 末行 `check 全部通过` |
| V-10 | 语义终审 | 审计按 §3.14 逐条确认，签字入 gate-record |

## 8 风险

| 风险 | 触发信号 | 处置 |
|---|---|---|
| 体系变成又一层表单 | 门只有字段检查、扫不出真问题 | 每条不变量必须对应一个能红的实例，红灯要能指出具体算子 |
| 类型膨胀 | 类型从 9 个涨到 20 个 | 新类型需议会评审；一批最多一个 |
| 拆多职责导致产物漂移 | 哈希大面积变化 | 单独批次、逐段重签；映射表逐句记 |
| 语义等价被自证 | 只由申报人签字 | 审计独立核对；机器只报覆盖 |
| 扫描退化为白名单 | 脚本里出现写死的 id | 必须从 `OPERATORS` 与产物枚举 |
| 算子级 origin 拖慢生成 | 耗时明显上升 | 只在归属表构建期打标，不进产物路径 |

## 9 决策与待确认

| # | 问题 | 我的建议 | 影响 |
|---|---|---|---|
| Q1 | `boundary` 段：指针句还是删段 | **删段** | 回滚 Task 1 的 `boundaryText`（保留 Task 0 接线） |
| Q2 | 语义等价终审由谁签 | **审计签** | 需引用映射行号 |
| Q3 | X4 与 Task 8 剩余 5 段合并 | **合并，一段一提交** | 接受产物文字变化 |
| Q4 | `fieldValue` 限制名词字段 | **限制** | 需补 `fieldTypes` |
| Q5 | 分组沿用七个还是五个 | **五个** | `permission` / `observe` 降为标签 |
| Q6 | 先补类型还是先改形状 | **先改形状（E1～E4），再补类型** | 形状不统一时补了新类型也拼不起来 |
| Q7 | 九类原语是否够 | 待 X0 扫描后定 | 若出现新语义无类可归，按 §3.6 走新类型评审 |

## 参考

- `docs/prd/20261201101500-operator-composition-arg-contract/index.md`（L1/L2/L3）
- `docs/superpowers/plans/2026-12-01-task8-agent-data-migration.md`（六段迁移）
- `docs/devworkflows/20261202082906-task8-section-migration/gate-record.md`（`boundaryText` 引入记录）
- `skills/parliament/assets/agent-template.md`（死资产）
