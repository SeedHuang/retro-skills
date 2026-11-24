# 交付审计表：rule-eval PRD 缺口补齐（spec / testcase / plan）

> 声明：本审计表由审计专员 `reviewer-audit` 本人实例完成；证据栏空 = 不通过，不是待补。
> 审计对象：`docs/superpowers/specs/2026-11-24-rule-eval-prd-gaps-design.md`（下称 spec）、`docs/superpowers/specs/2026-11-24-rule-eval-prd-gaps-design-testcase.md`（下称 testcase）、`docs/superpowers/plans/2026-11-24-rule-eval-prd-gaps.md`（下称 plan）；`docs/prd/20261124141524-rule-eval-process-autonomy.md`（下称 PRD）只作背景，不要求逐条实现。
> 审计时间：2026-11-24（Asia/Shanghai，读取时点）。
> 回答目标：三份文档是否可交付；spec 是否覆盖 PRD 的 G0/G0.5、R1、R5、SLOW/段≤轮、R8 迁移、R3 文档、预算默认 50，并明确 R4/5.4.4/验收 11 为非目标；testcase 是否 AC1–AC12 全覆盖、正/负/边界计数自洽、命令与退出码可机检；plan 是否每个 Task 有文件、接口、可运行测试、验证命令、提交步骤且无占位；`--current-model` 四值、`--reopen` 参数与偏差 kind、`generatorSha256` 算法、SLOW 阈值、`--no-budget`、`migrate-timing` 退出码在三处是否一致；P0 / P1 / P2 各多少条；结论通过还是打回。
> 适用范围：`d:\Seed\retro-skills` 仓库，2026-11-24 读取时点的 spec / testcase / plan、`scripts/` 与 `skills/rule-eval/SKILL.md` 现状；不覆盖后续改动。
> 方法：Read / Grep / Glob 静态核对；本次未执行 `node --test`、`git`、`scs` 等命令，涉及运行的判定均标「静态判定」。
> 计数取数：首轮问题表 `^\| P0-` / `^\| P1-` / `^\| P2-` 逐档计数为 P0 = 3、P1 = 9、P2 = 10；第 7 次复审后未关闭 P0 = 0、P1 = 0、P2 记录 10 条（P2-3 已关闭，P2-1/2/4–11 记录不阻塞）；testcase 用例计数用 `^\| TC-[A-Z0-9-]+ \|` 等复算为 98 / 39 / 27 / 32，依据锚 27、给开发建议 16，与 testcase §9.2 一致。
> 结论：**第 7 次复审通过**（P0 = 0、P1 = 0；P2 10 条记录不阻塞；见文末「复审（第 7 次）」）。

## 0 过程标准核对（交付物正文 / 附录）

| # | 核对项 | 核对内容 | 结果 | 证据 |
|---|---|---|---|---|
| 1 | 依据充分、来源多源 | 依据锚计数 ≥ 2，且来自 ≥ 2 个不同文件 | hit | spec §8 共 17 条锚，覆盖 PRD、`scripts/`、`skills/`；testcase §11 共 24 条锚、来自 9 个文件（spec 1 + 脚本 8），见 `docs/superpowers/specs/2026-11-24-rule-eval-prd-gaps-design.md:191-208`、`docs/superpowers/specs/2026-11-24-rule-eval-prd-gaps-design-testcase.md:404-428` |
| 2 | 结论行各带依据锚 | 结论行逐行给出可核出处 | miss | testcase 每条 TC 的「判据」带 `spec:xxx`；但 spec AC1–AC12 表只有「观察点」，无逐行 `file:line`；plan Acceptance Mapping 只给 testcase ID，无 `file:line`。见 `docs/superpowers/specs/2026-11-24-rule-eval-prd-gaps-design.md:176-189`、`docs/superpowers/plans/2026-11-24-rule-eval-prd-gaps.md:696-706`；记为 P2-9 |
| 3 | 术语有中文解释 | 中文解释非空 | hit | spec §3 逐术语中文解释；testcase §1 逐术语中文解释；plan 依赖 spec / testcase 术语表，不重复定义，记 na（不适用：plan 非术语定义载体） | `docs/superpowers/specs/2026-11-24-rule-eval-prd-gaps-design.md:44-52`；`docs/superpowers/specs/2026-11-24-rule-eval-prd-gaps-design-testcase.md:13-28` |
| 4 | 正文无问题时显式写「全过、无问题」 | 问题项为空时该行存在 | miss | testcase 已写；spec / plan 无问题清单，也无该行。见 `docs/superpowers/specs/2026-11-24-rule-eval-prd-gaps-design-testcase.md:348`、`:383`、`:400`；spec 全文 `:1-237`、plan 全文 `:1-706` 无该行；记为 P2-8 |
| 5 | 附录无问题时显式写「全过、无问题」 | 附录问题项为空时该行存在 | miss | testcase 附录 §10 有「附录问题项为空：全过、无问题」（`docs/superpowers/specs/2026-11-24-rule-eval-prd-gaps-design-testcase.md:400`）；spec 无附录问题项、plan 无附录，均未写该行；记为 P2-8（同条覆盖正文与附录） |

## 本席清单（审计席卡）

| # | 条目 | 判定 | 依据 |
|---|---|---|---|
| 1 | 审计席卡：卡片合规核对 | na | 不适用：本轮交付物为 spec / testcase / plan 三件文档，无评审问题卡可核 |
| 2 | 审计席卡：级别匹配核对 | na | 不适用：无问题卡，无 P0/P1/P2 级别与触发序列可核 |
| 3 | 审计席卡：答辩合规核对 | na | 不适用：无答辩记录 |
| 4 | 审计席卡：计数一致核对 | hit | testcase 94 = 正 38 + 负 25 + 边界 31；A 锚 24；D 建议 16。复算证据见 `docs/superpowers/specs/2026-11-24-rule-eval-prd-gaps-design-testcase.md:371-379`，Grep 计数与之一致 |
| 5 | 审计席卡：轮际对账核对 | hit | spec / testcase / plan 同题同版本；plan 头部互指 spec 与 testcase。见 `docs/superpowers/plans/2026-11-24-rule-eval-prd-gaps.md:11-12`、`docs/superpowers/specs/2026-11-24-rule-eval-prd-gaps-design.md:3`、`docs/superpowers/specs/2026-11-24-rule-eval-prd-gaps-design-testcase.md:3-5` |
| 6 | 审计席卡：落点真实核对 | hit | 抽查 5 处均命中：`plan:149` → `scripts/rule-report.test.mjs:735`；`plan:233` → `scripts/rule-report.mjs:981`；`plan:383` → `scripts/rule-eval-status.mjs:21-53`；`plan:462` → `scripts/rule-report.mjs:1226` / `:1127`；`plan:571` → `scripts/rule-exec.mjs:1954` |
| 7 | 审计席卡：证据复算核对 | hit | testcase 六条 Grep 期望数与实际一致：94 / 38 / 25 / 31 / 24 / 16；见 `docs/superpowers/specs/2026-11-24-rule-eval-prd-gaps-design-testcase.md:72-81` |
| 8 | 审计席卡：转录核对 | na | 不适用：本任务无 `docs/devworkflows/**/gate-record.md`；Glob 命中 7 个 gate-record，均属其他任务目录 |

## A 节 过程闭环

| 项 | 核对内容 | 判据 | 类型 | 结果 | 理由 | 适用性 | 证据 |
|---|---|---|---|---|---|---|---|
| A0 | gate-record 转录核对 | 本任务 gate-record 行存在且摘句行号一致 | 转录 | na | 本任务无 `docs/devworkflows/**/gate-record.md`；Glob 命中 7 个 gate-record 均属其他任务 | 不适用：无本任务 devworkflows 目录，无签字原文可转录 | 查无记录：范围 `docs/devworkflows/`，方式 Glob `**/gate-record.md`，结果 7 条、无 `2026-11-24-rule-eval-prd-gaps`；审计对象见 `docs/superpowers/specs/2026-11-24-rule-eval-prd-gaps-design.md:1`、`docs/superpowers/plans/2026-11-24-rule-eval-prd-gaps.md:1` |
| A1 | 终态对账（三件同题、版本一致） | plan 的 Spec / Testcase 路径存在且指向同一次需求 | 对账 | hit | plan 头部互指 spec、testcase；testcase 声明被测 spec 为同一路径；三件标题同主题 | 适用 | `docs/superpowers/plans/2026-11-24-rule-eval-prd-gaps.md:11-12`；`docs/superpowers/specs/2026-11-24-rule-eval-prd-gaps-design.md:3-5`；`docs/superpowers/specs/2026-11-24-rule-eval-prd-gaps-design-testcase.md:3-5` |
| A2 | P0 / P1 清零 | P0 = 0 且 P1 = 0 | 计数 | hit | 首轮 P0 = 3、P1 = 9；第 7 次复审后 P0 = 0、P1 = 0，已清零 | 适用 | 见本文问题表与文末「复审（第 7 次）」 |
| A3 | 落点抽查 ≥ 3 | plan 标注的修改行号在现状代码中真实存在 | 抽查 | hit | 抽查 5 处均命中：`REPO`、`initRun`、status 参数/输出、`segmentSpans` / `statusWithGates`、rule-exec 子命令白名单 | 适用 | `docs/superpowers/plans/2026-11-24-rule-eval-prd-gaps.md:149` → `scripts/rule-report.test.mjs:735`；`plan:233` → `scripts/rule-report.mjs:981`；`plan:383` → `scripts/rule-eval-status.mjs:21-53`；`plan:462` → `scripts/rule-report.mjs:1226` / `:1127`；`plan:571` → `scripts/rule-exec.mjs:1954` |
| A4 | P2 三态齐 | P0 / P1 / P2 三档均有条目，且各条带依据与修法 | 完整性 | hit | 首轮 P0 = 3、P1 = 9、P2 = 10；第 7 次复审后 P0 = 0、P1 = 0、P2 记录 10 条（P2-3 关闭，P2-11 记录），三档仍齐 | 适用 | 见本文问题表与文末「复审（第 7 次）」 |
| A5 | 数字一致 | plan 内数字、阈值、期望互不矛盾，且与 spec / testcase 一致 | 复算 | hit | testcase 98 / 39 / 27 / 32、A 27 复算一致；SLOW 标签在 spec:129 / plan:675 / testcase TC-SLOW-13 三处一致；AC13 已统一为 stderr | 适用 | `docs/superpowers/specs/2026-11-24-rule-eval-prd-gaps-design.md:129`、`:202`；`docs/superpowers/plans/2026-11-24-rule-eval-prd-gaps.md:675`；`docs/superpowers/specs/2026-11-24-rule-eval-prd-gaps-design-testcase.md:79-84`、`:273` |
| A6 | 升级项终裁 | 升版门有可机械判定的前置条件，且不越过数据保护约束 | 终裁 | na | 本设计无 specVersion 升版门；R5 是生成器指纹门，不是升版门；`--adopt-generator` 已明确不纳入本设计，留用户裁决 | 不适用：无升版门 / 升级项需终裁 | `docs/superpowers/specs/2026-11-24-rule-eval-prd-gaps-design.md:231`、`:37-42` |

