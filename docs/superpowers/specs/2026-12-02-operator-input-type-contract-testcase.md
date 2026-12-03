# 测试用例（testcase）：算子入参类型契约

> 编写者：senior-sdet
> 独立性声明：本文件由 SDET 独立编写，评审方只提问题不代改。
> 日期：2026-12-02
> 被审对象：`docs/prd/20261202185404-operator-input-type-contract.md`（下文 `PRD:行号`）与 `docs/superpowers/specs/2026-12-02-operator-input-type-contract-design.md`（下文 `spec §X.Y`）。**锚点口径（2026-12-03 改签）**：PRD 仍按行号（`PRD:N`）；spec 一律按**章节锚**（`spec §X.Y`）。改写理由：design 稿从创建版 262 行增至 352 行，`spec:N` 经创建版 `933de325`、S2 版 `7191ae75`、现行版三版复核均无法对齐（同一句在三版行号不同，且部分锚自创建起就偏移，不存在统一偏移量），故弃用行号；多数引用仍附原文引句，可回设计稿同节逐字复核。
> 落点：`docs/superpowers/specs/2026-12-02-operator-input-type-contract-testcase.md`
> 状态：草稿（第 4 轮：已落用户裁决 U-1～U-5 的九处；N-03～N-05 原文仍未到，见 §8.6）
> 轮次记录：第 1 轮 51 条用例 + Q-01～Q-11 + G-1～G-4；第 2 轮 P1 七条 + P2 七条全改，新增 D-20 与 Q-12～Q-15；第 3 轮 P1-06（续）/ N-01 / N-02 落字、Q-12 改写；**第 4 轮：用户裁决 U-1～U-5 九处落字——TC-001（`!compose` / 48）、TC-028（9 码）、TC-009（255/19 + 338 + 逐类首行）、TC-017（`{point, source, declaredType}`）、TC-020（两轴分别判红，边界→负例）、TC-035（M0 已落地）、TC-038（S2 后 AST 轴 0 + 两轴分离）、TC-040（`accepts` 不进豁免表）、TC-043（S2 起 `--report` 注册）**。用例总数不变（51 条）；配比因 TC-020 改判负例而变为 **正 14 / 负 25 / 边 12**（负 + 边 = 37 ≥ 正 14，仍满足）。
> 本轮写作用域：仅本文件。未改 PRD / 业务代码 / `data/` / 其它 spec；未执行任何命令（本席档位无命令授权），下文所有命令均为交执行者运行的观察口径，本席读到的事实来自 Read / Grep / Glob。

## 0 术语（中文解释）

| 术语 | 中文解释 |
|---|---|
| 入参基类（`accepts`） | 算子声明「我这份入参允许哪些标量类型」的字段，取值来自 `ValueBase = string / number / boolean / string[] / number[] / Record<string, ValueBase>`（PRD:123）。注意：`ValueBase` 原文在 PRD 里是联合类型写法，本文件用「/」分隔以免与 Markdown 表格竖线冲突 |
| `domain` | 算子的分类维度，四值 `scalar` / `array` / `record` / `command`（`operators.ts:16`），只做分桶与门 3 形状比较，**不参与运行时校验**（PRD:121-123） |
| `INPUT_TYPE_MISMATCH` | 运行时「声明类型 ≠ 实际值类型」的 finding 码，形如 `INPUT_TYPE_MISMATCH:<point>:<field>`，抛出点只许两处：`schema.evalCond` 与 `walk.visit`（PRD:123） |
| 校验点（point） | 两个**稳定校验点标识**（`<模块>.<函数>`，不随行号漂移；原 `file:line` 口径 2026-12-03 退役）。`schema.evalCond` 是 rule 侧 `evalCond` 里的 `guardValue` 调用点；`walk.visit` 是 agent 侧 `visit` 里的同一守卫 |
| 取值点 | 三类需要被解析的取值位置：rule 模型的 `field`、agent 模型的 `of`、testcase 的 `input`（PRD:146） |
| 三元组 | 一次取值必须同时能说出「来源声明 + 字段 + 类型」三件事，缺一件即「未解析」（PRD:124） |
| 声明源 | 某个取值点去哪里找类型声明。testcase 的声明源 = 它所指 rule 的 `inputSchema`，不准另立第二份（PRD:146、PRD:343） |
| 分母 | 判据的分母必须是**枚举出来的取值点数**，不是「扫了多少」；分母为 0 视为判据失能（PRD:146） |
| 同源判据 | 分子分母从同一份数据算出来的判据（如「扫到的 ≠ 总数」），它永远绿；本 PRD 明令不用（PRD:146） |
| 归零集合 | 三类 `unknown` 计数：`Record<string, unknown>`、`as unknown as`、裸 `unknown`；按目录 `models/`、`infra/`、`builders/` 分列（PRD:125） |
| 基线档 | 迁移期命令 `--baseline`：只要求「不超 §2.3 基线」，允许计数非 0（PRD:307-309） |
| 终态档 | P5 之后的命令 `--zero`：三类计数必须为 0（PRD:312） |
| 豁免（waiver） | `data/docgen/registry/waivers.json` 里登记的一条「某条 finding 已知、允许放行」记录，六字段 `id` / `rule` / `file` / `reason` / `owner` / `expiresAt`（`check-waivers.mjs:16`） |
| 孤儿豁免 | 登记了的豁免 id，在**过滤前**的原始 finding 全集里找不到对应 finding——即「豁免了不存在的问题」（PRD:150、PRD:260） |
| `applyWaivers` 三件 | 豁免命中必须同时满足：完整 id（`CODE:detail`）+ `file` 路径相等 + 未过期（`check-waivers.mjs:64-70`） |
| 整句直通（passthrough） | `judge` 算子不判模型取值，只把 `args.text` 原样吐回 `render` 的形态（PRD:105-111） |
| `JUDGE_TEXT_PASSTHROUGH` | 「`judge` 源码读取 `a.text` / `o.text`」的 finding 码，分子用 AST 判，**不用 `statement` 字段**（PRD:229） |
| A / B / C 三类 | `statement: true` 的 8 条按 `judge` 实际行为分：A 真判定（3 条）、B 文本自证（4 条）、C 求值聚合（1 条）（PRD:215-219） |
| `STATEMENT_INCOMPLETE` | B 类降级为构建期校验后产生的新 finding 码，形如 `STATEMENT_INCOMPLETE:<op>:<file>:<missingMode>`（PRD:233） |
| S1 基线批 | 只上判据不修的批次：判据只跑独立脚本、**不注册进 `check-all`**、允许红，门槛是「5 条 finding 各有输出 + `_baseline.json` 无 diff」（PRD:241、PRD:286） |
| 实现前红 | 用例在实现落地之前必须失败；失败本身就是「这条判据有判别力」的证据 |

## 1 前置条件

| # | 前置 | 判据（可观察） |
|---|---|---|
| P-1 | 仓库根为 `d:\Seed\retro-skills`，工作区干净 | `git status --short` 输出为空 |
| P-2 | 所有负例注入**不改 `data/`**：夹具落 `tmp/`（`.gitignore:29` 的 `tmp/`）或单测内联对象；需要读造物的门一律用 `--root <tmp 副本>` | 每个用例执行后 `git status --short data/` 仍为空 |
| P-3 | 现成命令（不臆造）：`npm run check`、`check:model`、`typecheck`；直接跑的门：`node scripts/common/checks/check-waivers.mjs`、`node scripts/common/checks/check-operator-system.mjs`、`node scripts/common/tools/operator-audit.mjs`、`node scripts/common/tools/system-selfcheck.mjs --table <t>` | `npm run` 无 `Missing script`；上述 node 直跑均能被找到 |
| P-4 | **待新建**检查脚本 4 个（Glob `scripts/common/checks/*.mjs` 逐个不存在）：`check-input-contract.mjs`（PRD:146）、`check-type-boundary.mjs`（PRD:147）、`check-decode-single.mjs`（PRD:313）、`check-statement.mjs`（PRD:314）。**口径说明**：§6.2 基线档只列 2 个新脚本 + 终态档 3 条命令，去重后为这 4 个新文件；任务简报里的「三条」= 终态档三条命令，与本表不冲突 | `Test-Path scripts/common/checks/check-input-contract.mjs` 等 4 条，当前均 `False` |
| P-5 | **待新建**全集载体 `output/registry/findings.json`（PRD:260）。当前 `output/registry/` 下只有 `system-selfcheck.json` / `operator-audit.json` / `sentence-audit.json` / `index.json` / `attribution.json` / `coverage-matrix.json` 6 个文件，**无** `findings.json` | Glob `output/registry/*.json` 命中 6 个，不含 `findings.json` |
| P-6 | **待新建**产物快照目录 `docs/reports/baseline/`（PRD:321）。当前 Glob `docs/reports/baseline/**` 命中 0 | Glob 结果为空 → 每批「产物零 diff」用例在首次快照入库前无法执行（见 TC-050） |
| P-7 | 三类计数的复跑口径（PRD:64-66）：`Record<string, unknown>` 范围 `src/docgen`；`as unknown as` 范围 `src/docgen`；`\bunknown\b` 分范围 `src/docgen/models` 与 `src/docgen/infra` | 四条 Grep 命令各自能跑出 PRD:51-54 的四个二元组 |
| P-8 | `statement: true` 基线 8 条（Grep `statement: true` 命中 `operators.ts` 的 581 / 630 / 659 / 690 / 704 / 717 / 731 / 755 共 8 行）；豁免基线 27 条（`waivers.json` 的 `waivers` 数组 27 项，占第 3～29 行；`PRIMITIVE_SHAPE:range` 在 `waivers.json:19`，数组末项 `PRIMITIVE_ENTRY:seatRoleStatement` 在 `waivers.json:29`） | Grep 命中 8 行；`waivers.json` 数组长度 27 |
| P-9 | 门 1 分母 48 与整句直通 8 的现成锚：`output/registry/system-selfcheck.json:129-131` 为 `"denominator": 48` / `"statement": 8` / `"layoutFallback": 23`；算子 76/76 的锚：`output/registry/operator-audit.json:2-3` | 两个 JSON 的键值如上；`node scripts/common/checks/check-operator-system.mjs` 末行 `gates 12/12` |
| P-10 | 新 finding 码未登记进 `exitCodes.ts`：`exitCodes.ts:35-37` 的 exit 1 组止于 `'ATTRIBUTION_MISSING', 'STALE_ATTRIBUTION', 'UNATTRIBUTED_SENTENCE'`，**9 个新码全无**：`INPUT_TYPE_MISMATCH` / `INPUT_CONTRACT_UNRESOLVED` / `ACCEPTS_DOMAIN_MISMATCH` / `TYPE_BOUNDARY_OVER_BASELINE` / `WAIVER_ORPHAN` / `JUDGE_TEXT_PASSTHROUGH` / `JUDGE_HOLDS_TEXT` / `STATEMENT_INCOMPLETE` / `VOCAB_NO_ANCHOR`（码表见 `spec §6.7`；`spec §7.3` 把「`exitCodes.ts` 登记 9 码」列为 M1 出口） | `node -e "import('./src/docgen/builders/cli/exitCodes.ts').then(m=>console.log(m.exitCodeFor('WAIVER_ORPHAN')))"` 当前抛「未知错误码」；9 码逐个同法 |
| P-11 | 断言层纪律：每条用例的「判据」列必须落在以下五层之一并写明——**源码层**（读源码文本/标识符）、**退出码层**（进程 exit）、**产物层**（`output/**` 字节或 JSON 字段）、**计数层**（某条命令打印的数字）、**AST 层**（语法树节点） | 本文每条用例「覆盖」列末段带层标记 |
| P-12 | 判据失能口径统一：任一门扫到 0 个对象却报 ok，按红处理，不当绿（`check-operator-system.mjs:26` 的 `ok: red === 0 && denominator > 0` 即此口径） | 用例凡涉及「分母」的，都断言 `denominator > 0` |

## 2 取数基线（期望值来源）

> 本席无命令授权。下表「值」来自 Read / Grep / Glob 读到的文件；「复跑命令」交执行者运行，跑前请核与表一致。

| # | 事实 | 值 | 复跑命令 / 锚 |
|---|---|---|---|
| D-1 | 豁免总数 | 27 条 = 26 条 `PRIMITIVE_ENTRY` + 1 条 `PRIMITIVE_SHAPE:range` | `waivers.json` 的 `waivers` 数组 27 项，占 `data/docgen/registry/waivers.json` 的第 3～29 行。唯一一条 `PRIMITIVE_SHAPE` 在 `waivers.json:19`（原文 `{ "id": "PRIMITIVE_SHAPE:range", "rule": "PRIMITIVE_SHAPE", "file": "src/docgen/models/shared/operators.ts",`）；**数组末项**在 `waivers.json:29`（原文 `{ "id": "PRIMITIVE_ENTRY:seatRoleStatement", "rule": "PRIMITIVE_ENTRY", "file": "src/docgen/models/shared/operators.ts",`）。复跑：`(Get-Content data/docgen/registry/waivers.json -Raw \| ConvertFrom-Json).waivers.Count` |
| D-2 | `statement: true` 条数 | 8 | Grep `statement: true`，范围 `src/docgen/models/shared/operators.ts` → 8 行（`operators.ts:581` 原文 `group: 'judge', primitive: 'scope', statement: true,`） |
| D-3 | 门 1 分母 / 整句直通 / 排版兜底 | 48 / 8 / 23 | `output/registry/system-selfcheck.json:129-131`（`"denominator": 48` / `"statement": 8` / `"layoutFallback": 23`） |
| D-4 | 算子总数 | 76，扫描 76 | `output/registry/operator-audit.json:2-3`（`"total": 76` / `"scanned": 76`）；首行 `operators 76/76`（`operator-audit.mjs:142`） |
| D-5 | 门 1 分母 48 的构成 | 22 条带 `entry: 'of'` + 26 条无 entry（= 26 条豁免） | Grep `entry:` 于 `operators.ts` → 22 行（`operators.ts:305` 原文 `group: 'judge', primitive: 'exist', entry: 'of',`）；48 − 22 = 26 |
| D-6 | 三类 `unknown` 基线（迁移期上限） | models 301 处 / 41 文件；infra 59 处 / 11 文件；`Record<string, unknown>` 147 处 / 40 文件；`as unknown as` 16 处 / 10 文件 | `PRD:51-54` 表格 + `PRD:64-66` 取数命令 |
| D-7 | rule 模型 `"field":` 取值点 | 29 处 / 5 文件 | Grep `"field":`，范围 `data/docgen/models/rules/jsons`，glob `index.json` → 29（分布 `no-unverified-number` 3 / `observable-criteria` 1 / `evidence-before-conclusion` 17 / `import-guard` 5 / `no-git-write` 3）；与 `PRD:55` 一致 |
| D-8 | agent 模型 `"of":` 取值点（**分源模型 / 快照两段**） | 计数口径 = **源模型 254 处 / 19 文件**；`_baseline.json` 快照 **393 处 / 18 文件**单列、**不计入分母**。两段相加即 `PRD:56` 的 647 / 37（254 + 393 = 647，19 + 18 = 37） | 分母口径见 `spec §6.2`；2026-12-03 删掉 `senior-sdet` 未使用的 predicate `issue-without-solution`（其 `of` 指向不存在的 `record.issueCardFull`），源模型由 255 降为 254、快照由 394 降为 393、合计由 649 降为 647（只减不增）。`PRD:68` 命令给的是**两段合计** 647/37，故 TC-009 的分母必须用 254 而不是 647 |
| D-9 | testcase 输入声明现状 | `interface Testcase { rule: string; cases?: { expect?: string; input?: unknown }[] }` | `src/docgen/models/rules/types/schema.ts:95`（原文同上）；`input?: unknown` 即「无独立载体」的现状证据（`PRD:356`） |
| D-10 | testcase 指错 rule 的既有检查 | 有，但产出是字符串 message 不是 finding code | `schema.ts:600`（`if (!ruleIds.has(tc.rule)) errors.push(`${file}: 引用的 rule 不存在 → ${tc.rule}`)`） |
| D-11 | 运行时校验点的现状代码 | rule 侧 `evalCond` 的叶子分支先 `guardValue(input[field], spec.accepts, …)` 再 `spec.fn(...)`；agent 侧 `visit` 先 `guardValue(resolveValue(args, ctx.input), …)` 再 `spec.judge(...)` | 两个校验点的标识：`schema.evalCond`、`walk.visit`（`operators.ts` 的 `GUARD_POINT_RULE` / `GUARD_POINT_AGENT`）；`CondNode.field?: string`（`schema.ts:43`）；`resolveValue(args, input)`（`walk.ts:81`） |
| D-12 | 基类词表位置 | 只在 `operators.ts` 一处：`export type OpDomain = 'scalar' \| 'array' \| 'record' \| 'command'`；**当前无 `accepts` 字段**（Grep `accepts` 于 `src/docgen` 命中 0） | `operators.ts:16`；`accepts` 缺失即 R1 的实现前红点 |
| D-13 | 两个「打印后 return 0」的落点 | `operator-audit.mjs:151`（`return 0`，其上 `:150` 打印 `verdicts ok=… red=…`）；`system-selfcheck.mjs:182`（`return 0`，其上 `:181` 打印表格行） | 两行原文即上述代码 |
| D-14 | 门 3 排除 `statement` 的两处 | `system-selfcheck.mjs:51`（`const members = all.filter(([, o]) => o.statement !== true)`）与 `operator-audit.mjs:73`（`if (!r.primitive \|\| r.group !== 'judge' \|\| r.statement === true) continue`） | 两行原文即上述代码；`PRD:227` 只点了 `system-selfcheck.mjs:51`，未点 `operator-audit.mjs:73` → 见 Q-04 |
| D-15 | `check-all` 三处接线位 | `waivers` 在 `:767`；`operator-audit` 在 `:775`；`operator-system` 在 `:778`；`selfcheck-statement` 在 `:786` | `check-all.mjs:767` / `:775` / `:778` / `:786` 四行 |
| D-16 | `runCheck` 已经吃退出码 | `:742` `if (r.status !== 0) { failed = true; … return }`；`:747` 另有首行正则二次判定 | `check-all.mjs:733-751` |
| D-17 | `output/` 已被忽略 | `output/` | `.gitignore:33`（原文 `output/`） |
| D-18 | 每批零 diff 的比对方式 | hash 快照，因 `output/` 不进 git，`git diff` 看不见 | `PRD:321-328` |
| D-19 | 已落地的正例样板（A 类改造目标形态） | `permissionWrite` 的 `args` 为 `allow` / `canWrite` / `scope` 三件，无 `text`，`render` 自行拼句 | `operators.ts:596-609`（`:597` `allow: { type: 'string[]' },`；`:604` `render: (o) => {`）；同类样板 `permissionCommand`（`operators.ts:616-624`） |
| D-20 | testcase 取值点（分母第三项）的取数锚 | `"input":` 共 **39 处 / 5 文件**（只计 rule 侧） | `data/docgen/models/rules/jsons`，glob `**/testcase.json` → **39 处 / 5 文件**（`evidence-before-conclusion` 18 / `observable-criteria` 3 / `no-git-write` 7 / `import-guard` 7 / `no-unverified-number` 4）。**skill 侧 15 条不计入**（2026-12-03 裁决）：`models/skills/docs-placement.testcase.json` 只写 `skill` + `criterion`、无 `rule`，而 skill 尚未模型化（不在 PRD 范围，`check-doc-nodes` 的 23 个模型 = 5 rule + 18 agent），没有可声明的类型载体；硬给它加 `inputSchema` 等于在范围外新建模型契约。**口径**：39 是 `"input":` 出现次数；若实现按「`input` 对象内的键」计取值点，分母会更大，此时门必须同时打印两个数（对象数 / 键数） |

## 3 覆盖总表（R 编号 → 用例号）

| R | 内容（PRD 锚） | 用例号 | 条数 |
|---|---|---|---|
| R1 | 入参基类声明与运行时校验（PRD:123） | TC-001 ～ TC-008 | 8 |
| R2 | 取值可解析三元组（PRD:124、PRD:146、PRD:343） | TC-009 ～ TC-017 | 9 |
| R3 | `unknown` 三类计数（PRD:125、PRD:274、PRD:279） | TC-018 ～ TC-025 | 8 |
| R4 | 规范与检测同源（PRD:126、PRD:155-157） | TC-026 ～ TC-029 | 4 |
| R5 | 豁免收敛与对账（PRD:127、PRD:260-262、PRD:278） | TC-030 ～ TC-037 | 8 |
| R6 | 陈述不冒充判定（PRD:128、PRD:225-229、PRD:233-236、PRD:241-248） | TC-038 ～ TC-051 | 14 |

**交叉覆盖补列**（同一条用例同时压两条 R 的，在此登记，避免被当成漏项）：

| 交叉点 | 主挂 R | 用例号 |
|---|---|---|
| §4.6.4 五条反向夹具（PRD:248）逐条 | R6 | S-1 → TC-038、S-2 → TC-040、S-3 → TC-041、S-4 → TC-042、S-5 → TC-047 |
| §5 阶段出口（PRD:274-279） | R3 + R5 + R6 | P0 → TC-025、P4 → TC-048/TC-049、P5 → TC-023 |
| §6.1 验收六行（PRD:295-301） | 逐 R | 行 1 → TC-002、行 2 → TC-009、行 3a → TC-018、行 3b → TC-023、行 4 → TC-028、行 5 → TC-031、行 6 → TC-038 |
| §4.7 三条落地（PRD:260-262） | R5 | 收清单 → TC-032、对账 → TC-031、拦人 → TC-035/TC-036 |

**覆盖缺口（明写）**：

| # | 缺口 | 为什么不写用例 | 处置 |
|---|---|---|---|
| G-1 | 「门 5（sayable）因为 `render` 非空而绿，等于用『有渲染』冒充『可陈述』」（PRD:113） | PRD 只把它当病因陈述，没有给出 finding code；按 R4「写不出 finding code 的要求应删除」的口径，它现在既不是判据也不是可测项 | 挂 **Q-01** 待确认：若保留，须先给它一个码（如 `SAYABLE_BY_SELF_RENDER`）；给了码再补用例 |
| G-2 | 「排版兜底 23」的定性（PRD:253、PRD:367 自认未核） | PRD 明写「先定性再定目标」且 P2 才确认，当前无判据 | 挂 **Q-02**：定性完成前不写用例，避免把未定性指标写死 |
| G-3 | `STATEMENT_INCOMPLETE` 的宿主门（PRD:252 说「在 `check-model-values` 或新 `check-statement.mjs` 里登记」，二选一未定） | 宿主未定则「红了有没有人接」无法断言 | 由 TC-043 用「任一宿主 + 必须有接」的形态覆盖；宿主定稿后再收紧 |
| G-4 | 解码器单入口（`check-decode-single.mjs`，PRD:313）的失败面 | 属 §4.2 解码器机制，不属 R1–R6 六条；R3 只要求「类型信息只在一处入口产生」，已由 TC-023/TC-025 承接 | 不写；若 spec 把它升为独立 R，再补 |

## 4 用例表

> 每条用例五要素齐（覆盖 / 前置 / 步骤 / 预期 / 判据）。「判据」列写「命令 → 期望」，「预期」列只写码、退出码、计数或可观察串，不写「正常」。
> 「覆盖」列末段是断言层（源码层 / 退出码层 / 产物层 / 计数层 / AST 层，见 P-11）。

### 4.1 R1 组：入参基类声明与运行时校验（TC-001 ～ TC-008）

### TC-001 正例｜`accepts` 词表单一来源，且 L1 算子（48 条）都有 `accepts`

| 要素 | 内容 |
|---|---|
| 覆盖 | R1（PRD:123）；§4.1 三条绑定纪律第 1 条「判据单一来源」（PRD:155）；**声明面 = L1 48 条**（`spec §6.1` 原文「声明面 = **L1 算子 48 条**（`kind==='judge' && group==='judge' && !compose`）……判据分母一律用 48（**不含** `kind==='judge'` 的 4 条组合算子；TC-001 的谓词需加 `!compose`）」）｜源码层 + 计数层 |
| 前置 | P-3；P-12；D-12（当前 `accepts` 在全仓命中 0，故本用例实现前必红） |
| 步骤 | ① Grep `accepts` 于 `src/docgen/models/shared/operators.ts`，取定义行与使用行；② 断言 `ValueBase` 类型别名只在 `operators.ts` 出现一次；③ 遍历 `OPERATORS`，**按 L1 谓词 `kind === 'judge' && group === 'judge' && !compose` 取分母**，统计其中无 `accepts` 的条数 |
| 预期 | ① `ValueBase` 定义行恰好 1 处；② `accepts` 在 `operators.ts` 内出现；③ L1 分母 = **48**，L1 且无 `accepts` 的算子数 = 0。**分母算式**：76 = 48（L1）+ 4（组合，`kind==='judge'` 但 `compose`）+ 24（text），故 48 而非 52（若误含 4 条组合则为 52） |
| 判据 | Grep `ValueBase` 于 `skills/` → 0 命中（规范只引用不复制，PRD:155）；遍历脚本须打印 `L1 48 / 无 accepts 0`。**两种误红误绿要分开看**：分母打出 52 → 谓词漏了 `!compose`（把 4 条组合算子计入）→ 红；打 48 而「无 accepts」= 48（全缺，`accepts` 写成可选无人填）→ 红 |

