# agent 卡「0 散文」收口：技术设计（spec）

> 状态：待审。输入：`docs/prd/20261203221650-agent-card-prose-elimination.md`（下称 PRD）+ `docs/superpowers/specs/2026-12-04-agent-card-prose-elimination-testcase.md`（下称 TC，44 条）。
> 范围：`src/docgen/models/agents/`、`src/docgen/builders/agents/policy/`、`scripts/common/checks/`、`data/docgen/models/agents/jsons/`、`output/agents/*.md` 与 `output/rules/*.md`（后者只作哈希比对）。
> 不写业务代码；本文只定义怎么做、失败面、验收与回滚。

## 0 术语

| 术语 | 中文解释 |
|---|---|
| 散文 | 直接存在字符串里的整句规则文案（含 `。；，` 或长度 > 24），不可由结构字段派生 |
| 结构字段 | 枚举、id、路径、短标签（≤ 12 字）等可判定值 |
| 透传算子 | 声明 `args.text` 且 `textReason === 'logic-carrier'` 的出句算子（如 `statementTextBan`） |
| 承载者（carrier） | 归属表里产出某句的算子；`layout:text` 表示由排版兜底 |
| 兜底承载（fallback） | 段有节点树、但该句没有算子承载时补的 `layout:text` 标记 |
| 恒绿 / 恒红 | 门在真实数据上永远通过 / 永远失败，两种失效 |
| `writes(m)` | 四条件派生的写落点判定：`seat.artifacts` 非空 / `permissions.write.allow` 非空 / `defaultLanding` / `duty.action.landingMode === 'file'` |

## 1 背景与目标

Task 8 只完成接线（`docs/devworkflows/20261202082906-task8-section-migration/gate-record.md:5` 原文 `> 状态：Task 0 已完成；Task 1～7 待执行。`），`duty`/`must`/`conflict`/`permissions`/`ban` 五段仍由段函数拼句；政策层（`writeScopes`/`boundaryRules`/`commands` 等）整句散文未纳入任何计划（PRD:36-51）。

目标（对应 PRD §4.1）：把「句子」变成「结构字段 + 固定句式算子」的产物，并让四个失效形态（恒绿、恒红、漏检、误伤）都有可机判的门拦住。

## 2 范围与非目标

**范围内**：新增 `prose-scan` 扫描器与七码判据；`policyFacts` 归一导出；五段迁移与段函数去句面；`boundary.kind` 删除与 `writes` 单源；新算子契约；批内验证。

**非目标**：rule 卡与 skill 正文；上游 PRD 正文改写；产物措辞的语义变更（只允许句式变化）；LLM 自动改写散文。

## 3 输入与输出

| 项 | 输入 | 输出 |
|---|---|---|
| 扫描器 | `--root`（默认仓库根）、`--facts`（可选，注入 `POLICY_FACTS` JSON）、`--attribution`（默认 `output/registry/attribution.json`）、`--report`/`--check` | findings（`code` + `seat`/`artifact`/`sentence`）、计数行、退出码 |
| 迁移 | 18 席 `index.json`、政策定义层 | 五段节点树、产物、`_baseline.json`、哈希清单 |
| 门集成 | `scripts/check-all.mjs` | `npm run check` 末行通过/失败 |

## 4 状态与转移

```text
S0 扫描器可用（--report）
  → S1 政策层结构化（POLICY_PROSE 清零）
  → S2 边界规则结构化 + permissions/ban 迁移（TEXT_PASSTHROUGH 下降）
  → S3 duty/conflict 迁移（需上游签字）
  → S4 must 迁移
  → S5 切 --check 阻断 + 删 boundary.kind + 建 operator-audit
```

不可逆点：S5 切红后回退需同时回退 `check-all.mjs` 与门实现；每步一个 commit，`git revert` 可单步回滚。

## 5 失败面与边界

