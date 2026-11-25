# 交付审计表

> 声明：本审计表由 reviewer-audit 本人实例撰写；审计对象 = spec / testcase / plan 三件（`docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design.md`、同目录 `…-design-testcase.md`、`docs/superpowers/plans/2026-11-25-rule-eval-performance-and-cost.md`）。
> 本轮只写本文件；未改 spec / testcase / plan / 业务代码，未 commit / push / 建分支。
> 落点采纳依据：本席角色卡默认写 `.session/reviews/…`，本任务明确指定 `docs/reports/review/…`，按「用户 > 规则 > 本席」采纳用户落点；同流程先例见 `docs/reports/review/2026-11-25-rule-eval-consistency-and-naming/delivery-audit.md:1`。

## 取证说明（先看这段）

- 适用范围：仓库 `d:/Seed/retro-skills`，2026-11-25 工作区（含未提交改动）；仅审上述三件。
- 回答目标：plan 是否完整承接 spec 的 D-01～D-05 与 testcase 的 62 条用例，是否存在 P0/P1 阻断项。
- 数字取数方式：行数用 `Grep '^'` 计数（输出首行即行数）；用例/分节数用 `Grep '^### TC-[A-Z]+-[0-9]{2}$'`、`Grep '^\*\*前置\*\*$'`、`Grep '^\| TC-[A-Z]+-[0-9]{2} \|'` 计数。
- 未执行声明：本实例工具集只有 Read / Glob / Grep / Write / Edit / Delete，无命令执行能力；用户点名的 3 条 `check-plan` 命令**未实跑**。按「未跑不得写通过」，机械项在 A7 记 `na`，另给静态推算与复核命令（推算 ≠ 实跑）。
- 查无记录：A1、A8 已按「范围 + 方式 + 结果 0 条」写明。
- 未授权不查：本轮无「要求不查」的指令，本条不适用。

## 术语（中文解释）

| 术语 | 中文解释 |
|---|---|
| 承接 | PRD 需求 → spec 章节 → testcase 用例 → plan Task 四段都有可落地落点，且口径一致。 |
| 缺口 | 四段中任一段只有名目没有可执行落点，或两段口径不等价。 |
| 依据锚 | 结论所依赖的「文件:行 + 该行原文子串」，供复核者逐字比对。 |
| 零匹配 exit 0 | `node --test --test-name-pattern` 过滤不到用例时 Node 仍以 0 退出（见 `scripts/check-all.mjs:118` 注释），故「预期 FAIL」的步骤不能建立在「用例还不存在」上。 |
| P0 / P1 / P2 | P0 阻断交付；P1 必须修后才能进入实现；P2 记录即可。 |

## 一、审计范围与输入清单

| 交付物 | 路径 | 行数 | 用例数 / 结构 | 落点合规 |
|---|---|---|---|---|
| spec | `docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design.md` | 255（`Grep '^'` 计数） | 17 条 E 项 + 5 条 D 项 + 14 条 AC | 在 `specs/`，合规 |
| testcase | `docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design-testcase.md` | 1229 | 62 条（`Grep '^### TC-[A-Z]+-[0-9]{2}$'` = 62） | 与 spec 同目录，合规 |
| plan | `docs/superpowers/plans/2026-11-25-rule-eval-performance-and-cost.md` | 369 | 5 Task；附录 A 62 行（`Grep '^\| TC-[A-Z]+-[0-9]{2} \|'` = 62） | 在 `plans/`，合规 |
| 来源 PRD | `docs/prd/20261125130630-rule-eval-performance-and-cost.md` | 208 | FR-01～FR-10、Q1～Q5 | 参与承接核对 |
| 本审计 | `docs/reports/review/2026-11-25-rule-eval-performance-and-cost/delivery-audit.md` | 本文件 | — | 在 `reports/review/`，合规 |

## 二、机械判据复跑结果

| # | 命令（原文） | 是否执行 | 退出码 | 首行原文 |
|---|---|---|---|---|
| 1 | `node scripts/check-plan.mjs deps --plan docs/superpowers/plans/2026-11-25-rule-eval-performance-and-cost.md` | 未执行（无执行工具） | 未得 | 未得；静态推算 `deps: cycle 0 dangling 0（nodes 5 / edges 5） => ok` |
| 2 | `node scripts/check-plan.mjs map --plan docs/superpowers/plans/2026-11-25-rule-eval-performance-and-cost.md` | 未执行（无执行工具） | 未得 | 未得；静态推算 `map: missing 0 dangling 0（cases 62 / mapped 62） => ok` |
| 3 | `node scripts/check-plan.mjs size --spec docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design.md --testcase docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design-testcase.md --rounds 2` | 未执行（无执行工具） | 未得 | 未得；静态推算 `size: spec 255/350 tc 62/80 rounds 2/3 => ok` |

推算依据（可复核）：首行由 `scripts/check-plan.mjs:341`（deps body）、`scripts/check-plan.mjs:384`（map body）、`scripts/check-plan.mjs:408`（size body）的模板拼出；节点数 5 来自 plan:27/125/177/213/261 的 `### Task 1`～`### Task 5`；边 5 条来自 plan:183（Task 3 Consumes Task 1）、plan:267（Task 5 Consumes Task 1～4）；用例数 62 见本文 A5；spec 行数 255 见上表。

> 结论口径：三条命令「推算全过」，但**机械全过不等于交付成立**——下文 P1-1 正是 `map` 抓不到的「有映射、无创建步」。

## 三、A 节 过程闭环

