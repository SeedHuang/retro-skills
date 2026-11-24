# 交付审计表：rule-eval 会话级编排与预算门（spec / testcase / plan）

> 声明：本审计表由审计专员 `reviewer-audit` 本人实例完成；主持人代填即违规；证据栏空 = 不通过，不是待补。
> 审计对象：`docs/superpowers/specs/2026-11-24-rule-eval-session-orchestration-design.md`（下称 spec）、`docs/superpowers/specs/2026-11-24-rule-eval-session-orchestration-design-testcase.md`（下称 testcase）、`docs/superpowers/plans/2026-11-24-rule-eval-session-orchestration.md`（下称 plan）；`docs/prd/20261124141524-rule-eval-process-autonomy.md` 只作背景，不要求逐条实现。
> 审计时间：2026-11-24（Asia/Shanghai，读取时点）。
> 回答目标：三份文档是否可交付；AC1–AC21 是否都有可执行用例；S1–S5 是否都有任务承接；命令名、参数名、文件名、退出码在 spec / testcase / plan 三处是否一致；plan 是否越界实现 R1/R2/R5 或改判分口径；P0 / P1 / P2 各多少条；结论通过还是打回。
> 适用范围：`d:\Seed\retro-skills` 仓库，2026-11-24 读取时点的 spec / testcase / plan 与 `scripts/` 现状；不覆盖后续改动。
> 方法：Read / Grep / Glob 静态核对；本次未执行 `node --test`、`git`、`scs` 等命令，涉及运行的判定均标为「静态判定」。
> 计数取数：第 1 次审计按本文问题表 `^\| P0-` / `^\| P1-` / `^\| P2-` 逐档计数为 P0 = 1、P1 = 10、P2 = 12；第 4 次复审见文末，当前为 P0 = 0、P1 = 0、P2 = 3（另有本轮新增 P2-16 / P2-17 / P2-18 三条非阻塞观察）。
> 结论：**通过**（第 4 次复审 P0 = 0、P1 = 0；P2-13 / P2-14 / P2-15 记录、不阻塞；见文末「复审（第 4 次）」）。

## A 节 过程闭环

| 项 | 核对内容 | 判据 | 类型 | 结果 | 理由 | 适用性 | 证据 |
|---|---|---|---|---|---|---|---|
| A0 | gate-record 转录核对 | 本任务 gate-record 行存在且摘句行号一致 | 转录 | na | 本任务无 `docs/devworkflows/**/gate-record.md`；Glob 命中 7 个 gate-record 均属其他任务目录，无本次会话编排任务 | 不适用：无本任务 devworkflows 目录，无签字原文可转录 | 查无记录：范围 `docs/devworkflows/`，方式 Glob `**/gate-record.md`，结果 7 条、无 `2026-11-24-rule-eval-session-orchestration`；审计对象见 `docs/superpowers/specs/2026-11-24-rule-eval-session-orchestration-design.md:1`、`docs/superpowers/plans/2026-11-24-rule-eval-session-orchestration.md:1` |
| A1 | 终态对账（三件同题、版本一致） | plan 的 Spec / Testcase 路径存在且指向同一次需求 | 对账 | hit | plan 头部与 spec、testcase 互指同一文件；testcase 声明被测 spec 为同一路径；三件标题同主题 | 适用 | `docs/superpowers/plans/2026-11-24-rule-eval-session-orchestration.md:11-12`；`docs/superpowers/specs/2026-11-24-rule-eval-session-orchestration-design.md:1`；`docs/superpowers/specs/2026-11-24-rule-eval-session-orchestration-design-testcase.md:3-5` |
| A2 | P0 / P1 清零 | P0 = 0 且 P1 = 0 | 计数 | miss | 本轮 P0 = 1、P1 = 10；未清零 | 适用 | 见本文问题表 `P0-1`、`P1-1` 至 `P1-10` |
| A3 | 落点抽查 ≥ 3 | plan 标注的修改行号在现状代码中真实存在 | 抽查 | hit | 抽查 5 处均命中：计时单源、分段现状、exec-prompt 打点、stability-prompt 打点、子命令白名单 | 适用 | `docs/superpowers/plans/2026-11-24-rule-eval-session-orchestration.md:59` → `scripts/lib/timing.mjs:5`；`docs/superpowers/plans/2026-11-24-rule-eval-session-orchestration.md:389` → `scripts/rule-report.mjs:968-980`；`docs/superpowers/plans/2026-11-24-rule-eval-session-orchestration.md:104` → `scripts/rule-exec.mjs:1115-1120`；Task 3 稳定性 → `scripts/rule-exec.mjs:1611-1627`；`docs/superpowers/plans/2026-11-24-rule-eval-session-orchestration.md:234` → `scripts/rule-exec.mjs:1745` |
| A4 | P2 三态齐 | P0 / P1 / P2 三档均有条目，且各条带依据与修法 | 完整性 | hit | 三档齐：P0 = 1、P1 = 10、P2 = 12，均有证据与修法 | 适用 | 见本文问题表 |
| A5 | 数字一致 | plan 内数字、阈值、期望互不矛盾，且与 spec / testcase 一致 | 复算 | miss | testcase 62 条计数自洽（14 正例 + 27 负例 + 21 边界 = 62，`docs/superpowers/specs/2026-11-24-rule-eval-session-orchestration-design-testcase.md:842`）；但 `--finish` 遇 INCOMPLETE 的退出码 plan 写 1、testcase 写 0；`--add-credits` 是否带 `--model` 三处不一致 | 适用 | `docs/superpowers/plans/2026-11-24-rule-eval-session-orchestration.md:21`；`docs/superpowers/specs/2026-11-24-rule-eval-session-orchestration-design-testcase.md:449`；`docs/superpowers/specs/2026-11-24-rule-eval-session-orchestration-design.md:65`；`docs/superpowers/specs/2026-11-24-rule-eval-session-orchestration-design-testcase.md:485` |
| A6 | 升级项终裁 | 升版门有可机械判定的前置条件，且不越过数据保护约束 | 终裁 | na | 本 plan 无升版门 / R5 指纹项；Global Constraints 明确不实现 R1 / R2 / R5，也不改判分口径 | 不适用：无升级项 | `docs/superpowers/plans/2026-11-24-rule-eval-session-orchestration.md:22` |

## B 节 按完成判据逐交付物核对

