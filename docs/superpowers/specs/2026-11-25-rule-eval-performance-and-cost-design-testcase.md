# rule-eval 性能与成本治理：测试设计（testcase）

> 对象：[2026-11-25-rule-eval-performance-and-cost-design.md](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design.md)（下称 spec）。
> 适用范围：`d:/Seed/retro-skills`，2026-11-25 工作区（含未提交改动）；只做测试设计，不改 spec、不改业务代码、不跑命令、不 commit。
> 回答目标：spec 的 AC-01～AC-12 与 D-01/D-02/D-03、以及 §7 失败面，是否都有「命令可执行、输出可观察、判据可机检」的用例；已实现项是否有回归锁定。

## 1 覆盖表

| 用例ID | 类型（正例/负例/边界） | 覆盖对象（FR-xx / AC-xx / D-0x） | 一句话说明 |
|---|---|---|---|
| TC-WIN-01 | 正例 | AC-01 / D-01 / FR-01 | 空账本连续 acquire 4 个且每个 queued=20，单 rule 校验 exit 0 且 peak=4 |
| TC-WIN-02 | 负例 | AC-02 / D-01 | 同一窗口只 acquire 2 个后 release，判 IDLE_SPIN |
| TC-WIN-03 | 边界 | D-01 / R-01 | 窗口只占 1 槽就停且 queued>0，判 IDLE_SPIN |
| TC-WIN-04 | 正例 | AC-01 / D-01 / §7 | 满 4 后 reject（queued>0），段内最大 inFlight=4，exit 0 |
| TC-WIN-05 | 边界 | D-01 / FR-01 | stale-release 断开窗口，段内最大 inFlight=3 仍判 IDLE_SPIN |
| TC-WIN-06 | 正例 | AC-01 / AC-03 | acquire 事件缺 queued 时不误报 IDLE_SPIN |
| TC-WIN-07 | 负例 | §7 / D-01 | release 带 queued>0 且下一事件仍是 release，判未补位 |
| TC-WIN-08 | 正例 | §7 / AC-03 | release→stale-release→acquire 补位不判空转 |
| TC-WIN-09 | 边界 | D-01 / FR-01 | release 后补 1 个进入新窗口，段内最大 inFlight=4 |
| TC-WIN-10 | 正例 | AC-03 / FR-01 | 既有「4 占槽 + 第 5 个 reject + 补位」清单仍 exit 0 |
| TC-WIN-11 | 负例 | D-01 / §7 | 段内 reject 出现在 inFlight=2 → exit 1 且 IDLE_SPIN 恰 1 条 |
| TC-WIN-12 | 边界 | D-01 / §7 / R-07 | 模拟 3 槽降级轮误传 queued → exit 1（已知限制，不自动豁免） |
| TC-WIN-13 | 边界 | D-01 / §7 | 段内 reject 在 inFlight=2 后补到 4 → exit 0（reject 不单独判） |
| TC-GLB-01 | 负例 | AC-04 / D-03 | `--rules` 只给 1 条 rule → exit 2 |
| TC-GLB-02 | 边界 | AC-04 / D-03 | `--rules a,a` 去重后只剩 1 条 → exit 2 |
| TC-GLB-03 | 负例 | AC-05 / D-03 | 两条 rule 中任一条缺账本 → exit 2 |
| TC-GLB-04 | 负例 | AC-05 / §7 | 账本坏 JSON → exit 2，不静默降级 |
| TC-GLB-05 | 负例 | AC-06 / D-03 | 事件 `at` 为非法字符串 → exit 2 |
| TC-GLB-06 | 负例 | AC-06 / D-03 | 事件缺 `at` → exit 2 |
| TC-GLB-07 | 正例 | AC-07 / FR-09 | 跨 rule 全局在飞 6 → exit 1 且含 OVER_ISSUE_GLOBAL |
| TC-GLB-08 | 正例 | AC-07 / FR-09 | 分时执行 ≤4 → exit 0 且 `OK rules=2` |
| TC-GLB-09 | 边界 | AC-07 / FR-09 | 全局峰值恰 4 通过、5 失败（阈值两侧） |
| TC-GLB-10 | 边界 | FR-09 | 同一时刻 release+acquire 先释放，4 并发不误判 |
| TC-GLB-11 | 正例 | §7 / FR-09 | 同一 sessionId 跨 rule 合法，不判重复 |
| TC-GLB-12 | 负例 | §7 / FR-09 | 全局有未闭合 acquire → exit 1 UNCLOSED |
| TC-GLB-13 | 边界 | AC-04 / FR-09 | `--rules "a, b"` 与 `"a,,b"` 均按 2 条 rule 处理 |
| TC-GLB-14 | 负例 | AC-14 / D-05 | `--rules` 与 `--rule` 同给 → exit 2 且含「互斥」 |
| TC-DOC-01 | 正例 | AC-08 / D-02 | SKILL 命令表 verify-scheduling 行含 `--rules` |
| TC-DOC-02 | 正例 | AC-08 / D-02 | 失败补步表含 `OVER_ISSUE_GLOBAL` 行 |
| TC-DOC-03 | 边界 | AC-08 / D-02 | 两张表列数不变（check-all ④ 通过） |
| TC-DOC-04 | 边界 | AC-08 / D-02 | 新增补步行仍为两列，回退动作至少含 `verify-scheduling` |
| TC-DOC-05 | 正例 | AC-08 / D-02 | SKILL 协议写明降级轮不传 `--queued`（grep 第三处） |
| TC-RPT-01 | 正例 | AC-09 / FR-05 | peak=4 → 报告「窗口化（peak 4）」 |
| TC-RPT-02 | 边界 | AC-09 / FR-05 | peak=2 → 窗口化（≥2 的边界） |
| TC-RPT-03 | 边界 | AC-09 / FR-05 | peak=1 → 串行 |
| TC-RPT-04 | 边界 | §7 / FR-05 | 缺 scheduling.json → 报告「未度量」且 SLOW 按 peak=4 |
| TC-RPT-05 | 边界 | AC-13 / D-04 / §7 | 账本 peak=0/events 空 → 「本轮无占槽事件」且 600000ms 判 SLOW |
| TC-RPT-06 | 正例 | AC-09 / FR-10 | 性能归因行含模型速度与编排因子两段 |
| TC-RPT-07 | 正例 | FR-06 / AC-09 | 4 并发 10 min → INCOMPLETE（SLOW） |
| TC-RPT-08 | 边界 | FR-06 | 3 并发 12 min 不 SLOW，且写「3 并发，10–13 min」 |
| TC-BUD-01 | 正例 | FR-03 | `--add-credits` 的 entries 保留 credits/sessionId/estimated/at |
| TC-BUD-02 | 边界 | FR-03 / E-05 | 首次跨 90% 写 warnedAt 且只告警一次 |
| TC-BUD-03 | 正例 | AC-10 / FR-07 | spent≥limit 时 finish exit 0，报告 INCOMPLETE + BUDGET_EXCEEDED |
| TC-BUD-04 | 正例 | AC-11 / FR-07 | slot-acquire 超预算 exit 2 且不动账本 |
| TC-BUD-05 | 边界 | §7 / FR-07 | 预算零用量不阻断收尾，报告「未登记用量」 |
| TC-BUD-06 | 负例 | §7 / FR-07 | `--finish` 后补记积分 exit 2 |
| TC-BUD-07 | 边界 | AC-11 | spent=49.9 放行、spent=50 拦截 |
| TC-BUD-08 | 负例 | FR-07 | `--no-budget` 轮补记积分 exit 2 BUDGET_DISABLED |
| TC-BUD-09 | 正例 | FR-03 / FR-05 | 报告积分行分列「实测 / 估算 / 上限」 |
| TC-SLOT-01 | 边界 | E-01 / §7 | 满 4 后第 5 个 exit 3，落 reject 且 active/peak 不变 |
| TC-SLOT-02 | 负例 | §5.2 | 同 (sessionId,kind) 未 release 再占 exit 2 |
| TC-SLOT-03 | 负例 | §5.2 | 同对象本轮第 3 次占槽 exit 2 REDISPATCH_LIMIT |
| TC-SLOT-04 | 负例 | §5.2 | 未占槽直接 release exit 2 |
| TC-SLOT-05 | 负例 | §7 / E-01 | 账本坏 JSON → exit 2 |
| TC-SLOT-06 | 负例 | §7 / E-01 | 账本结构不合规 → exit 2 |
| TC-SLOT-07 | 边界 | §7 / A-03 | 历史事件缺 roundId，单 rule 校验不受影响 |
| TC-SLOT-08 | 负例 | §7 | 调度锁被占且未过期 → 重试后 exit 2 |
| TC-SLOT-09 | 边界 | §7 | 锁目录陈旧（>30s）→ 清理后重试成功 |
| TC-TMO-01 | 边界 | FR-08 / E-03 | exec 超时线 135000ms 两侧 |
| TC-TMO-02 | 边界 | FR-08 / E-02 | replay 超时线 67500ms 两侧 |
| TC-TMO-03 | 正例 | FR-08 / E-02 | 四条超时线常量与 ×1.5 口径 |
| TC-CHK-01 | 正例 | AC-03 | `rule-exec.test.mjs` 全绿，既有 verify-scheduling 语义不变 |
| TC-CHK-02 | 正例 | AC-12 | 全量 `npm run check` 通过 |

## 1.1 本轮边界声明

- 越界处置动作：0。未修改 spec、未改业务代码、未跑任何命令、未 commit；写入仅限本文件。
- 本席不裁决 spec 内部矛盾；发现的歧义、不可测点、与现状冲突全部进文末「给开发的建议」（S-01～S-09），不代改 spec 判据。
- 未引入其它评审席；不中断评审。
- 数量口径：本文件共 63 条用例 = TC-WIN 13 + TC-GLB 14 + TC-DOC 5 + TC-RPT 8 + TC-BUD 9 + TC-SLOT 9 + TC-TMO 3 + TC-CHK 2。复算方式（本席未执行，仅为可复算命令）：`rg -c '^### TC-[A-Z]+-[0-9]{2}$' docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design-testcase.md`，期望 63。

## 2 术语（中文解释）

| 术语 | 中文解释 |
|---|---|
| 窗口 | 一次派发、一次返回的一组会话；阻塞派发下窗口墙钟 = 该批最慢成员的耗时。 |
| 窗口段聚合（D-01） | 把「中间无 release/stale-release 的连续 acquire（可含 reject）」当成一个整体判定空转，而不是逐条 acquire 判。 |
| queued | 派发/释放时队列剩余作业数，随 acquire/release/reject 事件落账，供机检判断是否空转。 |
| 补位 | 任一 release 且 queued>0 时，下一事件必须是 acquire 或 reject（可穿插 stale-release），否则判空转。 |
| peak | 账本记录的同一时刻最大在飞数；报告据此判调度模式（窗口化/串行/未度量）。 |
| SLOW 门 | 整轮墙钟超阈值的标记：peak≥4 用 600000ms，peak≤3 用 780000ms，peak 未知按 4。 |
| 超时线 | 单会话允许的最长耗时 = 作业清单估计上限 ×1.5：U 315000 / E 135000 / P 67500 / T 135000 ms。 |
| 预算三分行 | 报告积分行把 entries 按 estimated 拆成「实测 / 估算 / 上限」三块。 |
| 全局键 | 跨 rule 合并时的配对键 `rule|sessionId|kind`，同一 sessionId 出现在不同 rule 属合法。 |
| 夹具（fixture） | 测试前构造的临时仓库根与数据文件，供 CLI 在 `--root` 下运行。 |
| 正例 / 负例 / 边界 | 正例验证主路径；负例验证拒绝与退出码；边界验证阈值两侧与临界形态。 |

## 3 输入空间核对（清单 #1）