| # | 失败面 | 表现 | 处置 |
|---|---|---|---|
| 1 | 扫描面错位 | 只扫模型树 → `TEXT_PASSTHROUGH` 恒 0（树里 0 个 `statementText*` 节点） | 双面扫描：树侧 + `attribution.json` 的 `carriers[].op`（PRD:273-325） |
| 2 | 兜底掩蔽 | `carriers` 永不为空 → `NO_CARRIER` 恒绿 | 判「全为带 `fallback:true` 的 `layout:text`」 |
| 3 | 过度收窄 / 放宽 | `TEXT_OPS` 收全部 `args.text` → 计入 noun-only，279 基线漂移 | 收 `textReason === 'logic-carrier'`（8 个） |
| 4 | 嵌套字段漏检 | `lastKey` 取不到 `escalation.forms.record` | 路径前缀匹配 `forms` |
| 5 | 误伤命令字面 | `commands.verbs` 长度 > 24 | `verbs` 显式豁免 |
| 6 | 门恒红 | 把合法标题/表头（无 fallback 的 `layout:text`）判红 | 只认 `fallback === true` |
| 7 | 夹具缺入口 | 负例需要「只跑树侧」「注入长句」等 | 扫描器提供 `--root` / `--facts`（TC 前置已标） |
| 8 | 判据失能 | 扫描 0 个产物仍报 ok | 0 对象 → 抛错退出 1（覆盖 TC-040） |
| 9 | 签字未到就迁 duty | `capabilities[]` 未定稿 → 迁完返工 | S3 前置检查上游 §11 第 1/2/3 条签字行 |
| 10 | 基线漏检 | `baseline.fields` 只比 4 字段（`kind.ts:81-85`） | 以 19 份产物哈希为主证，`baseline:check` 只作旁证 |

## 6 可观察的验收判据

| 码 | 判据（可执行） | 基线 → 目标 |
|---|---|---|
| `POLICY_PROSE` | `node scripts/common/checks/prose-scan.mjs --report` 计数；分母 = `policy/definitions/*.ts` 8 文件（不含 `renderBoundary.ts`/`boundaryInterpreter.ts`） | **基线 = 首次 `--report` 实测**（记入 T0 与 `gate-record`）→ 0；不写死推导值（原 51/56 是两套分母的粗扫读数，作废） |
| `TEXT_PASSTHROUGH` | 同上，树侧 + 渲染侧分别计数，不跨单位相加 | 渲染侧 279 → 0；树侧 0 → 0 |
| `NO_CARRIER` | 同上（`fallback:true` 行数；`rg '"fallback": true' output/registry/attribution.json` 实测 23） | 23 → 0 |
| `DERIVABLE_FIELD` | 同上（`boundary.kind` 已删则自然 0） | 0 → 0 |
| `SECTION_PROSE` | 去注释（保留字符串）后五段段函数体内 CJK 字面量 = 0；**只扫五段**（duty/must/conflict/permissions/ban），迁移前为 `warn` | 现状 > 0（warn）→ 0（S5 切 red） |
| `LEGACY_SECTION` | `coverage-matrix.mjs`：有产出的席且无树 → `legacy`，五段目标 0；`ban` 分母 9 | 五段（`ban` 9）→ 0 |
| `DEAD_SECTION_TREE` | `sections.<段>` 存在且 `rendered=false` 的格数 | 9 → 0（删死树；门为 warn 兜底） |
| 产物哈希 | 19 份（18 agent + 1 rule）前后比对 | 零 diff 批必须全等 |

## 7 依据锚