| 项 | 核对内容 | 判据 | 类型 | 结果 | 理由 | 适用性 | 证据 |
|---|---|---|---|---|---|---|---|
| B1 | spec → testcase：AC1–AC21 覆盖 | AC1–AC21 每条有可执行用例；负例 / 边界 ≥ 正例；五要素齐 | 覆盖 | miss | 覆盖表声明 AC1–AC21 全覆盖、62 条（14 / 27 / 21）、五要素逐条齐；但 ENTRY-P3 / ENTRY-N3 / ENTRY-N8 缺 `stability-prompt` 前置，ENTRY-N4 原子性夹具第 1 条也不合法，TIME-P2 夹具路径缺 `<kind>` 段，按现有写法不可执行 | 适用 | `docs/superpowers/specs/2026-11-24-rule-eval-session-orchestration-design-testcase.md:736-762`；`:639`；`:666`；`:711`；`:674-679`；`:345`；`scripts/rule-exec.mjs:1611-1627`；`docs/superpowers/specs/2026-11-24-rule-eval-session-orchestration-design.md:81-86` |
| B2 | spec → plan：S1–S5 与 AC 承接 | 每个 S 项与 AC 都有任务、文件、接口、验证入口 | 覆盖 | miss | S1–S5 均有任务与文件；但 per-task 验证只覆盖部分 AC：AC5 / AC8 / AC11 / AC13 / AC14 / AC15 / AC19 / AC20 / AC21 无 plan 级失败测试；Acceptance Mapping 只到 SLOT / IND / TIME / BUD / ENTRY 组，不到 testcase ID | 适用 | `docs/superpowers/plans/2026-11-24-rule-eval-session-orchestration.md:497-508`；`:324-350`；`:393-410`；`:474-476`；`docs/superpowers/specs/2026-11-24-rule-eval-session-orchestration-design-testcase.md:740-760` |
| B3 | plan 步骤可独立验证、无占位 | 每步验证命令可直接跑；期望输出可机械比对；无 TBD / 类似上文 / 自行补充 / 按需 | 可执行 | miss | Task 4 测试引用未定义的 `report(...)`；Task 5 测试引用未定义的 `fixtureWithIntervals()`，且把无参 `fullFixture()` 当带 options 用；Task 3 的 rule-run 测试缺 `--prompt` / `--context` / `--attempt-kind`；plan 另有「按需补」「验收映射回填」 | 适用 | `docs/superpowers/plans/2026-11-24-rule-eval-session-orchestration.md:326-346`；`:394-410`；`:267-271`；`:428`；`:474-476`；`scripts/rule-report.test.mjs:709`；`scripts/rule-report.test.mjs:723`；`scripts/rule-run.mjs:845` |
| B4 | plan → testcase：验证命令覆盖声称 AC | 每个 Task 的验证命令覆盖其声称的 AC；无只写实现、不写失败测试的任务 | 一致 | miss | Task 4 只测 45/50 告警与 UNMEASURED，未覆盖 AC11 / AC15 / AC21；Task 5 未测 AC5 / AC14 / AC20；Task 6 Step 3 只给全量 `node --test`，未指定新增用例；AC5 / AC13 / AC19 等在 plan 中无对应失败测试 | 适用 | `docs/superpowers/plans/2026-11-24-rule-eval-session-orchestration.md:324-350`；`:393-410`；`:465-472`；`docs/superpowers/specs/2026-11-24-rule-eval-session-orchestration-design-testcase.md:740-760` |
| B5 | 一致性与可执行性：命令名 / 参数 / 文件名 / 退出码 | 三处一致，且命令可直接执行 | 一致 | miss | 已核对一致项：`--session-id`、`slot-acquire --model`、`strictIndependence`、`BUDGET_WARN` 三处同名同义；不一致项：`--add-credits` 的 `--model`（spec 行无、testcase 全带、plan 测试无）；`--finish` 遇 INCOMPLETE（plan 写退出码 1、testcase TIME-N1 写 0）；testcase §2.1 计时路径缺 `<kind>`；`BUDGET_DISABLED` 适用范围 spec 与 plan 表述不同 | 适用 | `docs/superpowers/specs/2026-11-24-rule-eval-session-orchestration-design.md:65`；`:93`；`docs/superpowers/specs/2026-11-24-rule-eval-session-orchestration-design-testcase.md:35`；`:449`；`:485`；`docs/superpowers/plans/2026-11-24-rule-eval-session-orchestration.md:21`；`:330`；`:362`；`scripts/rule-report.mjs:1095` |
| B6 | 范围纪律 | plan 不越界实现 R1 / R2 / R5；不改判分口径；本阶段只允许文档 | 范围 | hit | Global Constraints 明确不实现 R1 / R2 / R5，不改判分口径与答案键；本次审计只读，未改 plan / spec / testcase；未发现 plan 要求修改判分器或生成器指纹 | 适用 | `docs/superpowers/plans/2026-11-24-rule-eval-session-orchestration.md:22-23`；`docs/superpowers/specs/2026-11-24-rule-eval-session-orchestration-design.md:39-42` |
| B7 | 风险与回滚 | 覆盖计时迁移、旧数据兼容、槽位锁平台差异、预算误拦 | 回滚 | hit | Risks 表覆盖上述四类，并给出 `git revert` / 目录锁 / 夹具注入 / 默认不启用预算等回滚；但未列 `scheduling.json` / `budget.json` 新文件的清理回滚与 `--stale-after` 默认值（另记 P2-3、P2-10） | 适用 | `docs/superpowers/plans/2026-11-24-rule-eval-session-orchestration.md:487-495`；`docs/superpowers/specs/2026-11-24-rule-eval-session-orchestration-design.md:187-194` |
| B8 | 交付物存在且可读 | spec / testcase / plan 三件均存在且正文可读 | 存在性 | hit | 三件均存在可读；读取时点行数：spec 207 行、testcase 846 行、plan 508 行 | 适用 | `docs/superpowers/specs/2026-11-24-rule-eval-session-orchestration-design.md:1`；`docs/superpowers/specs/2026-11-24-rule-eval-session-orchestration-design-testcase.md:1`；`docs/superpowers/plans/2026-11-24-rule-eval-session-orchestration.md:1` |

## 问题表（P0 / P1 / P2）

### P0（阻断交付）

| 编号 | 级别 | 证据（文件:行号 / 原文摘句） | 影响 | 修法（文档 + 节） |
|---|---|---|---|---|
| P0-1 | P0 | `docs/superpowers/plans/2026-11-24-rule-eval-session-orchestration.md:326-346` 用 `fullFixture()` 与未定义的 `report([...])`；`:394-410` 用 `fullFixture({ strict: true, sessions: [...] })` 与未定义的 `fixtureWithIntervals()`；`scripts/rule-report.test.mjs:709` 的 `function fullFixture()` 无参数、`:723` 只有 `runReport`；Grep `report(` / `fixtureWithIntervals` 在 `scripts/rule-report.test.mjs` 无定义 | Task 4 / Task 5 的「先写失败测试」不可运行，TDD 红灯不成立；AC3 / AC4 / AC7 / AC9 / AC10 / AC17 / AC18 的 plan 级验证落空 | 修 `docs/superpowers/plans/2026-11-24-rule-eval-session-orchestration.md` 的 **Task 4 Step 1** 与 **Task 5 Step 1**：改用现有 `runReport(root, ...)`；把 `fullFixture` 扩成 `fullFixture({ strict, sessions } = {})`；显式定义 `fixtureWithIntervals()` 或复用 `fullFixture` 后手工写 `intervals`；补 `report` 定义或统一改 `runReport`。修完以 `node --test scripts/rule-report.test.mjs` 复跑 |

### P1（必须修）

