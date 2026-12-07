# 触发短语与能力权限模型（PRD）

> **状态**：草案（待评审）
> **创建**：2026-12-05 20:58:04（目录改名前为 20261203162000，起草于 2026-12-03 16:20）
> **来源**：2026-12-03 关于 `_shared.json` `triggerPhrases` 与 `reviewer-audit.md` 两处触发句的讨论；2026-12-05 复核（`docs/prd/20261203221650-agent-card-prose-elimination/index.md` 收口后）；2026-12-06 冷读实测
> **适用范围**：仓库 `d:\Seed\retro-skills`，`data/docgen/models/agents/` 的模型数据、`src/docgen/models/agents/` 的渲染与校验、`output/agents/*.md` 的产物
> **回答目标**：agent 卡的触发短语与能力应当如何建模，才能做到触发侧与执行侧单源、字段可机判、不产生散文与漂移？
> **不适用**：rule 卡与 skill 正文（各自另立项）；渲染引擎重写；用 LLM 自动改写散文

---

## 0 结论摘要（已裁 / 待裁）

| 编号 | 议题 | 裁定 | 前置 / 备注 |
|---|---|---|---|
| Q-1 | `for`（为谁）是否独立 | **待裁**：新增独立 `for`，`objects` 迁为 `for`，`object` 单独放「对什么」 | §3.1.1 |
| Q-2 | `capabilities[]` 是否替换 `duty.action` | **待裁**：替换，分两版（v1 并存 + 告警，v2 删除） | §3.1.6 |
| Q-3 | `keywords` 是否必要 | **待裁**：暂不新增，召回词由 `for`/`object` 派生 | §3.1.1 |
| Q-4 | 是否禁 `sections.duty` 自定义触发文案 | **待裁**：禁止，`sections.duty` 只许排版 | §3.1.3 |
| Q-5 | `capabilities` 与 `checklist` 边界 | **待裁**：有序/逐步判定 → `checklist`；离散可穷举 → `capabilities` | §3.1.2 |
| Q-6 | 同义不同词怎么防 | **已裁 2026-12-03**：条件词统一登记 `triggerPhrases`（单席也登记），取消 `triggers[].text`；`TRIGGER_SHARED_SINGLE_USE` 从红降为 warning | §3.1.4 |
| Q-7 | `perspective` 命名与归属 | **已裁 2026-12-03**：`perspective` → `seat.dimension`，`perspectives` → `dimensions`，值去「视角」后缀 | §3.1.5 |
| Q-8 | `capabilities[]` 是否仍按原案引入（2026-12-05 新增） | **待裁**：a) 按 Q-2 引入独立 `capabilities[]`；b) 扩 `duty.action` 为多动作数组，只补 `for`/`object` 分离与 `manner`/`degree` 两槽 | §3.2；现状见 §1.2 |

一句话结论：触发词表退化为「条件词字典」，动作按五槽结构落到能力表；数据只存槽位与外键，句子由固定句式算子渲染。

## 1 事实基线

> 本文 2026-12-03 起草，2026-12-05 复核事实与行号，2026-12-06 增冷读验收并按现行模板重构。历史版本见 git。

### 1.1 触发侧

| 项 | 值 | 取数方式 |
|---|---|---|
| 共享表条目 | 7 条，其中 2 条是整句 | `data/docgen/models/agents/jsons/_shared.json:1772` 原文 `"testcase-design": "当需要为 PRD、spec 设计并编写测试用例（testcase.md），或为 rule 出理解度题，或专门找出被忽视的边界与失败场景"`；`:1773` 同形 |
| 席引用与登记差 | 18 席引用 21 个 trigger id，14 个未登记 | 命令 `node -e`（扫 18 席 `seat.triggers` 去重比对共享表）→ 输出 `未登记 id 数: 14` |
| 触发句出口 | 18/18 席 `description` 为节点树；仅 speaker 走通用词表算子 | `data/docgen/models/agents/jsons/speaker/index.json:20` 原文 `"op": "triggerPhrases",`；其余 17 席走 `dispatchReview`（`src/docgen/models/shared/operators.ts:719`）/ `readingBrief`（`:1419`）/ `occasionBrief`（`:1433`）/ `sdetBrief`（`:1455`）/ `respondentBrief`（`:1398`）/ `dispatch` |
| 单源出口 | `descriptionOf` 唯一出口 | `src/docgen/models/agents/render/sections.ts:402` 原文 `const seatDesc = descriptionOf(M as never, shared as never)`；`src/docgen/infra/render.ts:140` 原文 `seatDescription: () => opText('statementTextSeatRole', {` |
| `triggers` 位置 | 已从席顶层移到 `seat.triggers` | `data/docgen/models/agents/jsons/reviewer-actuary/index.json:9` 原文 `"triggers": [` |
| `triggers[].text` | 模型侧 0 席使用，但算子仍读 `x.text` | `src/docgen/models/shared/operators.ts:1390` 原文 `ctx.label('triggerPhrases', String(x.id))`（另有 `:1428` / `:1446` / `:1464`） |