| 结论 | 锚 |
|---|---|
| 五段仍硬拼 | `src/docgen/models/agents/render/sections.ts:462-489`（duty）、`:491-520`（must）、`:534-550`（conflict）、`:589-616`（permissions）、`:618-625`（ban） |
| `ban` 只对 policy 席出段 | `sections.ts:618` 原文 `if (M.boundary?.kind !== 'policy') return [];` |
| 归属表兜底 | `scripts/common/tools/attribution.mjs:63-64` |
| 门只验句子存在性 | `scripts/common/checks/check-expressiveness.mjs:105-110` |
| `writes` 四条件 | `src/docgen/models/agents/verify/checks.ts:510-511` |
| 基线比对字段 | `src/docgen/models/agents/kind.ts:81-85` |
| 政策层整句 | `writeScopes.ts:9-11/17-19/27-29`、`boundaryRules.ts:10-48`、`seats.ts:9/15/22/29`、`commands.ts:13-98` |
| 19 份构成 | `docs/superpowers/plans/2026-12-01-task8-agent-data-migration.md:34` |
| 上游待签集合 | `docs/prd/20261203162000-agent-trigger-capability-model.md:4`、`:490` |

## 8 依赖与风险

| 依赖 / 风险 | 影响 | 处置 |
|---|---|---|
| 上游 PRD §11 第 1/2/3 条未签 | `duty` 目标形状（`capabilities[]`）未定 | S3 前检查签字行；未签则只做 S1/S2/S4 |
| 算子名尚为示意（PRD §6.8/6.9） | 施工可能按错名注册 | 落地前先冻结算子清单，与 `OPERATORS` 对账 |
| 既有 10 个 `args.text` 算子 | 迁移期 `TEXT_PASSTHROUGH` 仍高 | 按批下降，不要求一次清零 |
| 改文案批会变产物 | 基线需重签 | 单批单独 commit + `baseline:update --seat` + 逐句对照入 gate-record |
| 无独立侦探/审计命令环境 | round-check 机械项可能记「未取数」 | 审计用只读检索替代，并在 round-check 注明 |

## 9 显式假设（未确认，需用户或上游裁决）

| # | 假设 | 若不成立 |
|---|---|---|
| A1 | `prose-scan` 由 `check-expressiveness` 合并 findings（PRD:288），`--check` 才阻断 | 若改为独立门，`check-all.mjs` 需加一行 |
| A2 | S4 的 `accepts` 只对 `kind==='judge'` 强制；text 算子改由「`args` 每个键必须有 `type`」+「禁 `args.text`」两条管 | 与 PRD S4 字面有偏差，**需用户裁决**；裁决前 TC-020/021 的 text 分支标「待裁决」，不计通过（依据：`check-input-contract.mjs:187` 分母只含 L1 judge） |
| A3 | `SECTION_PROSE` 只扫 `sections.ts`（不含 rule 侧段函数；`renderBoundary.ts` 两句按 R1 改造，不进门） | rule 侧另立 spec |
| A4 | `NO_CARRIER` 只认 `fallback === true`，合法排版句不判红 | 若要求标题也判，门会恒红 |
| A5 | 上游 `capabilities[]` 形状按触发/能力 PRD §6.4，未定稿前 S3 不落地 | S3 延期，S1/S2/S4 不受影响 |
| A6 | 产物文案允许在迁移批变化，逐句对照入 `gate-record` | 若必须零 diff，则无法去句面 |
| A7 | 审计的 `scs` 类命令在无 Shell 环境下以只读检索替代，并标注「未取数」 | 具备命令环境时应补跑 |
| A8 | **判据失能一律退出 1**（0 产物 / 0 句 / 0 树对象 / `TEXT_OPS` 为空），`--report` 也不例外 | 否则负例夹具与空目录都会「静默绿灯」 |
| A9 | 本 spec 新增的可判面（退出码 2、路径穿越、幂等排序、`check` 增量 ≤10%）**不进 testcase**，由 plan 的验收命令覆盖 | 若必须进 TC，另开一轮 SDET 补例 |
| A10 | `SECTION_PROSE` 的「段函数体」= `sections` 对象内 2 空格缩进的方法体，**只取五段**；判定用新写的 `stripComments()`（保留字符串/模板串），**不复用** `stripNonCode`（它连字符串一起剥，结果恒 0）；标题/连接词字面量同算红，迁移时改由数据 `props.title` / `term` 提供 | 换 AST 方案需另立 |
| A11 | `TEXT_OPS` 冻结 8 个 id（`statementText*` 中声明 `args.text` 者）；运行时派生集合 ≠ 冻结清单 → 记为一条 `TEXT_PASSTHROUGH`（`detail: TEXT_OPS_DRIFT`），防「8→7 静默收缩被当成进展」 | 新增透传算子需先改冻结清单并说明 |
| A12 | `--facts` 缺任一顶层键 → 非法（退出 2）；空子树合法（= 0 条） | 否则少给一键会静默 0 |
| A13 | `POLICY_PROSE` 不写死基线数字：基线 = T0 首次 `--report` 实测，之后每批记「本批目标 / 上批实际」 | 写死推导值会与分母脱钩（51 由 56 推得，两者分母不同） |