## B 节 按完成判据逐交付物核对

| 项 | 核对内容 | 判据 | 类型 | 结果 | 理由 | 适用性 | 证据 |
|---|---|---|---|---|---|---|---|
| B1 | spec → testcase：AC1–AC12 覆盖 | AC1–AC12 每条有可执行用例；正/负/边界计数自洽 | 覆盖 | hit | 覆盖表声明 AC1–AC12 全覆盖、94 条（38 / 25 / 31）；Grep 复算一致；每条 TC 有前置 / 步骤 / 预期 / 判据 | 适用 | `docs/superpowers/specs/2026-11-24-rule-eval-prd-gaps-design-testcase.md:83-99`、`:371-379`；Grep `^\| TC-[A-Z0-9-]+ \|` = 94、`正` = 38、`负` = 25、`边界` = 31 |
| B2 | spec → plan：S 项与 AC 承接 | 每个 S 项与 AC 都有任务、文件、接口、验证入口 | 覆盖 | miss | S-G0 / S-REOPEN / S-FINGERPRINT / S-SLOW / S-MIGRATE / S-BUDGET / S-DOC 均有 Task 与文件；但 Task 8 无 **Interfaces** 段（P2-3），且 plan 测试落点与 testcase 指定文件不一致（P1-8 / P1-9） | 适用 | `docs/superpowers/plans/2026-11-24-rule-eval-prd-gaps.md:25-42`、`:633-640`；`docs/superpowers/specs/2026-11-24-rule-eval-prd-gaps-design.md:25-33` |
| B3 | plan 步骤可独立验证、无占位 | 每步验证命令可直接跑；期望输出可机械比对；无 TBD / 按需 / 类似上文 | 可执行 | miss | Task 1 单测的文件顺序断言与实现相反；Task 3 测试缺 `appendFileSync` import；Task 6 测试绕过 `generateReports`，拿不到 `slow` / `clamped`；Task 7 夹具多一个无 kind 的旧计时文件；Task 8 e2e 无证据、无时钟前移，`--finish` 达不到 exit 0 | 适用 | `docs/superpowers/plans/2026-11-24-rule-eval-prd-gaps.md:73-81`、`:261`、`:474-530`、`:581-596`、`:648-658`；`scripts/rule-report.test.mjs:4`；`scripts/rule-report.mjs:1349-1356`；`scripts/rule-exec.test.mjs:119`、`:133` |
| B4 | plan → testcase：验证命令覆盖声称 AC | 每个 Task 的验证命令覆盖其声称的 AC；无只写实现、不写失败测试的任务 | 一致 | miss | plan 内可运行测试约 12 条，testcase 设计 94 条；Task 5 只有 1 个 test 却映射 `TC-G0-01..19`；Task 8 Step 4 还要求执行期「补进」用例，无法证明 AC 全被 plan 级失败测试承接 | 适用 | `docs/superpowers/plans/2026-11-24-rule-eval-prd-gaps.md:394-421`、`:670-672`、`:696-706`；`docs/superpowers/specs/2026-11-24-rule-eval-prd-gaps-design-testcase.md:175-198`、`:371-379` |
| B5 | 一致性与可执行性：命令名 / 参数 / 文件名 / 退出码 | 三处一致，且命令可直接执行 | 一致 | miss | 已核对一致项：`--current-model` 四值、`--reopen` 参数与 `reopen` / `marker-rebuilt` 偏差 kind、`generatorSha256` 拼接算法、SLOW 600000 / 780000 阈值、`--no-budget`、`migrate-timing` 0 / 2 / 1 退出码；不一致项：testcase `R` / `M` 占位未定义、`--add-credits` 等步骤缺 `--model`；plan SLOW「无法计算」分支缺省、legacy 落点为 `run.json`、migrate 失败偏差未写 | 适用 | `docs/superpowers/specs/2026-11-24-rule-eval-prd-gaps-design.md:107`、`:116-119`、`:74`、`:128-130`、`:135-138`、`:65`；`docs/superpowers/specs/2026-11-24-rule-eval-prd-gaps-design-testcase.md:227`、`:268`、`:286`；`docs/superpowers/plans/2026-11-24-rule-eval-prd-gaps.md:290`、`:548-549`、`:614` |
| B6 | 范围纪律 | plan 不越界实现 R4 / 5.4.4 / 验收 11；不改判分口径；本阶段只允许文档 | 范围 | hit | Global Constraints 明确不实现 5.4.4 超时 / 重派与验收 11 调度可复现；spec §2.2 宣布 R4 作废；未发现 plan 要求改判分器、答案键或五项执行度定义 | 适用 | `docs/superpowers/plans/2026-11-24-rule-eval-prd-gaps.md:23`；`docs/superpowers/specs/2026-11-24-rule-eval-prd-gaps-design.md:37-42` |
| B7 | 风险与回滚 | 覆盖预算默认 50、指纹误伤、reopen 与 attempt、段钳制、迁移重复、旧轮兼容 | 回滚 | hit | plan Risks 表与 spec §9 覆盖上述六类，并给出 `--no-budget`、`git revert`、只复制不删源、legacy 放行等回滚 | 适用 | `docs/superpowers/plans/2026-11-24-rule-eval-prd-gaps.md:683-692`；`docs/superpowers/specs/2026-11-24-rule-eval-prd-gaps-design.md:212-221` |
| B8 | 交付物存在且可读 | spec / testcase / plan 三件均存在且正文可读 | 存在性 | hit | 三件均存在可读；第 6 次读取时点行数：spec 253 行、testcase 474 行、plan 904 行 | 适用 | `docs/superpowers/specs/2026-11-24-rule-eval-prd-gaps-design.md:1`；`docs/superpowers/specs/2026-11-24-rule-eval-prd-gaps-design-testcase.md:1`；`docs/superpowers/plans/2026-11-24-rule-eval-prd-gaps.md:1` |
| B9 | spec → PRD 未完成机器项 | G0/G0.5、R1、R5、SLOW/段≤轮、R8 迁移、R3 文档、预算默认 50 均有落点；R4 / 5.4.4 / 验收 11 明确非目标 | 覆盖 | hit | spec §2.1 逐项列 S-G0 / S-REOPEN / S-FINGERPRINT / S-SLOW / S-MIGRATE / S-BUDGET / S-DOC；§2.2 明确 R4 作废、5.4.4 与验收 11 不做；AC9 承接 R3 文档 | 适用 | `docs/superpowers/specs/2026-11-24-rule-eval-prd-gaps-design.md:25-42`、`:185-189`；PRD `docs/prd/20261124141524-rule-eval-process-autonomy.md:255-277` |
| B10 | plan 引用 helper 真实存在 | 用户点名的 helper 在现状测试文件中存在且签名可复用 | 抽查 | hit | 逐项命中：`fullFixture` / `reportFile` / `realRuleDir` / `REPO` 在 `scripts/rule-report.test.mjs:735-741`、`:1137`、`:738`；`fixture` 在 `scripts/rule-clean.test.mjs:15`；`makeRoot` / `runCli` / `SRC` 在 `scripts/rule-eval-status.test.mjs:15-17`、`:53`；另 `tempExec` / `seedRuns` / `slotCliRoot` 在 `scripts/rule-exec.test.mjs:104`、`:147`、`:2112`；`readDeviations` 在 `scripts/lib/deviations.mjs:5` | 适用 | `docs/superpowers/plans/2026-11-24-rule-eval-prd-gaps.md:149`、`:325`、`:393`、`:475`、`:581`；`scripts/rule-report.test.mjs:735-741`、`:1137`；`scripts/rule-clean.test.mjs:15`；`scripts/rule-eval-status.test.mjs:15-17`、`:53`；`scripts/rule-exec.test.mjs:104`、`:147`、`:2112`；`scripts/lib/deviations.mjs:5` |

> B 节为首轮核对结论；第 7 次复审对 B2 / B3 / B4 / B5 的 P0 / P1 状态更新见文末「复审（第 7 次）」，P0 / P1 均已清零。

## 问题表（P0 / P1 / P2）

> 以下为首轮问题表，保留原始证据与修法；第 7 次复审的逐条状态见文末「复审（第 7 次）」，未关闭 P0 = 0、P1 = 0、P2 记录 10 条（P2-3 关闭，P2-11 记录）。