| 编号 | 级别 | 证据（文件:行号 / 原文摘句） | 影响 | 修法（文档 + 节） |
|---|---|---|---|---|
| P1-1 | P1 | `docs/superpowers/specs/2026-11-24-rule-eval-session-orchestration-design.md:65` 的 `rule-report --add-credits` 参数行只写 `--rule --session-id <id> --credits <n> [--estimated]`，无 `--model`；`docs/superpowers/specs/2026-11-24-rule-eval-session-orchestration-design-testcase.md:485`、`:521`、`:530`、`:538`、`:546`、`:555`、`:564`、`:573`、`:591` 全部带 `--model m1`；`docs/superpowers/plans/2026-11-24-rule-eval-session-orchestration.md:330`、`:333` 的 `--add-credits` 测试不带 `--model`；`scripts/rule-report.mjs:1093-1099` 对任何 mode 缺 `--model` 直接 exit 2 | 照 plan 测试执行会在参数层 exit 2，测不到预算逻辑；三份文档对同一命令签名不一致，AC9 / AC10 / AC18 / AC21 无法一致判定 | 修 **spec §4.1 `rule-report --add-credits` 行**、**testcase §4.4 BUD 全组**、**plan Task 4 Step 1**：明确 `--model` 是否必填。若必填，spec 行补 `--model`、plan 测试补 `--model`；若不必填，`scripts/rule-report.mjs` 的 main 放宽，并删 testcase 的 `--model` |
| P1-2 | P1 | `docs/superpowers/specs/2026-11-24-rule-eval-session-orchestration-design.md:81` 写「计时不再由派发命令写，而由槽位生命周期写」；`docs/superpowers/specs/2026-11-24-rule-eval-session-orchestration-design-testcase.md:333-339` 的 TIME-P1 第 2 步断言 `exec-prompt` 后无计时文件；`docs/superpowers/plans/2026-11-24-rule-eval-session-orchestration.md:104` 明确「保留 `readStart` / `stampStart` / `durationMsOf`（旧调用方）」；`scripts/rule-exec.mjs:1115-1120` 的 `exec-prompt` 仍调用 `stampStart`，`:1147-1152` 的 `stability-prompt` 仍调用 `stampStart`；plan Task 3 未改 `judge` 稳定性计时读取（`scripts/rule-exec.mjs:1611-1627`） | TIME-P1 / AC20 会因派发命令仍写计时文件而失败；若真停掉 `stampStart`，`judge --stability` 又读不到开始时间，AC19 失败。两种口径未闭环 | 修 **plan Task 1 Step 3 / Task 2 Step 3 / Task 3 Step 3**：明确删除或停用 `exec-prompt` / `stability-prompt` / `replay-input` / 批量 prompt 的 `stampStart`，计时只由 `slot-acquire` / `slot-release` 写；Task 3 同步把 `judge --stability` 的 `elapsedMs` 改为读 intervals；**testcase §2.5 / §4.3 TIME-P1** 前置注明旧键迁移策略 |
| P1-3 | P1 | `docs/superpowers/plans/2026-11-24-rule-eval-session-orchestration.md:21` 写「报告 FAIL/INCOMPLETE=1」；`docs/superpowers/specs/2026-11-24-rule-eval-session-orchestration-design-testcase.md:449` 的 TIME-N1 写「`--finish` 自身退出码仍为 0，状态由报告承载」；`docs/superpowers/specs/2026-11-24-rule-eval-session-orchestration-design.md:154` 的 AC17 写 strict INCOMPLETE 退出码 1，`:145` 的 AC8 未写退出码 | 同一 INCOMPLETE 状态在 plan 与 testcase 给出相反退出码；AC8 / AC17 验收无法一致判定，实现者无法确定 `--finish` 应返回 0 还是 1 | 修 **spec §4.3 / §7 AC8 / AC17**、**plan Global Constraints**、**testcase TIME-N1**：明确「INCOMPLETE 是否一律 exit 1」。若仅独立性 INCOMPLETE exit 1、计时 INCOMPLETE exit 0，则三处分别写清触发条件 |
| P1-4 | P1 | `docs/superpowers/specs/2026-11-24-rule-eval-session-orchestration-design-testcase.md:639` 的 ENTRY-P3 前置未提 `stability-prompt`；`:666` 的 ENTRY-N3、`:711` 的 ENTRY-N8 同样未提；`scripts/rule-exec.mjs:1611-1627` 的 judge 对每个 stability 变体读 `stability-<task>-<variant>` 打点，缺则 exit 2 | ENTRY-P3 / ENTRY-N3 / ENTRY-N8 会在 sessionId 校验前因缺稳定性开始时间 exit 2，AC19 没有被有效覆盖，负例与正例都无法进入目标分支 | 修 **testcase §4.5 ENTRY-P3 / ENTRY-N3 / ENTRY-N8 前置**：补 `node scripts/rule-exec.mjs stability-prompt --rule demo --task T01 --variant v1 / v2 / v3`；**spec §4.1 `judge --stability` 行**补「沿用现有 stability-prompt 打点前置」 |
| P1-5 | P1 | `docs/superpowers/plans/2026-11-24-rule-eval-session-orchestration.md:497-508` 的 Acceptance Mapping 只到 SLOT / IND / TIME / BUD / ENTRY 组；`:474-476` 的 Task 6 Step 4 要求「验收映射回填」；Task 4 测试只覆盖 AC9 / AC10 / AC18，Task 5 测试未覆盖 AC5 / AC14 / AC20；`docs/superpowers/specs/2026-11-24-rule-eval-session-orchestration-design-testcase.md:740-760` 已列具体用例，但 plan 未指定任何 testcase ID | plan 声称的 AC 覆盖没有对应失败测试；实现者按 plan 执行会漏掉 AC5 / AC8 / AC11 / AC13 / AC14 / AC15 / AC19 / AC20 / AC21 的验证；Task 6 的全量 `node --test` 无法证明 AC1–AC21 | 修 **plan Task 6 Step 3 / Step 4 与 Acceptance Mapping**：每个 AC 行填具体 testcase ID（如 AC1 → SLOT-P1 / N1 / P2、AC13 → ENTRY-N4 / N5 / B2）与 `node --test` 文件 / 用例名；在 Task 3 / Task 4 / Task 5 Step 1 增补上述 AC 的失败测试；删除「验收映射回填」的延后表述 |
| P1-6 | P1 | `docs/superpowers/plans/2026-11-24-rule-eval-session-orchestration.md:21` 定义 `SLOTS_FULL`=3、其余参数 / 前置错误=2；`:232` 只写「抛 `SLOTS_FULL`」「找不到抛错」，未写 `fail(3)` / `fail(2)`；`scripts/rule-exec.mjs:1758-1760` 的 main catch 返回 `e.exitCode ?? 1`；`docs/superpowers/specs/2026-11-24-rule-eval-session-orchestration-design-testcase.md:158` 的 SLOT-N1 断言 exit 3，`:167` 的 SLOT-N2 断言 exit 2 | 若实现抛普通 `Error`，CLI 返回 1，AC1 / SLOT-N1 与 AC2 / SLOT-N2 失败；plan 的失败测试只写 `assert.throws`，无法发现退出码错误 | 修 **plan Task 2 Step 3**：明确 `SLOTS_FULL` 用 `fail(3, ...)`、`SESSION_ACTIVE` / release 不匹配用 `fail(2, ...)`；**Task 2 Step 1** 测试改为断言 `r.status === 3` / `r.status === 2`，不只 `assert.throws` |
| P1-7 | P1 | `docs/superpowers/plans/2026-11-24-rule-eval-session-orchestration.md:420-423` 的 Task 5 Step 3 只写 `strictIndependence` 为 true 且 `proven < total` → INCOMPLETE，未写「任一段未完成 → 整体 INCOMPLETE」；`docs/superpowers/specs/2026-11-24-rule-eval-session-orchestration-design-testcase.md:449-450` 的 TIME-N1 要求状态 INCOMPLETE；`docs/superpowers/specs/2026-11-24-rule-eval-session-orchestration-design.md:145` 的 AC8 要求状态 INCOMPLETE | AC8 只实现分段「未完成」文本，不置整体状态；`--finish` 生成的报告会缺 INCOMPLETE，TIME-N1 / AC8 失败 | 修 **plan Task 5 Step 3**：`renderReport` 在 `segmentSpans` 任一段存在未闭合区间时置整体 `INCOMPLETE`；补 TIME-N1 的 plan 级测试 |
| P1-8 | P1 | `docs/superpowers/specs/2026-11-24-rule-eval-session-orchestration-design-testcase.md:674` 的 ENTRY-N4 夹具为 `runs:[{question:"Q1",answer:["A"]},{question:"Q1",answer:["B"]}]`，`defaults` 无 `sessionId`，两条都缺；`:678-679` 预期「两条都不落账（含第 1 条合法项）」 | 第 1 条并非合法项，无法证明「任一条缺失 → 整批零新增」的原子性；AC13 的关键负例失真，ENTRY-N4 与 ENTRY-N5 不能共同锁定 AC13 | 修 **testcase §4.5 ENTRY-N4 前置**：给第 1 条 `sessionId`（或 `defaults.sessionId`），只让第 2 条缺失；保留「第 1 条也不落账」断言 |
| P1-9 | P1 | `docs/superpowers/specs/2026-11-24-rule-eval-session-orchestration-design-testcase.md:345` 的 TIME-P2 Step 1 写 `understanding/timing/m1/<roundId>/*.json` 与 `execution/timing/m1/<roundId>/*.json`，缺 `<kind>` 段；`docs/superpowers/specs/2026-11-24-rule-eval-session-orchestration-design.md:81-86` 的路径为 `.../<roundId>/<kind>/<sessionId>.json`；testcase `:57` 自己也写含 `<kind>` | 按 TIME-P2 造夹具，实现按 `<kind>` 目录读取时找不到文件，AC7 用例不可执行；§2.1 的同一错误会误导夹具构造 | 修 **testcase §4.5 TIME-P2 Step 1** 与 **§2.1 第 35 行**：路径改为 `understanding/timing/m1/<roundId>/<kind>/*.json`、`execution/timing/m1/<roundId>/<kind>/*.json`，与 §2.5 / spec §4.2 对齐 |
| P1-10 | P1 | `docs/superpowers/plans/2026-11-24-rule-eval-session-orchestration.md:267-271` 的 rule-run 测试命令为 `[RUN, 'record', '--rule', 'demo', '--question', 'Q1', '--answer', '["A"]', '--model', 'm1', '--root', root]`，缺 `--prompt` / `--context` / `--attempt-kind`；`scripts/rule-run.mjs:845` 的 `requireFlags(flags, ['rule', 'question', 'answer', 'model', 'prompt', 'context', 'attempt-kind'])` 会先报缺这些参数 | 测试会因缺必填参数 exit 2，stderr 不含 `session-id`，无法验证 AC16「缺 `--session-id` → exit 2 且 runs 零新增」，Task 3 的失败测试会红在错误原因上 | 修 **plan Task 3 Step 1**：命令补 `--prompt p1 --context ctx1 --attempt-kind first`（与 testcase ENTRY-P2 / ENTRY-N7 对齐），再断言 stderr 含 `session-id` 与 runs 计数不变 |