## 10 需求承接表

| R | 需求 | 承接 TC | 落地节 |
|---|---|---|---|
| R1 | 政策层零散文 | TC-001～007 | §11.1、§11.2、§11.3 |
| R2 | 结构派生（双面 + fallback） | TC-008～015 | §11.2 |
| R3 | 单一源（`boundary.kind`） | TC-016～019 | §11.4 |
| R4 | 零 any 与新算子契约 | TC-020～023 | §11.3 |
| R5 | 唯一出口（段函数无句面） | TC-024～026 | §11.2 |
| R6 | 五段迁移 | TC-027～032 | §11.4 |
| R7 | 数据清理 | TC-033～035 | §11.4 |
| R8 | 批内验证与回滚 | TC-036～040 | §11.7 |
| R9 | 上游接口 | TC-041～044 | §4、§8 |

**未被 TC 承接的可判面（去向，见 A9）**：退出码 2（用法错）、`--root` 路径穿越、扫描幂等（两次输出逐字节相同）、`npm run check` 增量 ≤10% → 由 plan 的验收命令覆盖。

不做 / 延后：rule 卡与 skill 正文（PRD §4.2）；`operator-audit.json` 的字段设计（另立）；S3 的六槽文案正确性（依赖 A5）。

## 11 技术方案设计

### 11.1 模块划分

| 模块 | 位置 | 职责 |
|---|---|---|
| 政策事实归一 | `src/docgen/builders/agents/policy/facts.ts`（新） | 只读导出 `POLICY_FACTS`：`writeScopes` / `seats` / `boundaryRules` / `commands` / `paths` / `artifacts`，供扫描器与出句算子共用 |
| 扫描器 | `scripts/common/checks/prose-scan.mjs`（新） | 七码判据 + 计数 + 退出码；纯函数 `scan(opts)` 与 CLI 双入口 |
| 门集成 | `scripts/common/checks/check-expressiveness.mjs` | 引入 `scan()`，findings 合并；`--check` 阻断 |
| 段迁移 | `src/docgen/models/agents/render/sections.ts` | 五段树分流已接线；删除段函数拼句 |
| 写落点派生 | `src/docgen/models/agents/verify/writes.ts`（新） | `writesOf(model)` 单源导出，供 `checks.ts`、`sections.ts`、扫描器共用 |
| 出句算子 | `src/docgen/models/shared/operators.ts` | 新增/改造算子，遵守 §11.3 契约 |
| 数据 | `data/docgen/models/agents/jsons/*/index.json` | 五段树、删 `boundary.kind` |

### 11.2 扫描器接口契约

```ts
export type ProseCode =
  | 'POLICY_PROSE' | 'TEXT_PASSTHROUGH' | 'NO_CARRIER'
  | 'DERIVABLE_FIELD' | 'SECTION_PROSE'
  | 'LEGACY_SECTION' | 'DEAD_SECTION_TREE'

export interface Finding {
  code: ProseCode
  level: 'red' | 'warn'
  seat?: string
  artifact?: string
  sentence?: string
  detail: string          // 形如 'src/...:12' 或 'section:ban'
}

export interface ScanOptions {
  root: string
  facts?: string          // 注入 POLICY_FACTS JSON，供负例夹具
  attribution?: string    // 默认 <root>/output/registry/attribution.json
  level?: 'red' | 'warn'  // 默认 red
}

export function scan(opts: ScanOptions): { findings: Finding[]; counts: Record<ProseCode, number> }
```

