# 模型与渲染统一：背景、方案与实施（v5）

> 状态：研究记录 v5（2026-11-30）。只记录背景、方案、实施与拍板结果；逐行现状审计不放在正文，关键事实的出处集中在附录。
> 适用范围：`d:\Seed\retro-skills` 的 rule 与 agent。skill 作为第三类产物（kind、模型、渲染器）暂不纳入；但现有建模技能的正文、reference 与脚本本轮要改（见 §3.9、§4.1）。
> 怎么读：想先知道「为什么要做」，看第一章；想知道「具体怎么改」，看第三章；想知道「先做什么、怎么验收」，看第四章。

## 一、背景：为什么现在要统一

### 1.1 三个消费者

仓库里已经有 rule 和 agent 两类产物，它们最终都交给 AI 阅读和执行。skill 是第三个消费者，迟早要进来。

先分清两件事：本轮要改的是「现有建模技能的内容与脚本」，不是新增 skill 这类产物。两件事都叫 skill，但工作量完全不同。

问题是：**每多一个消费者，如果没有统一标准，它就会照着最方便的那一侧抄。** 抄一次，就多一套方言；抄两次，后面统一成本翻倍。

所以现在是最便宜的时机：第三个消费者还没进来，标准还来得及定。

### 1.2 五个具体问题

**问题一：同一件事有两套说法。**

- 表现：rule 和 agent 各有一套算子表、一套模型字段、一套渲染路径。
- 后果：改一处忘另一处；同一语义在两个域叫不同名字。
- 根因：两条迭代线不同步；上一轮只合并了流水线，没有合并判据语义。

**问题二：模型写了，渲染器不读。**

- 表现：模型里有字段、有模板、有条件，但最终文字由渲染器另写一份。
- 后果：改模型不生效，「模型是唯一源」变成口号。
- 根因：没有单一注册契约；模型、渲染器、校验器各自演进。

**问题三：句子骨架焊在渲染器里。**

- 表现：模型只能填名词和数字，连接词和整句由代码拼接。
- 后果：新场景只有两条路——把整句塞进模型（散文），或者改渲染器（违反不改引擎）。
- 根因：没有句式层；连接词既不在模型，也不在算子。

**问题四：定义只是脚注。**

- 表现：术语解释挂在某条义务下，没有 id、不能引用、不能校验。
- 后果：同一个词在不同文档各写一遍，慢慢漂移。
- 根因：定义不是节点，没有检索和校验机制。

**问题五：靠人维护。**

- 表现：索引、清单、技能里的判据靠人同步，手写清单和复制粘贴很常见。
- 后果：数据落后、各边不一致，而且没人知道什么时候开始不一致。
- 根因：缺少「源 → 生成物」的自动化和「同一语义只有一份」的机检。

### 1.3 一句话根因

**不是某个人写错了，是两套流程各自演化，且缺少机检兜底。** 所以解法重点不是改文案，而是补机制。

## 二、目标：什么算统一

### 2.1 三层判断

| 层 | 是否统一 | 判据 |
|---|---|---|
| 装配机制 | 统一 | 同一份 kind 契约：类型注册、段序、段函数、Block 输出、基线、产物 |
| 判据语义 | 统一 | 触发、判据、判定方式、抽检、落点、定义，用一张映射表收口 |
| 文档骨架与领域字段 | 不统一 | rule 是判据文档，agent 是角色卡；硬合会造出「万能模型」 |

一句话：**统一底盘和发动机，不焊车厢。**

### 2.2 四条总原则

1. **同类型，同模型，同渲染器。** 同一语义只允许一个类型定义、一个渲染实现。
2. **单一来源。** 一个定义只存一处；其他位置只放引用，不放副本。
3. **机检代替自觉。** 能编译报错就不靠人记；能脚本比对就不靠人同步。
4. **先不改输出，再改输出。** 结构改造优先做零输出的部分；会改文字的和基线重签同批。

### 2.3 结论总表

| # | 结论 | 一句话 |
|---|---|---|
| D1 | 三层判断 | 装配机制合；判据语义合；文档骨架与领域字段不合 |
| D2 | 类型按家族管 | 模型 / 节点 / 算子 / 布局各有一个基类型，位置只接受对应家族 |
| D3 | 基类与派生 | 一个基类覆盖多数场景；派生只加特有；不改基类签名；不轻易加新类 |
| D4 | 冗余分三类 | 真重复删或派生；同名异义不合；手抄视图改派生 |
| D5 | 键与散文 | 未知键必须报错；散文按值形态判；整句即红 |
| D6 | 定义是结构体 | 单源存储、模型只存 id、渲染 inline；四条门 + 循环与深度 |
| D7 | 翻译是编译 | 固定管线、规则清单、澄清触发、零追问门、翻译账 |
| D8 | 注册与索引 | 源唯一、索引生成、一个引擎多适配器、一个命令、门禁查源 |
| D9 | 技能沉淀 | 一类内容一个来源；只指不抄；复制检测、悬空指针、术语登记 |
| D10 | skill 范围 | 新 skill kind 本轮不做；现有技能正文与脚本本轮要改（批 1–3） |
| D11 | 技能脚本 | 只做适配器或校验器；不得带第二套引擎 |
| D12 | 算子签名统一 | 一个 Operator 接口：mode、params、judge、label、cases；入参用 Input 联合，出参用 Verdict |
| D13 | 字段去散文化 | 句子与模板字段改成结构节点或引用；只留纯名词、枚举、id |
| D14 | 名词判据 | 五条判据 + 机检；变量名与定义术语同一标准 |

> 提醒：D10 的「不做」只指新 skill kind。现有 `modeling-conventions`、`rule-modeling`、`agent-modeling` 三个技能的正文、reference 与脚本，是本轮要做的事，见 §3.9 和 §4.1 的技能内容轨。

