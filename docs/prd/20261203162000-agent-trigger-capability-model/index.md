# 触发短语与能力权限模型（PRD）

> 状态：**待评审**。本文只定义问题、模型与方案，不改代码；落地需另立 plan 与 spec。
> 签字：§11 第 6、7 条已于 2026-12-03 签字，正文相应段落已同步；第 1–5 条待签。
> 范围：`data/docgen/models/agents/` 的模型数据、`src/docgen/models/agents/` 的渲染与校验、`output/agents/*.md` 的产物。
> 来源：2026-12-03 关于 `_shared.json` `triggerPhrases` 与 `reviewer-audit.md` 两处触发句的讨论。

## 1 背景：触发短语已经在漂移

触发短语（`description` 里的「触发：」与 frontmatter 的 `description:`）本应是「外部调度方据此判断要不要叫这个席」的路由信息，现在混入了执行侧内容，出现三处可核实的不一致。

| # | 现象 | 证据 |
|---|---|---|
| 1 | 触发短语列 3 段，`checklist` 有 4 条，漏「丢卡压卡理由核对」 | `_shared.json:1533` 原文 `"speaker-round": "当议会评审轮需要按程序点名、收卡与判定本轮结束"`；`speaker/index.json:71-75` 原文 `"category": "丢卡压卡理由核对"` |
| 2 | 触发短语列 3 组动作，`duty.action` 只有 2 类客体，缺「边界与失败场景」 | `_shared.json:1532` 原文 `"testcase-design": "当需要为 PRD、spec 设计并编写测试用例（testcase.md），或为 rule 出理解度题，或专门找出被忽视的边界与失败场景"`；`senior-sdet/index.json:37-44` 原文 `"objects": ["PRD", "spec", "rule 理解度题"]` |
| 3 | 「按程序」是悬空指代：卡内没有一处定义「程序」是什么 | `_shared.json:1533` 原文含 `按程序`；全卡检索 `程序` 仅出现在该句与 `landingSubject: "程序动作"` |

另有两个结构性事实：

- **共享词表实际全是单席专用**：`triggerPhrases` 7 条，逐条检索均只有 1 个席引用（`handoff`/`fact-baseline` → evidence-reader；`process-check`/`round-reconcile`/`delivery-check` → reviewer-audit；`testcase-design` → senior-sdet；`speaker-round` → speaker）。
- **两处输出同源，但可被绕过**：frontmatter 的 `description:` 与职责的「触发：」都来自 `descriptionOf(seat.description)`（`sections.ts:361` 原文 `const seatDesc = descriptionOf(M as never, shared as never)`、`sections.ts:483` 原文 `` `触发：${h.seatDesc}` ``；`render.ts:140-141` 原文 `seatDescription: () => opText('statementTextSeatRole', {`），且模型有显式单源声明 `duty.trigger.from: "seat.description"`（`reviewer-audit/index.json:43-46`）。绕开 `descriptionOf` 手写即可制造第二出口。

## 2 根因

1. **触发侧与执行侧混写**：触发短语里出现动作、步骤、方式，与 `duty.action` / `checklist` 重复，且没有同步机制。
2. **共享词表承载单席长句**：`triggerPhrases` 名为共享，实际 7 条全是单席私货，且允许整句，粒度失控。
3. **只有「标签」没有「结构」**：能力本应是五槽结构（情况/为谁/方式/做什么/程度），现在只有一个字符串。
4. **权限与义务/禁止是两套 id 空间**：`permissions.action.forbid` 指向 `shared.actions` 词表（`reviewer-audit/index.json:1113-1121` 原文 `"forbid": [`），`never[]` 指向 `criterion` 判据；两侧无外键，无法互校。

## 3 目标与非目标

### 3.1 目标

1. 触发侧只描述「什么情况下叫这个席」，由 `seat.triggers` 派生，不再手写长句。
2. 执行侧只描述「做什么、以什么方式、到什么程度」，落可解析字段。
3. 触发侧与执行侧各自单源；同一语义不出现两份载体。
4. 权限（能做什么）与义务（必须做）、禁止（不能做）可用外键互相校验。