### P2（记录即可）

| 编号 | 级别 | 证据（文件:行号 / 原文摘句） | 影响 | 处置建议 |
|---|---|---|---|---|
| P2-1 | P2 | `docs/superpowers/plans/2026-11-24-rule-eval-session-orchestration.md:428` 写「既有报告用例按需补 `strictIndependence:false` 或 `sessionId` 夹具」；`:474-476` 写「验收映射回填」 | 「按需」「回填」不可机械验证，执行时容易漏项 | 改成具体动作：列出需补的文件与用例，或在本轮直接填好 AC ↔ testcase ID 映射 |
| P2-2 | P2 | `docs/superpowers/plans/2026-11-24-rule-eval-session-orchestration.md:388` 的 `independenceSummary({under, exec})` 只声明理解度与执行度；`:421` 的 Step 3 又说要覆盖复述与稳定性 | 接口声明与实现范围不一致，照接口实现会漏 AC5 / AC19 | 把接口改为 `independenceSummary({ under, exec, replay, stability })`，或拆成四个子函数 |
| P2-3 | P2 | `docs/superpowers/plans/2026-11-24-rule-eval-session-orchestration.md:232` 用 `.lock` 文件 + `writeFileSync` 互斥，`docs/superpowers/specs/2026-11-24-rule-eval-session-orchestration-design.md:117` 要求临时文件 + 原子 rename；plan 未写 `stale-release` 事件与 `--stale-after` 默认 600；`docs/superpowers/specs/2026-11-24-rule-eval-session-orchestration-design-testcase.md:216-223` 的 SLOT-B2 要求 `stale-release` | 实现机制与 spec 不完全一致；stale 事件与默认阈值未进接口，SLOT-B2 / SLOT-B3 可能按不同假设实现 | 在 plan Task 2 Step 3 明确锁机制与 spec 的取舍、`pruneStale` 写 `stale-release`、`--stale-after` 默认 600 |
| P2-4 | P2 | `docs/superpowers/plans/2026-11-24-rule-eval-session-orchestration.md:293` 只写「`replay --file` 先全量校验 `sessionId`，缺失整批 exit 2」；`docs/superpowers/specs/2026-11-24-rule-eval-session-orchestration-design.md:124` 要求其他项级错误仍按现有语义返回 1；`docs/superpowers/specs/2026-11-24-rule-eval-session-orchestration-design-testcase.md:688` 也提示现实现项级错误返回 1 | 实现可能把所有项级错误都改成 exit 2，破坏既有 replay 批量语义 | 在 plan Task 3 Step 3 补一句：只有「缺 sessionId」是前置错误 exit 2，其他项级错误保持 exit 1 |
| P2-5 | P2 | `docs/superpowers/specs/2026-11-24-rule-eval-session-orchestration-design.md:65` 把未开轮 / 已收尾 / 已放弃 / 未启用预算都归到 `BUDGET_DISABLED`；`docs/superpowers/plans/2026-11-24-rule-eval-session-orchestration.md:362` 写「只允许活动轮且 `budget.json` 存在，否则 `BUDGET_DISABLED`」；testcase `:534-540` BUD-N6（未开轮）与 `:542-549` BUD-N7（已收尾）只断言 exit 2，`:560-567` BUD-N9 才断言 `BUDGET_DISABLED` | 错误码适用范围三处不完全一致，实现者可能给未开轮 / 已收尾也发 `BUDGET_DISABLED` | 在 spec §4.1 / §5 与 plan Task 4 Step 3 统一：`BUDGET_DISABLED` 只用于「预算未启用」，其余前置错误仅 exit 2 |
| P2-6 | P2 | `docs/superpowers/specs/2026-11-24-rule-eval-session-orchestration-design-testcase.md:213` 的 SLOT-B1 断言「恰好 4 个 `code=0`、4 个 `code=3`」；`docs/superpowers/specs/2026-11-24-rule-eval-session-orchestration-design.md:117` 允许并发重试 3 次后仍失败 exit 2 | 8 路并发下可能因重试耗尽出现 exit 2，SLOT-B1 会偶发失败 | 测试改为接受「4 个成功 + 其余 3 或 2」，或明确提高重试次数 / 串行化夹具 |
| P2-7 | P2 | `docs/superpowers/specs/2026-11-24-rule-eval-session-orchestration-design-testcase.md:234-242` 的 SLOT-B4 标题写「边界，当前不可测」，但仍给出可执行步骤与判据 | 自我声明不可测的用例不算可执行用例；AC2 的覆盖被削弱 | 要么删除「当前不可测」并给出稳定触发手段，要么明确它只是记录项、不计入 AC2 覆盖 |
| P2-8 | P2 | `docs/superpowers/specs/2026-11-24-rule-eval-session-orchestration-design-testcase.md:844` 写「剩余未解决建议 0 条；因此不适用「全过、无问题」行」 | 角色卡要求问题项为空时显式写「全过、无问题」；当前写法与自检口径冲突 | 二选一：保留一个未关闭 P2 并列出，或把该行改成「全过、无问题（本轮无未解决项）」 |
| P2-9 | P2 | `docs/superpowers/plans/2026-11-24-rule-eval-session-orchestration.md:232` 未写 `slot-acquire` / `slot-release` 的必填 flag 校验；`docs/superpowers/specs/2026-11-24-rule-eval-session-orchestration-design-testcase.md:178-185` 的 SLOT-N4 要求缺 `--model` → exit 2 且不产生计时文件；`docs/superpowers/specs/2026-11-24-rule-eval-session-orchestration-design.md:62` 也要求缺 `--model` → exit 2 | 若实现未先 `need(flags, [...])`，`modelId` 可能落成 `undefined`，SLOT-N4 会产生计时文件 | 在 plan Task 2 Step 3 明确 `need(flags, ['rule', 'model', 'session-id', 'kind'])` 与 `--stale-after` 默认值 |
| P2-10 | P2 | `docs/superpowers/plans/2026-11-24-rule-eval-session-orchestration.md:358-363` 只写 `initRun` 接收 `budget` 并写 `budget.json`，未写 `--budget` 校验在建目录之前；`docs/superpowers/specs/2026-11-24-rule-eval-session-orchestration-design-testcase.md:509-515` 的 BUD-N3 要求 `--budget 0` 时「不创建报告目录、不写 `eval-run.json`、不写 `budget.json`」 | 若先建目录再校验，BUD-N3 失败；AC15 的 `--budget 0` 分支未在 plan 测试中覆盖 | 在 plan Task 4 Step 3 明确 `initRun` 先校验 `budget > 0` 再创建目录，并补 BUD-N3 测试 |
| P2-11 | P2 | `docs/superpowers/specs/2026-11-24-rule-eval-session-orchestration-design-testcase.md:740-745` 的 AC5 只有 IND-P2 一条正例，没有复述重复 `sessionId` 的负例；`docs/superpowers/specs/2026-11-24-rule-eval-session-orchestration-design.md:142` 的 AC5 也只写正向 | 复述维度「重复 → 未证明」的分支没有用例，AC5 只证明成功路径 | 新增 IND-N4：同 run 3 份 replay 的 `sessionId` 重复 → 报告「独立性未证明」；或在 spec AC4 扩写复述对象 |
| P2-12 | P2 | `docs/superpowers/plans/2026-11-24-rule-eval-session-orchestration.md:452-463` 的 Task 6 Step 2 e2e 只跑 `--kind understanding`，未跑 `exec` / `replay` / `stability`；`docs/superpowers/specs/2026-11-24-rule-eval-session-orchestration-design-testcase.md:412-431` 的 TIME-B6 / TIME-B7 覆盖 timeout 与多 kind | 端到端冒烟只证明一个 kind，其他 kind 的计时路径与释放语义未在 Task 6 冒烟 | 在 Task 6 Step 2 增加 `exec` / `replay` / `stability` 各一次 acquire/release，或明确以 TIME-B6 / B7 为补充 |