## 三、方案

### 3.1 类型：家族、基类、强类型、冗余

**家族。** 每个位置只接受对应家族的类型：

| 家族 | 基类型 | 出现位置 | 硬约束 |
|---|---|---|---|
| 模型 | `DocModel` | `kind.types` | 共同基接口；注册携带 `fields` / `validate`；`validate` 返回形状统一 |
| 节点 | `Node` | `when` / `assert` / `observable` / `definitions` | 每个节点带判别字段；位置用联合类型 |
| 算子 | `Operator` | 算子注册表 | id 是字面量联合；声明 `mode`；executable 必须有 judge |
| 布局 | `Block` | 段返回值 | 段只许返回 `Block[]`；禁止 `raw` 作为长期出口 |

**基类与派生。** 一个基类型覆盖多数场景；派生只加特有字段与方法，不得改基类签名。新类型只在「完全新场景」才准加，三问都「是」才加：新场景？基类型表达不了？现有派生覆盖不了？

**强类型四件套。** 光有 `extends` 不够，TS 是结构类型，形状像就能混进去。要四件一起上：

1. 判别字段：每个家族带字面量 `kind`。
2. 位置用联合：`assert: AssertNode[]`、`observable: ObservableNode[]`、`sections: (...) => Block[]`。
3. 注册表穷尽：`Record<OpId, Operator>`；新增算子必须先扩 `OpId`。
4. 运行时镜像：JSON 来自磁盘，校验器查同一张表；未知键、未知算子、未知节点直接报错。

**冗余三分类。** 不是所有重复都该删：

| 类别 | 判据 | 动作 |
|---|---|---|
| 真重复 | 同一语义两处定义、行为可替代 | 删一处，或改成派生 |
| 同名异义 | 字段名相同、语义不同 | 不许合；改名或加命名空间 |
| 手抄视图 | 渲染器只读字段子集，但手抄了一份 | 从源类型派生，并断言视图字段是源类型子集 |

### 3.2 键与散文

- **未知键一律报错**：rule 与 agent 同一标准。
- **值形态白名单**：字符串只允许纯名词、枚举或数字、正则或命令、定义引用、布局字段。
- **整句即红**：散文检查不按「键名」判，按「值形态」判。
- **覆盖面**：所有建模域都过同一检查；skill 纳入时自动继承。

### 3.3 句式层

句子拆成节点：主语 + 连接词 + 宾语。

- 连接词是受控枚举，不是自由字符串。
- 渲染器只做「结构 → 文字」，不拥有业务句子。
- 模型里不再允许整句模板；新场景靠结构组合，不靠改渲染器。

这样解决「完形填空」：模型不再只填槽，连接词也不用焊在代码里。

### 3.4 定义

- **定义是结构体**，不是一句话；受名词原则约束：带修饰的名词必须继续定义。
- **单源存储**：一个定义只存一处，给稳定 id；按命名空间分文件，不做巨型单文件。
- **模型只存 id**：`"definitions": ["common.goodperson"]`，不复制文本。
- **渲染 inline**：解析 id，把定义正文展开到每篇产物的「定义」区；链接只做人的导航。
- **提升规则**：默认文内定义；第二个消费者真的要用时才提升到共享命名空间，并把原处改成引用。
- **四条门**：悬空引用、孤儿定义、重复 id、索引过期。
- **终止**：循环检测 + 深度上限；超限报错。

### 3.5 算子

**现状差异。** rule 的算子有判定实现、出参是布尔；agent 的算子只有文案、出参是字符串。两者签名不同，不能直接合并。

