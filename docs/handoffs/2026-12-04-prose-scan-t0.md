# Session 交接：retro-skills → T0 开工（prose-scan 七码扫描器 + 首次基线）（2026-12-04）

## 元信息

| 键 | 值 |
|---|---|
| 交接时间 | 2026-12-04 08:13（Asia/Shanghai） |
| 项目根 | `d:\Seed\retro-skills` |
| HEAD | `4152f56b`；工作树：clean |
| 验证基线 | typecheck 0 错误；agents:gate 18/18、baseline 19/19；`npm run check` 末行「check 全部通过」；check:plans 9 份（进行中 4 / 已完成 5）/ fail 0；doc:name「命名检查通过」（08:01–08:09 实跑） |
| 继任自 | 无（本任务首份 handoff） |
| 状态 | 可直开工（开放问题：无；4 条留观见「遗留裁决与留观项」） |

## 项目定位

`d:\Seed\retro-skills` —— 议会式多角色 agent 卡（18 席）+ rule/skill 资产的 docgen 仓库；本任务把卡面散文收口为「结构字段 + 固定句式算子」，并新增可机判的扫描门。

## 现状

- 已完成：
  - PRD `docs/prd/20261203221650-agent-card-prose-elimination.md`：议会评审 3 轮通过（P0 5→2→0，账本 `progress.md` 第 3 轮行「PASS」）；§10 第 1/3/4/5 条已签字（`docs/prd/...md:372` 原文 `> 签字状态（2026-12-04）：第 **1/3/4/5 条已签字**`）。
  - spec `docs/superpowers/specs/2026-12-04-agent-card-prose-elimination-design.md`：七码门、`scan()` 接口、A1–A13 假设（第 4 轮审计通过）。
  - testcase `docs/superpowers/specs/2026-12-04-agent-card-prose-elimination-testcase.md`：44 条（`rg -c '^### TC-'` = 44），负例+边界 34 ≥ 正例 10，SDET 与审计均已签。
  - plan `docs/superpowers/plans/2026-12-04-agent-card-prose-elimination.md`：T0–T6、38 个勾选步；交付审计 3 轮通过（`delivery-audit.md` 第 3 轮「通过」）。
  - `docs/superpowers/plans/current.json` 已登记本计划（`status: 进行中`，`next` 为数组）；旧 plan `2026-12-01-task8-agent-data-migration.md` 头部已标「已被取代（2026-12-04）」。
  - 两处 markdown 表格列数不一致已修（commit `4152f56b`）。
- 验证证据：见元信息表「验证基线」（单源）。
- 提交状态：已 commit（HEAD 见元信息表）。
- 工作树异常：无。

## 过程记录

- 议会评审账本：`.session/reviews/2026-12-03-222722-agent-card-prose-elimination/`（`progress.md` 先读尾部；`problems.md` 族级台账；`cards.md` 原始卡；`round-check.md` 轮间核对）
- 设计三段评审账本：`.session/reviews/2026-12-04-064716-agent-card-prose-elimination-design/`（`round-check.md` 先读尾部，含 testcase R1/R2 与 spec 第 3–6 轮；`delivery-audit.md` 交付审计 3 轮）
- 历史交接词：无

## 本次任务

开工 T0：写 `scripts/common/checks/prose-scan.mjs`（七码 + 退出码表 + `stripComments()`），并跑首次 `--report` 取基线；流程：T0 → T1 政策层结构化 → T2 `permissions`/`ban` → T3 `duty`/`conflict`（上游签字前置）→ T4 `must` → T5 收口 → T6 终验；起点：T0。

## 范围依据

- 要读：
  - `docs/superpowers/plans/2026-12-04-agent-card-prose-elimination.md` 的 T0（行 20–33）与全局约束（行 12–18）
  - `docs/superpowers/specs/2026-12-04-agent-card-prose-elimination-design.md` §11.2（行 176–201，扫描器契约与七码判据）、§6（行 69–78，基线→目标）、§9（行 107–120，A1–A13）
  - `docs/superpowers/specs/2026-12-04-agent-card-prose-elimination-testcase.md` §3.2（覆盖表）与 TC-001 / TC-002 / TC-006 / TC-009 / TC-011 / TC-014 / TC-015 / TC-020 / TC-021 / TC-040
  - `docs/prd/20261203221650-agent-card-prose-elimination.md` §5（S1–S5）、§6.4（门表）、§10（签字结论）
