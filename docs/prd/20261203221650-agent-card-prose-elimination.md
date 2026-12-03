# agent 卡「0 散文」收口 PRD（Task 8 重启与门重建）

> 状态：**待评审**。本文只定义问题、标准与方案，不改代码、不改 plan。
> 范围：`data/docgen/models/agents/`、`src/docgen/models/agents/`、`src/docgen/builders/agents/policy/`、`scripts/common/{checks,tools}/`、`output/agents/*.md` 与 `output/rules/*.md`（后者只作哈希比对，不改内容）。
> 上游：`docs/prd/20261203162000-agent-trigger-capability-model.md`（触发/能力/维度）、`docs/prd/20261202185404-operator-input-type-contract.md`（P5 入参契约）、`docs/prd/20261202093627-logic-vs-noun/index.md`（逻辑 vs 名词）。
> 来源：Task 8 plan 与 gate-record 复盘（2026-12-03）。

## 1 背景：Task 8 停摆，散文仍在

Task 8 的目标是把 18 席里由代码硬拼的 6 个段（`duty` / `must` / `conflict` / `permissions` / `ban` / `boundary`）逐个迁到节点树。实际状态（`docs/devworkflows/20261202082906-task8-section-migration/gate-record.md:5` 原文 `> 状态：Task 0 已完成；Task 1～7 待执行。`）：

| 任务 | 状态 | 结果 |
|---|---|---|
| Task 0 接线与度量 | 完成 | 六段加了「有树就走树」分流 |
| Task 1 `boundary` | 取消并回滚 | 按「删段」裁定；`boundaryText` 在 `src` 0 命中，产物 `## 边界` 0 命中 |
| Task 2–6 | 未执行 | 五段仍由 `sections.ts` 拼句 |
| Task 7 收口 | 未执行 | 无阻断门，新散文可继续流入 |

现状可核：18 席的 `sections` 只有 6 个键（`frontmatter / checklist / never / outputs / outputFormat / escalation`），`duty` / `must` / `conflict` / `permissions` / `ban` 五段 0 命中。

## 2 遗漏清单

分两部分：plan 自身范围内的遗漏，与 plan 从未收录的遗漏。

### 2.1 plan 内遗漏（范围内没做对）

| # | 遗漏 | 证据 | 后果 |
|---|---|---|---|
| 1 | Task 1 取消后 `Consumes` 链未改，Task 2 仍写依赖 Task 1 | plan:107 `## Task 2: \`duty\` 段` 的 `Consumes: Task 1` | 按现 plan 执行会在第一步卡住 |
| 2 | 行号锚点整体漂移（Task 0 接线后约 −17 行） | plan 写 `sections.ts:500/501/502`，实际 duty 三句在 483–485 | 照锚点找会指错函数 |
| 3 | 验收口径「`legacy=0` + 产物逐字节不变」不覆盖政策层与算子透传 | plan:5 Goal 只提「6 个段」 | 段全迁完也不等于 0 散文 |
| 4 | Task 7 的门只验「句子是否在归属表里」，不验承载者是谁；`statementText*` 把多句当一段 `text` 透传，照样算「有承载者」 | 门输出 `UNATTRIBUTED_SENTENCE=0`；`attribution.json` 实测 1347 句中 279 句只由 `statementText*` 承载 | 四计数全 0，但 20.7% 句子是散文透传 → 门形同虚设（**已复核**，见 §10 第 2 条） |
| 5 | `agents:baseline:check` 只覆盖 `must/never/predicates/records` | plan:58 原文 `fields` 只含 `must/never/predicates/records` | `sections` 漂移无基线可查 |
| 6 | Task 4/5 判定表没有「能否由结构字段派生」一列 | plan:139 / :151 只写「逐句填四列」 | `renderAuthority` / `renderBan` 会被整句搬进树，散文换个地方住 |

### 2.2 plan 外遗漏（从未收录）