| 项 | 核对内容 | 判据 | 类型 | 结果 | 理由 | 适用性 | 证据 |
|---|---|---|---|---|---|---|---|
| A1 | 终态对账 | 本轮承诺全部落在核对单，承诺数 = 核对项数 | 对账 | na | 本会话为首次交付审计轮，无 `round-check.md`、无轮间承诺可对账 | 仅当存在前序轮核对单时适用 | 查无记录：范围 `docs/reports/review/2026-11-25-rule-eval-performance-and-cost/` 与 `docs/superpowers/reviews/2026-11-25-rule-eval-performance-and-cost/`，方式 Glob `…/**`，结果各 0 条；同判法先例 `docs/reports/review/2026-11-25-rule-eval-consistency-and-naming/delivery-audit.md:21` |
| A2 | P0/P1 清零 | P0 = 0 且 P1 = 0 | 计数 | miss | P0 = 0，P1 = 2（P1-1、P1-2），未清零 | 适用（终局审计） | P1-1 见 `docs/superpowers/plans/2026-11-25-rule-eval-performance-and-cost.md:264`；P1-2 见 `docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design.md:139` |
| A3 | 落点抽查 ≥3 | 抽查 ≥3 个 plan 标注行号，现状文件该行存在且语义相符 | 抽查 | hit | 抽查 9 处全中（逐条带原文子串） | 适用 | `scripts/rule-exec.mjs:2079` `IDLE_SPIN ${ev.action} queued=${q} 但 inFlight=${inFlight}`（plan:30 指 2076-2087）；`scripts/rule-exec.mjs:2105` `function runVerifyGlobalScheduling(flags) {`（plan:128）；`scripts/rule-report.mjs:1552` `const p = peak ?? 4`（plan:180）；`skills/rule-eval/SKILL.md:109` `同一时刻跨 rule 总在飞仍须 ≤4`（plan:216）；`skills/rule-eval/SKILL.md:137` 命令表 verify-scheduling 行只列 `--rule`、`--root`（plan:216）；`skills/rule-eval/SKILL.md:84` 表头「报错含 / 回退动作」（plan:216 指 84-98）；`skills/rule-eval/SKILL.md:104` `### 4 槽上限与降级线`（plan:216 指 104-109）；`scripts/rule-exec.test.mjs:2148` `const slotCliRoot = () => {`（plan:31）；`scripts/rule-report.test.mjs:1894` `function seedTimedRound({ peak = 4, roundMs = 600000,`（plan:181） |
| A4 | P2 三态齐 | 每条 P2 均含「现象 / 影响 / 修法」三态 | 核对 | hit | P2-1～P2-13 共 13 条，每条现象列带文件:行+原文、影响列与修法列均非空 | 适用 | `skills/rule-eval/SKILL.md:80` `spent ≥ limit` 后接 exit 2 `BUDGET_EXCEEDED`；`docs/prd/20261125130630-rule-eval-performance-and-cost.md:132` `scripts/rule-report.mjs:1484`；`docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design-testcase.md:324` |
| A5 | 数字一致 | 交付物声明的计数可复跑一致 | 复算 | hit | testcase 声明 62：标题 62 = 附录 A 62 = §1 覆盖表 62；四节各 62；spec 255 行、tc 62 条、rounds 2 均在 size 阈值内 | 适用 | `Grep '^### TC-[A-Z]+-[0-9]{2}$'`（testcase）= 62；`Grep '^\*\*前置\*\*$'` / `'^\*\*步骤\*\*$'` / `'^\*\*预期\*\*$'` / `'^\*\*判据\*\*'` 各 = 62；`Grep '^\| TC-[A-Z]+-[0-9]{2} \|'` 于 plan 附录 A = 62；注：同式于 testcase 全文件 = 70（62 行覆盖表 + §9 判别力表 8 行重复引用同批 ID），非新增用例 |
| A6 | 升级项终裁 | 有升级项则逐条终裁；无则记 na | 裁决 | na | 本轮无升级项（无用户/议长升级裁决请求） | 仅当存在升级项时适用 | 查无记录：范围 `docs/superpowers/plans/2026-11-25-rule-eval-performance-and-cost.md` 全篇，方式 Grep `升级项\|升级裁决`，结果 0 条 |
| A7 | 可执行核对（用户指定 3 条命令） | 实跑并贴首行与退出码 | 命令 | na | 本实例无命令执行工具，3 条命令未执行；按「未跑不得写通过」不判通过 | 用户要求实跑；本席环境不提供执行能力 | 未执行：`node scripts/check-plan.mjs deps/map/size …`（原文见第二节）；替代核对为 A3/A5 的静态锚点与计数 |
| A8 | 转录 / gate-record | gate-record 摘句行号逐字一致；gate-record 行存在 | 比对 | na | 本轮不是 dev-workflow 签字轮；`docs/devworkflows/` 下 7 份 gate-record 均属 2026-11-05～11-13 其他任务 | 仅当本轮有 gate-record 时适用 | 查无记录：方式 Glob `docs/devworkflows/**/gate-record.md`，结果 7 条、无 2026-11-25；同判法先例 `docs/reports/review/2026-11-25-rule-eval-consistency-and-naming/delivery-audit.md:28` |

## 四、B 节 按完成判据逐交付物核对

