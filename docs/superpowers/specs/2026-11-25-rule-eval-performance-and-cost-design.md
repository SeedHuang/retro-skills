# spec：rule-eval 性能与成本治理（窗口调度 / 逐窗记账 / 全局 4 槽）

> 状态：待评审（与同目录 testcase 同送审）
> 日期：2026-11-25｜来源 PRD：[20261125130630-rule-eval-performance-and-cost.md](file:///d:/Seed/retro-skills/docs/prd/20261125130630-rule-eval-performance-and-cost.md)
> 目标读者：rule-eval 维护者、下一轮执行者、审计席。
> 边界：不含命名与工程治理（见 [一致性与命名 spec](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-25-rule-eval-consistency-and-naming-design.md)）；不改判分语义、答案键与规则正文。
> 现状口径：本工作区 2026-11-25（含未提交改动）实测；证据轮次 `20261125114758`（基线）与 `20261125124607`（窗口化实测）。

术语（首次出现给中文解释）：

- **窗口**：一次派发、一次返回的一组会话；阻塞派发下窗口墙钟 = 该批最慢成员的耗时。
- **槽**：一个在飞会话的并发许可，`slot-acquire` 占、`slot-release` 释放，上限 4。
- **LPT**：Longest Processing Time first，按预计时长降序排队，长作业先占槽。
- **peak**：账本记录的同一时刻最大在飞数；报告据此判调度模式。
- **queued**：组窗时仍未派发的作业数，随 acquire/release 事件落账，供机检判断是否空转。
- **超时线**：单会话允许的最长耗时，= 作业清单估计上限 × 1.5。

## 1 背景与目标

### 1.1 背景

同一模型、同一规则、同样的 48 / 9 / 27 / 9 份证据，两轮整轮耗时差 5.2 分钟（848905ms → 533925ms），但四段相加几乎不变（753136ms → 736938ms）；差值来自四段重叠 203.0 秒，而非单段提速（PRD §1.1 表与结论段）。

成本侧两轮 `budget.json` 的 `spent` 均为 0，50 上限从未触发，无法回答「钱花在哪个窗口」（PRD §1.1 成本段）。

多 rule 并发时账本按 rule 各一份，每条 rule 各自允许 4 个在飞，全局可到 8（PRD §5.4 第 1 条）。

### 1.2 目标（可观察）

1. 窗口化派发可被账本与机检复核：`queued>0` 时窗口结束时刻在飞应达 4；四段不设阶段栅栏。
2. 每个窗口的积分能落到 `budget.json.entries`，收尾报告能区分「实测 / 估算 / 上限 / 未登记」。
3. 报告固定写明调度模式与性能归因，读者不会把并发争用读成退化。
4. 跨 rule 并发时，全局在飞峰值可被一条命令核对（>4 即失败）。
5. 质量项一项不减：48 / 9 / 27 / 9（PRD §2.3）。

## 2 范围与非目标

### 2.1 范围

| 优先级 | 需求 | 编号 |
|---|---|---|
| P0 | 窗口化派发与打满槽位（含组窗与补位） | FR-01 |
| P0 | 执行段按 4+4+1 派发 | FR-02 |
| P0 | 逐窗口积分记账 | FR-03 |
| P0 | 编排方上下文纪律 | FR-04 |
| P0 | 报告的性能与成本口径 | FR-05 |
| P0 | 状态与时长（SLOW 门） | FR-06 |
| P0 | 预算耗尽语义（只停派发、不拦收尾） | FR-07 |
| P0 | 会话超时口径（×1.5） | FR-08 |
| P1 | 多 rule 共享 4 槽的安全约束（方案 A） | FR-09 |
| P1 | 报告分列「模型速度 / 编排因子」 | FR-10 |

### 2.2 非目标

- 不实现跨 rule 共享单池调度器，也不建全局实时账本（PRD §5.4 末段 Q5 决议）。
- 不减少任何样本，不用 `--semantic` 替代 AI 对 o1–o6 的判定（PRD §2.3）。
- 不改判分器、答案键、规则正文与 SLOW 阈值数值（PRD §2.3、§6）。
- 不改历史报告结论；legacy 平铺报告目录只识别不迁移（PRD §6 落点注）。
- 不把 token 估算自动换算为积分（PRD FR-03）。

## 3 现状核对（设计前置）

「已实现」指代码可复跑；「仅正文」指只在 SKILL / PRD 里约定，无机器判据。

| 编号 | 需求 | 现状 | 依据锚 |
|---|---|---|---|
| E-01 | 4 槽上限与满槽拒绝 | 已实现 | [slots.mjs:8](file:///d:/Seed/retro-skills/scripts/lib/slots.mjs#L8) `export const SLOT_LIMIT = 4`；[slots.mjs:177](file:///d:/Seed/retro-skills/scripts/lib/slots.mjs#L177) `throw fail(3, 'SLOTS_FULL: 4 个槽位已满')` |
| E-02 | 超时线 ×1.5 | 已实现 | [slots.mjs:11](file:///d:/Seed/retro-skills/scripts/lib/slots.mjs#L11) `SESSION_EXPECTED_MS = { understanding: 315000, exec: 135000, replay: 67500, stability: 135000 }` |
| E-03 | 超时记偏差 | 已实现 | [slots.mjs:203](file:///d:/Seed/retro-skills/scripts/lib/slots.mjs#L203) `if (expectedMs && Number.isFinite(elapsedMs) && elapsedMs > expectedMs) {` |
| E-04 | 逐窗积分登记 | 已实现 | [rule-report.mjs:1299](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L1299) `export function addCredits({ root = REPO_ROOT, rule, sessionId, credits, estimated, now = new Date() }) {` |
| E-05 | 90% 告警只报一次 | 已实现 | [rule-report.mjs:1312](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L1312) `if (warnedAt === null && Math.round(spent * 100) >= Math.round(state.limit * 90)) {` |
| E-06 | 收尾不因超预算拒绝 | 已实现 | [rule-report.mjs:1330](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L1330) `export function budgetGate({ root = REPO_ROOT, rule }) {`（函数恒返回 `ok: true`） |
| E-07 | 派发侧预算门 | 已实现 | [rule-exec.mjs:2014](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L2014) `throw fail(2, 'BUDGET_EXCEEDED: 已用 ${budget.spent} ≥ 上限 ${budget.limit}，停止派发，按当前结果收尾')` |
| E-08 | SLOW 门双阈值 | 已实现 | [rule-report.mjs:1553](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L1553) `const slow = roundMs != null && ((p >= 4 && roundMs >= 600000)`（同行为 `p <= 3 && roundMs >= 780000` 分支） |
| E-09 | SLOW 状态输出 | 已实现 | [rule-report.mjs:1369](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L1369) `if (slow === true) return { status: 'INCOMPLETE（SLOW）' }` |
| E-10 | 调度模式行 | 已实现 | [rule-report.mjs:473](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L473) `// FR-05.1 调度模式：peak≥2 视为窗口化（四段有重叠），peak=1 为串行；缺 peak 写未度量`；[report-template.md:14](file:///d:/Seed/retro-skills/skills/rule-eval/assets/report-template.md#L14) `> 调度模式：{{schedulingMode}}` |
| E-11 | 两因子性能归因 | 已实现 | [rule-report.mjs:232](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L232) `> 性能归因：模型速度（${speed.join(' / ')}）/ 编排因子（${org}）` |
| E-12 | 积分三分行 | 已实现 | [rule-report.mjs:269](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L269) `实测 ${creditsSum(false)} / 估算 ${creditsSum(true)} / 上限 ${budget.limit}` |
| E-13 | 全局 4 槽机检入口 | 已实现 | [rule-exec.mjs:2257](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L2257) `if (sub === 'verify-scheduling') return flags.rules ? runVerifyGlobalScheduling(flags) : runVerifyScheduling(flags)` |
| E-14 | 跨账本合并与全局峰值 | 已实现 | [rule-exec.mjs:2141](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L2141) `if (inFlight > SLOT_LIMIT) violations.push(`OVER_ISSUE_GLOBAL ...`）` |
| E-15 | 全局约束落文 | 已实现 | [SKILL.md:109](file:///d:/Seed/retro-skills/skills/rule-eval/SKILL.md#L109) `同一时刻跨 rule 总在飞仍须 ≤4` |
| E-16 | 执行段 4+4+1 | 仅正文 | [PRD:99](file:///d:/Seed/retro-skills/docs/prd/20261125130630-rule-eval-performance-and-cost.md#L99) `9 个执行会话按 4+4+1 派发，不采用 3+3+3` |
| E-17 | 编排方上下文纪律 | 仅正文 | [PRD:110](file:///d:/Seed/retro-skills/docs/prd/20261125130630-rule-eval-performance-and-cost.md#L110) `### FR-04 编排方上下文纪律` |
| D-01 | 机检要求按窗口聚合 | **缺口** | [PRD:154](file:///d:/Seed/retro-skills/docs/prd/20261125130630-rule-eval-performance-and-cost.md#L154) `机检须按窗口聚合，不得直接判 IDLE_SPIN`；实现在 [rule-exec.mjs:2079](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L2079) 逐条判 `inFlight !== SLOT_LIMIT` |
| D-02 | 命令表与失败补步表 | **缺口** | [SKILL.md:109](file:///d:/Seed/retro-skills/skills/rule-eval/SKILL.md#L109) 已写 `--rules`，但命令表 [SKILL.md:137](file:///d:/Seed/retro-skills/skills/rule-eval/SKILL.md#L137) 只列 `--rule`，失败补步表无 `OVER_ISSUE_GLOBAL` |
| D-03 | 全局校验边界用例 | **缺口** | 现有仅 1 条用例（[rule-exec.test.mjs:2526](file:///d:/Seed/retro-skills/scripts/rule-exec.test.mjs#L2526)），未覆盖单 rule、缺账本、`at` 非法 |
| D-04 | `peak=0` 的 SLOW 口径 | **缺口** | 报告把 0 判成「未度量（本轮无占槽事件）」（[rule-report.mjs:481](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L481)），SLOW 却按 `p=0` 走 780000ms（[rule-report.mjs:1552](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L1552) `const p = peak ?? 4`）——与 [SKILL.md:80](file:///d:/Seed/retro-skills/skills/rule-eval/SKILL.md#L80) 的「peak≥4 或峰值不可算」口径不一致（不可算应走 600000ms） |
| D-05 | `--rule` 与 `--rules` 同给 | **缺口** | 入口按 `flags.rules` 优先（[rule-exec.mjs:2257](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L2257)），`--rule` 被静默忽略，无报错 |

**结论**：FR-01/03/04/05/06/07/08/10 与 FR-09 的安全约束已落地；设计轮剩余差额为 D-01（判据口径）、D-02（文档对齐）、D-03（边界用例）、D-04（peak=0 口径）、D-05（参数互斥）。FR-02 保持正文约定，不新增专项机检；FR-04 无机器判据，验收记 na（人工复核）。

## 4 输入与输出

| 类别 | 名称 | 形态 | 依据锚 |
|---|---|---|---|
| 输入 | 作业清单 | 24 会话 / 93 作答项（U3、E9、T3、P9） | [SKILL.md:111](file:///d:/Seed/retro-skills/skills/rule-eval/SKILL.md#L111) `### 作业清单（24 会话 / 93 作答项）` |
| 输入 | 槽位命令 | `slot-acquire` / `slot-release`，必填 `--rule --model --session-id --kind` | [SKILL.md:135](file:///d:/Seed/retro-skills/skills/rule-eval/SKILL.md#L135) 命令表行 |
| 输入 | 积分登记 | `rule-report --add-credits --rule --model --session-id --credits [--estimated]` | [SKILL.md:158](file:///d:/Seed/retro-skills/skills/rule-eval/SKILL.md#L158) 命令表行 |
| 中间产物 | 调度账本 | `<rule>/execution/scheduling.json`：`{limit, active[], peak, events[]}` | [SKILL.md:139](file:///d:/Seed/retro-skills/skills/rule-eval/SKILL.md#L139) `账本：<rule>/execution/scheduling.json` |
| 中间产物 | 预算账本 | 本轮目录 `budget.json`：`limit / spent / warnedAt / entries[]` | [rule-report.mjs:1316](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L1316) `writeJsonFile(budgetFile, { ...state, spent, warnedAt, entries: [...] })` |
| 输出 | 报告固定行 | 调度模式 / 性能归因 / 积分三分行 / 证据软点 | [report-template.md:14](file:///d:/Seed/retro-skills/skills/rule-eval/assets/report-template.md#L14)、[:16](file:///d:/Seed/retro-skills/skills/rule-eval/assets/report-template.md#L16)、[:20](file:///d:/Seed/retro-skills/skills/rule-eval/assets/report-template.md#L20) |
| 输出 | 校验退出码 | 单 rule / 全局：0 通过，1 有缺陷，2 前置错误 | [rule-exec.mjs:2092](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L2092) `if (violations.length) {`；[:2149](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L2149) 同构 |

## 5 状态与转移

### 5.1 轮状态

`fresh` / `legacy-no-marker` → `active`（`--init`）→ `finished`（`--finish`）或 `abandoned`（`--abandon`）；收尾后可 `--reopen` 回到 `active`（不重置 attempt）。依据：[SKILL.md:47](file:///d:/Seed/retro-skills/skills/rule-eval/SKILL.md#L47) 状态分流；[SKILL.md:61](file:///d:/Seed/retro-skills/skills/rule-eval/SKILL.md#L61) `已收尾轮要重开用 --reopen`。

未开工、已收尾、已放弃时，`slot-acquire` / `slot-release` 等一律 exit 2（[SKILL.md:61](file:///d:/Seed/retro-skills/skills/rule-eval/SKILL.md#L61)）。

### 5.2 槽状态

`free` →（acquire）→ `acquired` →（release）→ `free`；超时未释放由 prune 落 `stale-release`；满槽申请落 `reject` 且不改 `active` / `peak`。依据：[slots.mjs:139](file:///d:/Seed/retro-skills/scripts/lib/slots.mjs#L139) `pruneInPlace`；[slots.mjs:174](file:///d:/Seed/retro-skills/scripts/lib/slots.mjs#L174) `if (state.active.length >= SLOT_LIMIT) {`。

同一 `(sessionId, kind)` 未释放再占 → exit 2 `SESSION_ACTIVE`；同对象本轮第 3 次占槽 → exit 2 `REDISPATCH_LIMIT`（[slots.mjs:172](file:///d:/Seed/retro-skills/scripts/lib/slots.mjs#L172)）。

### 5.3 预算状态

预算默认 50 只是建议值：`--budget <n>` 覆盖、`--no-budget` 关闭，不阻断收尾（[SKILL.md:157](file:///d:/Seed/retro-skills/skills/rule-eval/SKILL.md#L157)）。

`disabled`（`--no-budget`）→ 无账本；启用后 `spent` 单调累加；首次跨 90% 写 `warnedAt` 并输出一次 `BUDGET_WARN`；`spent ≥ limit` 时派发侧 exit 2，收尾侧放行并标 `INCOMPLETE` + `BUDGET_EXCEEDED`。依据：[rule-report.mjs:1312](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L1312)、[rule-exec.mjs:2014](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L2014)、[rule-report.mjs:1330](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L1330)。

`--finish` 之后不可补记（[rule-report.mjs:1303](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L1303) `if (ptr.finishedAt) throw failReport(2, '本轮已收尾：先跑 --init 开新轮')`）。

### 5.4 校验状态

单 rule：`OK events=N sessions=M peak=P` 或 `FAIL <缺陷>` + `N 项缺陷`；全局：`OK rules=N events=M peak=P` 或含 `OVER_ISSUE_GLOBAL` 的失败清单。依据：[rule-exec.mjs:2097](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L2097) `console.log(`OK events=${events.length} sessions=${sessions} peak=${peak}`)`；[rule-exec.mjs:2154](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L2154) `console.log(`OK rules=${rules.length} events=${merged.length} peak=${peak}`)`。

## 6 功能设计

### 6.1 窗口与组窗（FR-01、FR-02）

- 容量 `min(4, 就绪队列长度)`；按预计时长降序、同长归组；窗口内尽量覆盖 ≥2 个 kind；不设阶段栅栏（PRD §3 组窗规则、FR-01 处理规则）。
- 一次窗口的派发是**一段连续 acquire**：中间不得插入 release；`queued` 随后续事件落账（[SKILL.md:135](file:///d:/Seed/retro-skills/skills/rule-eval/SKILL.md#L135)）。
- 补位：任一 release 且 `queued>0`，下一事件必须是 acquire 或 reject（允许 `stale-release` 穿插）；否则判 `IDLE_SPIN`（[rule-exec.mjs:2085](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L2085) `未立即补位`）。
- 执行段 9 个会话按 4+4+1 派发（PRD FR-02）；该形态由 `queued>0 ⇒ 窗口末在飞=4` 间接复核，不新增专项工具。
- **窗口段聚合判据（D-01 修正）**：把「中间无 release/stale-release 的连续 acquire（可含 reject）」视为一个窗口段；段内出现过 `queued>0` 时，**段内最大 `inFlight` 必须等于 4**，否则记 1 条 `IDLE_SPIN`。口径写死如下：
  1. `inFlight` 逐事件累计：acquire +1，release / stale-release −1；reject 不改变 `inFlight`。
  2. 「段内最大 `inFlight`」= 段内每条事件处理后的值取最大；段尾即事件流末尾时，同法取最后一个值。
  3. `reject` 不改变 `inFlight`，也不单独判定：既有用例 [rule-exec.test.mjs:2661](file:///d:/Seed/retro-skills/scripts/rule-exec.test.mjs#L2661) 允许 reject 出现在 `inFlight<4` 且整轮判 OK，故不设逐条 reject 检查；判定只看「段内最大 `inFlight`」。反例（段内后来补到 4、reject 在 <4）同样不判，由 TC-WIN-13 锁定。
  4. 单条 acquire 不得单独判空转；既有「release(queued>0) 后必须紧跟 acquire 或 reject」的补位判据保持不变。
  5. 降级轮（平台连续 2 次拒绝，在飞上限降为 3，[SKILL.md:107](file:///d:/Seed/retro-skills/skills/rule-eval/SKILL.md#L107)）**不传 `--queued`**；否则「最大 inFlight=3」必然被误判为空转。

### 6.2 逐窗记账（FR-03）

窗口落账完成后调用 `--add-credits`，`sessionId` 传窗口标识；`entries` 保留 `{credits, sessionId, estimated, at}`（[rule-report.mjs:1320](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L1320)）。不得由 token 估算自动换算积分（PRD FR-03）；未登记时报告写「未登记用量」（[rule-report.mjs:269](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L269)）。

### 6.3 编排方上下文纪律（FR-04）

不整读大文件、同批独立操作一次发出、大文件读摘要外包给子代理（PRD FR-04）。该条无机器判据，靠报告与过程账复核。

### 6.4 报告口径（FR-05、FR-06、FR-10）

- 调度模式按 `roundGates.peak`：≥2 窗口化、=1 串行、缺 peak 未度量（[rule-report.mjs:475](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L475)）。
- SLOW：`peak≥4` 用 600000ms、`peak≤3` 用 780000ms。**有效 peak 只认正整数**；`peak` 缺失或为 0（账本存在但无占槽事件）都算「峰值不可算」，按 4 处理（[rule-report.mjs:1552](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L1552) 现为 `const p = peak ?? 4`，未覆盖 0——D-04）。
- 性能归因：模型速度 = 各 kind 平均单会话耗时 ÷ 超时线；编排因子 = 会话秒 ÷ (4×整轮) + peak（[rule-report.mjs:195](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L195)）。
- 跨调度模式只比整轮墙钟；p50 / p99 只在同模式下比较（PRD FR-05 第 2 条）。这是阅读规则，不做机检。

### 6.5 预算与超时（FR-07、FR-08）

- 派发侧：`spent ≥ limit` → exit 2，不动账本（[rule-exec.mjs:2014](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L2014)）。
- 收尾侧：放行，报告 `INCOMPLETE` + `BUDGET_EXCEEDED`，积分行注明「已超上限」（[rule-report.mjs:269](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L269)）。
- 超时线固定 ×1.5：U 315000 / E 135000 / P 67500 / T 135000 ms；`slot-release` 超线记 `session-timeout` 偏差并进报告观察项（[slots.mjs:11](file:///d:/Seed/retro-skills/scripts/lib/slots.mjs#L11)、[rule-report.mjs:471](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L471)）。

### 6.6 多 rule 全局 4 槽（FR-09，Q5 方案 A）

- 实时约束：每条 rule 的 `limit=4` 只是单 rule 上限，跨 rule 同一时刻总在飞 ≤4，由编排方在全局层分配（[SKILL.md:109](file:///d:/Seed/retro-skills/skills/rule-eval/SKILL.md#L109)）。
- 事后核对：`verify-scheduling --rules a,b --root <root>` 合并各 rule 的 `events`，按 `at` 升序（同刻 release 先），任一时刻 `inFlight>4` 判 `OVER_ISSUE_GLOBAL`（[rule-exec.mjs:2126](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L2126)、[:2141](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L2141)）。
- 全局键 = `rule|sessionId|kind`，同一 `sessionId` 出现在不同 rule 属合法（[rule-exec.mjs:2136](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L2136)）。
- 前置错误：`--rules` 少于 2 条 → exit 2（[rule-exec.mjs:2107](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L2107)）；任一 rule 缺账本或账本不可解析 → exit 2；事件 `at` 非法 → exit 2（[rule-exec.mjs:2123](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L2123)）。
- 参数互斥：`--rules` 与 `--rule` 同给 → exit 2，不读取账本（现码静默让 `--rules` 优先，D-05）。
- 不落盘：全局校验只读账本、不产生部分通过结果，退出码即全部结论。
- 不做：全局单池、全局实时账本、跨 rule 预算合并（PRD §5.4 Q5 决议）。

### 6.7 剩余差额的落地形态

| 差额 | 落地 | 完成形态 |
|---|---|---|
| D-01 | 改 `runVerifyScheduling` 的 acquire 判据为「按窗口段聚合、段内最大 inFlight=4」 | 新增正反与边界用例（见 AC-01、AC-02）；既有 4 条 `verify-scheduling` + 1 条 `--queued` 用例不改语义 |
| D-02 | SKILL 命令表 `verify-scheduling` 行补 `--rules`；失败补步表补 `OVER_ISSUE_GLOBAL` 行；降级轮不传 `--queued` 写入协议 | 表格列数不变；`npm run check` 的 ④ 段通过 |
| D-03 | 补全局校验前置错误用例 | 单 rule / 缺账本 / `at` 非法 / 参数互斥四类均 exit 2 |
| D-04 | `roundGates` 的 peak 回落改为「正整数才认，0 与缺失按 4」 | peak=0 且 600000ms → `INCOMPLETE（SLOW）`；报告文案仍为「未度量」 |
| D-05 | `runVerifyGlobalScheduling` 入口加 `--rule` 与 `--rules` 互斥守卫 | 同给 exit 2，stderr 含「互斥」，stdout 无 `OK`/`FAIL` |

## 7 失败面与边界

| 场景 | 期望行为 | 依据/备注 |
|---|---|---|
| 窗口内从 0 连续占 4 槽、每次 `queued>0` | 不判空转 | D-01 修正后成立；修前会误报 3 条 |
| 窗口只占 2 槽就转 release、`queued>0` | 判 `IDLE_SPIN` | 段内最大 inFlight=2 |
| 段内 reject 出现在 `inFlight<4`，随后继续 acquire 至 4 | 不判（只看段内最大 `inFlight`） | 既有用例 [rule-exec.test.mjs:2661](file:///d:/Seed/retro-skills/scripts/rule-exec.test.mjs#L2661) 依赖此行为；TC-WIN-13 |
| 满 4 后 reject（`queued>0`） | 不额外判（段内最大 `inFlight`=4） | 同上 |
| release 带 `queued>0`，下一事件是 release | 判 `IDLE_SPIN` | [rule-exec.mjs:2085](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L2085) |
| 满槽申请 | 落 `reject`、不改 `active`/`peak`、exit 3 | [slots.mjs:175](file:///d:/Seed/retro-skills/scripts/lib/slots.mjs#L175) |
| 账本坏 JSON / 结构不合规 | exit 2，不静默降级 | [slots.mjs:53](file:///d:/Seed/retro-skills/scripts/lib/slots.mjs#L53)、[:62](file:///d:/Seed/retro-skills/scripts/lib/slots.mjs#L62) |
| 调度锁被占且未过期 | 重试 3 次后 exit 2 | [slots.mjs:92](file:///d:/Seed/retro-skills/scripts/lib/slots.mjs#L92) |
| 锁目录陈旧（>30s） | 清理后重试一次 | [slots.mjs:15](file:///d:/Seed/retro-skills/scripts/lib/slots.mjs#L15) `const LOCK_STALE_MS = 30_000` |
| 全局校验缺任一 rule 账本 | exit 2，整体不通过 | [rule-exec.mjs:2112](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L2112) `无调度账本：${file}` |
| 全局校验事件 `at` 非法 | exit 2 | [rule-exec.mjs:2123](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L2123) |
| 同一 `sessionId` 跨 rule | 合法，不判重复 | 全局键含 `rule`（[:2136](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L2136)） |
| peak 缺失（无占槽事件） | 报告「未度量」；SLOW 按 peak=4 判 | [rule-report.mjs:481](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L481)、[:1552](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L1552) |
| 账本存在但 `peak:0` / events 空 | 报告「未度量（本轮无占槽事件）」；SLOW 同样按 4 判 | D-04；现码按 0 走 780000 |
| `--rules` 与 `--rule` 同给 | exit 2，不读账本 | D-05 |
| 降级轮（3 槽） | 不传 `--queued`；报告按 peak≤3 的 780000 阈值 | [SKILL.md:107](file:///d:/Seed/retro-skills/skills/rule-eval/SKILL.md#L107) |
| 降级轮误传 `--queued` | 判 `IDLE_SPIN`（**不自动豁免**）；账本无降级字段，只能由人对照偏差账解释 | 已知限制，见 R-07 |
| 全局校验通过或失败 | 不落盘、不产生部分通过结果 | 退出码即结论 |
| 预算零用量 | 不阻断收尾；积分行「未登记用量」 | [rule-report.mjs:1339](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L1339) |
| `--finish` 后补记积分 | exit 2 | [rule-report.mjs:1303](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L1303) |
| 历史账本事件缺 `roundId` | 单 rule 校验不受影响（按 `sessionId|kind` 配对） | [rule-exec.mjs:2064](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L2064) |

## 8 验收判据（可观察）

| 编号 | 判据 | 验证方式 |
|---|---|---|
| AC-01 | 从空账本连续 acquire 4 个、每个 `--queued 20`，单 rule 校验 exit 0 且 `peak=4` | `node --test scripts/rule-exec.test.mjs` 新用例 |
| AC-02 | 同一窗口只 acquire 2 个（release 不带 `queued`）后 release、`queued=20`，校验 exit 1 且 stdout 含 `IDLE_SPIN` | `node --test scripts/rule-exec.test.mjs` 新用例 |
| AC-03 | 既有 4 条 `verify-scheduling` 用例（[rule-exec.test.mjs:2526](file:///d:/Seed/retro-skills/scripts/rule-exec.test.mjs#L2526) 的 `--rules`、[:2621](file:///d:/Seed/retro-skills/scripts/rule-exec.test.mjs#L2621)、[:2641](file:///d:/Seed/retro-skills/scripts/rule-exec.test.mjs#L2641)、[:2661](file:///d:/Seed/retro-skills/scripts/rule-exec.test.mjs#L2661)）与 1 条 `--queued` 用例（[:2611](file:///d:/Seed/retro-skills/scripts/rule-exec.test.mjs#L2611)）仍符合原断言 | `node --test scripts/rule-exec.test.mjs` |
| AC-04 | `--rules` 只给 1 条 rule → exit 2，stderr 含「至少给 2 条 rule」 | 新用例 |
| AC-05 | 两条 rule 中任一条缺账本 → exit 2，含「无调度账本」 | 新用例 |
| AC-06 | 事件 `at` 为非法字符串 → exit 2，含「账本事件 at 非法」 | 新用例 |
| AC-07 | 跨 rule 全局在飞 6 → exit 1 且含 `OVER_ISSUE_GLOBAL`；分时执行 ≤4 → exit 0 且 `OK rules=2` | 既有用例 [rule-exec.test.mjs:2526](file:///d:/Seed/retro-skills/scripts/rule-exec.test.mjs#L2526) |
| AC-08 | SKILL 命令表 `verify-scheduling` 行含 `--rules`；失败补步表含 `OVER_ISSUE_GLOBAL` 行，第二列回退动作可执行（示例：降低跨 rule 在飞数后重跑 `verify-scheduling --rules`，并按已落账证据收尾）；「4 槽上限与降级线」节（[SKILL.md:104](file:///d:/Seed/retro-skills/skills/rule-eval/SKILL.md#L104)）写明降级轮不传 `--queued` | `grep` 三处（命令表 / 失败补步表 / 降级线节）+ `npm run check` ④ 段 |
| AC-09 | 报告含 `调度模式：`、`性能归因：模型速度（`、`编排因子（` | `rule-report.test.mjs` 断言（已有） |
| AC-10 | 收尾时 `spent≥limit`：`--finish` exit 0，报告 `INCOMPLETE` 且含 `BUDGET_EXCEEDED` | `rule-report.test.mjs` 预算用例（已有） |
| AC-11 | `slot-acquire` 在超预算时 exit 2 且含 `BUDGET_EXCEEDED` | `rule-exec.test.mjs` 既有预算用例 |
| AC-12 | 全量 `npm run check` 通过（`# fail 0`、末行 `check 全部通过`） | `npm run check` |
| AC-13 | 账本 `peak:0`、`events:[]` 且整轮 600000ms → 报告「未度量（本轮无占槽事件）」且状态 `INCOMPLETE（SLOW）` | `rule-report.test.mjs` 新用例 |
| AC-14 | `verify-scheduling --rules a,b --rule a` → exit 2，stderr 含「互斥」，stdout 无 `OK`/`FAIL` | `rule-exec.test.mjs` 新用例 |

## 9 依赖与风险

**依赖**

- PRD Q1–Q5 均已定（[PRD:204](file:///d:/Seed/retro-skills/docs/prd/20261125130630-rule-eval-performance-and-cost.md#L204) 起）。
- 现有账本格式与 5 条 `verify-scheduling` 用例（[rule-exec.test.mjs:2610](file:///d:/Seed/retro-skills/scripts/rule-exec.test.mjs#L2610) 起）。
- `npm run check`（[package.json:5](file:///d:/Seed/retro-skills/package.json#L5) `"check": "node scripts/check-all.mjs"`）。

**风险**

- R-01 窗口聚合判据可能放过「只占 1 槽就停」的真空转；用 AC-02 反向锁定，且 release 侧的补位判据保持不变。
- R-02 文档再次漂移：命令表与失败表靠 AC-08 与 ④ 段表格检查固定，不再靠人读。
- R-03 全局校验依赖各 rule 事件时间戳可比；现有事件统一 `toISOString()`（[slots.mjs:117](file:///d:/Seed/retro-skills/scripts/lib/slots.mjs#L117) `at: at.toISOString()`），非法值拒绝，带时区偏移的合法字符串仍可能误序——保留为已知风险。
- R-04 全局校验只能事后核对，不能实时阻断超发；实时约束仍靠编排方（Q5 方案 A 的明确取舍）。
- R-05 工作区尚有未提交改动；执行轮开工前需确认基线，避免把本轮差额与其他改动混在一起。
- R-06 锁陈旧判据依赖目录 `mtimeMs`（[slots.mjs:82](file:///d:/Seed/retro-skills/scripts/lib/slots.mjs#L82)）；Windows 下 `utimesSync` 对目录是否生效需在用例中实跑确认，未确认前该用例标边界而非必过。
- R-07 账本 `limit` 恒为 4、无降级字段（[SKILL.md:107](file:///d:/Seed/retro-skills/skills/rule-eval/SKILL.md#L107)）；降级轮若误传 `--queued`，会被判 `IDLE_SPIN` 且无法从账本区分「已降级」与「真不自洽」。取舍：不自动豁免（豁免会让真正的 3 槽空转漏检），由人对照 `concurrency-downgraded` 偏差解释。

## 10 假设

- A-01 一个窗口的派发是连续 acquire，中间不穿插 release；`queued` 表示该窗口仍有待派发作业，不要求精确等于窗口剩余数（[SKILL.md:135](file:///d:/Seed/retro-skills/skills/rule-eval/SKILL.md#L135)）。
- A-02 全局实时 ≤4 由编排方保证；本设计交付的是事后机检与文档约束，不交付运行时调度器（PRD §5.4 Q5 决议）。
- A-03 不迁移历史调度账本；legacy 账本按现有字段读取，缺 `roundId` 不影响单 rule 校验。
- A-04 「跨调度模式只比整轮墙钟」是阅读规则，不做机器校验。
- A-05 本轮只产出 spec / testcase / plan 三份文档，不改业务代码；D-01/D-04/D-05 的代码修改留到执行轮。
- A-06 降级轮（3 槽）由编排方自行停止传 `--queued`；账本 `limit` 恒为 4、不记降级值，`concurrency-downgraded` 只是人记偏差（[SKILL.md:107](file:///d:/Seed/retro-skills/skills/rule-eval/SKILL.md#L107)），无机器字段可读。
- A-07 全局校验只依赖各 rule 账本，不读 `eval-run.json`；因此可对已收尾的历史轮复核。