## 结论

- 通过：否。
- 有条件通过：否。
- 不通过（打回清单）：P0-1、P1-1、P1-2、P1-3、P1-4、P1-5、P1-6、P1-7、P1-8、P1-9、P1-10。
- 总体结论：**打回。** 本轮 P0 = 1、P1 = 10、P2 = 12。spec → testcase 的 AC 覆盖表在数量上完整，但多个用例的前置 / 夹具不可执行；plan 的 Task 4 / Task 5 失败测试引用未定义 helper，Task 3 的 rule-run 测试缺必填参数；三份文档在 `--add-credits` 的 `--model`、`--finish` 遇 INCOMPLETE 的退出码、计时写入源三处存在硬冲突。修完 P0 / P1 后需再次送审。

## P0 / P1 清零条件

1. **P0-1**：plan Task 4 Step 1 与 Task 5 Step 1 的测试片段改为可直接运行；`node --test scripts/rule-report.test.mjs` 不再因未定义 `report` / `fixtureWithIntervals` 或 `fullFixture` 参数不匹配而报错。
2. **P1-1**：spec §4.1 `--add-credits` 行、testcase §4.4 BUD 全组、plan Task 4 Step 1 对 `--model` 是否必填给出同一答案；plan 测试命令能进入预算逻辑而非参数层 exit 2。
3. **P1-2**：plan Task 1 / Task 2 / Task 3 明确停用派发命令的 `stampStart`，计时只由槽位生命周期写，并同步 `judge --stability` 读取 intervals；TIME-P1 与 AC19 的验证路径一致。
4. **P1-3**：spec §4.3 / §7 AC8 / AC17、plan Global Constraints、testcase TIME-N1 对 INCOMPLETE 的退出码给出一致规则；TIME-N1 / AC8 / AC17 断言不再互相矛盾。
5. **P1-4**：testcase ENTRY-P3 / ENTRY-N3 / ENTRY-N8 前置补 `stability-prompt` 打点；三例能进入 sessionId 校验分支，AC19 正负例均可执行。
6. **P1-5**：plan Acceptance Mapping 每个 AC 行填具体 testcase ID；Task 3 / Task 4 / Task 5 Step 1 增补 AC5 / AC8 / AC11 / AC13 / AC14 / AC15 / AC19 / AC20 / AC21 的失败测试；「验收映射回填」改为已填好的映射。
7. **P1-6**：plan Task 2 Step 3 明确 `fail(3)` / `fail(2)`；Task 2 Step 1 测试断言退出码 3 / 2，SLOT-N1 / SLOT-N2 可按 plan 复现。
8. **P1-7**：plan Task 5 Step 3 明确「任一段未完成 → 整体 INCOMPLETE」，并补 TIME-N1 的 plan 级测试；AC8 可判定。
9. **P1-8**：testcase ENTRY-N4 第 1 条为合法项（含 `sessionId`）、第 2 条缺失；「整批零新增」原子性断言成立。
10. **P1-9**：testcase TIME-P2 与 §2.1 的计时路径补 `<kind>` 段；AC7 夹具可按 spec §4.2 的读取路径命中。
11. **P1-10**：plan Task 3 Step 1 的 rule-run 测试补 `--prompt` / `--context` / `--attempt-kind`；测试能进入 sessionId 校验，stderr 含 `session-id` 且 runs 计数不变。

清零判定：上述 11 条全部修完，本席按本文问题表复算 P0 = 0、P1 = 0，方可改判「通过」；任一 P0 / P1 未闭，结论保持「打回」。

## 越权声明

本次审计只读 spec / testcase / plan / PRD 与 `scripts/` 现状，仅写入本文件 `docs/superpowers/reviews/2026-11-24-rule-eval-session-orchestration/delivery-audit.md`；未修改 plan / spec / testcase，未运行会写盘或改变工作区的命令。无越权记录。

## 复审（第 2 次）

> 时点：2026-11-24（第 2 次读取）｜对象：修订后的 plan / spec / testcase。
> 方法：Read / Grep / Glob 静态核对；未执行 `node --test`、`git`、`scs`，运行相关判断均标「静态判定」。
> 计数：P0 = 1、P1 = 1、P2 = 3。前轮 P2-1 至 P2-12 已关闭；本轮新增 P2-13 至 P2-15。
> 结论：**继续打回**。

### P0 / P1 逐条复核