### TC-002 负例｜声明 `number`、喂 `'abc'` → `INPUT_TYPE_MISMATCH`（PRD:295 行 1 的反向夹具）

| 要素 | 内容 |
|---|---|
| 覆盖 | R1（PRD:123）；§6.1 行 1 验收的反向夹具（PRD:295）｜退出码层 + 计数层 |
| 前置 | P-2；`gte` 的 `args.value` 类型为 `number`。锚：`operators.ts:158`，该行**完整原文**为 `gte: ruleOp('gte', { kind: 'judge', domain: 'scalar', form: 'gte', context: 'value', args: { value: { type: 'number', required: true } }, group: 'judge', primitive: 'compare' },`（`args` 段之后还有 `group: 'judge', primitive: 'compare' },`，勿按截断后的半行比对）；`accepts` 已落 `number` |
| 步骤 | 在 `tmp/` 下造一个 rule 模型：`when` 为 `{ "op": "gte", "field": "score", "value": 1 }`，输入 `{ "score": "abc" }`，跑 `evalCond` |
| 预期 | 抛/收 `INPUT_TYPE_MISMATCH:schema.evalCond:score`；进程退出码 1；不返回 `false` 静默 |
| 判据 | 捕获到的 finding 文本以 `INPUT_TYPE_MISMATCH:schema.evalCond:` 开头且含 `score` → 过；若返回 `false` 且无 finding → 红（现状：`Number('abc')` 静默给 `NaN` 再 `false`，见 PRD:123 的论证）。**不许**把码写成 `BAD_ARG`（那是参数形状，不是入参类型） |

### TC-003 负例｜声明 `string`、喂 `42`（agent 侧 `walk.visit`）→ `INPUT_TYPE_MISMATCH`

| 要素 | 内容 |
|---|---|
| 覆盖 | R1（PRD:123）；校验点两处之第二处（`walk.visit`）｜退出码层 + 计数层 |
| 前置 | P-2；D-11（`walk.visit` 即 `visit` 里的 `guardValue(...)`：值由 `resolveValue(args, ctx.input)` 解析后先过守卫）；`accepts` 已落 `string` |
| 步骤 | 造 agent 模型节点 `{ "op": "permissionTier", "args": { "text": "…", "tier": "…", "tools": ["read"] } }`，positive 输入里把被测值设为数字 `42`，跑 `visit` |
| 预期 | finding 以 `INPUT_TYPE_MISMATCH:walk.visit:` 开头且含字段名；退出码 1；`verdict` 不得为 `true` |
| 判据 | finding 前缀必须是 `walk.visit`——若前缀写成 `schema.evalCond`，说明 agent 侧没有独立校验点，判红（两处是**并列**而非同一个）。若 `String(v)` 把 `42` 转成 `'42'` 后判 `true` 且无 finding → 红（PRD:123 明写 `String(v ?? '')` 就是要废掉的兜底） |

### TC-004 边界｜`'5'` 喂 `gte`：`Number('5')` 能过，但仍必须红

| 要素 | 内容 |
|---|---|
| 覆盖 | R1（PRD:123 的核心判别点：「只声明 `scalar` 两者都拦不住」）；Q-2（PRD:350）｜退出码层 |
| 前置 | P-2；同 TC-002 的模型 |
| 步骤 | 与 TC-002 完全相同，只把输入值从 `"abc"` 换成 `"5"` |
| 预期 | 同样报 `INPUT_TYPE_MISMATCH`，退出码 1 |
| 判据 | 若 `"5"` 被放过（因为 `Number('5') = 5` 使判定成立）、只有 `"abc"` 报红 → 红。**判别点说明**：这条是把「细到标量内部」与「只声明 `scalar`」区分开的唯一探针；只测 TC-002 会漏掉「靠强转过关」的半个缺口 |

### TC-005 边界｜`undefined` / `null` 与「类型不符」必须是两种 finding（PRD 未定义 → 待确认）

| 要素 | 内容 |
|---|---|
| 覆盖 | R1（PRD:123 未覆盖「值缺失」）｜计数层 |
| 前置 | P-2；TC-002 的模型 |
| 步骤 | 三次执行：输入 `{}`（键缺失）、输入 `{ "score": null }`、输入 `{ "score": "abc" }` |
| 预期 | 三者的 finding 码必须能区分；不得三者同码 |
| 判据 | 若三次全报 `INPUT_TYPE_MISMATCH` 且 `<field>` 段完全一致 → 判「口径未定」而非判绿，挂 **Q-03** 待确认（PRD 只定义了「声明与实际值不符」，没定义「值不存在算不算不符」）。本用例不自行裁决，只记录口径缺口 |

### TC-006 负例｜校验点只许两处：全仓 `INPUT_TYPE_MISMATCH` 抛出点计数 = 2

| 要素 | 内容 |
|---|---|
| 覆盖 | R1（PRD:123「校验点只有两处」）；§7.2 Q-7（PRD:342）｜源码层 + 计数层 |
| 前置 | P-3；R1 已落地 |
| 步骤 | 全仓 Grep `INPUT_TYPE_MISMATCH`，范围 `src/`，逐条读上下文判断是「抛出/记录」还是「类型声明/注释」 |
| 预期 | 「抛出/记录」点恰好 2 处，且分别位于 `src/docgen/models/rules/types/schema.ts` 与 `src/docgen/models/shared/walk.ts` |
| 判据 | 抛出点 > 2 → 红（多出的是私有校验，PRD:123 明写只许两处）；= 0 → 判据失能红；= 2 但文件不对 → 红。**判别点**：算子内部再写 `typeof v === 'number' ? … : …` 这类私判不得产出该码 |

### TC-007 负例｜不得用 `domain` 冒充 `accepts`：删掉 `accepts` 后必须红

| 要素 | 内容 |
|---|---|
| 覆盖 | R1（PRD:121-123「`domain` 分类与分桶、`accepts` 实际校验」）；Q-2（PRD:350）｜源码层 + 退出码层 |
| 前置 | P-2；R1 已落地；`check-input-contract.mjs`（P-4）可用；静态侧的「声明不可得」由 R2 的码承载 |
| 步骤 | 在 `tmp/` 副本里把某个判定算子的 `accepts` 删掉（`domain` 保留），两路各跑一次：① 静态侧 `node scripts/common/checks/check-input-contract.mjs --root <副本>`；② 运行时用 `gte` 收 `'abc'` |
| 预期 | ① 静态门报 `INPUT_CONTRACT_UNRESOLVED:<point>`（「声明不可得」属「未解析」，即 `accepts` 缺失归入 R2 已定义的码，归码依据见 Q-13）；② 运行时仍报 `INPUT_TYPE_MISMATCH:schema.evalCond:` 并 exit 1 |
| 判据 | ① 若静态门报一个 PRD 未定义的自造码（如 `ACCEPTS_MISSING`）→ 红（R4「每条 finding 有规范锚」要求码集合只含已定义码）；① 退出码 0 → 红。② 若运行时因「无 `accepts` 就放行」而 exit 0 → 红。**判别点**：`domain` 只有 4 值（D-12，`operators.ts:16`），若实现用 `domain === 'scalar'` 兜底，`gte('abc')` 依然过关，等于没做 R1 |

### TC-008 正例｜样板形态：`permissionWrite` / `permissionCommand` 的 `args` 无 `text`，`render` 由结构化参数拼

| 要素 | 内容 |
|---|---|
| 覆盖 | R1（PRD:123）；§4.6.3 A 类改造目标形态（PRD:235）；PRD:206 反模式（`statement: true` + `args.text`）的对照组｜源码层 |
| 前置 | D-19（`operators.ts:596-609`、`616-624`） |
| 步骤 | 读两个算子的 `args` 键集合，断言不含 `text`；读 `render` 源码，断言其参数为 `o`（模型节点）而非回吐 `o.text` |
| 预期 | 两者的 `args` 键分别为 `allow` / `canWrite` / `scope` 与 `allow`（单向，无 `text`）；`render` 内不出现 `o.text` |
| 判据 | 出现 `text` 键或 `render` 读 `o.text` → 红。**为什么这是 R1 而不是 R6 的用例**：它证明「入参只有结构化参数时，`accepts` 才可解析到具体类型」——`args.text` 是 `string`，看起来也能声明，但它把「该说什么」搬进了算子，正是 PRD:206 反模式（原文「不许用 `statement: true` + `args.text` 把整句塞进 `judge`」） |

### 4.2 R2 组：取值可解析三元组（TC-009 ～ TC-017）

### TC-009 正例｜三类取值点可解析：门按「未解析 > 0 即红」判，定稿前出口只核对数字

| 要素 | 内容 |
|---|---|
| 覆盖 | R2（PRD:124）；**§4.1 检测行的判红口径**（PRD:146 原文含「**未解析点数 > 0 即红**」）；§6.1 行 2（PRD:296）；**PRD:4 的出口分层**；**分母与首行格式**（`spec §6.2`）｜计数层 + 退出码层 |
| 前置 | P-4（`check-input-contract.mjs` 待新建）；D-7（rule `field` 29/5）、D-8（agent `of` 源模型 **254/19**；快照 393/18 单列不计入）、D-20（testcase 取值点 39/5） |
| 步骤 | ① **门本体**：在副本注入 1 个未解析点，跑 `node scripts/common/checks/check-input-contract.mjs --root <副本>`，读退出码；② **首行逐类核对**：对主干跑同一命令，逐类读分母；③ **定稿前出口核对**（PRD:4）：只核两件事——命令可跑、打印数字可与 §2.3 对上 |
| 预期 | ① 注入后**退出码 ≠ 0**（门按 PRD:146 无条件判红，不因处于定稿前而放行）；② 首行须**逐类**打出（`spec §6.2` 原文 `input-contract rule 29 / agent 254 / testcase 39 / points 322 / unresolved <n>`）：rule **29**、agent **254**、testcase **39**、points **322**（= 29 + 254 + 39）、`unresolved <n>`；③ 定稿前出口**不要求该门绿**——`n > 0` 时门本来就红，出口只要求「命令跑得起来 + 数字对得上」。**agent 分母口径**：254 / 19 文件是**源模型**；`_baseline.json` 快照 393 / 18 文件**单列、不计入 322**（647 = 254 + 393，37 = 19 + 18）；**testcase 只计 rule 侧 39/5**，skill 用例 15/1 不在覆盖内（D-20） |
| 判据 | ① 注入后 exit 0 → 红（等于没实现 PRD:146）；② `points = 0` → 判据失能红（P-12，`spec §6.2`）；首行缺任一类、或 agent 打成 647、或把快照 393 计入 `points` → 红（322 必须 = 29 + 254 + 39；打 715 说明把快照并进来了）；快照 393/18 未单列 → 红（不可复查哪部分被排除）；把 skill 用例 15 条计入 → 红（D-20 已裁决排除）。③ **两层不矛盾**：门永远按「`n > 0` 即红」判；「定稿前出口」是**对门输出的读数核对**（PRD:4），不是对门的放行。若把两者混成「基线档要求 `n = 0`」或「基线档允许门绿」→ 记口径混淆红。终态档（P4 施工出口）另要求 `n = 0` 且 exit 0 |

### TC-010 负例｜rule 模型 `field` 拼错 → `INPUT_CONTRACT_UNRESOLVED:<point>`

| 要素 | 内容 |
|---|---|
| 覆盖 | R2（PRD:124、PRD:296）｜退出码层 |
| 前置 | P-2；P-4；`tmp/` 副本里选 `evidence-before-conclusion`（D-7 显示它自带 17 处 `"field":`） |
| 步骤 | 把某一处 `"field": "conclusion"` 改成 `"field": "concLusion"`，跑 `check-input-contract.mjs --root tmp/neg-field` |
| 预期 | stderr 含 `INPUT_CONTRACT_UNRESOLVED:` 且 `<point>` 段带文件与路径；退出码 1 |
| 判据 | 退出码 0 → 红；码写成 `UNKNOWN_KEY` / `BAD_ARG` → 红（三码分工不同：本码是「解析不到声明」，不是「键名非法」也不是「参数形状错」） |

### TC-011 负例｜agent 模型 `of` 指向不存在字段

| 要素 | 内容 |
|---|---|
| 覆盖 | R2（PRD:124、PRD:146）｜退出码层 |
| 前置 | P-2；P-4；`tmp/` 副本里取一个 agent 模型 |
| 步骤 | 把某处 `"of": "seat.tools"` 改成 `"of": "seat.nosuchtool"`，跑 `check-input-contract.mjs --root tmp/neg-of` |
| 预期 | `INPUT_CONTRACT_UNRESOLVED:` 命中该路径；退出码 1 |
| 判据 | 静默按 `undefined` 取值、判定给 `false`、无 finding → 红（这正是 `walk.ts:73` 现在 `return undefined` 的形态） |

### TC-012 负例｜testcase `input` 悬空：键不在所指 rule 的 `inputSchema` 里

| 要素 | 内容 |
|---|---|
| 覆盖 | R2（PRD:343 Q-8「复用所指向 rule 的 `inputSchema`」）；PRD:296｜退出码层 |
| 前置 | P-2；P-4；D-9（`input?: unknown`）；D-10（现状只核 `rule` 是否存在） |
| 步骤 | 在 `tmp/` 副本的 `<rule>.testcase.json` 里，把某条 `cases[].input` 的键改成所在 rule `inputSchema` 里没有的名字，跑 `check-input-contract.mjs` |
| 预期 | `INPUT_CONTRACT_UNRESOLVED:` 指向该 testcase 文件与 `cases[i].input`；退出码 1 |
| 判据 | 退出码 0 → 红。**判别点**：现有 `checkTestcase` 只核 `tc.rule` 存在性（`schema.ts:600`），对 `input` 的键一个都不核——若实现只跑既有 `checkTestcase` 就以为覆盖了本条，会得到假绿 |

### TC-013 负例｜testcase 不得自建第二份 `inputSchema`

| 要素 | 内容 |
|---|---|
| 覆盖 | R2（PRD:343「不另建第二份」）；PRD:203 误伤清单第 3 条（补假字段）｜源码层 + 退出码层 |
| 前置 | P-2；P-4；D-9 |
| 步骤 | 在 `tmp/` 副本的 `testcase.json` 里手工加 `"inputSchema": { … }`，跑 `check-input-contract.mjs` |
| 预期 | 报「testcase 不得声明自有 inputSchema」类 finding；退出码 1 |
| 判据 | 退出码 0 → 红；若实现**读**了这个自有 `inputSchema` 当声明源 → 更严重，判红并记「声明源被抢」。**为什么必测**：声明源二分是 R2 唯一的结构性约束，读错源会让全部 testcase 用例「看起来可解析」 |

### TC-014 负例｜枚举点为 0 → 判据失能，exit 1，不得报 ok

| 要素 | 内容 |
|---|---|
| 覆盖 | R2（PRD:146「为 0 即判据失能」）；P-12｜退出码层 |
| 前置 | P-2；P-4；造一个 `tmp/empty` 根：三类取值点全为空 |
| 步骤 | 跑 `check-input-contract.mjs --root tmp/empty` |
| 预期 | 退出码 ≠ 0，stderr 含「判据失能」类字样；stdout 不得出现 `ok` 开头行 |
| 判据 | 退出码 0 或输出 `ok` → 红。**判别点**：`未解析 = 0` 在分母为 0 时天然成立，这是本判据最容易被「顺手写绿」的地方 |

### TC-015 边界｜必须用「未解析点数」判，不得用 `scanned ≠ total` 同源判据

| 要素 | 内容 |
|---|---|
| 覆盖 | R2（PRD:146「不用『`scanned ≠ total`』这种同源判据」）｜计数层 |
| 前置 | P-2；P-4 |
| 步骤 | 在 `tmp/` 副本里造 1 个未解析点，跑门；再核门的打印行是否只报 `scanned/total` 两个相等数 |
| 预期 | 未解析 = 1 时退出码 1；且门必须**另打**一行 `unresolved <n>/<denominator>` |
| 判据 | 只有 `scanned == total` 且退出码 0 → 红（这就是同源判据：分子分母同源，永远相等）。**判别点**：`operator-audit.mjs:135` 现有的 `out.total !== out.scanned` 正是要避免的形态，新门不得照抄 |

### TC-016 边界｜`testcase.rule` 悬空的既有检查与新码不重复报

| 要素 | 内容 |
|---|---|
| 覆盖 | R2（PRD:343）；D-10（`schema.ts:600`）｜产物层 |
| 前置 | P-2；P-3；既有 `check:model` 可用 |
| 步骤 | 在 `tmp/` 副本里把某 `testcase.json` 的 `rule` 指向不存在的 id；先跑既有 `check:model`，再跑 `check-input-contract.mjs` |
| 预期 | 既有检查报「引用的 rule 不存在 → <id>」；新门对**同一个 testcase** 不再报第二条同义 finding（避免一条错因两处红） |
| 判据 | 同一处错因被两个门各报一条 → 记「重复报」并判红（口径要求见 PRD:155「每条 finding 有规范锚」的反面：一个错因只该有一条 finding）。若新门把 `rule` 悬空也算「未解析」，需在注释写明分工，否则红 |

### TC-017 正例｜`rows` 每行三列 `{ point, source, declaredType }`，三列皆非空

| 要素 | 内容 |
|---|---|
| 覆盖 | R2（PRD:124「来源声明 + 字段 + 类型」）；**行结构**（`spec §6.2` 原文「`rows[]` 每行三列 `{ point: 'rule'|'agent'|'testcase', source: '<path>#<field|of|input>', declaredType: <AcceptForm|null> }`」）｜产物层 |
| 前置 | P-4；产物路径与三键已定（`spec §6.2`）：`output/registry/input-contract.json` = `points` / `unresolved` / `rows` |
| 步骤 | 跑 `check-input-contract.mjs`，读 `output/registry/input-contract.json` 的 `rows[]`：① 逐行断言键集合**恰为** `point` / `source` / `declaredType` 三键；② 抽查 3 条 `point==='rule'` 与 3 条 `point==='agent'`；③ 断言 `source` 形如 `<path>#<field|of|input>` |
| 预期 | ① 每行键集合 = `{point, source, declaredType}`，无第四键、无缺键；② 抽查 6 行三列皆非空（`declaredType` 解析不到时为 `null` 而非缺键）；③ `source` 含 `#` 且 `#` 后为 `field` / `of` / `input` 之一 |
| 判据 | 出现第四键（如 `file` / `type` 代替 `source` / `declaredType`）→ 红；任一列缺失（不是 `null` 而是**键不存在**）→ 红；`source` 无 `#` 分隔 → 红。**判别点**：PRD 要的是「三元组」，`spec §6.2` 把三列名字定死了；只报 2 列或改名（如 `declared`）都算未落 spec |

### 4.3 R3 组：`unknown` 三类计数（TC-018 ～ TC-025）

### TC-018 正例｜`--baseline`：三类计数与 §2.3 基线一致即过

| 要素 | 内容 |
|---|---|
| 覆盖 | R3（PRD:125）；§6.1 行 3a（PRD:297）｜计数层 |
| 前置 | P-4（`check-type-boundary.mjs` 待新建）；P-7；D-6 |
| 步骤 | 跑 `node scripts/common/checks/check-type-boundary.mjs --baseline` |
| 预期 | 打印四个二元组：`Record<string, unknown> 147/40`、`as unknown as 16/10`、`models 301/41`、`infra 59/11`；退出码 0 |
| 判据 | 任一数字 > 基线 → 红；任一数字 < 基线 → **不判红但须打印**（允许收敛，PRD:125「只降不升」）。四组数字与 PRD:51-54 逐字对齐，不得只报 `models` 一组 |

### TC-019 负例｜新增一处 `unknown` 到 `models/` → 超基线即红

| 要素 | 内容 |
|---|---|
| 覆盖 | R3（PRD:125、PRD:274 P0「新代码超基线即红」）｜计数层 |
| 前置 | P-2；P-4；在 `tmp/` 副本的 `src/docgen/models/` 下加一个含 `unknown` 的临时文件（副本不进仓库） |
| 步骤 | 对副本跑 `check-type-boundary.mjs --baseline --root tmp/neg-unknown` |
| 预期 | `models` 处数 301 → 302，退出码 1；stderr 指出「超基线 1」 |
| 判据 | 退出码 0 → 红。**判别点**：分子必须按处数算，不能按「是否新增文件」算——在同文件里补一处 `unknown` 也得红（否则「只降不升」退化成「文件数不增」） |

### TC-020 负例｜两轴分别判红：处数 +1 红、文件数 +1 也红（原「待确认」已裁决）

| 要素 | 内容 |
|---|---|
| 覆盖 | R3（PRD:125 基线是「处/文件」二元组）；**裁决 U 已定两轴分别判**｜计数层 |
| 前置 | P-2；P-4；`check-type-boundary.mjs --baseline` 首行为 `type-boundary-baseline record <n>/<f> as <n>/<f> models <n>/<f> infra <n>/<f>`（`spec §6.3`），四项逐项比对 |
| 步骤 | 三次，各在独立副本：① **只增处数**——同文件内加 1 处 `unknown`（文件数不变）；② **只增文件数**——把 1 处 `unknown` 挪进一个**新**文件（总处数不变，文件数 41 → 42）；③ 原样不注入，作对照 |
| 预期 | ① 处数 301 → 302，`models` 项超基线，退出码 1，码 `TYPE_BOUNDARY_OVER_BASELINE`；② 文件数 41 → 42，`models` 项亦超基线，退出码 1，同码；③ 退出码 0 |
| 判据 | ① exit 0 → 红（按处数轴未判）；② exit 0 → 红（按文件数轴未判）。**两轴必须分别断言、分别看自己的 `n` 与 `f` 两个数**，不得只看 `n/f` 整串「是否变化」——否则「处数 +1、文件数 −1」这类互换会被判绿。③ 对照若红 → 红（判据无判别力） |

### TC-021 负例｜`as unknown as` 单独计数，新增一处即红

| 要素 | 内容 |
|---|---|
| 覆盖 | R3（PRD:125）；PRD:72 的典型反例（`operators.ts:300` `as unknown as AgentOpSpec`）｜计数层 |
| 前置 | P-4；D-6 |
| 步骤 | 在副本里再加一处 `as unknown as`，跑 `--baseline` |
| 预期 | `as unknown as` 16 → 17，退出码 1 |
| 判据 | 该计数被并入裸 `unknown` 计数而单独轴不报 → 红（PRD:125 明列三条独立计数）。另须核对 `operators.ts:300` 这处现有反例在基线里被计入（16 含它） |

### TC-022 边界｜改名伪装：把 `unknown` 换成别名或改名 `Json` → `--zero` 必须仍红

| 要素 | 内容 |
|---|---|
| 覆盖 | R3（PRD:125）；§4.4 反模式（PRD:197「把 `unknown` 改名叫 `Json`，检查计数归零但类型信息一点没多」）｜计数层 + 源码层 |
| 前置 | P-4；副本可改代码 |
| 步骤 | 在副本里加 `type Json = unknown`，并把 5 处 `unknown` 改成 `Json`；跑 `--zero` |
| 预期 | `--zero` 仍红，或另有一条判据（别名链）红 |
| 判据 | `--zero` 变绿 → 红（这正是 PRD:197 点名的反模式）。**判别点**：三条计数都是字面量匹配，别名一句话就能绕过；这是 R3 最明显的盲点。若 PRD 未给别名判据，挂 **Q-06** |

### TC-023 正例｜`--zero`（P5）：三类计数在 `models` / `infra` / `builders` 均为 0

