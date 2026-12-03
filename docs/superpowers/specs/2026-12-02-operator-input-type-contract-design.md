# 算子入参类型契约 技术设计（spec）

> 状态：草稿（待互审，第 3 轮／上限轮）｜日期：2026-12-02｜上游 PRD：`docs/prd/20261202185404-operator-input-type-contract.md`（`PRD:行号`）
> 测试用例文件：`docs/superpowers/specs/2026-12-02-operator-input-type-contract-testcase.md`（51 条，三方一致）
> 依据锚：代码 `path:line`；需求 `PRD:行号`；用例 `TC-0xx`。本文不内联用例。
> 编写者：主 agent；审阅：reviewer-audit ＋ senior-sdet（只提意见，不代写）

## 1 背景与目标

算子被测值 `v` 类型上是 `unknown`，来自 `input[c.field]`（rule，`schema.ts:212`）或 `resolveValue(args.of, input)`（agent，`walk.ts:160`）。系统只固定「读哪个名字」，不固定「值是什么类型」；`OpDomain`（`operators.ts:16`）只用于分桶与查重（`system-selfcheck.mjs:54`、`operator-audit.mjs:74`）。目标见 PRD §3.1 六条（R1–R6）。

## 2 范围与非目标

**做**：`accepts` 声明与运行时守卫；三类取值点解析；`unknown` 计数两档；规范与检测同源；豁免对账；`statement` A/B/C 拆除；`Json` 边界与单入口解码器。
**不做**：产物字节改动；PRD 阶段重写 8 条 `statement`；`range` 实现；文案调整。

## 3 需求承接表

| R | 内容（PRD 锚） | 用例 | 本 spec |
|---|---|---|---|
| R1 | 入参基类 + 运行时校验（PRD:123） | TC-001～TC-008 | §6.1、§8 |
| R2 | 取值可解析三元组（PRD:124、:146） | TC-009～TC-017 | §6.2、§7.1 |
| R3 | `unknown` 三类计数（PRD:125） | TC-018～TC-025 | §6.3 |
| R4 | 规范与检测同源（PRD:126） | TC-026～TC-029 | §6.6、§13 |
| R5 | 豁免收敛与对账（PRD:127、:260-262） | TC-030～TC-037 | §9 |
| R6 | 陈述不冒充判定（PRD:128、:225-236） | TC-038～TC-051 | §10 |

逐条补充承接：TC-013 → §7.1 末句（testcase 不另建 `inputSchema`）；TC-017 → §6.2 解析规则（两段=整记录）；TC-020 → §6.3 计数项定义；TC-022 → §6.3 索引签名规则；TC-029 → §6.6；TC-032 → §9.2（单门直跑必须带 `--findings/--run`）；TC-037 → §6.4（`file` 相等）。

## 4 术语

沿用 testcase §0 的 21 条。新增两条：**值域声明 `accepts`**（形态标签，派生自 `ValueBase`）；**取值点**（一处引用，不是文件）。

## 5 架构与模块划分

| 层 | 文件 | 改动 |
|---|---|---|
| 类型 | `src/docgen/models/shared/operators.ts` | 增 `accepts`；P4 删 `statement?: boolean` |
| 类型（rule 模型） | `rules/jsons/*/index.json` | 增 `inputSchema`；同步加入 `schema.ts:10` 允许键 |
| 运行时 | `schema.ts`（`evalCond` 及其分支）、`walk.ts:160` | 插 `guardValue` + try/catch（§8.2） |
| 检查 | `check-input-contract.mjs`（新） | 枚举 + 解析 + `accepts/domain` 一致性 |
| 检查 | `check-type-boundary.mjs`（新） | 两档计数 |
| 检查 | `check-statement.mjs`（新） | 两条 AST/结构判据 + `STATEMENT_INCOMPLETE` |
| 检查 | `check-waivers.mjs` | `WAIVER_ORPHAN` |
| 检查 | `check-skill-single-source.mjs` | `VOCAB_NO_ANCHOR` |
| 工具 | `operator-audit.mjs` / `system-selfcheck.mjs` | 删 `statement` 排除、删 `return 0` |
| 汇总 | `check-all.mjs` | 注册时点见 §12.2；开跑删 `findings.jsonl`；waivers 排最后 |
| 产物 | `output/registry/findings.jsonl` | JSON Lines（§9.1） |
| 基线 | `docs/reports/baseline/{type-boundary.json,output-hash.txt}` | 首轮生成 |