### 3.2 非目标

- 不改渲染产物字节（除明确标注的文案批次）。
- 不引入外部 schema 库；不把业务语义塞进引擎。
- 不在本期实现「召回词自动派生」（列为后续项）。

## 4 核心模型：五槽公式

```
能力 = [ 情况1, 情况2, … ]，为 [ 谁1, 谁2, … ]，
       [ (以方式1) + 做事情1 + 程度1,
         (以方式2) + 做事情2 + 程度2, … ]
```

规则：

- **只有「做事情」必填**；情况、为谁、方式、程度皆可选。
- 省略某槽 = 该维度不设限；**每加一个槽只收窄，不放大**（单调）。
- 触发短语是该结构的**渲染结果**，不是独立数据。

三种现有短语正好是公式的不同填充深度：

| 型 | 已填槽 | 例子 | 适用范围 |
|---|---|---|---|
| 一 | 做什么 | `交接取证` | 最广 |
| 二 | 情况 + 为谁 + 多个做什么 | `testcase-design` | 收窄 |
| 三 | 情况 + 多个做什么 + 方式 | `speaker-round` | 最窄 |

## 5 现状字段映射与缺口

| 公式槽 | 现有字段 | 状态 |
|---|---|---|
| 情况 | `seat.triggers[].id` + `kind` | 有 |
| 为谁 | `duty.action.objects` | 有损：与「对什么」混用 |
| 方式 | 无字段，仅 `checklist`/`templates` 隐式 | 缺 |
| 做什么 | `duty.action.verb` | 有损：只能一个动词，不能多动作 |
| 程度 | `checkCriteria[].observable` 参数（如 `countGte value: 2`） | 有损：挂在判据，不挂动作 |

## 6 方案设计

### 6.1 触发器条目格式

`seat.triggers[]` 的条目统一为：

```json
{ "id": "process-check", "kind": "occasion" }
```

| 字段 | 必填 | 说明 |
|---|---|---|
| `id` | 是 | 判定只认它（`trigger:id`），同时是共享词表的键 |
| `kind` | 是 | `dispatch` / `need` / `occasion` / `moment` |
| `objects` | 否 | dispatch 的结构化客体（`reviewer-qa/index.json:11-18`） |
| `keywords` | 否 | 召回词（后续项，需引擎支持） |

约束：

- **条件词只来自共享表**：`_shared.json` 的 `triggerPhrases[id]`，单席也登记；不设 `triggers[].text`（§11 第 6 条已签字）。
- 词只能是小标签，不得含 `，` / `或` / `、` 串联的多动作，不得含方式/程度。
- 维度不挂触发器，挂席：`seat.dimension`（§6.10）。

### 6.2 共享词表规则

- **所有条件词一律登记 `_shared.json` 的 `triggerPhrases`**，引用几席都登记（单席也登记）；
- 不再按「引用 ≥ 2 才进共享表」分流，也不内联到 `triggers[].text`；
- 长句/多动作/含方式 → **任何位置都不放**，拆回 `capabilities[]` / `checklist`。

理由：词表是「条件词字典」，不是「复用池」。只有一份词源，同义不同词（`过程标准核对` vs `核对评审过程`）才有唯一的登记处可比对。原 `TRIGGER_SHARED_SINGLE_USE` 从红降为 warning（§7）。

现状：7 条全部单席，按新规则**留在共享表**，不迁出。

### 6.3 触发侧唯一出口

- `seat.description` 必须是节点树（`sentence` + 派生算子），不得裸字符串；
- frontmatter `description:` 与职责「触发：」都必须走 `descriptionOf`；
- `duty.trigger.from` 只允许白名单值（当前仅 `seat.description`），禁止自定义触发文案。

### 6.4 能力模型

新增 `capabilities[]`（或把 `duty.action` 扩为数组），每条对应公式一次填充：

```json
{
  "conditions": ["testcase-design"],
  "for": ["PRD", "spec"],
  "manner": { "ref": "template:testcase" },
  "verb": "设计并编写",
  "object": "测试用例",
  "degree": { "ref": "criteria:testcase.coverage" }
}
```