| 要素 | 内容 |
|---|---|
| 覆盖 | R3（PRD:125 终态、PRD:279 P5、PRD:298 行 3b）｜计数层 |
| 前置 | P-4；P-5 之后（P5 阶段） |
| 步骤 | 跑 `check-type-boundary.mjs --zero` |
| 预期 | 打印 `models 0`、`infra 0`、`builders 0`（三类计数 × 三目录全 0）；退出码 0 |
| 判据 | 任一目录任一计数 > 0 → 红；只报 `models`/`infra` 而**漏 `builders`** → 红（PRD:125 与 PRD:279 都点了三目录，PRD:51-54 的基线表却只有两目录，见 Q-07） |

### TC-024 边界｜`builders/` 无基线数字 → `--baseline` 不得把它纳入分母

| 要素 | 内容 |
|---|---|
| 覆盖 | R3（PRD:125 基线只给 models / infra；PRD:279 终态才加 builders）｜计数层 |
| 前置 | P-4；D-6（基线表只有 models / infra / 全仓两轴） |
| 步骤 | 跑 `--baseline`，读它打印的目录轴清单 |
| 预期 | 目录轴只含 `models` 与 `infra`；`builders` 不出现在 `--baseline` 输出里 |
| 判据 | `--baseline` 报 `builders` 且给出非零上限 → 红（凭空造基线 = PRD:204 禁止的「预算式合法区」）。`--zero` 里必须含 `builders`（TC-023），两者口径不同不得混用 |

### TC-025 负例｜基线文件只存全局计数，不含任何文件/目录白名单

| 要素 | 内容 |
|---|---|
| 覆盖 | R3（PRD:274 P0「只存全局计数、不含任何文件/目录白名单」）；§4.5 误伤第 4 条（PRD:204）｜源码层 + 产物层 |
| 前置 | P-4；P0 已落（基线文件入库） |
| 步骤 | 读基线文件结构：断言顶层键只有目录名与三类计数；Grep 基线文件里是否出现 `src/docgen/…` 形式的路径 |
| 预期 | 路径命中 = 0；基线文件不含 `allow` / `whitelist` / `files` 之类清单键 |
| 判据 | 出现任一具体路径或白名单键 → 红。**判别点**：白名单漏配即永久后门（PRD:204），且一旦有了 `builders` 的「暂不接入」，PRD:353 Q-5 说的「『暂不接入』曾长期不接入」就会重演 |

### 4.4 R4 组：规范与检测同源（TC-026 ～ TC-029）

### TC-026 正例｜词表只在 `operators.ts` 定义一次，规范只引用

| 要素 | 内容 |
|---|---|
| 覆盖 | R4（PRD:126）；§4.1 纪律 1（PRD:155）｜源码层 |
| 前置 | P-3；D-12 |
| 步骤 | ① Grep `ValueBase` 于 `src/docgen/` → 取定义点；② Grep `ValueBase` 与 `OpDomain` 于 `skills/` → 取引用数；③ Grep 联合类型字面量（如 `'scalar' \| 'array'`）于 `skills/`；④ 跑单源门 `node scripts/common/checks/check-skill-single-source.mjs`（PRD:299 指定的验证命令） |
| 预期 | ① 定义点 = 1；② `skills/` 下若有提及，只有「见 `operators.ts`」式引用；③ 联合类型字面量在 `skills/` 命中 0；④ 首行 `check-skill-single-source ok`、退出码 0 |
| 判据 | `skills/` 下出现第二份联合类型字面量 → 红（Grep 与单源门两路都要报，只有一路报即判「门未覆盖该词表」）。**判别点**：规范可以写「`accepts` 见 `operators.ts` 的 `ValueBase`」，不可以把六值抄一遍——抄了就会漂移 |

### TC-027 负例｜规范复制词表 → 红（反向夹具）

| 要素 | 内容 |
|---|---|
| 覆盖 | R4（PRD:155「规范只引用不复制」）｜源码层 |
| 前置 | P-2；**脚本改造前置（N-01）**：`check-skill-single-source.mjs:99` 固定 `loadSkillFiles(REPO)`，`main()` 不解析 `--root`，故**当前无法指向副本**；须先给该脚本加 `--root` 或把 `loadSkillFiles` 改成可注入（Q-14 同族问题）。改造前本用例只能记「不可执行」 |
| 步骤 | ① 给 `check-skill-single-source.mjs` 加 `--root`（或注入 `loadSkillFiles`）；② 在副本的 `skills/modeling-conventions/references/model-contract.md`「值域契约」小节里手写一行 `accepts: string / number / boolean / string[] / number[] / Record<…>`；③ 跑 `node scripts/common/checks/check-skill-single-source.mjs --root <副本>`（PRD:299） |
| 预期 | 报「词表复制 / 跨技能复制」类 finding；退出码 1 |
| 判据 | 退出码 0 → 红。**判别点**：这条是 TC-026 的反向夹具，两条必须成对存在——只有正例时「复制一份」依然绿（因为定义点还是 1 处）。**未改造时的记法**：脚本无 `--root` 则记「需脚本改造，当前不可执行」，**不得**记通过（不得改主干 `skills/` 造注入，P-2） |

### TC-028 正例｜每条 finding 有规范锚：9 个新码逐个可在 `skills/` 检索到

| 要素 | 内容 |
|---|---|
| 覆盖 | R4（PRD:126、PRD:156「每条 finding 有规范锚」）；§6.1 行 4（PRD:299）；**码表为 9 码**（`spec §6.7` 原文列出 9 个码并要求「TC-028 需同步检索这 9 个」）｜源码层 |
| 前置 | P-3；P-10（9 个码当前均未登记，属实现前红） |
| 步骤 | 对 9 个码逐个 Grep `skills/`：`INPUT_TYPE_MISMATCH`、`INPUT_CONTRACT_UNRESOLVED`、`ACCEPTS_DOMAIN_MISMATCH`、`TYPE_BOUNDARY_OVER_BASELINE`、`WAIVER_ORPHAN`、`JUDGE_TEXT_PASSTHROUGH`、`JUDGE_HOLDS_TEXT`、`STATEMENT_INCOMPLETE`、`VOCAB_NO_ANCHOR` |
| 预期 | 9 个码各自在 `skills/` 命中 ≥ 1，且命中行是同一条规范的正文（不是判据载体文件） |
| 判据 | 任一码在 `skills/` 命中 0 → 红。**判别点**：码表从 5 增到 9 后，若仍只检索旧 5 码，`ACCEPTS_DOMAIN_MISMATCH` / `TYPE_BOUNDARY_OVER_BASELINE` / `JUDGE_HOLDS_TEXT` / `VOCAB_NO_ANCHOR` 四个会漏检 → 漏检一个即红（检索集合须与 `spec §6.7` 逐字对齐，不许只报「5 码全过」）。**为什么把 `skills/` 当锚范围**：PRD:144 指明规范载体是 `skills/modeling-conventions/references/model-contract.md` 与 `SKILL.md`；`docs/` 下的 spec/testcase 是判据载体，不算规范锚 |

### TC-029 负例｜规范里有要求但写不出 finding code → 该要求必须删除

| 要素 | 内容 |
|---|---|
| 覆盖 | R4（PRD:156「写不出 finding code 的要求视为软要求，删掉」）｜源码层 |
| 前置 | P-3；`model-contract.md` 的「值域契约」小节已写；**判据载体**（本席补的硬前置）：该小节内须有一张「规范句 ↔ finding code」对照表，或在 `check-skill-single-source.mjs` 里加一条逐句找码的机检项；两者皆无 → 本用例无法机判（Q-15） |
| 步骤 | ① 读对照表，断言表行数 ≥ 该小节内「要求句」数（要求句 = 含「必须 / 不得 / 只许」的句子）；② 对表中每个码，回 `src/docgen` 与该码的门脚本确认它真实存在；③ 反向：在副本小节里新增一句无码要求（如「建议入参尽量窄」），跑 `node scripts/common/checks/check-skill-single-source.mjs` |
| 预期 | ① 每句要求都能对上一个码，未对上句数 = 0；② 码全部真实存在（不存在 = 假锚）；③ 单源门报「要求无码」类 finding，退出码 1 |
| 判据 | ① 无对照表也无机检项 → 判「判据缺载体」并挂 Q-15，**不得**以「人工阅读后记通过」代替（本席第 1 轮即犯此错，见 §8 P2-03）；① 出现无码要求未删 → 红；② 码在代码里不存在 → 红（等于规范给了个假靶子）；③ 退出码 0 → 红 |

### 4.5 R5 组：豁免收敛与对账（TC-030 ～ TC-037）

### TC-030 正例｜终态豁免只剩 `range` 1 条

| 要素 | 内容 |
|---|---|
| 覆盖 | R5（PRD:127、PRD:278）；§6.1 行 5（PRD:300）｜产物层 |
| 前置 | P-3；D-1（当前 27 条）；P4 已完成 |
| 步骤 | 读 `waivers.json`，断言数组长度与 id 集合 |
| 预期 | 长度 = 1；唯一 id = `PRIMITIVE_SHAPE:range`；`check-waivers.mjs` 输出 `check-waivers ok（1 条豁免 / 0 过期）` |
| 判据 | 长度 > 1 → 红；若保留的是 `PRIMITIVE_ENTRY:*` 而非 `PRIMITIVE_SHAPE:range` → 红（P4 已删 `entry` 判据，`PRIMITIVE_ENTRY` 类应全部失效，见 PRD:281） |

### TC-031 负例｜孤儿豁免：登记一条本次不存在的 finding → `WAIVER_ORPHAN:<id>`

| 要素 | 内容 |
|---|---|
| 覆盖 | R5（PRD:127、PRD:261-262、PRD:300）；§7.2 Q-3（PRD:351）｜退出码层 |
| 前置 | P-5（`findings.json` 待新建）；P-2；**脚本改造前置**：`check-waivers.mjs` 的 `main()` 写死 `loadWaivers(REPO)`（`check-waivers.mjs:81`），当前**不接受 `--root`**，须先加 `--root` 或依赖注入才能指向副本（Q-14） |
| 步骤 | ① 给 `check-waivers.mjs` 加 `--root`（或把 `loadWaivers` 改为注入）；② 在副本的 `waivers.json` 里加一条 `{ "id": "PRIMITIVE_ENTRY:noSuchOp", "rule": "PRIMITIVE_ENTRY", "file": "src/docgen/models/shared/operators.ts", "reason": "反向夹具", "owner": "sdet", "expiresAt": "2027-06-30" }`；③ 先跑各门产出清单，再跑 `check-waivers.mjs --root <副本>` |
| 预期 | stderr 含 `WAIVER_ORPHAN:PRIMITIVE_ENTRY:noSuchOp`；退出码 1 |
| 判据 | 退出码 0 → 红。**判别点**：六字段全填、未过期、`file` 也对，只有「不存在」这一个错因——现有 `scanWaivers`（`check-waivers.mjs:32-43`）的**三条** `out.push`（`WAIVER_INCOMPLETE` / `WAIVER_INVALID_ID` / `WAIVER_EXPIRED`）全过，所以这条只有新判据能抓。**未改造时的记法**：脚本无 `--root` 则本用例记「需脚本改造，当前不可执行」，不得记通过 |

### TC-032 负例｜`findings.json` 未清空 → 上一轮残留造成假绿

| 要素 | 内容 |
|---|---|
| 覆盖 | R5（PRD:260「每轮 check 前清空该文件」、PRD:267）｜产物层 |
| 前置 | P-5；**执行环境前置**：本用例会写 `output/registry/findings.json`，须在独立 worktree（或 `git stash` 前的隔离副本）上做，不污染主干 `output/`；`check-waivers.mjs` 当前不接受 `--root`（`check-waivers.mjs:81` 写死 `loadWaivers(REPO)`），故只能用 worktree 而非 `--root` 指向副本（Q-14） |
| 步骤 | ① 第一轮跑门，清单里留有 `PRIMITIVE_ENTRY:eq`；② 手工把 `eq` 的 `entry` 改成 `of`（finding 不再产生），**不删**清单残留，直接第二轮跑 `node scripts/common/checks/check-waivers.mjs` |
| 预期 | 第二轮必须红（清单陈旧 → 要么 `WAIVER_ORPHAN` 要么「清单时间戳/轮次不符」类 finding） |
| 判据 | 第二轮退出码 0 → 红。**判别点**：这是 PRD:267 点名的假绿路径；若门只在「清单不存在」时清空，残留就永久生效。门的正解是每轮开头清空（由 `check-all` 或门的第一次写做） |

### TC-033 边界｜全集 = `applyWaivers` **过滤前**：豁免生效时不得报孤儿

| 要素 | 内容 |
|---|---|
| 覆盖 | R5（PRD:150、PRD:261、PRD:338 Q-3「过滤前」）；§7.2 Q-3｜退出码层 |
| 前置 | P-5；D-1（当前 26 条 `PRIMITIVE_ENTRY` 全部命中） |
| 步骤 | 不清空清单、不改豁免，正常跑一轮全部门 + `check-waivers.mjs` |
| 预期 | `WAIVER_ORPHAN` = 0（26 条命中豁免的 finding 在过滤前全集里都存在）；退出码 0 |
| 判据 | 报出 26 条孤儿 → 红（说明实现拿「过滤后」当全集——过滤后它们全被吞掉，于是全成孤儿）。**这是本 R 最容易写反的一条**：全绿与全红只差「取集合的时机」 |

### TC-034 负例｜只挪注册位置、不建载体 → 判据失能 exit 1

| 要素 | 内容 |
|---|---|
| 覆盖 | R5（PRD:150「仅挪注册位置不成立」、PRD:338）｜退出码层 |
| 前置 | P-5；副本里把 `check-all.mjs:767` 的 `waivers` 移到 `:778` 之后（只改顺序） |
| 步骤 | 跑 `npm run check`（副本） |
| 预期 | `check-waivers` 因「无全集输入」判据失能，退出码 ≠ 0；stdout 不得出现 `check-waivers ok` |
| 判据 | 退出码 0 且打印 `check-waivers ok` → 红。**判别点**：注册位置现在是 `:767`，早于 `:778` 的 `operator-system`（PRD:82）；只把它挪后，看起来「顺序对了」，但若没有 `findings.json` 或现场 `scan*`，孤儿判据就无数据可判——PRD 明写这种情况不算成立 |

### TC-035 负例｜`operator-audit` 出现 1 条 red verdict → 退出码非 0

| 要素 | 内容 |
|---|---|
| 覆盖 | R5（PRD:262「所有门有红即 exit 1」、PRD:278）；D-13（`operator-audit.mjs:151`）｜退出码层 |
| 前置 | P-2；**M0 已落地**（`operator-audit.main()` 支持注入算子表）：M0 是不动生产代码的接线批，实施后 `main()` 可直接吃注入的算子表与根目录，故本用例**不再是「不可执行」**；M0 前若仍未接线，则记「M0 前置未满足」，不得记通过 |
| 步骤 | ① 单测内联一个 `fakeOps`（在真表基础上加 1 条 `group: 'bogus'`），调 `auditOperators(fakeOps)` → 断言 `rows.filter(r => r.verdict !== 'ok').length === 1`；② 用 M0 的注入入口把 `fakeOps` 交给 `main()`，跑 `node scripts/common/tools/operator-audit.mjs --ops <fixture> --root <副本>`，读末行与退出码 |
| 预期 | ① `red = 1`、`ok = 75`；② 末行 `verdicts ok=75 red=1`；退出码 **1** |
| 判据 | ② 退出码 0 → 红。**现状即实现前红**：`operator-audit.mjs:150` 打印计数，`:151` `return 0`（D-13 原文），所以人造 red 也返回 0；PRD:262 要求删掉这个 `return 0`。**M0 已落地后**本用例必须实跑，不得再以「需脚本改造」为由跳过 |

### TC-036 负例｜`system-selfcheck` 出现 `empty=1` → 退出码非 0

| 要素 | 内容 |
|---|---|
| 覆盖 | R5（PRD:262）；D-13（`system-selfcheck.mjs:182`）｜退出码层 |
| 前置 | P-2；**可执行路径已核**：`runTable` 用 `const waivers = loadWaivers(root) ?? []`（`system-selfcheck.mjs:124`），故 `--root` 能换掉豁免；`range` 类本来就无算子（`all.length === 0`，`:45`），删掉它的豁免即进 `empty` 分支，不需改算子表 |
| 步骤 | ① 造副本根 `tmp/neg-empty`：从 `data/docgen/registry/waivers.json` 复制一份并删掉 `PRIMITIVE_SHAPE:range` 那条（第 19 行）；② 跑 `node scripts/common/tools/system-selfcheck.mjs --table shape --root tmp/neg-empty` |
| 预期 | 打印行含 `空类未豁免 1`（`:139` 的行格式 `shape 有算子的类 N / 同类差异 d / 空类未豁免 1`）；**stderr 不得含「判据失能」**；退出码 **1** |
| 判据 | 退出码 0 → 红。**必须排除「判据失能」型 exit 1**（P2-01）：`runTable` 自身在分母为 0 等情形抛错后走 `:175` 的 `return 1`，那也会给 1，但与本条要测的「有红却不拦」不是一回事——故须同时断言 ① stdout 有正常的 `shape …` 打印行、② stderr 无「判据失能」。**现状即实现前红**：`:181` 打印、`:182` `return 0`；`empty=1` 不抛异常（`gate3` 把它算进 `red`，但 `system-selfcheck` 自己不看 `red`） |

### TC-037 边界｜豁免 `file` 不匹配 → 不吞 finding 且报孤儿

| 要素 | 内容 |
|---|---|
| 覆盖 | R5（PRD:150「匹配统一走 `applyWaivers` 三件：完整 id + `file` 相等 + 未过期」）｜退出码层 |
| 前置 | P-5；D-1（27 条的 `file` 全是 `src/docgen/models/shared/operators.ts`）；**脚本改造前置**：`check-waivers.mjs` 不接受 `--root`（`check-waivers.mjs:81`），须先加 `--root` 或在 worktree 上做（Q-14） |
| 步骤 | 在副本（worktree）里把某条豁免的 `file` 改成 `src/docgen/models/rules/types/schema.ts`，跑全部门 + `node scripts/common/checks/check-waivers.mjs` |
| 预期 | 该 finding **不被吞**（原门照常报红）+ `check-waivers` 报 `WAIVER_ORPHAN:<该 id>`；退出码 1 |
| 判据 | finding 被吞（`applyWaivers` 只比 id 不比 file）→ 红（`check-waivers.mjs:64-70` 的三件会失效）；静默改 `file` 后仍全绿 → 红。**判别点**：这条把「id 对但文件不对」与 TC-031「id 完全不存在」区分开，两者都该报孤儿。**未改造时的记法**：脚本无 `--root` 且不允许改主干 `data/` → 记「需脚本改造，当前不可执行」 |

### 4.6 R6 组：陈述不冒充判定（TC-038 ～ TC-051）

### TC-038 负例｜`judge` 读 `a.text` → `JUDGE_TEXT_PASSTHROUGH`（S-1 / S-5）

| 要素 | 内容 |
|---|---|
| 覆盖 | R6（PRD:128、PRD:225 S-1、PRD:229 S-5、PRD:301）；§6.1 行 6｜AST 层 + 计数层 |
| 前置 | P-4（`check-statement.mjs` 待新建）；D-2（`statement: true` 基线 8 条）。**窗口按批写死**：S1 之前**没有**任何计数基线（PRD:229 自认「AST 口径基线在 S1 出」），故 S1 前只判下界；S1 出基线、S2 起按批判等值 |
| 步骤 | 对 `OPERATORS` 全部 L1 算子做 AST 扫描：找 `judge` 函数体里的 `MemberExpression`，其 object 标识符为 `a` 或 `o`、property 为 `text`；输出 `JUDGE_TEXT_PASSTHROUGH` 集合；另取结构轴 `JUDGE_HOLDS_TEXT`（judge 的 `args` 仍含 `text` 键）作对照 |
| 预期 | **S1 前**：`JUDGE_TEXT_PASSTHROUGH` ⊇ B 类 4 条（`escalationStatement` / `ruleObligationStatement` / `sequenceStatement` / `seatRoleStatement`），条数 **≥ 4** 即算过下界（不比对不存在的基线）。**S2 后**：`JUDGE_TEXT_PASSTHROUGH` = **0**（不是 4；`spec §10.2` 原文「AST 轴：`JUDGE_TEXT_PASSTHROUGH` … **4**（B 类）→（S2）**0**」）。**两轴分离**（`spec §10.2` 标题「两条计数轴（分离，禁止混用）」）：结构轴 `JUDGE_HOLDS_TEXT` 在 S2 后为 **4**，S3 后为 **3**（8 条持 `text` 的 judge − B 类 4 − C 类 1 = A 类 3；A 类要到 S4 才删 `args.text`），S4 后为 **0**（`spec §10.2` 原文「**8** →（S2）4 →（S3）**3** →（S4）0」） |
| 判据 | **S1 前**：4 条里漏一条 → 红；集合为空 → 判据失能红；**不得**以「与不存在的基线不符」判红或判绿。**S2 后**：AST 轴 ≠ 0 → 红（本条要抓的正是「S2 做完了却还停在 4」）。**禁止两轴混用**：用结构轴 4 去判 AST 轴 → 红（`spec §10.2`）；两轴取值互相代入 → 红。**逐条可核（S1 前状态，基线提交 `54b4f0e1`）**：`escalationStatement` / `ruleObligationStatement` / `sequenceStatement` / `seatRoleStatement` 的 `judge` 均含 `String(a.text ?? '')` 或 `const t = String(a.text ?? '')`；S2 提交后四处全部删除，集合归 0（见 TC-043 ①） |

### TC-039 边界｜AST 口径与正则退路 `\ba\.text\b` 口径一致

| 要素 | 内容 |
|---|---|
| 覆盖 | R6（PRD:225 S-1 明写「AST 判 `MemberExpression`，退路为正则 `\ba\.text\b`」）｜AST 层 + 源码层 |
| 前置 | 同 TC-038 |
| 步骤 | 同一批算子跑两遍：AST 版与正则版，取两个 finding 集合做差集 |
| 预期 | 两个集合相等（差集为空） |
| 判据 | 差集非空 → 红，并指出差在哪条算子。**判别点**：`o.text` 的情况正则 `\ba\.text\b` 抓不到（`operators.ts:589` `render: (o) => String(o.text ?? '')` 是 `o.text`），所以退路正则只抓 `a.text`；若实现只用退路，`judge` 里写成 `o.text` 就会漏。差集为空即证明口径已对齐 |

### TC-040 负例｜`statement: true` 缺 `expiresAt` → 红（S-2）

| 要素 | 内容 |
|---|---|
| 覆盖 | R6（PRD:226 S-2、PRD:341 Q-6）；**`accepts` 不进豁免表**（`spec §6.1` 把 `accepts` 定为算子声明面，48 条必填）｜产物层 + 退出码层 |
| 前置 | P-3；D-2（8 条当前**全无**到期日，故本用例实现前必红） |
| 步骤 | 跑 `check-waivers.mjs`（S-2 挂在它做同源校验），读 `statement` 相关 finding；再对 48 条 L1 算子核 `accepts` 声明面 |
| 预期 | ① 8 条各报一条「`statement` 缺 `owner` / `expiresAt`」——**只这两项**，`accepts` 不是豁免字段、不进豁免表；② 48 条 L1 算子的 `accepts` 由算子自身声明，缺失时归 `INPUT_CONTRACT_UNRESOLVED`（陌生码 0 个） |
| 判据 | ① 8 条一条都不报 → 红（PRD:226 明写「当前 8 条全红（都没到期日）」）；把 `accepts` 当成 S-2 的第三项、要求写进豁免表 → 红（`spec §6.1` 已把 `accepts` 划到声明面，不进豁免表）；② 为「缺 `accepts`」新造字段或新造码（如 `ACCEPTS_MISSING`）→ 红（归 `INPUT_CONTRACT_UNRESOLVED`，**不新增字段、不新增码**）。**判别点**：本条与 TC-037 互补——豁免表只该承载「已知放行的 finding」，不该承载「算子该有的声明」 |

### TC-041 负例｜门 3 不再排除 `statement`（S-3）

| 要素 | 内容 |
|---|---|
| 覆盖 | R6（PRD:227 S-3、PRD:355 Q-7）；D-14（两处 filter）｜源码层 + 计数层 |
| 前置 | P-3；D-14 |
| 步骤 | ① Grep `statement !== true` 于 `scripts/` → 应 0 命中；② 跑 `system-selfcheck.mjs --table shape`，读 `同类差异` |
| 预期 | ① 0 命中；② 8 条重新进同类比较，`同类差异` 数字等于「8 条按 `primitive` 分桶后的偏差数」（具体值由 S1 出） |
| 判据 | ① 命中 ≥ 1 → 红；② `同类差异` 与「排除 `statement` 时」完全相同 → 红（说明仍在排除）。**口径提示**：D-14 显示有两处 filter（`system-selfcheck.mjs:51` 与 `operator-audit.mjs:73`），PRD:227 只点了前者，见 **Q-04** |