| # | 遗漏 | 位置 | 形态 |
|---|---|---|---|
| 1 | 写作用域散文 | `writeScopes.ts:9-11/17-19/27-29` | `label` 三条、`location` 三条、`hostRule` 三条整句，占位符 `{host}` |
| 2 | 席级散文 | `seats.ts:8-40` | `clause` 三条整句（如 `不改别人的判定：…`）、`hostNoun` |
| 3 | 边界规则散文 | `boundaryRules.ts:10-48` | `write.form`、`fixedProhibitions[].form`、`detection.form`、`escalation.forms` 四条 |
| 4 | 命令组散文 | `commands.ts:13-98` | 每个命令组的 `purpose` 一句 |
| 5 | 路径/产物散文 | `paths.ts:56-67`、`artifacts.ts:9-10` | `reason` 两条、`note` 两条 |
| 6 | 渲染层硬编码句 | `renderBoundary.ts:168/183` | `本席未授任何命令…`、`兜底：凡…` |
| 7 | 算子 text 透传 | `operators.ts:848`、`:1074` | `statementTextEscalation` 的 `render` 是 `String(o.text)`；`sdetBrief` 的「不用于：…」是整句内容 |
| 8 | 模型 JSON 内整句 | `_shared.json:153-180` | `globalRules` 两条整句；全文件 `"text"` 共 33 处 |
| 9 | 可派生字段作第二真相 | `reviewer-ui/index.json:579-580` + `tier: readOnly` | `boundary.kind` 与 `tier` 在 18 席**实测**一致（policy ⇔ sdet/producer、default ⇔ readOnly），但这是样本巧合、不作派生依据；派生式取 `writes(m)`（§10 第 3 条） |
| 10 | 渲染不到的树 | 18 席都有 `sections.escalation`，但非 policy 席直接 `return []`（`sections.ts:629`） | 9 棵死树 |
| 11 | 审计视图未建 | gate-record §5.5 | `output/registry/operator-audit.json` 标「待建」 |
| 12 | 新标准返工点 | 上游 PRD §11 第 1/2/3 条未签 | `capabilities[]` 将替换 `duty.action`；现在迁 `duty` 必返工 |

## 3 根因

1. **迁移粒度停在「段」，没到「句」**：段迁完只证明段函数不再拼字符串，不证明句子由结构派生。
2. **真相有三层**：模型 JSON、政策 TS 定义层、模板槽；Task 8 只管第一层。
3. **门只验形态**：槽集合一致、必填键、产物哈希；没有「这句话是否可判」的门。
4. **用「产物不变」代替「结构派生」**：只要字节不变，把整句从段函数搬进算子也算通过。

## 4 目标与非目标

### 4.1 目标

1. **每句可判**：句子由结构字段 + 固定句式算子产出；政策层字段不得存整句。
2. **单一源**：可派生字段（如 `boundary.kind`）删除；同一语义只有一处。
3. **门可阻断**：散文门与结构派生门进 `npm run check`，不是报告。
4. **与上游对齐**：`capabilities` / `dimension` 先定稿，再迁 `duty`。

### 4.2 非目标

- 不改产物文案（除明确标注的批次，单独提交并重签基线）。
- 不引入外部 schema 库。
- 不在本期处理 rule 卡与 skill 正文（各自另立项）。
- 不做「自动改写散文」的 LLM 方案；全部静态。

## 5 新标准（每条都要有可观察形态）

| 标准 | 判据形态 | 反例 |
|---|---|---|
| S1 零散文 | **按字段白名单判**（`label` / `location` / `hostRule` / `clause` / `purpose` / `reason` / `note` / `form` / `forms.*`）：含 `。`/`；`/`，`、长度 > 24、或含反引号 → 红；`commands.verbs` 显式豁免 | `hostRule: '不得写 \`progress.md\`（只由{host}写…）'`、`escalation.forms` 四条 |
| S2 结构派生 | 该句的 carriers **只含** `text` 透传算子（声明 `args.text` 且 `textReason==='logic-carrier'`，实际传了字符串）→ `TEXT_PASSTHROUGH`；**只含带 `fallback:true` 的 `layout:text`** → `NO_CARRIER`；合法排版句（无 fallback）不判红 | `statementTextSequence({ text: 三句.join('\n') })`、`statementTextBan({ text: renderBan(...) })` |
| S3 单一源 | `boundary.kind` 存在且 ≠ `writes(m)` 派生值 → 红；**不以 `tier` 作判据**（`tier` 只反映工具授予） | `kind: "default"` 但 `writes(m)` 为真 |
| S4 零 any | 新算子声明 `accepts`；不得出现 `any` / `as unknown as` | 见 P5 入参契约 |
| S5 唯一出口 | 段只能走 `sectionOf` 或算子；段函数内不得出现中文句面 | `sections.ts:484` 的 `动作：对…做…` |

## 6 方案

### 6.1 执行顺序（不可颠倒）

```
签上游 PRD §11 第 1/2/3 条  →  政策层结构化（S1）  →  段迁移（Task 2–6 v2）  →  门切阻断（Task 7 v2）
```

理由：`capabilities[]` 决定 `duty` 的目标形状；政策层不先结构化，`permissions`/`ban` 迁移只是把散文搬进树。

### 6.2 政策层结构化（plan 从未覆盖的部分）