| 编号 | 状态 | 证据 | 说明 |
|---|---|---|---|
| P0-1 | **open** | plan Task 3 Step 1 的 rule-run 测试写 `[RUN, 'record', ...]`（`docs/superpowers/plans/2026-11-24-rule-eval-session-orchestration.md:287`），但 `scripts/rule-run.test.mjs:12` 只有 `const CLI = join(HERE, 'rule-run.mjs')`，无 `RUN`；plan Task 3 的 rule-exec 测试使用 `exec([...])`、`countRuns(root)`、`countReplays(root)`、`batchMissingSession`、`stabFile`（`plan:296-320`）；查无记录：范围 `scripts/rule-exec.test.mjs`，方式 Grep `exec` / `countRuns` / `countReplays` / `batchMissingSession` / `stabFile`，结果 0 条定义；plan Task 5 legacy 测试写 `execution/timing/T01-E1.json`（`plan:487-488`）前未 `mkdirSync`，而 `scripts/rule-report.test.mjs:719` 的 `fullFixture()` 会删除 `execution/timing` | Task 4 Step 1 已改用 `runReport` / `reportFile`，这部分已可运行；但 Task 3 与 Task 5 仍会分别因 `ReferenceError`（`RUN` / `exec` / 计数器 / `stabFile`）和 `ENOENT`（缺 `execution/timing` 目录）无法启动，TDD 的「先红」仍不成立。P0-1 不能判 closed |
| P1-1 | closed | `docs/superpowers/specs/2026-11-24-rule-eval-session-orchestration-design.md:65` 已补 `--model <id>`；`docs/superpowers/plans/2026-11-24-rule-eval-session-orchestration.md:372`、`:375`、`:391`、`:392`、`:397` 的 `--add-credits` 均带 `--model`；testcase BUD 组 `:494`、`:496`、`:506`、`:507`、`:532`、`:541`、`:549`、`:557`、`:566`、`:575`、`:584`、`:602`、`:621-623` 均带 `--model m1` | 三处签名已对齐；仅 BUD-B2 的缩写步骤未复写 `--model`，降为 P2-14 |
| P1-2 | closed | `plan:104` 明确旧函数只作 legacy 只读；`plan:331-332` 明确删除 `exec-prompt` / `stability-prompt` / `replay-input` / 批量 prompt 的 `stampStart`，并让 `judge --stability` 读 intervals；testcase `:650-652`、`:679`、`:724` 改用 `slot-acquire --kind stability`；spec `:61`、`:81` 与之一致 | 派发命令不再写计时、槽位生命周期写计时、judge 读区间三处闭环 |
| P1-3 | closed | `spec:95`、`:145`、`:154` 统一为「`--finish` 成功生成报告（含 INCOMPLETE）exit 0；单独重生成 FAIL/INCOMPLETE exit 1」；`plan:21` 同步；testcase TIME-N1 `:460` 写 `--finish` exit 0 | 退出码口径已统一；testcase §1 术语仍写「strict 轮 … 退出码 1」，降为 P2-13 |
| P1-4 | closed | testcase ENTRY-P3 `:650-652`、ENTRY-N3 `:679`、ENTRY-N8 `:724` 均先逐变体 `slot-acquire --kind stability`；spec `:61` 明确该前置；plan `:332` 明确 judge 按区间起点算 `elapsedMs` | 三例不再依赖不存在的 `stability-prompt` 打点 |
| P1-5 | **open** | `plan:303-320` 的 Task 3 测试只覆盖「rule-exec replay --file 缺 sessionId」「judge --stability 重复」，未覆盖 rule-run `--file` 批量（AC13 的 ENTRY-N4）与 judge 三变体互异通过（AC19 的 ENTRY-P3）；`plan:384-401` 的 Task 4 测试只覆盖 `--credits 1.234` 与 `--credits -1`，未覆盖 `--budget 0` / `--credits abc`（AC15 的 BUD-N3 / BUD-N5）；`plan:459-470` 的 Task 5 测试中 `replay: { R1: ['R1', 'R2', 'R3'] }` 为互异正例，未覆盖 replay 重复负例（AC5 的 IND-N4）；Task 1/2 无可运行的 `slot-acquire` + `slot-release` 计时路径测试（AC20） | Acceptance Mapping `:594-614` 已填 testcase ID，但 Task 3/4/5 Step 1 的失败测试仍未覆盖上述 5 个点；Task 6 Step 4 是执行期核对，不是本轮可运行的失败测试。P1-5 不能判 closed |
| P1-6 | closed | `plan:236` 明确 `SLOTS_FULL` 用 `fail(3, ...)`、`SESSION_ACTIVE` / 释放不匹配用 `fail(2, ...)`；`plan:247-252` 的 CLI 测试断言 exit 3 / exit 2 | 退出码实现与测试均已落到具体分支 |
| P1-7 | closed | `plan:451-452` 声明 `statusWithGates`，`plan:505` 明确 `incomplete` 为 true → `INCOMPLETE`；`plan:472-481` 新增未闭合区间测试 | AC8 的整体状态路径已补 |
| P1-8 | closed | testcase ENTRY-N4 `:687` 第 1 条含 `sessionId:"S1"`，仅第 2 条缺；`:691` 保留「两条都不落账」断言 | 原子性夹具已成立 |
| P1-9 | closed | testcase §2.1 `:35` 与 TIME-P2 `:356` 均补 `<kind>` 段 | 计时路径与 spec §4.2 一致 |
| P1-10 | closed | `plan:287-290` 的 rule-run 测试已补 `--prompt` / `--context` / `--attempt-kind`；与 testcase ENTRY-P2 `:643` / ENTRY-N7 `:717` 对齐 | 参数已补齐；测试标识符 `RUN` 仍无效，归入 P0-1 |

### 前轮 P2 关闭情况

| 前轮 P2 | 状态 | 关闭证据 |
|---|---|---|
| P2-1 | closed | `plan:569` 明确「禁止留「回填/按需」表述」；plan 正文无该类表述 |
| P2-2 | closed | `plan:450` 已改 `independenceSummary({under, exec, replay, stability})` |
| P2-3 | closed | `plan:232`、`:236` 改为 `scheduling.lock` 目录 + 临时文件 + `renameSync`，并写 `stale-release` 与 `--stale-after 600` |
| P2-4 | closed | `plan:334` 明确「其他项级错误仍按现有语义返回 1」 |
| P2-5 | closed | `spec:65` 分列未开轮/已收尾/已放弃与 `BUDGET_DISABLED`；`plan:424` 同步 |
| P2-6 | closed | testcase SLOT-B1 `:214` 改为「其余 4 个为 `code=3` 或 `code=2`」 |
| P2-7 | closed | testcase SLOT-B4 `:235` 标「记录项，不计入 AC2 覆盖」；AC2 覆盖改为 B1/B2/B3/N2/N3，见 `:754` |
| P2-8 | closed | testcase `:836`、`:871` 已写「全过、无问题（本轮无未解决项）」 |
| P2-9 | closed | `plan:236` 已写 `need(flags, ['rule', 'model', 'session-id', 'kind'])` 与 `--stale-after` 默认 600 |
| P2-10 | closed | `plan:423` 明确 `initRun` 先校验 `budget > 0` 再建目录 |
| P2-11 | closed | testcase 新增 IND-N4 `:309-317`；AC5 覆盖改为 IND-P2 + IND-N4，见 `:757` |
| P2-12 | closed | `plan:546-551` 的 e2e 已对 understanding / exec / replay / stability 四种 kind 各跑一次 |

### 本轮新增 P2

| 编号 | 级别 | 证据 | 影响 | 处置建议 |
|---|---|---|---|---|
| P2-13 | P2 | testcase §1 `:20` 写「strict 轮 … 整体 INCOMPLETE 且退出码 1」；`spec:95`、`:154` 已明确 `--finish` 成功生成报告 exit 0，仅单独重生成 exit 1 | 术语定义与 `--finish` 行为不一致，读者可能把 `--finish` 的 INCOMPLETE 误读为 exit 1 | 改 testcase §1「strict 轮」术语为「重生成报告 exit 1；`--finish` 成功生成含 INCOMPLETE 的报告 exit 0」 |
| P2-14 | P2 | testcase BUD-B2 `:591-593` 只写「一条 `--credits 2`、一条 `--credits 3.5 --estimated`」，步骤 `:593` 写「执行两条 `--add-credits`」，未复写 `--model` / `--session-id`；BUD-N7 前置 `:555` 写 `--add-credits 10` 也未带 `--model` | 缩写步骤可能被照抄成缺参命令，与 spec `:65` 的必填 `--model` / `--session-id` 冲突 | 改 testcase §4.4 BUD-B2 与 BUD-N7，把两条命令补全为 `--model m1 --session-id S1` 形态 |
| P2-15 | P2 | `plan:452` 只声明 `segmentSpans`「改为读区间并返回 `{spans, incomplete, legacy}`」，未声明 `modelId` / `roundId` / `legacy` 入参；`plan:478`、`:489` 的测试却传 `{modelId, roundId, now, legacy}` | 实现者按接口声明实现可能不接受 `modelId` / `roundId` / `legacy`，Task 5 测试红在签名不符 | 改 plan Task 5 Interfaces，把 `segmentSpans({root, rule, modelId, roundId, now, legacy})` 的入参写全 |

### 第 2 次复审计数与结论

- P0 = 1（P0-1 open）。
- P1 = 1（P1-5 open）。
- P2 = 3（P2-13、P2-14、P2-15）。
- 结论：**继续打回。** 前轮 P1-1 至 P1-4、P1-6 至 P1-10 已关闭；P0-1 仍有 Task 3 / Task 5 测试不可运行的残余，P1-5 仍有 5 个 AC 点缺 plan 级失败测试。

### 最小修法（只改文档，不改 spec 实现）

1. **P0-1：只改 `docs/superpowers/plans/2026-11-24-rule-eval-session-orchestration.md` 的 Task 3 Step 1 与 Task 5 Step 1。**
   - Task 3：把 `RUN` 改为现有 `CLI`；为 `exec` / `countRuns` / `countReplays` / `batchMissingSession` / `stabFile` 增加可运行定义，或把测试改为直接 `spawnSync(process.execPath, [CLI, ...])` 并用临时目录计数。
   - Task 5：在 legacy 测试写 `T01-E1.json` 前补 `mkdirSync(dir, { recursive: true })`。