约束：

- 只有 `verb` + `object`（做事情）必填；
- `conditions` 引用 `seat.triggers[].id`；
- `for`（为谁）与 `object`（对什么）分开；
- `manner` / `degree` 必须是**可解析引用**，不得写「按程序」这类悬空词。

### 6.5 方式与程度的可解析性

| 槽 | 合法填法 | 非法示例 |
|---|---|---|
| 方式 | `ref: checklist` / `ref: template:<id>` / `ref: criteria:<id>`，或结构化步骤数组 | `按程序` |
| 程度 | `ref: criteria:<id>`（参数如 `countGte value: 2`） | `至少两个` |

YAML frontmatter **不支持文件引用**：frontmatter 仅有 `name/description/tools` 三字段（`reviewer-audit/index.json:1164-1178`），无 ref 语义。因此方式/程度不写进 frontmatter，留在正文。

### 6.6 权限 ↔ 义务/禁止闭合

- 给 `must[]` / `never[]` 的规则加 `action` 外键，指向 `permissions.action.allow/forbid` 的 id；
- 双向闭合：每个 `forbid` 有对应 `never` 规则，每条带 `action` 的 `never` 也在 `forbid` 里；
- `allow ∩ forbid = ∅`。

### 6.7 转化关系：谁派生谁、在哪转化、什么时候

两张表不是嵌套，是**外键关系**；转化全部是静态的。

#### 6.7.1 表关系

| 表 | 唯一源 | 内容 |
|---|---|---|
| `seat.triggers[]` | 情况 | `id` / `kind` / `objects` |
| `seat.capabilities[]` | 动作 | `conditions[]` / `for[]` / `manner` / `verb` / `object` / `degree` |

`capability.conditions[]` 指向 `triggers[].id`，多对多：一个条件可挂多条能力，一条能力可挂多个条件。所以**不能把动作嵌进 trigger**，否则同一动作在多条件下要抄多份。

#### 6.7.2 三种转化（都不调 LLM、不按请求拼）

| 转化 | 时机 | 输入 → 输出 | 落点 |
|---|---|---|---|
| T1 迁移 | 一次性（P0/P1） | 旧 `triggerPhrases` + `duty.action` → `capabilities[]`（条件词留在共享表） | 迁移脚本 / 手工改模型 |
| T2 渲染 | 每次 `generate` | 模型 → 产物文本 | `expandModel` → `renderModelFrom` → `descriptionOf` / 新 `capabilityList` 算子 |
| T3 校验 | 每次 `check` / `gate` | 模型 → findings | `check-doc-nodes` / `check-model-values` / 新增门 |

#### 6.7.3 T2 算法（伪代码）

```
triggers = indexById(seat.triggers)
for cap of seat.capabilities ?? []:
  conds = cap.conditions.map(id => triggers[id] ?? DANGLING(id))
  // 外键解析失败 → CAPABILITY_CONDITION_DANGLING，不静默跳过

// 触发侧：只由 triggers 派生（标签查共享表），不读 capabilities
description = join(uniq(triggers.map(t => label(t.id))), '、')

// 执行侧：只由 capabilities 派生，不读 triggers.text
capText = capabilities.map(renderCapability).join('；')
```

规则：

- 触发侧与执行侧**互不读取对方文本**，只通过 id 解析条件，所以不会出现「两处同句、一处改一处不改」；
- 缺 `capabilities` 时，触发侧照常渲染，执行侧为空（不报错）；
- 能力为空但 `checklist` 非空的席（如 speaker），动作完全由清单承载。

#### 6.7.4 落点（现状 → 目标）

| 环节 | 现状 | 目标 |
|---|---|---|
| 共享层合并 | `infra/load.ts` `expandModel` | 不变 |
| 触发侧出句 | `sections.ts:483` + `render.ts:140-141` → `descriptionOf` | 不变，保持唯一出口 |
| 执行侧出句 | `sections.ts:481-488` 手拼 `statementTextSequence` | 改为 `capabilityList` 算子读 `capabilities[]` |
| 校验 | `check-doc-nodes` / `check-model-values` | 增加外键与闭合门（§7） |