| 现状字段 | 目标结构 | 出句方式 |
|---|---|---|
| `writeScopes.hostRule` | `{ artifact: 'progress.md', owner: 'host', mode: 'transcribe-from-owners' }` | 句式算子按 `owner` 取席位显示名 |
| `writeScopes.label` | 由 `forms[].path` + 席位产物派生 | 拼接，不存整句 |
| `seats.clause` | `seat.clause: { kind, artifact? }` 或并入模型 JSON | 句式算子 |
| `boundaryRules.forms` | `obligations[]`（已有 `actor`/`when`） | `actor`/`when` → 句式算子；句子不再存 `forms` |
| `commands.purpose` | 短标签（≤ 12 字，进共享词表） | 标签直出 |
| `paths.reason` / `artifacts.note` | 短标签 + `owner` 引用 | 标签直出 |
| `renderBoundary.ts:168/183` | 算子参数（`hasCommand` / `hasIgnored`） | 算子内固定句式 |

### 6.3 段迁移 v2（Task 2–6 的改法）

| 段 | 依赖 | v1 做法 | v2 要求 |
|---|---|---|---|
| `duty` | 上游 PRD §11 第 1/2 条签字 | 三行 `para` | 按 `capabilities[]` 六槽出句；不得整句塞 `para` |
| `conflict` | 无 | `bullets` | `order` + `cases[].result` 结构化；禁止 `statementTextSequence({ text })` |
| `permissions` | 6.2 的写作用域结构化 | `bold` + `bullets` | 档位事实由 `tier` + `writeScope` 派生；禁止 `renderAuthority` 整句 |
| `ban` | 6.2 的边界规则结构化 | `bold` + `para` | 四组由 `pathGroups` / `forbiddenGroups` 派生；禁止 `renderBan` 整句 |
| `must` | `globalRules` 拆条 | `bullets` | `globalRules` 每条须带 `criterion`，句子由算子出 |

### 6.4 门（新增/替换）

| 码 | 判据 | 阻断级别 |
|---|---|---|
| `POLICY_PROSE` | S1：政策层字段含整句 | 红 |
| `NO_CARRIER` | S2：该句 carriers 全为**带 `fallback:true`** 的 `layout:text`（合法排版句不判红）| 红 |
| `TEXT_PASSTHROUGH` | S2：该句 carriers 只含 text 透传算子（树侧 `args.text` + 渲染侧 `attribution.json` 两路，实测 279 句） | 红（P5 后） |
| `DERIVABLE_FIELD` | S3：可派生字段与源字段同现 | 红 |
| `SECTION_PROSE` | S5：段函数内有中文句面 | 红 |
| `DEAD_SECTION_TREE` | 有 `sections.<段>` 但该席永不渲染该段 | warning |
| `LEGACY_SECTION` | `sections.<段>` 缺失且该段有产出 | 红（Task 7 v2 切） |

`DEAD_SECTION_TREE` 与 `LEGACY_SECTION` 可由现有 `coverage-matrix.mjs` 的 `rendered` / `consumed` 口径派生，不另建第二套统计。

**`NO_CARRIER` 与 `TEXT_PASSTHROUGH` 必须分开**：原判「carriers 为空」会被归属表的 `layout:text` 兜底恒绿（`attribution.mjs:64`），故改判「全为**带 fallback** 的 `layout:text`」（不带 fallback 的是标题/表头等合法排版句，不能判红）；透传承载实测 279 句，另走 `TEXT_PASSTHROUGH`，且只收 `textReason==='logic-carrier'` 的算子（复核见 §12）。`UNATTRIBUTED_SENTENCE` / `STALE_ATTRIBUTION` 四计数不得作为「已结构派生」的验收依据。

### 6.5 数据清理

- 删 `boundary.kind`，派生式为 `writes(m)` 四条件（`src/docgen/models/agents/verify/checks.ts:510-511`），不是 `tier`；
- **联动点清单**（删除前必须同批改）：3 处 gating（`sections.ts:603` / `:618` / `:629` 改 `writesOf(M)`）+ 7 处测试断言（`boundary-source.test.ts:52/67/75/82`、`render-sections.test.ts:65`、`command-single-source.test.ts:17`、`boundary-write-policy.test.ts:21`）；`writes` 从 `checks.ts` 提到共享导出，禁止在 `.mjs` 写第三份；
- 删非 policy 席的 9 棵 `sections.escalation` 死树，或在门里以 `DEAD_SECTION_TREE` 告警；
- 确认 `boundaryText`、`DEFAULT_BOUNDARY` 无残留（均已 0 命中）。

### 6.6 技术方案总览

三条不变式，所有改动都归到这三层之一：

| 层 | 只许放什么 | 不许放什么 | 落点 |
|---|---|---|---|
| 模型 JSON（`data/.../index.json`） | `sections.<段>` 节点树；树里只放取值/判定/出句算子 | 整句、`**`、标点排版 | `sectionOf` 唯一出口 |
| 政策定义层（`policy/definitions/*.ts`） | 结构字段 + 短标签（≤ 12 字） | 整句、占位句子模板 | 新增 `policyFacts.ts` 导出归一视图供门扫描 |
| 出句算子（`shared/operators.ts`） | 固定句式 + 结构化 `args` | `args.text` 自由文本 | `OPERATORS` 登记 + `operator-cases.json` |