### TC-042 负例｜`judge` 内第二求值入口（`JSON.parse` + `OPERATORS[`）→ 红（S-4）

| 要素 | 内容 |
|---|---|
| 覆盖 | R6（PRD:228 S-4、PRD:219 C 类）；§6.1 行 6｜源码层 |
| 前置 | P-3；C 类现状：`globalRuleStatement` 的 `judge` 内同时含 `JSON.parse(String(a.checksJson ?? '[]'))`（`operators.ts:669`）与 `const spec = OPERATORS[String(op)]`（`operators.ts:673`） |
| 步骤 | 扫全部 `judge` 源码：同时含 `JSON.parse` 与 `OPERATORS[` 即命中；打印命中集合 |
| 预期 | 命中集合 = `{ globalRuleStatement }`（1 条）；S3 之后该集合为空 |
| 判据 | 命中 ≠ 1（S3 前）→ 红；S3 后 ≠ 0 → 红。**判别点**：只查 `JSON.parse` 会误伤（有些算子解析参数是合法的），只查 `OPERATORS[` 也会误伤（组合算子可能查表）；两条件必须**同时**成立 |

### TC-043 正例｜B 类 4 条降级验收：保留 `judge`、判结构、句面交出句算子，整句直通 8 → 4

| 要素 | 内容 |
|---|---|
| 覆盖 | R6（PRD:233、PRD:243 S2、PRD:252 G-3 的宿主问题）｜产物层 + 计数层 |
| 前置 | P-3；P-5；D-2；D-3（整句直通 8） |
| 步骤 | S2 批落地后：① 断言 4 条**仍是** `kind: 'judge'` 且 `group: 'judge'`，`args` 无 `text`、无 `render`、`sayBy` 指向已登记 text 算子；② 断言 4 条新增 text 出句算子（`statementText*`）：`carries: 'logic'`、`judgedBy` 指向对应 judge、`textReason: 'logic-carrier'`、无 `primitive`、`required` 为空；③ 跑 `system-selfcheck.mjs --table statement-passthrough` 与 `check-statement.mjs --report`；④ **查注册时点**：`check-statement` 自 S2 起已注册进 `check-all` 且以 `--report` 运行 |
| 预期 | ① 4 条 `kind === 'judge'`、`args` 无 `text`、无 `render`、`sayBy` 可解析；② 4 条出句算子字段齐、`judgedBy` 所指 id 都是 judge；③ 打印行 `整句直通 4`；`statement passthrough 0 holds 4 incomplete 0`；④ `check-all.mjs` 中能找到 `check-statement` 的 `runCheck` 行，且该行参数含 `--report`（`spec §12.2` 原文「除 §6.5 的 `check-statement` 在 S2 即注册（`--report`）外……」，即 **S2 起注册、S4 转阻断**） |
| 判据 | ① 4 条 `kind` 被改成 `text`（旧方案② 残留）→ 红；`judge` 被删成空壳 → 红（与方案① 冲突，见 PRD §4.6.3）；② 出句算子缺 `judgedBy` / `textReason` → 红；③ 整句直通仍为 8 → 红；`incomplete ≠ 0` → 红（`statementText*` 的 `judgedBy` 指错即无宿主门）；④ **S2 起 `check-all` 里找不到 `check-statement` 行 → 红**（U-1 裁决①：S2 即注册，不得等到 P4）；该行缺 `--report`（S2 就直接阻断）→ 红（会让 S1/S2 期间「允许红」失效）；S4 后仍带 `--report` → 红（应收口为阻断）；**产物 hash 非零 diff → 红**（须过 TC-050） |

### TC-044 正例｜C 类 1 条改走 `evalCond`：`OPERATORS[` 在 `judge` 内 = 0，整句直通 4 → 3

| 要素 | 内容 |
|---|---|
| 覆盖 | R6（PRD:234、PRD:244 S3）｜源码层 + 计数层 |
| 前置 | TC-043 已过 |
| 步骤 | S3 批落地后：① 断言 `globalRuleStatement.judge` 源码里 `JSON.parse` 与 `OPERATORS[` 均 0 命中；② 断言模型里出现 `allOf` 条件节点数组（`checksJson` 字符串消失）；③ 跑 `statement-passthrough` |
| 预期 | ① 两者 0 命中；② 模型侧有 `allOf` 节点且 `checksJson` 键 0 命中；③ `整句直通 3` |
| 判据 | 整句直通 ≠ 3 → 红；`checksJson` 仍存在 → 红（等于没搬）；搬过去以后 `evalCond` 未被复用（新增了一份求值器）→ 红（PRD:234「求值入口回到唯一一份」）。**判别点**：这条同时是 R2 的支撑——`of` 路径解析只能有一份实现 |

### TC-045 正例｜A 类 3 条拆「判定 / 出句」：删 `args.text`，整句直通 3 → 0

| 要素 | 内容 |
|---|---|
| 覆盖 | R6（PRD:235、PRD:245 S4、PRD:341 Q-6）｜源码层 + 计数层 |
| 前置 | TC-044 已过；D-19（样板 `permissionWrite` / `permissionCommand`） |
| 步骤 | S4 批落地后：① 断言 `permissionTier` / `banStatement` / `ruleTriggerStatement` 的 `args` 无 `text` 键；② 断言三者 `judge` 仍读 `v`（判「值是否落在档位/禁面/触发面」）；③ 两路检索确认 `statement` 字段整体消失；④ 跑 `statement-passthrough` |
| 预期 | ① 三者 `args.text` 均不存在；② 三个 `judge` 的 AST 里 `v` 被使用；③ **两路都命中 0**：Grep `statement\?:` 于 `operators.ts` → 0（类型声明 `operators.ts:50` 的 `statement?: boolean` 已删）、Grep `statement: true` 于 `operators.ts` → 0；④ `整句直通 0` |
| 判据 | ① 仍有 `text` → 红；② `judge` 不再读 `v`（判定被删成空壳）→ 红，这正是把 A 类错拆成 B 类；③ 两路任一命中 > 0 → 红。**不得**用 Grep `statement`（裸词）判 0：`operators.ts:48` 的注释含 `statement-passthrough`，裸词恒命中 > 0，该断言不可满足（本席第 1 轮即写错，见 §8 P1-03）；④ ≠ 0 → 红。E2E 约束：`output/**` 必须零 diff（PRD:254 明写「拆 A 类会动 `args.text`，容易碰到产物文案」） |

### TC-046 正例｜S1 基线批：5 条 finding 各有输出、允许红、不注册 `check-all`

| 要素 | 内容 |
|---|---|
| 覆盖 | R6（PRD:241 S1、PRD:286「S1 是只读基线批」）｜计数层 + 退出码层 |
| 前置 | P-3；P-4（4 个新脚本） |
| 步骤 | S1 批落地后：① 逐个直跑 5 条判据脚本，记录输出；② 断言 `scripts/check-all.mjs` 里没有这 5 个脚本的 `runCheck` 行；③ 跑 `npm run check` |
| 预期 | ① S-1～S-5 各至少一条 finding 输出（允许红）；② `check-all.mjs` 中命中 0；③ `npm run check` 退出码 0 |
| 判据 | ① 任一判据无输出 → 红（判据失能）；② 提前注册进 `check-all` → 红（S1 的定义就是**不注册**，PRD:241 原文「不注册进 `check-all`」；**唯一例外**：`check-statement` 自 **S2** 起以 `--report` 注册，见 TC-043 ④，不在 S1 内）；③ 退出码 ≠ 0 → 红 |

### TC-047 边界｜S1 批不阻断的可观察形态：`npm run check` 绿且 5 个新码 0 出现

| 要素 | 内容 |
|---|---|
| 覆盖 | R6（PRD:241、PRD:248 S-5 反向夹具「整句直通 > 0 → 红」）；R5（PRD:262 拦人）｜退出码层 |
| 前置 | TC-046 已过 |
| 步骤 | ① Grep 5 个新码于 `npm run check` 的 stdout；② 在 S1 期间人为把某个 `judge` 改成读 `a.text`（造一条 S-5 红），再跑 `npm run check` |
| 预期 | ① 5 个新码出现 0 次；② 仍 exit 0，且独立脚本直跑时 exit 1 |
| 判据 | ① 出现 ≥ 1 → 红（S1 已偷偷接入主干）；② 独立脚本直跑仍 exit 0 → 红（S-5 判据无判别力）。**判别点**：这是「允许红」与「判据有效」必须同时成立的一对要求——只测「允许红」会把「判据坏了」当合规 |

### TC-048 正例｜P4：`PRIMITIVE_ENTRY` 26 条一次归零（删 `entry` 判据后只剩 `range`）

| 要素 | 内容 |
|---|---|
| 覆盖 | R5（PRD §3.1 第 5 条、§5 P4 行、§9 说明 3）｜产物层 + 计数层 |
| 前置 | TC-043 已过（S4 收口）；D-1、D-5 |
| 步骤 | ① S4 后读 `waivers.json`，统计 `rule === 'PRIMITIVE_ENTRY'` 条数并跑 `check-operator-system.mjs` 读门 1；② P4 删 `entry` 判据并删除 26 条豁免后复读两数 |
| 预期 | ① `PRIMITIVE_ENTRY` = 26，门 1 仍 `0/48`；② `PRIMITIVE_ENTRY` = 0，`waivers.json` 只剩 `PRIMITIVE_SHAPE:range` 1 条，门 1 仍 `0/48` |
| 判据 | ① ≠ 26 → 红（说明 B 类被误改出 judge）；② ≠ 0 或仍残留 `PRIMITIVE_ENTRY` → 红；任一步分母 ≠ 48 → 红（Q-09 已裁决，见 PRD §9） |

### TC-049 负例｜P4 顺序反做（先删 `entry` 再收 `statement`）→ 26 条全成孤儿

| 要素 | 内容 |
|---|---|
| 覆盖 | R5（PRD §5 P4「**先**按 §4.6 走 S1–S4……**再**门 1 改判据并删 `entry`」、§9 说明 3）｜退出码层 + 计数层 |
| 前置 | P-5；副本里把顺序反过来：先删 `entry` 判据 |
| 步骤 | ① 副本中删掉门 1 的 `entry` 判据（`check-operator-system.mjs:29-33` 的 `gate1` 不再产 `primitive-entry-missing`）；② 保留 26 条 `PRIMITIVE_ENTRY` 豁免；③ 跑 `check-waivers.mjs` |
| 预期 | 26 条全部报 `WAIVER_ORPHAN`，退出码 1 |
| 判据 | 退出码 0 → 红。**判别点**：`entry` 判据一删，`primitive-entry-missing` 这个 finding 就不再产生（`operator-audit.mjs:51` 是唯一产点），26 条豁免当场全部失去对应 finding。这正是 PRD §9 说明 3 说的「P4 删 `entry` 后 26 条一次归零」，只是反序做会让它们先以「孤儿」形态炸掉——本用例把「顺序不可换」变成可观察证据 |

### TC-050 边界｜每批「产物零 diff」：`_baseline.json` 零 diff + `output/` hash 快照零 diff

| 要素 | 内容 |
|---|---|
| 覆盖 | R1–R6 共用的批次纪律（PRD:132 非目标、PRD:254、PRD:286、PRD:321-328）；§6.2 每批通用（PRD:316-318）｜产物层 |
| 前置 | P-6；D-17（`output/` 已被 `.gitignore:33` 忽略）、D-18 |
| 步骤 | ① `git diff --stat -- '**/_baseline.json'`；② 按 PRD:323-327 的 PowerShell 生成 `output` 的 SHA256 清单，与 `docs/reports/baseline/` 下快照逐行比对 |
| 预期 | ① 输出为空；② 差异行数 = 0 |
| 判据 | ① 非空 → 红；② 差异非空 → 该批回滚（PRD:287「回滚粒度 = 一批」）。**为什么必须先有 P-6**：`docs/reports/baseline/` 当前不存在，没有快照时本用例无法执行；此时记「前置未满足」**不得**记通过。S1 批例外：允许判据红，但产物仍须零 diff（PRD:286） |

### TC-051 边界｜B 类降级后门 1 / 门 4 / 门 5 的分母不变（PRD §9 已写）

| 要素 | 内容 |
|---|---|
| 覆盖 | R5（PRD:233「且不再占门 3 名额」）+ R6（PRD:243）｜计数层 |
| 前置 | D-3（门 1 分母 48）、`check-operator-system.mjs:59-69`（门 4 分母 = `l1.length * 4`）、`:73-76`（门 5 分母 = `l1.length`） |
| 步骤 | S2 批前后各跑一次 `check-operator-system.mjs`，记录门 1 / 门 4 / 门 5 的分母 |
| 预期 | 门 1：48 → 48；门 4：192 → 192；门 5：48 → 48（B 类保留 judge/group=judge，分母不变） |
| 判据 | 任一门的**分子不变而分母下降** → 红（说明 B 类被误改出 judge，与方案① 冲突）；分母与 PRD §9 所写 48/192/48 不一致 → 红（Q-09 已裁决，不再待确认） |

## 5 实现前红台账（用例必须在实现落地之前失败）

| 用例 | 实现前状态（可观察） | 为什么会红 | 变绿的条件 |
|---|---|---|---|
| TC-001、TC-007 | Grep `accepts` 于 `src/docgen` 命中 0；`operators.ts:16` 只有 `OpDomain` | `accepts` 字段不存在 | 每个 `kind:'judge'` 算子带 `accepts`，且 `ValueBase` 只定义一次 |
| TC-002、TC-003、TC-004、TC-006 | `schema.ts:212` 与 `walk.ts:160` 都是 `fn(v, c, input)` 直调，无类型校验；`INPUT_TYPE_MISMATCH` 全仓 0 命中 | 运行时校验未落 | 两处落点各抛码；抛出点计数 = 2 |
| TC-009、TC-010、TC-011、TC-012、TC-013、TC-014、TC-015、TC-017 | `check-input-contract.mjs` 不存在（P-4） | 门待新建 | 门落地，`--root` 可用，分母 = 枚举点数 |
| TC-018、TC-019、TC-021、TC-022、TC-023、TC-024、TC-025 | `check-type-boundary.mjs` 不存在（P-4） | 门待新建 | 门落地，`--baseline` / `--zero` 两档 |
| TC-026、TC-027、TC-028、TC-029 | `model-contract.md` 的「值域契约」小节未写；5 个新码未进 `skills/` | 规范侧未写 | 小节落 + 5 码有锚 |
| TC-030 | `waivers.json` 27 条（D-1） | 未收敛 | P4 后只剩 `PRIMITIVE_SHAPE:range` |
| TC-031、TC-032、TC-033、TC-034、TC-037 | `findings.json` 不存在（P-5）；`scanWaivers` 只有**三条** `out.push`（`WAIVER_INCOMPLETE` / `WAIVER_INVALID_ID` / `WAIVER_EXPIRED`，`check-waivers.mjs:38-40`），无孤儿判据 | 孤儿判据无载体、无实现 | 清单 + 差集落地 |
| TC-035 | `operator-audit.mjs:151` 为 `return 0`（D-13） | 打印后不拦 | 删 `return 0`，按 `red > 0` 定退出码 |
| TC-036 | `system-selfcheck.mjs:182` 为 `return 0`（D-13） | 打印后不拦 | 同上 |
| TC-038、TC-039、TC-042、TC-043、TC-044、TC-045、TC-046、TC-047 | `check-statement.mjs` 不存在；`statement: true` 8 条、整句直通 8（D-2、D-3） | S1–S4 未做 | 5 条判据可跑，整句直通按批递减到 0 |
| TC-040、TC-041 | 8 条 `statement` 无 `expiresAt`；`system-selfcheck.mjs:51` 与 `operator-audit.mjs:73` 仍在排除 | S-2 / S-3 未做 | 三项齐备；两处 filter 删除 |
| TC-048、TC-049、TC-051 | 门 1 `PRIMITIVE_ENTRY 0/48`（D-3、D-5） | 未到 P4 | 26 条在 S1–S4 不变 → P4 一次归零，剩 `range` 1 |
| TC-050 | `docs/reports/baseline/` 不存在（P-6） | 快照未入库 | 快照入库后可比对 |

## 6 与 PRD 冲突 / 待确认（不自行改需求）

| # | 位置 | 冲突点 | 本席处置 |
|---|---|---|---|
| Q-01 | PRD:113「门 5（sayable）因为 `render` 非空而绿，等于用『有渲染』冒充『可陈述』」 | 这是病因陈述，但 R6 / §6.1 六行判据里**没有**任何 finding code 承载它。按 PRD:156「写不出 finding code 的要求应删除」，它现在既非判据也非可测项 | **待确认**：或是给它一个码（如 `SAYABLE_BY_SELF_RENDER`）并补用例，或是从 §2.5 病因段删掉。本席不代裁（G-1） |
| Q-02 | PRD:253、PRD:367「`排版兜底 23` 尚未定性……先定性再定目标」 | 指标已出现在 `output/registry/system-selfcheck.json:131` 且被 `statement-passthrough` 行打印，但没有判据与目标值 | **待确认**：P2 定性后再补用例；在此之前不得把 23 写进任何 exit 判据（G-2） |
| Q-03 | PRD:123 只定义「声明与实际值不符 → `INPUT_TYPE_MISMATCH`」 | **未定义**「值不存在（`undefined` / `null`）」算不符还是另一种 finding | **待确认**：TC-005 只记录口径缺口，不判绿 |
| Q-04 | PRD:227 S-3 只点 `system-selfcheck.mjs:51` 的 filter | `operator-audit.mjs:73` 有第二处等价排除（D-14），PRD 未点 | **待确认**：建议 spec 明写两处都要删。TC-041 按「两处都删」判，若 spec 只删一处则本用例会红 |
| Q-05 | PRD:125 基线是「处数/文件数」二元组，判据句只写「不超基线」 | 「超」是比两轴还是只比处数未写 | **已裁决（闭环）**：用户裁决**两轴分别判**——处数 +1 红、文件数 +1 也红，两者分别断言（TC-020 已按此改写为负例，两轴各自独立判）；`spec §6.3` 的四项逐项比对亦支持此口径。本条不再待确认 |
| Q-06 | PRD:197 点名「把 `unknown` 改名叫 `Json`」是反模式 | 但 R3 的三条计数都是字面量匹配，别名/`type Json = unknown` 一句话即绕过；PRD 未给别名判据与 finding code | **待确认**（TC-022）：若不加，`--zero` 存在系统性假绿 |
| Q-07 | PRD:51-54 基线表只有 `models` / `infra` 两目录；PRD:125 与 PRD:279 的终态要 `models` / `infra` / `builders` 三目录 | `builders/` 在迁移期无基线数字 | **待确认**（TC-023、TC-024）：`--baseline` 不得含 builders，`--zero` 必须含 |
| Q-08 | PRD:229 S-5「当前 8 条（自述口径）；AST 口径基线在 S1 出」 | 8 是自述口径下的数；AST 口径（`judge` 读 `a.text`）的真实条数 PRD 只给了 B 类 4 条为命中，A 类 3 条的 `judge` 是否读 `a.text` 未明说。本席核对源码：A 类 3 条的 `judge` 均**不**读 `a.text`（`permissionTier` `operators.ts:588` 用 `a.tools`；`banStatement` `:636` 用 `a.forbid`；`ruleTriggerStatement` `:707-709` 用 `a.trigger` 与 `v`），C 类 `globalRuleStatement` 的 `judge` 也不读 `a.text`（`:667-683` 只读 `a.checksJson` 与 `input`） | **待确认**：AST 口径应为 4，而非 8；S5 与 S2 的「整句直通 8 → 4」两个数不一致，需 spec 统一（TC-038 按「≥ B 类 4 条」判，不锁死 8） |
| Q-09 | PRD 全文未写 B 类降级后的门 1 / 门 4 / 门 5 分母 | 早期按「`l1.length` 从 48 降到 44」推算 | **已裁决（闭环）**：方案① 下 B 类保留 `kind:'judge'`，分母 **48/192/48 不变**；PRD §9 已写死，`44/176` 属旧方案残留并废弃。TC-048、TC-051 已按此改写 |
| Q-10 | PRD:4 定稿前出口要求「§6.1『基线档』命令可跑且数字与 §2.3 一致」 | 但 §6.2 基线档第一条命令 `node scripts/common/checks/check-input-contract.mjs` 是 P1+ 才建的新脚本（PRD:146、P-4），且 §4.5 纪律 3 要求「规范、检测、夹具、豁免收敛一起过 `npm run check`」 | **待确认**：定稿前是否允许该脚本先以「只读数、只报数」形态存在；本席不代裁。当前按「定稿前该命令必须可跑」写准入（TC-009） |
| Q-11 | PRD:295-301 的六条验收全部指向新 finding 码 | **9 个**新码未登记进 `exitCodes.ts`（P-10，`exitCodes.ts:35-37` 原文止于 `'UNATTRIBUTED_SENTENCE'`）；PRD 未列登记要求 | **已由 spec 承接（码数升级）**：`spec §7.3` 把「`exitCodes.ts` 登记 **9 码**」写为 M1 出口，`spec §6.7` 列全 9 码。本文件 P-10 与 TC-028 已同步为 9 码；PRD 侧仍未写登记要求，故本条保留登记，不再要求「5 码」口径 |
| Q-12 | PRD:307 基线档命令的注释「`# 未解析 0；分母 = 枚举点数`」 vs PRD:146 判红口径「**未解析点数 > 0 即红**」 vs PRD:4 出口分层 | 三处表述互不统一：①`PRD:146` 让门在任何阶段都按 `> 0` 判红；②`PRD:307` 的注释把「未解析 0」写成基线档的期望；③`PRD:4` 的定稿前出口只要求「基线档命令可跑且数字与 §2.3 一致」，不要求该门绿。若照 ② 读，定稿前就得先把未解析清到 0，等于把施工出口提前 | **待确认（要求 PRD 侧统一）**：`PRD` §6.2 基线档注释「未解析 0」与 §4.1（`PRD:146`）的判红表述需 PRD 侧统一。本席按两层口径写 TC-009 以求不矛盾——**门永远按 `> 0` 判红（第 1 层）；定稿前出口只核对门输出的数字、不要求门绿（第 2 层）**。若 PRD 定稿改为「基线档要求 0」，TC-009 的第 2 层分支须改回判红 |
| Q-13 | PRD:123 只定义 `INPUT_TYPE_MISMATCH`；R2 只定义 `INPUT_CONTRACT_UNRESOLVED` | 「算子缺 `accepts` 声明」这一错因该归哪个码，PRD 未写 | **已裁决（闭环）**：归 `INPUT_CONTRACT_UNRESOLVED`，**不新增字段、不新增码**；`accepts` 是 48 条 L1 的**算子声明必填**，不进豁免表（`spec §6.1`）。TC-007 与 TC-040 已按此改写；`ACCEPTS_DOMAIN_MISMATCH` 是另一码（声明与 `domain` 映射不符，`spec §6.1`），不用于「缺声明」 |
| Q-14 | PRD:262 的反向夹具「人为造 1 条 red verdict / `empty=1` → 退出码非 0」 | 部分脚本**无法注入**：`check-waivers.mjs` 的 `main()` 写死 `loadWaivers(REPO)`（`check-waivers.mjs:81`，无 `--root` 解析）；`operator-audit.mjs:10` 静态 `import { OPERATORS }`；`check-skill-single-source.mjs:99` 固定 `loadSkillFiles(REPO)` | **部分已闭环**：①`operator-audit` 侧由 **M0 落地（`main()` 支持注入算子表）** 解决 → TC-035 已改为「M0 后必须实跑」，不再记不可执行；②`system-selfcheck` 的 `--root` 本就能换豁免（`loadWaivers(root)`），TC-036 走可执行路径；③仍待改造：`check-waivers`（无 `--root`）与 `check-skill-single-source`（无 `--root`）→ TC-031 / TC-032 / TC-037 / TC-027 记「需脚本改造，当前不可执行」，不得记通过 |
| Q-15 | PRD:156「写不出 finding code 的要求视为软要求，删掉」 | 「某句要求有没有对应码」目前只有人工阅读一种判法，**没有机检载体**，因此 TC-029 原版判据不可机判 | **待确认**：TC-029 已补载体前置（规范内「句 ↔ 码」对照表，或在 `check-skill-single-source.mjs` 加逐句找码项）；两者皆无则记「判据缺载体」 |

## 7 附录：本文件自查表