## 6 接口契约

### 6.1 `accepts`

```ts
export interface ValueRecord { [key: string]: ValueBase }
export type ValueBase = string | number | boolean | string[] | number[] | ValueRecord | ValueRecord[]
export type AcceptForm = 'string' | 'number' | 'boolean' | 'string[]' | 'number[]' | 'record' | 'record[]'
export type Accepts = AcceptForm | readonly AcceptForm[]
```
- 并列形态（`Accepts` 数组）用于同一算子在调用点收到不同基类：`fieldEnumIn` 单值/数组都收、`countEq` 收三种数组。
- `record[]` 与 `ValueRecord` 是实测补充（2026-12-03）：`eachCarries` / `distinctGte` 收到的是记录数组。

- 声明面 = **L1 算子 48 条**（`kind==='judge' && group==='judge' && !compose`）。组合算子 4 条与 text 24 条不声明；总数 76 = 48 + 4 + 24。判据分母一律用 48（**不含** `kind==='judge'` 的 4 条组合算子；TC-001 的谓词需加 `!compose`，见待决 6）。
- `record` 形态校验按 `ValueBase` 递归：对象每层值须为 `ValueBase`（数组内元素同）。
- 映射与码：`DOMAIN_TO_ACCEPTS`（**桶级宽松**，2026-12-03 按实测 v 类型裁决：scalar→三标量；array→两种数组 + `record[]` + 单值标量/记录；record→任意 `ValueBase`（`of` 取到的是字段值）；command→string）；违规 `ACCEPTS_DOMAIN_MISMATCH:<op>` → exit 1（在 `check-input-contract` 判据内）。
- 并列形态的实测修正（M4 运行时守卫暴露）：`containsAny` / `notContains` / `startsWithAny` 声明 `['string', 'string[]']`——rule 侧实际收到的是 `command` / `anchor` 的**命令串与锚串**（标量），`startsWithAny` 对单值按 `norm()` 归一；两者都在 `array` 桶内，`ACCEPTS_DOMAIN_MISMATCH` 仍为 0。
- 运行时码：`INPUT_TYPE_MISMATCH:<point>:<field>`；`<point>` = `schema.ts:212` / `walk.ts:160`；`<field>`：rule 侧 `c.field`，agent 侧 `of` 第 3 段（两段时取第 2 段记录 id）。
- `undefined` / `null` 均判 `INPUT_TYPE_MISMATCH`（A-12）。

### 6.2 `check-input-contract.mjs`

```
node scripts/common/checks/check-input-contract.mjs [--root <dir>]
```

- 枚举（写死，含逐类分子）：
  1. rule `"field":` → 29 / 5；
  2. agent `"of":` → 源模型 **254 / 19**（`_baseline.json` 快照 393 / 18 单列，不计入）；
  3. testcase `input` → **39 / 5**（只计 `rules/jsons/**/testcase.json`；skill 用例 15/1 不计入——skill 未模型化，无可声明的类型载体，2026-12-03 裁决）。
- 分母：322（= 29 + 254 + 39），非 0 即有效。
- 解析：rule → `inputSchema`；agent 两段=整记录、三段=字段 → `records.<id>.shape`；testcase → 所指向 rule 的 `inputSchema`（不另建，TC-013）。
- 输出首行（逐类 + 分子分母）：`input-contract rule 29 / agent 254 / testcase 39 / points 322 / unresolved <n>`；逐条 `INPUT_CONTRACT_UNRESOLVED:<point>:<path>`。
- `output/registry/input-contract.json`：三键 `points` / `unresolved` / `rows`；`rows[]` 每行三列 `{ point: 'rule'|'agent'|'testcase', source: '<path>#<field|of|input>', declaredType: <AcceptForm|null> }`（U-5-1，供 TC-017 核）。
- 判据：`points===0` 失能 exit 1；`unresolved>0` exit 1；`ACCEPTS_DOMAIN_MISMATCH>0` exit 1。
- 附加项：testcase 自带 `inputSchema` 字段即报 `INPUT_CONTRACT_UNRESOLVED:<path>:duplicate-schema`（防第二份真相）。