| 项 | 交付物 | 完成判据核对 | 类型 | 结果 | 理由 | 适用性 | 证据 |
|---|---|---|---|---|---|---|---|
| B1 | spec | 术语有中文解释；依据锚 ≥2 且跨 ≥2 文件；锚点原文与行号一致；AC 可观察 | 核对 | hit | 术语 6 条带中文；抽查 20+ 锚行号与原文全对（覆盖 `slots.mjs`、`rule-exec.mjs`、`rule-report.mjs`、`SKILL.md`、`report-template.md`、PRD、`rule-exec.test.mjs`、`package.json`）；唯一事实瑕疵是 D-04 引 PRD 的一句（P2-2），不影响 D 项成立 | 适用 | `scripts/lib/slots.mjs:8` `export const SLOT_LIMIT = 4`；`:11` `SESSION_EXPECTED_MS = { understanding: 315000, exec: 135000, replay: 67500, stability: 135000 }`；`:177` `throw fail(3, 'SLOTS_FULL: 4 个槽位已满')`；`scripts/rule-report.mjs:473` `// FR-05.1 调度模式：peak≥2 视为窗口化`；`:481` `'未度量（本轮无占槽事件）'`；`scripts/rule-exec.mjs:2257` `if (sub === 'verify-scheduling') return flags.rules ? …`；`skills/rule-eval/assets/report-template.md:14` `> 调度模式：{{schedulingMode}}` |
| B2 | testcase | 62 条各有 `### TC-…` 与四节（前置/步骤/预期/判据）；附录 A 62 一一对应、无 dangling；AC 14/14、D 5/5；FR-02/04 记 na 有理由 | 核对 | hit | 62 = 62 = 62；四节各 62；覆盖账无「待定」；但存在 P2-4/5/6/11 四条质量项 | 适用 | `docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design-testcase.md:79` 自列复算式与 62；`:254` FR-02 `na：spec §2.2/§3 明确…`；`:256` FR-04 `na：spec §6.3 自承「无机器判据」` |
| B3 | plan 结构与承接 | 每 Task 有 Files/Interfaces/Steps/Run/Expected/Rollback；无 TBD；Task 依赖单调 | 核对 | miss | 5 Task 五要素齐、依赖 1→2→3→4→5 单调；但 36/62 条用例在正文无创建/改名步（P1-1），Task 3 改的 TC-RPT-05 尚不存在 | 适用 | `docs/superpowers/plans/2026-11-25-rule-eval-performance-and-cost.md:264` `既有回归组：TC-SLOT-*、TC-TMO-*、TC-BUD-*、TC-CHK-*`；`:181` `Test: …（TC-RPT-05 增断言）`；`:268` `全量证据；不改任何代码` |
| B4 | 三件交叉一致 | 判据口径、固定串、退出码三处一致 | 比对 | miss | 命令名 `verify-scheduling`、退出码 0/1/2/3、固定串 `IDLE_SPIN`/`OVER_ISSUE_GLOBAL`/`互斥` 三处一致；但 D-01 的 reject 口径两处不等价（P1-2） | 适用 | `docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design.md:139` 要求 reject 在 `inFlight<4` 逐条计入；`:178` 完成形态只写「段内最大 inFlight=4」；`docs/superpowers/plans/2026-11-25-rule-eval-performance-and-cost.md:102` `if (segHasQueued && segMax !== SLOT_LIMIT)` |
| B5 | 范围纪律 | Global Constraints 与 spec §2.2 非目标一致（不改判分语义 / 不迁移历史 / 降级不自动豁免） | 比对 | hit | 三条全对齐；另补「既有 5 条 verify-scheduling 断言不改」与「commit 归执行轮」 | 适用 | `docs/superpowers/plans/2026-11-25-rule-eval-performance-and-cost.md:17` `不改判分语义…SLOW 阈值数值（600000 / 780000）一律不动`；`:20` `降级轮不自动豁免 IDLE_SPIN（spec R-07）`；`docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design.md:55` `不实现跨 rule 共享单池调度器`、`:57` `不改判分器、答案键、规则正文与 SLOW 阈值数值` |
| B6 | 业务代码未改 | 本轮不写 `scripts/`、`skills/` | 核对 | na | 本实例无命令执行能力，`git status` 未跑，不能证明；本席只写本文件 | 需执行席复跑命令；既有未提交改动无法归因 | 未执行 `git --no-optional-locks status --porcelain`；另见用户说明「工作区可能有先前未提交改动，不能算本次违规，但需写明无法归因」 |
| B7 | 文档落点 | spec/testcase 同目录、plan 在 plans、审计在 reports/review | 核对 | hit | 四处落点符合 `docs-placement` | 适用 | `docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design.md:1`；`…-design-testcase.md:1`；`docs/superpowers/plans/2026-11-25-rule-eval-performance-and-cost.md:1`；本文件路径 |
| B8 | 可执行性 | 每 Step 有可跑命令与预期；回滚方式具体 | 核对 | miss | Run/Expected 每步都有、回滚给了具体命令；但命令参数顺序存疑（P2-7）、helper 无落点（P2-8）、回滚会误伤未提交改动（P2-9）、P1-1 使「预期 FAIL」在用例不存在时变成零匹配 exit 0 | 适用 | `docs/superpowers/plans/2026-11-25-rule-eval-performance-and-cost.md:88` `node --test scripts/rule-exec.test.mjs --test-name-pattern …`；`:149` `其余 TC-GLB-01～06、TC-GLB-13 按 testcase 的夹具与断言逐条补`；`:121` `git checkout -- scripts/rule-exec.mjs scripts/rule-exec.test.mjs` |

## 五、承接核对表（PRD → spec → testcase → plan）