| # | 检查项 | 结论 | 依据 |
|---|---|---|---|
| 1 | 依据锚 ≥ 2 项且来自 ≥ 2 个不同文件 | 成立：引 `PRD`、`schema.ts`、`walk.ts`、`operators.ts`、`waivers.json`、`system-selfcheck.mjs`、`operator-audit.mjs`、`check-waivers.mjs`、`check-all.mjs`、`check-operator-system.mjs`、`exitCodes.ts`、`system-selfcheck.json`、`operator-audit.json`、`.gitignore`，共 14 个来源 | §1、§2、§4 各表的锚列 |
| 2 | 结论行各带依据锚 | 成立：§3 覆盖表每行带 `PRD:行号`；§5 台账每行「实现前状态」列带 `文件:行号`；§6 每条 Q 带位置锚；每条用例「覆盖」列带 R 编号 + PRD 锚 | §3、§4、§5、§6 |
| 3 | 术语有中文解释且非空 | 成立：§0 共 **21** 条（该表 21 个数据行），全部有中文解释。复算：`Grep '^\| [^ -]' 于 §0 表体` → 21（本席第 1 轮误写 22，见 §8 P2-06） | §0 |
| 4 | 正文问题项为空时须写「全过、无问题」 | 不适用：正文问题项非空（§6 共 Q-01～Q-15 十五条待确认），已在 §6 逐条列出，故不写该行 | §6 |
| 5 | 附录问题项为空时须写「全过、无问题」 | 不适用：同第 4 行，附录未决项与正文同一批（Q-01～Q-15），非空 | §6、本表第 4 行 |
| 6 | 越界声明 | 本轮**未越界**：只写本文件；未改 PRD / spec / 业务代码 / `data/` / `output/`；未执行任何命令（本席档位无命令授权）。故「越界处置动作」= **0 项**（无可声明的越界行为，也无须给出复原命令） | 文首「本轮写作用域」、本行 |
| 7 | 未代填他人签名 | 成立：只署 senior-sdet；PRD 作者、§7.2 八个 Q 的签字位、spec 侧处置均留空 | 文首、§6 |
| 8 | 用例编号连续、无缺号 | 成立：TC-001 ～ TC-051，共 51 条，无空号（每编号一个 `###` 标题，标题行即唯一计数口径） | §4.1～§4.6 |
| 9 | 五要素齐全 | 成立：51 条每条都有「覆盖 / 前置 / 步骤 / 预期 / 判据」五行，无空格 | §4 各用例表 |
| 10 | 正 / 负 / 边界配比：负例 + 边界 ≥ 正例 | 成立：正例 14（TC-001、008、009、017、018、023、026、028、030、043、044、045、046、048）；负例 **25**（TC-002、003、006、007、010、011、012、013、014、019、021、025、027、029、031、032、034、035、036、038、040、041、042、049、**020**）；边界 **12**（TC-004、005、015、016、022、024、033、037、039、047、050、051）。25 + 12 = 37 ≥ 14。**复算命令**：`Grep '^### TC-\d{3} 正例'` → 14、`…负例'` → 25、`…边界'` → 12（三数之和 51）。**TC-020 本轮由「边界」改判「负例」**：裁决后它是一条可判红的负例（两轴分别判），不再以「待确认」形态存在 | §4 各用例标题的「正例 / 负例 / 边界」前缀 |
| 11 | 硬性覆盖点逐项落位 | 成立：类型不符 → TC-002/003/004；字段名拼错 → TC-010；testcase `input` 悬空 → TC-012；`unknown` 超基线 → TC-019/021；孤儿豁免 → TC-031；登记不存在的 finding → TC-031（同一机制，反向夹具即「登记不存在的 finding」）/ TC-037（file 不匹配变体）；`judge` 读 `a.text` → TC-038/039；A/B/C 三类拆解各一条 → TC-045 / TC-043 / TC-044；S1 基线批允许红 → TC-046/047；P4 先 S 后删 entry 的顺序 → TC-049（反向证明）+ TC-048（S5 中间态） | §4、§3 交叉覆盖表 |
| 12 | 每条预期可机械判定 | 成立：预期列只给码、退出码、计数、比对结果或可观察串；无「正常」「正确」「合理」类词 | §4 各用例「预期」列 |
| 13 | 每条判据写明断言层 | 成立：P-11 定义五层，每条「覆盖」列末段带层标记 | §1 P-11、§4 各用例「覆盖」列 |
| 14 | 覆盖缺口已明写 | 成立：G-1 ～ G-4 四条，逐条写「为什么不写用例」与「处置」 | §3 覆盖缺口表 |
| 15 | 与 PRD 冲突处未自行改需求 | 成立：Q-01 ～ Q-15 十五条均登记；其中 **Q-05 / Q-11 / Q-13 已裁决闭环**（TC-020 / TC-028+P-10 / TC-007+TC-040）、**Q-14 部分闭环**（M0 解 operator-audit，其余待脚本改造），仍待确认的写「待确认」并写明冲突点与两侧原文；TC-005 / TC-022 / TC-048 / TC-051 遇口径未定时记「待确认」而非判绿 | §6、§4 各相关用例「判据」列 |
| 16 | 第 1 轮审查 P1 七条逐条处置 | 成立：P1-01 ～ P1-07 已在 §8 逐条签字（改 / 不改 + 依据），改动落在 TC-002、TC-007、TC-008、TC-009、TC-026、TC-027、TC-029、TC-031、TC-032、TC-035、TC-036、TC-037、TC-038、TC-045、D-1、D-20、P-8、§5、§6 | §8.1、§8.2 |
| 17 | 第 2 轮审查 P1 三条逐条处置 | 成立：P1-06（续）→ TC-009 两层口径 + Q-12 改写；N-01 → TC-027 脚本改造前置；N-02 → D-20 拆两段两命令（39/5 + 15/1 = 54/6）。三条均签字 | §8.5 |
| 18 | 第 2 轮审查 P2（N-03 ～ N-05） | **未处置，已如实记录**：本轮交接未附 N-03～N-05 正文，本席不臆测、不代填他人条目，已在 §8.6 写「不改 + 理由（原文未提供）」并发补发请求 | §8.6 |
| 19 | 用户裁决 U-1～U-5 的九处落字 | 成立：九处逐条落地并签字（见 §8.8）——TC-001（`!compose` / 48）、TC-028（9 码）、TC-009（255/19 + 338 + 逐类首行）、TC-017（`{point, source, declaredType}`）、TC-020（两轴分别判红）、TC-035（M0 已落地）、TC-038（S2 后 AST 轴 0 + 两轴分离）、TC-040（`accepts` 不进豁免表）、TC-043（S2 起 `--report` 注册）；连带自洽修正 D-8 / P-10 / Q-05 / Q-11 / Q-13 / Q-14 / TC-046 判据 | §8.8 |

## 8 审核意见与处置

> 本节由本席（senior-sdet）签字。评审方只提问题不代改；下列改动全部由本席落到本文件，未触碰其它文件。
> 第 1 轮交接审查结论：打回，P0 0 / P1 7 / P2 7（处置见 §8.1 ～ §8.4）。
> 第 2 轮交接审查结论：打回，P0 0 / P1 3 / P2 3（处置见 §8.5 ～ §8.7）；第 3 轮为上限。

### 8.1 P1 七条（必修）逐条处置

| # | 审查意见 | 提出方 | 本席处置 | 落点 |
|---|---|---|---|---|
| P1-01 | TC-007 判据依赖 PRD 未定义的「缺 `accepts`」finding 码 | 第 1 轮交接审查 | **改**（取「改判据为 PRD 已定义的 `INPUT_CONTRACT_UNRESOLVED`」这一支）：静态侧报 `INPUT_CONTRACT_UNRESOLVED:<point>`，并写明「`accepts` 缺失 = 声明不可得 = 未解析」；同时保留运行时半段仍报 `INPUT_TYPE_MISMATCH`。归码依据本身 PRD 未写，另挂 Q-13 待确认，未自行裁决 | TC-007（覆盖 / 前置 / 步骤 / 预期 / 判据五行全改）、Q-13 |
| P1-02 | TC-008 两处 `PRD:201` 应为 `PRD:206` | 第 1 轮交接审查 | **改**，两处全改。已核原文：`PRD:206` = 「不许用 `statement: true` + `args.text` 把整句塞进 `judge`」；`PRD:201` 讲的是「不许把 `unknown` 换成 `any`」，与本用例无关 | TC-008 覆盖行、判据行 |
| P1-03 | TC-045 ③「Grep `statement` 于 `operators.ts` 命中 0」不可满足 | 第 1 轮交接审查 | **改**，理由属实：`operators.ts:48` 注释含 `statement-passthrough`，裸词恒 > 0。改为两路：Grep `statement\?:` → 0 且 Grep `statement: true` → 0；并在判据里写明「不得用裸词判 0」 | TC-045 步骤 / 预期 / 判据 |
| P1-04 | TC-026 / TC-027 须指名命令 | 第 1 轮交接审查 | **改**，两处都写 `node scripts/common/checks/check-skill-single-source.mjs` 并挂 `PRD:299` 锚 | TC-026 步骤④与预期④、TC-027 步骤 |
| P1-05 | `--root` 语义不符（`check-waivers.mjs:81` 写死 `loadWaivers(REPO)`；`operator-audit.mjs:10` 静态 import `OPERATORS`） | 第 1 轮交接审查 | **改**，两条意见都属实。处置分三档：①`check-waivers` **完全无 `--root` 解析**，TC-031/TC-032/TC-037 改为「先加 `--root` 或依赖注入，再跑」，并写「当前不可执行时记不可执行、不得记通过」；②`operator-audit` 的 `--root` 只换 waivers 与产出路径，TC-035 改为「单测注入 `auditOperators(fakeOps)`（签名支持）+ `main()` 需改造」；③`system-selfcheck` 的 `--root` **确实能换豁免**（`:124` `loadWaivers(root)`），TC-036 改为「副本里删 `range` 豁免」这条真可执行路径。整体登记 Q-14 | TC-031、TC-032、TC-035、TC-036、TC-037、Q-14 |
| P1-06 | TC-009 与 `PRD:4` 出口分层冲突 | 第 1 轮交接审查 | **改**：改为「基线档只记录未解析数、不要求 0；终态档（P4 施工出口）才要求 0」。同时保留冲突原文：`PRD:307` 的命令注释写「`# 未解析 0`」，与出口分层不一致，另挂 Q-12，未替 PRD 做裁 | TC-009 前置 / 步骤 / 预期 / 判据、Q-12 |
| P1-07 | D-1 末项锚 `waivers.json:19` 应为 `:29` | 第 1 轮交接审查 | **改**，且不止改数字：原句把「唯一一条 `PRIMITIVE_SHAPE`」误称「末项」。现分两锚——`waivers.json:19`（`PRIMITIVE_SHAPE:range` 那条）+ `waivers.json:29`（数组末项 `PRIMITIVE_ENTRY:seatRoleStatement`）；P-8 同一错误一并改 | D-1、P-8 |

### 8.2 P2 七条逐条处置（改 / 不改 + 理由）

| # | 审查意见 | 提出方 | 处置 | 理由与落点 |
|---|---|---|---|---|
| P2-01 | TC-036 须排除「判据失能」型 exit 1 | 第 1 轮交接审查 | **改** | 属实：`runTable` 抛错后走 `:175` 的 `return 1` 与本条要测的「有红不拦」同码不同因。已加两条并列断言——stdout 有正常 `shape …` 打印行 + stderr 无「判据失能」。落点：TC-036 预期 / 判据 |
| P2-02 | TC-031 应为三条 `out.push` 而非四条判据 | 第 1 轮交接审查 | **改** | 属实：`check-waivers.mjs` 的 `scanWaivers` 只有 `:38` / `:39` / `:40` 三条 `out.push`（`WAIVER_INCOMPLETE` / `WAIVER_INVALID_ID` / `WAIVER_EXPIRED`）。已逐条点名。落点：TC-031 判据、§5 台账对应行 |
| P2-03 | TC-029 人工判定无载体 | 第 1 轮交接审查 | **改** | 属实：原判据「逐句读、人工找码」不可机判。已补载体硬前置（规范内「句 ↔ 码」对照表，或 `check-skill-single-source.mjs` 加逐句找码项），并在判据写明「无载体则记判据缺载体、不得以人工阅读代替」。落点：TC-029、Q-15 |
| P2-04 | TC-038 依赖 S1 前不存在的 AST 基线 | 第 1 轮交接审查 | **改** | 属实：`PRD:229` 自认「AST 口径基线在 S1 出」，S1 前拿基线比对属循环。已拆两段：S1 前只判下界（≥ B 类 4 条、空集判失能）；S1 后才等值比对，S4 后 = 0。落点：TC-038 前置 / 预期 / 判据 |
| P2-05 | TC-009 分母第三项（testcase 取值点）无取数锚 | 第 1 轮交接审查 | **改** | 属实：原只写「+ testcase 取值点数」，无数字。已新增 D-20 并实跑两路 Grep：rule 侧 39/5、skills 侧 15/1，合计 **54/6**；同时写明口径歧义（`"input":` 出现次数 vs `input` 内键数），要求门两数都打印。落点：D-20、TC-009 |
| P2-06 | 自查表「§0 共 22 条」应为 21 | 第 1 轮交接审查 | **改** | 属实：§0 表体为 21 个数据行，本席原写 22 系计数错。已改并附复算方式。落点：§7 自查表第 3 行 |
| P2-07 | TC-002 引句截断 | 第 1 轮交接审查 | **改** | 属实：原引至 `args: { value: { type: 'number', required: true } },` 即止，看着像整行且像语法残缺。已改为完整行原文，并明写「`args` 段之后还有 `group: 'judge', primitive: 'compare' },`，勿按截断后的半行比对」。落点：TC-002 前置 |

### 8.3 本轮未采纳 / 未处置

| # | 事项 | 理由 |
|---|---|---|
| 无 | — | 第 1 轮无「不采纳」项；P1 七条与 P2 七条全部采纳并落地 |

### 8.4 本轮改动后仍未闭环的项

| # | 项 | 状态 |
|---|---|---|
| 1 | Q-01 ～ Q-15 十五条待确认 | 全部待 PRD / spec 侧回答；本席不代裁（§6） |
| 2 | G-1 ～ G-4 四条覆盖缺口 | 仍需码或定性后才能补用例（§3） |
| 3 | P1-05 / Q-14 的脚本改造（`--root` / 依赖注入） | 属实现侧工作；改造前 TC-031/032/035/037 记「不可执行」 |
| 4 | spec 文件仍不存在 | 本文件全部锚点指向 PRD；spec 出稿后须整体重核行号（文首已声明） |

### 8.5 第 2 轮交接审查逐条处置（打回：P0 0 / P1 3 / P2 3；第 3 轮为上限）

| # | 审查意见 | 提出方 | 本席处置 | 落点 |
|---|---|---|---|---|
| P1-06（续） | TC-009 基线档分支与 `PRD:146`「未解析点数 > 0 即红」冲突 | 第 2 轮交接审查 | **改**（按审查给的两层口径重写）：第 1 层——门本体无条件按 `PRD:146` 判红，注入 1 个未解析点后退出码必须 ≠ 0；第 2 层——「定稿前出口」按 `PRD:4` 只要求基线档命令可跑 + 数字与 §2.3 一致，**不要求该门绿**。判据里明写「把两层混成『基线档要求 n = 0』或『基线档允许门绿』= 口径混淆红」。Q-12 按要求改为「`PRD` §6.2 基线档注释『未解析 0』与 §4.1 判红表述需 PRD 侧统一」 | TC-009（标题 / 覆盖 / 前置 / 步骤 / 预期 / 判据）、Q-12 |
| N-01 | TC-027 的注入路径不可行（`check-skill-single-source.mjs:99` 固定 `loadSkillFiles(REPO)`） | 第 2 轮交接审查 | **改**（取「写明需脚本加 `--root` 或注入后执行」这一支，并把「当前不可执行」写死）：已核原文 `check-skill-single-source.mjs:99` 为 `  const files = loadSkillFiles(REPO)`。前置加「脚本改造前置」；步骤改为「① 加 `--root`／注入 → ② 在副本写复制词表 → ③ 跑 `--root <副本>`」；判据加「未改造记『需脚本改造，当前不可执行』，不得记通过；且不得改主干 `skills/` 造注入」 | TC-027（前置 / 步骤 / 判据） |
| N-02 | D-20 主命令 glob 与两段范围需更正 | 第 2 轮交接审查 | **改**：拆成两段两命令——① `data/docgen/models/rules/jsons` glob `**/testcase.json` → **39 处 / 5 文件**；② `data/docgen` glob `*.testcase.json` → **15 处 / 1 文件**；合计 **54 / 6**。并写明「为何必须分两条」：rule 侧文件名是 `testcase.json`（无前缀），skills 侧是 `<id>.testcase.json`，任何单条 glob 只能覆盖一段 | D-20 |

### 8.6 第 2 轮 P2（N-03 ～ N-05）处置

| # | 处置 | 理由 |
|---|---|---|
| N-03 | **不改（本轮无法处置）** | 本轮交接只给出编号 `N-03 ～ N-05`，**未附条目正文**。本席不臆测他人意见内容、不代填评审方条目（角色卡「禁止 3：不得代填他人签名」同理适用），故不写「已改 / 不改」的实质判定 |
| N-04 | **不改（同上）** | 同上：无原文即无判据，写了就是编造 |
| N-05 | **不改（同上）** | 同上 |
| 补发请求 | — | 请在下一轮附 N-03 / N-04 / N-05 的原文（或指向其记录位置），本席按 §8.2 的同一格式逐条写「改 / 不改 + 理由」并署名 |

### 8.7 第 2 轮后仍未闭环的项

| # | 项 | 状态 |
|---|---|---|
| 1 | N-03 ～ N-05 原文未到 | 待补发（§8.6） |
| 2 | 仍待确认的 Q 项 | Q-01 / Q-02 / Q-03 / Q-04 / Q-06 / Q-07 / Q-08 / Q-09 / Q-10 / Q-12 / Q-15（十一条）；Q-05 / Q-11 / Q-13 已闭环，Q-14 部分闭环（§6） |
| 3 | 脚本改造类：`check-waivers`（无 `--root`）、`check-skill-single-source`（无 `--root`） | 改造前 TC-027 / TC-031 / TC-032 / TC-037 记「需脚本改造，当前不可执行」，不得记通过。**已解部分**：`operator-audit` 由 M0（`main()` 支持注入）解决 → TC-035 必须实跑；`system-selfcheck` 的 `--root` 能换豁免 → TC-036 可执行 |
| 4 | G-1 ～ G-4 四条覆盖缺口 | 仍需码或定性后才能补用例（§3） |
| 5 | spec 文件已存在 | `docs/superpowers/specs/2026-12-02-operator-input-type-contract-design.md` 已落地；本文件新增锚点已改指 `spec:行号`，旧 PRD 锚点保留可追溯 |

### 8.8 用户裁决 U-1～U-5 的九处落字（本席签字）

> 依据：用户裁决 **U-1～U-5**（优先级：用户 > 规则 > 本席）。spec 已同步改完，本文件按裁决逐处落字。

| # | 裁决落字 | 本席处置 | 落点 |
|---|---|---|---|
| 1 | TC-001 谓词加 `!compose`，分母写 **48**，不是 52 | **改**：谓词写死 `kind === 'judge' && group === 'judge' && !compose`；分母 48 并给出算式 76 = 48 + 4 + 24；判据新增两种误判的区分（打 52 = 漏 `!compose`；打 48 但全缺 = `accepts` 写成可选）。锚 `spec §6.1` | TC-001 |
| 2 | TC-028 检索码数 5 → **9** | **改**：步骤逐个列出 9 码（含 `ACCEPTS_DOMAIN_MISMATCH` / `TYPE_BOUNDARY_OVER_BASELINE` / `JUDGE_HOLDS_TEXT` / `VOCAB_NO_ANCHOR`）；判据加「漏检一个即红，不许只报『5 码全过』」。锚 `spec §6.7`；连带把 P-10 与 Q-11 同步为 9 码 | TC-028、P-10、Q-11 |
| 3 | TC-009 分母改 **255 / 19 文件**（源模型），快照 394 / 18 单列不计入；并断言首行逐类 | **改**：分母改 `points 338 = 29 + 255 + 54`；agent 分母 255/19；`_baseline.json` 394/18 单列；判据加「agent 打成 649 或把 394 计入（得 987）→ 红；快照未单列 → 红」；首行按 `spec §6.2` 逐类断言。连带把 D-8 改写为「源 255/19 + 快照 394/18，两段相加即 PRD:56 的 649/37」 | TC-009、D-8 |
| 4 | TC-017 `rows` 三列定为 `{ point, source, declaredType }` | **改**：按 `spec §6.2` 写死三键与取值域（`point ∈ {rule,agent,testcase}`；`source = '<path>#<field|of|input>'`；`declaredType = <AcceptForm|null>`）；判据加「第四键 / 改名 / `source` 无 `#` → 红」 | TC-017 |
| 5 | TC-020 比对轴拆开：处数 +1 红、文件数 +1 也红，分别断言 | **改**：由「边界（待确认）」改为**负例**，三跑（只增处数 / 只增文件数 / 对照），两轴各判各的数；并写明「不得只看 `n/f` 整体是否变化」以防互换。连带 Q-05 由「待确认」改为**已裁决闭环**。注：本条改判负例后配比为 正 14 / 负 25 / 边 12 | TC-020、Q-05、§7 第 10 行 |
| 6 | TC-035 前置改 M0 已落地（`operator-audit.main()` 支持注入），不再「不可执行」 | **改**：前置写「M0 已落地」；步骤用 M0 注入入口跑 `--ops <fixture>`；判据删去「未改造记不可执行」，改为「M0 后必须实跑，不得以脚本改造为由跳过」。连带 Q-14 记为**部分闭环**（operator-audit 侧已解） | TC-035、Q-14、§8.7 第 3 行 |
| 7 | TC-038 S2 窗口：S2 后结构轴 `JUDGE_HOLDS_TEXT` 应为 0（不是 4），S1 前只判下界 ≥4 | **改**：S1 前只判下界 ≥4；**S2 后 AST 轴 `JUDGE_TEXT_PASSTHROUGH` = 0**；并把 `spec §10.2` 的**结构轴**三点（8 →（S2）4 →（S3）**3** →（S4）0）**并列写清、明令两轴分离**（`spec §10.2`）。**口径声明**：裁决原文称「结构轴应为 0」，而 `spec §10.2`/`spec §10.2` 显示「S2 后为 0」的是 **AST 轴**、结构轴 S2 后为 4；因 TC-038 测的正是 AST 轴（标题即 `judge` 读 `a.text`），本席采纳裁决的**数值**（S2 后 = 0）并落在 AST 轴，同时保留结构轴的真值 4 以免两轴混用。若裁决原意是「结构轴 S2 后也应为 0」，需 spec §10.2 一并改，本席不代改 spec。**补丁复核（第 5 轮）**：结构轴 S3 值由 `0` 更正为 **`3`**（8 − B 类 4 − C 类 1 = A 类 3；A 类到 S4 才删 `args.text`），`spec §10.2` 已同步为 `8 →（S2）4 →（S3）3 →（S4）0`，本文件 TC-038 已跟随 | TC-038 |
| 8 | TC-040：`accepts` 不进豁免表，改为算子声明必填；缺失归 `INPUT_CONTRACT_UNRESOLVED`，不新增字段、不新增码 | **改**：S-2 只核 `owner` / `expiresAt` **两项**；`accepts` 由 48 条 L1 算子自身声明（`spec §6.1`）；缺失归 `INPUT_CONTRACT_UNRESOLVED`；判据加「为缺 `accepts` 新造字段或新造码（如 `ACCEPTS_MISSING`）→ 红」。连带 Q-13 改为已闭环 | TC-040、Q-13 |
| 9 | TC-043：S2 起 `check-statement` 即注册进 `check-all` 并以 `--report` 运行，S4 转阻断（U-1 裁决①） | **改**：加步骤④「查注册时点」；预期写「S2 起能找到 `runCheck` 行且参数含 `--report`」；判据三分：S2 起缺失 → 红、S2 就阻断（无 `--report`）→ 红、S4 后仍带 `--report` → 红。锚 `spec §12.2`。连带 TC-046 判据加注「S1 不注册的唯一例外是 `check-statement` 自 S2 起 `--report`」 | TC-043、TC-046 |

## 9 给开发的建议