**目标签名。**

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
```

规则：

- executable 必须有 judge 与正反判例。
- manual 必须给四件：`prompt`（看什么）、`passWhen`、`failWhen`、`evidence`。
- 参数按算子声明，不用一个带全部可选键的大接口。
- 入参用 Input 联合，不用 unknown；出参统一 Verdict，保留 actual / expected 供审计。
- 命名统一：`ofRef` 与 `field` 收成 `subject`。

**缺口矩阵。**

| 家族 | 现有 | 缺（P0） | 缺（P1） |
|---|---|---|---|
| 相等与枚举 | eq、fieldsEq、fieldNeq、fieldTrue、fieldEnumIn、fieldNotIn | neq、inSet、notInSet、between | approx |
| 字符串 | containsAny、notContains、startsWithAny、matches、notMatches、textMatches | endsWithAny | lengthGte、lengthLte、emptyAfterTrim |
| 集合与计数 | includesAll、includesAny、setSubset、coversAll、countEq、countLte、countGte、distinctGte | unique、exactlyOne | disjoint、countBetween、distinctEq |
| 存在与结构 | nonEmpty、empty、fieldNonEmpty、fieldEmpty、allExist、fieldMissing | sectionExists、blockExists | tableColumnCount、headingLevel |
| 引用与定义 | refExists | refResolvable、noCycle、depthLte、orphanRef | refKindMatches |
| 时序 | 无 | before、after、sameRound | withinWindow、orderedBy |
| 跨字段 | fieldsEq、fieldNeq、eachCarries、eachHas、whenEq、whenEmpty | fieldImplies | fieldSetEquals |
| 文件与路径 | probe 的 file / glob 只能取证 | pathExists、pathMatches | globCountGte、fileContains |
| 逻辑 | anyOf、allOf、oneOf、not、unless | 无 | iff、onlyIf |
| 命令与权限 | notForbiddenCommand | 无 | commandInAllowlist |

**准入。** 补算子五件齐：judge、label、正反判例、mode、owner；缺一件不许注册。

**迁移。** 先换签名、保留现有 label 文字（输出不变）；再给 agent 的 label-only 算子补 judge 或改成 manual；再补 P0 算子；最后删未知兜底。

### 3.6 字段去散文

判据：值形态白名单。整句、句子模板、自由说明都算散文。

| 字段 | 现形态 | 类型化目标 |
|---|---|---|
| `residual.objectivePath` | 整句 | `residual.objective: { kind, target, reason? }` |
| `seat.description.template` | 带占位符的句子 | `description.parts` + `joiner`，由句式层拼 |
| `noteTemplate` | 带占位符的句子 | 由句式层生成；模型不再存整句 |
| `boundary.literal.text` | 整句 | 只留 `policy`；`literal` 退役 |
| `applicabilityPrompt` | 短语 | 术语引用或定义 id |
| `predicates.ok` 与 `bad` | 短语 | clause 节点或 clause id |
| `refs` | 字符串数组 | `definitions` 引用 id |
| `landing` | 字符串 | `{ kind, target }` |
| `scope` | 字符串 | 枚举或命名空间 |

保留（不算散文）：`title`、`label`、`term` 这类短名词，但要有长度上限和「只许名词」判据。

`literal` 与整句模板一次性退役，不留迁移垫片；旧值只允许去 git 历史里查。

### 3.7 白话 → 模型：翻译协议

**管线。**

| 步 | 做什么 | 出口 |
|---|---|---|
| 1 定范围 | 产出哪种产物、管什么场景 | 目标类型与触发场景 |
| 2 切句 | 一句一个主语、一个判断 | 逻辑词不留在句子里 |
| 3 分类 | 每句归到节点家族：定义 / 条件 / 义务 / 禁止 / 取证 / 落点 / 布局 | 没有「其他」 |
| 4 绑定 | 主语→变量或引用；谓语→注册算子；宾语→字面量 / 枚举 / 引用 | 每个槽有值，或标「待澄清」 |
| 5 组合 | `anyOf` / `allOf` / `not` / `unless` | 没有逻辑残留在字符串里 |
| 6 回译 | 渲染回 markdown，逐句对照原文 | 不一致就改模型，不改渲染器 |

**规则清单。**

| # | 规则 | 违反的表现 |
|---|---|---|
| R1 | 不新增算子、字段、类型；注册表没有就停下提问 | 自己发明一个算子 |
| R2 | 一句一判据；逻辑词必须变成组合节点 | 把「并且 / 除非」留在字符串里 |
| R3 | 名词带修饰必须定义或引用；变量名只能是纯名词 | 变量叫「好学生」却没有定义 |
| R4 | 不确定就问：一个槽有两个以上合理解释时，列选项等确认 | 猜一个先写着 |
| R5 | 不许省略：条件、例外、时序都要有对应节点 | 把「除非」漏掉 |
| R6 | 必须可回译：渲染回来要和原文逐句对得上 | 回译后意思变了 |
| R7 | 每次翻译留账：原句 → 节点路径 → 算子 → 参数 → 状态 | 只有产物，没有过程 |
| R8 | 零散文：字符串只能是纯名词 / 枚举 / 数字 / 正则 / 命令 / 定义引用 | 任何整句 |

**必须澄清的触发条件。** 一个槽有多个候选算子；范围不明；判定方式缺；阈值或枚举缺；两条句子冲突；名词带修饰但没定义。

问法固定：原句 + 候选解释（两三个）+ 每种解释对应的节点 + 影响范围 + 默认建议。用户选完，进翻译账；可复用的同时进定义库。

**零追问门。** 还有「待澄清」没关，产物不许出。

**翻译账。** 字段：`source`、`nodePath`、`operator`、`params`、`status`（已绑定 / 已澄清 / 已定义 / 待澄清）。它同时是评审材料和回归样本。

**例子。**

原文：「结论必须带出处，除非用户明确要求不查。」

- 切句：① 结论必须带出处；② 例外：用户要求不查。
- 分类：① 义务；② 例外条件。
- 绑定：① `field: anchor`、`op: nonEmpty`；② `unless: { field: userAskedNotToLook, op: eq, value: true }`。
- 「出处」没定义 → 停下，先定义，问用户。
- 回译：「结论必须带出处（必须非空）；用户要求不查时不适用。」对得上 → 通过。

**为什么结构化反而帮 AI。** 空槽 = 编译错误 = 需求空洞。写散文时，「差不多」「合理的」能混过去；写模型时，算子没有值就是编译不过。AI 填不进去的地方，正好就是该问用户的地方。

### 3.8 注册与索引

**三条原则。**

1. **源唯一**：每个家族只有一处注册表；注册表里不放副本。
2. **索引是生成物**：由脚本从注册表生成，带源 sha；不手写。
3. **门禁查源**：运行时校验读注册表本身；索引只是只读视图，不参与判定。

**一个引擎，多个适配器。** 引擎只做四件事：扫描、校验、生成、比对。每个家族只提供声明，不写脚本。

```ts
interface IndexFamily {
  id: 'operator' | 'model' | 'node' | 'layout' | 'definition' | 'cli' | 'skill'
  source: string[]
  entries: () => Entry[]
  entrySchema: Schema
  checks?: Check[]
  renderView?: (entries: Entry[]) => string
}
```

**家族清单。**

| 家族 | 源 | 索引内容 |
|---|---|---|
| 算子 | 算子注册表 | id、参数、中文说法、mode、judge、正反判例 |
| 模型类型 | 基接口 + 派生 | 类型名、字段、方法签名、归属 |
| 节点 | 共享节点定义 | 判别值、字段、允许出现的位置 |
| 布局 | `Block` 组件库 | 组件名、参数 |
| 定义 | 定义源文件 | id、术语、依赖、owner |
| CLI | CLI 规格 + 命令元数据 | 命令、分组、返回类型、副作用 |
| skill | 未来接入 | 同模型 + 节点 + 算子 |

**三条防漏。**

1. 清单完整性靠编译：`index.manifest.ts` 列适配器；测试断言「导出的注册表都在清单里，清单里的都能导入」。
2. 确定性：稳定排序、比对不带时间戳、LF、无 BOM。
3. 一个命令：`npm run index:check` / `npm run index:write`；新增家族不加命令。

**索引是常驻能力，不是常驻文件。** 索引不进 git；`index:write` 随时生成，`index:check` 每次重新生成并比对。这样既没有过期文件，也不靠人记得更新。

**前置条件。**

- 每个注册表必须模块级导出，生成器能直接 import。
- 注册必须携带完整元数据，不许在注册时裁剪字段或方法。
- 算子必须声明 `mode`：executable 必须有 judge；manual 必须有四件。

**边界。** 引擎只管「源 → 生成物」；散文检查、表格检查等校验器不并进来，但可以读索引。

#### 3.8.1 算子注册硬失败

目标：模型里出现未注册的算子，检查期就红；渲染期不许把英文代号漏进产物。

| 步 | 改哪里 | 做什么 | 验收 |
|---|---|---|---|
| A1 | 新建 `src/docgen/models/shared/operators.ts`；改 `schema.ts`、`sections.ts` | 把 rule 的 `OPS` 与 agent 的 `OP` 提到模块级导出；用 `as const satisfies` 得到字面量 id 联合 | 输出逐字节不变；现有测试全过 |
| A2 | `schema.ts`、`sections.ts`、`verify/checks.ts` | rule：`evalCond` 未知算子抛错，`renderNode` 先取 spec 再取 label；agent：新增 `assertKnownOps` 遍历 `observable` / `slots` / `guard` / `when`，`renderObs` 删掉 `: o.op` 兜底 | 未知算子用例报 `UNKNOWN_OPERATOR`；正常模型输出不变 |
| A3 | 测试目录 | 先写负例：rule 用 `op: "notAnOp"`，agent 用 `observable.op: "notAnOp"`；实现前必须红，实现后必须绿 | 负例先红后绿 |
| A4 | 门禁 | `agents:check` / `agents:gate` / `rules:check` / `rules:gate` 已调用校验；新增错误码自动进入退出码 | 未知算子模型让四个命令 exit 1 |
| A5 | 全仓检索 | `Grep ": o.op"`、`Grep "? OPS\["` 等兜底为 0 | 没有静默兜底 |

注意：rule 的 `check` 已有未注册算子的 finding（`schema.ts:406-407`）；A2 补的是 `evalCond` 的静默 `false` 和渲染侧兜底。agent 侧是从零加。

**接口与错误码。**

| 位置 | 改动 | 错误码 |
|---|---|---|
| rule 校验 | `check()` 保留未注册 finding | `Schema: ...op 未注册` |
| rule 判定 | `evalCond` 未知 op 抛错 | `UNKNOWN_OPERATOR:<op>` |
| rule 渲染 | `renderNode` 先取 spec 再取 label | `UNKNOWN_OPERATOR:<op>` |
| agent 校验 | `assertKnownOps` 遍历 observable、slots、guard、when | `UNKNOWN_OPERATOR:<path>:<op>` |
| agent 渲染 | `renderObs` 删掉 `: o.op` 兜底 | `UNKNOWN_OPERATOR:<op>` |

代码形状：

```ts
// src/docgen/models/shared/operators.ts
export const RULE_OPS = { eq: { ... }, ... } as const satisfies Record<string, OpSpec>
export type RuleOpId = keyof typeof RULE_OPS