| 编号 | PRD 需求 | spec 章节 / 锚 | testcase 用例 | plan Task | 结论 | 理由 |
|---|---|---|---|---|---|---|
| FR-01 | 窗口化派发（容量/降序/不设栅栏） | §2.1 表；§3 E-01；§6.1 | TC-WIN-01～12 | Task 1 | 承接 | 四段都有落点；plan Task 1 给出判据骨架与 12 条用例落点 |
| FR-02 | 执行段 4+4+1 | §3 E-16「仅正文」；§6.1 末条 | 覆盖账 FR-02 = na | 无 | na | spec §2.2/§3 明确「保持正文约定，不新增专项机检」，testcase 记 na 并给理由，plan 无代码可落 |
| FR-03 | 逐窗口积分记账 | §3 E-04/E-05；§6.2 | TC-BUD-01/02/09 | Task 5 | 缺口 | 实现已在（`scripts/rule-report.mjs:1299`），但 plan 只在 Task 5 声明「既有回归组」，未给 TC-BUD 的创建/改名步（P1-1） |
| FR-04 | 编排方上下文纪律 | §3 E-17「仅正文」；§6.3 | 覆盖账 FR-04 = na | 无 | na | spec 自承无机器判据，testcase 记 na，plan 不涉 |
| FR-05 | 报告性能与成本口径 | §3 E-10/E-12；§6.4 | TC-RPT-01～08 | Task 3（仅 05）+ Task 5 | 缺口 | 调度模式/三分行已实现；TC-RPT-01～04、06～08 无创建步（P1-1） |
| FR-06 | 状态与时长 SLOW 门 | §3 E-08/E-09；§6.4；D-04 | TC-RPT-07/08、TC-RPT-05 | Task 3 + Task 5 | 缺口 | D-04 由 Task 3 覆盖；TC-RPT-07/08 无创建步（P1-1） |
| FR-07 | 预算耗尽语义（只停派发不拦收尾） | §3 E-06/E-07；§5.3；§6.5 | TC-BUD-03～08 | Task 5 | 缺口 | 代码已实现；TC-BUD 无创建步（P1-1）；另 SKILL.md:80 旧口径未纳入 D-02（P2-1） |
| FR-08 | 会话超时 ×1.5 | §3 E-02/E-03；§6.5 | TC-TMO-01～03 | Task 5 | 缺口 | 常量已实现；TC-TMO 无创建步（P1-1）；SKILL.md:136 旧口径未纳入（P2-1） |
| FR-09 | 多 rule 共享 4 槽（方案 A） | §3 E-13/E-14/E-15；§6.6；D-01/D-03/D-05 | TC-GLB-01～14、TC-DOC-01～05 | Task 2 + Task 4 | 缺口 | D-03/D-05/D-02 有落点；TC-GLB-07～12 无创建步（P1-1），且 D-01 reject 口径不等价（P1-2） |
| FR-10 | 分列模型速度 / 编排因子 | §3 E-11；§6.4 | TC-RPT-06 | Task 5 | 缺口 | 已实现（`scripts/rule-report.mjs:232`）；TC-RPT-06 无创建步（P1-1） |
| Q1 | 50 上限是否重校（已定：建议值非硬性） | §5.3 提到 `--no-budget`；未复述「50 非硬性」 | TC-BUD-07/08 | Task 5 | 缺口 | spec 未落 Q1 决议原文，仅由既有实现与边界用例间接覆盖；TC-BUD 也无创建步（P2-13） |
| Q2 | 预算耗尽用 `--finish`（已定） | §5.3；§6.5 | TC-BUD-03 | Task 5 | 缺口 | spec 口径正确；TC-BUD-03 无创建步（P1-1） |
| Q3 | 超时线 ×1.5（已定） | §6.5；§3 E-02 | TC-TMO-03 | Task 5 | 缺口 | spec 口径正确；TC-TMO-03 无创建步（P1-1） |
| Q4 | 分列两因子、不放宽（已定） | §6.4 | TC-RPT-06 | Task 5 | 缺口 | spec 口径正确；TC-RPT-06 无创建步（P1-1） |
| Q5 | 方案 A：安全约束 + `--rules` 核对 | §6.6 | TC-GLB-07～14 | Task 2 | 缺口 | 口径正确；TC-GLB-07～12 无创建步（P1-1） |

## 六、问题清单

> 等级：P0 阻断交付 / P1 必须修后才能实现 / P2 记录即可。每条给「文件:行 + 原文子串 + 修法」。