> 本节由本席（senior-sdet）在第 4 轮补写，评审对象为 `docs/superpowers/specs/2026-12-02-operator-input-type-contract-design.md`（下文 `spec:行号`）。
> 边界：本节只提建议，**不改 spec、不改 PRD、不改业务代码**；凡涉及 spec 正文的改动均写为「建议 spec 写死 X」，由 spec 作者落笔。
> 计数：**P0 3 条 / P1 12 条 / P2 9 条**。P0 = 不修则「正确实现也必被判红」或「错误实现必被判绿」；P1 = 有用例拿不到唯一判定，或 spec 漏承接该用例；P2 = 口径/命名/载体细节，不阻塞但会留复查歧义。
> 判据来源：spec 原文（本节全部 `spec:行号` 均取自本轮 Read）、本文件 TC 与 D/P 编号、以及下述两条复跑命令的实得数字。

### 9.0 本节新用术语（中文解释）

| 术语 | 中文解释 |
|---|---|
| 可判定 | 一条用例的「预期」能被一条命令、一个退出码或一个可读字段唯一地判成过或红；两种实现都能解释通就不是可判定 |
| 承接口径 | spec 是否把某条用例要求的可观察面（码、退出码、打印格式、产物键）写成契约；没写就是「漏承接」 |
| 口径冲突 | spec 与 testcase 对同一个可观察物给了两个不能同时成立的取值（如分母 255 与 649），两边都不算错，但用例无法落判 |
| 失能红 | 判据因为「扫到 0 个对象」而报错，与「有对象但不合格」是两种红；本文件 P-12 要求两者不得混记 |

### 9.1 P0 三条（不修则用例必然误红 / 误绿）

| # | 建议（要求 spec 落笔） | 触发用例 | spec 落点 | 依据锚（原文子串） | 为什么让用例无法判定 |
|---|---|---|---|---|---|
| P0-01 | `INPUT_TYPE_MISMATCH` 的 `<point>` 段二选一写死：**A** 保留 `schema` / `walk` 两值枚举，另加 `file` / `line` 两个键承载落点；**B** 直接把 point 写成 `schema.ts:212` / `walk.ts:160`。同时补 agent 侧 `<field>` 的取值规则（`of` 的点分路径取哪一段） | TC-002、TC-003、TC-007 | 改签前 `spec:68`（该句已被稳定标识口径替换） | 「错误码：`INPUT_TYPE_MISMATCH:<point>:<field>`，`point` 只许 `schema` / `walk` 两值（TC-002/003/004）」；本文件 TC-002 判据「捕获到的 finding 文本以 `INPUT_TYPE_MISMATCH:schema.ts:212:` 开头且含 `score`」；TC-003 预期「finding 以 `INPUT_TYPE_MISMATCH:walk.ts:160:` 开头」 | spec 只许两值 → 正确实现输出 `INPUT_TYPE_MISMATCH:schema:score`（三段），用例按 `schema.ts:212:`（四段）判前缀 → 正确实现被判红；若按用例实现，又违改签前的 `spec:68`。且 TC-003 的「含字段名」在 spec 里没有 `<field>` 的取法，**没有任何一个值能同时满足两处**（2026-12-03 二次改签：采纳「稳定校验点标识」方案，`<point>` = `schema.evalCond` / `walk.visit`，见 §9.6.1 第 1 行闭合记录） |
| P0-02 | 写死 agent `of` 的分母口径：**分母只数源模型（255 / 19 文件）**，`_baseline.json` 不进分母但在输出里单列一项快照数（394 / 18）；并把 TC-009 的分母断言改为读 spec 的这个数（或要求门「分母 + 快照」两数同打印） | TC-009 | `spec §6.2`、`spec §6.2` | `spec §6.2`「agent 模型 `"of":`（`data/docgen/models/agents/jsons/**/*.json`，**排除** `_baseline.json` 快照）」；`spec §6.2`「约 255 处 agent `of`（源，不含 `_baseline.json`）」；本文件 TC-009 预期「`d > 0`（= 29 + 649 + 54 = 732…）」 | 同一仓库同一词：复跑 Grep `"of":` 于 `data/docgen/models/agents/jsons`（glob `*.json`）→ 输出首行「Found 649 total occurrences across 37 files」；Glob `_baseline.json` → 18 个文件，其内 `of` 合计 394 处（`speaker` 10 / `senior-sdet` 23 / `reviewer-audit` 28 / `respondent-architect` 16 / `detective-observer` 20 …）→ 649 − 394 = **255 / 19 文件**。按 spec 实现分母是 255，按用例断言是 649，**差 394**，用例必红且根因不是实现 |
| P0-03 | `check-type-boundary` 的首行改为两档两形：`--baseline` 四段不含 `builders`（并注明「缺席是明示」）；`--zero` 六段含 `builders <n>/<f>` | TC-023（并波及 TC-024） | `spec §6.3`、`spec §6.3` | `spec §6.3`「首行：`type-boundary models <n>/<f> infra <n>/<f> record <n>/<f> as <n>/<f>`」；`spec §6.3`「`--zero`：三项均为 0，否则 exit 1」；本文件 TC-023 预期「打印 `models 0`、`infra 0`、`builders 0`（三类计数 × 三目录全 0）」 | spec 的首行是**唯一固定串**且不含 `builders`，两档共用 → 按 spec 实现，`--zero` 永远不会打印 `builders`，TC-023 的「漏 `builders` → 红」对**正确实现**成立，等于该用例恒红 |

### 9.2 P1 十二条（用例拿不到唯一判定，或 spec 漏承接）

| # | 建议（要求 spec 落笔） | 触发用例 | spec 落点 | 依据锚（原文子串） | 后果与改法 |
|---|---|---|---|---|---|
| P1-01 | 写清 `ValueBase` 与 `Accepts` 的关系：**保留 `ValueBase` 作为 `Accepts` 的别名**（或明确删除），并写「`ValueBase` 的定义点在 `src/docgen` 内恰为 1 处」 | TC-001、TC-026 | `spec §13`、`spec §6.1` | `spec §13`「单一来源：`ValueBase`/`AcceptForm` 只在 `operators.ts`」（原文作 `AcceptForm`，本行讨论时称 `Accepts`）；`spec §6.1` 只给出 `export type Accepts = …`，全文未提是否保留 `ValueBase`；TC-001 预期「`ValueBase` 定义行恰好 1 处」 | spec 一句里并列两个名字，正文却只定义 `Accepts`。若实现只落 `Accepts`，TC-001 的「`ValueBase` 恰好 1 处」实测为 0 → 红；若两个都落，又像两份词表。**改法**：二选一写死，并让 TC-001 的 Grep 目标与之一致 |
| P1-02 | 补第三种失败面 `null`：或明确「`null` 归入 `undefined` 一支（同码同 field）」，或让 `INPUT_TYPE_MISMATCH` 带 `reason` 区分 `missing` / `null` / `type` | TC-005 | `spec §8.3` | `spec §8.3`「①值为 `undefined`（字段不存在）→ 报 `INPUT_TYPE_MISMATCH`，不再静默 `false`；②数组内混型 → 报；③`NaN` → 报；④`record` 收到数组 → 报」——四种失败面里**没有 `null`**；TC-005 判据「若三次全报 `INPUT_TYPE_MISMATCH` 且 `<field>` 段完全一致 → 判『口径未定』…挂 Q-03」 | spec 只覆盖 undefined，`null` 必然落进 ①的同码同 field → TC-005 的三次执行**必然**触发「口径未定」分支，永远拿不到过/红。**改法**：spec 增加 `null` 一支并给可区分形态（如 `reason` 键），TC-005 随之改为二值判据 |
| P1-03 | 写明「finding 由谁聚合、哪个进程 exit 1」：是检查脚本捕获后 exit 1，还是只做库内抛出（则单测断言 thrown code 而不数进程码） | TC-002、TC-003 | `spec §8.1` | `spec §8.1`「不匹配 → 抛 `InputTypeError`…由调用方转成 finding 并终止该 rule/席的判定」；TC-002 预期「进程退出码 1」；TC-003 预期「退出码 1」 | 「调用方」是 `evalCond` / `visit` 这两个库函数，spec 未定义谁把 finding 变成进程退出码 → 用例的「退出码 1」半段对任何实现都可争。**改法**：把退出码断言绑到具名命令（如检查脚本），或改为断言 thrown 的 code 字符串 |
| P1-04 | 给「testcase 不得自带 `inputSchema`」一个**已登记**的码（建议 `INPUT_CONTRACT_UNRESOLVED:<testcase>:<path>#inputSchema`；若要新码，须同步 §6.2 与 §16 D-2 的 5 码表） | TC-013 | `spec §6.2`、`spec §7.3` | `spec §7.3`「新 finding 码未登记 `exitCodes.ts:35-37` ｜ M1 批登记 **5 个码**」；`spec §6.2` 只定 `INPUT_CONTRACT_UNRESOLVED:<point>:<path>`；TC-013 预期「报『testcase 不得声明自有 inputSchema』类 finding；退出码 1」 | 「类 finding」不是码，而 R4 要求码集合封闭（5 码）。TC-013 的「有什么码」不可判，且一旦新立第 6 码，`spec §7.3` 的 5 码表当场失真。**改法**：明确复用未解析码或补第 6 码并同步计数 |
| P1-05 | 给出三元组产物的 schema：`points: [{ source, field, type }]` 三键必填（或在首行后逐点打印三列） | TC-017 | `spec §6.2`、`spec §6.2` | `spec §6.2` 只定义首行与「未解析逐条 `INPUT_CONTRACT_UNRESOLVED:<point>:<path>`」；`spec §6.2`「并写 `output/registry/*.json` 供审计对账」（通配，无字段）；TC-017 步骤「读它写的产物 JSON…抽查 3 条 rule `field` 与 3 条 agent `of`」 | 三列（声明源 / 字段 / 类型）在 spec 里没有载体形状 → TC-017「任一键缺失或为空串 → 红」无从比对。**改法**：spec 写死键名与必填性，或写死逐点打印行格式 |
| P1-06 | 首行补逐类分母与 `unresolved <n>/<denominator>` 形态，例如 `input-contract points rule <n> agent <n> testcase <n> total <T> unresolved <n>/<T>` | TC-009、TC-015 | `spec §6.2` | `spec §6.2`「输出：首行 `input-contract points <enumerated> / unresolved <n>`」（聚合两数，无逐类）；TC-009 判据「三类分母须**逐类打印**（29 / 649 / 54），只报总和 → 红」；TC-015 判据「门必须**另打**一行 `unresolved <n>/<denominator>`」 | 按 spec 首行实现 → 既无逐类、也无 `n/d` 斜杠形 → TC-009 与 TC-015 两条对**正确实现**都红。**改法**：首行按上式扩写，两用例断言随之对齐 |
| P1-07 | 写死「超基线」比几轴：**两轴都比**（处数或文件数任一增长即红），或**只比处数、文件数只打印** | TC-020 | `spec §6.3` | `spec §6.3`「`--baseline`：读 `docs/reports/baseline/type-boundary.json`（基线：models 301/41…），任一项增长 → exit 1」；TC-020 判据「若门只比处数而静默忽略文件数 → 判『口径未定』」 | 「项」可读成 4 个指标，也可读成 4 个二元组 → TC-020（处数不变、文件数 41→42）在两种读法下结论相反。**改法**：spec 写死一轴或两轴，TC-020 改为二值判据 |
| P1-08 | 加「别名链」判据（`type X = unknown`、指向 `unknown` 的索引签名）并给码登记；若决定不加，须在 spec 明写「接受该假绿」 | TC-022 | `spec §6.3` | `spec §6.3`「三类计数：`Record<string, unknown>`、`as unknown as`、裸 `unknown`；目录 `models/`、`infra/`、`builders/`」——仍是字面量匹配；TC-022 判据「`--zero` 变绿 → 红（这正是 PRD:197 点名的反模式）」 | spec 未承接别名 → 按 spec 实现，`type Json = unknown` 加 5 处改名后 `--zero` 必然变绿，TC-022 的期望（仍红）**必然不成立**。**改法**：补别名判据；或降级 TC-022 为「记录缺口」而不是判据 |
| P1-09 | 写死陈旧清单的判据：**①** `check-waivers` 校验 `findings.json` 的 `run` 与本轮轮次/时间戳一致，不符 → 新码（或复用失能）；**②** 或规定该文件只由 `check-all` 写、门自检 `run` 缺失即失能 | TC-032 | `spec §9.1` | `spec §9.1`「写入方：每个产 finding 的门在**应用豁免之前**追加写；`check-all` 在开跑前删除该文件」——清空职责**只在 check-all**；TC-032 判据「第二轮必须红（清单陈旧 → 要么 `WAIVER_ORPHAN` 要么『清单时间戳/轮次不符』类 finding）」 | 直跑 `check-waivers` 时 spec 无 staleness 判据 → TC-032 会假绿；且用例写的「要么…要么…」本身不是可判定式。**改法**：spec 二选一写死，TC-032 收紧为**单一码**断言 |
| P1-10 | 加一批「脚本可注入」批次（M0 或 M4），列明 4 个脚本的 `--root` / `loadX(root)` 改造与出口判据；把 **TC-032、TC-037 补进点名列表**；并写明「需写 `output/` 的用例走独立 worktree」 | TC-031、TC-032、TC-035、TC-037 | `spec §6.4`、`spec §6.4` | `spec §6.4`「`check-waivers` / `operator-audit` / `system-selfcheck` / `check-skill-single-source` 均无 `--root` 注入 ｜ 分别在 M 批改造（TC-031/035/036/027 已标「当前不可执行」）」；`spec §6.4` 的 M1/M2/M3 三批只有 `accepts` / `inputSchema` / 运行时守卫，**无 `--root` 批**；TC-032 前置「只能用 worktree 而非 `--root` 指向副本」 | spec 点名 031/035/036/027，**漏 032 与 037**；且「M 批」在 §7.3 里不存在对应的批与出口 → 四条用例的「可执行」前置在 spec 无落点，施工结束仍只能记「不可执行」，判据实际未验收。**改法**：补批 + 出口（如「`--root <tmp>` 跑出的数与主干一致」）+ 补点名 |
| P1-11 | 写死 `--report` 与退出码的关系：`--report` **只**改「是否注册进 `check-all`」不动退出码；或 `--report` 恒 0、另设 `--check` 恒 1 | TC-046、TC-047 | `spec §6.5` | `spec §6.5`「首行：`statement passthrough <n> / incomplete <n>`；任一 > 0 → exit 1（S1 期以 `--report` 跑，不进 `check-all`）」；TC-046 预期「③ `npm run check` 退出码 0」；TC-047 预期「② 仍 exit 0，且独立脚本直跑时 exit 1」 | 「S1 以 `--report` 跑」到底影不影响退出码未写 → TC-046（允许红=不拦）与 TC-047（直跑必须 exit 1）在两种读法下**互斥**。**改法**：spec 明写开关语义，两用例把断言指向具名开关 |
| P1-12 | **把 A-10 从「假设」提升为正文决议**，二选一：①采纳机检载体（规范内「句 ↔ 码」对照表，或 `check-skill-single-source` 加逐句找码项），并删除 A-10；②采纳 A-10 的人工口径，则 TC-029 必须降级为「记录型用例」，在 §5 台账标「不可判定」，**不得留在判据位置** | TC-029 | `spec §16` | `spec §16`「**A-10**：规范侧「句 ↔ 码」对照表未落地前，R4 的验收按「人工 + `check-skill-single-source.mjs`」记，不记机器绿」；TC-029 判据「① 无对照表也无机检项 → 判『判据缺载体』并挂 Q-15，**不得**以「人工阅读后记通过」代替」 | 这是全部 11 条假设里**唯一**直接让某条用例无法判定的一条：A-10 把「人工 + 单源门」定为验收口径，而 TC-029 明文禁止人工记通过 → A-10 成立时 TC-029 恒停在「缺载体」，既非过也非红。**改法**：见左（且 A-10 不能只活在假设段，必须进正文，否则施工方按假设段执行就与用例冲突） |

### 9.3 P2 九条（口径 / 命名 / 载体细节，不阻塞）

| # | 建议 | 触发用例 | spec 落点 | 依据锚（原文子串） |
|---|---|---|---|---|
| P2-01 | 统一映射名：`AcceptDomain` 与 `DOMAIN_TO_ACCEPTS` 只留一个（建议留代码里的 `DOMAIN_TO_ACCEPTS`，正文改口） | TC-001（单一来源 Grep 会多命中一个名字） | `spec §6.1`、`spec §6.1` | `spec §6.1`「新增 `AcceptDomain` 映射」；`spec §6.1`「`export const DOMAIN_TO_ACCEPTS: Record<OpDomain, Accepts[]>`」 |
| P2-02 | 给出 `docs/reports/baseline/type-boundary.json` 的键集合（顶层只有目录名 + 三类计数），并写「不得含 `files` / `allow` / `whitelist` 类键」 | TC-025 | `spec §6.3` | `spec §6.3` 只给路径与四个基线数，未给文件结构；TC-025 判据「断言顶层键只有目录名与三类计数」 |
| P2-03 | 写死失能红的输出通道与字样（stderr 含「判据失能」、stdout 不出现 `ok` 开头行） | TC-014 | `spec §6.2` | `spec §6.2`「`enumerated === 0` → 判据失能 exit 1」（未说打到哪里）；TC-014 判据「stderr 含「判据失能」类字样；stdout 不得出现 `ok` 开头行」 |
| P2-04 | 给正则退路一个可跑开关（如 `--engine ast / regex`），否则 TC-039 的「两遍比对」没有执行面 | TC-039 | `spec §6.5` | `spec §6.5`「`JUDGE_TEXT_PASSTHROUGH:<op>`：AST 判…（解构、下标、二跳 helper 需覆盖，见 TC-039）」，未给开关；TC-039 步骤「同一批算子跑两遍：AST 版与正则版」 |
| P2-05 | 把「judge 分母」按批次写死：S2 前 48、S2 后 44，避免 TC-001 的「= 48」在任何时点都当作恒值 | TC-001、TC-048、TC-051 | `spec §6.1`、`spec §10.1` | `spec §6.1`「每个 `kind === 'judge'` 的算子必须声明 `accepts`」；`spec §10.1`「门 1 / 门 4 / 门 5 的分母随 judge 数下降：48 → 44、192 → 176、48 → 44」；TC-001 预期「judge 分母 = 48（D-3）」 |
| P2-06 | §9 豁免对账补一行中间态「S5：`PRIMITIVE_ENTRY` 26 → 22」，使 TC-048 的期望值有 spec 落点 | TC-048 | `spec §8.1`（§9 全文无 26→22） | TS 侧：TC-048 预期「`PRIMITIVE_ENTRY` 条数 = 22；门 1 分母从 48 变为 44」；spec 侧只有 `spec §10.1` 的 44，未写 22 |
| P2-07 | 补 `record` / `command` 两类 `accepts` 的用例（`record` 收数组已有 TC 归属，但 `command` 的前缀约束与「只接受 string」无任何用例），并先在 spec 写死 `command` 前缀判据归属（算子自判还是门判） | 无（当前缺口，非某条 TC 失败） | `spec §6.1`、`spec §6.2` | `spec §6.1`「command: ['command', 'string']」；`spec §6.2`「`command` 接受 string（前缀约束由算子自判）」——「自判」则无判据可测 |
| P2-08 | 写明新门与既有 `checkTestcase` 的分工（`rule` 悬空归既有检查、`input` 键悬空归新门），避免一错两红 | TC-016 | `spec §6.2` | `spec §6.2` 枚举/解析段未提既有检查；TC-016 判据「同一处错因被两个门各报一条 → 记『重复报』并判红」；既有检查锚见本文件 D-10 |
| P2-09 | 补「`findings.json` 损坏/半截 → 判据失能 exit 1」一条，与「缺失即失能」并列；并把 `.tmp` 残留纳入失能判据 | TC-032（同族，未覆盖损坏面） | `spec §9.1`、`spec §12.2` | `spec §9.1`「原子性：先写 `findings.json.tmp` 再 rename，避免半截文件」；`spec §12.2`「**R-3**：`findings.json` 残留造成假绿 ｜ 每轮开头删除 + 原子写」——风险写了，判据没写 |

### 9.4 逐题回答（对应本轮五个审查问题）

| 问 | 结论 | 依据 |
|---|---|---|
| 1 接口契约是否让用例可判定 | **部分不可判定**：4 个脚本里 `check-input-contract` 的首行缺逐类分母（P1-06），`check-type-boundary` 首行缺 `builders`（P0-03），`check-statement` 的 `--report` 退出码未定（P1-11），`check-waivers` 无首行与陈旧判据（P1-09）；`accepts` 词表本身可判，但名字与 `ValueBase` 冲突（P1-01）、`INPUT_TYPE_MISMATCH` 段落形态与用例冲突（P0-01） | `spec §6.2`、`spec §6.2`、`spec §6.3`、`spec §6.5`、`spec §9.1`、`spec §6.1` |
| 2 状态与失败面是否画全 | **四类失败面齐**（undefined / 数组混型 / NaN / record 收数组，`spec §8.3`）；**缺三处**：`null`（P1-02）、finding→退出码的归属（P1-03）、`findings.json` 损坏/半截（P2-09）；`findings.json` 缺失面已画全且与 TC-034 对齐（`spec §9.1`「无 `findings.json`（未跑生产门）→ 判据失能 exit 1」） | `spec §8.3`、`spec §9.1`、`spec §9.1` |
| 3 spec 漏承接哪些 TC | **TC-013**（无码，P1-04）、**TC-017**（三列无产物载体，P1-05）、**TC-020**（文件数轴未定，P1-07）、**TC-022**（别名无判据，P1-08）、**TC-032**（陈旧清单无判据，P1-09）、**TC-037**（未进 `--root` 点名列表，P1-10）、**TC-029**（A-10 反向，P1-12）；另 TC-016 分工未写（P2-08）、TC-048 的 22 无落点（P2-06） | 见 §9.1～§9.3 各行 spec 落点列 |
| 4 哪些假设让用例变成「无法判定」 | **仅 A-10**（`spec §16`）直接使 TC-029 无法判定 → P1-12。其余：A-09 属「半承接」（改造范围写了、批次与出口没写 → 用例变「不可执行」，但不是判不出，P1-10）；A-01（`spec §16`，AST 基线 4）与本文件 Q-08 一致、TC-038 已拆两段，**不冲突**；A-02（44/176/44）与 TC-051 一致；A-03 / A-05 / A-08 / A-11 均与本文件 Q-09 / A-05 / Q-13 / Q-12 对齐；A-04（人工确认入库）只影响施工过程，不影响任何用例判据；A-06 / A-07 对应的 G-1 / G-2 本就无用例，记 **不适用**（na） | `spec §16`、`spec §16`、`spec §16`、`spec §16`、`spec §16`、`spec §16`、`spec §16`、`spec §16`、`spec §16` |
| 5 输出形态 | 本节 P0 3 / P1 12 / P2 9，每条带「触发用例 + spec 落点 + 原文锚 + 后果 + 改法」；未改 spec / PRD / 代码 | 本节各表、文首边界声明 |

### 9.5 本席本轮自查（角色卡「一定会」五项 + 禁止三项）

| # | 检查项 | 结论 | 依据 |
|---|---|---|---|
| 1 | 正文依据充分、来源多源：依据锚 ≥ 2 项、来自 ≥ 2 个不同文件 | 成立：锚来自 `spec`（`spec §6.1`～`spec §16` 多处）、本 testcase（TC 与 D/P 编号）、`PRD:197`，另含两条命令锚（Grep `"of":` → 「Found 649 total occurrences across 37 files」；Glob `_baseline.json` → 18 文件） | §9.1～§9.4 |
| 2 | 结论行各带依据锚 | 成立：P0 3 条、P1 12 条、P2 9 条，每行「依据锚」列或「依据」列非空且含 `spec:行号` 原文子串 | §9.1、§9.2、§9.3、§9.4 |
| 3 | 术语有中文解释 | 成立：§9.0 新增 4 条（可判定 / 承接口径 / 口径冲突 / 失能红），中文解释非空 | §9.0 |
| 4 | 正文问题项为空时须写「全过、无问题」 | **不适用**：正文问题项非空（P0 3 + P1 12 + P2 9 = 24 条），已逐条列出，故不写该行 | §9.1～§9.3 |
| 5 | 附录问题项为空时须写「全过、无问题」 | **不适用**：同第 4 行，附录性质的问题项与正文同一批（24 条） | §9.1～§9.3 |
| 6 | 禁止 1：越界后须留声明 | 本轮**越界处置动作 0 项**：只写本文件 §9，未改 spec / PRD / 业务代码 / `data/` / `output/`；未执行任何命令（本席档位无命令授权，Grep / Glob 为只读工具） | 文首边界声明、本行 |
| 7 | 禁止 2：证据栏不得缺项 | 成立：24 条的「依据锚 / 依据」列无空格 | §9.1～§9.3 |
| 8 | 禁止 3：不得代填他人签名 | 成立：只署 senior-sdet；每条建议写「建议 spec 写死 X」，spec 侧处置与签字位留空 | 全节措辞 |