### 6.3 `check-type-boundary.mjs`

```
node scripts/common/checks/check-type-boundary.mjs --baseline|--zero [--root <dir>]
```

- 计数项（四项，逐项比对，禁止「任一项」含糊）：`record`（`Record<string, unknown>`）、`as`（`as unknown as`）、`models-unknown`、`infra-unknown`；`builders-unknown` 只在 `--zero` 档判。
- 索引签名规则：`Record<string, Json>`、`Record<string, ValueBase>`、`[k: string]: Json` 与裸别名 `type X = unknown` **只在 `--zero` 档计入**（2026-12-03 口径裁定：`--baseline` 的 147/40 是 B0 按字面 `Record<string, unknown>` 量的，若把别名与注释里的同串也算进来，基线当场变成 150 且不可复跑；防改名伪装由终态零判承担，两档各自可复跑）。
- `--baseline` 首行（**不含** builders）：`type-boundary-baseline record <n>/<f> as <n>/<f> models <n>/<f> infra <n>/<f>`；超基线 exit 1，码 `TYPE_BOUNDARY_OVER_BASELINE`。
- 首轮基线（2026-12-03 生成，载体 `docs/reports/baseline/type-boundary.json`）：`record 147/40 as 16/10 models 301/41 infra 59/11`；只存全局计数，不含任何文件 / 目录白名单（R-1）。
- `--zero` 首行（**含** builders）：`type-boundary-zero record 0/0 as 0/0 models 0/0 infra 0/0 builders 0/0`；非 0 exit 1。
- 两档两形写死，避免「一行固定串两档共用」导致的恒红（上一轮 P0-03）。

### 6.4 `check-waivers.mjs` 的 `WAIVER_ORPHAN`

- 输入：`output/registry/findings.jsonl`，每行 `{gate, code, file, run}`；过滤前原始 finding。
- 命中三件（对齐 `check-waivers.mjs:64-70`）：`isFullFinding(id)` + `normPath(waiver.file) === normPath(entry.file)` + `live(w)`（owner/reason/expiresAt 齐且未过期）。
- **`accepts` 不进豁免表**（U-5-6 裁决）：它是算子声明必填，缺则归入 `INPUT_CONTRACT_UNRESOLVED`（A-08），不新增字段、不新增码。理由：豁免六字段里没有类型位，硬塞会造第二份真相。
- 豁免 `(code,file)` 不在清单 → `WAIVER_ORPHAN:<id>`，exit 1。
- 清单缺失 / `run` 非本次 → 失能 exit 1（不按绿）。

### 6.5 `check-statement.mjs`

- `JUDGE_TEXT_PASSTHROUGH:<op>`：AST 判 `judge` 函数体读 `a.text`/`o.text`（含解构、下标、二跳 helper）。**实现口径（2026-12-03）**：本地 `typescript@7` 的 JS 包只导出 `version`（无 `createSourceFile`），故按 spec 的退路口径做**词法扫描**——剥注释与字符串后按标识符边界找 `[ao].text` / `[ao]['text']` / `{ text } = a|o`，并与正则 `\ba\.text\b` 做差集（TC-039 要求差集为空）。
- `JUDGE_HOLDS_TEXT:<op>`：结构判 `kind==='judge'` 的算子 `args` 里仍有 `text` 键（防「judge 不读但持有」，覆盖 A 类拆除验收）。
- `STATEMENT_INCOMPLETE:<op>:<file>:<missingMode>`：text 出句算子缺 `judgedBy`、`judgedBy` 指向不存在的算子、或所指 judge 不覆盖该句（方案① 下的新职责）。
- 首行：`statement passthrough <n> holds <n> incomplete <n>`。
- 注册时点（U-1 裁决①）：**S2 批起注册进 `check-all`，以 `--report` 运行**（可见、不阻断）；**S4 批转阻断**。这是 §12.2 的唯一例外，注释里必须写明理由：B 类降级需要可见性，不能等到 P4 才发现。

### 6.6 R4 的机器判据