- 勿重做：
  - Task 8 的 Task 0 接线（`src/docgen/models/agents/render/sections.ts` 五段树分流已存在）
  - PRD / spec / testcase / plan 已签署，不再改判据
  - `boundary.kind` 仍在数据里，删除属 T5，不在 T0 做

## 开放问题

无。

## 既定约束（不要重新讨论、不要重新选型）

- `POLICY_PROSE` 不写死基线数字；基线 = T0 首次 `--report` 实测并记 `gate-record` —— 出处：spec §9 A13 / PRD §10 第 1 条。
- `SECTION_PROSE` 只扫五段（duty/must/conflict/permissions/ban），迁移前 `warn`、S5 切 `red`；用新写 `stripComments()`（保留字符串），**不复用** `stripNonCode` —— 出处：spec A10、§11.2。
- `TEXT_OPS` 冻结 8 个 id；运行时派生集合 ≠ 冻结清单 → 记为一条 `TEXT_PASSTHROUGH`（`detail: TEXT_OPS_DRIFT`）—— 出处：spec A11。
- 判据失能（0 产物 / 0 句 / 0 树对象 / `TEXT_OPS` 空）一律退出 1，`--report` 也不例外 —— 出处：spec A8。
- `--facts` 整份替换、不深合并；缺任一顶层键退出 2，空子树合法 —— 出处：spec A12。
- 每批一个 commit；`payload` 用 `npm run agents:baseline:update -- --seat <席>`，禁止 `--all` —— 出处：plan 全局约束（行 15–16）。
- 19 份哈希 = 18 agent + 1 rule，`Get-ChildItem output/agents,output/rules` —— 出处：plan 全局约束。
- A2（`accepts` 只对 judge 强制）仍待用户裁决；裁决前 TC-020/021 的 text 分支记「待裁决」，不计通过 —— 出处：spec A2。

## 遗留裁决与留观项

- S-05～S-14 的 P1/P2 未在 spec 第 3/4 轮复核范围内 —— 来源：`testcase` §11.1 表；收敛时机：T1 开工后按需逐条处置。
- `_shared.json` 的 `sectionTitles` 缺五段标题键（职责 / 一定会 / 冲突裁决 / 权限 / 禁止事项）—— 来源：testcase S-20 余项①；收敛时机：T1/T2 迁移前的零 diff 批。
- `must` 段 4 处句面字面量无承接算子（`mustTiming` / `landingNote` 为 noun-only，不在 8 个 `TEXT_OPS` 内）—— 来源：S-20 余项②；收敛时机：T4 前定归属。
- 夹具用例必须给全 6 键 `--facts`（否则按 A12 判非法）—— 来源：S-19；收敛时机：写 T0 单测时。

## 开工前先做

1. `git status --short`（应无输出）+ `git log --oneline -1`（应为 `4152f56b`）；重跑 `npm run typecheck` 与 `npm run check`（末行应「check 全部通过」）。
2. 读 `docs/superpowers/plans/2026-12-04-agent-card-prose-elimination.md` 行 12–33（全局约束 + T0）。
3. 读 `docs/superpowers/specs/2026-12-04-agent-card-prose-elimination-design.md` 行 176–201（七码判据与退出码表）。
4. 读 `docs/superpowers/specs/2026-12-04-agent-card-prose-elimination-testcase.md` 的 TC-001、TC-040、TC-009、TC-011、TC-014、TC-015（本批必须能过的 6 条）。
5. 建台账目录 `docs/devworkflows/20261204064716-agent-card-prose-elimination/`，写 `gate-record.md` 首行任务名；随后写 `prose-scan.mjs` 并跑 `--report` 记首次基线。

## 开场话术

读 `docs/handoffs/2026-12-04-prose-scan-t0.md`，按交接词继续：开工 T0（prose-scan 七码扫描器 + 首次基线）。