### P0（阻断交付）

| 编号 | 级别 | 证据（文件:行号 / 原文摘句） | 影响 | 修法（文档 + 节） |
|---|---|---|---|---|
| P0-1 | P0 | `docs/superpowers/plans/2026-11-24-rule-eval-prd-gaps.md:80` 测试断言 `assert.deepEqual(a.files, GENERATOR_INPUTS)`；`:115-119` 的 `GENERATOR_INPUTS` 顺序为 `tools/docgen/builders/cli.mjs`、`scripts/rule-questions.mjs`、`scripts/rule-baseline.mjs`；`:125` 实现 `const files = [...GENERATOR_INPUTS].sort()` 并 `:135` `return { sha256: ..., files }`，返回的是升序列表 | Task 1 的「先写失败测试」在实现后仍失败：`files` 升序 ≠ 常量原序；TDD 绿灯不成立，AC4 指纹算法的 plan 级验证落空 | 修 **plan Task 1 Step 1 / Step 3**：测试改为 `assert.deepEqual(a.files, [...GENERATOR_INPUTS].sort())`，或实现返回 `GENERATOR_INPUTS` 原序、仅对哈希拼接使用排序副本；二选一，不能同时保留 |
| P0-2 | P0 | `docs/superpowers/plans/2026-11-24-rule-eval-prd-gaps.md:261` 测试调用 `appendFileSync(join(root, 'scripts', 'rule-questions.mjs'), '\n// drift\n')`；`scripts/rule-report.test.mjs:4` 的 `node:fs` import 为 `cpSync, copyFileSync, existsSync, mkdtempSync, mkdirSync, readdirSync, renameSync, writeFileSync, readFileSync, rmSync`，无 `appendFileSync` | Task 3 的「生成器文件变化 → finish exit 2」测试一启动即 `ReferenceError: appendFileSync is not defined`；AC4 / AC10 的 plan 级指纹门验证不可运行 | 修 **plan Task 3 Step 1**：在 `scripts/rule-report.test.mjs` 的 `node:fs` import 补 `appendFileSync`（与 Task 2 对 `rule-clean.test.mjs` 的处理一致），或改用 `writeFileSync(..., readFileSync(...) + '\n// drift\n')` |
| P0-3 | P0 | `docs/superpowers/plans/2026-11-24-rule-eval-prd-gaps.md:476-480` 的 `renderRoundReport` 直接调用 `renderReport({ cfg, root, result: RESULT, cases, answers, ... })`，未传 `slow` / `clamped` / `inconsistent`；`:546-552` 的实现却把 `roundMs`、`peak`、`slow` 放在 `generateReports` 计算，再「传给 `renderReport` / `statusWithGates`」；`:503-530` 测试却断言 `renderReport` 直接返回 `INCOMPLETE（SLOW）` 与 `clamped` | Task 6 的 SLOW 与钳制测试绕过 `generateReports`，按 plan 的接口归属拿不到 `slow` / `clamped`；AC5 / AC6 的 plan 级失败测试永不转绿 | 修 **plan Task 6 Step 1 或 Step 3**：测试改为调用 `generateReports`（并读取其写出的报告文件），或把 `roundMs` / `peak` / `slow` / `clamped` 的计算下沉到 `renderReport` 并在接口中写清；当前「计算在 generateReports、测试调 renderReport」必须二选一 |

### P1（必须修）

| 编号 | 级别 | 证据（文件:行号 / 原文摘句） | 影响 | 修法（文档 + 节） |
|---|---|---|---|---|
| P1-1 | P1 | `docs/superpowers/specs/2026-11-24-rule-eval-prd-gaps-design.md:77` 声明偏差 kind 含 `timing-migrate-failed`；`docs/superpowers/specs/2026-11-24-rule-eval-prd-gaps-design-testcase.md:271` 的 TC-MIG-04 断言 `execution/deviations.json` 含 `kind:'timing-migrate-failed'`，`:278` 的 TC-MIG-11 同；`docs/superpowers/plans/2026-11-24-rule-eval-prd-gaps.md:614` 只写「写偏差 `timing-migrated`」，失败路径只 `failed.push` | 坏 JSON / 缺 kind / 未知 kind 的迁移失败不会留偏差；TC-MIG-04 / TC-MIG-11 与 spec §4.2 的偏差账要求落空，AC7 不能机检 | 修 **plan Task 7 Step 3**：解析失败、缺 kind、未知 kind 三项均追加偏差 `{kind:'timing-migrate-failed', file, reason}`；成功仍写 `timing-migrated` |
| P1-2 | P1 | `docs/superpowers/specs/2026-11-24-rule-eval-prd-gaps-design.md:82` 把 `generator-fingerprint: legacy` 列在「报告固定文本（可机检）」；`:161` 写旧标记「报告/偏差记 `generator-fingerprint: legacy`」；`docs/superpowers/specs/2026-11-24-rule-eval-prd-gaps-design-testcase.md:225` 的 TC-FP-05 断言报告匹配 `/generator-fingerprint:\s*legacy/`，`:310` 的 TC-LEG-03 断言报告或偏差匹配；`docs/superpowers/plans/2026-11-24-rule-eval-prd-gaps.md:290` 却写「在 `run.json` 写 `generatorFingerprint: 'legacy'`」 | 实现按 plan 写进 `run.json`，报告与偏差都不出现约定文本；TC-FP-05 / TC-LEG-03 失败，AC4 / AC10 的 legacy 分支不可机检 | 修 **plan Task 3 Step 3**：改为在报告固定文本或偏差账写 `generator-fingerprint: legacy`（与 spec §4.2 / §6 一致）；`run.json` 可保留 camelCase 字段但不得替代约定文本 |
| P1-3 | P1 | `docs/superpowers/specs/2026-11-24-rule-eval-prd-gaps-design.md:128` 的 SLOW 判定为「`roundPeak >= 4` 或无法计算：`roundMs >= 600000` → SLOW」；`:228` 假设 A4 同；`docs/superpowers/plans/2026-11-24-rule-eval-prd-gaps.md:548-549` 实现为 `const peak = roundPeakOf(...) ?? scheduling.peak`，`slow = ... ((peak>=4 && roundMs>=600000) || (peak<=3 && roundMs>=780000))`；`peak` 为 `undefined` 时两个分支都不成立 | 当 `scheduling.json` 缺失或 `peak` 字段也缺失时，按 spec 应「无法计算 → 600000 阈值 → SLOW」，按 plan 会判不 SLOW；AC5 的「无法计算」分支未被覆盖，慢轮可能静默 PASS | 修 **plan Task 6 Step 3**：把 `peak == null` 映射为 4 并发口径（`roundMs >= 600000 → SLOW`），或在 `roundPeakOf` 返回 `null` 时显式置 `peak = 4`；同时补一条无 `scheduling.json` / 无 `peak` 的测试 |
| P1-4 | P1 | `docs/superpowers/plans/2026-11-24-rule-eval-prd-gaps.md:581-596` 的 Task 7 测试先 `const { root, execDir } = tempExec()`；`scripts/rule-exec.test.mjs:119` 的 `tempExec()` 调用 `seedActive(execDir)`，`:133` 写入 `timing/T01-e1.json`（`meta: {}`）；plan 再写 `timing/T01-E1.json`（`meta.kind='exec'`）。在大小写敏感文件系统上两份并存，迁移会把 `T01-e1.json` 记为「缺 kind」失败，退出码 1；测试却断言首次迁移 `a.status === 0` | 该测试在 Linux / macOS CI 必失败；在 Windows 大小写不敏感文件系统上被覆盖而偶然通过，夹具不可移植；AC7 正例不可稳定复现 | 修 **plan Task 7 Step 1**：改用不预置旧计时文件的夹具，或先删除 `seedActive` 写的 `T01-e1.json`，或给 `tempExec()` 增加「不写旧计时」选项；迁移扫描前显式列出期望的平铺文件集合 |
| P1-5 | P1 | `docs/superpowers/plans/2026-11-24-rule-eval-prd-gaps.md:648-658` 的 Task 8 e2e 只建 `rules/demo.md`、`tasks.json`、`questions.json` 与三个生成器文件，随即执行 `--init`、`--finish`、`--reopen`；`scripts/rule-report.mjs:1349` 的 `finishRun` 要求 `classifyRule` 状态为 `evaluated-pass` / `evaluated-fail`，`:1354-1356` 要求 `durationMsOf` 为正；plan 未造任何 run / 判定，也未前移时钟 | e2e 冒烟的 `--finish` 会因「判定未完成」或「开始时间非法」exit 2，达不到 plan 写的「finish exit 0（零用量不拦）」；后续 `--reopen` 也因未收尾失败，AC3 / AC8 / AC10 的端到端证明落空 | 修 **plan Task 8 Step 2**：先用现有 `fullFixture()` / `seedEvidence()` 造完整证据，或显式 seed `evaluated-pass` 状态；`--init` 后 `ageRound` / `ageRoundBoth` 前移时钟；把 e2e 预期改为可复现的退出码与文件断言 |
| P1-6 | P1 | `docs/superpowers/specs/2026-11-24-rule-eval-prd-gaps-design-testcase.md:227` 的 TC-FP-07 命令为 `node scripts/rule-clean.mjs --rule R --if-rule-changed --root <root>`；`:268` 的 TC-MIG-01 为 `migrate-timing --rule R --model M ...`；`:275`、`:277-278` 同；但 `:32-47` 的夹具复用说明中真实 rule 是 `REAL_RULE`、真实模型是 `REAL_MODEL`，全文未定义 `R` / `M` 的绑定 | 按字面执行 `--rule R` 会走 `unknown rule` / 找不到数据目录 exit 2；TC-FP-07 期望 exit 0、TC-MIG-01 期望 exit 0 都无法达到；AC4 / AC7 用例不可执行 | 修 **testcase §7 TC-FP-07..13、TC-MIG-01..11**：把 `R` / `M` 统一替换为 `REAL_RULE` / `REAL_MODEL`（或明确写 `R = REAL_RULE`、`M = REAL_MODEL`），并在 §2 夹具表给出绑定 |
| P1-7 | P1 | `docs/superpowers/specs/2026-11-24-rule-eval-prd-gaps-design-testcase.md:37` 的 `runReport(root, ...args)` 只拼 `scripts/rule-report.mjs --rule <REAL_RULE> --root <root> ...`，不含 `--model`；`:284` 的 TC-BUD-01 步骤为 `--init --spec-version v1`，`:286` 的 TC-BUD-03 为 `--add-credits --session-id S1 --credits 50`，`:290-291` 的 TC-BUD-07/08 同；`scripts/rule-report.mjs:1404` 的 `main` 对所有 mode 先判 `if (!opt.model) throw failReport(2, '--model 必填')` | 按字面执行，TC-BUD-01 / 03 / 07 / 08 等会在参数层 exit 2，测不到预算默认、告警与超限逻辑；AC8 的多数用例不可执行 | 修 **testcase §2.1 helper 说明、§7 TC-BUD 全组**：明确 `runReport` 默认注入 `--model REAL_MODEL`，或在每条 `--init` / `--finish` / `--add-credits` 步骤补 `--model`；与 spec §4.1 的「新增参数」列区分「已必填参数」 |
| P1-8 | P1 | `docs/superpowers/specs/2026-11-24-rule-eval-prd-gaps-design-testcase.md:49` 指定新测试文件 `scripts/rule-gaps.test.mjs`，`:53` 定义 `withGenerator(root)` 与 `fullFixtureWithGenerator() = withGenerator(fullFixture())`，`:67-69` 批量命令为 `node --test scripts/rule-gaps.test.mjs`；`docs/superpowers/plans/2026-11-24-rule-eval-prd-gaps.md:28-42` 的 File Structure 无 `scripts/rule-gaps.test.mjs`，`:51` 改为「Modify: `scripts/rule-report.test.mjs`（`fullFixture()` 复制三个生成器文件）」，`:139-149` 直接在 `fullFixture()` 内复制三文件 | 执行 plan 不会产出 testcase 指定的测试文件与 `fullFixtureWithGenerator()`；testcase 的批量命令无文件可跑，且 `fullFixture()` 与 `fullFixtureWithGenerator()` 语义重叠（前者已被改为含生成器文件，后者再复制一次）；AC4 夹具策略三处不一致 | 修 **plan File Structure / Task 1**：二选一——(a) 新建 `scripts/rule-gaps.test.mjs` 并实现 `withGenerator` / `fullFixtureWithGenerator`，或 (b) 在 testcase §2 明确测试落在现有 `*.test.mjs`，删除 `rule-gaps.test.mjs` 与 `fullFixtureWithGenerator()` 说法；不能一处要求新文件、另一处不建 |
| P1-9 | P1 | `docs/superpowers/plans/2026-11-24-rule-eval-prd-gaps.md:407-421` 的 Task 5 只有一个 `test('--current-model：complete-finished + ask-user；无指针 → unknown'`；`:698` 的 Acceptance Mapping 却声称 `AC1/AC2/AC12 → TC-G0-01..19`；`:670-672` 的 Task 8 Step 4 仍要求「若发现无用例的 AC，补进对应测试文件」；`docs/superpowers/specs/2026-11-24-rule-eval-prd-gaps-design-testcase.md:175-198`、`:324-325` 实际定义 19 个 G0 用例 | plan 的 Task 级测试数约 12，远少于 testcase 的 94；AC1 的 14 条、AC2 的 3 条、AC12 的 2 条没有对应 plan 级失败测试；执行者按 plan 做会漏掉非法字符、unknown、多 rule、JSON 字段等分支；「补进」是执行期延后动作，不是本轮可验收的测试 | 修 **plan Task 5 Step 1 / Task 8 Step 4 / Acceptance Mapping**：把 19 个 G0 用例按 TC ID 落入 Task 5 的失败测试（至少覆盖四值、无指针/已放弃、空串/空格/超长、`--rules`、`--json`、缺省一致）；其余 AC 同样按 testcase ID 逐条落测试；删除执行期「补进」表述，改为已列清单 |