- `VOCAB_NO_ANCHOR:<file>:<line>`：`skills/` 正文出现 `ValueBase`/`AcceptForm` 字面量且同行无「见 `operators.ts`」指针 → exit 1。
- 载体：「规范句 ↔ finding 码」对照表落在 `model-contract.md`「值域契约」小节；无表 → 记「缺载体」exit 1（不以人工通过代替，TC-029）。

### 6.7 新 finding 码总表（9 个，登记 `exitCodes.ts:35-37`）
`INPUT_TYPE_MISMATCH`、`INPUT_CONTRACT_UNRESOLVED`、`ACCEPTS_DOMAIN_MISMATCH`、`TYPE_BOUNDARY_OVER_BASELINE`、`WAIVER_ORPHAN`、`JUDGE_TEXT_PASSTHROUGH`、`JUDGE_HOLDS_TEXT`、`STATEMENT_INCOMPLETE`、`VOCAB_NO_ANCHOR`（TC-028 需同步检索这 9 个，见待决 7）。

### 6.8 门 11 口径扩（方案① 的必要条件）

- 现状：`sentence-audit` 只看 carrier 的 kind——句子全由 text 算子吐出即记 `logic-by-text`（`sentence-audit.mjs:53`），不读 `judgedBy`。
- 扩为：carrier 全为 text 时，若该 text 算子的 `judgedBy` 非空、每个 id 都存在于 `OPERATORS` 且 `kind === 'judge'`，该句记 `ok`；否则仍记 `logic-by-text`（红）。**多载体**（如 `seatDescription` 外层再包一条出句算子）时，任一载体成立即记 `ok`——外层包装句不改变「该句背后有判定」这一事实（S2 实测：`seatDescription` 句的载体是 `respondentBrief` / `statementTextSeatRole` / `seatDescription`）。
- 实现落点：`sentence-audit.mjs` 的 `judgedByJudge(op, ops)`，`judgeRow` 以 `content.some(judgedByJudge)` 判 `ok`。
- 依据：`judgedBy` 的类型注释本就是「逻辑承载者由哪些判定负责」（`operators.ts` 的 `OpSystemMeta.judgedBy`），方案① 把它从元数据升级为门 11 的判定输入。
- 同步项：`check-operator-system.mjs` 门 11 注释、PRD 门 11 表述、TC-041。

## 7 数据模型与迁移

### 7.1 rule 模型 `inputSchema`

```json
"inputSchema": { "edited": "boolean", "verifyCommand": "string", "verifyOutput": "string" }
```

- 只写 `AcceptForm`，不写 `nonEmpty` 等断言（`PRD:202`）；形态取**实际收到值的类型**（`verifyOutput` 实测为字符串，与 `nonEmpty` 的 `accepts: 'string'` 一致）。
- 前置：`inputSchema` 必须加入 `schema.ts:10` 允许键，否则 `schema.ts:481` 报 `UNKNOWN_KEY`。
- testcase 的 `input` 声明源就是它（A-05）；testcase 自己再写一份即 §6.2 的 `duplicate-schema`。

### 7.2 agent 模型

不改结构；`of` 读 `records.<id>.shape` 判存在，类型取 `accepts`。

### 7.3 批次

| 批 | 内容 | 出口 |
|---|---|---|
| M0 | 四个脚本加 `--root` 注入，且 `operator-audit.main()` 支持注入算子表（TC-035 靠它） | 四个脚本能指向副本；`operator-audit` 能换算子表 |
| M1 | `check-input-contract.mjs` + `findings.jsonl` 写方（`appendFindings` / `--run`） | 首行 `input-contract rule 29 / agent 254 / testcase 39 / points 322 / unresolved <n>` 可跑，记基线 |
| M2 | `accepts` × 48 L1；`exitCodes.ts` 登记 9 码 | `accepts` 违规 0；九码各可解析为 exit 1 |
| M3 | `ALLOWED_KEYS` + 5 个 rule 模型 `inputSchema` | rule `field` 29 处与 testcase 39 处全部解析（`unresolved 0`） |
| M4 | 两处运行时守卫 + try/catch | `INPUT_TYPE_MISMATCH` 夹具红转绿 |

## 8 运行时守卫

### 8.1 位置与判定

仅 `evalCond`（rule）与 `walk.ts:160`（agent）。`guardValue(v, spec.accepts, point, field)` 按 §6.1 判定，失败抛 `InputTypeError`（携带 finding 码）。