#### 6.7.5 与 checklist 的分工（避免双写）

| 动作形态 | 放哪 |
|---|---|
| 有顺序、有步骤、逐步判定 | `checklist.items`（现状保留） |
| 离散能力，一条一条独立 | `capabilities[]` |

同一动作**只能二选一**，不允许「能力表写一遍、清单再写一遍」。

#### 6.7.6 T1 迁移示例

旧：

```
_shared.json: "speaker-round": "当议会评审轮需要按程序点名、收卡与判定本轮结束"
speaker/index.json: triggers = [{ "id": "speaker-round", "kind": "dispatch" }]
```

新：

```
_shared.json:      "speaker-round": "一轮议会评审"          // 条件词留在共享表
speaker/index.json: triggers = [{ "id": "speaker-round", "kind": "dispatch" }]
                    capabilities = []        // 动作是有序程序，留在 checklist
```

### 6.8 两源合并方案（共享表 / `capabilities` 词）

#### 6.8.1 两个源与顺序

| 源 | 取什么 | 遍历顺序 |
|---|---|---|
| S1 `_shared.json` 共享表 | `triggerPhrases[id]` | 按 `seat.triggers` 顺序 |
| S2 `seat.capabilities[]` | `for[]` + `object` | 按 `capabilities` 顺序，`for` 在前、`object` 在后 |

硬规则：

- 条件词在前、动作词在后；
- 同一个词只保留**首次出现**；
- 条件词只有 S1 一个源（`triggers[].text` 已取消），不存在两处争同一 id。

#### 6.8.2 合并伪代码

```
normalize(w) = trim(w) 且把连续空白压成一个空格

triggerWords(seat, shared):
  words = []
  seen  = {}            // normalize 后的词 → 首次出现位置
  findings = []

  add(w):
    k = normalize(w)
    if k == "": return
    if k in seen:
      findings.push(TRIGGER_WORD_DUP: w)     // 展示层仍只留一份
      return
    seen[k] = true
    words.push(trim(w))

  // 1) 条件词：按 seat.triggers 顺序，只查共享表
  for t in seat.triggers (按数组顺序):
    label = shared.triggerPhrases[t.id]
    if label == "":
      findings.push(TRIGGER_LABEL_MISSING: t.id)
      continue
    add(label)

  // 2) 动作召回词：按 capabilities 顺序，for 在前、object 在后
  for cap in seat.capabilities ?? [] (按数组顺序):
    for w in (cap.for ?? []) + [cap.object] (非空):
      add(w)

  return { words, findings }

description = triggerWords(...).words.join('、')
```

#### 6.8.3 不变量

1. **输出确定**：条件词按 `triggers` 顺序、动作词按 `capabilities` 顺序，同一模型每次生成字节一致。
2. **展示去重**：`seen` 只保证「不重复显示」，不代表数据层允许重复。
3. **数据层重复另判**：`TRIGGER_WORD_DUP` 在数据层报红，不因展示去重而放过。
4. **两源全空**：返回空数组，`description` 不渲染该行，同时报 `TRIGGER_LABEL_MISSING`（每个缺标签的 trigger 一条）。
5. **不截断**：词多时不静默丢弃；长度超阈值另由门告警（不删词）。

#### 6.8.4 输出示例

reviewer-audit：

- S1（3 个 triggers）：`过程标准核对`、`轮际对账`、`交付审计`
- S2（capabilities 的 `for`/`object`）：`评审过程`、`交付物`
- 合并结果：`过程标准核对、轮际对账、交付审计、评审过程、交付物`

speaker：

- S1：`一轮议会评审`
- S2：空
- 合并结果：`一轮议会评审`

#### 6.8.5 归一化的边界