2. **P1-5：只改同一 plan 的 Task 3 Step 1、Task 4 Step 1、Task 5 Step 1。**
   - Task 5 补 `independenceSummary` 的 replay 重复负例（对齐 IND-N4）。
   - Task 3 补 `rule-run record --file` 任一条缺 `sessionId`（对齐 ENTRY-N4）与 judge 三变体互异通过（对齐 ENTRY-P3）。
   - Task 4 补 `--budget 0`（BUD-N3）与 `--credits abc`（BUD-N5）。
   - Task 1 或 Task 2 补 `slot-acquire` + `slot-release` 的计时路径 / 闭合断言（AC20）。
3. **P2-13 / P2-14 / P2-15**：分别改 testcase §1、testcase §4.4 BUD-B2 / BUD-N7、plan Task 5 Interfaces；不阻塞 P0/P1 清零。

### P0 / P1 清零条件（第 2 次）

1. P0-1：plan Task 3 Step 1 与 Task 5 Step 1 的测试在 `node --test scripts/rule-run.test.mjs scripts/rule-exec.test.mjs scripts/rule-report.test.mjs` 下不再因未定义标识符或缺失目录报错。
2. P1-5：上述 5 个 AC 点在 plan Task 3/4/5 Step 1 各有至少一条可运行失败测试，或明确把对应 testcase ID 的用例在同一 Step 内落进 `scripts/*.test.mjs`。
3. 上述两项全部关闭后，本席复算 P0 = 0、P1 = 0，方可改判「通过」；当前结论仍为「打回」。

## 复审（第 3 次）

> 时点：2026-11-24（第 3 次读取）｜对象：本轮只改过的 plan。
> 方法：Read / Grep 静态核对；未执行 `node --test`、`git`、`scs`。
> 计数：P0 = 1、P1 = 1、P2 = 3。结论：**继续打回**。

### P0-1 / P1-5 逐条复核

| 编号 | 状态 | 证据 | 说明 |
|---|---|---|---|
| P0-1 | **open** | plan Task 3 Step 1 的 rule-run 测试已把 `RUN` 改为 `CLI`（`docs/superpowers/plans/2026-11-24-rule-eval-session-orchestration.md:289-298`），但测试使用 `root`（`plan:293`、`:295`、`:298`）却没有 `const root` 定义；查无记录：范围 `scripts/rule-run.test.mjs`，方式 Grep `const root`，结果仅在个别 test 内部（`:581`、`:663`），无模块级 `root`。另外 `countJson` 路径写 `join(root, 'understanding', 'runs')`（`plan:293`），而实际理解度目录是 `tools/docgen/models/rules/jsons/demo/understanding/runs`（`scripts/rule-run.test.mjs:31`）。plan Task 3 的 rule-exec 测试虽补了 `root = mkdtempSync(...)`（`plan:316`），但未创建 `eval-run.json` / `tasks.json` / run；`plan:345` 的 `slot-acquire` 会先过 `assertActiveRun`（缺 `eval-run.json` → exit 2，`scripts/rule-exec.mjs:1011-1022`），`plan:357` 的 judge 互异通过会先过任务门 `无此任务：T01`（`scripts/rule-exec.mjs:839-841`）与 run 门（`scripts/rule-exec.mjs:851-853`），因此 status 0 断言必失败。Task 5 legacy 测试的 `mkdirSync` 已补（`plan:533`），该子项已关闭 | Task 4 Step 1 可运行；Task 5 legacy 子项可运行；但 Task 3 的 rule-run 测试仍 `ReferenceError: root`，rule-exec 测试仍因缺活动轮/任务/run 在 `slot-acquire` 或 judge 处 exit 2，P0-1 不能判 closed |
| P1-5 | **open（内容已补，执行未闭）** | 5 个点均已出现：ENTRY-N4 见 `plan:301-311`；ENTRY-P3 见 `plan:344-358`；BUD-N3 / N5 见 `plan:431`、`:435`；IND-N4 见 `plan:511-512`；AC20 计时路径见 `plan:247-256` | 其中 BUD-N3/N5、IND-N4、AC20 三个测试可运行；ENTRY-N4 依赖同一个未定义的 `root`，ENTRY-P3 依赖缺失的 `eval-run.json` / `tasks.json` / run，二者仍不可运行。P1-5 的测试内容已补，但验收执行仍被 P0-1 阻断，不能判 closed |

### 第 3 次复审计数与结论

- P0 = 1（P0-1 open）。
- P1 = 1（P1-5 open，仅因 ENTRY-N4 / ENTRY-P3 被 P0-1 阻断）。
- P2 = 3（P2-13、P2-14、P2-15，均为前轮遗留；本轮未新增）。
- 结论：**继续打回。**

### 最小修法（只改 plan Task 3 Step 1）

1. **P0-1 / P1-5 同一处**：只改 `docs/superpowers/plans/2026-11-24-rule-eval-session-orchestration.md` 的 **Task 3 Step 1**。
   - rule-run 测试：用现有 `tempUnderstanding()` 取得 `{ root, understanding }`，并改为 `countJson(join(understanding, 'runs'))`；不要另写错误的 `join(root, 'understanding', 'runs')`。
   - rule-exec 测试：用现有 `tempExec()` 取得 `{ root, execDir }`，以获得 `tasks.json` 与 `eval-run.json`；judge 互异通过测试用现有 `seedRuns(execDir, [answer(), answer(), answer()])` + `seedReplays(execDir, runIds)` 造齐 3 run / 3 replay，再断言 status 0。
   - 不改 Task 2 / Task 4 / Task 5，不改 spec / testcase。
2. **P2-13 / P2-14 / P2-15**：仍分别改 testcase §1、testcase §4.4 BUD-B2 / BUD-N7、plan Task 5 Interfaces；不阻塞 P0/P1。

### P0 / P1 清零条件（第 3 次）

1. P0-1：plan Task 3 Step 1 的 rule-run 测试有明确 `root` 与正确计数路径；rule-exec 测试有活动轮 `eval-run.json`、`tasks.json` 与 judge 所需的 3 run / 3 replay，`node --test scripts/rule-run.test.mjs scripts/rule-exec.test.mjs` 不再因 `ReferenceError` 或前置缺失返回错误状态。
2. P1-5：随 P0-1 的 Task 3 Step 1 修好后，ENTRY-N4 与 ENTRY-P3 两个测试可运行并转绿；BUD-N3/N5、IND-N4、AC20 三个测试保持可运行。
3. 两项关闭后，本席复算 P0 = 0、P1 = 0，方可改判「通过」；当前结论仍为「打回」。

## 复审（第 4 次）

> 时点：2026-11-24（第 4 次读取）｜对象：本轮修订过的 plan Task 3 Step 1（spec / testcase 未改）。
> 方法：Read / Grep 静态核对；未执行 `node --test`、`git`、`scs`，运行相关判断均标「静态判定」。
> 回答目标：Task 3 Step 1 四组测试是否可运行、是否红在正确原因、实现后能否转绿；P0 / P1 是否清零；结论通过还是打回。
> 适用范围：`d:\Seed\retro-skills`，2026-11-24 读取时点的 `docs/superpowers/plans/2026-11-24-rule-eval-session-orchestration.md` 与 `scripts/rule-run*.mjs`、`scripts/rule-exec*.mjs`。

### P0-1 / P1-5 复核