export const AGENT_OPS = { fieldNonEmpty: (o, ctx) => { ... }, ... } as const
export type AgentOpId = keyof typeof AGENT_OPS
```

注意：agent 的 `OP` 依赖 `fieldLabel`、`recLabel`、`cn`，提出去时要加 `ctx` 参数，不能原样搬。

测试：

| 用例 | 文件 | 期望 |
|---|---|---|
| rule 未知算子 | `rules/test/operators.test.ts` | `check` 有 finding；`judge` 抛 `UNKNOWN_OPERATOR` |
| agent 未知算子 | `agents/test/operators.test.ts` | `verify` 报 `UNKNOWN_OPERATOR`；`renderText` 抛 |
| 负例先红 | 同文件 | 实现前失败，实现后通过 |

命令：

```powershell
node --test src/docgen/models/rules/test/operators.test.ts
node --test src/docgen/models/agents/test/operators.test.ts
npm run rules:check
npm run agents:check
npm run check
```

#### 3.8.2 索引新鲜度

目标：索引不是提交物，而是随时可生成、每次检查都重算的常驻能力。

| 步 | 改哪里 | 做什么 | 验收 |
|---|---|---|---|
| B1 | `.gitignore`、产物路径 | 索引落 `output/registry/index.json`（`output/` 已忽略）；文件不含时间戳，按 family 与 id 稳定排序 | 两次 `--write` 字节相同 |
| B2 | `src/docgen/registry/manifest.ts` | 适配器清单：`id`、`source`、`entries()`、`entrySchema`、`checks`、可选 `discover()`；先接算子、模型类型、CLI | 每个适配器能独立产出条目 |
| B3 | `scripts/registry/index.mjs` | `--write` 原子写；`--check` 内存重算并与盘上比对；差集三类：used-not-registered、registered-not-discovered、unused；0 条目即红 | `--check` 能报出增删改的具体 id |
| B4 | `package.json`、`scripts/check-all.mjs` | 加 `index:write` / `index:check`；`npm run check` 增一段 | `npm run check` 覆盖索引检查 |
| B5 | `scripts/registry/index.test.mjs` | 负例：删索引、手改一条、加一个未登记算子、扫描 0 条 | 负例都红 |
| B6 | 全仓 | 三件 + 索引复跑 | 全绿；索引与源一致 |

判定口径：

- 新鲜度比的是「重新生成的条目」，不是源文件 sha；只改注释不触发重写。
- `source` 的 sha 可以存，但只作审计，不参与相等判断。
- 顺序约束：A1 必须先做，B2 的算子适配器才 import 得到。

**文件与格式。**

```
src/docgen/registry/manifest.ts   # 适配器清单
scripts/registry/index.mjs        # 引擎：write / check
scripts/registry/index.test.mjs   # 负例
output/registry/index.json        # 产物，gitignore
```

索引形状：

```json
{
  "schemaVersion": 1,
  "families": {
    "operator": {
      "count": 18,
      "entries": [
        { "id": "eq", "mode": "executable", "family": "rule", "params": ["value"] }
      ]
    }
  }
}
```

命令：

```powershell
npm run index:write   # 生成或刷新
npm run index:check   # 重新生成并比对；不一致 exit 1
npm run check         # 总入口，包含 index:check
```

失败输出示例：

```
family=operator added=[between] removed=[] changed=[]
INDEX_STALE
run: npm run index:write
```

测试：

| 注入 | 期望 |
|---|---|
| 删索引 | `INDEX_MISSING`，提示 `npm run index:write` |
| 手改一条 | `INDEX_STALE`，报出改动 id |
| 模型用了未登记算子 | `MISSING_IN_REGISTRY` |
| 某个家族 0 条 | `INDEX_EMPTY_FAMILY` |
| 连写两次 | 字节完全相同 |

### 3.9 技能沉淀与防漂移

#### 3.9.1 三类内容去哪

| 内容 | 放哪 | 理由 |
|---|---|---|
| 契约（类型家族、注册表、索引引擎） | 代码 + 一份共享 reference | 契约是结论，不需要每次重推 |
| 流程（翻译协议、澄清、账） | 一份共享 reference | 这是 procedure，属于技能该管的 |
| 决策（合并边界、顺序、待拍板） | PRD / spec | 决策不是建模指令 |

#### 3.9.2 四条机制

1. **单一来源 + 只指不抄**：每个概念只有一个定义处；技能只写「按 X 执行」。
2. **复制检测**：与共享 reference 逐段相同、或内嵌算子/类型清单 → 红。
3. **悬空指针**：每个「按 X 执行」必须解析到存在的技能或 reference。
4. **术语登记**：每个词一个 id、一个定义、一个 owner；技能可以用词，不许重新定义。

#### 3.9.3 名词判据

变量名与定义术语都按同一套判据：

1. **词性**：只能是名词或名词短语；不含动词、形容词、副词、情态词、逻辑词、标点。
2. **无判定修饰**：不含「好 / 坏 / 正确 / 合理 / 必要 / 充分 / 所有 / 任一 / 每个 / 至少 / 至多 / 必须 / 不得 / 可以 / 应当 / 如果 / 除非 / 并且 / 或者」这类词。含了就是复合概念，必须拆成定义或引用。
3. **可指称**：能指向稳定实体、类别或字段；不是句子、条件、动作。
4. **有归属**：要么是封闭枚举的成员，要么有定义节点（id + owner）；两者都没有 = 不合格。
5. **长度与字符**：有长度上限（建议 12 字符）；只允许中文、字母、数字、下划线、连字符；不含标点、空格。

机检：

- 黑名单词表扫判定词、逻辑词、情态词。
- 枚举表或定义库二选一命中。
- 长度与字符集正则。
- 变量名带修饰 → 必须有 definition id 引用，否则红。

#### 3.9.4 是否已沉淀到 skill

登记表 `terms.json` 字段：id、term、kind（纯名词 / 枚举 / 定义）、owner、定义位置、被谁引用、状态、内容指纹。

四条判据，全满足才算「已放好」：

1. 登记表有该词，且有定义或枚举归属。
2. skill 里只出现引用，没有定义正文。
3. 引用可解析；悬空 = 红。
4. 与登记表或其他 skill 的内容指纹不重复。

反例：

| 情况 | 判定 |
|---|---|
| 有词无定义 | 缺，红 |
| 有定义但 skill 里又解释一遍 | 复制，红 |
| 有定义但没人引用 | 孤儿，提示或红 |
| 引用存在但定义 sha 变了 | 过期，红 |

现状：这套规则还没有实现（没有登记表、没有黑名单、没有复制检测）。按技能批 2 / 批 3 补。

#### 3.9.5 技能脚本边界

本节改的是现有技能的脚本迁移，不是新增 skill kind。技能可以带脚本，但只有两种合法形态：

- **适配器**：把技能命令接到统一 CLI，逻辑不超过参数转换。
- **校验器**：只读产物、给退出码。
- **引擎**：渲染与校验的唯一实现只能有一份，在 `src/docgen/`。

统一 CLI 指仓库自己的 docgen CLI：`src/docgen/builders/cli.ts`，入口是 `npm run agents:*` / `rules:*`。不是外部 `scs`（那是跨仓工具，负责规则检查和评测）。

| 技能 | 自有脚本 | 处置 | 风险 |
|---|---|---|---|
| `agent-modeling` | `lib/render.mjs` | 先改调统一渲染引擎，再删它依赖的重复驱动 | 高：顺序反了技能直接坏 |
| `agent-modeling` | `lib/verify.mjs` | 对齐注册契约，去掉硬编码路径 | 中 |
| `agent-modeling` | 两个 check | 保留，作为校验器 | 低 |
| `rule-modeling` | 无自有脚本，命令走 `npm run rules:*` | 只改命令清单与验证项 | 低 |
| `modeling-conventions` | 无自有脚本，只指向公共检查 | 只改验证清单 | 低 |

**实施步骤（S0–S6）。**

| 步 | 改哪里 | 做什么 | 验收 |
|---|---|---|---|
| S0 | 不改代码 | 冻结现状：18 席跑 `render.mjs` 与 `verify.mjs`，把输出哈希、状态行、退出码记到 `tmp/skill-script-baseline/` | 18 席都有记录；连跑两次一致 |
| S1 | `src/docgen/infra/render.ts` | 提取内部 `renderFrom(kind, M, shared)`；新增 `renderModelFrom(kind, { modelPath, shared? })`；原有 `renderModel(kind, id)` 改为调用同一内部函数 | 现有渲染测试全过；同一席两条入口字节相等 |
| S2 | `scripts/agent-modeling/lib/render.mjs` | 改 import 为 `agentKind` + `renderModelFrom`；参数、输出文件名、stdout、退出码不变 | S0 的 18 席哈希与新输出逐字节相同 |
| S3 | `scripts/agent-modeling/lib/verify.mjs` | 改 import 为 `verify/checks.ts` 的 `report` / `anyError` 与 `verify/expand.ts` 的 `expand`；用 `resolveEntry` 或 `MODELS_DIR` 替换硬编码 `ENGINE`；保留 `--ref` / `--shared` / `--allow-no-baseline` 与状态词 | S0 的 18 席状态行与退出码相同；草稿模型用例通过 |
| S4 | `src/docgen/models/agents/render/index.ts`、两个测试 | 删重复的 `renderModel` / `typeOf`，保留 `TYPE_SECTIONS` / `BLOCK_SECTIONS`；测试改走 `infra/render.ts` + `agentKind`；加一致性测试：18 席 `render.mjs` 输出与 `source.renderSeatText(seat)` 逐字节相等 | 全仓无对已删函数的引用；一致性测试过 |
| S5 | `build-cli-inventory.mjs`、`skills/agent-modeling/SKILL.md` | 同步 CLI 清单；更新命令与示例，删掉指向 `render/index.ts` 的说明；状态词与退出码不变 | `npm run check:cli-help` 与 `npm run doc:name` 过 |
| S6 | 全仓 | 跑三件，并让两个技能脚本在全席复跑 | `agents:check`、`agents:gate`、`npm run check` 全绿；哈希与 S0 相同 |

**为什么 S1 不能省。** `renderModel(kind, id)` 只能按 id 从数据目录加载；技能脚本要渲染草稿文件（任意路径）。不加入口，就只剩两条坏路：把草稿复制进数据目录污染源，或继续用重复渲染器。

**S0 与 S6 的命令示例。**

```powershell
# S0：冻结 18 席
Get-ChildItem data/docgen/models/agents/jsons -Directory | Where-Object Name -NotLike '_*' | ForEach-Object {
  node scripts/agent-modeling/lib/render.mjs "data/docgen/models/agents/jsons/$($_.Name)/index.json" --out "tmp/skill-render-before/$($_.Name)"
  node scripts/agent-modeling/lib/verify.mjs "data/docgen/models/agents/jsons/$($_.Name)/index.json"
}