- 只做 `trim` + 空白压缩；不做同义词、简繁、大小写归并（`PRD` 这类缩写保持原样）。
- 「同义不同词」（如 `过程标准核对` vs `核对评审过程`）机器判不了，不假装能兜住：靠「条件词必须取自共享表」这条硬约束（§11 第 6 条已签字）把候选收在一处，再由评审裁决。

### 6.9 TypeScript 类型与运行期校验

新增 `src/docgen/models/agents/types/capability.ts`，从 `types/index.ts` 再导出：

```ts
export type TriggerKind = 'dispatch' | 'need' | 'occasion' | 'moment'

export interface Trigger {
  id: string
  kind: TriggerKind
  objects?: string[]
  keywords?: string[]
}

export type MannerRefId = 'checklist' | `template:${string}` | `criteria:${string}`
export type MannerSpec = { ref: MannerRefId } | { steps: string[] }
export type DegreeSpec = { ref: `criteria:${string}` }

export interface Capability {
  conditions: string[]
  for?: string[]
  manner?: MannerSpec
  verb: string
  object: string
  degree?: DegreeSpec
}

export interface CapabilitySet {
  /** 席的维度（§6.10）：键指向 `shared.dimensions`；一席多维度时用 `dimensions` */
  dimension?: string
  dimensions?: string[]
  triggers: Trigger[]
  capabilities?: Capability[]
}

export interface TriggerWords {
  words: string[]
  findings: string[]
}

export function triggerWords(
  seat: CapabilitySet,
  shared: { triggerPhrases?: Record<string, string> },
): TriggerWords

export function checkCapabilities(seat: CapabilitySet): string[]
```

规则：

- 类型只表达形状；模型是 JSON，落盘后仍须 `checkCapabilities` 运行期校验（与 `base.ts` 的 `VALUE_CHECKS` 同口径）。
- `MannerRefId` 用模板字面量类型约束前缀：`template:` / `criteria:` 必须带 id；`'checklist'` 是唯一直引用。
- `Capability.conditions` 非空数组；`verb` / `object` 非空字符串。
- `triggerWords().findings` 直接产出 §7 的码（`TRIGGER_WORD_DUP` / `TRIGGER_LABEL_MISSING`），渲染与门共用一份判定，不另建第二套。
- 受 P5 约束：不引入 `any` / `as unknown as`；`Record<string, string>` 允许（不含 `unknown`）。

落点：

| 文件 | 内容 |
|---|---|
| `src/docgen/models/agents/types/capability.ts` | 上述类型 + `triggerWords` / `checkCapabilities` |
| `src/docgen/models/agents/types/index.ts` | re-export |
| `src/docgen/models/agents/types/base.ts` | `VALUE_CHECKS` 增加 `Capability` / `MannerSpec` / `DegreeSpec` |
| `src/docgen/models/agents/render/sections.ts` | 用 `triggerWords()` 出触发句，替换手拼 |

### 6.10 dimension（维度）命名与归属

#### 6.10.1 背景：`perspectives` 表混了两类词

`_shared.json:1511-1521` 的 11 条，把「主体」和「维度」混在同一层：

| 类型 | 例子 | 代入「<席> 从 <X> 维度」 |
|---|---|---|
| 真维度 | `cost-benefit` → 成本与收益 | 「精算 从 成本与收益 维度」通顺 |
| 角色复述 | `ai-engineering` → AI 工程 | 「AI 从 AI 工程 维度」同义反复 |
| 角色复述 | `product` / `interaction` / `ui` / `frontend` / `backend` / `reader` / `qa` / `ops` | 同上，基本是角色名换说法 |

另有术语问题：「视角」同时能指「谁在看」和「看什么」。英文 `perspective` 同样有这个歧义。

#### 6.10.2 术语约定

| 中文 | 英文 | 指什么 | 是否作字段名 |
|---|---|---|---|
| 主体 | subject / seat | 谁在看（精算师） | 是（`seat`） |
| 维度 | dimension | 看什么方面（成本与收益） | 是（`dimension`） |
| 视角 | perspective | 主体 × 维度的结果 | **否**，仅自然语言描述 |

#### 6.10.3 解法原因