### P2（记录即可）

| 编号 | 级别 | 证据（文件:行号 / 原文摘句） | 影响 | 处置建议 |
|---|---|---|---|---|
| P2-1 | P2 | `docs/superpowers/specs/2026-11-24-rule-eval-prd-gaps-design-testcase.md:262` 的 TC-CLAMP-05 写「解析四行（整轮/理解度/执行度/复述/稳定性）中的毫秒值」，括号内实为五行（整轮 + 四分段） | 用例描述自相矛盾，读者可能只解析四行 | 改为「解析五行（整轮 + 理解度/执行度/复述/稳定性）」 |
| P2-2 | P2 | `docs/superpowers/specs/2026-11-24-rule-eval-prd-gaps-design.md:77` 声明偏差 kind 含 `generator-changed`；plan 与 testcase 全文未出现该 kind 的生产点或断言 | 声明了无人写入的偏差类型，账本契约与实现不一致 | 删除 `generator-changed`，或在 finish 指纹门失败时明确写入并补断言 |
| P2-3 | P2 | `docs/superpowers/plans/2026-11-24-rule-eval-prd-gaps.md:633-640` 的 Task 8 只有 Files / Test，无 **Interfaces** 段；Task 1–7 均有 Interfaces | 不满足「每个 Task 有接口」的形式要求，Task 8 的输入输出边界不清 | 在 Task 8 补 Interfaces：消费 Task 1–7 的 CLI 与测试文件，产出 SKILL 文本与 AC 对账表 |
| P2-4 | P2 | `docs/superpowers/plans/2026-11-24-rule-eval-prd-gaps.md:270-277` 的 Task 3 第三个测试先 `--init --no-budget`，再 `--init --no-budget --budget 50`，只断言第二次 status 2；`scripts/rule-report.mjs:989-991` 会先因「存在未完成轮」exit 2 | 测试通过的原因不是 `--no-budget` / `--budget` 互斥，而是活动轮前置错误；AC8 的互斥分支未被有效覆盖 | 改为在无活动轮的夹具上测互斥，并断言 stderr 含 `--no-budget` / `--budget` 互斥文案 |
| P2-5 | P2 | `docs/superpowers/plans/2026-11-24-rule-eval-prd-gaps.md:358` 的 `reopenRun` 写 `budget = noBudget ? undefined : (budget ?? 50)`，未提 `parseDecimalArg`；spec §4.1 要求 `--budget <n>` | 若 `budget` 来自 `parseArgs` 的字符串，可能把字符串写进 `budget.json.limit`，后续数值比较失真 | 在 `reopenRun` 或 `main` 对 `--budget` 统一走 `parseDecimalArg`，与 `initRun` 一致 |
| P2-6 | P2 | `docs/superpowers/plans/2026-11-24-rule-eval-prd-gaps.md:574-576` 的 Task 7 Interfaces 写「Consumes: `timingFileFor` / `timingDir`」；`scripts/rule-exec.mjs:18` 当前只 `import { durationMsOf, readStart } from './lib/timing.mjs'` | 实现者若照现状不补 import，Task 7 会 `ReferenceError` | 在 Task 7 Files/Step 3 明确补 `import { timingFileFor, timingDir } from './lib/timing.mjs'` |
| P2-7 | P2 | `docs/superpowers/specs/2026-11-24-rule-eval-prd-gaps-design-testcase.md:317` 的 TC-AC11-02 写「`fullFixtureWithGenerator()` + legacy `run.json` + `seedFourSegments`」，但未指定 legacy `run.json` 写到哪个 `reportDir`，也未给 `runReport` 注入 `--model` | 用例不可直接执行，AC11 的 FAIL=1 分支夹具不完整 | 明确 `reportRel` 与 `run.json` 路径，并按 `runReport(root, '--model', M)` 调用 |
| P2-8 | P2 | `docs/superpowers/specs/2026-11-24-rule-eval-prd-gaps-design-testcase.md:348`、`:383`、`:400` 已写「全过、无问题」；spec 全文 `:1-237`、plan 全文 `:1-706` 无该行 | 角色卡要求问题项为空时显式写该行；spec / plan 的过程标准自检不完整 | 在 spec §10 后、plan 末尾各加一行「全过、无问题（本轮无未解决项）」或列出未关闭项 |
| P2-9 | P2 | `docs/superpowers/specs/2026-11-24-rule-eval-prd-gaps-design.md:176-189` 的 AC 表列为「AC / 判据 / 观察点」，无逐行 `file:line`；`docs/superpowers/plans/2026-11-24-rule-eval-prd-gaps.md:696-706` 的 Acceptance Mapping 只给 testcase ID，无 `file:line` | 结论行不能逐行核到来源；只能靠 spec §8 与 testcase §11 的汇总锚 | 在 AC 表「观察点」列补 `spec:xxx`，或在 Acceptance Mapping 补 `testcase:line` |
| P2-10 | P2 | `docs/superpowers/plans/2026-11-24-rule-eval-prd-gaps.md:615` 的 Task 7 Step 3 只写「`--dry-run` 只打印计划」；`docs/superpowers/specs/2026-11-24-rule-eval-prd-gaps-design-testcase.md:270` 的 TC-MIG-03 要求 stdout 含该文件名，且新路径目录不存在 | dry-run 输出格式未定义，TC-MIG-03 无法按 plan 机检 | 在 plan Task 7 Step 3 写明 dry-run 输出 `dry-run <源> -> <目标>` 或等价可匹配格式 |