流程固定为：**结构字段 → 出句算子 → 节点树引用**。任何一步出现「把整句存起来再搬」，都判 `TEXT_PASSTHROUGH` 或 `POLICY_PROSE`。

### 6.7 数据结构（目标形态）

#### 6.7.1 写作用域

```ts
// policy/definitions/writeScopes.ts
export interface WriteScopeFacts {
  roleKind: string                       // 短标签：评审席 / 测试设计 / 程序主持
  location: { kind: 'reviewLedger' | 'specDir' | 'hostLedger' }
  hostRule?: {                           // 句子由 writeOwnerRule 出，不存整句
    artifact: string                     // 'progress.md'
    owner: 'host' | string               // 'host' → 取 hostNoun
    mode: 'transcribe-from-owners' | 'owner-only'
  }
  excludePathItems: string[]
  hostNoun?: string
}
```

`label` 不再存整句：产物名由 `permissions.write.allow` + `forms[].path` 派生，目录描述由 `location.kind` 出句。

#### 6.7.2 席级子句

```ts
// policy/definitions/seats.ts
export type SeatClause =
  | { kind: 'transcribe'; artifact: string }        // 你在 `round-check.md` 核转录是否逐字一致
  | { kind: 'no-signoff' }                          // 本席不核签
  | { kind: 'no-replace-verdict' }                  // 不改别人的判定
export interface SeatFacts {
  display: string
  roleKind?: string
  clause?: SeatClause
  hostNoun?: string
  writeScope?: string                                   // 保留：非散文，指向 WriteScopeFacts 键
  escalationWriter?: { slug: string; artifact: string } // 保留：决定越界处置的「由谁写」句
}
```

#### 6.7.3 边界规则

```ts
// policy/definitions/boundaryRules.ts —— 删掉 form / forms，只留结构
export interface EscalationObligation {
  id: 'record' | 'recompute' | 'restore' | 'baseline'
  actor: 'violator' | 'independent' | 'user'
  when: 'always' | 'recoverable' | 'unrecoverable'
  agentForbiddenVerbs?: string[]
}
export interface BoundaryRules {
  write: { policy: 'denyByDefault'; allowSource: string; denySources: string[] }
  command: { allowSource: string; denySource: string; envGroup: string; match: 'longestPrefix' }
  detection: { states: { id: string; label: string; visible: boolean }[] }
  escalation: { recordFields: string[]; obligations: EscalationObligation[] }
  fixedProhibitions: { id: string; say: 'not-do' | 'no-power' }[]   // 标签取 permissionGroups[id].label
  permissionLabelFallback: Record<string, string>
}
```

#### 6.7.4 命令、路径、产物

| 现状 | 目标 |
|---|---|
| `commands.purpose`（整句） | 短标签 ≤ 12 字，进共享词表；`verbs` 保持命令字面不动 |
| `paths.SIGNOFF_LEDGER.reason` / `DATA_ROOT.reason`（整句） | `reasonId` 枚举 + 短标签；句子由 `writeForbid` 算子拼 |
| `artifacts.note`（整句） | `share: 'same-section'` 枚举 |

#### 6.7.5 渲染层硬编码

`sections.ts` 里所有中文句面（`动作：对…做…`、`时机：…。`、`出现即违反。`、`判断与本席冲突时…`）改为算子调用；`renderBoundary.ts:168/183` 两句改为 `detectionCmd({hasCommand})` 与 `writeFallback({exceptions})`。

### 6.8 出句算子（命名与契约）

新增算子一律遵守 P5：声明 `accepts`、零 `any`、禁止 `args.text`。

| 算子 | args（结构化） | 出句示例 |
|---|---|---|
| `writeOwnerRule` | `{ artifact, owner, mode }` | `不得写 \`progress.md\`（只由议长写，内容由议长从责任席的产出转录）` |
| `fixedProhibition` | `{ id }` | `不裁决他人分歧` / `无中断评审的权力` |
| `detectionBlindText` | `{ hidden: string[] }` | `被 gitignore 的路径、已提交写与写后还原都看不见——检测门强化留待后续任务。` |
| `escalationObligation` | `{ obligationId, recordFields }` | 按 `actor` / `when` 选句式，不存整句 |
| `writeForbid` | `{ pathGroups }` | 由禁写项逐条拼 `不得写 X（Y）。` |
| `writeFallback` | `{ exceptions: string[] }` | `兜底：凡 …一律视为禁止写入` + 例外子句 |
| `capabilityAction` | `{ capabilityId }` | 按 `capabilities[]` 六槽出句（依赖上游 PRD 签字） |
| `conflictPriority` | `{ order: string[] }` | `优先级：A > B > C。` |
| `conflictCase` | `{ result }` | `…判断与本席冲突时…，并写明…。` |
| `permissionTier` | `{ tier, capabilities }` | `档位事实：本卡实际权限 = \`sdet\` 档：… **整档授予**。` |
| `banWriteSources` / `banCommands` / `banDenyDefault` | `{ groups }` / `{ allow }` | 四组各一算子，句子由组名与清单拼 |
| `mustTiming` / `mustRule` / `mustLanding` | `{ scene, moment, repeat }` / `{ criterion }` / `{ landing }` | 时机、规则、写回三句 |