| 编号 | 状态 | 证据（文件:行号 / 原文摘句） | 说明 |
|---|---|---|---|
| P0-1 | **closed** | plan:293 `const { root, understanding } = tempUnderstanding()`；plan:295 `countJson(join(understanding, 'runs'))`；plan:302 `assert.equal(countJson(join(understanding, 'runs')), before)`；plan:333 `const { root, execDir } = tempExec()`；plan:337 `const before = countJson(join(execDir, 'runs'))`；plan:356 `const before = countJson(join(execDir, 'replays'))`；plan:369 `const runIds = seedRuns(execDir, [answer(), answer(), answer()])`；plan:370 `seedReplays(execDir, runIds)` | 上一轮「`root` 未定义、understanding 路径错、tempExec 未建活动轮/任务、judge 缺 3 run / 每 run 3 replay」四项均已按现有 helper 修正 |
| P1-5 | **closed** | ENTRY-N4：plan:308 `test('理解度 --file 任一条缺 sessionId → 整批 exit 2 且零新增'`、plan:313 `sessionId: 'S1'`、plan:314 第 2 条无 sessionId；ENTRY-P3：plan:365 `test('judge --stability 三变体 sessionId 重复 → exit 2；互异 → 0'`、plan:378 `assert.equal(exec('judge', ... '--model', 'test-model', '--root', root).status, 0)`；BUD-N3/N5：plan:464 `'--budget', '0').status, 2`、plan:460 `'--credits', 'abc').status, 2`；IND-N4：plan:540-541 `replay: { R1: ['R1', 'R1', 'R3'] }` → `assert.deepEqual(s2.unproven, ['replay:R1'])`；AC20：plan:249 `for (const s of ['S1', 'S2', 'S3', 'S4']) ... .status, 0`、plan:252-255 `timing/.../exec/S1.json` 与 `intervals[0].endedAt` | 上轮被 P0-1 阻断的 ENTRY-N4 / ENTRY-P3 已有可运行测试；其余三点保持存在 |
| 新增 P1 | 无 | 见下方 P2-16 / P2-17 / P2-18，均为非阻塞观察 | 本轮未发现新的 P0 / P1 |

### 特别核对（用户点名的四项）

| 核对项 | 结论 | 证据（文件:行号 / 原文摘句） |
|---|---|---|
| `tempUnderstanding()` 的 understanding 是否为 `.../demo/understanding` | 是 | `scripts/rule-run.test.mjs:31` `const understanding = join(dir, 'tools', 'docgen', 'models', 'rules', 'jsons', 'demo', 'understanding')` |
| `tempExec()` 是否已写 `tasks.json` + `eval-run.json` | 是 | `scripts/rule-exec.test.mjs:108-118` 写 `tasks.json`（含 T01 / T03）；`:119` `seedActive(execDir)`；`:128-130` 写 `eval-run.json`（`reportDir: 'docs/reports/evaluation/rule/20261123203000-demo-four-dim'`、`finishedAt: null`） |
| `seedRuns` 写出的 run model 是否为 `test-model` | 是 | `scripts/rule-exec.test.mjs:147-148` `recordExecRun('demo', 'T01', { executorId: \`exec-${i + 1}\`, model: 'test-model', answer: a }, ...)` |
| judge 项目题是否确实需要 3 run + 每 run 3 replay | 是 | `scripts/rule-exec.mjs:863` `if (scoped.length < 3) throw fail(1, \`run 不足 3 份（${scoped.length}）\`)`；`:865` `3 份 run 的 executorId 必须互异`；`:874-875` `replays.length < 3` / `> 3`；`:877` `3 份复述 replayerId 必须互异` |

### Task 3 Step 1 四组用例

| 用例 | 可运行 | 是否红在正确原因（静态判定） | 实现后能否转绿（静态判定） | 证据 |
|---|---|---|---|---|
| rule-run 单条缺 sessionId | 是 | 是：当前 `record` 会成功落盘，status 0 ≠ 2；`scripts/rule-run.mjs:845` 必填列表无 session-id | 是：plan:301 断言 `/session-id/`；CLI 把 `session-id` 加进 `requireFlags` 即输出 `必须给 --session-id` | plan:292-306；`scripts/rule-run.mjs:845`、`:854-855` |
| rule-run `--file` 任一条缺 sessionId | 是：`tempUnderstanding()` 有 `questions.json`，defaults 齐 model / prompt / context / attemptKind | 是：当前整批会落 2 条，status 0 ≠ 2；plan:316 计数不变会失败 | 是：plan:395 `--file 先全量扫描（defaults.sessionId 或逐条覆盖），任一条缺失 → 在任何写盘前 throw fail(2, '缺 sessionId：...')` | plan:308-323；`scripts/rule-run.mjs:760-803` |
| rule-exec record 缺 `--session-id` | 是：`tempExec()` 有 tasks.json + eval-run.json；`--answer-file` 合法；`--duration-ms 100` 绕开打点 | 是：当前 `recordExecRun` 落 run，status 0 ≠ 2；`scripts/rule-exec.mjs:1164` 的 `need` 无 session-id | 是：plan:341 断言 `/session-id/`；把 `session-id` 加进 `need` 即输出 `必须给 --session-id` | plan:332-346；`scripts/rule-exec.mjs:1164`、`:1234-1235`、`:1253-1263` |
| rule-exec `replay --file` 任一条缺 sessionId | 是 | 是：当前 `item.run` 为空 → `缺 task / run / replayer` → exit 1 ≠ 2；夹具键名另见 P2-16 | 是：plan:396 先全量校验 sessionId → exit 2；plan:358 只断言 status 2 与计数不变 | plan:348-363；`scripts/rule-exec.mjs:1433-1438` |
| judge 三变体重复 / 互异 | 是：`slot-acquire` 由 Task 2 提供；tempExec 有活动轮与任务 | 是：互异用例在实现前因 judge 读旧 `stability-<task>-<variant>` 打点缺失而 exit 2 ≠ 0（重复用例实现前同样 exit 2，单独看会绿在错误原因；同组互异用例为红，整组仍可区分） | 是：plan:394 改读 intervals；plan:369-370 已造 3 run + 每 run 3 replay | plan:365-382；`scripts/rule-exec.mjs:1611-1627` |

### P2 记录（全部不阻塞）

| 编号 | 状态 | 证据（文件:行号 / 原文摘句） | 处置建议 |
|---|---|---|---|
| P2-13 | 记录，不阻塞 | testcase:20 `strict 轮 ... 整体 INCOMPLETE 且退出码 1`；spec:154 `--finish 仍为 0` | 改 testcase §1 术语：`--finish` 成功生成含 INCOMPLETE 的报告 exit 0；单独重生成 exit 1 |
| P2-14 | 记录，不阻塞 | testcase:591-593 BUD-B2 两条 `--add-credits` 未复写 `--model`；testcase:555 BUD-N7 前置 `--add-credits 10` 未带 `--model` | 补齐 `--model m1 --session-id S1` 形态 |
| P2-15 | 记录，不阻塞 | plan:524 只写 `segmentSpans` 改为读区间并返回 `{spans, incomplete, legacy}`，未写入参；plan:552、:564 测试传 `{root, rule, modelId, roundId, now, legacy}` | 在 Task 5 Interfaces 写全入参 |
| P2-16 | 记录，不阻塞（本轮新增） | plan:352-355 夹具用 `runId` / `replayerId`；`scripts/rule-exec.mjs:1433-1434` 实际读 `item?.run` / `item?.replayer`，`:1438` 缺任一即 `缺 task / run / replayer` | 若要让「第 1 条合法项不落账」成立：用 `seedRuns(execDir, [answer()])` 取真实 runId、`stampReplayKey` 打点，条目改 `{ run, replayer, items, sessionId }`；当前写法仅靠前置扫描达成 exit 2 |
| P2-17 | 记录，不阻塞（本轮新增） | plan:301、:341 断言 `/session-id/`；plan:397 计划文案 `fail(2, '缺 sessionId')`（无连字符） | 在 Step 3 明确 CLI 前置 `need` / `requireFlags` 含 `session-id`（输出 `必须给 --session-id`），或文案改为含 `--session-id` |
| P2-18 | 记录，不阻塞（本轮新增） | plan:387 `--test-name-pattern sessionId`；plan:332 用例名为 `record 缺 --session-id → ...`（含连字符） | 模式改 `session-?id`，或 Step 2 直接跑全量 |

### 第 4 次复审计数与结论

- P0 = 0。
- P1 = 0。
- P2 = 3（P2-13 / P2-14 / P2-15，均为记录、不阻塞）；本轮另记录 P2-16 / P2-17 / P2-18 三条非阻塞观察。
- 结论：**通过。**
- 打回清单：无。

### 最小修法

无 P0 / P1 需修。P2-13 / P2-14 / P2-15 与 P2-16 / P2-17 / P2-18 可按上表就地修，不阻塞本 plan 进入执行。