| 输入维度 | 取值域 / 缺省 | 原文摘句（文件:行 + 原文） | 对应用例 |
|---|---|---|---|
| `slot-acquire --kind` | understanding/exec/replay/stability | [rule-exec.mjs:1989](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L1989) `const SLOT_KINDS = ['understanding', 'exec', 'replay', 'stability']` | TC-WIN-01、TC-SLOT-01 |
| `slot-acquire --queued` | 非负整数，可缺省 | [rule-exec.mjs:1995](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L1995) `if (!Number.isInteger(q) || q < 0) throw fail(2, '--queued 必须是非负整数')` | TC-WIN-01、TC-WIN-06 |
| `verify-scheduling --rules` | 逗号列表，去重后须 ≥2 | [rule-exec.mjs:2106](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L2106) `const rules = [...new Set(String(flags.rules).split(',').map((s) => s.trim()).filter(Boolean))]` | TC-GLB-01、TC-GLB-02、TC-GLB-13 |
| 事件 at | 必须满足 Date.parse 有限 | [rule-exec.mjs:2123](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L2123) 原文：if (!Number.isFinite(Date.parse(ev.at))) throw fail(2, 「账本事件 at 非法：…」) | TC-GLB-05、TC-GLB-06 |
| `--credits` | 正数且最多 2 位小数 | [rule-report.mjs:1289](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L1289) `const validCredits = (c) => Number.isFinite(c) && c > 0 && Math.abs(c * 100 - Math.round(c * 100)) < 1e-9` | TC-BUD-01、TC-BUD-09 |
| `--budget` / `--no-budget` | 互斥；默认 50 | [SKILL.md:157](file:///d:/Seed/retro-skills/skills/rule-eval/SKILL.md#L157) `二者互斥` | TC-BUD-08 |

结论行依据锚：以上 6 行各带一条 `path:line` + 原文子串，来源覆盖 `rule-exec.mjs`、`rule-report.mjs`、`SKILL.md` 三个不同文件（≥2 文件、≥2 锚）。输入空间核对：hit。

## 4 状态与转移核对（清单 #2）

| 当前态 | 事件 | 期望次态 / 输出 | 原文摘句 | 对应用例 |
|---|---|---|---|---|
| 轮 fresh/legacy → active | `--init` | 活动轮指针出现 | [SKILL.md:47](file:///d:/Seed/retro-skills/skills/rule-eval/SKILL.md#L47) 状态分流 | TC-BUD-01（夹具 init） |
| 槽 free → acquired | `slot-acquire` | 写 active + acquire 事件 | [slots.mjs:181](file:///d:/Seed/retro-skills/scripts/lib/slots.mjs#L181) `state.active.push({ ...entry, roundId, startedAt: at.toISOString() })` | TC-WIN-01、TC-SLOT-01 |
| 槽 acquired → free | `slot-release` | 写 release 事件 | [slots.mjs:207](file:///d:/Seed/retro-skills/scripts/lib/slots.mjs#L207) `state.events.push(eventOf(entry, 'release', at, { ...(outcome === undefined ? {} : { outcome })` | TC-WIN-07、TC-WIN-08 |
| 满槽申请 | `slot-acquire` | 落 reject、exit 3、不改 active/peak | [slots.mjs:174](file:///d:/Seed/retro-skills/scripts/lib/slots.mjs#L174) `if (state.active.length >= SLOT_LIMIT) {` | TC-SLOT-01 |
| 单 rule 校验通过 | `verify-scheduling --rule` | `OK events=… peak=…` | [rule-exec.mjs:2097](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L2097) 原文：console.log(「OK events=${events.length} sessions=${sessions} peak=${peak}」) | TC-WIN-01、TC-WIN-10 |
| 全局校验通过 | `verify-scheduling --rules` | `OK rules=… peak=…` | [rule-exec.mjs:2154](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L2154) 原文：console.log(「OK rules=${rules.length} events=${merged.length} peak=${peak}」) | TC-GLB-08、TC-GLB-11 |
| 预算跨 90% | `--add-credits` | 写 warnedAt 且输出一次 BUDGET_WARN | [rule-report.mjs:1312](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L1312) `if (warnedAt === null && Math.round(spent * 100) >= Math.round(state.limit * 90)) {` | TC-BUD-02 |
| 已收尾轮 | `--add-credits` | exit 2 | [rule-report.mjs:1303](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L1303) `if (ptr.finishedAt) throw failReport(2, '本轮已收尾：先跑 --init 开新轮')` | TC-BUD-06 |

状态与转移核对：hit（8 行摘句均非空，来源 `slots.mjs`/`rule-exec.mjs`/`rule-report.mjs`/`SKILL.md`）。依据：[slots.mjs:174](file:///d:/Seed/retro-skills/scripts/lib/slots.mjs#L174) `if (state.active.length >= SLOT_LIMIT) {`、[rule-exec.mjs:2097](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L2097) `OK events=…`。

## 5 失败面核对（清单 #3；spec §7 → 用例）

| spec §7 场景 | 期望行为 | 原文摘句（spec:行 + 原文） | 用例 |
|---|---|---|---|
| 窗口内从 0 连续占 4 槽、每次 queued>0 | 不判空转 | [spec:190](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design.md#L190) 原文：窗口内从 0 连续占 4 槽、每次 queued>0 \| 不判空转 | TC-WIN-01 |
| 窗口只占 2 槽就转 release、queued>0 | 判 IDLE_SPIN | [spec:191](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design.md#L191) 原文：窗口只占 2 槽就转 release、queued>0 \| 判 IDLE_SPIN \| 段内最大 inFlight=2 | TC-WIN-02、TC-WIN-03、TC-WIN-11 |
| 段内 reject 出现在 inFlight<4，随后继续 acquire 至 4 | 不判（只看段内最大 inFlight） | [spec:192](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design.md#L192) 原文：段内 reject 出现在 inFlight<4，随后继续 acquire 至 4 \| 不判（只看段内最大 inFlight） | TC-WIN-13 |
| 满 4 后 reject（queued>0） | 不额外判（段内最大 inFlight=4） | [spec:193](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design.md#L193) 原文：满 4 后 reject（queued>0） \| 不额外判（段内最大 inFlight=4） | TC-WIN-04 |
| release 带 queued>0，下一事件是 release | 判 IDLE_SPIN | [spec:194](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design.md#L194) 原文：release 带 queued>0，下一事件是 release \| 判 IDLE_SPIN | TC-WIN-07 |
| 满槽申请 | 落 reject、不改 active/peak、exit 3 | [spec:195](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design.md#L195) 原文：满槽申请 \| 落 reject、不改 active/peak、exit 3 | TC-SLOT-01 |
| 账本坏 JSON / 结构不合规 | exit 2，不静默降级 | [spec:196](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design.md#L196) 原文：账本坏 JSON / 结构不合规 \| exit 2，不静默降级 | TC-SLOT-05、TC-SLOT-06、TC-GLB-04 |
| 调度锁被占且未过期 | 重试 3 次后 exit 2 | [spec:197](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design.md#L197) 原文：调度锁被占且未过期 \| 重试 3 次后 exit 2 | TC-SLOT-08 |
| 锁目录陈旧（>30s） | 清理后重试一次 | [spec:198](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design.md#L198) 原文：锁目录陈旧（>30s） \| 清理后重试一次 | TC-SLOT-09 |
| 全局校验缺任一 rule 账本 | exit 2，整体不通过 | [spec:199](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design.md#L199) 原文：全局校验缺任一 rule 账本 \| exit 2，整体不通过 | TC-GLB-03 |
| 全局校验事件 at 非法 | exit 2 | [spec:200](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design.md#L200) 原文：全局校验事件 at 非法 \| exit 2 | TC-GLB-05、TC-GLB-06 |
| 同一 sessionId 跨 rule | 合法，不判重复 | [spec:201](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design.md#L201) 原文：同一 sessionId 跨 rule \| 合法，不判重复 | TC-GLB-11 |
| peak 缺失（无占槽事件） | 报告「未度量」；SLOW 按 peak=4 判 | [spec:202](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design.md#L202) 原文：peak 缺失（无占槽事件） \| 报告「未度量」；SLOW 按 peak=4 判 | TC-RPT-04 |
| 账本存在但 peak:0 / events 空 | 报告「未度量（本轮无占槽事件）」；SLOW 同样按 4 判 | [spec:203](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design.md#L203) 原文：账本存在但 peak:0 / events 空 \| 报告「未度量（本轮无占槽事件）」；SLOW 同样按 4 判 | TC-RPT-05 |
| --rules 与 --rule 同给 | exit 2，不读账本 | [spec:204](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design.md#L204) 原文：--rules 与 --rule 同给 \| exit 2，不读账本 | TC-GLB-14 |
| 降级轮（3 槽） | 不传 --queued；报告按 peak≤3 的 780000 阈值 | [spec:205](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design.md#L205) 原文：降级轮（3 槽） \| 不传 --queued；报告按 peak≤3 的 780000 阈值 | TC-DOC-05 |
| 降级轮误传 --queued | 判 IDLE_SPIN（不自动豁免）；账本无降级字段，只能由人对照偏差账解释 | [spec:206](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design.md#L206) 原文：降级轮误传 --queued \| 判 IDLE_SPIN（不自动豁免） | TC-WIN-12 |
| 全局校验通过或失败 | 不落盘、不产生部分通过结果 | [spec:207](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design.md#L207) 原文：全局校验通过或失败 \| 不落盘、不产生部分通过结果 \| 退出码即结论 | TC-GLB-03、TC-GLB-08 |
| 预算零用量 | 不阻断收尾；积分行「未登记用量」 | [spec:208](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design.md#L208) 原文：预算零用量 \| 不阻断收尾；积分行「未登记用量」 | TC-BUD-05 |
| --finish 后补记积分 | exit 2 | [spec:209](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design.md#L209) 原文：--finish 后补记积分 \| exit 2 | TC-BUD-06 |
| 历史账本事件缺 roundId | 单 rule 校验不受影响 | [spec:210](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design.md#L210) 原文：历史账本事件缺 roundId \| 单 rule 校验不受影响（按 sessionId\|kind 配对） | TC-SLOT-07 |

失败面核对：hit。共覆盖 §7 的 **21** 个场景（≥8）；任务点名的 6 类全部命中（窗口聚合误报 TC-WIN-01、release 后未补位 TC-WIN-07、缺账本 TC-GLB-03、`at` 非法 TC-GLB-05/06、同 sessionId 跨 rule TC-GLB-11、peak 缺失 TC-RPT-04）；本轮新增段内 reject 不单独判（TC-WIN-13）、peak=0（TC-RPT-05）、参数互斥（TC-GLB-14）、降级轮协议（TC-DOC-05）、降级轮误传（TC-WIN-12）。依据：[rule-exec.mjs:2085](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L2085) `IDLE_SPIN release queued=${q} 未立即补位`、[rule-report.mjs:481](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L481) `'未度量（本轮无占槽事件）'`。
> 问题项：非空，见文末「给开发的建议」S-01～S-11（S-01～S-09 为上一轮处置结果，S-10/S-11 为本轮新增）。

## 6 判据来源核对（清单 #4）

| 序 | AC | 判据摘要（spec 原文摘句） | 机检出口（代码原文摘句） | 用例 |
|---|---|---|---|---|
| 1 | AC-01 | [spec:216](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design.md#L216) 原文：从空账本连续 acquire 4 个、每个 --queued 20，单 rule 校验 exit 0 且 peak=4 | [rule-exec.mjs:2097](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L2097) OK events=… | TC-WIN-01、TC-WIN-04、TC-WIN-13 |
| 2 | AC-02 | [spec:217](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design.md#L217) 原文：同一窗口只 acquire 2 个（release 不带 queued）后 release、queued=20，校验 exit 1 且 stdout 含 IDLE_SPIN | [rule-exec.mjs:2079](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L2079) IDLE_SPIN ${ev.action} queued=${q} 但 inFlight=${inFlight} | TC-WIN-02、TC-WIN-03、TC-WIN-11 |
| 3 | AC-03 | [spec:218](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design.md#L218) 原文：既有 4 条 verify-scheduling 用例与 1 条 --queued 用例仍符合原断言 | [rule-exec.test.mjs:2621](file:///d:/Seed/retro-skills/scripts/rule-exec.test.mjs#L2621) test('verify-scheduling：同一作业清单连跑两次均 OK | TC-WIN-10、TC-CHK-01 |
| 4 | AC-04 | [spec:219](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design.md#L219) 原文：--rules 只给 1 条 rule → exit 2，stderr 含「至少给 2 条 rule」 | [rule-exec.mjs:2107](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L2107) '--rules 至少给 2 条 rule（单 rule 用 --rule）' | TC-GLB-01、TC-GLB-02、TC-GLB-13 |
| 5 | AC-05 | [spec:220](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design.md#L220) 原文：两条 rule 中任一条缺账本 → exit 2，含「无调度账本」 | [rule-exec.mjs:2112](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L2112) throw fail(2, 「无调度账本：${file}」) | TC-GLB-03、TC-GLB-04 |
| 6 | AC-06 | [spec:221](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design.md#L221) 原文：事件 at 为非法字符串 → exit 2，含「账本事件 at 非法」 | [rule-exec.mjs:2123](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L2123) 账本事件 at 非法 | TC-GLB-05、TC-GLB-06 |
| 7 | AC-07 | [spec:222](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design.md#L222) 原文：跨 rule 全局在飞 6 → exit 1 且含 OVER_ISSUE_GLOBAL；分时执行 ≤4 → exit 0 且 OK rules=2 | [rule-exec.mjs:2141](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L2141) OVER_ISSUE_GLOBAL inFlight=${inFlight} | TC-GLB-07、TC-GLB-08、TC-GLB-09 |
| 8 | AC-08 | [spec:223](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design.md#L223) 原文：命令表 verify-scheduling 行含 --rules；失败补步表含 OVER_ISSUE_GLOBAL 行，第二列回退动作可执行；「4 槽上限与降级线」节写明降级轮不传 --queued | [SKILL.md:137](file:///d:/Seed/retro-skills/skills/rule-eval/SKILL.md#L137) rule-exec verify-scheduling 行 | TC-DOC-01～05 |
| 9 | AC-09 | [spec:224](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design.md#L224) 原文：报告含 调度模式：、性能归因：模型速度（、编排因子（ | [rule-report.mjs:232](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L232) > 性能归因：模型速度（…）/ 编排因子（…） | TC-RPT-01、TC-RPT-06 |
| 10 | AC-10 | [spec:225](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design.md#L225) 原文：收尾时 spent≥limit：--finish exit 0，报告 INCOMPLETE 且含 BUDGET_EXCEEDED | [rule-report.mjs:269](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L269) 已超上限 BUDGET_EXCEEDED | TC-BUD-03 |
| 11 | AC-11 | [spec:226](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design.md#L226) 原文：slot-acquire 在超预算时 exit 2 且含 BUDGET_EXCEEDED | [rule-exec.mjs:2014](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L2014) BUDGET_EXCEEDED: 已用 … 停止派发 | TC-BUD-04、TC-BUD-07 |
| 12 | AC-12 | [spec:227](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design.md#L227) 原文：全量 npm run check 通过（# fail 0、末行 check 全部通过） | [check-all.mjs:662](file:///d:/Seed/retro-skills/scripts/check-all.mjs#L662) console.log('check 全部通过') | TC-CHK-02 |
| 13 | AC-13 | [spec:228](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design.md#L228) 原文：账本 peak:0、events:[] 且整轮 600000ms → 报告「未度量（本轮无占槽事件）」且状态 INCOMPLETE（SLOW） | [rule-report.mjs:481](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L481) 未度量（本轮无占槽事件） | TC-RPT-05 |
| 14 | AC-14 | [spec:229](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design.md#L229) 原文：verify-scheduling --rules a,b --rule a → exit 2，stderr 含「互斥」，stdout 无 OK/FAIL | [rule-exec.mjs:2257](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L2257) flags.rules ? runVerifyGlobalScheduling(flags) : runVerifyScheduling(flags) | TC-GLB-14 |

判据来源核对：hit。每条 AC（含新增 AC-13/AC-14）均有 spec 行 + 代码/测试行双锚（≥2 文件）。依据：[spec:216](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design.md#L216) `从空账本连续 acquire 4 个`、[rule-exec.mjs:2097](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L2097) `OK events=…`。

## 7 确定性核对（清单 #5）

| 关注点 | 做法 | 原文摘句 | 用例 |
|---|---|---|---|
| 时间戳可控 | 手写账本统一用固定 ISO（如 `2026-11-25T00:00:0N.000Z`），不依赖 `Date.now()` | [slots.mjs:117](file:///d:/Seed/retro-skills/scripts/lib/slots.mjs#L117) `at: at.toISOString()` | TC-WIN-02、TC-GLB-07 |
| 全局定序固定 | 同一时刻先 release 后 acquire，排序稳定 | [rule-exec.mjs:2126](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L2126) `merged.sort((a, b) => {` | TC-GLB-10 |
| 会话身份固定 | 全部使用显式 `sessionId`，不复用随机名 | [SKILL.md:146](file:///d:/Seed/retro-skills/skills/rule-eval/SKILL.md#L146) 原文：形态：正则 ^[A-Za-z0-9._:-]{1,64}$ | 全部 |
| 报告渲染不走真实模型 | 用 `seedTimedRound` + `renderSeeded` 直接渲染 | [rule-report.test.mjs:1931](file:///d:/Seed/retro-skills/scripts/rule-report.test.mjs#L1931) `const renderSeeded = (root, reportRel) => {` | TC-RPT-01～08 |
| 无并发竞态 | 单进程顺序 spawn；锁用例显式建/删锁目录 | [slots.mjs:13](file:///d:/Seed/retro-skills/scripts/lib/slots.mjs#L13) `const LOCK_RETRY_MS = [10, 20, 40]` | TC-SLOT-08、TC-SLOT-09 |

确定性核对：hit。除 TC-SLOT-08/09 依赖目录 mtime（已在 S-08 标注 Windows 复核点）外，其余断言均由固定输入决定。依据：[slots.mjs:117](file:///d:/Seed/retro-skills/scripts/lib/slots.mjs#L117) `at: at.toISOString()`、[rule-exec.mjs:2126](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L2126) `merged.sort((a, b) => {`。

## 8 回归资产核对（清单 #6）

| 资产 | 位置 | 用途 | 用例 |
|---|---|---|---|
| `slotCliRoot()` | [rule-exec.test.mjs:2148](file:///d:/Seed/retro-skills/scripts/rule-exec.test.mjs#L2148) `const slotCliRoot = () => {` | 造 demo 活动轮 + 空账本 | TC-WIN-*、TC-SLOT-*、TC-TMO-* |
| `fullFixture()` | [rule-report.test.mjs:741](file:///d:/Seed/retro-skills/scripts/rule-report.test.mjs#L741) `function fullFixture() {` | 复制真实 rule 数据与模板 | TC-BUD-* |
| `runReport()` / `pointerOf()` / `ageRound()` | [rule-report.test.mjs:785](file:///d:/Seed/retro-skills/scripts/rule-report.test.mjs#L785) `const runReport = (root, ...extra) =>` | 报告 CLI 与轮龄调整 | TC-BUD-03、TC-BUD-05 |
| `seedTimedRound()` | [rule-report.test.mjs:1894](file:///d:/Seed/retro-skills/scripts/rule-report.test.mjs#L1894) `function seedTimedRound({ peak = 4, roundMs = 600000,` | 写四段计时 + 可控 peak/roundMs | TC-RPT-01～08 |
| 既有 4 条 verify-scheduling + 1 条 `--queued` 用例 | [rule-exec.test.mjs:2526](file:///d:/Seed/retro-skills/scripts/rule-exec.test.mjs#L2526)、[:2611](file:///d:/Seed/retro-skills/scripts/rule-exec.test.mjs#L2611) 起 | AC-03 回归锁定 | TC-CHK-01、TC-WIN-10 |
| `--rules` 既有用例 | [rule-exec.test.mjs:2526](file:///d:/Seed/retro-skills/scripts/rule-exec.test.mjs#L2526) `test('verify-scheduling --rules：跨 rule 全局在飞 >4 → exit 1` | AC-07 基线 | TC-GLB-07、TC-GLB-08 |

回归资产核对：hit。新增用例全部复用现有 helper，不引入新依赖；新增 helper 仅 `twoRuleRoot()` / `writeSched()`（见 §12）。依据：[rule-exec.test.mjs:2148](file:///d:/Seed/retro-skills/scripts/rule-exec.test.mjs#L2148) `const slotCliRoot = () => {`、[rule-report.test.mjs:1894](file:///d:/Seed/retro-skills/scripts/rule-report.test.mjs#L1894) `function seedTimedRound({ peak = 4, roundMs = 600000,`。

## 9 判别力核对（清单 #7）

| 用例 | 修前行为 | 修后要求 | 检验的是「改坏了能否发现」 |
|---|---|---|---|
| TC-WIN-01 | 逐条判 → 前 3 条 acquire 触发 3 条 IDLE_SPIN，exit 1 | exit 0、0 条 IDLE_SPIN、peak=4 | D-01 若未落地必红；若聚合过宽（4 槽也误报）必红 |
| TC-WIN-02 | exit 1（两种判据都可能命中） | exit 1 且 IDLE_SPIN 恰 1 条 | 聚合过宽（把 2 槽放过）必红（R-01） |
| TC-WIN-03 | exit 1 | exit 1、IDLE_SPIN 恰 1 条 | 只占 1 槽不能因聚合被放过 |
| TC-WIN-04 | exit 1（逐条误报） | exit 0 | 有 reject 时必须豁免，否则补位尝试被当空转 |
| TC-WIN-07 | exit 1 | exit 1 | D-01 不得削弱 release 侧补位判据 |
| TC-GLB-09 | 阈值 4/5 | 4→0、5→1 | 边界差 1 才算真锁阈值 |
| TC-BUD-07 | 49.9/50 | 放行/拦截 | 预算门不得提前或滞后一格 |
| TC-RPT-02 | 无 | peak 2 判窗口化 | `≥2` 不得写成 `>2` |

判别力核对：hit。每个判据方向上都有「过宽/过严」两侧用例，且 WIN 组同时锁定「聚合不误报」与「聚合不放水」。依据：[rule-exec.mjs:2079](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L2079) `if (inFlight !== SLOT_LIMIT)`、[rule-exec.mjs:2141](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L2141) `if (inFlight > SLOT_LIMIT)`。

## 10 盲点雷达核对（清单 #8）

| 盲点 | 为什么难测 / 现状 | 处理 |
|---|---|---|
| 真实并发墙钟重叠 | 用例不真跑模型，只用账本 `at` 模拟；PRD 的 848905→533925ms 无法在此复现 | 不测墙钟，只测账本判据（S-06 建议 spec 写明） |
| 时区偏移的合法 `at` 串 | `Date.parse` 可解析但排序可能误序（spec R-03 自承） | 进 S-07，不造用例锁错误行为 |
| peak=0 与 peak 缺失的 SLOW 口径 | spec §7 说缺失按 4；代码对账本 `peak:0` 给 p=0 | TC-RPT-05 只锁可观察文案；冲突进 S-01 |
| 锁目录 mtime 在 Windows 的行为 | `statSync(lock).mtimeMs` 对目录可写，但平台差异需实跑 | TC-SLOT-09 标为边界，S-08 提示执行轮复核 |
| FR-04 编排方上下文纪律 | spec 自承无机器判据 | 覆盖账记 na，进 S-06 |
| FR-02 执行段 4+4+1 | 仅正文约定，无专项机检 | 覆盖账记 na，TC-WIN-01 只做间接复核 |
| 未提交改动混入基线 | spec R-05 | 执行轮开工前确认基线（非本文件职责） |

盲点雷达核对：hit。7 条盲点均写明原因与去向（用例 / 建议 / 明确不测），无「没想过」项。依据：[rule-report.mjs:1552](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L1552) `const p = peak ?? 4`、[slots.mjs:82](file:///d:/Seed/retro-skills/scripts/lib/slots.mjs#L82) `stale = Date.now() - statSync(lock).mtimeMs > LOCK_STALE_MS`。

## 11 覆盖账核对（清单 #9）

| 序 | 编号 | 覆盖用例 | 状态 |
|---|---|---|---|
| 1 | AC-01 | TC-WIN-01、TC-WIN-04、TC-WIN-06、TC-WIN-13 | 已覆盖（正例 + 满 4 后 reject + 缺 queued + reject 后补到 4） |
| 2 | AC-02 | TC-WIN-02、TC-WIN-03 | 已覆盖（2 槽 / 1 槽两侧） |
| 3 | AC-03 | TC-WIN-08、TC-WIN-10、TC-CHK-01 | 已覆盖（4 条 verify-scheduling + 1 条 --queued 语义回归） |
| 4 | AC-04 | TC-GLB-01、TC-GLB-02、TC-GLB-13 | 已覆盖 |
| 5 | AC-05 | TC-GLB-03、TC-GLB-04 | 已覆盖（缺账本 / 坏账本） |
| 6 | AC-06 | TC-GLB-05、TC-GLB-06 | 已覆盖（非法串 / 缺失） |
| 7 | AC-07 | TC-GLB-07、TC-GLB-08、TC-GLB-09 | 已覆盖（>4 / ≤4 / 阈值） |
| 8 | AC-08 | TC-DOC-01～05 | 已覆盖（命令表 / 失败补步表 / 降级轮协议） |
| 9 | AC-09 | TC-RPT-01、TC-RPT-06 | 已覆盖（调度模式 / 性能归因） |
| 10 | AC-10 | TC-BUD-03 | 已覆盖 |
| 11 | AC-11 | TC-BUD-04、TC-BUD-07 | 已覆盖 |
| 12 | AC-12 | TC-CHK-02 | 已覆盖 |
| 13 | AC-13 | TC-RPT-05 | 已覆盖（peak=0 的 SLOW） |
| 14 | AC-14 | TC-GLB-14 | 已覆盖（参数互斥） |
| 15 | D-01 | TC-WIN-01～09、TC-WIN-11、TC-WIN-12、TC-WIN-13 | 已覆盖（正 / 负 / 边界 + 段内 reject 不单独判 + 降级误传） |
| 16 | D-02 | TC-DOC-01～05 | 已覆盖 |
| 17 | D-03 | TC-GLB-01～06、TC-GLB-13、TC-GLB-14 | 已覆盖（单 rule / 缺账本 / at 非法 / 参数互斥 + 去重） |
| 18 | D-04 | TC-RPT-05 | 已覆盖 |
| 19 | D-05 | TC-GLB-14 | 已覆盖 |
| 20 | R-07 | TC-WIN-12 | 已锁定已知限制（不自动豁免） |
| 21 | FR-01 | TC-WIN-01、TC-WIN-04、TC-WIN-09、TC-WIN-10 | 间接覆盖 |
| 22 | FR-02 | — | na：spec §2.2/§3 明确「保持正文约定，不新增专项机检」 |
| 23 | FR-03 | TC-BUD-01、TC-BUD-09 | 已覆盖 |
| 24 | FR-04 | — | na：spec §6.3 自承「无机器判据」，§3 结论记 na |
| 25 | FR-05 | TC-RPT-01～08 | 已覆盖 |
| 26 | FR-06 | TC-RPT-07、TC-RPT-08 | 已覆盖（SLOW 两侧） |
| 27 | FR-07 | TC-BUD-03～08 | 已覆盖 |
| 28 | FR-08 | TC-TMO-01～03 | 已覆盖 |
| 29 | FR-09 | TC-GLB-07～14 | 已覆盖 |
| 30 | FR-10 | TC-RPT-06 | 已覆盖 |

覆盖账核对：hit。AC 14/14 有对应用例；D-01～D-05 全覆盖，R-07 由 TC-WIN-12 锁定；FR 中 FR-02/FR-04 记 na 并写明理由；无「未知/待定」格。依据：[spec:218](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design.md#L218) `既有 4 条 \`verify-scheduling\` 用例…与 1 条 \`--queued\` 用例`、[rule-exec.mjs:2154](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L2154) `OK rules=…`。

## 12 出题分支覆盖核对（清单 #10）

| 组 | 正例 | 负例 | 边界 | 非空 |
|---|---|---|---|---|
| TC-WIN | 01、04、06、08、10 | 02、07、11 | 03、05、09、12、13 | 是 |
| TC-GLB | 07、08、11 | 01、03、04、05、06、12、14 | 02、09、10、13 | 是 |
| TC-DOC | 01、02、05 | — | 03、04 | 是 |
| TC-RPT | 01、06、07 | — | 02、03、04、05、08 | 是 |
| TC-BUD | 01、03、04、09 | 06、08 | 02、05、07 | 是 |
| TC-SLOT | — | 02、03、04、05、06、08 | 01、07、09 | 是 |
| TC-TMO | 03 | — | 01、02 | 是 |
| TC-CHK | 01、02 | — | — | 是 |

新增夹具约定（执行轮落地时使用，不新建文件）：

- `twoRuleRoot()`：`mkdtemp` 根下为 `a`、`b` 各建 `tools/docgen/models/rules/jsons/<r>/execution/scheduling.json`，形状 `{limit:4,active:[],peak:0,events:[]}`；命令一律 `node scripts/rule-exec.mjs verify-scheduling --rules a,b --root <root>`。
- `writeSched(root, rule, {peak, events})`：覆盖写单 rule 账本；事件字段 `{sessionId,modelId,kind,action,at,queued?}`。
- 用例落点：WIN/GLB/DOC/SLOT/TMO/CHK → `scripts/rule-exec.test.mjs`；RPT/BUD → `scripts/rule-report.test.mjs`；每条以 `test('TC-xxx-nn …')` 命名，`node --test <文件> --test-name-pattern "TC-xxx-nn"` 可单跑。

出题分支覆盖核对：hit（8 组覆盖均非空；TC-WIN 新增 TC-WIN-12/13 边界，仍满足每组有例）。依据：[spec:216](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design.md#L216)、[spec:229](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design.md#L229)。

## 13 逐条用例

> 约定：`<root>` 为当条夹具根；`CLI=scripts/rule-exec.mjs`。单跑命令统一为 `node --test <文件> --test-name-pattern "TC-…"`。
> 单 rule 账本路径恒为 `<root>/tools/docgen/models/rules/jsons/<rule>/execution/scheduling.json`（[rule-exec.mjs:75](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L75) `export const executionDir = (ruleId, root = REPO) => join(root, 'tools', 'docgen', 'models', 'rules', 'jsons', ruleId, 'execution')`）。

## TC-WIN 组：窗口段聚合（D-01 / AC-01 / AC-02）

### TC-WIN-01

**前置**
- 夹具 `slotCliRoot()`：存在 `<root>/tools/docgen/models/rules/jsons/demo/execution/eval-run.json`（活动轮），`scheduling.json` 尚不存在。落点 `scripts/rule-exec.test.mjs`。

**步骤**
```bash
node scripts/rule-exec.mjs slot-acquire --rule demo --model m1 --session-id J1 --kind exec --queued 20 --root <root>
node scripts/rule-exec.mjs slot-acquire --rule demo --model m1 --session-id J2 --kind exec --queued 20 --root <root>
node scripts/rule-exec.mjs slot-acquire --rule demo --model m1 --session-id J3 --kind exec --queued 20 --root <root>
node scripts/rule-exec.mjs slot-acquire --rule demo --model m1 --session-id J4 --kind exec --queued 20 --root <root>
node scripts/rule-exec.mjs slot-release --rule demo --model m1 --session-id J1 --outcome ok --root <root>
node scripts/rule-exec.mjs slot-release --rule demo --model m1 --session-id J2 --outcome ok --root <root>
node scripts/rule-exec.mjs slot-release --rule demo --model m1 --session-id J3 --outcome ok --root <root>
node scripts/rule-exec.mjs slot-release --rule demo --model m1 --session-id J4 --outcome ok --root <root>
node scripts/rule-exec.mjs verify-scheduling --rule demo --root <root>
```
**预期**
- 4 次 `slot-acquire` 均 exit 0，stdout 末次含 `"peak":4`；4 次 `slot-release` 均 exit 0。
- `verify-scheduling` exit 0；stdout 末行 `OK events=8 sessions=4 peak=4`；stdout 不含 `FAIL`/`IDLE_SPIN`。
**判据**
- 通过 = 退出码 0 且末行同时匹配 `OK` 与 `peak=4`、且 `IDLE_SPIN` 出现次数为 0；失败 = 出现任一 `FAIL …` 或退出码 1。依据：spec §6.1 D-01 口径（[spec:136](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design.md#L136) `段内出现过 \`queued>0\` 时，**段内最大 \`inFlight\` 必须等于 4**`）+ AC-01（[spec:216](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design.md#L216)）。

### TC-WIN-02

**前置**
- 夹具 `slotCliRoot()`；手写账本（`writeSched`）：
  `events = [acq A1 queued 20, acq A2 queued 20, release A1, release A2]`，`peak:2`，`active:[]`。release 不带 queued。

**步骤**
```bash
node scripts/rule-exec.mjs verify-scheduling --rule demo --root <root>
```
**预期**
- exit 1；stdout 含 `FAIL IDLE_SPIN`；`IDLE_SPIN` 出现次数恰为 1；末行 `verify-scheduling: 1 项缺陷（events=4 sessions=2 peak=2）`。
**判据**
- 通过 = exit 1 且 `IDLE_SPIN` 恰 1 条且有 `events=4`；失败 = exit 0（聚合过宽放行 2 槽）或多报/漏报。依据：AC-02（[spec:217](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design.md#L217)）+ spec §7 第 2 行（[spec:191](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design.md#L191)）。

### TC-WIN-03

**前置**
- 夹具 `slotCliRoot()`；账本 `events = [acq A1 queued 20, release A1]`，`peak:1`。

**步骤**
```bash
node scripts/rule-exec.mjs verify-scheduling --rule demo --root <root>
```
**预期**
- exit 1；stdout 含 `FAIL IDLE_SPIN`，出现次数 1；不含 `UNPAIRED_RELEASE`。
**判据**
- 通过 = exit 1 且恰 1 条 IDLE_SPIN；失败 = exit 0（R-01：聚合不得放过「只占 1 槽就停」）。依据：spec R-01（[spec:241](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design.md#L241) `用 AC-02 反向锁定`）+ AC-02（[spec:217](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design.md#L217)）。

### TC-WIN-04

**前置**
- 夹具 `slotCliRoot()`；账本：
  `events = [acq A1 queued 20, acq A2 queued 20, acq A3 queued 20, acq A4 queued 20, reject A5 queued 1, release A1, release A2, release A3, release A4]`，`peak:4`。

**步骤**
```bash
node scripts/rule-exec.mjs verify-scheduling --rule demo --root <root>
```
**预期**
- exit 0；stdout 末行 `OK events=9 sessions=4 peak=4`；不含 `IDLE_SPIN`。
**判据**
- 通过 = exit 0 且无 IDLE_SPIN；失败 = reject 被当成「不豁免」后仍判空转（说明段内最大 inFlight 未取 4），或段内最大 inFlight 取错。依据：spec §6.1 D-01 口径 3（[spec:141](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design.md#L141) `reject 不改变 \`inFlight\`，也不单独判定`）+ §7 满 4 后 reject 行（[spec:193](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design.md#L193)）。

### TC-WIN-05

**前置**
- 夹具 `slotCliRoot()`；账本：
  `events = [acq A1 queued 20, acq A2 queued 20, acq A3 queued 20, stale-release A1, release A2, release A3]`，`peak:3`。

**步骤**
```bash
node scripts/rule-exec.mjs verify-scheduling --rule demo --root <root>
```
**预期**
- exit 1；stdout 含 `FAIL IDLE_SPIN`，出现次数 1（窗口段 = 前 3 条 acquire，段内最大 inFlight=3）；不含 `UNPAIRED_RELEASE`。
**判据**
- 通过 = exit 1 且 IDLE_SPIN 恰 1 条；失败 = stale-release 未断开窗口导致漏报或多报。依据：spec §6.1 段定义（[spec:136](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design.md#L136)）+ [rule-exec.mjs:2071](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L2071) `} else if (ev?.action === 'release' || ev?.action === 'stale-release') {`。

### TC-WIN-06

**前置**
- 夹具 `slotCliRoot()`；`slot-acquire` 不带 `--queued`。

**步骤**
```bash
node scripts/rule-exec.mjs slot-acquire --rule demo --model m1 --session-id K1 --kind exec --root <root>
node scripts/rule-exec.mjs slot-acquire --rule demo --model m1 --session-id K2 --kind exec --root <root>
node scripts/rule-exec.mjs slot-acquire --rule demo --model m1 --session-id K3 --kind exec --root <root>
node scripts/rule-exec.mjs slot-acquire --rule demo --model m1 --session-id K4 --kind exec --root <root>
node scripts/rule-exec.mjs slot-release --rule demo --model m1 --session-id K1 --outcome ok --root <root>
node scripts/rule-exec.mjs slot-release --rule demo --model m1 --session-id K2 --outcome ok --root <root>
node scripts/rule-exec.mjs slot-release --rule demo --model m1 --session-id K3 --outcome ok --root <root>
node scripts/rule-exec.mjs slot-release --rule demo --model m1 --session-id K4 --outcome ok --root <root>
node scripts/rule-exec.mjs verify-scheduling --rule demo --root <root>
```
**预期**
- exit 0；`OK events=8 sessions=4 peak=4`；不含 `IDLE_SPIN`。
**判据**
- 通过 = exit 0 且无 IDLE_SPIN；失败 = 将缺 queued 当 `queued>0` 触发误报。依据：[rule-exec.mjs:2077](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L2077) `if (Number.isInteger(q) && q > 0) {`。

### TC-WIN-07

**前置**
- 夹具 `slotCliRoot()`；账本：
  `events = [acq A1, acq A2, acq A3, acq A4, release A1 queued 1, release A2, release A3, release A4]`，`peak:4`。

**步骤**
```bash
node scripts/rule-exec.mjs verify-scheduling --rule demo --root <root>
```
**预期**
- exit 1；stdout 含 `FAIL IDLE_SPIN release queued=1 未立即补位`；`IDLE_SPIN` 出现次数 1。
**判据**
- 通过 = exit 1 且命中「未立即补位」原文；失败 = D-01 改写后丢失 release 侧判据。依据：[rule-exec.mjs:2085](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L2085) `violations.push(\`IDLE_SPIN release queued=${q} 未立即补位 @${i}\`)` + spec §7 第 5 行（[spec:194](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design.md#L194)）。

### TC-WIN-08

**前置**
- 夹具 `slotCliRoot()`；账本：
  `events = [acq A1, acq A2, acq A3, acq A4, release A1 queued 1, stale-release A2, acq A5, release A3, release A4, release A5]`，`peak:4`。

**步骤**
```bash
node scripts/rule-exec.mjs verify-scheduling --rule demo --root <root>
```
**预期**
- exit 0；`OK events=10 sessions=5 peak=4`；不含 `IDLE_SPIN`。
**判据**
- 通过 = exit 0 且无 IDLE_SPIN；失败 = stale-release 穿插被误判为空转（回退到既有语义失败）。依据：[rule-exec.mjs:2082](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L2082) `// prune 会在下一次 acquire 前先行落 stale-release；reject 表示已尝试补位：均不算空转`。

### TC-WIN-09

**前置**
- 夹具 `slotCliRoot()`；账本：
  `events = [acq A1 queued 20, acq A2 queued 20, acq A3 queued 20, acq A4 queued 20, release A1 queued 20, acq A5 queued 20, release A2, release A3, release A4, release A5]`，`peak:4`。

**步骤**
```bash
node scripts/rule-exec.mjs verify-scheduling --rule demo --root <root>
```
**预期**
- exit 0；`OK events=10 sessions=5 peak=4`；不含 `IDLE_SPIN`。
**判据**
- 通过 = exit 0；失败 = 把「补位后新窗口段内最大 inFlight=4」误判为不足（说明段内最大取值错）。依据：spec §6.1「补位」段（[spec:134](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design.md#L134) `任一 release 且 \`queued>0\`，下一事件必须是 acquire 或 reject`）。

### TC-WIN-10

**前置**
- 夹具 `slotCliRoot()`；执行既有作业清单：4 个不带上限的 acquire → 第 5 个 `--queued 2`（exit 3）→ release J1 `--queued 1` → acquire J5 `--queued 0` → release J2/J3/J4/J5。

**步骤**
```bash
node --test scripts/rule-exec.test.mjs --test-name-pattern "TC-WIN-10"
```
**预期**
- 所有 `slot-acquire` 退出码符合预期（第 5 个为 3，其余 0）；`verify-scheduling` exit 0；stdout 匹配 `/OK .*peak=4/` 与 `/sessions=5/`；清账本后重跑第二次仍相同。
**判据**
- 通过 = 两次运行均 exit 0 且 peak=4、sessions=5；失败 = 任一断言漂移（AC-03 语义被改）。依据：既有用例 [rule-exec.test.mjs:2621](file:///d:/Seed/retro-skills/scripts/rule-exec.test.mjs#L2621) + AC-03（[spec:218](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design.md#L218)）。

### TC-WIN-11

**前置**
- 夹具 `slotCliRoot()`；手写账本：
  `events = [acq A1 queued 20, acq A2 queued 20, reject A3 queued 1, release A1, release A2]`，`peak:2`，`active:[]`。
- 说明：`slot-acquire` 只在 `active.length ≥ 4` 时才产生 reject（[slots.mjs:174](file:///d:/Seed/retro-skills/scripts/lib/slots.mjs#L174) `if (state.active.length >= SLOT_LIMIT) {`），故此处 `inFlight=2` 时出现 reject 属账本不自洽。

**步骤**
```bash
node scripts/rule-exec.mjs verify-scheduling --rule demo --root <root>
```
**预期**
- exit 1；stdout 含 `FAIL IDLE_SPIN`；`IDLE_SPIN` 出现次数恰为 1；不含 `UNPAIRED_RELEASE`。
**判据**
- 通过 = exit 1 且恰 1 条 IDLE_SPIN；失败 = exit 0（段内最大 inFlight=2 却未判）。理由：段内最大 inFlight=2，窗口未填满（queued>0 要求填到 4），故判空转。依据：spec §6.1 D-01 口径（[spec:138](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design.md#L138) `段内最大 \`inFlight\` 必须等于 4`）+ §7 窗口只占 2 槽行（[spec:191](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design.md#L191)）。

### TC-WIN-12

**前置**
- 夹具 `slotCliRoot()`；手写账本（模拟 3 槽降级轮：段内最大 inFlight=3、且误传了 `queued`）：
  `events = [acq A1 queued 20, acq A2 queued 20, acq A3 queued 20, release A1, release A2, release A3]`，`peak:3`，`active:[]`。
- 说明：账本 `limit` 恒为 4、无降级字段；据 R-07，机检无法区分「已降级」与「真不自洽」，本轮取舍是不自动豁免。

**步骤**
```bash
node scripts/rule-exec.mjs verify-scheduling --rule demo --root <root>
```
**预期**
- exit 1；stdout 含 `FAIL IDLE_SPIN`；`IDLE_SPIN` 出现次数恰为 1；不含 `UNPAIRED_RELEASE`。
**判据**
- 通过 = exit 1 且恰 1 条 IDLE_SPIN；失败 = exit 0。**这是 R-07 的已知限制，不得在本用例里改成自动豁免**；若实现引入降级豁免，本用例必须同步改为「先读 `concurrency-downgraded` 偏差再判」，不得静默放过。依据：spec §7 降级轮误传行（[spec:206](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design.md#L206)）+ R-07（[spec:247](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design.md#L247) `取舍：不自动豁免（豁免会让真正的 3 槽空转漏检）`）。

### TC-WIN-13

**前置**
- 夹具 `slotCliRoot()`；手写账本：
  `events = [acq A1 queued 20, acq A2 queued 20, reject A3 queued 1, acq A3 queued 20, acq A4 queued 20, release A1, release A2, release A3, release A4]`，`peak:4`，`active:[]`。
- 说明：段内 reject 出现在 `inFlight=2`，随后继续 acquire 补到 4；reject 不改变 `inFlight`，也不单独判定。

**步骤**
```bash
node scripts/rule-exec.mjs verify-scheduling --rule demo --root <root>
```
**预期**
- exit 0；stdout 末行 `OK events=9 sessions=4 peak=4`；不含 `IDLE_SPIN`。
**判据**
- 通过 = exit 0 且无 IDLE_SPIN；失败 = exit 1。**本用例锁定 P1-2 的取舍：reject 不单独判定，只看段内最大 inFlight；若实现改成逐条 reject 检查，本用例必红。** 依据：spec §6.1 D-01 口径 3（[spec:141](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design.md#L141) `reject 不改变 \`inFlight\`，也不单独判定`）+ §7 段内 reject 行（[spec:192](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design.md#L192)）+ 既有用例 [rule-exec.test.mjs:2661](file:///d:/Seed/retro-skills/scripts/rule-exec.test.mjs#L2661)。

## TC-GLB 组：跨 rule 全局 4 槽（D-03 / AC-04 / AC-05 / AC-06 / AC-07）

> 本节 `<acq>` = 写 `{action:'acquire', sessionId, kind:'exec', at}`，`<rel>` = `{action:'release', sessionId, kind:'exec', at}`；`t(n)` = `new Date(Date.UTC(2026,10,25,0,0,n)).toISOString()`（沿既有用例写法 [rule-exec.test.mjs:2527](file:///d:/Seed/retro-skills/scripts/rule-exec.test.mjs#L2527) `const t = (s) => new Date(Date.UTC(2026, 10, 25, 0, 0, s)).toISOString()`）。

### TC-GLB-01

**前置**
- 夹具 `twoRuleRoot()`；只调用一次 `--rules a`。

**步骤**
```bash
node scripts/rule-exec.mjs verify-scheduling --rules a --root <root>
```
**预期**
- exit 2；stderr 含 `InvalidInput: --rules 至少给 2 条 rule（单 rule 用 --rule）`；stdout 无 `OK`/`FAIL`。
**判据**
- 通过 = exit 2 且 stderr 命中该原文；失败 = exit 0/1 或读取账本后再报错。依据：AC-04（[spec:219](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design.md#L219)）+ [rule-exec.mjs:2107](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L2107)。

### TC-GLB-02

**前置**
- 夹具 `twoRuleRoot()`；两个账本均存在。

**步骤**
```bash
node scripts/rule-exec.mjs verify-scheduling --rules a,a --root <root>
```
**预期**
- exit 2；stderr 含 `至少给 2 条 rule`（去重后长度仍为 1）。
**判据**
- 通过 = exit 2 且 `Set` 去重生效；失败 = 把 `a,a` 当 2 条 rule 通过。依据：[rule-exec.mjs:2106](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L2106) `new Set(...)`。

### TC-GLB-03

**前置**
- 夹具 `twoRuleRoot()`；只写 `a` 的账本，删除/不建 `b` 的 `scheduling.json`。

**步骤**
```bash
node scripts/rule-exec.mjs verify-scheduling --rules a,b --root <root>
```
**预期**
- exit 2；stderr 含 `无调度账本：`，且 `String(stderr).replace(/\\/g, '/').endsWith('/b/execution/scheduling.json')` 为真（等价正则 `/[\\/]b[\\/]execution[\\/]scheduling\.json/`，不依赖平台分隔符）；stdout 无 `OK rules=2`。
**判据**
- 通过 = exit 2 且点名缺失文件和 rule b（路径断言平台无关）；失败 = 跳过缺失 rule 继续核（静默降级）。依据：AC-05（[spec:220](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design.md#L220)）+ [rule-exec.mjs:2112](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L2112)。

### TC-GLB-04

**前置**
- 夹具 `twoRuleRoot()`；把 `a` 的 `scheduling.json` 写成 `{bad json`。

**步骤**
```bash
node scripts/rule-exec.mjs verify-scheduling --rules a,b --root <root>
```
**预期**
- exit 2；stderr 含 `调度账本不可解析：`；stdout 无 `FAIL`/`OK`。
**判据**
- 通过 = exit 2 且命中原文；失败 = 把坏账本当空账本继续核。依据：[rule-exec.mjs:2117](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L2117) `throw fail(2, \`调度账本不可解析：${file}\`)` + spec §7（[spec:196](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design.md#L196)）。

### TC-GLB-05

**前置**
- 夹具 `twoRuleRoot()`；`a` 账本含一条 `{action:'acquire', sessionId:'A1', kind:'exec', at:'nope'}`；`b` 正常一对 acquire/release。

**步骤**
```bash
node scripts/rule-exec.mjs verify-scheduling --rules a,b --root <root>
```
**预期**
- exit 2；stderr 含 `账本事件 at 非法：` 与 `"nope"`；stdout 无 `OVER_ISSUE_GLOBAL`。
**判据**
- 通过 = exit 2 且命中原文；失败 = 把非法 at 当同一时刻处理。依据：AC-06（[spec:221](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design.md#L221)）+ [rule-exec.mjs:2123](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L2123)。

### TC-GLB-06

**前置**
- 夹具 `twoRuleRoot()`；`a` 账本含一条 acquire 事件但省略 `at` 字段；`b` 正常。

**步骤**
```bash
node scripts/rule-exec.mjs verify-scheduling --rules a,b --root <root>
```
**预期**
- exit 2；stderr 含 `账本事件 at 非法：`，`JSON.stringify(ev.at)` 段为 `undefined`。
**判据**
- 通过 = exit 2 且点名 `undefined`；失败 = 缺 at 被静默当作有效时间。依据：[rule-exec.mjs:2123](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L2123) + [rule-report.mjs:1525](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L1525) `if (!Number.isFinite(t)) return null`（同口径）。

### TC-GLB-07

**前置**
- 夹具 `twoRuleRoot()`；`a` 写 `acq A0@0, acq A1@1, acq A2@2, rel A0@3, rel A1@4, rel A2@5`；`b` 写 `acq B0@0, acq B1@1, acq B2@2, rel B0@9, rel B1@10, rel B2@11`。

**步骤**
```bash
node scripts/rule-exec.mjs verify-scheduling --rules a,b --root <root>
```
**预期**
- exit 1；stdout 含 `FAIL OVER_ISSUE_GLOBAL inFlight=6`；末行 `verify-scheduling --rules: … events=12 peak=6`。
**判据**
- 通过 = exit 1 且 `OVER_ISSUE_GLOBAL` 出现、峰值 6；失败 = 只按单 rule 各 4 放行。依据：AC-07（[spec:222](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design.md#L222)）+ [rule-exec.mjs:2141](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L2141)。

### TC-GLB-08

**前置**
- 夹具 `twoRuleRoot()`；`a` 在 t0–t5 完成 3 个并发，`b` 在 t6–t11 完成 3 个并发（沿既有用例 [rule-exec.test.mjs:2544](file:///d:/Seed/retro-skills/scripts/rule-exec.test.mjs#L2544) `const ok = mkdtempSync(join(tmpdir(), 'global-slot-'))`）。

**步骤**
```bash
node scripts/rule-exec.mjs verify-scheduling --rules a,b --root <root>
```
**预期**
- exit 0；stdout 首行 `OK rules=2 events=12 peak=3`。
**判据**
- 通过 = exit 0 且 `^OK rules=2`；失败 = 分时执行被判超发。依据：AC-07（[spec:222](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design.md#L222)）+ [rule-exec.mjs:2154](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L2154)。

### TC-GLB-09

**前置**
- 夹具 `twoRuleRoot()`；两次子场景：
  - A：`a` 2 个 acquire、`b` 2 个 acquire（同刻交错），随后全部释放；
  - B：`b` 改为 3 个 acquire（合计 5），随后全部释放。

**步骤**
```bash
node scripts/rule-exec.mjs verify-scheduling --rules a,b --root <root>
```
**预期**
- A：exit 0，`OK rules=2 … peak=4`；
- B：exit 1，stdout 含 `OVER_ISSUE_GLOBAL inFlight=5`。
**判据**
- 通过 = 4 过 5 不过；失败 = 阈值写成 `>=4` 或 `>5`（两侧任一误判）。依据：[rule-exec.mjs:2141](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L2141) `if (inFlight > SLOT_LIMIT)` + [slots.mjs:8](file:///d:/Seed/retro-skills/scripts/lib/slots.mjs#L8) `export const SLOT_LIMIT = 4`。

### TC-GLB-10

**前置**
- 夹具 `twoRuleRoot()`；`a` 在 t0..t3 占 4 槽，t10 释放 A1；`b` 在 t10 acquire B1；`a` 在 t11..t13 释放 A2..A4；`b` 在 t14 释放 B1。

**步骤**
```bash
node scripts/rule-exec.mjs verify-scheduling --rules a,b --root <root>
```
**预期**
- exit 0；`OK rules=2 events=10 peak=4`；不含 `OVER_ISSUE_GLOBAL`。
**判据**
- 通过 = exit 0 且 peak=4；失败 = 同刻 acquire 先于 release 导致 peak=5（排序口径被改）。依据：[rule-exec.mjs:2126](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L2126) `merged.sort((a, b) => {`（同刻 release 先）。

### TC-GLB-11

**前置**
- 夹具 `twoRuleRoot()`；`a`：`acq S1@0, rel S1@3`；`b`：`acq S1@1, rel S1@2`（同一 sessionId，两条 rule 各自闭合）。

**步骤**
```bash
node scripts/rule-exec.mjs verify-scheduling --rules a,b --root <root>
```
**预期**
- exit 0；`OK rules=2 events=4 peak=2`；不含 `UNPAIRED_RELEASE`/`UNCLOSED`。
**判据**
- 通过 = exit 0；失败 = 全局键丢了 `rule` 导致跨 rule 误配对（出现 UNPAIRED/UNCLOSED）。依据：spec §6.6（[spec:168](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design.md#L168) `全局键 = \`rule|sessionId|kind\``）+ [rule-exec.mjs:2136](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L2136) `const key = \`${ev.rule}|${ev.sessionId}|${ev.kind}\``。

### TC-GLB-12

**前置**
- 夹具 `twoRuleRoot()`；`a`：只有 `acq A1@0`（无释放）；`b`：`acq B1@1, rel B1@2`。

**步骤**
```bash
node scripts/rule-exec.mjs verify-scheduling --rules a,b --root <root>
```
**预期**
- exit 1；stdout 含 `FAIL UNCLOSED a|A1|exec ×1`；末行含 `项缺陷`。
**判据**
- 通过 = exit 1 且 UNCLOSED 点名 a/A1；失败 = 未闭合被忽略。依据：[rule-exec.mjs:2148](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L2148) `for (const [key, n] of open) if (n > 0) violations.push(\`UNCLOSED ${key} ×${n}\`)`。

### TC-GLB-13

**前置**
- 夹具 `twoRuleRoot()`；`a`、`b` 各一对合法 acquire/release；分别用两种写法调用。

**步骤**
```bash
node scripts/rule-exec.mjs verify-scheduling --rules "a, b" --root <root>
node scripts/rule-exec.mjs verify-scheduling --rules "a,,b" --root <root>
```
**预期**
- 两次均 exit 0；均 `OK rules=2 …`。
**判据**
- 通过 = 两次都 exit 0 且 rules=2；失败 = 空格未 trim 或空项被当成第三/缺省 rule 导致 exit 2。依据：[rule-exec.mjs:2106](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L2106) `.map((s) => s.trim()).filter(Boolean)`。

### TC-GLB-14

**前置**
- 夹具 `twoRuleRoot()`；`a`、`b` 各一对合法 acquire/release（账本可读，用于排除「因读账本才报错」）。

**步骤**
```bash
node scripts/rule-exec.mjs verify-scheduling --rules a,b --rule a --root <root>
```
**预期**
- exit 2；stderr 含「互斥」；stdout 不含 `OK`/`FAIL`；两份 `scheduling.json` 内容不变（未读即拒，属于前置错误）。
**判据**
- 通过 = exit 2 且 stderr 命中「互斥」、stdout 无结论行；失败 = 静默让 `--rules` 优先（exit 0/1），或先读账本再报另一类错。依据：D-05 完成形态（[spec:182](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design.md#L182) `同给 exit 2，stderr 含「互斥」，stdout 无 \`OK\`/\`FAIL\``）+ AC-14（[spec:229](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design.md#L229)）+ §6.6（[spec:170](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design.md#L170)）。

## TC-DOC 组：SKILL 命令表与失败补步表（D-02 / AC-08）

> 落点 `scripts/rule-exec.test.mjs`；用例体用 `fs.readFileSync` 读 `skills/rule-eval/SKILL.md`，用正则断言表格行/单元格，不依赖 shell 的 grep。

### TC-DOC-01

**前置**
- 只读 `skills/rule-eval/SKILL.md`；不建夹具。

**步骤**
```bash
node --test scripts/rule-exec.test.mjs --test-name-pattern "TC-DOC-01"
```
**预期**
- 测试从 SKILL 文本中取首列为 `` `rule-exec verify-scheduling` `` 的表行，断言该行含 `--rules` 且同时含 `--rule`；断言通过、exit 0。
**判据**
- 通过 = 该行同时出现两个参数；失败 = 只有 `--rule`（当前 D-02 状态即失败，属预期的红测）。依据：AC-08（[spec:223](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design.md#L223)）+ 现表行 [SKILL.md:137](file:///d:/Seed/retro-skills/skills/rule-eval/SKILL.md#L137)。

### TC-DOC-02

**前置**
- 只读 `skills/rule-eval/SKILL.md`。

**步骤**
```bash
node --test scripts/rule-exec.test.mjs --test-name-pattern "TC-DOC-02"
```
**预期**
- 在「失败补步表」（表头 `| 报错含 | 回退动作 |`）中取首列含 `OVER_ISSUE_GLOBAL` 的行，断言存在且第二列非空；exit 0。
**判据**
- 通过 = 行存在且回退动作非空；失败 = 缺行（当前状态即失败，预期红测）。依据：AC-08（[spec:223](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design.md#L223)）+ 现表无此行（[SKILL.md:84](file:///d:/Seed/retro-skills/skills/rule-eval/SKILL.md#L84) `| 报错含 | 回退动作 |`）。

### TC-DOC-03

**前置**
- 工作区为 D-02 落地后的状态。

**步骤**
```bash
node scripts/check-all.mjs
```
**预期**
- exit 0；stdout 含 `④ markdown 检查通过`；不含 `表格列数不一致`；末行 `check 全部通过`。
**判据**
- 通过 = 三点同时成立；失败 = ④ 段报列数不一致（新增单元格漏竖线/多一列）。依据：D-02 完成形态（[spec:179](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design.md#L179) `表格列数不变`）+ [check-all.mjs:302](file:///d:/Seed/retro-skills/scripts/check-all.mjs#L302) `表格列数不一致（表头 ${head.length} 列，该行 ${n} 列）`。

### TC-DOC-04

**前置**
- 只读 SKILL 文本；D-02 落地后。

**步骤**
```bash
node --test scripts/rule-exec.test.mjs --test-name-pattern "TC-DOC-04"
```
**预期**
- 失败补步表所有数据行的单元格数 == 表头列数（2）；`OVER_ISSUE_GLOBAL` 行第二列含可执行回退动作，且至少包含 `verify-scheduling` 字样（与 AC-08 示例「重跑 `verify-scheduling --rules`」一致）。
**判据**
- 通过 = 列数相等且回退动作含 `verify-scheduling`；失败 = 三列行、缺 `verify-scheduling`、或回退动作写成空泛口号。依据：AC-08（[spec:223](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design.md#L223)）+ [check-all.mjs:288](file:///d:/Seed/retro-skills/scripts/check-all.mjs#L288) `检查 4.2 · 表格列数一致性`。

### TC-DOC-05

**前置**
- 只读 `skills/rule-eval/SKILL.md`；D-02 落地后。不建夹具。断言位置按 AC-08 固定为「4 槽上限与降级线」节。

**步骤**
```bash
node --test scripts/rule-exec.test.mjs --test-name-pattern "TC-DOC-05"
```
**预期**
- 截取 `### 4 槽上限与降级线` 到下一个 `###` 之间的正文，断言该段内同时出现「降级」与 `--queued`，且语义为「不传」（正则 `降级[\s\S]*?不传[\s\S]*?--queued`；「不再传 / 去掉 `--queued`」等等价表述也放行，但必须同时含「降级」「--queued」「不传/不再/去掉」三要素）；exit 0。
**判据**
- 通过 = 该节命中「不传 `--queued`」或等价表述；失败 = 缺该约定（当前 D-02 前状态即失败，属预期红测）。依据：AC-08（[spec:221](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design.md#L221) `「4 槽上限与降级线」节…写明降级轮不传 \`--queued\``）+ §6.1 口径 5（[spec:141](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design.md#L141)）+ [SKILL.md:104](file:///d:/Seed/retro-skills/skills/rule-eval/SKILL.md#L104)（该节标题）。

## TC-RPT 组：报告调度模式 / 性能归因 / SLOW（FR-05 / FR-06 / FR-10 / AC-09）

> 落点 `scripts/rule-report.test.mjs`；夹具沿 `seedTimedRound({peak, roundMs})` + `renderSeeded(root, reportRel)`（[rule-report.test.mjs:1894](file:///d:/Seed/retro-skills/scripts/rule-report.test.mjs#L1894)、[:1931](file:///d:/Seed/retro-skills/scripts/rule-report.test.mjs#L1931)）。需要非 4 的 peak 时，用例内重写 `scheduling.json` 为 `writeSched(..., {peak, events})`。

### TC-RPT-01

**前置**
- `seedTimedRound({ peak: 4, roundMs: 600000 })`。

**步骤**
```bash
node --test scripts/rule-report.test.mjs --test-name-pattern "TC-RPT-01"
```
**预期**
- 渲染文本匹配 `/^> 调度模式：窗口化（peak 4）$/m`。
**判据**
- 通过 = 该行逐字成立；失败 = 写成串行/未度量或 peak 值不符。依据：[rule-report.mjs:475](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L475) `peakForMode >= 2 ? \`窗口化（peak ${peakForMode}）\`` + 模板 [report-template.md:14](file:///d:/Seed/retro-skills/skills/rule-eval/assets/report-template.md#L14)。

### TC-RPT-02

**前置**
- `seedTimedRound({ peak: 4, roundMs: 600000 })` 后重写账本为 2 对 acquire/release、`peak:2`。

**步骤**
```bash
node --test scripts/rule-report.test.mjs --test-name-pattern "TC-RPT-02"
```
**预期**
- `/^> 调度模式：窗口化（peak 2）$/m`。
**判据**
- 通过 = peak=2 判窗口化；失败 = 实现成 `>2` 才窗口化（≥2 边界被写成严格大于）。依据：[rule-report.mjs:477](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L477) `peakForMode >= 2`。

### TC-RPT-03

**前置**
- 同上，重写账本为 1 对 acquire/release、`peak:1`。

**步骤**
```bash
node --test scripts/rule-report.test.mjs --test-name-pattern "TC-RPT-03"
```
**预期**
- `/^> 调度模式：串行（peak 1）$/m`。
**判据**
- 通过 = 串行分支命中；失败 = peak=1 被判窗口化。依据：[rule-report.mjs:480](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L480) `peakForMode === 1 ? '串行（peak 1）'`。

### TC-RPT-04

**前置**
- `seedTimedRound({ peak: 4, roundMs: 600000 })` 后删除 `execution/scheduling.json`。

**步骤**
```bash
node --test scripts/rule-report.test.mjs --test-name-pattern "TC-RPT-04"
```
**预期**
- 渲染文本含 `> 调度模式：未度量（scheduling.json 缺 peak）`；且状态行含 `INCOMPLETE（SLOW）`（roundMs=600000，peak 回退 4）。
**判据**
- 通过 = 两条同时成立；失败 = 缺账本被当成 peak=1/0，或 SLOW 未按 4 判。依据：spec §7（[spec:202](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design.md#L202)）+ [rule-report.mjs:475](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L475)、[:1552](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L1552) `const p = peak ?? 4`。

### TC-RPT-05

**前置**
- `seedTimedRound({ peak: 4, roundMs: 600000 })` 后把账本重写为 `{limit:4,active:[],peak:0,events:[]}`。

**步骤**
```bash
node --test scripts/rule-report.test.mjs --test-name-pattern "TC-RPT-05"
```
**预期**
- 渲染文本含 `> 调度模式：未度量（本轮无占槽事件）`。
- 同一渲染文本的状态行含 `状态：INCOMPLETE（SLOW）`（roundMs=600000，peak=0 按 4 判，D-04）。
**判据**
- 通过 = 两条同时成立；失败 = 文案与「缺 peak」混淆，或 peak=0 仍按 0 走 780000ms 阈值（不 SLOW）。依据：AC-13（[spec:228](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design.md#L228)）+ D-04（[spec:181](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design.md#L181) `peak=0 且 600000ms → \`INCOMPLETE（SLOW）\`；报告文案仍为「未度量」`）+ §6.4（[spec:154](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design.md#L154) `\`peak\` 缺失或为 0（账本存在但无占槽事件）都算「峰值不可算」，按 4 处理`）。

### TC-RPT-06

**前置**
- `seedTimedRound({ peak: 4, roundMs: 600000 })`。

**步骤**
```bash
node --test scripts/rule-report.test.mjs --test-name-pattern "TC-RPT-06"
```
**预期**
- 渲染文本匹配 `/性能归因：模型速度（U .+ \/ E .+ \/ P .+ \/ T /`；同段含 `编排因子（会话秒 ` 且含 `peak 4`。
**判据**
- 通过 = 两因子两段都在且 peak 值正确；失败 = 任一段缺失或 peak 未带入。依据：[rule-report.mjs:232](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L232) `> 性能归因：模型速度（…）/ 编排因子（…）` + 模板 [report-template.md:16](file:///d:/Seed/retro-skills/skills/rule-eval/assets/report-template.md#L16)。

### TC-RPT-07

**前置**
- `seedTimedRound({ peak: 4, roundMs: 600000 })`。

**步骤**
```bash
node --test scripts/rule-report.test.mjs --test-name-pattern "TC-RPT-07"
```
**预期**
- 渲染文本匹配 `/状态：INCOMPLETE（SLOW）/`。
**判据**
- 通过 = 600000ms 且 peak=4 命中 SLOW；失败 = 阈值写成 `>600000`（边界漏判）。依据：[rule-report.mjs:1553](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L1553) `(p >= 4 && roundMs >= 600000)`。

### TC-RPT-08

**前置**
- `seedTimedRound({ peak: 4, roundMs: 720000 })` 后重写账本为 3 对 acquire/release、`peak:3`。

**步骤**
```bash
node --test scripts/rule-report.test.mjs --test-name-pattern "TC-RPT-08"
```
**预期**
- 渲染文本不含 `SLOW`；含 `3 并发，10–13 min`（破折号允许 `–` 或 `-`）。
**判据**
- 通过 = 12min 在 3 并发下不 SLOW 且写性能对照；失败 = 错用 4 并发 600000 阈值。依据：[rule-report.mjs:472](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L472) `> 性能对照：${roundGates.peak} 并发，10–13 min` + [rule-report.mjs:1553](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L1553) `(p <= 3 && roundMs >= 780000)`。

## TC-BUD 组：预算与积分记账（FR-03 / FR-07 / AC-10 / AC-11）

> 落点 `scripts/rule-report.test.mjs`；报告夹具 `fullFixture()`，`REAL_RULE=evidence-before-conclusion`、`REAL_MODEL=DeepSeek-V4.1-Flash`（[rule-report.test.mjs:736](file:///d:/Seed/retro-skills/scripts/rule-report.test.mjs#L736) `const REAL_RULE = 'evidence-before-conclusion'`）。

### TC-BUD-01

**前置**
- `fullFixture()`；`--init --budget 50`。

**步骤**
```bash
node scripts/rule-report.mjs --rule evidence-before-conclusion --model DeepSeek-V4.1-Flash --root <root> --add-credits --session-id W1 --credits 2.5 --estimated
```
**预期**
- exit 0；`<reportDir>/budget.json` 的 `entries[0]` 恰含键 `credits/sessionId/estimated/at`，值为 `2.5 / 'W1' / true / <ISO 串>`；`spent === 2.5`。
**判据**
- 通过 = 四字段齐全且 estimated 为 true；失败 = 丢字段或把估算并入实测。依据：spec §6.2（[spec:145](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design.md#L145)）+ [rule-report.mjs:1320](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L1320) `entries: [...(state.entries ?? []), { credits, sessionId, estimated: estimated ?? false, at: now.toISOString() }]`。

### TC-BUD-02

**前置**
- `fullFixture()`；`--init --budget 13`。

**步骤**
```bash
node scripts/rule-report.mjs --rule evidence-before-conclusion --model DeepSeek-V4.1-Flash --root <root> --add-credits --session-id S1 --credits 11.7
node scripts/rule-report.mjs --rule evidence-before-conclusion --model DeepSeek-V4.1-Flash --root <root> --add-credits --session-id S2 --credits 0.3
```
**预期**
- 第 1 次 exit 0、stdout 含 `BUDGET_WARN`，`budget.json.warnedAt` 非空；第 2 次 exit 0、stdout 不含 `BUDGET_WARN`、`warnedAt` 与第 1 次相同。
**判据**
- 通过 = 只告警一次且 warnedAt 不漂移；失败 = 第二次再告警或整数分比较错（11.7×100 浮点）。依据：spec §5.3（[spec:120](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design.md#L120)）+ [rule-report.mjs:1312](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L1312)。

### TC-BUD-03

**前置**
- `fullFixture()`；`--init --budget 50`；`--add-credits` 45 再 5。

**步骤**
```bash
node --test scripts/rule-report.test.mjs --test-name-pattern "TC-BUD-03"
```
**预期**
- `--finish` exit 0；stdout 含 `BUDGET_EXCEEDED`；报告文本含 `状态：INCOMPLETE` 与 `BUDGET_EXCEEDED`。
**判据**
- 通过 = 三点同时成立；失败 = finish 因超预算 exit 2（收尾被拦）。依据：AC-10（[spec:225](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design.md#L225)）+ [rule-report.mjs:1330](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L1330) `export function budgetGate(...)`（恒 `ok:true`）。

### TC-BUD-04

**前置**
- `slotCliRoot()`；把 `eval-run.json.reportDir` 指向 `<root>/docs/reports/evaluation/rule/20260101000000-demo-four-dim` 并写 `budget.json = {limit:50,spent:50,entries:[{credits:50}]}`。

**步骤**
```bash
node scripts/rule-exec.mjs slot-acquire --rule demo --model m1 --session-id S1 --kind exec --root <root>
```
**预期**
- exit 2；stderr 含 `BUDGET_EXCEEDED: 已用 50 ≥ 上限 50`；`<execDir>/scheduling.json` 不存在。
**判据**
- 通过 = exit 2 且账本未生成；失败 = 先占槽后查预算（账本被写）。依据：AC-11（[spec:226](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design.md#L226)）+ [rule-exec.mjs:2014](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L2014)。

### TC-BUD-05

**前置**
- `fullFixture()`；`--init --budget 50`，不登记积分。

**步骤**
```bash
node --test scripts/rule-report.test.mjs --test-name-pattern "TC-BUD-05"
```
**预期**
- `--finish` exit 0；报告文本含 `未登记用量`，状态不为因预算产生的 INCOMPLETE。
**判据**
- 通过 = 零用量不阻断收尾且文案正确；失败 = 出现 `BUDGET_UNMEASURED` 或 finish exit 2。依据：spec §7（[spec:208](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design.md#L208)）+ [rule-report.mjs:269](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L269)。

### TC-BUD-06

**前置**
- `fullFixture()`；`--init --budget 50`；`ageRound()`；`--finish` exit 0。

**步骤**
```bash
node scripts/rule-report.mjs --rule evidence-before-conclusion --model DeepSeek-V4.1-Flash --root <root> --add-credits --session-id S9 --credits 1
```
**预期**
- exit 2；stderr 含 `本轮已收尾：先跑 --init 开新轮`；`budget.json` 的 `spent`/`entries` 不变。
**判据**
- 通过 = exit 2 且账本零变化；失败 = 收尾后仍可补记。依据：spec §7（[spec:209](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design.md#L209)）+ [rule-report.mjs:1303](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L1303)。

### TC-BUD-07

**前置**
- `slotCliRoot()`；两次子场景：`spent:49.9` 与 `spent:50`（`limit:50`）。

**步骤**
```bash
node scripts/rule-exec.mjs slot-acquire --rule demo --model m1 --session-id S1 --kind exec --root <root>
```
**预期**
- `49.9`：exit 0，`scheduling.json` 生成；
- `50`：exit 2，stderr 含 `BUDGET_EXCEEDED`。
**判据**
- 通过 = 49.9 放行、50 拦截；失败 = 提前拦截（`>`）或滞后放行（`>` 写成 `>` 比较错）。依据：[rule-exec.mjs:2013](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L2013) `(budget.spent ?? 0) >= budget.limit` + 既有用例 [rule-exec.test.mjs:2595](file:///d:/Seed/retro-skills/scripts/rule-exec.test.mjs#L2595)。

### TC-BUD-08

**前置**
- `fullFixture()`；`--init --no-budget`。

**步骤**
```bash
node scripts/rule-report.mjs --rule evidence-before-conclusion --model DeepSeek-V4.1-Flash --root <root> --add-credits --session-id S1 --credits 10
```
**预期**
- exit 2；stderr 含 `BUDGET_DISABLED`；不生成 `budget.json`。
**判据**
- 通过 = exit 2 且无账本；失败 = 关闭预算后仍可计费。依据：[rule-report.mjs:1306](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L1306) `BUDGET_DISABLED：本轮未设预算（--init 时给 --budget）` + [SKILL.md:161](file:///d:/Seed/retro-skills/skills/rule-eval/SKILL.md#L161) `\`BUDGET_DISABLED\``。

### TC-BUD-09

**前置**
- `fullFixture()`；`--init --budget 50`；`--add-credits` 10（实测）与 3.5 `--estimated`；`ageRound()`；`--finish`。

**步骤**
```bash
node --test scripts/rule-report.test.mjs --test-name-pattern "TC-BUD-09"
```
**预期**
- 报告文本匹配 `/实测 10 \/ 估算 3\.5 \/ 上限 50/`。
**判据**
- 通过 = 三分行数值与顺序正确；失败 = 估算并入实测或顺序漂移。依据：[rule-report.mjs:269](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L269) `实测 ${creditsSum(false)} / 估算 ${creditsSum(true)} / 上限 ${budget.limit}`。

## TC-SLOT 组：槽位与账本不变量（E-01 / E-03 / §5.2 / §7）

### TC-SLOT-01

**前置**
- 夹具 `slotCliRoot()`。

**步骤**
```bash
node scripts/rule-exec.mjs slot-acquire --rule demo --model m1 --session-id S1 --kind exec --root <root>   # S2/S3/S4 同
node scripts/rule-exec.mjs slot-acquire --rule demo --model m1 --session-id S5 --kind exec --root <root>
```
**预期**
- 第 5 个 exit 3、stderr 含 `SLOTS_FULL: 4 个槽位已满`；读 `scheduling.json`：`active.length === 4`、`peak === 4`、`events` 末项 `action === 'reject'` 且 `sessionId === 'S5'`。
**判据**
- 通过 = 退出码 3 且 reject 事件落账、active/peak 不变；失败 = exit 2 或 reject 改了 peak。依据：spec §7（[spec:195](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design.md#L195)）+ [slots.mjs:174](file:///d:/Seed/retro-skills/scripts/lib/slots.mjs#L174)。

### TC-SLOT-02

**前置**
- 同 TC-SLOT-01 首个 acquire 后。

**步骤**
```bash
node scripts/rule-exec.mjs slot-acquire --rule demo --model m1 --session-id S1 --kind exec --root <root>
```
**预期**
- exit 2；stderr 含 `SESSION_ACTIVE: S1/exec 已在槽位中`。
**判据**
- 通过 = exit 2 且命中原文；失败 = 被满槽判定掩盖（应先报 SESSION_ACTIVE）。依据：[slots.mjs:170](file:///d:/Seed/retro-skills/scripts/lib/slots.mjs#L170) + [spec:114](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design.md#L114)。

### TC-SLOT-03

**前置**
- 同一 `(S1, exec)` 已完成 acquire/release 两轮。

**步骤**
```bash
node scripts/rule-exec.mjs slot-acquire --rule demo --model m1 --session-id S1 --kind exec --root <root>
```
**预期**
- exit 2；stderr 含 `REDISPATCH_LIMIT: S1/exec 本轮已派发 2 次`。
**判据**
- 通过 = 第 3 次占槽被拒；失败 = 允许无上限重派。依据：[slots.mjs:173](file:///d:/Seed/retro-skills/scripts/lib/slots.mjs#L173) + 既有用例 [rule-exec.test.mjs:2560](file:///d:/Seed/retro-skills/scripts/rule-exec.test.mjs#L2560)。

### TC-SLOT-04

**前置**
- 空账本（无 acquire）。

**步骤**
```bash
node scripts/rule-exec.mjs slot-release --rule demo --model m1 --session-id X1 --outcome ok --root <root>
```
**预期**
- exit 2；stderr 含 `未找到活跃槽位：X1`。
**判据**
- 通过 = exit 2；失败 = 凭空补 release 事件。依据：[slots.mjs:197](file:///d:/Seed/retro-skills/scripts/lib/slots.mjs#L197)。

### TC-SLOT-05

**前置**
- 夹具 `slotCliRoot()`；写 `scheduling.json` 内容为 `{bad json`。

**步骤**
```bash
node scripts/rule-exec.mjs slot-acquire --rule demo --model m1 --session-id S1 --kind exec --root <root>
```
**预期**
- exit 2；stderr 含 `调度账本损坏：` 与 `不是合法 JSON`。
**判据**
- 通过 = exit 2；失败 = 覆盖坏账本继续写。依据：spec §7（[spec:196](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design.md#L196)）+ [slots.mjs:53](file:///d:/Seed/retro-skills/scripts/lib/slots.mjs#L53)。

### TC-SLOT-06

**前置**
- 写 `scheduling.json` 为 `{limit:4,active:[]}`（缺 peak/events）。

**步骤**
```bash
node scripts/rule-exec.mjs slot-acquire --rule demo --model m1 --session-id S1 --kind exec --root <root>
```
**预期**
- exit 2；stderr 含 `结构不合规（需 limit/active/peak/events）`。
**判据**
- 通过 = exit 2 且命中四字段要求；失败 = 缺字段被默认补齐。依据：[slots.mjs:62](file:///d:/Seed/retro-skills/scripts/lib/slots.mjs#L62)。

### TC-SLOT-07

**前置**
- 手写账本：`events = [acq S1 exec @t0（不带 roundId）, rel S1 exec @t1（不带 roundId）]`，`peak:1`。

**步骤**
```bash
node scripts/rule-exec.mjs verify-scheduling --rule demo --root <root>
```
**预期**
- exit 0；`OK events=2 sessions=1 peak=1`。
**判据**
- 通过 = exit 0；失败 = 因缺 roundId 判 DOUBLE/UNPAIRED（配对键被改成含 roundId）。依据：spec §7（[spec:210](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design.md#L210)）+ [rule-exec.mjs:2064](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L2064) `const key = \`${ev?.sessionId}|${ev?.kind}\``。

### TC-SLOT-08

**前置**
- 夹具 `slotCliRoot()`；预先 `mkdirSync(<execDir>/scheduling.lock)`，不修改 mtime（新鲜锁）。

**步骤**
```bash
node scripts/rule-exec.mjs slot-acquire --rule demo --model m1 --session-id S1 --kind exec --root <root>
```
**预期**
- 约 70ms 重试后 exit 2；stderr 含 `调度账本被占用：`。
**判据**
- 通过 = exit 2 且耗时覆盖 3 次重试；失败 = 未重试直接报错或误清新鲜锁。依据：spec §7（[spec:197](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design.md#L197)）+ [slots.mjs:92](file:///d:/Seed/retro-skills/scripts/lib/slots.mjs#L92)。

### TC-SLOT-09

**前置**
- 夹具 `slotCliRoot()`；`mkdirSync(<execDir>/scheduling.lock)` 后用 `utimesSync` 把 mtime 设为 40 秒前（> `LOCK_STALE_MS=30_000`）。

**步骤**
```bash
node scripts/rule-exec.mjs slot-acquire --rule demo --model m1 --session-id S1 --kind exec --root <root>
```
**预期**
- exit 0；stdout 含 `"peak":1`；`scheduling.lock` 目录已不存在；`scheduling.json` 有一条 acquire。
**判据**
- 通过 = 陈旧锁被清理且占槽成功；失败 = 陈旧锁导致永久 exit 2。依据：[slots.mjs:15](file:///d:/Seed/retro-skills/scripts/lib/slots.mjs#L15) `const LOCK_STALE_MS = 30_000` + [slots.mjs:86](file:///d:/Seed/retro-skills/scripts/lib/slots.mjs#L86)。

## TC-TMO 组：单会话超时线（FR-08 / E-02 / E-03）

### TC-TMO-01

**前置**
- 夹具 `slotCliRoot()`；两次：acquire S1 exec 后把 `active[0].startedAt` 改为 `now-130000`／`now-140000`。

**步骤**
```bash
node scripts/rule-exec.mjs slot-release --rule demo --model m1 --session-id S1 --outcome ok --root <root>
```
**预期**
- 130s：`deviations.json` 不含 `session-timeout`；
- 140s：含一条 `{kind:'session-timeout', sessionId:'S1', slotKind:'exec', expectedMs:135000}` 且 `elapsedMs > 135000`。
**判据**
- 通过 = 两侧结论正确；失败 = 阈值写成 120s/180s 或 `>=`/`>` 反向。依据：[slots.mjs:11](file:///d:/Seed/retro-skills/scripts/lib/slots.mjs#L11) + [slots.mjs:203](file:///d:/Seed/retro-skills/scripts/lib/slots.mjs#L203)。

### TC-TMO-02

**前置**
- 同 TC-TMO-01，`--kind replay`；startedAt 改为 `now-60000`／`now-70000`。

**步骤**
```bash
node scripts/rule-exec.mjs slot-release --rule demo --model m1 --session-id P1 --outcome ok --root <root>
```
**预期**
- 60s：不记偏差；
- 70s：记 `session-timeout` 且 `expectedMs === 67500`，`elapsedMs > 67500`。
**判据**
- 通过 = 两侧成立；失败 = replay 线错用 135000 或 90000。依据：[slots.mjs:11](file:///d:/Seed/retro-skills/scripts/lib/slots.mjs#L11)（replay 67500）+ 既有用例 [rule-exec.test.mjs:2502](file:///d:/Seed/retro-skills/scripts/rule-exec.test.mjs#L2502)。

### TC-TMO-03

**前置**
- 无夹具（纯常量断言）。

**步骤**
```bash
node --test scripts/rule-exec.test.mjs --test-name-pattern "TC-TMO-03"
```
**预期**
- `import { SESSION_EXPECTED_MS } from './lib/slots.mjs'` 后 `assert.deepEqual(SESSION_EXPECTED_MS, {understanding:315000, exec:135000, replay:67500, stability:135000})`。
**判据**
- 通过 = 四值逐字相等；失败 = 任一线被改动（U 4.2/4.5min、E 2/2.25min 等旧口径回潮）。依据：[slots.mjs:11](file:///d:/Seed/retro-skills/scripts/lib/slots.mjs#L11) + spec §6.5（[spec:162](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design.md#L162)）。

## TC-CHK 组：整批回归与全量检查（AC-03 / AC-12）

### TC-CHK-01

**前置**
- 工作区为 D-01 落地后的状态。

**步骤**
```bash
node --test --test-reporter=tap --test-name-pattern "^(verify-scheduling|slot-acquire --queued)" scripts/rule-exec.test.mjs
```
**预期**
- exit 0；TAP 汇总 `# fail 0`、`# tests 5`；AC-03 口径的既有用例全部 `ok`：4 条 `verify-scheduling`（[rule-exec.test.mjs:2526](file:///d:/Seed/retro-skills/scripts/rule-exec.test.mjs#L2526)、[:2621](file:///d:/Seed/retro-skills/scripts/rule-exec.test.mjs#L2621)、[:2641](file:///d:/Seed/retro-skills/scripts/rule-exec.test.mjs#L2641)、[:2661](file:///d:/Seed/retro-skills/scripts/rule-exec.test.mjs#L2661)）+ 1 条 `--queued`（[:2611](file:///d:/Seed/retro-skills/scripts/rule-exec.test.mjs#L2611)）。
**判据**
- 通过 = exit 0 且 `# fail 0`、`# tests 5`，且上述 5 条均以原断言语义通过；失败 = 任一条既有断言被改动导致红。子进程须清除 `NODE_TEST_CONTEXT`，否则被当成测试 worker、不输出 TAP 汇总。依据：AC-03（[spec:218](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design.md#L218)）。

### TC-CHK-02

**前置**
- D-01/D-02/D-03/D-04/D-05 全部落地；本文件所有新用例已加入对应测试文件。

**步骤**
```bash
# 1) 执行轮的最终取证（不在测试内部调用，避免自递归）
npm run check
# 2) 单测内只核对接线：check-all 存在固定收尾串、两个测试文件存在
node --test --test-name-pattern "TC-CHK-02" scripts/rule-exec.test.mjs
```
**预期**
- 第 1 步 exit 0；stdout 含 TAP `# fail 0`；含 `④ markdown 检查通过`；末行 `check 全部通过`。
- 第 2 步 exit 0（接线断言：`check-all.mjs` 含 `check 全部通过`，两个测试文件存在）。
**判据**
- 通过 = 第 1 步三点同时成立且第 2 步 exit 0；失败 = 出现 `check 未通过` 或 ④ 段报错。说明：`npm run check` 会运行本文件，若在测试内直接调用会自我递归，故单测只锁接线，全量由执行轮显式跑并贴输出。依据：AC-12（[spec:227](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design.md#L227)）+ [check-all.mjs:658](file:///d:/Seed/retro-skills/scripts/check-all.mjs#L658) `if (failed) {` / [check-all.mjs:662](file:///d:/Seed/retro-skills/scripts/check-all.mjs#L662)。

## 给开发的建议

问题项：S-01～S-11（非空；不适用「全过、无问题」）。S-01～S-07 已在第 1 轮采纳，S-08 保留，S-09 部分采纳，S-10/S-11 已在第 2 轮采纳。

| 序 | 编号 | 原问题（摘要） | 本轮处置 | 依据 / 保留理由 |
|---|---|---|---|---|
| 1 | S-01 | peak=0 被当成有效 0，SLOW 走 780000ms，与「峰值不可算按 4」冲突 | **采纳**：§6.4 改为「有效 peak 只认正整数；0 与缺失都按 4」，新增 D-04 与 AC-13 | [spec:154](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design.md#L154)、[spec:181](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design.md#L181)、[spec:228](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design.md#L228) |
| 2 | S-02 | 「段末 inFlight」取值时刻未定义 | **采纳**：D-01 口径 1–2 写死「逐事件累计 + 段内取最大」，并说明段尾即事件流末尾同法取值 | [spec:136](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design.md#L136)～[spec:138](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design.md#L138) |
| 3 | S-03 | AC-01/AC-02 未规定 queued 取值与账本构造，AC-02 的 release 是否带 queued 未定 | **采纳**：AC-02 明确「release 不带 queued」；用例可用手写账本构造固定 `at`（TC-WIN-02/03） | [spec:217](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design.md#L217) |
| 4 | S-04 | AC-03「既有 5 条」口径不明 | **采纳**：改为「4 条 verify-scheduling（2526/2621/2641/2661）+ 1 条 --queued（2611）」并列出行号 | [spec:218](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design.md#L218) |
| 5 | S-05 | OVER_ISSUE_GLOBAL 补步行缺可执行回退动作 | **采纳**：AC-08 要求第二列为可执行回退动作，示例含「重跑 `verify-scheduling --rules`」 | [spec:223](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design.md#L223) |
| 6 | S-06 | `--rules` 与 `--rule` 同给行为未定义 | **采纳**：§6.6 增「参数互斥」，新增 D-05 与 AC-14（同给 exit 2、含「互斥」） | [spec:170](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design.md#L170)、[spec:182](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design.md#L182)、[spec:229](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design.md#L229) |
| 7 | S-07 | 全局校验是否落盘/产生部分结果未写 | **采纳**：§6.6 增「不落盘、不产生部分通过结果」，§7 增同名失败面行 | [spec:171](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design.md#L171)、[spec:207](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design.md#L207) |
| 8 | S-08 | 陈旧锁依赖目录 mtime，Windows 行为待实跑 | **保留**：spec 仅新增 R-06 风险说明，未给跨平台夹具写法；TC-SLOT-09 继续标边界（不设为必过） | [spec:245](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design.md#L245) 原文：Windows 下 utimesSync 对目录是否生效需在用例中实跑确认 |
| 9 | S-09 | FR-02/FR-04 无机器判据，执行轮无法验收 | **部分采纳**：§3 结论已写明 FR-04 验收记 na；FR-02 仍仅正文，未给可执行间接例子（保留：spec 定不新增专项机检） | [spec:90](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design.md#L90) `FR-04 无机器判据，验收记 na（人工复核）` |
| 10 | S-10 | AC-08 说「grep 三处」，但第三处（降级轮不传 `--queued`）未指定落在 SKILL 哪一节，执行轮可能写到人读不到的位置，TC-DOC-05 断言不稳 | **已在 spec 第 2 轮修订中采纳**：AC-08 写明落点为「4 槽上限与降级线」节（[SKILL.md:104](file:///d:/Seed/retro-skills/skills/rule-eval/SKILL.md#L104)）；TC-DOC-05 已按该节截取正文断言 | [spec:223](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design.md#L223) |
| 11 | S-11 | 降级轮 3 槽无机器字段（账本 limit 恒为 4），若误传 `--queued`，reject 出现在 inFlight=3 会被判 `IDLE_SPIN`，且无法从账本区分是降级还是真不自洽 | **已在 spec 第 2 轮修订中采纳**：§7 新增「降级轮误传 `--queued`」行并明确不自动豁免；新增 R-07 记录取舍；TC-WIN-12 锁定该已知限制 | [spec:206](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design.md#L206)、[spec:247](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design.md#L247) |