登记要求：`operator-cases.json` 至少 3 个案例、`npm run ops:freeze`、`npm run index:write`。

**与现有注册表的关系（施工前必须逐条标状态）**：`permissionTier`（现 `{ tier, tools }`）、`mustTiming`（现 `args.text`）、`writeForbid` / `writeFallback` / `escalationObligation`（现为 `renderBoundary.ts` / `boundaryInterpreter.ts` 的函数）**不是新增**，是**改造或取代**；`dutyConstraint` 为示意名，未进注册表前不得施工。

### 6.9 段迁移的数据示例

```json
"sections": {
  "duty": {
    "layout": "section",
    "props": { "title": "职责" },
    "children": [
      { "layout": "sentence", "children": [{ "op": "seatDescription" }] },
      { "layout": "sentence", "children": [{ "op": "capabilityAction", "args": { "capabilityId": "review-issue-card" } }] },
      { "layout": "sentence", "children": [{ "op": "dutyConstraint" }] }
    ]
  },
  "ban": {
    "layout": "section",
    "props": { "title": "禁止事项" },
    "children": [
      { "layout": "bold", "children": [{ "layout": "term", "props": { "id": "ban.write" } }] },
      { "layout": "para", "children": [{ "op": "writeForbid" }] }
    ]
  }
}
```

`term` 只取共享词表短标签（默认 `vocab` 表），不承载句子。策略层清单由调用点注入（同 `sections.ts:609` 的 label 注入方式），**树里不写 `policy.*` 字符串**。示例中的 `capabilityId`、`term.id` 与算子名（如 `dutyConstraint`）均为示意，落地时以 `capabilities[]` 实际 id、`_shared.vocab` 键与 `OPERATORS` 注册表为准。

### 6.10 门实现（静态扫描）

新增 `scripts/common/checks/prose-scan.mjs`，一个文件四条判据，全部读结构化数据、不解析 Markdown（`walkNodes` / `walkFacts` / `writesOf` 为示意函数名）：

```ts
// 1) TEXT_PASSTHROUGH：两个面都扫（模型树 + 渲染期归属表）
//    279 句的基线来自渲染期，树侧单独扫恒为 0（评审核对 BE-1-01 / AI-1-01）
//    只收「逻辑承载 + text 透传」的算子：noun-only 的 args.text（如 landingNote）是标签，不是散文，计入会把 279 撑大
const TEXT_OPS = new Set(
  Object.entries(OPERATORS)
    .filter(([, s]) => 'text' in s.args && s.textReason === 'logic-carrier')
    .map(([id]) => id),
)

// 1a) 树侧：节点 args.text 是字符串
walkNodes(sections, (node) => {
  if (TEXT_OPS.has(node.op) && typeof node.args?.text === 'string') {
    findings.push(`TEXT_PASSTHROUGH:${seat}:${node.op}`)
  }
})

// 1b) 渲染侧：该句 carriers 全是 text 透传算子
for (const row of attributionRows) {
  if (row.carriers.length && row.carriers.every((c) => TEXT_OPS.has(c.op))) {
    findings.push(`TEXT_PASSTHROUGH:${file}:${row.sentence}`)
  }
}

// 2) NO_CARRIER：carriers 全为「带 fallback 的 layout:text」
//    不带 fallback 的 layout:text 是合法排版句（标题 / 表头 / 短标签），不能判红
for (const row of attributionRows) {
  if (row.carriers.length && row.carriers.every((c) => c.op === 'layout:text' && c.fallback === true)) {
    findings.push(`NO_CARRIER:${file}:${row.sentence}`)
  }
}

// 3) POLICY_PROSE：路径前缀匹配（不能用 lastKey，嵌套 forms.* 会漏）
const PROSE_FIELDS = new Set(['label', 'location', 'hostRule', 'clause', 'purpose', 'reason', 'note', 'form'])
const isProse = (s: string) => [...s].length > 24 || /[。；，]/.test(s) || s.includes('`')
walkFacts(POLICY_FACTS, (path, value) => {
  if (path.includes('verbs')) return                        // commands.verbs 显式豁免
  if (!(path.includes('forms') || PROSE_FIELDS.has(lastKey(path)))) return
  if (typeof value === 'string' && isProse(value)) findings.push(`POLICY_PROSE:${path.join('.')}`)
})