### 1.2 能力侧

| 项 | 值 | 取数方式 |
|---|---|---|
| `capabilities` / `manner` / `degree` | 18 席均为 0 | 命令 `node` 遍历 18 份 `index.json` → `席 18 含 capabilities 0 含 manner 0 含 degree 0` |
| 现有承载 | `duty.action` 六槽（`objects`/`scope`/`verb`/`emit`/`landingSubject` + 落点三态） | `docs/devworkflows/20261204064716-agent-card-prose-elimination/gate-record.md:285`；`data/docgen/models/agents/jsons/senior-sdet/index.json:35-50` |
| 出句算子 | `capabilityAction` 已注册，并被共享 duty 树使用 | `src/docgen/models/shared/operators.ts:1069` 原文 `capabilityAction: {`；`_shared.json:22` 原文 `"op": "capabilityAction"` |
| 词表绕过 | `verb` / `scope` / `objects` 写显示串，不复用 `actions`/`perspectives`/`objectKinds` | `reviewer-actuary/index.json:42` 原文 `"verb": "评审",`（`_shared.json:1598` 已有 `"review": "评审",`）；`:43` 原文 `"scope": "成本与收益视角",`（`_shared.json:1752` 已有 `"cost-benefit": "成本与收益视角",`）；`:45` 对象为 `"任意交付文档"`（词表为 `"any-document": "任意文档"`） |
| 一席一动作 | `duty.action` 是单个对象，无多能力表达 | `data/docgen/models/agents/jsons/senior-sdet/index.json:36` 原文 `"verb": "测试设计",` |

### 1.3 同一语义的重复载体

| 项 | 现象 | 取数方式 |
|---|---|---|
| 动作句已出病句 | 卡面「取证取证通读」= `scope` 与 `verb` 拼接重复 | `output/agents/evidence-reader.md:11` 原文 `动作：对长文（对话记录、评审账、规范原文）做取证取证通读`；`evidence-reader/index.json:41` 原文 `"verb": "取证通读",`、`:42` 原文 `"scope": "取证",` |
| 触发句与清单重复 | `testcase-design` 的三个动作，在清单里已有对应核对项 | `senior-sdet/index.json:75` 原文 `"category": "失败面核对",`；`:105` 原文 `"category": "盲点雷达核对",`；`:117` 原文 `"category": "出题分支覆盖核对",` |
| 义务载体搬迁 | `must` 只剩 4 席、`never` 只剩 1 席为数组，其余已迁入 `sections` 树 | 命令 `node` 遍历 18 席 → `席 18 有 must 4 有 never 1` |
| 权限与禁止两套 id | `forbid` 仍在，但无 `must`/`never` 外键 | `data/docgen/models/agents/jsons/reviewer-audit/index.json:1117` 原文 `"forbid": [` |

### 1.4 门与检查器

| 项 | 值 | 取数方式 |
|---|---|---|
| 本文 15 个门码 | 全部未实现（命中文件数均 0） | 命令 `Get-ChildItem scripts,src -Recurse -Include *.mjs,*.ts \| Select-String -Pattern <码> -List` → 每个均 0 |
| 现有检查器 | 5 个可直接扩展 | `scripts/common/checks/` 下 `check-input-contract.mjs`、`check-type-boundary.mjs`、`check-statement.mjs`、`check-model-prose.mjs`、`prose-scan.mjs` |

### 1.5 背景与根因