### 9.6 第 2 轮 spec 复审（作者已重写 spec，同路径；本席只读复核，只追加本节）

> 复审对象：`docs/superpowers/specs/2026-12-02-operator-input-type-contract-design.md`（240 行，第 2 轮草稿；下文 `spec:行号` 取自本轮 Read）
> 写作用域：本节只追加于 §9。**未改 spec、未改本文件其它节**——故 TC-001 / TC-005 / TC-009 / TC-017 / TC-020 / TC-022 / TC-024 / TC-043～045 的用例侧改动只能落下轮，清单见 §9.6.5
> 取数方式：本席档位无命令授权，**未跑任何 shell 命令**；全部数字来自只读 Read / Grep / Glob，pattern、范围、输出逐条写在 §9.6.4
> 适用范围：仓库 `d:\Seed\retro-skills` 当前工作区（分支工作区，含未提交改动）；目录 `docs/superpowers/specs/`、`src/docgen/models/{rules,shared}/`、`src/docgen/builders/cli/`、`scripts/common/checks/`、`data/docgen/models/agents/jsons/`
> 回答目标：① P0-01 是否闭合 ② P0-02 与 P1-12 是否闭合 ③ P0-03 是否闭合 ④ A-10 是否升正文 ⑤ 原 P1 十二条哪些未闭合 ⑥ 是否新引入「让用例无法判定」的问题 ⑦ 是否认可进入 spec 定稿
> 未授权不查：本轮未收到「不许查」的要求；但本席无命令授权，故一处未跑 shell，取数仅用 Read / Grep / Glob

#### 9.6.0 本节新增术语（中文解释）

| 术语 | 中文解释 |
|---|---|
| 闭合·附条件 | spec 侧已把契约写死，本条不再挡 spec 定稿；但用例侧还要改一行断言才能落地，不改则该用例仍会误判 |
| 恒红 | 按 spec 正确实现后，某条用例的期望仍不成立——它在输出上与「实现有 bug」不可区分 |
| 口径退化 | 同一指标在两处给了两套互斥定义（如「整句直通」既是 AST 命中数又是自述 `statement` 数），任一实现只能满足其一 |
| 码集合不一致 | 正文出现的 finding 码个数 ≠ 要求登记的个数 ≠ 用例检索的个数 |

#### 9.6.1 五问逐条结论

| 问 | 结论 | 依据锚（原文子串） | 用例侧影响 |
|---|---|---|---|
| 1 P0-01（`<point>` 与 agent 侧 `<field>`） | **闭合（2026-12-03 二次改签）** | `spec §6.1` 已改为「`<point>` 取**稳定校验点标识** `<模块>.<函数>`：`schema.evalCond`（rule，`evalCond` 里的 `guardValue` 调用点）/ `walk.visit`（agent，`visit` 里的同一守卫），不随行号漂移（原 `file:line` 口径退役）；`<field>`：rule 侧 = `c.field`，agent 侧 = `of` 的第 3 段（两段形态时取第 2 段记录 id）」；实现侧两个值是 `operators.ts` 的 `GUARD_POINT_RULE` / `GUARD_POINT_AGENT` 常量 | TC-002 前缀 `INPUT_TYPE_MISMATCH:schema.evalCond:`、TC-003 前缀 `walk.visit` 均可判 ✅；**残留 1 条**：TC-003 的夹具 `{ "op": "permissionTier", "args": … }` 不含 `of`，`spec §6.1` 的 `of` 第 3 段规则对该夹具给不出值 → 记 **P2-17**（不阻塞定稿） |
| 2 P0-02 与 P1-12 | **P0-02 闭合·附条件；P1-12 闭合** | P0-02：`spec §6.2`「agent 模型 `"of":`…**分母只数源模型 = 255 处 / 19 文件**；`_baseline.json` 快照单列 394 处 / 18 文件，**不参与判据**（TC-009 需同步该口径）」+ `spec §6.2`「`input-contract points <29+255+54=338> / unresolved <n>`」+ `spec §16` A-13 + `spec §17` §17 待决第 6 条「A-13 TC-009 分母是否改为 255（需 SDET 改用例）」。数字已复跑核到（§9.6.4 N-1～N-3）。P1-12：`spec §6.6`「### 6.6 R4 的机器判据（`VOCAB_NO_ANCHOR`）」、`spec §6.7`「新增码：`VOCAB_NO_ANCHOR:<file>:<line>`」 | P0-02：spec 侧算术自洽（29+255+54=338），**但 TC-009 仍写 `d > 0（= 29 + 649 + 54 = 732）`** → 正确实现打印 338、用例断言 732，TC-009 必红；本轮禁改用例 → 记「闭合·附条件」。`_shared.json` 归属留 **P2-11**。P1-12：TC-029 有落点 ✅；残留 `spec §16` A-10 未从 §16 删除（**P2-15**） |
| 3 P0-03（`builders`） | **未完全闭合 → TC-024 恒红** | `spec §6.3`「首行固定：`type-boundary models <n>/<f> infra <n>/<f> builders <n>/<f> record <n>/<f> as <n>/<f>`」——已含 `builders`（TC-023 可判 ✅），但仍是**一行固定串、两档共用**；`spec §6.3` 未给 `--baseline` 的独立首行形态，`spec §6.3` 也未写「`--baseline` 不打印 `builders`」 | TC-024 预期「目录轴只含 `models` 与 `infra`；`builders` 不出现在 `--baseline` 输出里」；按 `spec §6.3` 实现，`--baseline` 首行必含 `builders` → **对正确实现判红**。第 1 轮给的改法是「两档两形」，本轮只落了「含 `builders`」这一半 |
| 4 A-10 是否升正文 | **已升，§6.6 存在** | `spec §6.6`～`spec §6.6` 三行；`spec §6.6`「载体：「规范句 ↔ finding 码」对照表落在 `model-contract.md` 的「值域契约」小节；无表时该检查报「缺载体」并不记通过（TC-029）」 | TC-029 的「判据缺载体」现在有 spec 落点 ✅；残留：正文与假设双源（P2-15）、「缺载体」无码/无退出码/无通道（P2-16） |
| 5 其余 P1 未闭合 | **未闭合 8 / 闭合 3 / 闭合·附条件 1 / 升级为 P0 1** | 逐条见 §9.6.2 | 见 §9.6.2「用例侧残留」列 |
| 6 新引入的不可判定问题 | **有 3 条：P0-04（新）、P0-05（由 P1-08 升级）、P1-13（新）** | 见 §9.6.3 | 见 §9.6.3「触发用例」列 |

#### 9.6.2 原 P1 十二条逐条状态（带 spec 行锚）

| # | 第 1 轮意见（摘要） | 本轮 spec 落点与原文锚 | 状态 | 用例侧残留 |
|---|---|---|---|---|
| P1-01 | `ValueBase` 与 `Accepts` 双名并存 | `spec §6.1`「export type ValueBase = string \| number \| boolean \| string[] \| number[] \| Record<string, ValueBase>」；`spec §6.1`「export type AcceptForm = 'string' \| 'number' \| 'boolean' \| 'string[]' \| 'number[]' \| 'record'」；`spec §13`「单一来源：`ValueBase` / `AcceptForm` 只在 `operators.ts` 定义」 | **闭合** | 无。小口子：`spec §6.1` 的 `DOMAIN_TO_ACCEPTS` 未写元素类型（建议 `AcceptForm[]`），不影响任何用例判据 |
| P1-02 | `null` 失败面缺失 | `spec §6.1`「`undefined` / `null`：均判 `INPUT_TYPE_MISMATCH`（见 A-12，需 PRD 确认）」；`spec §8.3`「失败面四种：`undefined`/`null`、数组混型、`NaN`、`record` 收到数组（TC-002～TC-005）」 | **闭合·附条件** | TC-005 判据仍写「三次全报同码且 `<field>` 段一致 → 判『口径未定』」；按 `spec §6.1` 已裁定同码，TC-005 须下轮改二值（同码 = 过）。A-12（`spec §16`）仍待 PRD 确认 |
| P1-03 | finding → 退出码无人承接 | `spec §8.1`「`guardValue(v, spec.accepts, point, field)`；不匹配抛 `InputTypeError`」 vs `spec §8.2`「rule 侧在 `anyOf` / `oneOf` 分支内失败 → 该分支记 `false` 并记 finding，不整条中断」；一处「抛」一处「记并继续」，且全文无一句说谁把 finding 变成进程退出码；`spec §7.3` M3 出口只有「`INPUT_TYPE_MISMATCH` 夹具红转绿」 | **未闭合** | TC-002 / TC-003 的「进程退出码 1」半段仍对任何实现可争；需 spec 绑具名命令或改为断言 thrown code |
| P1-04 | TC-013 的码；码表计数 | `spec §6.2` 只有解析规则，无「testcase 自带 `inputSchema`」检查项；`spec §7.1` 把 TC-013 承接到「§7.1 结尾」，而 `spec §7.1` 结尾只有陈述「testcase `input` 的声明源就是本字段，不另建第二份（A-05）」，无码；同时 `spec §6.1` 新增 `ACCEPTS_DOMAIN_MISMATCH:<op>`、`spec §6.7` 新增 `VOCAB_NO_ANCHOR` → 正文共 **7 码**，而 `spec §7.3`「`accepts` 加到 **48 条 L1**；`exitCodes.ts` 登记 6 个新码」、`spec §6.4`「M1 登记 6 码」仍写 6，TC-028 只检索 5 码 | **未闭合（且恶化）** | TC-013「报某『类 finding』」不可判；TC-028 的封闭集合断言在 7 / 6 / 5 三套数字下无法落判 |
| P1-05 | 三元组产物 schema | `spec §6.2` 只定首行与「未解析逐条 `INPUT_CONTRACT_UNRESOLVED:<point>:<path>`」；`spec §6.2`「结果同时写 `output/registry/*.json`」（通配，无键名） | **未闭合** | TC-017「任一键缺失或为空串 → 红」无比对对象（声明源 / 字段 / 类型三键在 spec 无载体形状） |
| P1-06 | 首行缺逐类分母与 `n/d` | `spec §6.2`「输出首行：`input-contract points <29+255+54=338> / unresolved <n>`」——聚合一个数、无逐类、无 `unresolved <n>/<分母>` | **未闭合** | TC-009（要求逐类 29/255/54）、TC-015（要求另打 `unresolved <n>/<denominator>`）对正确实现仍红；首行内嵌算式 `<29+255+54=338>` 易被照抄成字面量 |
| P1-07 | 「超基线」比几轴 | `spec §6.3`「`--baseline`：读 `docs/reports/baseline/type-boundary.json`（models 301/41、infra 59/11、Record 147/40、as 16/10），任一项增长 → exit 1」——「项」仍可读成 4 指标或 4 二元组；另 `spec §7.1` 把 TC-020 记成「TC-020（`unknown` 改名伪装）→ §6.3 `--zero` 判据」，而「改名伪装」是 TC-022 的内容 | **未闭合** | TC-020（处数不变、文件数 41→42）两读结论相反；承接表该行本身错配（另记 P2-14） |
| P1-08 | 别名链判据 | `spec §6.3`「`--zero`：三项均为 0；`Json` / `ValueBase` 等具名类型不计入（TC-022）」 | **升级为 P0-05（§9.6.3）** | TC-022 |
| P1-09 | 陈旧清单判据 | `spec §9.1`「清空：`check-all` 开跑前删除；`check-waivers` 校验存在且 `run` 为本次（`--run <id>` 由 `check-all` 透传）」；`spec §9.1`「单门直跑：`check-waivers` 必须带 `--findings <path> --run <id>`，缺则失能 exit 1（防陈旧清单假绿，TC-032）」 | **闭合** | TC-032 的「第二轮 exit 0 → 红」可判 ✅。建议下轮把「要么 `WAIVER_ORPHAN` 要么时间戳不符」收紧为单一「exit 1 + stderr 失能」（该判据无专用码，属 P2 级） |
| P1-10 | 可注入批次 + 点名 | `spec §15`「4 个脚本无 `--root` 注入 ｜ 各批改造；用例已标「当前不可执行」」——**四个脚本名被删**（上一版点过 `check-waivers` / `operator-audit` / `system-selfcheck` / `check-skill-single-source`）；`spec §15` 的 M1/M2/M3 无 `--root` 批；`spec §16`「**A-09**：`--root` 注入属本次范围」无出口判据 | **未闭合（且退步）** | TC-031 / TC-032 / TC-035 / TC-037 的可执行前置在 spec 无落点；施工完成后仍只能记「不可执行」，等于该四条判据未被验收 |
| P1-11 | `--report` 与退出码 | `spec §6.5`「首行：`statement passthrough <n> / incomplete <n>`；`--report` 期不阻断（S1），终态阻断」（开关语义已写 ✅）；但 `spec §12.2`「注册新检查；开跑前删 `findings.json`；waivers 排最后」要求注册，与 TC-046 ②「S1 期 `check-all` 里没有这 5 个脚本的 `runCheck`」相反；且全文无 S1 批定义（只有 `spec §10.2` 提到 S2/S3/S4） | **未闭合（残留注册冲突）** | TC-046 ② 无落点且与 `spec §12.2` 相反；TC-047 ② 可判 ✅ |
| P1-12 | A-10 升正文 | 见 §9.6.1 第 4 问（`spec §6.6`～`spec §6.6`） | **闭合** | 残留 P2-15、P2-16 |
| P1-13（新） | 「整句直通」计数口径退化 | `spec §10.2`「`JUDGE_TEXT_PASSTHROUGH` 计数 8→4→3→0」；`spec §16`「**A-01**：`JUDGE_TEXT_PASSTHROUGH` 基线 = 4（B 类）；8 是自述口径（testcase Q-08）」；`spec §10.2`「`JUDGE_TEXT_PASSTHROUGH:<op>`：AST 判 `judge` 函数体内 `a.text` / `o.text`」；`spec §10.1` B 类「降级 `kind:'text'`」 | **未闭合（新）** | B 类降为 `kind:'text'` 后不再被 AST 扫到 → S2 后 n 应为 **0**；TC-043 / TC-044 / TC-045 期望 4 / 3 / 0。两口径互斥，TC-043 在 A-01 口径下恒红 |

#### 9.6.3 新引入 / 升级的问题（3 条）

| # | 问题 | 依据锚（原文子串） | 触发用例 | 为什么让用例无法判定 |
|---|---|---|---|---|
| P0-04（新） | `accepts` 的声明对象被缩窄为「L1 48 条（`kind==='judge' && group==='judge' && !compose`），组合算子不声明」，而 TC-001 的枚举条件是 `kind === 'judge'` 全覆盖 | `spec §6.1`「声明对象：**只要求 L1 算子**（`kind === 'judge' && group === 'judge' && !compose`），当前 48 条。组合算子（4 条）与 text（24 条）不声明……算子总数 76 = 48 L1 + 4 组合 + 24 text」；`src/docgen/models/shared/operators.ts:995` 原文「id, kind: 'judge', domain: 'array', context: 'flow', form: id, args, family: 'both',」（`composeOp` 工厂，`:1008`～`:1015` 为 `allOf` / `anyOf` / `oneOf` / `not` 四条调用）→ 实际 `kind:'judge'` 算子 = 48 + 4 = **52**（取数见 §9.6.4 N-4） | TC-001 | TC-001 预期「`kind:'judge'` 且无 `accepts` 的算子数 = 0；judge 分母 = 48」。按 spec 实现，4 条组合算子无 `accepts` → 该计数 = 4 → **正确实现被判红**。改法：TC-001 的枚举谓词改为 `kind==='judge' && group==='judge' && !compose`（与 `spec §6.1` 同源）；或 spec 明写组合算子的 `accepts` 由子节点推导 |
| P0-05（升自 P1-08） | 别名链反模式被写成**合规** | `spec §6.3`「`--zero`：三项均为 0；`Json` / `ValueBase` 等具名类型不计入（TC-022）」；`spec §6.3` 三类计数仍为「`Record<string, unknown>`、`as unknown as`、裸 `unknown`」字面量匹配，全文无别名链判据与对应码 | TC-022 | TC-022 判据「`type Json = unknown` 后把 5 处改名 → `--zero` 变绿 → 红」。spec 明写具名类型不计入且无别名判据 → 按 spec 实现 `--zero` 必绿 → **TC-022 恒红**（R3 唯一的反别名探针失效）。改法：补别名判据（`type X = unknown` 链、指向 `unknown` 的索引签名）并登记码；或 spec 明写「接受该假绿」，TC-022 降为记录型缺口 |
| P1-13（新） | 见 §9.6.2 末行 | 见 §9.6.2 末行 | TC-043 / TC-044 / TC-045 | 见 §9.6.2 末行 |

#### 9.6.4 本节数字的取数行（pattern + 范围 + 输出）

| # | 数字 | 取数方式（本席无命令授权，只用只读工具） | 输出 |
|---|---|---|---|
| N-1 | agent `of` 全量 649 处 / 37 文件 | Grep `"of":`，路径 `data/docgen/models/agents/jsons`，glob `*.json` | 末行「Found 649 total occurrences across 37 files」 |
| N-2 | `_baseline.json` 快照 394 处 / 18 文件 | 同 N-1 结果里 18 个 `_baseline.json` 行求和：10+23+22+23+23+24+24+22+24+24+23+28+27+24+15+16+22+20 = 394 | 18 行、合计 394 |
| N-3 | 源侧 255 处 / 19 文件 | 649 − 394 = 255；37 − 18 = 19（这 19 个文件里含 `data/docgen/models/agents/jsons/_shared.json` 的 23 处） | 与 `spec §6.2` 的 255 / 19 一致 |
| N-4 | `kind:'judge'` 49 处、`kind:'text'` 24 处 | Grep `kind: 'judge'` 与 Grep `kind: 'text'`，路径 `src/docgen/models/shared/operators.ts` | 两条各得「Found 49 total occurrences across 1 file」「Found 24 total occurrences across 1 file」；49 处中 1 处在 `:995`（`composeOp` 工厂，供 4 条组合算子），故 judge 算子 = 48 + 4 = 52，52 + 24 = 76，与 D-4 的 `total 76` 相等 |
| N-5 | 「`compose: true`」0 处（查无记录） | Grep `compose: true`，路径 `src/docgen/models/shared/operators.ts` | 「No matches found」；范围 = 该文件，方式 = 该 pattern，结果 = 0 处 → 组合算子不用 `compose: true` 字面登记，而由 `operators.ts:988` 的形参「compose: ComposeKind」传入 |

#### 9.6.5 计数汇总与定稿判定

| 项 | 数 | 说明 |
|---|---|---|
| P0 | 5 条 | 闭合 1（P0-01）/ 闭合·附条件 1（P0-02）/ **未闭合 3（P0-03、P0-04、P0-05）** |
| P1 | 12 条 | 闭合 3（P1-01、P1-09、P1-12）/ 闭合·附条件 1（P1-02）/ **未闭合 8（P1-03、P1-04、P1-05、P1-06、P1-07、P1-10、P1-11、P1-13）** |
| P2 | 17 条 | 闭合 2（P2-01 映射名统一于 `spec §6.1` 的 `DOMAIN_TO_ACCEPTS`；P2-05 分母 48→44 写于 `spec §6.1`）/ **未闭合 15（P2-02、P2-03、P2-04、P2-06、P2-07、P2-08、P2-09、P2-10、P2-11、P2-12、P2-13、P2-14、P2-15、P2-16、P2-17）** |
| 未闭合合计 | 26 条 | 3（P0）+ 8（P1）+ 15（P2） |

**是否认可「可进入 spec 定稿」：不认可。** 依据：

1. 未闭合的 P0 三条都属「正确实现被判红」：`P0-03`（`--baseline` 首行含 `builders` → TC-024 恒红）、`P0-04`（L1 缩窄 → TC-001 恒红）、`P0-05`（具名类型不计入 → TC-022 恒红）。三条都只需在正文补一句，成本低。
2. 未闭合的 P1 八条中，`P1-04`、`P1-05`、`P1-06`、`P1-07` 是「契约没写死 → 用例拿不到唯一判定」；`P1-03`、`P1-10`、`P1-11`、`P1-13` 是批次与口径问题，同样只需落字。
3. 建议的定稿门槛（本席下一轮只读复）：**P0 三条 + P1 八条全部落字**，即可认可进入定稿。P2 十五条不挡定稿。
4. 已认可的部分（不要求返工）：`P0-01`、`P0-02`、`P1-01`、`P1-09`、`P1-12`、`P2-01`、`P2-05` 的处理是对的；`spec §6.2` 的 255/19 + 394/18 已复跑核到与实测一致。

**用例侧待改清单（本轮禁改，落下一轮 SDET）**：

| 用例 | 要改成 | 依赖 |
|---|---|---|
| TC-001 | 枚举谓词改 `kind==='judge' && group==='judge' && !compose`；分母仍 48 | P0-04 |
| TC-005 | 改为二值：三次同码即过（`spec §6.1` 已裁定） | P1-02 / A-12 |
| TC-009 | 分母 649 → 255、合计 338，并要求门把快照 394 单列 | P0-02 / A-13 |
| TC-017 | 断言三键（声明源 / 字段 / 类型）前先要求 spec 给键名 | P1-05 |
| TC-020 / TC-024 | 依赖 spec 写明「两轴」与「两档两形首行」 | P1-07 / P0-03 |
| TC-022 | 依赖别名判据落地；否则降为记录型缺口，不放判据位 | P0-05 |
| TC-043 / TC-044 / TC-045 | 期望值依 A-01 改为 0；或依自述口径保留 4 / 3 / 0，二选一 | P1-13 |
| TC-003 | 夹具补 `of`，或接受 spec 另给「无 `of` 时 `<field>` 取值」 | P2-17 |

#### 9.6.6 本轮自查（角色卡「一定会」五项 + 禁止三项）

| # | 检查项 | 结论 | 依据 |
|---|---|---|---|
| 1 | 正文依据充分、来源多源：依据锚 ≥ 2 项且来自 ≥ 2 个文件 | 成立：锚来自 `spec`（`spec §7.1`、`52`、`62`、`63`、`67`、`68`、`69`、`70`、`80`、`82`、`83`、`84`、`94`、`95`、`96`、`107`、`109`、`111`～`114`、`126`、`135`～`138`、`143`、`145`、`157`、`158`、`173`、`178`、`186`、`191`、`198`、`211`、`220`、`227`、`228`、`230`、`231`、`241`）、源码（`schema.ts:212`、`walk.ts:160`、`operators.ts:988`、`operators.ts:995`、`operators.ts:1008-1015`）、本文件 TC 与 D/P/Q 编号，共 3 类来源 | §9.6.1～§9.6.4 |
| 2 | 结论行各带依据锚 | 成立：§9.6.1 六行、§9.6.2 十三行、§9.6.3 三行、§9.6.4 五行、§9.6.5 判定四条，每行「依据锚 / 取数方式」列非空且含 `spec:行号` 原文子串或「pattern + 范围 + 输出」 | §9.6.1～§9.6.5 |
| 3 | 术语有中文解释且非空 | 成立：§9.6.0 新增 4 条（闭合·附条件 / 恒红 / 口径退化 / 码集合不一致），中文解释非空 | §9.6.0 |
| 4 | 正文问题项为空时须写「全过、无问题」 | **不适用**：正文问题项非空（未闭合 26 条，已逐条列出） | §9.6.2、§9.6.3、§9.6.5 |
| 5 | 附录问题项为空时须写「全过、无问题」 | **不适用**：同上，附录性未决项与正文同一批 26 条 | §9.6.5 |
| 6 | 禁止 1：越界后须留声明 | 本轮**越界处置动作 0 项**：只在本文件 §9 追加 §9.6，未改 spec / PRD / 业务代码 / `data/` / `output/`；未执行任何命令（Grep / Glob / Read 为只读工具） | 本节文首「写作用域」、本行 |
| 7 | 禁止 2：证据栏不得缺项 | 成立：§9.6.1～§9.6.4 共 27 行，「依据锚 / 取数方式 / 输出」三列无空格 | §9.6.1～§9.6.4 |
| 8 | 禁止 3：不得代填他人签名 | 成立：只署 senior-sdet；spec 侧处置一律写「建议 spec 写死 X」，spec 作者与用户签字位留空；未替 spec 作者填写任何结论 | 全节措辞 |