### 8.2 catch 落点与 finding 通道

- rule 侧：`evalCond` 内部对**每个分支调用**包 `try/catch`；捕获 `InputTypeError` → 该分支记 `false`，finding 追加到 `EvalCtx.findings`（新增上下文对象，`schema.ts:197` 的签名加可选第三参，保持 `judge()` 出口不变）；根节点与 `allOf` 的失败 → `judge()` 收到 findings 后返回 `'fail'` 并由调用方写入 `findings.jsonl`。
- agent 侧：`visit` 捕获 → 该观测点 `false` + finding 写同一通道。
- 出口：所有 findings 由产出门汇总写入 `findings.jsonl`；退出码由各门判据决定（§6、§9）。

### 8.3 失败面

`undefined`/`null`、数组混型、`NaN`、`record` 收到数组（TC-002～TC-005）。不校验 text 与组合算子。

## 9 豁免对账

### 9.1 `findings.jsonl`

```jsonl
{"gate":"operator-audit","code":"PRIMITIVE_ENTRY:eq","file":"src/docgen/models/shared/operators.ts","run":"r-20261202T202249"}
```

- 写入：各门 `appendFileSync` 追加；无 finding 的门也写 `{"gate":"…","code":null,"run":"…"}` 存活行；单进程顺序，无并发。
- 清空：`check-all` 开跑前删除；`run` 由 `check-all` 生成并透传 `--run`。
- 单门直跑：`check-waivers` 必须带 `--findings <path> --run <id>`，缺则失能 exit 1（TC-032）。

### 9.2 顺序与退出码

- `check-waivers` 排在所有产 finding 的门之后。
- 删两处打印后 `return 0`：`operator-audit.mjs:151`、`system-selfcheck.mjs:182`。
- 只打印不阻断的检查不算门（`PRD:262`）。

## 10 `statement` 通道拆除

### 10.1 三类处置

| 类 | 算子 | 处置 |
|---|---|---|
| A（3） | `permissionTier`、`banStatement`、`ruleTriggerStatement` | 留 `judge`；删 `args.text` 与 `render`；句面交段模板/`sayBy` |
| B（4） | `escalationStatement`、`ruleObligationStatement`、`sequenceStatement`、`seatRoleStatement` | **保留 `judge`**；`judge` 改判结构化参数（`modes`/`steps`/`markers`，全部 optional，使 `required=[]` 与 `permissionWrite`/`permissionCommand` 对齐）；删 `args.text` 与 `render`；句面由 text 出句算子 `statementText` 承担，`judgedBy` 指回各自 judge（门 11 因有 judge carrier 转绿） |
| C（1） | `globalRuleStatement` | `checksJson` 拆条件节点，走 `evalCond` + `allOf`；**S3 批顺带删 `args.text` 与 `statement`**（U-2 裁决①，否则结构轴停在 1） |

### 10.2 两条计数轴（分离，禁止混用）

| 轴 | 口径 | 8 → 目标 |
|---|---|---|
| 自述轴：`statement: true` 条数 | 字段计数 | 8 →（S2）4 →（S3）3 →（S4）0 |
| AST 轴：`JUDGE_TEXT_PASSTHROUGH` | `judge` 读 `a.text` | **4**（B 类）→（S2）**0** |
| 结构轴：`JUDGE_HOLDS_TEXT` | judge 的 `args` 含 `text` | **8** →（S2）4 →（S3）**3** →（S4）**0** |

- S4 验收必须三条同时满足：自述 0、AST 0、结构 0——否则「删字段即归零」的自证漏洞复现（上一轮 P1-13）。

### 10.3 降级后的门账

门 1 / 门 4 / 门 5 分母**不变**（48 / 192 / 48——B 类仍是 judge）；text 侧门 7/8/9 24→**28**（新增 4 条出句算子）；豁免 26 条不变（P4 删 `entry` 判据后一次归零）。

## 11 状态与转移

| 对象 | 状态 | 转移 | 可观察处 |
|---|---|---|---|
| `findings.jsonl` | 无 → 写入中 → 本轮完整 | 开跑删；各门追加；`run` 校验 | 文件存在 + 每门存活行 |
| 豁免条目 | 生效 → 过期 → 孤儿 → 删除 | `live()` 过期即红；`(code,file)` 不命中 → 孤儿 | `check-waivers` 退出码 |
| 语句算子 | 自述 → 已拆 → 字段删除 | S2/S3/S4 | 三条计数轴 |
| `inputSchema` | 缺失 → 已声明 → 已解析 | M2 | `unresolved` |