**一句话**：触发短语被当成了「卡面文案缓存」，承载了动作、步骤与边界；同一语义在共享词表、`duty.action`、`checklist` 三处各写一份，既没有外键也没有门——于是改一处漏一处、新席靠抄、子 agent 只读模型不知道自己该做什么、禁止什么。

**痛点与它造成的问题**：

| # | 痛点 | 表现（可核） | 造成的问题 |
|---|---|---|---|
| 1 | 触发短语里混写动作 | `_shared.json:1772` / `:1773` 是两条整句，含「设计并编写」「点名、收卡、判结束」 | 触发侧与执行侧重复；调度方无法只看触发做路由；改动作要同步改两处 |
| 2 | 词表与引用脱节 | 共享表登记 7 条，18 席引用 21 个 id，14 个未登记（命令 `node` → `未登记 id 数: 14`） | 未登记时渲染退回 id 字面；新席建模靠抄，登记动作被跳过，没有门拦 |
| 3 | 能力只有一个槽 | 18 席 `capabilities`/`manner`/`degree` 均为 0；`duty.action` 是单个对象 | 一席只能一个动作；方式/程度无处落；「为谁」与「对什么」混在 `objects` |
| 4 | 已有词表被绕过 | `verb: "评审"` 抄 `actions.review`（`reviewer-actuary:42`）；`scope` 抄 `perspectives`（`:43`） | 改词表不改卡面，改卡面不提醒词表；同一标签出现第二份 |
| 5 | 散文由字段拼接产生 | `scope: "取证"` + `verb: "取证通读"` → 卡面「取证取证通读」（`output/agents/evidence-reader.md:11`） | 病句由机器产出；门只验形态（有没有承载者），拦不住语义错误 |
| 6 | 边界不在模型可读处 | `escalation: null`；禁写清单在 policy 层 | 子 agent 只读 JSON 时不知道自己的禁区与越界义务 |

**为什么现在做**：2026-12-04 的「0 散文」收口暴露了句子级门的漏洞——实测 279 句仅由 `statementText*` 透传承载，四计数仍恒绿。触发与能力是它的上游：句子之所以只能透传，是因为触发与动作本身没有被拆成可判字段。

**触发本 PRD 的三处可核实不一致**：

| # | 现象 | 取数方式 |
|---|---|---|
| 1 | 触发短语列 3 项，`checklist` 有 4 条，漏「丢卡压卡理由核对」 | `_shared.json:1773` 原文 `"speaker-round": "当议会评审轮需要按程序点名、收卡与判定本轮结束"`；`speaker/index.json:75` 原文 `"category": "丢卡压卡理由核对",` |
| 2 | 触发短语列 3 组动作，`duty.action.objects` 只有 3 类客体，缺「边界与失败场景」 | `_shared.json:1772`（整句）；`senior-sdet/index.json:38` 原文 `"objects": [`（其下为 `PRD` / `spec` / `rule 理解度题`） |
| 3 | 「按程序」是悬空指代：卡内没有一处定义「程序」 | `_shared.json:1773` 原文含 `按程序`；同席 `duty.action.landingSubject` 为 `"程序动作"`，仍无定义 |

**根因四条**：

1. **触发侧与执行侧混写**：触发短语里出现动作、步骤、方式，与 `duty.action` / `checklist` 重复，且没有同步机制——同一语义两处各写一份，改一处不会提醒另一处。
2. **共享词表承载单席长句**：`triggerPhrases` 名为共享，7 条全是单席私货且允许整句；另有 14 个席级 trigger id 干脆不登记——词表与引用已经脱节。
3. **只有「标签」没有「结构」**：能力仍以单条 `duty.action` 表达，`manner` / `degree` 无字段；`verb`/`scope`/`objects` 写显示串，绕过 `actions`/`perspectives`/`objectKinds` 三张词表。
4. **权限与义务/禁止是两套 id 空间**：`permissions.action.forbid` 指向 `shared.actions`，`must`/`never` 已大部迁入 `sections` 树；两侧无外键，无法互校。

## 2 目标与非目标

**目标**