## 结论

- 通过：是（第 7 次复审；P0 = 0、P1 = 0）。
- 有条件通过：否。
- 打回清单：无（第 7 次复审 P0 = 0、P1 = 0）。
- 计数：首轮问题表 P0 = 3、P1 = 9、P2 = 10；第 7 次复审后未关闭 P0 = 0、P1 = 0、P2 记录 10 条（P2-3 已关闭，P2-11 记录）。
- 总体结论：**第 7 次复审通过。** P1-11 已关闭：plan Task 4 的 AC13 恢复测试在 `applyRulesStub()` 后新增 `resignStub()` 并断言 `resigned === 1`，与 testcase TC-RO-15 的「重签」步骤对应。P1-10 / P1-12 此前已关闭；P0 / P1 清零。P2-3 已关闭，其余 P2 记录不阻塞。详见文末「复审（第 7 次）」。

## P0 / P1 清零条件

1. **P0-1**：plan Task 1 测试与实现统一 `files` 顺序；`node --test scripts/lib/generator-fingerprint.test.mjs` 的 3 条用例全部通过。
2. **P0-2**：plan Task 3 测试补齐 `appendFileSync` import 或改写追加方式；`node --test scripts/rule-report.test.mjs` 不再因未定义标识符报错。
3. **P0-3**：plan Task 6 的 SLOW / 钳制测试与实现归属一致（统一走 `generateReports` 或统一在 `renderReport` 计算）；TC-SLOW / TC-CLAMP 的 plan 级测试能转绿。
4. **P1-1**：plan Task 7 在坏 JSON、缺 kind、未知 kind 三条失败路径写 `timing-migrate-failed` 偏差；TC-MIG-04 / TC-MIG-11 可断言。
5. **P1-2**：plan Task 3 在报告或偏差写 `generator-fingerprint: legacy`；TC-FP-05 / TC-LEG-03 可匹配。
6. **P1-3**：plan Task 6 把 `peak == null` / 无法计算映射为 4 并发口径；补无 `scheduling.json` / 无 `peak` 的测试。
7. **P1-4**：plan Task 7 夹具去掉或显式处理 `seedActive` 的 `T01-e1.json`；跨平台首次迁移均 exit 0。
8. **P1-5**：plan Task 8 e2e 造齐 `evaluated-pass` 证据并前移时钟；`--finish` exit 0、`--reopen` 可继续。
9. **P1-6**：testcase 的 `R` / `M` 全部绑定到 `REAL_RULE` / `REAL_MODEL`；TC-FP / TC-MIG 命令可直接执行。
10. **P1-7**：testcase 的 `--init` / `--finish` / `--add-credits` 步骤补 `--model`，或明确 `runReport` 默认注入；TC-BUD 全组可进入预算逻辑。
11. **P1-8**：plan 与 testcase 统一测试文件与夹具策略（`scripts/rule-gaps.test.mjs` + `fullFixtureWithGenerator()` 或现有 `*.test.mjs` + `fullFixture()`）；不再出现「一处要求新文件、另一处不建」。
12. **P1-9**：plan Task 5 / Task 8 按 testcase ID 逐条落失败测试，删除执行期「补进」；Acceptance Mapping 与测试文件、用例名可互查。

清零判定：上述 12 条全部修完，本席按本文问题表复算 P0 = 0、P1 = 0，方可改判「通过」；任一 P0 / P1 未闭，结论保持「打回」。

## 越权声明

本次审计只读 spec / testcase / plan / PRD、`scripts/` 与 `skills/rule-eval/SKILL.md`，仅写入本文件 `docs/superpowers/reviews/2026-11-24-rule-eval-prd-gaps/delivery-audit.md`；未修改 spec / testcase / plan，未运行会写盘或改变工作区的命令。无越权记录；未代填他人签名。

## 复审（第 2 次）

> 时点：2026-11-24（第 2 次读取）｜对象：修订后的 plan 与 testcase（spec 未改）｜方法：Read / Grep / Glob 静态核对；未执行 `node --test`、`git`、`scs`，运行相关判断均标「静态判定」。
> 回答目标：首轮 P0-1..3、P1-1..9 是否关闭；P2 逐条处置结论；复算后 P0 / P1 / P2 计数；结论通过还是打回。
> 计数：未关闭 P0 = 0、P1 = 2（P1-6、P1-9 open）、P2 记录 9 条（P2-3 closed；P2-1/2/4–10 记录不阻塞）。
> 结论：**仍打回**（打回清单 P1-6、P1-9）。

### P0 逐条状态

- P0-1 **closed**：plan:80 已改为 `assert.deepEqual(a.files, [...GENERATOR_INPUTS].sort())`，与 plan:125 / :135 的排序返回一致。
- P0-2 **closed**：plan:246 已注明「文件顶部 import 增加 appendFileSync」，plan:262 的调用有对应 import 指示；测试不再因未定义标识符报错（静态判定）。
- P0-3 **closed**：plan:501 声明 Produces `roundGates(root, rule, reportDir) -> {roundMs, peak, slow, clamped, inconsistent}`；plan:504 声明 `renderReport({..., roundGates})`；plan:510-514 测试先 `roundGates(...)` 再传 `roundGates: gates`，与实现归属一致。

### P1 逐条状态

- P1-1 **closed**：plan:647-648 对解析失败、缺 kind、未知 kind 均写 `{kind:'timing-migrate-failed', file, reason}`；testcase:273 / :280 的 TC-MIG-04 / TC-MIG-11 可断言。
- P1-2 **closed**：plan:291 改为「报告参数传入（报告写 `generator-fingerprint: legacy`），同时追加偏差」；testcase:227 / :312 的报告/偏差匹配成立。偏差 kind 命名另记 P2-2。
- P1-3 **closed**：plan:584 `p = peak ?? 4`，plan:585 按 `p >= 4` / `p <= 3` 判 SLOW；「无法计算」已回到 4 并发口径。
- P1-4 **closed**：plan:620-621 先 `rmSync(timingFileOf(execDir, 'T01-e1'), { force: true })`；`scripts/rule-exec.test.mjs:830` 确已定义 `const timingFileOf = (execDir, key) => join(execDir, 'timing', `${key}.json`)`，无未定义标识符。
- P1-5 **closed**：plan:690-700 的 e2e 只跑 `--init` / `status` / `migrate-timing`，并明确「`--finish` 与 `--reopen` 不在 e2e 断言范围内」；日志目录 `.superpowers/sdd` 存在（Glob 命中），不再要求无证据的 finish/reopen。
- P1-6 **open（部分关闭）**：`R` / `M` 占位已删除，但 testcase:270 的 TC-MIG-01 仍写「`fullFixture()`」+ `--rule demo`；testcase:229 的 TC-FP-07 也是在 `fullFixture()` 上 `--init --model M1` 后用 `--rule demo` 调 `rule-clean`。testcase:36-37 明确 `fullFixture()` 复制真实 rule 证据、`runReport` 用 `REAL_RULE`；`scripts/rule-report.test.mjs:736` 为 `const REAL_RULE = 'evidence-before-conclusion'`。按字面执行，`demo` 数据目录不存在，TC-FP-07 / TC-MIG-01 会 exit 2 而非期望的 0。最小修法：TC-FP-07..13、TC-MIG-01..11 统一改用 `REAL_RULE` / `REAL_MODEL`，或把夹具换成 `makeRoot('demo')` / `tempExec()` 的 demo 根。
- P1-7 **closed**：testcase:71 已声明「所有 `rule-report` 命令 … 均带 `--model M1`，唯一例外 TC-RO-05」；testcase:286-296 的 TC-BUD 全组均带 `--model M1`，TC-RO-05（testcase:210）为故意缺参例外，与 spec:154 一致。
- P1-8 **closed**：testcase:49-53 已把 `fullFixture()` 扩展为复制三个生成器文件，不再要求 `fullFixtureWithGenerator()` / `rule-gaps.test.mjs`；testcase:65-69 的用例分布到既有测试文件；plan:750 明确不新建 `rule-gaps.test.mjs`。
- P1-9 **open**：plan:424-453 仍只增补一组代表测试（complete-active / new-model / 不完整 / 非法），plan:750-751 明写「Task 内列出的测试片段是代表例，不是全集。实现者按 testcase 逐条落地」；plan:714 的 Task 8 Step 4 仍保留「若发现无用例的 AC，补进对应测试文件」；plan:757 却映射 `TC-G0-01..19`。对照 testcase:177-200 与 :326-327，仍缺 TC-G0-05/06/07/08/09/10/11/12/13/15/16/17/18/19 的 plan 级失败测试。最小修法：在 plan Task 5 Step 1 按 TC ID 补齐上述用例，删除 plan:714「补进」措辞，并让 Acceptance Mapping 指到具体 test 名或小节。

### P2 逐条处置结论