// 4) DERIVABLE_FIELD：boundary.kind 与 writes(m) 不一致
if (has(model.boundary, 'kind') && model.boundary.kind !== (writesOf(model) ? 'policy' : 'default')) {
  findings.push(`DERIVABLE_FIELD:${seat}:boundary.kind`)
}
```

落点：`check-expressiveness.mjs` 的 findings 合并；`--check` 模式阻断。`LEGACY_SECTION` / `DEAD_SECTION_TREE` 复用 `coverage-matrix.mjs` 的 `rendered` / `consumed`，不另建统计。

### 6.11 批内验证与回滚

| 步 | 命令 | 判据 |
|---|---|---|
| 先取证 | `Get-ChildItem output/agents,output/rules -Filter *.md \| Get-FileHash` → `tmp/hashes/<批>-before.json` | 19 份齐全（18 agent + 1 rule） |
| 跑扫描 | `node scripts/common/checks/prose-scan.mjs --report` | 记录本批目标计数（`TEXT_PASSTHROUGH` / `POLICY_PROSE` / `NO_CARRIER` / `DERIVABLE_FIELD`） |
| 生成 | `npm run agents:generate` | 产物写入 |
| 比对 | 再取哈希 → `Compare-Object` | 零 diff 批必须为空；改文案批须附「逐句 before/after + 每个 carrier 前后变化」并逐行记入 gate-record |
| 基线 | `npm run agents:baseline:update --seat <席>` | 只重签本批改动席 |
| 门 | `npm run check` | 末行 `check 全部通过` |
| 回滚 | `git revert <本批 commit>` | 产物与基线一起回退 |

### 6.12 与旧 plan 的对应

新 plan 任务编号重排（T0 扫描器 / T1 写作用域·命令·路径 / T2 边界规则·permissions·ban / T3 duty·conflict / T4 must / T5 收口），旧 plan 标「被取代」，其 Task 0 的接线成果在新 plan 中作为现有基线引用，不重复实施。

## 7 分片

| 片 | 内容 | 产物影响 |
|---|---|---|
| P0 | 只读扫描器：`POLICY_PROSE` / `NO_CARRIER` / `TEXT_PASSTHROUGH` 原型，产出存量清单（不改代码路径） | 零 |
| P1 | 政策层结构化（写作用域 + 命令 `purpose` + 路径 `reason`） | 卡面文案可能变，单独批次重签基线 |
| P2 | 边界规则结构化 + `permissions` / `ban` 迁移 | 9 席文案变 |
| P3 | `duty` / `conflict` 迁移（等 `capabilities` 签字） | 18 席文案变 |
| P4 | `must` 迁移 + `globalRules` 拆条 | 18 席文案变 |
| P5 | 收口：切阻断、删残留、建 `operator-audit.json` | 零 |

每片验收：`npm run typecheck`、`npm run check`、19 份产物哈希比对、`coverage-matrix.mjs` 对应行达标；结构化批次另加 `TEXT_PASSTHROUGH` 计数下降（目标 0）。四计数只作旁证，不作验收依据（§12）。

## 8 产物与基线影响

- P1–P4 会改产物：每片单独提交，`gate-record` 逐行写明变更，`agents:baseline:update --seat` 逐席重签。
- 基线口径有洞（§2.1 第 5 条）：`sections` 不在 `_baseline.json` 的比对字段内，必须依赖产物哈希，不能只跑 `baseline:check`。
- 回滚按片 `git revert`。

## 9 风险

| 风险 | 处置 |
|---|---|
| 政策层结构化导致文案全变 | P1 单独成批；先出「改前/改后」逐句对照再落地 |
| `capabilities` 未签就迁 `duty` | 顺序锁死：P3 在签字后 |
| 门误报（中文标点判定过粗） | S1 先以 warning 跑一轮，存量清零后转红 |
| `attribution` 口径未复核 | 列为待决第 2 条，复核前不把四计数当验收依据 |

## 10 待决与建议（待签字）

> 签字状态（2026-12-04）：第 2 条已关闭；第 1/3/4 条已复核、具备签字条件；第 5 条已按实际 plan 修正后具备条件。

| # | 问题 | 建议 | 理由 |
|---|---|---|---|
| 1 | S1 的阈值与判据形态 | **已复核，判据要改**：长度 > 24 **或** 含 `。；，` **或** 含反引号 → 红，但**必须按字段白名单判**（`label` / `location` / `hostRule` / `clause` / `purpose` / `reason` / `note` / `form` / `forms.*`），并**豁免 `commands.verbs`**：全文件扫描会把 5 条命令字面（如 `scs ledger numbers <评审目录>`）误判成散文。**12 字只作短标签建议、不进门**（2026-12-04 确认）；承接见 spec §6、§11.2，基线改「首次 `--report` 实测」（A13） | 纯长度会漏短句，纯标点会漏无标点长句；文件级扫描已实测有误伤 |
| 2 | `attribution` 到底是段级还是算子级 | **已复核（结论见 §12）**：数据是算子级，门 L3 只做「句子是否在表里」的集合比对，不看 `carriers`；S2 改判「承载者 op 不得是 text 透传」 | 实测 1347 句中 279 句仅由 `statementText*` 承载，门仍报 0 |
| 3 | `boundary.kind` 删除还是改名 | **删除**，派生式是 `writes(m)` 四条件（`seat.artifacts` / `permissions.write.allow` / `defaultLanding` / `duty.action.landingMode==='file'`，见 `src/docgen/models/agents/verify/checks.ts:510-511` 与 `boundary-source.test.ts:40-44`）；`tier` 只反映工具授予，与写落点无因果。**联动点见 spec §11.4 与 plan T5**（3 处 gating + 7 处测试断言 + `writes` 单源） | 18 席 kind 与 `writes` 全一致；`write.allow` 单条不一致（1 席），说明四条件不可简化 |
| 4 | 政策层字段留在 TS 还是搬进模型 JSON | **留在 TS 定义层**，但只存结构字段与短标签；落点 `src/docgen/builders/agents/policy/facts.ts`（spec §11.1、plan T1 Step 1） | 已复核：`rg -l "policy/definitions" src` → 11 个文件（含运行时 `decideWrite`、`validatePolicy` 的模型↔策略对账）；搬进 JSON 会让「对账」变成拿同一份数据自证 |
| 5 | Task 编号延续还是另立 plan | **另立 `2026-12-04-agent-card-prose-elimination.md`**（已建）；旧 plan（`2026-12-01-task8-agent-data-migration.md`）头部已标「已被取代」；gate-record 保留；**新 plan 在 T0 Step 4b 登记进 `docs/superpowers/plans/current.json`（`status: 进行中`）** | 旧 plan 的 Task 1 已取消、编号链断裂，且它从未登记，`check:plans` 对它 0 覆盖 |

## 11 证据索引

| 路径:行 | 原文（子串） |
|---|---|
| `docs/devworkflows/20261202082906-task8-section-migration/gate-record.md:5` | `> 状态：Task 0 已完成；Task 1～7 待执行。` |
| `docs/superpowers/plans/2026-12-01-task8-agent-data-migration.md:6` | `把 18 席里仍由代码硬拼的 6 个段` |
| `docs/superpowers/plans/2026-12-01-task8-agent-data-migration.md:25` | `L3 四计数是恒真值` |
| `docs/superpowers/plans/2026-12-01-task8-agent-data-migration.md:58` | `fields` 只含 `must/never/predicates/records` |
| `src/docgen/models/agents/render/sections.ts:484` | `动作：对${a.objects.join('与')}做${a.scope}${a.verb}` |
| `src/docgen/models/agents/render/sections.ts:605` | `text: renderAuthority(M.seat.id, M),` |
| `src/docgen/models/agents/render/sections.ts:624` | `opText('statementTextBan', { text: renderBan(M.seat.id, M) })` |
| `src/docgen/models/agents/render/sections.ts:629` | `if (M.boundary?.kind !== 'policy') return []` |
| `src/docgen/builders/agents/policy/definitions/writeScopes.ts:11` | `hostRule: '不得写 \`progress.md\`（只由{host}写` |
| `src/docgen/builders/agents/policy/definitions/boundaryRules.ts:10` | `form: '除「权限」段所列落点外` |
| `src/docgen/builders/agents/policy/definitions/seats.ts:22` | `clause: '不改别人的判定：` |
| `src/docgen/builders/agents/policy/definitions/commands.ts:13` | `purpose: '本仓提交前自检` |
| `src/docgen/models/shared/operators.ts:848` | `render: (o) => String(o.text ?? '')` |
| `src/docgen/models/shared/operators.ts:1074` | `；不用于：修改业务代码、写实现方案` |
| `data/docgen/models/agents/jsons/_shared.json:153` | `"globalRules": [` |
| `data/docgen/models/agents/jsons/reviewer-ui/index.json:580` | `"kind": "default"` |
| `src/docgen/models/agents/render/index.ts:7` | `ReviewerModel: ['frontmatter', 'duty', 'must', 'never',` |
| `scripts/common/tools/attribution.mjs:3` | `归属粒度 = 算子` |
| `scripts/common/tools/attribution.mjs:5` | `段内没有节点树（legacy 段）时 carriers 为空` |
| `scripts/common/checks/check-expressiveness.mjs:109` | `for (const s of sentences) if (!attributed.has(s)) findings.push(\`UNATTRIBUTED_SENTENCE` |
| `scripts/common/checks/check-expressiveness.mjs:140` | `UNATTRIBUTED_SENTENCE=${n('UNATTRIBUTED_SENTENCE')} STALE_ATTRIBUTION=` |