| ID | 等级 | 现象（文件:行 + 原文） | 影响 | 修法 |
|---|---|---|---|---|
| P1-1 | P1 | `docs/superpowers/plans/2026-11-25-rule-eval-performance-and-cost.md:264` `既有回归组：TC-SLOT-*、TC-TMO-*、TC-BUD-*、TC-CHK-*`、`:268` `全量证据；不改任何代码`、`:181` `Test: …（TC-RPT-05 增断言）`；而 `scripts/rule-report.test.mjs` 内 `test('TC-` 0 命中、`scripts/rule-exec.test.mjs` 内仅 3 条 `TC-M4-*`（`:1874`/`:1888`/`:1894`）。正文明示创建的仅 26 条（plan:31 TC-WIN 12 + plan:149/138 TC-GLB 8 + plan:181 TC-RPT 1 + plan:217 TC-DOC 5），余 36 条（GLB-07～12、RPT-01～04/06～08、BUD-01～09、SLOT-01～09、TMO-01～03、CHK-01～02）无创建或改名步 | Task 5 的「TC-BUD-01～09 全绿」不可能成立；Task 3 Step 1 要「改 TC-RPT-05 的断言」但该用例不存在，`--test-name-pattern` 零匹配时 Node 仍 exit 0（`scripts/check-all.mjs:118`），「Expected: FAIL」会落空；testcase §12 的「每条以 test('TC-xxx-nn …') 命名、可单跑」无落地步骤 | 在 plan 增一个 Task（或扩 Task 5 Step 0）：列出 36 条 ID 的创建/改名清单，逐条指向 testcase §13；Task 3 Step 1 改为「新增 TC-RPT-05」；Task 5 Expected 去掉「既有」措辞并改为「本 plan 新建的全部 TC- 用例全绿」 |
| P1-2 | P1 | `docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design.md:139` `因此 reject 出现在 inFlight<4 属账本不自洽，同样计入 IDLE_SPIN`；同文件 `:178` 的 D-01 完成形态只写 `按窗口段聚合、段内最大 inFlight=4`；plan `:102` `if (segHasQueued && segMax !== SLOT_LIMIT)` 也只看段内最大值 | 反例：`[acq A1, acq A2, reject A3(queued 1), acq A3, acq A4]` 段内最大 inFlight=4，按 plan 不判；按 spec:139 必须判。testcase 无此区分用例（TC-WIN-11 的段内最大只有 2），实现漏检不会被红测抓住 | 二选一并写死：① 在段聚合之外保留「reject 事件处 inFlight 必须=4」的逐条检查；② 改 spec:139 为「段内最大=4 即视为自洽」。无论选哪个，新增一条反例用例（段内后来到 4 但 reject 发生在 <4） |
| P2-1 | P2 | `skills/rule-eval/SKILL.md:80` `spent ≥ limit` 后接 exit 2 `BUDGET_EXCEEDED`；同文件 `:159` `spent ≥ limit` 不阻断收尾；`skills/rule-eval/SKILL.md:136` `时长超该 kind 预期（U 4 min / E 2 min / P 1.5 min / T 2 min）`，而 `scripts/lib/slots.mjs:11` 是 315000/135000/67500/135000（5.25/2.25/1.125/2.25 min） | D-02 只改三处，改完 SKILL 仍自相矛盾且与代码冲突；执行轮照 :80 会以为 finish 被预算拦，照 :136 会按旧超时线判偏差 | 把这两处并入 Task 4 Files 与 AC-08 的 grep 清单（:80 改为「不阻断收尾」、:136 改为 5.25/2.25/1.125/2.25 min）；或在 spec §2.2 明写「不在本次范围」并登记为已知漂移 |
| P2-2 | P2 | `docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design.md:87` `——与 PRD「峰值不可算 → 600000ms」不一致`；PRD 全文 Grep `不可算` 0 命中（`docs/prd/20261125130630-rule-eval-performance-and-cost.md:41` 只写「SLOW 门为 600000ms」） | 引用了不存在于 PRD 的原句，D-04 的「与上游不一致」论证缺出处；复核者按 PRD 找不到该句 | 改引真实出处：`skills/rule-eval/SKILL.md:80` `（peak≥4 或峰值不可算）`；或删除「与 PRD…不一致」，只写「与 SKILL 口径不一致」 |
| P2-3 | P2 | `docs/prd/20261125130630-rule-eval-performance-and-cost.md:132` `roundGates 已按同阈值判定（scripts/rule-report.mjs:1484）`；实际 `scripts/rule-report.mjs:1484` 是 `if (raw.ms > window.end - window.start) { inconsistent = true; return null }`（segmentSpans），roundGates 与 SLOW 在 `:1552`-`:1553` | 上游 PRD 锚点指错函数，spec §3 E-08 用 `:1553` 是对的；PRD 不改会持续误导读者 | PRD 该行改指 `scripts/rule-report.mjs:1553`（本轮不改 PRD，登记给主 agent） |
| P2-4 | P2 | `docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design-testcase.md:104` `原文：if (!Number.isFinite(Date.parse(ev.at))) throw fail(2, 「账本事件 at 非法：…」)`；`:118` `原文：console.log(「OK events=…」)`；`:119` 同型 | 标为「原文」却把反引号换成「」，逐字比对会 miss，削弱依据锚的可核性 | 把「」还原为反引号内的实际代码；或把列名改为「摘句（示意）」 |
| P2-5 | P2 | `docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design-testcase.md:780` `后重写账本为 2 对 acquire/release、peak:2`、`:795` 同型、`:865` `重写账本为 3 对 acquire/release、peak:3`；未规定事件 `at` 是否落在轮窗口 | `scripts/rule-report.mjs:1548`-`:1551` 先 `roundPeakOf(events, startMs, endMs)`，`at` 合法但在窗口外会得 peak=0，覆盖掉账本 `peak` 字段 → TC-RPT-02/03/08 断言误红 | 夹具明确「事件 `at` 取 `iso(1000)` 等窗口内时刻」或「只写 `{peak:N, events:[]}`」；并在用例里说明为何走 `peak` 回落 |
| P2-6 | P2 | `docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design-testcase.md:523` `stderr 含 … 且路径以 /b/execution/scheduling.json 结尾` | 本机为 Windows，`scripts/rule-exec.mjs:2112` 的 `${file}` 来自 `join`，分隔符是 `\`；按字面断言会红 | 断言改为 `replace(/\\/g,'/').endsWith('/b/execution/scheduling.json')`，或用 `[\\/]` 正则 |
| P2-7 | P2 | `docs/superpowers/plans/2026-11-25-rule-eval-performance-and-cost.md:88` `node --test scripts/rule-exec.test.mjs --test-name-pattern "…"`（`:115`/`:153`/`:167`/`:191`/`:238`/`:251` 同型）；testcase `:442`/`:696` 等 20+ 处同型 | 选项写在文件之后；仓内既有 testcase 一律写成 `node --test --test-name-pattern "…" <file>`（如 `docs/superpowers/specs/2026-11-03-s-c-card-shape-design-testcase.md:21`）。若 Node 把文件后的选项当测试路径，则该 Step 不过滤甚至报错 | 执行轮用一条命令确认：`node --test scripts/rule-exec.test.mjs --test-name-pattern "TC-M4"`；若不过滤，全量改为选项前置 |
| P2-8 | P2 | `docs/superpowers/plans/2026-11-25-rule-eval-performance-and-cost.md:149` `其余 TC-GLB-01～06、TC-GLB-13 按 testcase 的夹具与断言逐条补`；而 testcase `:279`-`:283` 规定新增 `twoRuleRoot()` / `writeSched()` 两个 helper 并写明形状 | plan 的 Files 与 Steps 没有创建这两个 helper 的落点，执行者要自行发明；与「按 testcase 逐条补」之间缺一步 | Task 2 Files 增「在 `scripts/rule-exec.test.mjs` 顶部新增 `twoRuleRoot()` / `writeSched()`（形状见 testcase §12）」 |
| P2-9 | P2 | `docs/superpowers/plans/2026-11-25-rule-eval-performance-and-cost.md:121`/`:173`/`:209`/`:257` 回滚均为 `git checkout -- <file>`；spec `:243` R-05 `工作区尚有未提交改动` | 若目标文件本身已有用户未提交改动（本工作区确实有），`git checkout --` 会把无关改动一并抹掉 | 回滚改为「先 `git diff <file>` 确认只含本 Task 改动，或先复制副本；必要时 `git stash push -- <file>`」，并在 Task 0 记基线 |
| P2-10 | P2 | `docs/superpowers/plans/2026-11-25-rule-eval-performance-and-cost.md:280` `④ 段 772+ 个文件通过`；实际 `scripts/check-all.mjs:379` 输出 `④ markdown 检查通过（${mdFiles.length} 个文件 / ${tableCount} 张表）` | 「772+」无取数命令、措辞与真实输出不符，Expected 不可复跑 | 改为「④ 段输出 `④ markdown 检查通过（N 个文件 / M 张表）`，N/M 由当次输出决定」，并删掉 772+ |
| P2-11 | P2 | `scripts/lib/rule-eval-state.test.mjs:282` `test('report stale：完整模型缺报告文件，其他文件仍在（P2-O1 / TC-RPT-04）`；testcase `:45` 把 TC-RPT-04 定义为「缺 scheduling.json → 未度量且 SLOW 按 4」 | 同一 ID 被两条不同用例占用，全仓单跑 `--test-name-pattern "TC-RPT-04"` 会双命中 | 把那条既有用例注释里的 `TC-RPT-04` 改名（如 `S6-RPT-STALE-01`），或给本 testcase 换 ID |
| P2-12 | P2 | `docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design-testcase.md` 的 62 个判据标题：`Grep '^\*\*判据\*\*$'` = 0、`Grep '^\*\*判据\*\*'` = 62 | 行尾带空白字符，逐行锚定会失效（不影响渲染）；与 `**前置**`/`**步骤**`/`**预期**`（各 62 且 `$` 命中）不一致 | 批量 trim 行尾空白 |
| P2-13 | P2 | `docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design.md` 未复述 Q1 决议「50 为建议值、`--budget` 覆盖、`--no-budget` 关闭」；仅在 `:120` 提到 `disabled（--no-budget）→ 无账本` | Q1 的「非硬性」语义没有 spec 出处，testcase TC-BUD-07/08 只锁 49.9/50 边界与 `--no-budget`，读者无法从 spec 得知 50 可覆盖 | 在 spec §5.3 或 §2.1 FR-07 行补一句 Q1 决议，并给 `skills/rule-eval/SKILL.md:157` 作锚 |

## 七、结论

- **P0 = 0；P1 = 2；P2 = 13。**
- 结论：**不通过（打回修订）**。机械三条（deps / map / size）静态推算虽全过，但 P1-1 是「有映射、无创建步」的结构性缺口，P1-2 是 spec 内部口径不等价，二者都会让执行轮照 plan 做却验收不过。
- 打回清单（最小修法）：
  1. **P1-1**：plan 补 36 条用例的创建/改名清单（或把 Task 5 改为「本 plan 新建用例全绿」并把 36 条分派到 Task 1～4）；Task 3 Step 1 改为「新增 TC-RPT-05」。
  2. **P1-2**：二选一写死 reject 口径（保留逐条 reject 检查，或改 spec:139 为段内最大=4），并补一条「段内后来到 4、reject 在 <4」的反例用例。
- P2 十三条可在实现前批量顺改，不单列阻断；其中 P2-1（SKILL 两处旧口径）、P2-2（引 PRD 不存在的句子）建议优先。

## 八、P0/P1 清零条件

| 条件 | 判据 | 当前 |
|---|---|---|
| C1 | P0 = 0 | 已满足（0） |
| C2 | P1-1、P1-2 关闭，且每条关闭证据为「改后文件:行 + 原文子串」 | 未满足（0/2） |
| C3 | 关闭后重跑 `check-plan map` 与 `size`，并由执行席贴首行与退出码 | 未复核（本席无执行工具，见 A7） |
| C4 | 36 条用例的可执行落点在 plan 正文可见（非仅附录 A 映射） | 未满足 |

## 九、本表自检

| # | 校验项 | 判据 | 结果 | 证据 |
|---|---|---|---|---|
| 1 | 卡片必填字段 | 项 / 核对内容 / 判据 / 类型 / 结果 / 理由 / 适用性 / 证据 八列全在 | hit | 第三节表头与第四节表头均 8 列 |
| 2 | 求和 = 卡片数 | P0 + P1 + P2 = 问题表数据行数 | hit | 0 + 2 + 13 = 15；问题表数据行 15（P1-1、P1-2、P2-1～P2-13） |
| 3 | 锚点计数 | 依据锚 ≥ 3 且跨 ≥ 2 文件 | hit | 覆盖 `scripts/lib/slots.mjs`、`scripts/rule-exec.mjs`、`scripts/rule-report.mjs`、`scripts/rule-exec.test.mjs`、`scripts/rule-report.test.mjs`、`scripts/lib/rule-eval-state.test.mjs`、`scripts/check-all.mjs`、`skills/rule-eval/SKILL.md`、`docs/prd/20261125130630-rule-eval-performance-and-cost.md`、三件交付物 |
| 4 | gate-record 行 | gate-record 行存在（或说明不适用） | na | 见 A8：本轮无 2026-11-25 gate-record，已写不适用理由与查无记录三元组 |
| 5 | 无问题时声明 | 问题项为空时须显式写「全过、无问题」 | na | 问题项非空（15 条），不适用该声明 |

## 十、越权声明

- 越界处置动作：0。文件写入仅限本文件（`docs/reports/review/2026-11-25-rule-eval-performance-and-cost/delivery-audit.md`，新建）。
- 未修改 spec / testcase / plan / 业务代码；未执行任何写仓库数据的命令；未 commit / push / 建分支。
- 未执行命令说明：本实例工具集无命令执行能力，用户指定的 3 条 `check-plan` 命令均未运行，已在 A7 记 `na` + 理由，不写「通过」；静态推算仅作对照，不作门证据。
- 依「冲突裁决：用户 > 规则 > 本席」：用户要求实跑命令优先于本席命令白名单，但环境不提供执行工具，属能力缺失而非权限拒绝；由此产生的复算缺口交执行席完成，本席不自证。
- 无越权即无 sha256 清单；本表所引证据均为只读核对结果。

## 十一、复审（打回修订后）

> 复审对象：同前——`docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design.md`、`docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design-testcase.md`、`docs/superpowers/plans/2026-11-25-rule-eval-performance-and-cost.md`。
> 本节只追加；原第七节「不通过」结论保留为历史，现结论以 11.6 为准。未改 spec / testcase / plan / 业务代码，未 commit。
> 适用范围：仓库 `d:/Seed/retro-skills`，2026-11-25 工作区（含未提交改动）。
> 回答目标：P1-1（用例有映射、无创建步）与 P1-2（reject 口径不等价）是否关闭，C1–C4 是否成立。
> 术语（中文解释）：**关闭** = 原 P1 的缺陷现象消失且有关闭锚点；**现判** = 本次复审对该项的重新判定（hit / miss / na）；**静态复核** = 只读文件并按下述脚本的解析规则复算，不等于实跑。
> 未执行声明：本实例工具集仍只有 Read / Glob / Grep / Write / Edit / Delete（无命令执行能力）。用户给出的 deps / map / size / `git status` 四条输出**由执行席提供**；本节只做静态复核，不写「本席实跑通过」。

### 11.1 原判 → 现判

| 编号 | 原判 | 现判 | 复核要点（证据见 11.4） |
|---|---|---|---|
| P1-1 | 未关闭 | **关闭** | 五个 Task 的 Step 1 均改为「新建 N 条」并给落点文件；Task 5 删「既有回归组」；Task 3 写明 TC-RPT-05 为新建；附录 A 63 行、附录 C 13 行 |
| P1-2 | 未关闭 | **关闭** | spec §6.1 第 3 条、§7 两行、plan 判据片段、TC-WIN-13 四处统一为「reject 不单独判定，只看段内最大 inFlight」；TC-WIN-11 理由改为「段内最大 2」 |
| P2 | 13 条记录 | 11 已修/并入、2 条按取舍保留 | P2-3 转执行轮一行改 PRD 锚点、P2-4「」引号保留；无新增阻断 |

### 11.2 P0 / P1 / P2 现计数

| 等级 | 原计数 | 现计数 | 依据 |
|---|---|---|---|
| P0 | 0 | 0 | 三件无新增矛盾；reject 口径四处一致（11.4） |
| P1 | 2 | 0 | P1-1、P1-2 关闭（11.4） |
| P2 | 13 | 0 未处置（11 已修/并入；2 条保留记录：P2-3、P2-4） | `docs/superpowers/plans/2026-11-25-rule-eval-performance-and-cost.md:358` `## 附录 C：审计 P2 处置（13 条）`，13 行逐条有处置 |

### 11.3 C1–C4 状态表

| 条件 | 判据 | 现状态 | 证据 |
|---|---|---|---|
| C1 | P0 = 0 | hit | `docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design.md:141` `reject 不改变 inFlight，也不单独判定`；`:192` `不判（只看段内最大 inFlight）`；`:193` `不额外判（段内最大 inFlight=4）`；`docs/superpowers/plans/2026-11-25-rule-eval-performance-and-cost.md:22` `只按「段内最大 inFlight === 4」判空转`——四处同向，无互斥 |
| C2 | P1-1、P1-2 关闭且给「改后文件:行 + 原文」 | hit | 逐条锚点见 11.4 |
| C3 | deps / map / size 按实跑输出 + 静态可复核 | hit（执行席实跑；本席静态复核一致） | `deps: cycle 0 dangling 0（nodes 5 / edges 6）`；`map: missing 0 dangling 0（cases 63 / mapped 63）`；`size: spec 257/350 tc 63/80 rounds 3/3`；复算式见下 |
| C4 | 63 条可执行落点在 plan 正文可见（非仅附录 A） | hit（Task 1 逐条；Task 2～5 区间+计数，ID 全覆盖） | `docs/superpowers/plans/2026-11-25-rule-eval-performance-and-cost.md:40`、`:112`、`:157`、`:197`、`:236`；分组实测 13 / 14 / 8 / 5 / 9 / 9 / 3 / 2 = 63 |

C3 静态复算式（按 `scripts/check-plan.mjs` 规则）：
- **nodes 5**：`scripts/check-plan.mjs:189` `^#{2,4}\s*(?:Task|T)\s*(\d+)`；对应 `docs/superpowers/plans/2026-11-25-rule-eval-performance-and-cost.md:30`、`:102`、`:147`、`:187`、`:226` 五个 `### Task N` 标题。
- **edges 6**：`scripts/check-plan.mjs:174-180` 的 Consumes 解析——`docs/superpowers/plans/2026-11-25-rule-eval-performance-and-cost.md:154` `- **Consumes:** Task 1（…）`（Task 3→1，1 条）、`docs/superpowers/plans/2026-11-25-rule-eval-performance-and-cost.md:194` `- **Consumes:** Task 2（…）`（Task 4→2，1 条）、`docs/superpowers/plans/2026-11-25-rule-eval-performance-and-cost.md:233` `- **Consumes:** Task 1、Task 2、Task 3、Task 4`（Task 5→1/2/3/4，4 条）；同文件 `:37`、`:109` 为 `无` 不计数；1+1+4=6。
- **cases 63 / mapped 63**：`Grep '^### TC-[A-Z]+-[0-9]{2}$'` 于 testcase = 63；`Grep '^\| TC-[A-Z]+-[0-9]{2} \|'` 于 plan 附录 A = 63。
- **spec 257**：`Grep '^'` 于 spec = 257；tc 63、rounds 3 为用户给定。
- 结论：以上与执行席贴出的三条首行逐字相符，**执行席提供、静态可复核**。

### 11.4 关闭证据（路径:行 + 原文子串）

**P1-1（有映射、无创建步 → 已补创建步）**
- `docs/superpowers/plans/2026-11-25-rule-eval-performance-and-cost.md:17` `本 plan 的 **63 条全部为新建**，逐条落点见附录 A 与 testcase §13`
- `docs/superpowers/plans/2026-11-25-rule-eval-performance-and-cost.md:18` `禁止在用例尚未创建时把「Expected: FAIL」当红测证据`
- `docs/superpowers/plans/2026-11-25-rule-eval-performance-and-cost.md:40` `Step 1: 新建 13 条用例（TC-WIN-01～TC-WIN-13）`
- `docs/superpowers/plans/2026-11-25-rule-eval-performance-and-cost.md:112` `Step 1: 新建 helper 与 14 条用例（TC-GLB-01～TC-GLB-14）`；`:116` `twoRuleRoot()`；`:117` `writeSched(root, rule, {peak, events})`
- `docs/superpowers/plans/2026-11-25-rule-eval-performance-and-cost.md:157` `Step 1: 新建 8 条用例（TC-RPT-01～TC-RPT-08）`；`:161` `其中 TC-RPT-05 为**新建**（不是改造）`
- `docs/superpowers/plans/2026-11-25-rule-eval-performance-and-cost.md:197` `Step 1: 新建 5 条用例（TC-DOC-01～TC-DOC-05）`
- `docs/superpowers/plans/2026-11-25-rule-eval-performance-and-cost.md:226` `### Task 5: 预算 / 槽位 / 超时 / 整批回归（新建 23 条）`；`:236` `Step 1: 新建 23 条用例`
- `docs/superpowers/plans/2026-11-25-rule-eval-performance-and-cost.md:278` `## 附录 A：用例落点（63 条）`；`:358` `## 附录 C：审计 P2 处置（13 条）`
- 计数复算：13+14+8+5+23 = 63；分组实测（`^### TC-<组>-`）TC-WIN 13 / TC-GLB 14 / TC-RPT 8 / TC-DOC 5 / TC-BUD 9 / TC-SLOT 9 / TC-TMO 3 / TC-CHK 2 = 63。
- 「既有回归组」已消失：对 plan 全文 Grep `既有回归组` = 0 命中。

**P1-2（reject 口径不等价 → 已统一为只看段内最大）**
- `docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design.md:141` `reject 不改变 inFlight，也不单独判定` … `判定只看「段内最大 inFlight」` … `由 TC-WIN-13 锁定`
- `docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design.md:192` `段内 reject 出现在 inFlight<4，随后继续 acquire 至 4 | 不判（只看段内最大 inFlight）`
- `docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design.md:193` `满 4 后 reject（queued>0） | 不额外判（段内最大 inFlight=4）`
- `docs/superpowers/plans/2026-11-25-rule-eval-performance-and-cost.md:22` `reject 不单独判定（spec §6.1 第 3 条）：只按「段内最大 inFlight === 4」判空转`
- `docs/superpowers/plans/2026-11-25-rule-eval-performance-and-cost.md:79` `if (segHasQueued && segMax !== SLOT_LIMIT) {`（只比段内最大值，无逐条 reject 分支）
- `docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design-testcase.md:482` `### TC-WIN-13`；`:486` `events = [acq A1 queued 20, acq A2 queued 20, reject A3 queued 1, acq A3 queued 20, acq A4 queued 20, release A1, …]`；`:494` `exit 0；stdout 末行 OK events=9 sessions=4 peak=4；不含 IDLE_SPIN`
- `docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design-testcase.md:464` TC-WIN-11 理由 `段内最大 inFlight=2，窗口未填满（queued>0 要求填到 4），故判空转`
- 依据真实性抽查：`scripts/rule-exec.test.mjs:2672` `ev('A6', 'reject', 8)` 处 reject 落在 inFlight=2，而 `:2679` `assert.equal(v.status, 0, …)`，故 spec:141 以 2661 作「reject 在 <4 仍判 OK」的依据成立。

### 11.5 本席清单复核（只列受影响项）

| # | 核对项 | 核对内容 | 结果 | 证据 |
|---|---|---|---|---|
| A2 | P0/P1 清零 | P0 = 0 且 P1 = 0 | hit | `docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design.md:141`、`docs/superpowers/plans/2026-11-25-rule-eval-performance-and-cost.md:22` |
| A3 | 落点抽查 ≥3 | 抽查 plan/spec 标注行号，现状该行存在且语义相符 | hit | `scripts/rule-exec.mjs:2079` `if (inFlight !== SLOT_LIMIT) violations.push(...)`；`scripts/rule-exec.mjs:2097` `OK events=${events.length} sessions=${sessions} peak=${peak}`；`scripts/rule-exec.test.mjs:2661` `verify-scheduling：release(queued>0) 后先落 stale-release 或 reject 再补位，不算空转`；`scripts/check-plan.mjs:174` `function parseConsumes(line) {` |
| A5 | 数字一致 | testcase 63 = 附录 A 63 = 分组和 63；spec 257 行 | hit | `Grep '^### TC-'` = 63；`Grep '^\| TC-'`（附录 A）= 63；`Grep '^'`（spec）= 257 |
| A6 | 升级项终裁 | 无升级项则记 na | na | 不适用理由：本轮无升级裁决请求；对 plan 全文 Grep `升级项` = 0 命中 |
| B3 | plan 结构与承接 | 每 Task 有 Files/Interfaces/Steps/Run/Expected/Rollback；用例有创建步 | hit | `docs/superpowers/plans/2026-11-25-rule-eval-performance-and-cost.md:32` `**Files:**`…`:40` `Step 1: 新建 13 条用例`…`:96` `Step 5: 回滚` |
| B4 | 三件交叉一致 | 判据口径、固定串、退出码一致 | hit | `docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design.md:141` 与 `docs/superpowers/plans/2026-11-25-rule-eval-performance-and-cost.md:22`、`docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design-testcase.md:496` 同口径 |
| B8 | 可执行性 | 命令选项前置、Expected 可复跑 | hit | `docs/superpowers/plans/2026-11-25-rule-eval-performance-and-cost.md:24` `命令一律写成选项在文件之前`；`:60` `node --test --test-name-pattern "TC-WIN-01" scripts/rule-exec.test.mjs`；`:264` `Expected: … ④ markdown 检查通过（N 个文件 / M 张表）` |

- 交付物正文 问题项：**全过、无问题**（P0 = 0、P1 = 0；P2 无新增阻断）。
- 交付物附录（附录 A 映射 / 附录 C P2 处置）：**全过、无问题**（63 映射齐、13 条 P2 均有处置）。

### 11.6 结论与仍存事项

- **P0 = 0；P1 = 0；P2 = 0 未处置（11 已修/并入，2 条保留记录：P2-3、P2-4）。**
- **打回项已关闭，可进入实现。**
- 打回清单：**无**（P0 = 0、P1 = 0）。
- 非阻断建议（不构成问题项、不重开 P1）：
  1. C4 的呈现方式：Task 2～5 的 Step 1 以「ID 区间 + 条数 + testcase §13」列出（`docs/superpowers/plans/2026-11-25-rule-eval-performance-and-cost.md:112`、`:157`、`:197`、`:236`），63 个 ID 全覆盖、计数相加为 63，故判 C4 为 hit；若要求「一 ID 一行」，执行轮可再润色。
  2. 措辞限定：`docs/superpowers/plans/2026-11-25-rule-eval-performance-and-cost.md:22` 括号「会打红既有 2661 用例」——2661 的 reject 无 `queued`（`scripts/rule-exec.test.mjs:2672` `ev('A6', 'reject', 8)`），现码 queued 门（`scripts/rule-exec.mjs:2077` `if (Number.isInteger(q) && q > 0) {`）本不触发；该括号只对「无 queued 门的逐条 reject 检查」成立。当前选定口径（只看段内最大）已规避，不影响关闭判定。
- 未授权不查：本轮无「要求不查」的指令，本条不适用。
- 本轮写文件仅限本文件（追加本节），未改前文既有序号与结论，未 commit。