CLI 与退出码（A8）：

| 场景 | 退出码 | 说明 |
|---|---|---|
| `--report` 且有输入、无 red | 0 | 只打印计数 |
| `--report` 但判据失能 | 1 | 0 产物 / 0 句 / 0 树对象 / `TEXT_OPS` 为空，stderr 打 `PROSE_SCAN_EMPTY` |
| `--check` 有 red | 1 | findings 逐条打到 stderr |
| 用法错误（缺 `--root`、路径穿越、`--facts` 非法 JSON） | 2 | |

`--facts <path>`：JSON 形状与 `POLICY_FACTS` 同形（`{ writeScopes, seats, boundaryRules, commands, paths, artifacts }`），**整份替换、不做深合并**；文件与 `--attribution` 一样必须落在 `--root` 内（夹具放 `tmp/` 并把 `--root` 指向含 `tmp/` 的目录）。`level` 只用于 `--check` 的阻断阈值（`red` 默认；`warn` = 只报告不阻断），**不改变 finding 自身的 level**，`DEAD_SECTION_TREE` 恒为 `warn`。

判据实现要点：

| code | 取数面 | 判红条件 |
|---|---|---|
| `POLICY_PROSE` | `POLICY_FACTS` 对象树 | 路径含 `forms` 或末键 ∈ 白名单，且值匹配 `len>24 / [。；，] / 含反引号`；**仅** `commands` 下的 `verbs` 数组元素跳过（`forbiddenVerbs` 等不豁免） |
| `TEXT_PASSTHROUGH` | ①模型 `sections` 树的 `args.text`；②`attribution.json` 的 `carriers[].op` | ①`TEXT_OPS.has(op) && typeof args.text==='string'`；②`carriers.length>0 && carriers.every(c => TEXT_OPS.has(c.op))`；`TEXT_OPS` = `args.text` 且 `textReason==='logic-carrier'`（当前 8 个；运行时派生，但**空集即判据失能**，见 A8） |
| `NO_CARRIER` | `attribution.json` | `carriers.length>0 && carriers.every(c => c.op==='layout:text' && c.fallback===true)` |
| `DERIVABLE_FIELD` | 模型 `boundary.kind` | `kind !== (writesOf(model) ? 'policy' : 'default')` |
| `SECTION_PROSE` | `sections.ts` 经 `stripComments()`（保留字符串） | **只扫五段方法**（duty/must/conflict/permissions/ban）；区间内 CJK 字符串字面量（含模板串、含标题/连接词）出现 ≥1 处 → 红；迁移完成前 `level='warn'`，S5 切 `red` |
| `LEGACY_SECTION` | `coverage-matrix` 口径 | 有产出的席（`rendered=true`）且 `sections.<段>` 缺失；`ban` 分母 = 9 |
| `DEAD_SECTION_TREE` | 同上 | 段树存在但该格 `rendered === false`；恒 `warn` |

### 11.3 算子契约