## 12 复核记录：attribution 口径（2026-12-03）

### 12.1 两条说法的原话

| 来源 | 原话 | 说的是什么 |
|---|---|---|
| plan:25 | `L3 四计数是恒真值，不构成算子级完备证据` | **门的判据效力** |
| attribution.mjs:3 | `归属粒度 = 算子 … 按字符区间回切句子` | **归属数据的生成粒度** |

### 12.2 代码事实

1. `attribution.mjs:80-84` 用 `collectOpTexts(...)` 收集每个 op 节点的文本，`rowsOf` 按字符区间把它回切成句子 → 数据确实是**算子级**，`origin` 是算子 id（实测如 `statementTextSequence` / `statementTextBan`）。
2. `check-expressiveness.mjs:105-110` 的 L3 只做两件事：`attributed = new Set(rows.map(r => r.sentence))`，再比 `sentences` 是否存在 → **完全不读 `carriers`**。
3. 所以「有承载者」与「句子在表里」被混为一谈：只要句子进了表，L3 就放过。

### 12.3 实测

```
node -e "const t=require('./output/registry/attribution.json');const rows=Object.values(t).flat();const pass=rows.filter(r=>r.carriers.length&&r.carriers.every(c=>/^statementText/.test(c.op)));const o={};for(const r of pass){const k=[...new Set(r.carriers.map(c=>c.op))].join('+');o[k]=(o[k]||0)+1};console.log('rows',rows.length,'allStatementText',pass.length);console.log(JSON.stringify(o,null,1))"
  → rows 1347 allStatementText 279
    statementTextSequence 108 / statementTextGlobalRule 36 / statementTextPermissionTier 27 / statementTextBan 108
node scripts/common/checks/check-expressiveness.mjs --report
  → expressiveness ok（report）UNMAPPED_STRUCTURE=0 OPERATOR_UNJUDGED=0 UNATTRIBUTED_SENTENCE=0 STALE_ATTRIBUTION=0 ATTRIBUTION_MISSING=0
```