1. **触发侧单源**：触发句只由 `seat.triggers` + 共享词表派生，席内不得手写触发文案；
2. **执行侧五槽**：能力落到「情况 / 为谁 / 方式 / 做什么 / 程度」，每槽取值可判、可缺省、可外键；
3. **外键闭合**：条件指向 trigger id、判据指向 `checkCriteria`、落点指向 `forms`，悬空即红；
4. **门可阻断**：散文、透传、悬空引用由 §5 的判据在 `npm run check` 拦截，而不是人工看句子。

**非目标**

- 不改产物文案字节（除明确标注的迁移批，单独提交并重签基线）；假设：零 diff 批优先；
- 不引入外部 schema 库；假设：现引擎的 `args`/`VALUE_CHECKS` 足够；
- 不在本期实现「召回词自动派生」（`keywords` 后置）；
- 不做「自动改写散文」的 LLM 方案；全部静态。

## 3 技术方案

### 3.1 方案 A：独立 `capabilities[]`（推荐）

#### 3.1.1 数据形态与必填

触发器条目（`seat.triggers[]`）：

| 字段 | 必填 | 取值与约束 |
|---|---|---|
| `id` | 是 | 唯一键，同时是 `shared.triggerPhrases` 的键 |
| `kind` | 是 | 枚举 `dispatch` / `need` / `occasion` / `moment`，四值必须随 schema 给释义 |
| `objects` | 否 | `objectKinds` 的 id 数组（dispatch 用） |
| `perspective` | 否 | `perspectives` 的 id（P4 后迁 `seat.dimension`） |
| `keywords` | 否 | 后置项，本期不新增 |

能力条目（`duty.capabilities[]`）：

| 字段 | 必填 | 取值与约束 |
|---|---|---|
| `id` | 是 | 席内唯一，供段树按 id 引用 |
| `conditions` | 是 | `{ match: 'any' \| 'all', ids: [...] }`，`ids` 指向 `triggers[].id` |
| `for` | 否 | 为谁，`objectKinds` 的 id 数组；空数组 = 不设限 |
| `verb` | 是 | `actions` 的 id（不是显示串） |
| `object` | 是 | `objectKinds` 的 id（不是显示串） |
| `manner` | 否 | `{ kind: 'template' \| 'checklist' \| 'criteria', id }`，引用必须真实存在 |
| `degree` | 否 | `[{ kind: 'criteria', id }]`，指向 `checkCriteria` |
| `emit` | 否 | 产出字段 id；`degree` 要求的每一项都要在这里有对应 |

```json
{
  "conditions": { "match": "any", "ids": ["testcase-design"] },
  "for": ["prd", "spec"],
  "manner": { "kind": "template", "id": "testcase" },
  "verb": "write-testcase",
  "object": "testcase",
  "degree": [{ "kind": "criteria", "id": "testcase.coverage" }],
  "emit": ["quote", "line-no", "purpose"]
}
```

完整示例与类型见 [demo-code.md](demo-code.md)。

#### 3.1.2 表关系与边界

- `capabilities[].conditions[]` 指向 `triggers[].id`，**多对多**：一个条件可挂多条能力，一条能力可挂多个条件；因此动作不能嵌进 trigger（否则多条件下要抄多份）。
- 触发侧与执行侧**互不读取对方文本**，只通过 id 解析条件。
- 与 `checklist` 的分工（Q-5）：有序/逐步判定 → `checklist.items`；离散可穷举 → `capabilities[]`；同一动作只能二选一，命中即 `CAPABILITY_CHECKLIST_DUP`。

#### 3.1.3 出句层：布局给骨架、算子给句、视图给槽

段树（`sections.duty`，每能力一节点）：

```json
{
  "layout": "section",
  "props": { "title": "职责", "gap": "none" },
  "children": [
    { "layout": "para", "children": [{ "op": "dutyTrigger" }] },
    { "layout": "para", "children": [{ "op": "capabilityItem", "args": { "capabilityId": "read-for-evidence" } }] },
    { "layout": "para", "children": [{ "op": "dutyConstraint" }] }
  ]
}
```

- `capabilityItem` 用 `capabilityId` 引用（不用数组下标，避免顺序漂移）；
- 一句一个算子，归属表逐句记 carrier，避免「一个算子承载多句」的透传；
- `sections.duty` 只许排版，不得产触发文案（Q-4）。

#### 3.1.4 schema 硬要求（2026-12-06 冷读实测反推）