# S6：复跑后逐文件比对 tmp/skill-render-before 与 tmp/skill-render-after
```

**回滚点。**

- S2 后：重复驱动还在，回滚只还原 `render.mjs`。
- S3 后：回滚只还原 `verify.mjs`。
- S4 后：重复驱动已删，回滚要同时还原 `render/index.ts` 与两个测试。
- 每个回滚点都必须保持 S0 哈希不变。

**不要做的事。**

- 不要先删 `render/index.ts` 的重复函数；S2 之前它还在被使用。
- 不要把 `TYPE_SECTIONS` / `BLOCK_SECTIONS` 一起删；`kind.ts` 还在用。
- 不要用「把草稿复制进数据目录」绕过 S1；那会污染源。

准入判据：技能脚本不得 import 第二套渲染或校验实现；只能 import 公共引擎或调用 CLI。

## 四、如何实施

### 4.1 顺序

| 顺序 | 做什么 | 输出变化 |
|---|---|---|
| P0 | 改决策记录：合并判据语义，角色字段保留 | 无 |
| P1 | 共用契约与机检：键策略、类型家族、算子注册、值形态、未知键 / 算子 / kind 报错 | 无 |
| P2 | 冗余清理 + 技能脚本迁移（步骤见 §3.9.5） | 无 |
| P3 | 定义：文内 gloss 加 id / 引用 / inline；四条门 + 循环与深度 | 无（只加 id 不改文字） |
| P4 | 翻译协议：共享 reference + 翻译账模板 + 检查器扩展 | 无 |
| P5 | 句式层：结构节点 + 连接词枚举 | 有，需重签基线 |
| P6 | 布局收口：表格改组件、撕掉整文件免检、观察表改组件 | 有，需重签基线 |
| P7 | agent 按新标准迁移；新 skill kind 另立 | 有，需重签基线 |

两条并行轨：

- **类型化轨**：A 算子签名统一 → B 补 P0 算子 → C 字段去散文 → D 上机检。A、B 输出不变；C 可能改输出。
- **技能内容轨**：批 1 纠错 → 批 2 补判据 → 批 3 上机检。这是本轮 skill 改造的主体；批 1 暂缓，等产品功能收集与技术评审后作为开工第一项。

### 4.2 每阶段的出口

| 阶段 | 出口 |
|---|---|
| P0 | PRD 非目标段落更新并签字 |
| P1 | 检查 exit 0；未知键、未知算子、未知 kind 的用例能报错 |
| P2 | 生成 / 门禁 / `npm run check` 三件 exit 0；基线逐字节不变 |
| P3 | 一正一反判例；基线不变 |
| P4 | 用一份现有白话跑通「切句 → 绑定 → 回译」并留账 |
| P5 | 渲染器内不再出现业务整句；基线重签 |
| P6 | 生成侧手写竖线分隔零命中；基线重签 |
| P7 | agent 过同一套检查；基线重签 |

### 4.3 机检清单

- `npm run agents:check` / `npm run rules:check`
- `npm run agents:gate` / `npm run rules:gate`
- `npm run check`
- `npm run doc:name`
- `npm run index:check`（新增）
- 未知键、未知算子、未知节点、悬空引用各一组正反用例

### 4.4 风险与顺序约束

- **先做不改输出的，再做改输出的。** 否则一上来就全仓红，没人分得清是改造错误还是历史债。
- **不要先删重复驱动。** 技能脚本还在用它；先迁移脚本，再删驱动。
- **字段去散文会改输出**，已确认接受，和基线重签同批。
- **技能批 1 暂缓**，等技术评审；不要在评审前动技能正文。

### 4.5 闭环状态：设计 vs 实现

先说结论：**设计上大体闭环，实现上只到一半。** 判据是：每条规则都有检测、阻断、修法、复验；现在「检测器」缺得最多。

#### 4.5.1 逐方案状态

| 方案 | 检测器 | 现状 | 缺什么 |
|---|---|---|---|
| 类型家族、基类 | 未知 kind 与类型报错 | 未实现 | 注册契约收紧 + 负例 |
| 键与散文 | 未知键 + 值形态 | 部分（rule 有未知键） | agent 未知键、值形态检查、负例 |
| 定义 | 四条门 | 未实现 | 定义库 + 检索 + 四条门 |
| 算子硬失败 | 注册表校验 | 设计完，未实现 | §3.8.1 的 A1–A5 |
| 句式层 | 无整句、结构校验 | 未实现 | 句式节点 + 检查 |
| 翻译协议 | 零追问 + 账完整性 | 只有模板 | 账完整性检查、零追问门 |
| 索引 | index:check + 三方差集 | 未实现 | §3.8.2 的 B1–B6 |
| 技能沉淀 | 复制检测、悬空指针、术语登记 | 未实现 | 三个检查器 |
| 名词判据 | 黑名单 + 归属 | 未实现 | 登记表 + 检查 |

#### 4.5.2 六条闭环判据

| 判据 | 现状 |
|---|---|
| 每个判据都有检查 | 部分：rule 有未知键与算子；agent、定义、索引、名词都缺 |
| 每个检查都有负例 | 少：新判据基本没有 |
| 每个失败都有错误码 | 部分：`Schema`、`ModelVerify` 有；索引、定义没有 |
| 每个错误码都有修法 | 部分：baseline 有命令；索引、定义没有 |
| 每次修复都有复验 | 流程有（三件），但没有强制留痕 |
| 每个豁免都有期限和 owner | 部分：卡片豁免有到期事件；通用豁免没有 |

#### 4.5.3 三个设计缺口

1. **基线变更说明**：重签接受了，但没有要求写「为什么变」。否则重签会变成放过漂移的后门。
2. **通用豁免**：只有卡片豁免有到期机制；新加的豁免（如历史未知键）没有 owner / 期限模板。
3. **翻译账完整性**：零追问门是流程规则，现在没有脚本检查「账是否齐、待澄清是否为 0」。

#### 4.5.4 要补的四刀

| 顺序 | 补什么 | 闭掉哪一段 |
|---|---|---|
| 1 | 算子硬失败、agent 未知键、值形态 | L1 / L2 的检测 |
| 2 | 索引 + 三方差集 + 0 扫描 | L3 / L4 的完整性 |
| 3 | 定义四条门 + 翻译账检查 | 定义与翻译 |
| 4 | 复制检测、术语登记、通用豁免 | L5 / L6 的防漂移与责任 |

一句话：**现在是「方案画完了，检查器还没长出来」。** 闭环不是写完文档就成立，要等这四刀落地，并且每刀都有负例。

### 4.6 闭环实施计划（防白干）

#### 4.6.1 四条护栏

1. **垂直切片**：每个里程碑只闭一条完整的环（检测 → 阻断 → 修法 → 复验），不铺开做半层。
2. **二元出口**：每个里程碑只有一个命令和一个预期输出；没有「差不多完成」。
3. **棘轮**：已经进 `npm run check` 的检查不许拆、不许降级；豁免必须带 owner 和期限。
4. **台账**：每个里程碑在 `docs/devworkflows/<任务>/gate-record.md` 留四样证据：检测、负例、修复、复验。

#### 4.6.2 里程碑

| 里程碑 | 范围 | 交付物 | 出口（可核） | 输出变化 |
|---|---|---|---|---|
| M0 | 决策与基线 | 决策记录更新；技能脚本 S0 哈希 | `npm run check` 绿；哈希留档 | 无 |
| M1 | 算子未知即红 | 注册表模块级导出；rule `evalCond` 抛错；agent `assertKnownOps`；删 `: o.op` 兜底 | 未知算子模型让 `agents:check` 与 `rules:check` exit 1；干净树绿 | 无 |
| M2 | 索引最小闭环 | `index:write` / `index:check`；只接算子一个家族 | 手改索引 exit 1；删索引 exit 1；0 条 exit 1；`npm run check` 覆盖 | 无 |
| M3 | 键与散文 | agent 未知键拒绝；值形态检查 | `foo: "随便"` 红；整句红；干净模型绿 | 无 |
| M4 | 定义四条门 | rule 文内定义加 id / 引用 / inline；悬空、孤儿、重复、过期 | 四个负例分别红；干净规则绿 | 无（只加 id） |
| M5 | 技能最小闭环 | 共享 reference + 一个指针 + 复制检测 + 一个术语登记 | 复制一段判据到第二个技能 → 红；悬空指针 → 红；指针可解析 | 无 |
| M6 | 全量迁移与演练 | 句式层、布局收口、agent 迁移、故障注入 | 三件全绿；六类故障注入全部红 | 有，需重签基线 |

顺序约束：

- M1 必须先于 M2：索引的算子适配器要 import 注册表。
- M5 等技术评审后再做：技能批 1 的执行时机不变。
- M6 的输出变化必须和基线重签、变更说明同批。

#### 4.6.3 最终验收：故障注入演练

这是防白干的硬证据：不是「检查写了」，是「故意搞坏，它真的红」。

| # | 故意注入 | 必须发生 |
|---|---|---|
| 1 | 模型里写未注册算子 | `agents:check` 或 `rules:check` exit 1，报 `UNKNOWN_OPERATOR` |
| 2 | agent 模型多写一个未知键 | 校验 exit 1，报未登记字段 |
| 3 | 字段里写整句 | 值形态检查 exit 1 |
| 4 | 引用不存在的定义 | 定义门 exit 1，报悬空引用 |
| 5 | 手改索引一条 | `index:check` exit 1，报出改动的 id |
| 6 | 把一段判据复制到第二个技能 | 复制检测 exit 1 |

六条都红，再把注入撤掉回到全绿，才算闭环成立。

#### 4.6.4 停止规则

- 如果某个里程碑要先改输出才能过，停，先回到决策。
- 如果实现需要新算子或新类型，记到 `docs/after/`，不在当前里程碑扩范围。
- 如果一个检查写不出负例，说明检测器设计有问题，停，先改设计。
- 如果一个里程碑超过一个分支的生命周期，拆小，不要长期挂分支。

#### 4.6.5 台账模板

每条里程碑记录五行：

```
milestone: M1
detector: 算子注册表校验
negative: 模型写 op: "notAnOp" → exit 1
block: agents:check / rules:check
fix: 补注册或删算子
reverify: 三件全绿 + 注入撤销后恢复绿
```

台账进 `gate-record.md`；没有台账的里程碑不算完成。

## 五、拍板结果

### 5.1 已确认

| # | 问题 | 结论 |
|---|---|---|
| 1 | 基线重签是否接受卡面文字变化 | 接受；会改输出的改动与重签同批 |
| 4 | 翻译协议放哪 | 共享 reference；两个建模技能共用 |
| 5 | 未知键硬门前是否先盘点 | 先盘点 agent 现有模型，再设硬门 |
| 7 | 技能批 1 是否立即执行 | 暂不；技术评审后作为开工第一项 |
| 10 | literal 与整句模板是否留垫片 | 一次性退役，不留垫片 |
| 11 | 字段去散文改输出是否接受重签 | 接受 |

### 5.2 待确认（附建议）

| # | 问题 | 建议 / 说明 |
|---|---|---|
| 2 | 共享定义的命名空间与 owner | 命名空间按归属域分（common / rule / agent）；owner 是第一个定义者；第二个消费者由脚本按引用数提示，owner 决定提升 |
| 3 | 连接词枚举放哪 | 放共享句式注册表，模型只引用 id；连接词是固定语法词汇，不是领域数据 |
| 6 | 索引产物进不进 git | 不进；索引是常驻能力（`index:write` / `index:check`），不是常驻文件 |
| 8 | 技能脚本留适配器还是收编 | 先留薄适配器，逐步收编；统一 CLI 是 `src/docgen/builders/cli.ts` |
| 9 | label-only 是否长期存在 | 不允许；改成 manual，必须给 `prompt`、`passWhen`、`failWhen`、`evidence` |

## 六、不做与边界

- 不做「万能模型」：角色字段各留各的。
- 不做巨型 `definitions.json`：按命名空间分文件。
- 不手写索引：索引一律由脚本生成。
- 不为了统一而统一：没有第二消费者的能力不提前抽象。
- 不在本轮改评分口径。
- skill 作为第三类产物（kind、渲染器）仍在范围外；但现有建模技能的正文、reference 与脚本本轮要改——这部分工作量不小，不是「skill 不用动」。

## 七、附录：关键事实的出处

正文讲机理，这里给出可核对的锚点；行号以当前工作树为准。

| 事实 | 出处 |
|---|---|
| rule 有独立算子表 | `src/docgen/models/rules/types/schema.ts:139` |
| agent 有独立算子表，且在函数体内 | `src/docgen/models/agents/render/sections.ts:351` |
| 未知算子会直接漏出英文代号 | `src/docgen/models/agents/render/sections.ts:375` |
| rule 拒绝未登记字段 | `src/docgen/models/rules/types/schema.ts:503-504` |
| agent 的校验只遍历已声明字段，对象带索引签名 | `src/docgen/models/agents/types/base.ts:127`、`:14` |
| 模型里有句式模板，渲染器另写一份 | `data/docgen/models/agents/jsons/_shared.json:34`、`src/docgen/models/agents/render/sections.ts:515` |
| 模型里有整句 | `data/docgen/models/agents/jsons/_shared.json:125` |
| 定义只是术语解释，没有 id 与链接 | `src/docgen/models/rules/types/schema.ts:55`、`src/docgen/models/rules/render/body.ts:41` |
| 链接组件在 docgen 中零使用 | `src/docgen/infra/test/view.test.ts:50`（唯一命中） |
| 注册契约只有 typeName 与 matches | `src/docgen/infra/types.ts:5` |
| 注册时丢掉 fields 与 validate | `src/docgen/models/agents/kind.ts:59-62` |
| 跨文件引用只校验是字符串数组 | `src/docgen/models/rules/types/schema.ts:513-514` |
| 段返回值只查是不是数组 | `src/docgen/infra/render.ts:19`、`:45` |
| 决策层曾明确「不合并模型」 | `docs/prd/20261113195604-rule-agent-shared-infra.md:56` |

## 八、文档定位

- 本文只维护背景、方案、实施与拍板结果；逐行现状审计不在此维护。
- 已确认与待确认分开写（§5），不把讨论口径当成定稿。
- 落地以 spec 为准；结论并入 PRD / spec 后，对应段落改为指针。
- 命名检查：`npm run doc:name`。