- P2-1 **open（记录，不阻塞）**：testcase:264 的 TC-CLAMP-05 仍写「解析四行（整轮/理解度/执行度/复述/稳定性）」，括号内实为五行；改文案即可。
- P2-2 **open（记录，不阻塞）**：spec:77 的偏差 kind 为 `generator-changed`，plan:291 实际写入 `generator-fingerprint`；两处需统一（testcase 只匹配报告文本，不阻塞本轮）。
- P2-3 **closed**：plan:677 已有 `**Interfaces:**`，Task 8 接口段补齐。
- P2-4 **open（记录，不阻塞）**：plan:271-277 的互斥测试仍先 `--init --no-budget` 造出活动轮，第二次 `--init --no-budget --budget 50` 会先因「存在未完成轮」exit 2；测试通过原因仍非预算互斥（静态判定）。
- P2-5 **open（记录，不阻塞）**：plan:359 仍写 `budget = noBudget ? undefined : (budget ?? 50)`，未提 `parseDecimalArg`；`--budget` 字符串可能直接落盘。
- P2-6 **open（记录，不阻塞）**：plan:611 的 Consumes 含 `timingFileFor` / `timingDir`，但 `scripts/rule-exec.mjs:18` 当前只 import `durationMsOf, readStart`；实现时需补 import。
- P2-7 **open（记录，不阻塞）**：testcase:319 的 TC-AC11-02 仍写「`fullFixture()` + legacy `run.json` + `seedFourSegments`」，未指定 `reportDir` / `run.json` 路径。
- P2-8 **open（记录，不阻塞）**：testcase:348 / :383 / :400 有「全过、无问题」；spec 与 plan 仍无该行。
- P2-9 **open（记录，不阻塞）**：spec:176-189 的 AC 表仍无逐行 `file:line`；plan:755-765 的 Acceptance Mapping 仍只到 testcase ID 范围。
- P2-10 **open（记录，不阻塞）**：plan:653 的 `--dry-run` 仍只写「只打印计划」；testcase:272 要求 stdout 含文件名，输出格式未定义。

### 第 2 次复审计数与结论

- P0 = 0（P0-1 / P0-2 / P0-3 均 closed）。
- P1 = 2（P1-6、P1-9 open；其余 closed）。
- P2 = 9 条记录（P2-3 closed；P2-1/2/4–10 记录不阻塞）。
- 结论：**仍打回。** 打回清单：P1-6、P1-9。

### 第 2 次复审最小修法

1. **P1-6**：只改 testcase 的 TC-FP-07..13 与 TC-MIG-01..11，把 `--rule demo --model M1` 改为 `--rule REAL_RULE --model REAL_MODEL`（或在 §2 夹具表明确 `demo` 与 `fullFixture()` 的映射并换夹具）。
2. **P1-9**：只改 plan Task 5 Step 1、Task 8 Step 4、Acceptance Mapping：按 TC-G0-01..19 补齐 plan 级失败测试清单，删除「补进」措辞，映射到具体 test 名或小节。
3. P2-1/2/4–10 按上表就地修，不阻塞 P0/P1 清零。

## 复审（第 3 次）

> 时点：2026-11-24（第 3 次读取）｜对象：修订后的 testcase 与 plan（spec 未改）｜方法：Read / Grep / Glob 静态核对；未执行 `node --test`、`git`、`scs`，运行相关判断均标「静态判定」。
> 回答目标：上轮仍 open 的 P1-6、P1-9 是否关闭；复算 P0 / P1 / P2；结论通过还是打回。
> 计数：未关闭 P0 = 0、P1 = 1（P1-9 open）、P2 记录 9 条（P2-3 closed；P2-1/2/4–10 记录不阻塞）。
> 结论：**仍打回**（打回清单 P1-9）。

### P1 逐条状态

- P1-6 **closed**：testcase:71 已建立夹具与参数对应规则——`fullFixture()` / `legacyRound()` / `passFixture()` / `strictPassFixture()` / `startFixedRound()` → `--rule evidence-before-conclusion`、`--model DeepSeek-V4.1-Flash`；`tempExec()` / `makeRoot()`（demo）→ `--rule demo`、`--model M1`。testcase:235 的 TC-FP-07 已用 `--rule evidence-before-conclusion`；testcase:280 的 TC-MIG-01 已用 `--rule evidence-before-conclusion --model DeepSeek-V4.1-Flash`；testcase:181 的 `--rule demo` 只用于 `statusRoot` 的 demo 夹具，符合 testcase:71 的映射。P1-6 关闭。
- P1-9 **open**：plan:408-409 的注释声称 G0-A/B/C/D 覆盖 TC-G0-01..19，但实际测试代码仍缺以下分支：
  - TC-G0-18（已放弃）：plan:410-424 的 G0-A 只删指针验证 unknown，没有 `abandoned:true` 的断言。
  - TC-G0-07（空串）/ TC-G0-13（65 字符）：plan:426-455 的 G0-B 只测 `M 1` 空格，未测空串与超长。
  - TC-G0-10（`--rules a,b`）：plan:471-472 只有注释「在本文件既有用例上追加」，没有测试代码。
  - TC-G0-06（locked）：plan:481-482 只有注释「在既有 locked-stale 用例上追加」，没有测试代码。
  - TC-G0-15（unknown 的 ask-user 文本）：plan:475-484 的 G0-D 只断言 `modelGate === 'unknown'`，未断言 `ask-user: 先确认 authored/locked 状态`。
  - TC-G0-19（缺省键集与两次输出一致）：plan:457-473 的 G0-C 只断言 `'modelGate' in ... === false`，未断言 `rule,state,marker,authored,models,report,lock,next` 键集与两次输出逐字相等。
  - TC-G0-11：testcase:186 已改为 `M1.Alt-2`，plan:462 仍用 `DeepSeek-V4.1-Flash`；虽同样含点/连字符，但未按 testcase ID 一一对应。
  证据：`docs/superpowers/plans/2026-11-24-rule-eval-prd-gaps.md:408-484`、`:745`；`docs/superpowers/specs/2026-11-24-rule-eval-prd-gaps-design-testcase.md:177-200`、`:326-327`。

### P2 逐条处置结论（延续上轮，未变）

- P2-1 **open（记录，不阻塞）**：testcase:264 的 TC-CLAMP-05 仍写「四行」，括号内为五行。
- P2-2 **open（记录，不阻塞）**：spec:77 的 `generator-changed` 与 plan:291 的 `generator-fingerprint` 命名仍未统一。
- P2-3 **closed**：plan:677 已有 `**Interfaces:**`。
- P2-4 **open（记录，不阻塞）**：plan:271-277 的互斥测试仍先造活动轮，exit 2 原因不是预算互斥。
- P2-5 **open（记录，不阻塞）**：plan:359 仍未提 `parseDecimalArg`。
- P2-6 **open（记录，不阻塞）**：plan:611 的 `timingFileFor` / `timingDir` 仍未在 `scripts/rule-exec.mjs:18` 的 import 中体现。
- P2-7 **open（记录，不阻塞）**：testcase:335 的 TC-AC11-02 仍缺 `reportDir` / `run.json` 路径。
- P2-8 **open（记录，不阻塞）**：spec 与 plan 仍无「全过、无问题」行。
- P2-9 **open（记录，不阻塞）**：spec:176-189 的 AC 表与 plan:767-779 的映射仍无逐行 `file:line`。
- P2-10 **open（记录，不阻塞）**：plan:653 的 `--dry-run` 仍只写「只打印计划」，未定输出格式。

### 第 3 次复审计数与结论

- P0 = 0。
- P1 = 1（P1-9 open；P1-6 closed）。
- P2 = 9 条记录（P2-3 closed；P2-1/2/4–10 记录不阻塞）。
- 结论：**仍打回。** 打回清单：P1-9。

### 第 3 次复审最小修法

只改 plan Task 5 Step 1：把 G0-A/B/C/D 的注释覆盖改成可执行断言——补 TC-G0-06 locked、TC-G0-07 空串、TC-G0-10 `--rules a,b`、TC-G0-13 65 字符、TC-G0-15 ask-user 文本、TC-G0-18 abandoned、TC-G0-19 键集与两次输出一致；TC-G0-11 改用 testcase 指定的 `M1.Alt-2`。P2-1/2/4–10 仍记录，不阻塞。

## 复审（第 4 次）

> 时点：2026-11-24（第 4 次读取）｜对象：只修订过的 plan Task 5 Step 1（spec / testcase 未改）｜方法：Read / Grep 静态核对；未执行 `node --test`、`git`、`scs`，运行相关判断均标「静态判定」。
> 回答目标：P1-9 是否关闭；TC-G0-01..19 是否都有可执行断言；复算 P0 / P1 / P2；结论通过还是打回。
> 计数：未关闭 P0 = 0、P1 = 0、P2 记录 9 条（P2-3 closed；P2-1/2/4–10 记录不阻塞）。
> 结论：**通过**（P0 / P1 清零；P2 记录不阻塞）。

### P1-9 逐 ID 核对

- TC-G0-01 / 16：plan:413-417 断言 `complete-finished` 且 `next` 含 `ask-user:`；TC-G0-16 的 JSON `next` 由同段 `out.rules[0].next` 覆盖。
- TC-G0-02：plan:437-441 断言 `complete-active` 且 `next` 含 `--finish`。
- TC-G0-03：plan:444-449 断言 `Other-Model` → `new-model` 且 `next` 含 `--init`。
- TC-G0-04：plan:451-459 删除执行度 manifest 中该模型后断言 `new-model`。
- TC-G0-05 / 15：plan:499-505 删 `questions.json` 后断言 `unknown`，并断言 `next` 含 `ask-user: 先确认 authored/locked 状态`。
- TC-G0-06：plan:508-514 写 live lock 文件后断言 `unknown`。
- TC-G0-07 / 08 / 13：plan:463-465 分别断言 `M 1`、空串、`'a'.repeat(65)` 均 exit 2。
- TC-G0-09 / 19：plan:472-477 断言两次 `--json` 输出逐字相等、`'modelGate' in row === false`，且键集为 `authored,lock,marker,models,next,report,rule,state`。
- TC-G0-10：plan:483-490 复制第二条 rule 后 `--rules <rule>,demo2` 断言 2 条且每条 `modelGate === 'complete-finished'`。
- TC-G0-11：plan:479-481 用 `M1.Alt-2` 断言 exit 0 且 `modelGate` 属四值。
- TC-G0-12：plan:492-495 用 `--rule no-such` 断言 exit 2。
- TC-G0-14：plan:419-420 断言人类输出匹配 `/ask-user:/`。
- TC-G0-17：plan:422-425 删指针后断言 `unknown` 且 `next` 含 `ask-user: 先 --init 开新轮`。
- TC-G0-18：plan:428-433 用 `completeRoot({finished:true, abandoned:true})` 断言 `unknown`。
- 覆盖结论：TC-G0-01..19 均有对应可执行断言，P1-9 **closed**。证据：`docs/superpowers/plans/2026-11-24-rule-eval-prd-gaps.md:408-515`；testcase ID 清单 `docs/superpowers/specs/2026-11-24-rule-eval-prd-gaps-design-testcase.md:177-200`、`:326-327`。