1. **枚举必须带定义**：`triggerKind` / `conditionMatch` / `emptySemantics` / `degreeKind` 缺释义时，独立读者只能猜；
2. **条件必须声明组合语义**：`match: any | all`，否则无法判断多触发是「任一」还是「全部」；
3. **空值语义必须写死**：空数组 = 该槽不设限，`null` = 明确不适用/不指定，二者不等价；
4. **判据与产出同源**：`degree` 要求的每一项，都要在 `emit` 里有对应字段。

#### 3.1.5 维度归属（Q-7 已裁）

- `perspective` → `seat.dimension`，`perspectives` → `dimensions`，值去「视角」后缀；
- 维度挂席不挂触发器；`DIMENSION_TAUTOLOGY` / `DIMENSION_MISSING` / `DIMENSION_UNREGISTERED` 拦截；
- 建议词：精算 成本与收益、安全 安全风险、AI 模型行为与提示质量、产品 需求覆盖与用户价值、交互 交互路径与反馈、UI 视觉一致性、前端 渲染性能与可维护性、后端 接口契约与数据一致性、读者 可读性与信息密度、测试 可测性与覆盖、运维 部署与可运维性。
- 判例：正例「精算 + cost-benefit → 成本与收益」通顺；反例「AI + ai-engineering → AI 工程」同义反复（`DIMENSION_TAUTOLOGY` 红）；边界「安全 + 安全风险」「交互 + 交互路径与反馈」不红（后缀是实质限定）。

#### 3.1.6 改动面

| 层 | 改什么 | 规模 |
|---|---|---|
| 模型 JSON | `duty.action` → `duty.capabilities[]`；`landingLabel` → `forms` 登记 | 18 席 |
| 共享词表 | `triggerPhrases` 缩短；补 `actions` / `objectKinds` 原子词条 | `_shared.json` |
| 引擎 | 新增 `capabilityItem` 算子 + `capabilityViewOf`；`writesOf` 落点改读 `duty.landing` | 3 个文件 |
| 门 | §5 判据并入现有 5 个检查器 | 5 个脚本 |

#### 3.1.7 触发词合并（两源，Q-6）

- 条件词按 `seat.triggers` 顺序查 `triggerPhrases`；动作词按 `capabilities` 顺序，`for` 在前、`object` 在后；
- 同一词只保留首次出现（展示去重）；数据层重复另判 `TRIGGER_WORD_DUP`，不因展示去重而放过；
- 两源全空 → 不渲染触发行，并报 `TRIGGER_LABEL_MISSING`（每个缺标签的 trigger 一条）；
- 归一化只做 `trim` + 空白压缩，不做同义词/简繁/大小写归并；
- 输出确定：同一模型每次生成字节一致，不截断、不静默丢词。

### 3.2 方案 B：把 `duty.action` 扩为多动作数组

- 做法：`duty.action` 从单对象改成 `action[]`，每条补 `for`/`manner`/`degree`；
- 改动面：引擎只改渲染取值，模型 18 席改结构；
- 取舍：不搬载体，但 `verb`/`scope`/`objects` 的语义重叠仍在（`scope` 无定义域，已被用来抄 verb、抄 perspectives），且 `degree` 仍无处落。

**推荐**：方案 A。理由是 Q-5/Q-8 的判据需要「能力」这一独立实体承载外键与逐句归因；方案 B 只是把同一对象变数组，解决不了字段语义重叠。

### 3.3 冷读验收：只给 JSON，问八问

**目的**：撤掉 Markdown，只给「模型 JSON + 被引词表 + 枚举定义」，让独立 agent 复述这个席要做什么；复述与意图不一致处即语义缺陷。

**判定口径**：名词理解错不算错（代词可补）；结构语义（何时/为谁/做什么/到何程度/落点/不适用/禁止/越界）读错算错；答「无法确定」若因 schema 未定义，同样算缺陷。

**八问**：1 何时被调用；2 几件事、做什么；3 为谁、对什么；4 到什么程度；5 产出写哪；6 不适用、转给谁；7 禁止什么；8 越界做什么。

**实测记录**（demo 在 `tmp/cold-read/`，临时、不入库）：