#### 9.6.7 越界声明

| # | 项 | 内容 |
|---|---|---|
| 1 | 越界处置动作 | **0 项**：本轮唯一写入是本文件 §9.6 追加；读操作为 Read / Grep / Glob（只读），无写、无重定向、无命令 |
| 2 | 不可复核面（如实写明） | 本席无命令授权，无法读取 tracked 工作区的 git 状态；`spec` 是否还有别的副本、`data/` 是否被他人改动，本席看不见，故本节只对本轮 Read 到的两文件负责 |
| 3 | 分歧不裁决 | 本节只记「spec 与用例哪里对不上」；`spec` 与 PRD 谁改、A-12 / A-13 谁拍板，留 §17 待决与用户 |

### 9.7 第 3 轮（上限轮）spec 终审——只读复核，只追加本节

> 复审对象：`docs/superpowers/specs/2026-12-02-operator-input-type-contract-design.md`（253 行，第 3 轮草稿；下文 `spec:行号` 取自本轮 Read）；对照片：本文件（下文 `testcase:行号`）。
> 写作用域：本节只追加于 §9 末尾。**未改 spec、未改本文件其它节**；未执行任何命令（本席档位无命令授权），取数只用 Read / Grep / Glob。
> 适用范围：仓库 `d:\Seed\retro-skills` 当前工作区，目录 `docs/superpowers/specs/`。
> 回答目标：① 作者自述的「已处理」是否逐条闭合；② 是否仍有让某条 TC 恒红或无法判定的问题；③ 上轮 3 条 TC 侧改动是否已作为待决 6/7/8 写入 spec §17。
> 未授权不查：本轮未收到「不许查」的要求；本席无命令授权，故一处未跑 shell，数字均来自本轮 Read 的同一文件行号。

#### 9.7.0 本节新增术语（中文解释）

| 术语 | 中文解释 |
|---|---|
| 互斥恒红 | 两条要求不能同时满足：实现按 spec 走则其中一条红，按用例走则违 spec，两种实现都至少红一条 |
| 标签漂移 | 同一个计数在两处用了不同标签（如 `record` 与 `Record<string, unknown>`），执行者按字面对齐即判红，而实现并无错 |
| 不可执行 | 前置改造未落，用例跑不起来；既不能记过也不能记红，判据实际未被验收 |

#### 9.7.1 作者自述条目逐条闭合判定（正文写「9 条」，实列 **10** 条）

| # | 作者自述修法 | spec 落点与原文锚（原文子串） | 结论 | 残留（触发 TC） |
|---|---|---|---|---|
| 1 | P0-03 两档两形首行 | `spec §6.3`「`--baseline` 首行（**不含** builders）：`type-boundary-baseline record <n>/<f> as <n>/<f> models <n>/<f> infra <n>/<f>`」；`spec §6.3`「`--zero` 首行（**含** builders）：`type-boundary-zero record 0/0 as 0/0 models 0/0 infra 0/0 builders 0/0`」；`spec §6.3`「两档两形写死，避免「一行固定串两档共用」导致的恒红（上一轮 P0-03）」 | **已闭合** | TC-024（`testcase:359`「目录轴只含 `models` 与 `infra`；`builders` 不出现在 `--baseline` 输出里」）与 `spec §6.3` 一致 ✅；TC-023 有 P2-2 |
| 2 | P0-04 分母 48 = L1，组合 4 条不计 | `spec §6.1`「声明面 = **L1 算子 48 条**（`kind==='judge' && group==='judge' && !compose`）……判据分母一律用 48（**不含** `kind==='judge'` 的 4 条组合算子；TC-001 的谓词需加 `!compose`，见待决 6）」 | **已闭合** | TC-001（`testcase:125`）仍写旧谓词，属 TC 侧待改，已在 `spec §17` 登记 |
| 3 | P0-05 `Record<string, Json>` / `[k: string]: Json` 计入 record | `spec §6.3`「索引签名规则：`Record<string, Json>`、`Record<string, ValueBase>`、`[k: string]: Json` **计入** `record` 项（防「改名伪装」，TC-022）；`Json` / `ValueBase` 作具名别名本身不计入」 | **部分闭合** | 裸别名 `x: Json` 仍不命中三项字面量 → P1-1（TC-022） |
| 4 | P1-04 九码表 + testcase 自带 schema 检查 | `spec §6.7`「### 6.7 新 finding 码总表（9 个，登记 `exitCodes.ts:35-37`）」；`spec §6.2`「testcase 自带 `inputSchema` 字段即报 `INPUT_CONTRACT_UNRESOLVED:<path>:duplicate-schema`」；`spec §7.3`「`exitCodes.ts` 登记 9 码」；`spec §6.7` D-2 记 9 码 | **已闭合**（码集 9 与正文 9 个逐一可数：`spec §6.1`、`:62`、`:78`、`:90`、`:98`、`:103`、`:104`、`:105`、`:110`） | TC-028（`testcase:400`）仍检索 5 码，已在 `spec §17` 登记 |
| 5 | P1-05 写死 `input-contract.json` 三键 | `spec §6.2`「另写 `output/registry/input-contract.json`（三键：`points` / `unresolved` / `rows`）」 | **部分闭合** | 顶层三键 ✅；`rows` 元素内的「声明源 / 字段 / 类型」三列未写 → P1-2（TC-017，`testcase:288`） |
| 6 | P1-06 首行含目录逐类分子/分母 | `spec §6.2` 只写「枚举（写死，含逐类分子）」；`spec §6.2`「输出首行：`input-contract points 338 / unresolved <n> / 338`（分子分母都打）」——首行**无逐类** | **未闭合**（自述与 spec 原文不符） | P1-3（TC-009，`testcase:208`）。子项已闭合：`unresolved <n>/<分母>` 形态落地，TC-015（`testcase:267`）可判 ✅ |
| 7 | P1-07 四计数项逐项 | `spec §6.3`「计数项（四项，逐项比对，禁止「任一项」含糊）：`record`（`Record<string, unknown>`）、`as`（`as unknown as`）、`models-unknown`、`infra-unknown`」 | **部分闭合**（换成了另一个缺口：本轮补的是「四项」，上轮问的是「比几轴」） | `spec §6.3`「超基线 exit 1」未写文件数轴 → P1-4（TC-020，`testcase:320`） |
| 8 | P1-10 M0 批补 `--root`，脚本名回列 | `spec §7.3`「M0 \| 四个检查脚本加 `--root` 注入（`check-waivers` / `operator-audit` / `system-selfcheck` / `check-skill-single-source`） \| 四个脚本能指向副本」 | **部分闭合** | `operator-audit` 的 `main()` 注入未写 → P1-5（TC-035，`testcase:471`）；TC-032 的 worktree 隔离未写（P2-11） |
| 9 | P1-11 §12.2 注册时点 | `spec §12.2`「**12.2 注册时点**：新检查在 M 批以 `--report` 或独立脚本运行，**不进 `check-all`**；P4 收口时才注册并转阻断（保证 S1 批允许红，TC-046）」；`spec §12.2` 交叉引用 §12.2 | **已闭合**（TC-046 ②、TC-047 ② 均可判） | **但引入 P0-1**：与 TC-043 ③ 互斥 |
| 10 | P1-13 三轴分离 | `spec §10.2`「自述轴：`statement: true` 条数 \| 字段计数 \| 8 →（S2）4 →（S3）3 →（S4）0」；`spec §6.2`「AST 轴：`JUDGE_TEXT_PASSTHROUGH` \| `judge` 读 `a.text` \| **4**（B 类）→（S2）**0**」；`spec §10.2` 结构轴；`spec §10.2`「S4 验收必须三条同时满足：自述 0、AST 0、结构 0」 | **已闭合（spec 侧）** | TC-043/044/045 的 8→4→3→0 数值与 `spec §10.2` 自述轴一致 ✅；但 TC-038 判据跨 S2 窗口未分段 → P1-6；轴名未标 → P2-5 |

统计：**已闭合 5 条（#1、#2、#4、#9、#10）／部分闭合 4 条（#3、#5、#7、#8）／未闭合 1 条（#6）**。

#### 9.7.2 仍然恒红 / 无法判定的清单（按严重度）

| 级别 | # | 问题 | 触发用例 | 依据锚（原文子串） | 为什么恒红 / 无法判定 | 给开发（或 TC）的改法 |
|---|---|---|---|---|---|---|
| **P0** | P0-1 | `STATEMENT_INCOMPLETE` 宿主门的注册时点互斥 | TC-043（并牵 TC-046） | `spec §12.2`「新检查在 M 批以 `--report` 或独立脚本运行，**不进 `check-all`**；P4 收口时才注册并转阻断」；`spec §5`「`check-statement.mjs`（新） \| 两条 AST/结构判据 + `STATEMENT_INCOMPLETE`」；`testcase:555`「`STATEMENT_INCOMPLETE` 有计数（4 条各 1）且**有门接着**（`check-all` 里能找到该行的 `runCheck`）」；`testcase:556`「4 条降级后 `STATEMENT_INCOMPLETE` 无宿主门……→ 红」 | TC-043 的前置是「S2 批落地后」；按 `spec §12.2`，S2 时 check-statement **未注册**，故「`check-all` 里能找到 `runCheck`」必不成立 → 正确实现被判红；若为满足 TC-043 提前注册，则违 `spec §12.2`，且与 TC-046 ② 的「S1 不注册」在批次边界上打架 | 二选一（各一行）：① `spec §12.2` 补例外「`STATEMENT_INCOMPLETE` 宿主门自 S2 起注册，其余新检查 P4 收口」；② TC-043 ③ 改为「独立脚本 `--report` 跑出 `STATEMENT_INCOMPLETE` 计数 = 4」，注册时点留给 P4 |
| P1 | P1-1 | 裸别名仍可绕过；TC-022 夹具未限定形态 | TC-022 | `spec §6.3`「`Json` / `ValueBase` 作具名别名本身不计入」；`testcase:338`「在副本里加 `type Json = unknown`，并把 5 处 `unknown` 改成 `Json`」；`testcase:340`「`--zero` 变绿 → 红」 | 若那 5 处是裸标注（`x: unknown` → `x: Json`），既不命中 `Record<string, unknown>`、也不命中 `as unknown as`、也不命中裸 `unknown` → `--zero` 必绿 → TC-022 恒红。`spec §6.3` 只兜住 `Record<…>` / `[k: string]` 两种形态 | TC 侧一行：夹具写死「把 5 处 `Record<string, unknown>` 改成 `Record<string, Json>`」（`spec §6.3` 已计入）；若坚持裸别名也要红，则 spec 需补别名链判据与其码 |
| P1 | P1-2 | `rows` 行内三列未写死 | TC-017 | `spec §6.2`「（三键：`points` / `unresolved` / `rows`）」；`testcase:288`「每条含三个非空键：声明源……字段……类型……任一键缺失或为空串 → 红」 | `rows` 只给了键名、未给元素形状：按 spec 实现可写数组行，TC-017 的「三键」断言无对象可比对 | `spec §6.2` 补一句「`rows: [{ source, field, type }]`，三键必填非空」 |
| P1 | P1-3 | 首行无逐类分母 | TC-009 | `spec §6.2`「输出首行：`input-contract points 338 / unresolved <n> / 338`」；`spec §6.2` 的 29/5、255/19、54/6 属「枚举」段而非输出段；`testcase:208`「三类分母须**逐类打印**（29 / 649 / 54），只报总和 → 红」 | 按 `spec §6.2` 实现只打总和 → TC-009 对正确实现判红（另叠加 `testcase:207` 的 732 旧数，已由 `spec §17` 待决 8 登记） | 首行扩为 `input-contract points rule 29/5 agent 255/19 testcase 54/6 total 338 / unresolved <n>/338`；TC-009 按此断言 |
| P1 | P1-4 | 「超基线」比几轴未写 | TC-020 | `spec §6.3`「四项，逐项比对」；`spec §6.3`「超基线 exit 1，码 `TYPE_BOUNDARY_OVER_BASELINE`」；`testcase:320`「若门只比处数而静默忽略文件数 → 判「口径未定」」 | 处数同、文件数 41→42 时：「逐项比对二元组」读法判红，「只比处数」读法判绿，两读皆通 → TC-020 永不落判 | `spec §6.3` 写死一轴或两轴（建议「处数或文件数任一增长 → exit 1」），TC-020 改二值判据 |
| P1 | P1-5 | `operator-audit` 的注入出口未写 | TC-035 | `spec §7.3`「四个脚本能指向副本」；`testcase:471`「`--root` 只换 waivers 与产出路径……**换不掉算子表**。可执行路径 = 单测里调 `auditOperators(fakeOps, …)`；退出码那半段需 `main()` 也接受注入」 | M0 只加 `--root` → TC-035 的退出码半段仍记「不可执行」，判据未被验收 | `spec §7.3` 的 M0 出口补「`operator-audit` 的 `main()` 接受注入，`auditOperators(fakeOps)` 能跑出 `red=1` → exit 1」 |
| P1 | P1-6 | AST 轴判据跨 S2 未分段 | TC-038 | `spec §6.2`「AST 轴……**4**（B 类）→（S2）**0**」；`testcase:506`「**S1 后**：条数 ≠ 基线 → 红；S4 后 ≠ 0 → 红」 | S2 起正确实现为 0，但 TC 说「S1 后条数 = 基线 4」，S2/S3 窗口内恒红 | TC 侧一行：改三段「S1～S2 前 = 4；S2 后 = 0；S4 后 = 0」 |
| P1 | P1-7 | `statement` 三字段（owner/expiresAt/accepts）漏承接，且 `accepts` 无载体 | TC-040 | `spec §10.1`（§10 只写 A/B/C 处置与三轴，无 statement 条目字段要求）；`spec §6.4`「命中三件（对齐 `check-waivers.mjs:64-70`）」（六字段无 `accepts`）；`testcase:525`「8 条各报一条「`statement` 缺 owner / expiresAt / accepts」」 | 「缺 `accepts`」在 waiver 结构里没有字段、也没有码 → 「8 条各报一条」不可判 | 二选一：spec 写「statement 条目登记进 `waivers.json`，字段集 = 六字段 + `accepts`，缺一报 `WAIVER_INCOMPLETE`」；或 TC-040 删「缺 `accepts`」一项并指明码 |
| P2 | P2-1 | 标签漂移 | TC-018 | `testcase:299`「`Record<string, unknown> 147/40`、`as unknown as 16/10`」vs `spec §6.3` 首行标签 `record` / `as` | 逐字比对时四组里两组对不上 | TC 侧按 `spec §6.3` 标签断言，或 spec §6.3 标签写全名 |
| P2 | P2-2 | 九格 vs 五段 | TC-023 | `testcase:349`「三类计数 × 三目录全 0」vs `spec §6.3` 五段 | 口径措辞不一，数字可对但会争论缺 4 格 | TC 侧改「五段全 0」 |
| P2 | P2-3 | TC-005 判据未改二值 | TC-005 | `spec §6.1`「`undefined` / `null` 均判 `INPUT_TYPE_MISMATCH`（A-12）」；`testcase:166`「若三次全报 `INPUT_TYPE_MISMATCH` 且 `<field>` 段完全一致 → 判「口径未定」」 | spec 已裁定同码同 field → TC 必落「口径未定」，永不绿 | TC 侧改「三者同码即过」；A-12 仍待 PRD 确认 |
| P2 | P2-4 | 无 `of` 时 `<field>` 取值未写 | TC-003 | `spec §6.1`「`<field>`：rule 侧 `c.field`，agent 侧 `of` 第 3 段（两段时取第 2 段记录 id）」；`testcase:144` 夹具 `{ "op": "permissionTier", "args": … }` 不含 `of` | 前缀 `walk.visit` 可判，但「含字段名」半段对该夹具无值 | TC 侧夹具补 `of`，或 spec 补「无 `of` 时 field 取 op 名」 |
| P2 | P2-5 | 轴名未标 | TC-043/044/045 | `spec §10.2` 自述轴 8→4→3→0；`testcase:555`「整句直通 4」 | 数值对，用语「整句直通」与 `spec §6.2` AST 轴同名，易被读成 AST 轴 | TC 侧加「（自述轴）」限定 |
| P2 | P2-6 | 基线文件键集合未写 | TC-025 | `spec §5`「`docs/reports/baseline/{type-boundary.json,output-hash.txt}`」；`testcase:368`「断言顶层键只有目录名与三类计数」 | 无文件结构契约 | spec 补键集合（四条二元组 + 禁 `allow`/`whitelist`/`files`） |
| P2 | P2-7 | 失能红的通道与字样未写 | TC-014 | `spec §6.2`「`points===0` 失能 exit 1」；`testcase:257`「stderr 含「判据失能」类字样；stdout 不得出现 `ok` 开头行」 | 通道未定 | spec 补「失能一律 stderr，stdout 不打 `ok`」 |
| P2 | P2-8 | 引擎开关缺失 | TC-039 | `spec §6.5` 只写 AST 判据与正则退路，无开关；`testcase:514`「同一批算子跑两遍：AST 版与正则版」 | 两遍无执行面 | spec 或脚本补 `--engine ast\|regex` |
| P2 | P2-9 | 与既有 `checkTestcase` 分工未写 | TC-016 | `spec §6.2` 枚举/解析段未提既有检查；`testcase:278`「同一处错因被两个门各报一条 → 判红」 | 一错两红风险无契约 | spec 补「`rule` 悬空归既有检查、`input` 键悬空归新门」 |
| P2 | P2-10 | 脚本数目不一致 | TC-046 | `testcase:584`「这 5 个脚本的 `runCheck`」vs `testcase:45` P-4「待新建检查脚本 4 个」 | 5 是 S 判据条数、4 是脚本体数，措辞混 | TC 侧改「这 4 个新脚本」 |
| P2 | P2-11 | `output/` 写入隔离未写 | TC-032 | `spec §13`「注入只写 `tmp/`、`.session/tmp/`，不碰 `data/`」；`testcase:441` 要求独立 worktree | 写 `output/` 的用例归属未定 | spec 补「需写 `output/` 的用例走独立 worktree/副本」 |
| P2 | P2-12 | 待决 6/7/8 的执行归属 | TC-001/TC-028/TC-009 | `spec §17` 三条均写「属 SDET 侧改动」但列在「§17 待决（交用户）」 | 是「SDET 执行」还是「需用户批准」不明 | spec 侧加一列「执行方 = SDET，用户仅知会」 |

#### 9.7.3 计数汇总与 plan 结论

| 项 | 数 | 说明 |
|---|---|---|
| P0 | **1** | P0-1（`STATEMENT_INCOMPLETE` 注册时点互斥，TC-043 恒红） |
| P1 | **7** | P1-1～P1-7（裸别名 / `rows` 三列 / 首行逐类 / 两轴 / 注入出口 / AST 轴分段 / statement 三字段） |
| P2 | **12** | P2-1～P2-12（口径、标签、措辞、归属） |
| 未闭合合计 | **20** | 1 + 7 + 12 |

计数取数命令（交执行者复跑；本席无命令授权，未自跑）：`(Select-String -Path 'docs/superpowers/specs/2026-12-02-operator-input-type-contract-testcase.md' -Pattern '^\| (\*\*P0\*\*|P1|P2) \| P(0|1|2)-\d' ) | ForEach-Object { ($_.Line -split '\|')[2].Trim() } | Group-Object | Select-Object Name,Count`

**是否认可进入 plan：不认可（P0 = 1）。** 依据：

1. P0-1 属「正确实现被判红」：TC-043 的前置是 S2，而 `spec §12.2` 明写新检查 P4 才注册；两条要求在同一条用例上互斥，实现方无处可依。
2. P1 七条均为「用例拿不到唯一判定 / 判据未被验收」，其中 5 条只需在 spec 补一句（P1-2、P1-3、P1-4、P1-5、P1-7），2 条只需改 TC 一行（P1-1、P1-6）。
3. 本席认可的部分（**不要求返工**）：P0-03 两档两形、P0-04 分母 48、P1-04 九码表与 `duplicate-schema`、P1-11 的 `§12.2`（除与 TC-043 的那处冲突）、P1-13 的三轴分离，写法与数字均可核；`spec §6.2` 的 338 = 29+255+54 与本文件 `testcase:205-208` 的逐类数（29/255/54）算术自洽。
4. 定稿门槛（本席下一轮只读复）：**P0-1 + P1 七条落字**即可进入 plan；P2 十二条不挡。因 8 条全是一句级改动，建议不限轮次、由 spec 作者一次性补丁 + 本席同步改 3 条已登记的 TC 断言，不必再开一轮议会。

**第 3 问核对（3 条 TC 侧改动是否入 §17 待决 6/7/8）：已写入，逐字一致。**

| 待决 | spec 行 | 原文子串 | 与本席上轮 §9.6.5 待改清单是否一致 |
|---|---|---|---|
| 6 | `spec §17` | 「**TC-001 谓词需加 `!compose`**（分母 48 而非 52），属 SDET 侧改动」 | 一致（`testcase:124` 仍为旧谓词，属预期） |
| 7 | `spec §17` | 「**TC-028 检索码数 5 → 9**，属 SDET 侧改动」 | 一致（`testcase:400` 仍列 5 码，属预期） |
| 8 | `spec §17` | 「**TC-009 分母 649 → 255 + 快照 394 单列**，属 SDET 侧改动」 | 一致（`testcase:207` 仍写 732，属预期） |

#### 9.7.4 本节自查（角色卡「一定会」五项 + 禁止三项）

| # | 检查项 | 结论 | 依据 |
|---|---|---|---|
| 1 | 正文依据锚 ≥ 2 项、来自 ≥ 2 个不同文件 | 成立：锚来自 spec（`spec §5`、`49`、`60`、`63`、`64`、`75`、`78`、`80`、`82`、`88`、`89`、`90`、`91`、`92`、`97`、`103`、`113`、`137`、`138`、`176-198`、`190`、`191`、`192`、`194`、`213`、`217`、`249`、`250`、`251`）与本 testcase（`testcase:45`、`124`、`125`、`144`、`166`、`205-208`、`288`、`299`、`320`、`338`、`340`、`349`、`359`、`368`、`400`、`441`、`471`、`506`、`525`、`555`、`556`、`584`），共 2 个文件 | §9.7.1～§9.7.3 |
| 2 | 结论行各带依据锚 | 成立：§9.7.1 十行、§9.7.2 二十行、§9.7.3 四条，每行「spec 落点与原文锚 / 依据锚」列非空且含 `spec:行号` 原文子串 | §9.7.1～§9.7.3 |
| 3 | 术语有中文解释且非空 | 成立：§9.7.0 新增 3 条（互斥恒红 / 标签漂移 / 不可执行），解释非空 | §9.7.0 |
| 4 | 正文问题项为空时须写「全过、无问题」 | **不适用**：正文问题项非空（P0-1 + P1 七条 + P2 十二条 = 20 条），已逐条列出 | §9.7.2、§9.7.3 |
| 5 | 附录问题项为空时须写「全过、无问题」 | **不适用**：同上，附录性未决项与正文同一批 20 条 | §9.7.2、§9.7.3 |
| 6 | 禁止 1：越界后须留声明 | 本轮**越界处置动作 0 项**：唯一写入是本文件 §9.7 追加；读操作为 Read / Grep / Glob（只读），无命令、无重定向、未改 spec / PRD / 业务代码 / `data/` / `output/` | 本节文首「写作用域」、本行 |
| 7 | 禁止 2：证据栏不得缺项 | 成立：§9.7.1～§9.7.3 共 34 行，「依据锚 / 依据」列无空格 | §9.7.1～§9.7.3 |
| 8 | 禁止 3：不得代填他人签名 | 成立：只署 senior-sdet；每条写在「改法」列、指向 spec 或 TC，spec 作者与用户签字位留空 | 全节措辞 |

#### 9.7.5 越界声明

| # | 项 | 内容 |
|---|---|---|
| 1 | 越界处置动作 | **0 项**：本轮无越界写入；唯一写入是本文件 §9 末尾追加 §9.7 |
| 2 | 不可复核面（如实写明） | 本席无命令授权，无法读 tracked 工作区的 git 状态与 `output/` 现状；本节只对本轮 Read 到的 spec（253 行）与本文件负责 |
| 3 | 分歧不裁决 | 本节只记「spec 与用例哪里对不上」；`STATEMENT_INCOMPLETE` 注册时点由谁定、A-12/A-13 谁拍板，留 §17 待决与用户 |