### P2 逐条处置结论（延续上轮，未变）

- P2-1 **open（记录，不阻塞）**：testcase:264 的 TC-CLAMP-05 仍写「四行」，括号内为五行。
- P2-2 **open（记录，不阻塞）**：spec:77 的 `generator-changed` 与 plan:291 的 `generator-fingerprint` 命名仍未统一。
- P2-3 **closed**：plan:677 已有 `**Interfaces:**`。
- P2-4 **open（记录，不阻塞）**：plan:271-277 的互斥测试仍先造活动轮，exit 2 原因不是预算互斥。
- P2-5 **open（记录，不阻塞）**：plan:359 仍未提 `parseDecimalArg`。
- P2-6 **open（记录，不阻塞）**：plan:611 的 `timingFileFor` / `timingDir` 仍未在 `scripts/rule-exec.mjs:18` 的 import 中体现。
- P2-7 **open（记录，不阻塞）**：testcase:335 的 TC-AC11-02 仍缺 `reportDir` / `run.json` 路径。
- P2-8 **open（记录，不阻塞）**：spec 与 plan 仍无「全过、无问题」行。
- P2-9 **open（记录，不阻塞）**：spec:176-189 的 AC 表与 plan:767-779 的映射仍无逐行 `file:line`。
- P2-10 **open（记录，不阻塞）**：plan:653 的 `--dry-run` 仍只写「只打印计划」，未定输出格式。

### 第 4 次复审计数与结论

- P0 = 0。
- P1 = 0（P1-9 closed）。
- P2 = 9 条记录（P2-3 closed；P2-1/2/4–10 记录不阻塞）。
- 结论：**通过。** 打回清单：无。P2 记录不阻塞交付；后续可按上表就地修。

## 复审（第 5 次）

> 时点：2026-11-24（第 5 次读取）｜对象：新增的 reopen 指纹前置校验（spec §5.5/§5.6、AC3/AC13）与 3 并发标签（spec §5.3、AC5），及同步后的 testcase / plan｜方法：Read / Grep 静态核对；未执行 `node --test`、`git`、`scs`，运行相关判断均标「静态判定」。
> 回答目标：AC13 是否可判定；spec / testcase / plan 的命令名、退出码、固定文本是否一致；testcase 98 条计数是否自洽；是否引入新的 P0 / P1。
> 计数：未关闭 P0 = 0、P1 = 3（P1-10、P1-11、P1-12）、P2 记录 10 条（P2-3 closed；P2-1/2/4–11 记录不阻塞）。
> 结论：**仍打回**（打回清单 P1-10、P1-11、P1-12）。

### 新增内容逐项核对

- **计数自洽（hit）**：testcase 98 = 39 正 + 27 负 + 32 边界；A 锚 27；Grep 复算一致。证据：`docs/superpowers/specs/2026-11-24-rule-eval-prd-gaps-design-testcase.md:79-84`、`:413-418`；复算命令 `Grep "^\| TC-[A-Z0-9-]+ \|"` = 98、`正` = 39、`负` = 27、`边界` = 32、`^\| A-[0-9]{2} \|` = 27。
- **3 并发固定文本（hit）**：spec §5.3 写「peak≤3 且 roundMs 已知 → 一律写『3 并发，10–13 min』」；plan Task 6 同步；testcase TC-SLOW-13 用 540000ms 断言同标签。三处固定文本一致。证据：`docs/superpowers/specs/2026-11-24-rule-eval-prd-gaps-design.md:129`；`docs/superpowers/plans/2026-11-24-rule-eval-prd-gaps.md:675`；`docs/superpowers/specs/2026-11-24-rule-eval-prd-gaps-design-testcase.md:273`。
- **reopen 命令与退出码（部分 hit）**：spec §5.5 / 失败面 / AC13 与 testcase TC-RO-13/14 均为 `--reopen` 指纹不一致 → exit 2，提示 `rule-clean --if-rule-changed --yes` → `npm run rules:apply -- <id>` → 重签。命令名与退出码一致；但输出流不一致，见 P1-10。证据：`docs/superpowers/specs/2026-11-24-rule-eval-prd-gaps-design.md:143`、`:167-168`、`:202`；`docs/superpowers/specs/2026-11-24-rule-eval-prd-gaps-design-testcase.md:362-363`；`docs/superpowers/plans/2026-11-24-rule-eval-prd-gaps.md:383`。

### P1 逐条

- **P1-10（open）：AC13 观察点 stdout 与 testcase / plan 的 stderr 冲突。** spec AC13 写「stdout 含 `rule-clean --if-rule-changed`、`rules:apply`、重签」（`docs/superpowers/specs/2026-11-24-rule-eval-prd-gaps-design.md:202`）；testcase TC-RO-13/14 写「stderr 含 …」（`docs/superpowers/specs/2026-11-24-rule-eval-prd-gaps-design-testcase.md:362-363`）；plan Task 4 测试断言 `r.stderr`（`docs/superpowers/plans/2026-11-24-rule-eval-prd-gaps.md:345-346`）。按 spec 实现会把提示写 stdout，TC-RO-13/14 失败。最小修法：把 spec AC13 的「stdout」改为「stderr」（与 `failReport` 的现有错误流一致），或明确「stdout/stderr 任一」。
- **P1-11（open）：AC13 的 plan 级测试只覆盖生成器变，缺正文 sha 与清理/重签后 reopen。** plan Task 4 唯一负例在 `docs/superpowers/plans/2026-11-24-rule-eval-prd-gaps.md:342` 向 `scripts/rule-questions.mjs` 追加注释，测的是 TC-RO-14（generatorSha256 变）；没有向 `rules/evidence-before-conclusion.md` 追加行测 TC-RO-13（正文 sha 变）；也没有 TC-RO-15 的 `rule-clean --if-rule-changed --yes` → `rules:apply` → 重签 → `--reopen` 恢复路径。testcase TC-RO-15 要求 `npm run rules:apply -- evidence-before-conclusion` 由「测试桩记录调用」，但 §2.2 只定义了 `resignAnswers`，没有定义 `rules:apply` 桩（`docs/superpowers/specs/2026-11-24-rule-eval-prd-gaps-design-testcase.md:364`、`:64`）。最小修法：在 plan Task 4 Step 1 增加正文变负例与恢复正例；恢复正例用临时 root 内的 `applyRulesStub` 记录调用，不执行真实 repo 级 `rules:apply`；断言 stderr 含 `重签`。
- **P1-12（open）：TC-SLOW-13 的 9 分钟标签没有 plan 级测试。** testcase 新增 TC-SLOW-13：`finishAt(base+540000)`、peak=3，报告仍含「3 并发，10–13 min」（`docs/superpowers/specs/2026-11-24-rule-eval-prd-gaps-design-testcase.md:273`）；plan Task 6 的测试只有 600000ms（peak=4）与 720000ms（peak=3）（`docs/superpowers/plans/2026-11-24-rule-eval-prd-gaps.md:629-636`），没有 540000ms 用例。plan 实现文本虽已改为「不再要求 ≥600000」（`plan:675`），但没有测试守住该回归点。最小修法：在 Task 6 Step 1 增加 `seedTimedRound(root, {durationMs:540000, peak:3})` 并断言标签、不含 SLOW。

### P2 逐条处置结论（延续上轮，并新增 P2-11）

- P2-1 **open（记录，不阻塞）**：testcase:264 的 TC-CLAMP-05 仍写「四行」，括号内为五行。
- P2-2 **open（记录，不阻塞）**：spec:77 的 `generator-changed` 与 plan:291 的 `generator-fingerprint` 命名仍未统一。
- P2-3 **closed**：plan:677 已有 `**Interfaces:**`。
- P2-4 **open（记录，不阻塞）**：plan:271-277 的互斥测试仍先造活动轮，exit 2 原因不是预算互斥。
- P2-5 **open（记录，不阻塞）**：plan:359 仍未提 `parseDecimalArg`。
- P2-6 **open（记录，不阻塞）**：plan:611 的 `timingFileFor` / `timingDir` 仍未在 `scripts/rule-exec.mjs:18` 的 import 中体现。
- P2-7 **open（记录，不阻塞）**：testcase:335 的 TC-AC11-02 仍缺 `reportDir` / `run.json` 路径。
- P2-8 **open（记录，不阻塞；plan 已补）**：plan:860 已写「全过、无问题（本轮无未解决项；P2 见审计表，均记录不阻塞）」；spec 仍无该行。
- P2-9 **open（记录，不阻塞）**：spec:176-189 的 AC 表与 plan 的映射仍无逐行 `file:line`。
- P2-10 **open（记录，不阻塞）**：plan:653 的 `--dry-run` 仍只写「只打印计划」，未定输出格式。
- **P2-11（新增，记录，不阻塞）**：spec:143 要求 reopen 时 `sha256` 与 `generatorSha256` 都必须等于当前值；A13 只写「marker 存在且不一致」要拦、marker 缺失按重建（`spec:250`），未写「marker 存在但无 `generatorSha256`（legacy 标记）」的处置。旧标记 reopen 可能被当作不一致 exit 2。建议明确二选一：legacy 缺字段按重建/放行，或强制 clean/apply，并补一条用例。