| 轮 | 输入改动 | 结果 | 暴露的缺陷 |
|---|---|---|---|
| v1 | 席模型 + 词表切片 | 7/8 结构答对 | 第 3 问把 `conditions` 读成「为谁」；`conditions` 多值组合语义未定义；`notFor.routeTo` 缺失 |
| v2 | 加 `for: []`、`conditions: {match, ids}`、`routeTo: null` | 第 3 问修好 | 第 3/6 问答「无法确定」——空数组与 null 的语义未定义 |
| v3 | 加 `enums.emptySemantics` | 8/8 结构答对 | 抓出判据与产出不一致：`evidence.triple` 要「摘句+行号+用途」，`emit` 只有 `quote`/`line-no` |
| v4 | `emit` 补 `purpose` | 闭合 | — |

冷读不产出 findings，但每次 schema 变更后必须重跑；建议固化为 `agent-modeling` P5 出口。经验沉淀见 `docs/research/20261206122747-json-schema-modeling-and-operators/index.md`。

## 4 落地顺序

| 批次 | 内容 | 出口判据 | 回滚 |
|---|---|---|---|
| B0 | 取 19 份产物哈希与 23 份 `_baseline` 快照 | 快照齐全，哈希可复跑 | 无（只读取证） |
| B1 | 引擎：视图 + `capabilityItem` + 类型 + `writesOf` 兼容（`action` 与 `capabilities` 并存） | `npm run typecheck` 通过；19 份产物零 diff | `git revert` 本批 |
| B2 | 数据迁移：pilot 1 席（senior-sdet）→ 其余 17 席；共享词表同步 | 逐句 before/after 对照；冷读八问全对 | `git revert` 本批 |
| B3 | 门：15 码先 `--report` 出存量，清零后切阻断 | 存量清零；`npm run check` 通过 | `git revert` 本批 |
| B4 | 收口：删 `duty.action` / `capabilityAction` / 旧类型与测试断言 | `npm run check` 末行 `check 全部通过` | `git revert` 本批 |

## 5 验收判据（可机判）

| 编号 | 判据 | 机判方式 |
|---|---|---|
| V-1 | `triggerPhrases` 值为短标签：长度 ≤ 12、不含 `、，或` | 命令 `rg -n '"testcase-design"' data/docgen/models/agents/jsons/_shared.json` → 期望 `"testcase-design": "测试设计"`（B3 前为人工判据） |
| V-2 | `verb` / `object` / `for` 均为词表 id | 门 `POLICY_PROSE` 同口径扫描；命令输出 `POLICY_PROSE=0` |
| V-3 | `manner` / `degree` 引用可解析 | 引用闭包检查：每个 id 在 `templates` / `checkCriteria` 中存在；缺失即红 |
| V-4 | `degree` 的每项在 `emit` 有对应字段 | 静态比对 `degree[].id` 与 `emit[]`；缺项即红 |
| V-5 | `capabilities` 与 `checklist` 无同动作双写 | 按 `verb+object` 判重，命中即 `CAPABILITY_CHECKLIST_DUP` |
| V-6 | 冷读八问结构全对 | 独立 agent 封闭作答（首行声明未调用工具），8/8 结构答对 |
| V-7 | 产物零 diff（B1）/ 文案变更可追溯（B2） | `Get-ChildItem output/agents,output/rules -Filter *.md \| Get-FileHash` → 与 B0 快照 `Compare-Object` 为空 |
| V-8 | 静态门全绿 | `node scripts/common/checks/prose-scan.mjs --report` → `POLICY_PROSE=0 TEXT_PASSTHROUGH=0 NO_CARRIER=0` |
| V-9 | 仓库门全绿 | `npm run check` → 末行 `check 全部通过` |

**门码清单（15 个，落地时并入现有检查器，不另起扫描器）**