- 新增/改造算子必须：`args` 每键有 `type`（`check-doc-nodes` 已有）；`kind==='judge'` 必须声明 `accepts`；**禁止** `args.text`；`operator-cases.json` ≥ 3 案例 + `npm run ops:freeze`。
- `TEXT_OPS` 的 8 个既有透传算子按批改造（S2/S4）；「只降不升」的判据是**每批把 `counts` 写入 `gate-record` 并与上批比对**（不靠记忆），降不降由该表判。
- 与现有同名者标「改造/取代」，不得重复注册（PRD §6.8 注）。
- `renderBoundary.ts:168/183` 两句（`本席未授任何命令…`、`兜底：凡…`）改为 `detectionCmd({ hasCommand })` / `writeFallback({ exceptions })`，计入 R1；**不进门**；验收判据：改造后 `rg -c "本席未授任何命令|兜底：凡" src/docgen/builders/agents/components/renderBoundary.ts` = 0。
- 零 any / `unknown` 由既有 `type-boundary --zero` 把关（TC-022/023），本 spec 不重复造门；`as unknown as` 与 `unknown` 归零口径以 P5 入参契约为准。

### 11.4 数据模型与迁移

1. 五段树：每席加 `sections.duty` / `conflict` / `permissions` / `ban` / `must`；`ban` 只写 policy 9 席；`duty`/`must` 属 `BLOCK_SECTIONS`（返回 `[raw(...), blank()]`）。
2. `boundary.kind`：删除；3 处 gating 改 `writesOf(M)`；7 处测试断言改用 `writes`；`writes` 提为共享导出（`verify/writes.ts`）——**同批删除** `checks.ts:510-511` 的局部 `const writes` 与 `boundary-source.test.ts:40-44` 的第三份，三处只留一份；`.mjs` 不得重写。
3. 政策层：`hostRule` → `{artifact, owner, mode}`；`label`/`location` → 结构化 + 短标签；`boundaryRules.forms` → `obligations[]`；`commands.purpose` → ≤12 字标签；`paths.reason`/`artifacts.note` → 短标签。
4. 死树：删除非 policy 席的 9 棵 `sections.escalation`（目标 `DEAD_SECTION_TREE = 0`）；未删完前该码为 `warn`。
5. 基线：`_baseline.json` 的 `fields` 不变（4 字段）；`WRITE_TIER_MISMATCH` 的 footprint 四路明细（`checks.ts:513`）在提取 `writes` 时必须保留。
6. 产物哈希 19 份为准；迁移顺序与 PRD §7 P0–P5 一致，每批单独 commit。

### 11.5 并发与幂等

扫描是纯函数：无网络、无子进程、不写盘（`--json` 除外）；同一输入两次输出逐字节一致（按 `artifact, sentence` 排序）。迁移无并发写：单进程、按批串行。

### 11.6 技术选型与依赖

Node 内置 `fs`/`path`；复用 `@seedhuang/retro-skills-utils/markdown`；不新增依赖；不复用 LLM。

### 11.7 观测与回滚

- 观测：计数行（七码各一）；每批 `--json` 落 `tmp/prose-scan.json`，并把「本批目标计数 / 上批实际」两列写入 `docs/devworkflows/20261204064716-agent-card-prose-elimination/gate-record.md`，用于判「只降不升」。
- 回滚：按批 commit `git revert`；切红（S5）单独 commit，便于先回滚门再回滚数据。

### 11.8 安全与权限

只读扫描；`--root`/`--facts` 解析后必须落在 `root` 内（防路径穿越），越界退出 2；不执行产物内容；不读凭据类文件。

### 11.9 性能预算

单遍扫描；输入规模 = 19 份产物 + 18 份模型 + 8 个政策定义文件；不设毫秒级预算（当前无基线），但要求：无重复解析（模型每席只读一次）、内存 O(行数)、`npm run check` 增量不超过现有总时长的 10%。

## 12 测试

测什么 / 为什么：七码各有正例、负例、边界（`LEGACY_SECTION`/`DEAD_SECTION_TREE` 只覆盖到单例，已在 §10 注明）；重点测两类失效（恒绿：树侧 0 节点；恒红：`fallback` 未滤）与误伤（`verbs`、合法标题）；迁移测 81 格分母、9 棵死树、19 份哈希、`writes` 单源。

测试用例文件：`docs/superpowers/specs/2026-12-04-agent-card-prose-elimination-testcase.md`（44 条，不在此内联）。