1. 视角是「主体 × 维度」的结果，不是配置项；拿它作字段名，会把「谁在看」和「看什么」混为一谈。
2. 维度必须是具体分析面向，不能是角色复述；否则句子空洞，且无法机判是否合格。
3. 当前 11 个维度与 11 个席 1:1、无跨席复用，共享表只是角色名的第二份写法 → 应收敛。

#### 6.10.4 技术方案

| 项 | 现状 | 目标 |
|---|---|---|
| 字段 | `triggers[].perspective` | `seat.dimension`（预留 `seat.dimensions: string[]` 支持一席多维度） |
| 词表 | `perspectives` | `dimensions`，值去掉「视角」后缀 |
| 渲染 | `做<X>视角评审` | `做<dimension>评审`（`dispatchReview` 模板） |
| 归属 | 挂在触发器上 | 挂在席上（维度属于主体） |
| 判据路径 | `judgedBy: ['trigger:perspective']` | `judgedBy: ['seat:dimension']` |

建议的维度词（维度型，非角色复述）：

| 席 | 建议 dimension |
|---|---|
| 精算 reviewer-actuary | 成本与收益 |
| 安全 reviewer-security | 安全风险 |
| AI reviewer-ai | 模型行为与提示质量 |
| 产品 reviewer-product | 需求覆盖与用户价值 |
| 交互 reviewer-interaction | 交互路径与反馈 |
| UI reviewer-ui | 视觉一致性 |
| 前端 reviewer-frontend | 渲染性能与可维护性 |
| 后端 reviewer-backend | 接口契约与数据一致性 |
| 读者 reviewer-reader | 可读性与信息密度 |
| 测试 reviewer-qa | 可测性与覆盖 |
| 运维 reviewer-ops | 部署与可运维性 |

#### 6.10.5 判例（一正一反）

- 正例：精算席 `display: "精算"` + `dimension: "cost-benefit"` → 「精算 从 成本与收益 维度」通顺，过。
- 反例：AI 席 `display: "AI"` + `dimension: "ai-engineering"` → 归一化后「AI 工程」= 角色名 + 通用后缀「工程」，`DIMENSION_TAUTOLOGY` 红。
- 边界：`安全` + `安全风险`、`交互` + `交互路径与反馈` 不红（后缀不是通用词，是实质限定）。

#### 6.10.6 影响

- 11 席的 `description` 与职责触发句全变（例：「AI 工程视角评审」→「模型行为与提示质量评审」）；
- 属**文案 + 字段重命名批**：`_baseline.json`、`output-hash.txt` 需更新；
- 不能混进零 diff 的类型改造批次。

## 7 判据与门

| 码 | 判据 |
|---|---|
| `DESCRIPTION_SINGLE_SOURCE` | `duty.trigger.from` 不在白名单，或存在自定义触发文案 → 红 |
| `DESCRIPTION_DERIVED` | `seat.description` 非节点树 / 含裸字符串 → 红 |
| `TRIGGER_LABEL_ENUM` | 共享表标签含 `，`/`或`/`、` 串多动作，或复述 `checklist.category` → 红 |
| `TRIGGER_SHARED_SINGLE_USE` | 共享表条目引用席数 < 2 → **warning**（词表是字典，不是复用池） |
| `TRIGGER_LABEL_MISSING` | trigger 的 id 在共享表无登记 → 红 |
| `DIMENSION_TAUTOLOGY` | `dimension` 归一化后等于 `seat.display`，或等于角色名 + 通用后缀（`视角`/`角度`/`工程`/`实现`/`层面`）→ 红（不收「包含」，否则「安全风险」「交互路径与反馈」被误伤） |
| `DIMENSION_MISSING` | `seat.description` 引用 `seat.dimension`（`dispatchReview`）但席未声明 → 红 |
| `DIMENSION_UNREGISTERED` | `seat.dimension` 不在 `shared.dimensions` → 红 |
| `TRIGGER_WORD_DUP` | 同一词（normalize 后）跨条件词/动作召回词出现 → 红 |
| `ALLOW_FORBID_CONFLICT` | `allow ∩ forbid ≠ ∅` → 红 |
| `FORBID_NEVER_CLOSURE` | `forbid` 与带 `action` 的 `never` 不双向闭合 → 红 |
| `MANNER_UNRESOLVED` | 方式写「按 X」但 X 不可解析 → 红 |
| `DEGREE_UNRESOLVED` | 程度无法对应到某条 `criterion` 参数 → 红 |
| `CAPABILITY_CONDITION_DANGLING` | `capabilities[].conditions[]` 指向不存在的 `triggers[].id` → 红 |
| `CAPABILITY_CHECKLIST_DUP` | 同一动作同时出现在 `capabilities[]` 与 `checklist.items`（按 `verb`+`object` 判）→ 红 |