| 码 | 判据 |
|---|---|
| `DESCRIPTION_SINGLE_SOURCE` | `duty.trigger.from` 不在白名单，或存在自定义触发文案 → 红 |
| `DESCRIPTION_DERIVED` | `seat.description` 非节点树 / 含裸字符串 → 红 |
| `TRIGGER_LABEL_ENUM` | 共享表标签含 `，`/`或`/`、` 串多动作，或复述 `checklist.category` → 红 |
| `TRIGGER_SHARED_SINGLE_USE` | 共享表条目引用席数 < 2 → warning（词表是字典，不是复用池） |
| `TRIGGER_LABEL_MISSING` | trigger 的 id 在共享表无登记 → 红 |
| `TRIGGER_WORD_DUP` | 同一词（normalize 后）跨条件词/动作召回词出现 → 红 |
| `DIMENSION_TAUTOLOGY` | `dimension` 归一化后等于 `seat.display`，或角色名 + 通用后缀 → 红（不收「包含」） |
| `DIMENSION_MISSING` | 席引用 `seat.dimension` 但未声明 → 红 |
| `DIMENSION_UNREGISTERED` | `seat.dimension` 不在 `shared.dimensions` → 红 |
| `ALLOW_FORBID_CONFLICT` | `allow ∩ forbid ≠ ∅` → 红 |
| `FORBID_NEVER_CLOSURE` | `forbid` 与带 `action` 的 `never` 不双向闭合 → 红 |
| `MANNER_UNRESOLVED` | 方式写「按 X」但 X 不可解析 → 红 |
| `DEGREE_UNRESOLVED` | 程度无法对应到某条 `criterion` 参数 → 红 |
| `CAPABILITY_CONDITION_DANGLING` | `capabilities[].conditions[]` 指向不存在的 `triggers[].id` → 红 |
| `CAPABILITY_CHECKLIST_DUP` | 同一动作同时出现在 `capabilities[]` 与 `checklist.items` → 红 |

## 6 风险与对策

| 风险 | 触发场景 | 对策 |
|---|---|---|
| 政策层结构化导致文案全变 | 改 `verb`/`object` 为 id 后句子重写 | 单独成批；先出逐句 before/after 对照再落地 |
| `capabilities` 未签就迁 `duty` | 越过 Q-1/Q-2/Q-8 直接改数据 | 顺序锁死：B2 只在签字后 |
| 门误报（标点判定过粗） | 中文标点被当散文 | S1 先 warning 跑一轮，存量清零后转红 |
| schema 自解释不足 | 独立读者把 `conditions` 读成「为谁」 | 冷读八问作为每次 schema 变更的出口（§3.3） |
| 引用悬空 | `manner`/`landing` 指向不存在的模板或产物 | 冷读第 1 轮 + 引用闭包检查（V-3） |
| 判据与产出不同源 | `degree` 要三元组，`emit` 只有两项 | 冷读第 3 轮 + V-4 静态比对 |
| 基线比对不覆盖 `sections` | `_baseline.json` 的比对字段不含 `sections`，段树漂移不报警 | 零 diff 一律用产物哈希（V-7），不能只跑 `baseline:check` |

## 7 已裁结论与遗留

**已裁（2026-12-03，用户）**

| 编号 | 结论 |
|---|---|
| Q-6 | 条件词统一登记 `triggerPhrases`（单席也登记），取消 `triggers[].text`；`TRIGGER_SHARED_SINGLE_USE` 从红降为 warning |
| Q-7 | `perspective` → `seat.dimension`，`perspectives` → `dimensions`，值去「视角」后缀；维度挂席 |

**遗留待确认**

1. **Q-1 / Q-2 / Q-3 / Q-4 / Q-5 / Q-8 待签**（用户）——决定字段形状、替换节奏与边界；签字后 B2 才能开工。
2. **`senior-sdet` 能力与清单第 3/8/10 条的关系**（用户 + 建模）：`hunt-blind-spots` 与「盲点雷达核对」语义相邻，需裁定「能力保留、清单降为核对步骤」还是反之。
3. **方案 A / B 选择**（用户）：见 §3.2 推荐。
4. **冷读八问是否固化进 `agent-modeling` P5**（我建议固化；待用户确认）。

## 附录 A 预先设计的 demo 代码与模板（参考）

参考件：[demo-code.md](demo-code.md)。

- 代码 / 配置 / 模板清单：目标 schema（冷读 v4）、与现役模型的差异表、段树与算子契约（`capabilityItem` / 视图函数）、冷读测试包；
- 使用：仅作参考，未落盘；`src/`、`data/` 未改动，开工批次再实现；
- 可运行副本：`tmp/cold-read/`（临时、不入库，跑完可删）。