## 12 观测与回滚

- 每检查首行固定（§6）；结果写 `output/registry/{input-contract,type-boundary,statement}.json`。
- 产物零 diff：`docs/reports/baseline/output-hash.txt`（`path\thash`），每批 `Compare-Object`，非空回滚该批。
- **12.2 注册时点**：除 §6.5 的 `check-statement` 在 S2 即注册（`--report`）外，其余新检查在 M 批以 `--report` 或独立脚本运行，**不进 `check-all`**；P4 收口时统一切换为阻断（保证 S1 批允许红，TC-046）。

## 13 安全、权限与性能

- 只读仓库；注入只写 `tmp/`、`.session/tmp/`，不碰 `data/`。
- 单一来源：`ValueBase`/`AcceptForm` 只在 `operators.ts`（§6.6 有机器判据）。
- 性能：枚举 322 处 < 2s；全仓文本扫描 < 3s；守卫 O(1)。

## 14 测试

- **测什么**：R1–R6 的可观察结果；负例覆盖类型错、字段名错、悬空、超基线、孤儿豁免、二次求值、三类拆解；边界覆盖「只声明 scalar 拦不住 `'5'`」「S1 允许红但判据有效」「P4 先 S 后删 entry」。
- **为什么**：六条都是机器判据，失败必须被命令或退出码看见。
- 用例文件：`docs/superpowers/specs/2026-12-02-operator-input-type-contract-testcase.md`（51 条：正 14 / 负 25 / 边界 12）。

## 15 依赖与风险

| # | 风险 | 处置 |
|---|---|---|
| D-1 | 四脚本无 `--root`（M0 批补） | 用例已标「当前不可执行」 |
| D-2 | 9 个新码未登记 | M1 登记 |
| R-1 | 基线移动靶 | 只存计数，不存白名单 |
| R-2 | 拆 A 类动产物 | hash 逐字节比对 |
| R-3 | 清单残留假绿 | 删 + `run` 校验 + `--findings` 必填 |
| R-4 | 两轴口径混用 | §10.2 分离；S4 三轴同时为 0 |

## 16 假设

A-01 AST 基线 4（8 是自述口径）｜A-02 门账 48/192/48，text 侧 28（B 类仍为 judge，分母不变；44/176/44 为旧方案残留，2026-12-03 废弃）｜A-03 宿主 `check-statement.mjs`｜A-04 `inputSchema` 人工确认｜A-05 testcase 声明源｜A-06/A-07 G-1/G-2 不立判据｜A-08 「缺 accepts」归 `INPUT_CONTRACT_UNRESOLVED`｜A-09 `--root` 属本次范围｜A-10 R4 = `VOCAB_NO_ANCHOR` + 句↔码表（已升正文 §6.6）｜A-11 门永远红、定稿前出口只读数｜A-12 `undefined`/`null` 判 mismatch｜A-13 agent 分母 254/19，快照 393/18 单列。

## 17 待决（交用户）

1. A-01 AST 基线 4 是否采信并同步 PRD（S2 验收数字）。
2. A-02 五个分母是否写进 PRD。
3. A-03 宿主选 `check-statement.mjs` 是否认可。
4. A-11 两处口径由哪侧改（建议改 PRD §6.2 注释）。
5. A-12 `undefined`/`null` 处置是否按本 spec。
6. ~~TC-001 谓词加 `!compose`~~（已裁决，交 SDET 落字）。
7. ~~TC-028 检索码数 5 → 9~~（已裁决，交 SDET 落字）。
8. ~~TC-009 分母 649 → 255 + 快照 394 单列~~（已裁决，交 SDET 落字）。
9. ~~U-3 待定~~（**已裁决**，2026-12-03）：`type Json = unknown` 这类裸别名**计入** `--zero`。口径 = 「AST 解析别名链（②）为主 + 正则抓 `type X = unknown`（①）兜底」，裸别名的使用点与直接使用同等计数；不留白名单。PRD Q-9 已落字。