## 8 迁移分片

| 片 | 动作 | 产物影响 |
|---|---|---|
| P0 | 词源统一：7 条标签留在共享表；取消 `triggers[].text` 分支（四个算子不再读 `x.text`），`TRIGGER_SHARED_SINGLE_USE` 降 warning | **零 diff**（现无席使用 `text`，文本不变） |
| P1 | 改写两条长句：`speaker-round` → `一轮议会评审`；`testcase-design` → `测试设计`；动作回 `duty.action` | speaker / senior-sdet 产物变，需 hash 与 `_baseline` 更新 |
| P2 | 引入 `capabilities[]` + `manner`/`degree` 外键 | 引擎改动，需补算子与夹具 |
| P3 | 权限闭合（`action` 外键 + 两条门） | 数据补外键，产物不变 |
| P4 | 维度改名：`triggers[].perspective` → `seat.dimension`、`perspectives` → `dimensions`、词去「视角」后缀、补 `DIMENSION_TAUTOLOGY` / `DIMENSION_MISSING` / `DIMENSION_UNREGISTERED` | 11 席文案变，需 hash 与 `_baseline` 更新 |
| P5 | 召回词派生（从 `checklist.category` 生成 `keywords`） | 引擎改动，可后置 |

每片验收：`npm run typecheck`、`npm run check`、19 份产物 hash 比对（P0 零 diff；P1 只变两席；P4 变 11 席评审句）。

## 9 产物与基线影响

- P0 不产生 hash 变化；`_baseline.json` 不含短语文本（`speaker/_baseline.json:10-18` 仅快照 `triggers` 的 `id`/`kind`），故 P0 不需 `baseline:update`。
- P1/P2/P4 会改产物：需更新 `docs/reports/baseline/output-hash.txt` 对应行，并在 gate-record 记基线变更。
- 回滚按片：每片一条 commit，`git revert` 即回。

## 10 风险

| 风险 | 处置 |
|---|---|
| 把「为谁」与「对什么」混为一谈，导致能力表语义错 | P2 前先冻结两字段命名与判例 |
| 门过严导致存量全红 | 门分两档：先 warning 跑一轮，再转阻断 |
| 方式/程度引用目标缺失 | `MANNER_UNRESOLVED` / `DEGREE_UNRESOLVED` 在 P2 同批落地 |
| 共享表清空后未来复用不便 | 复用出现时再迁回；引用计数门自动提示 |

## 11 待决与建议（待签字）

> 签字状态：**第 6、7 条已签字（2026-12-03），§6.1 / §6.2 / §6.8 / §6.9 / §7 / §8 已按签字同步**；第 1–5 条待签，正文暂按现写法。