### 第 5 次复审计数与结论

- P0 = 0。
- P1 = 3（P1-10、P1-11、P1-12 open；P1-1 至 P1-9 已 closed）。
- P2 = 10 条记录（P2-3 closed；P2-1/2/4–11 记录不阻塞）。
- 结论：**仍打回。** 打回清单：P1-10、P1-11、P1-12。

### 第 5 次复审最小修法

1. **P1-10**：只改 spec AC13 的「stdout」为「stderr」，与 testcase TC-RO-13/14 和 plan Task 4 断言一致。
2. **P1-11**：只改 plan Task 4 Step 1，补正文 sha 变负例（改 `rules/evidence-before-conclusion.md`）与清理/重签后 reopen 正例；为 `rules:apply` 定义临时 root 的 stub，不执行真实 repo 级命令。
3. **P1-12**：只改 plan Task 6 Step 1，补 `durationMs:540000, peak:3` 的 9 分钟标签用例。
4. P2-1/2/4–11 记录，不阻塞本轮清零。

## 复审（第 6 次）

> 时点：2026-11-24（第 6 次读取）｜对象：spec AC13、plan Task 4 Step 1、plan Task 6 Step 1｜方法：Read / Grep 静态核对；未执行 `node --test`、`git`、`scs`，运行相关判断均标「静态判定」。
> 回答目标：P1-10、P1-11、P1-12 是否关闭；复算 P0 / P1 / P2；结论通过还是打回。
> 计数：未关闭 P0 = 0、P1 = 1（P1-11）、P2 记录 10 条（P2-3 closed；P2-1/2/4–11 记录不阻塞）。
> 结论：**仍打回**（打回清单 P1-11）。

### P1 逐条状态

- P1-10 **closed**：spec AC13 已把输出流改为 **stderr**——`docs/superpowers/specs/2026-11-24-rule-eval-prd-gaps-design.md:202` 写「**stderr** 含 `rule-clean --if-rule-changed`、`rules:apply`、重签」；这与 testcase TC-RO-13/14 的「stderr 含 …」（`docs/superpowers/specs/2026-11-24-rule-eval-prd-gaps-design-testcase.md:362-363`）和 plan Task 4 的 `assert.match(r.stderr, ...)`（`docs/superpowers/plans/2026-11-24-rule-eval-prd-gaps.md:345-346`、`:360-362`）一致。
- P1-11 **open（部分关闭）**：plan Task 4 已补正文变负例（`plan:351-364` 改 `rules/evidence-before-conclusion.md` 并断言 `重签`）和 AC13 恢复测试（`plan:366-386`：clean `--if-rule-changed --yes` → `applyRulesStub()` → `--reopen` exit 0），正文 sha 与 `rules:apply` 桩缺口已补。但恢复测试只定义/调用了 `applyRulesStub`（`plan:379-382`），没有调用或模拟「重签」；testcase TC-RO-15 明确要求第 ③ 步 `resignAnswers(root,'evidence-before-conclusion')`（`docs/superpowers/specs/2026-11-24-rule-eval-prd-gaps-design-testcase.md:364`）。因此 plan 的 AC13 恢复路径仍缺「重签」这一可核动作。最小修法：在 `plan:379-382` 旁增加 `resignStub`（或调用测试侧 `resignAnswers`），断言其被调用一次；或把 testcase TC-RO-15 的「重签」降为说明性步骤并在 plan 中写明不验。
- P1-12 **closed**：plan Task 6 Step 1 已增加 540000ms / peak=3 用例——`docs/superpowers/plans/2026-11-24-rule-eval-prd-gaps.md:677-680` 断言报告匹配 `/3 并发，10[–-]13 min/` 且不含 `SLOW`，与 testcase TC-SLOW-13（`docs/superpowers/specs/2026-11-24-rule-eval-prd-gaps-design-testcase.md:273`）和 spec:129 一致。

### P2 逐条处置结论（延续上轮，未变）

- P2-1 **open（记录，不阻塞）**：testcase:264 的 TC-CLAMP-05 仍写「四行」，括号内为五行。
- P2-2 **open（记录，不阻塞）**：spec:77 的 `generator-changed` 与 plan:291 的 `generator-fingerprint` 命名仍未统一。
- P2-3 **closed**：plan:808 已有 `**Interfaces:**`（Task 8）。
- P2-4 **open（记录，不阻塞）**：plan:271-277 的互斥测试仍先造活动轮，exit 2 原因不是预算互斥。
- P2-5 **open（记录，不阻塞）**：plan:359 仍未提 `parseDecimalArg`。
- P2-6 **open（记录，不阻塞）**：plan:611 的 `timingFileFor` / `timingDir` 仍未在 `scripts/rule-exec.mjs:18` 的 import 中体现。
- P2-7 **open（记录，不阻塞）**：testcase:335 的 TC-AC11-02 仍缺 `reportDir` / `run.json` 路径。
- P2-8 **open（记录，不阻塞；plan 已补）**：plan:904 已写「全过、无问题」；spec 仍无该行。
- P2-9 **open（记录，不阻塞）**：spec:176-189 的 AC 表与 plan 的映射仍无逐行 `file:line`。
- P2-10 **open（记录，不阻塞）**：plan:653 的 `--dry-run` 仍只写「只打印计划」，未定输出格式。
- P2-11 **open（记录，不阻塞）**：spec:143 与 A13（spec:250）未写「marker 存在但无 `generatorSha256`（legacy 标记）」的 reopen 处置。

### 第 6 次复审计数与结论

- P0 = 0。
- P1 = 1（P1-11 open；P1-10、P1-12 closed）。
- P2 = 10 条记录（P2-3 closed；P2-1/2/4–11 记录不阻塞）。
- 结论：**仍打回。** 打回清单：P1-11。

### 第 6 次复审最小修法

只改 plan Task 4 Step 1 的 AC13 恢复测试：在 `applyRulesStub()` 旁增加 `resignStub()`（或调用测试侧 `resignAnswers`），并断言其被调用一次；让恢复路径与 testcase TC-RO-15 的第 ③ 步「重签」一致。P2-1/2/4–11 记录，不阻塞本轮清零。

## 复审（第 7 次）

> 时点：2026-11-24（第 7 次读取）｜对象：plan Task 4 Step 1 的 AC13 恢复测试｜方法：Read 静态核对；未执行 `node --test`、`git`、`scs`，运行相关判断均标「静态判定」。
> 回答目标：P1-11 是否关闭；复算 P0 / P1 / P2；结论通过还是打回。
> 计数：未关闭 P0 = 0、P1 = 0、P2 记录 10 条（P2-3 closed；P2-1/2/4–11 记录不阻塞）。
> 结论：**通过**（P0 / P1 清零；P2 记录不阻塞）。

### P1-11 核对

- P1-11 **closed**：plan Task 4 的 AC13 恢复测试已在 `applyRulesStub()` 后新增 `resignStub()`，并断言调用一次——`docs/superpowers/plans/2026-11-24-rule-eval-prd-gaps.md:384-387`：
  - `:385` `const resignStub = () => { resigned += 1 }`
  - `:386` `resignStub()`
  - `:387` `assert.equal(resigned, 1)`
- 该动作对应 testcase TC-RO-15 第 ③ 步「模拟重签」（`docs/superpowers/specs/2026-11-24-rule-eval-prd-gaps-design-testcase.md:364`）；正文变负例（`plan:351-364`）与 `applyRulesStub`（`plan:379-382`）仍在。
- 结论：P1-11 **closed**；P1-10、P1-12 已于第 6 次复审 closed。

### P2 逐条处置结论（延续上轮，未变）

- P2-1 **open（记录，不阻塞）**：testcase:264 的 TC-CLAMP-05 仍写「四行」，括号内为五行。
- P2-2 **open（记录，不阻塞）**：spec:77 的 `generator-changed` 与 plan:291 的 `generator-fingerprint` 命名仍未统一。
- P2-3 **closed**：plan:808 已有 `**Interfaces:**`（Task 8）。
- P2-4 **open（记录，不阻塞）**：plan:271-277 的互斥测试仍先造活动轮，exit 2 原因不是预算互斥。
- P2-5 **open（记录，不阻塞）**：plan:359 仍未提 `parseDecimalArg`。
- P2-6 **open（记录，不阻塞）**：plan:611 的 `timingFileFor` / `timingDir` 仍未在 `scripts/rule-exec.mjs:18` 的 import 中体现。
- P2-7 **open（记录，不阻塞）**：testcase:335 的 TC-AC11-02 仍缺 `reportDir` / `run.json` 路径。
- P2-8 **open（记录，不阻塞；plan 已补）**：plan:904 已写「全过、无问题」；spec 仍无该行。
- P2-9 **open（记录，不阻塞）**：spec:176-189 的 AC 表与 plan 的映射仍无逐行 `file:line`。
- P2-10 **open（记录，不阻塞）**：plan:653 的 `--dry-run` 仍只写「只打印计划」，未定输出格式。
- P2-11 **open（记录，不阻塞）**：spec:143 与 A13（spec:250）未写「marker 存在但无 `generatorSha256`（legacy 标记）」的 reopen 处置。

### 第 7 次复审计数与结论

- P0 = 0。
- P1 = 0（P1-11 closed；P1-10、P1-12 此前 closed）。
- P2 = 10 条记录（P2-3 closed；P2-1/2/4–11 记录不阻塞）。
- 结论：**通过。** 打回清单：无。P2 记录不阻塞交付。