### 12.4 结论

- **不是文档与代码打架，是「数据粒度」与「判据粒度」被混谈**。plan 的结论成立：四计数证明不了算子级完备。
- 但真正的缺口不是「无承载者」，而是「承载者是 `text` 透传」：`statementText*` 一个算子承载 3–4 句、文本由段函数拼装，L3 仍判通过。
- 因此 §5 的 S2 已改为可机判形态：**carrier op 若声明 `args.text`（`textReason==='logic-carrier'`）且调用点传了字符串 → `TEXT_PASSTHROUGH`**；`NO_CARRIER` 只用于「全为带 `fallback:true` 的 `layout:text`」。
- 复核前不得把 `UNATTRIBUTED_SENTENCE=0` 当作「已结构派生」的证据——这条现在写进 §2.1 第 4 条。

## 13 复核记录：§10 剩余四条（2026-12-03）

| # | 待签项 | 复核结论 | 证据（命令 → 结果） |
|---|---|---|---|
| 1 | S1 阈值与判据形态 | 判据可用，但必须**字段级 + 排除 verbs**：文件级扫字符串实测 56 处命中，其中 5 条是命令字面（`scs ledger gate <评审目录>/progress.md` 等），属误伤；散文侧命中项与 §2.2 清单一致，另补 `writeScopes.location` 三条 | 扫描脚本：policy 定义层 8 文件 + `renderBoundary.ts` + `boundaryInterpreter.ts`，单引号字面量含中文且 `len>24 / [。；，] / 反引号` → 56 条；逐条看 5 条为 verbs |
| 2 | `boundary.kind` 去留 | 可删，派生式 = `writes(m)` 四条件；`tier` 与写落点无因果，不作判据 | `node -e` 比对 18 席：kind 与 `writes` 全一致；与 `permissions.write.allow` 不一致 1 席（`senior-sdet`：`writeAllow=0`、`landingMode="file"`、`kind="policy"`） |
| 3 | 政策层留 TS 还是搬 JSON | 留 TS；搬走会让「模型↔策略对账」失去独立性 | `rg -l "policy/definitions" src` → 11 个文件（含 `decideWrite` 运行时与 `validatePolicy` 对账） |
| 4 | 旧 plan 延续还是另立 | 另立，并**登记 `current.json`**；旧 plan 从未登记 | `rg "task8\|agent-data-migration" docs/superpowers/plans/current.json` → 0 命中；`check-current-plans.mjs:5-19` 只校验清单内条目 |

仍待用户拍板的是「采用哪条」而不是「事实是什么」：四条的建议均未被推翻，只修正了判据形态与派生式。