| # | 问题 | 建议 | 理由 | 需同步 |
|---|---|---|---|---|
| 1 | `for`（为谁）是否独立 | **新增独立 `for`**；`objects` 迁为 `for`；`object` 单独放「对什么」 | 「为谁」与「对什么」是两槽，现在 `objects: ["PRD","spec"]` 只表达了「为谁」，`测试用例` 无处落 | §6.4；P2 数据迁移 |
| 2 | `capabilities[]` 是否替换 `duty.action` | **替换，分两版**：v1 并存（`capabilities` 优先、`duty.action` fallback + 告警），v2 删除 | 长期并存必双源漂移；一次性删除风险大 | §6.4；门先 warning 后转红 |
| 3 | `keywords` 是否必要 | **暂不新增字段**；召回词先由 `capabilities` 的 `for`/`object` 派生，确有缺口再加并纳入同词表排重 | 少一个可手写字段就少一个漂移源；§6.8 合并已能覆盖 | §6.1、§6.8 |
| 4 | 是否禁 `sections.duty` 自定义触发文案 | **禁止**：`sections.duty` 只允许排版，不得产触发文案 | 保证 `descriptionOf` 唯一出口 | §6.3；门 `DESCRIPTION_SINGLE_SOURCE` |
| 5 | `capabilities` 与 `checklist` 边界 | 判据 = **有序/逐步判定 → `checklist`；离散可穷举 → `capabilities`**；同一动作只许一处 | speaker 点名/收卡/判结束（有序）留清单；senior-sdet 写用例/出题/找边界（离散）进能力表 | §6.7.5；门 `CAPABILITY_CHECKLIST_DUP` |
| 6 | 同义不同词怎么防 | **条件词统一登记 `triggerPhrases`（单席也登记），取消 `triggers[].text`**；`TRIGGER_SHARED_SINGLE_USE` 从红降为 warning | 词表应是「条件词字典」而非「共享才放」；只有一份词源，同义漂移才可控 | §6.1、§6.2、§6.8，需较大修订 |
| 7 | `perspective` 命名与归属 | **`perspective` → `seat.dimension`，`perspectives` → `dimensions`，值去「视角」后缀；`dimension` 必须是维度、不得等于角色；加 `DIMENSION_TAUTOLOGY` / `DIMENSION_MISSING`** | 「AI 从 AI 工程维度」是同义反复；「视角」与 `perspective` 都歧义 | §6.10、§7；11 席产物文案全变 |

第 6、7 条已落地到正文：第 6 条把 §6.2 的「引用 ≥ 2 才进共享表、否则内联」改为「所有条件词都在共享表」，删掉 `triggers[].text`；第 7 条把 `perspective` 改名 `dimension` 并上移到席级，维度值从「角色+视角」改成维度词。合并算法据此简化为：

```
条件词 = 查表(triggers[].id)      // 只从共享表取
动作词 = capabilities 的 for/object
description = uniq(条件词 + 动作词).join('、')
```

签字顺序：6/7（词源与命名）已签；接着定 1/3（决定字段），最后 2/4/5（决定替换节奏与边界）。

## 12 证据索引

| 路径:行 | 原文（子串） |
|---|---|
| `data/docgen/models/agents/jsons/_shared.json:1532` | `"testcase-design": "当需要为 PRD、spec 设计并编写测试用例` |
| `data/docgen/models/agents/jsons/_shared.json:1533` | `"speaker-round": "当议会评审轮需要按程序点名、收卡与判定本轮结束"` |
| `data/docgen/models/agents/jsons/speaker/index.json:71-75` | `"category": "丢卡压卡理由核对"` |
| `data/docgen/models/agents/jsons/senior-sdet/index.json:37-44` | `"objects": [` |
| `src/docgen/models/agents/render/sections.ts:361` | `const seatDesc = descriptionOf(M as never, shared as never)` |
| `src/docgen/models/agents/render/sections.ts:483` | `` `触发：${h.seatDesc}`, `` |
| `src/docgen/infra/render.ts:140-141` | `seatDescription: () => opText('statementTextSeatRole', {` |
| `src/docgen/models/shared/operators.ts:1070` | `const phrases = ts.map((x) => String(x.text || ctx.label('triggerPhrases', String(x.id))))` |
| `src/docgen/models/agents/types/base.ts:29-32` | `const el = ['objects', 'perspective', 'scope', 'action', 'timing', 'schedule'].some((k) => k in o)` |
| `data/docgen/models/agents/jsons/reviewer-audit/index.json:1113-1121` | `"forbid": [` |
| `data/docgen/models/agents/jsons/reviewer-audit/index.json:1164-1178` | `"fields": [` |
