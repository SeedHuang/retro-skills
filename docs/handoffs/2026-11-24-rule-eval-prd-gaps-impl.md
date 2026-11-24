# Session 交接：retro-skills → rule-eval PRD 缺口实现（2026-11-24）

## 元信息

| 键 | 值 |
|---|---|
| 交接时间 | 2026-11-24 22:06（Asia/Shanghai） |
| 项目根 | `d:\Seed\retro-skills` |
| HEAD | `63e421f`（feat: 实现严格轮机制，禁止回退旧批次打点文件）；工作树：4 个未跟踪目录/文件（`docs/superpowers/specs/2026-11-24-rule-eval-prd-gaps-design.md`、`…-design-testcase.md`、`docs/superpowers/plans/2026-11-24-rule-eval-prd-gaps.md`、`docs/superpowers/reviews/2026-11-24-rule-eval-prd-gaps/`），由用户决定何时 commit |
| 验证基线 | typecheck 无（Node 项目无独立 typecheck）+ build 无（无 build 步骤）+ unit 1369/1369 pass（2 skip，`node --test`，22:06 实跑）+ e2e 无（仓内无 e2e 套件） |
| 继任自 | `docs/handoffs/2026-11-24-rule-eval-timing-guards-impl.md` |
| 状态 | 可直开工；1 个开工第一问（提交策略，见"开放问题"） |

## 项目定位

`d:\Seed\retro-skills` —— 规则/agent 技能与评测工具的单一仓库；本轮要补的是 `rule-eval` 评测流程的 PRD 未完成机器项。

## 现状

- 已完成：上一轮 S1–S5（4 槽账本、会话区间计时、sessionId 三份互异、预算门、报告独立性/分段）已落代码并通过全仓测试；随后按 TRAE-code-review 修完全部问题并提交到 HEAD `63e421f`。
- 已完成：本轮只产出三份文档（spec / testcase / plan）与审计表，均未提交：
  - `docs/superpowers/specs/2026-11-24-rule-eval-prd-gaps-design.md`
  - `docs/superpowers/specs/2026-11-24-rule-eval-prd-gaps-design-testcase.md`（98 条：正 39 / 负 27 / 边界 32）
  - `docs/superpowers/plans/2026-11-24-rule-eval-prd-gaps.md`（Task 1–8）
  - `docs/superpowers/reviews/2026-11-24-rule-eval-prd-gaps/delivery-audit.md`（第 7 次复审通过，P0=0、P1=0、P2 记录 10 条）
- 验证证据：见元信息表"验证基线"（单源）。
- 提交状态：未提交项由用户自行 commit；本轮未 commit、未 push。
- 工作树异常：无（除上述 4 个未跟踪路径外，`git status --short` 无其他输出）。

## 过程记录

- 审计与复审全量记录：`docs/superpowers/reviews/2026-11-24-rule-eval-prd-gaps/delivery-audit.md`（先读文末"复审（第 7 次）"与 P2 表）。
- 上一轮实现账本：`.superpowers/sdd/2026-11-24-rule-eval-session-orchestration/progress.md`（先读尾部；含 S1–S5 裁决与 deferred minors）。
- 需求原文：`docs/prd/20261124141524-rule-eval-process-autonomy.md`（G0/G0.5、R1–R8、验收 1–11）。
- 历史交接词：`docs/handoffs/2026-11-24-rule-eval-timing-guards-impl.md` → 本文件。

## 本次任务

实现 rule-eval PRD 缺口补齐计划：G0/G0.5 模型门、`--reopen`、生成器指纹、SLOW/段≤轮、旧计时键迁移、预算默认 50；流程：spec → testcase → plan → audit（均已闭环）→ **实现 Task 1–8**；起点：plan Task 1。

## 范围依据

- 要读：
  - `docs/superpowers/plans/2026-11-24-rule-eval-prd-gaps.md`：File Structure、Task 1–8 全文、Testcase → Plan 落点映射、Acceptance Mapping。
  - `docs/superpowers/specs/2026-11-24-rule-eval-prd-gaps-design.md`：§4.2（数据形态/固定文本）、§4.3（指纹三文件）、§5.1（modelGate 四值）、§5.3（SLOW/钳制）、§5.4（预算默认 50）、§5.5（reopen 指纹前置校验）、§5.6（G0.5 分流）、§6（失败面）、§7（AC1–AC13）。
  - `docs/superpowers/specs/2026-11-24-rule-eval-prd-gaps-design-testcase.md`：§3 覆盖表、§7 逐条用例、§8 给开发建议（D01–D16 已关）、§9 计数。
  - 代码落点：`scripts/rule-report.mjs`（`initRun`/`finishRun`/`budgetGate`/`resolveReportDir`/`segmentSpans`/`parseArgs`）、`scripts/rule-clean.mjs`（`writeMarker`/`clearForRuleChange`）、`scripts/rule-eval-status.mjs`（`parseArgs`/`toRuleOut`）、`scripts/rule-exec.mjs`（`main` 白名单/`recordExecReplay`）。
- 勿重做：S1–S5 已实现且已测——`scripts/lib/timing.mjs`、`scripts/lib/slots.mjs`、`scripts/lib/session.mjs`、`scripts/rule-run.mjs`/`rule-exec.mjs` 的 sessionId 与 stability 数组、`scripts/rule-report.mjs` 的独立性/预算/分段主体。只在 plan 明确要求处增量修改。

## 开放问题

1. **开工第一问：提交策略**——plan 每个 Task 的 Step 5 写"经用户确认后提交"，但上一轮用户已同意"逐任务本地 commit、不 push"。推断：延续上一轮，逐任务本地 commit、不 push；请用户确认或纠正。
2. **三类非目标是否另开**：R4 重复打点告警、5.4.4 超时/重派/预算联动、验收 11 调度可复现性——spec §2.2 已列为非目标。推断：本轮不纳入，若要做另开范围；请用户确认或纠正。

## 既定约束（不要重新讨论、不要重新选型）

- 预算：新轮/重开轮默认 `limit=50`；`--no-budget` 关闭；零用量不阻断 finish；`spent >= limit` → `BUDGET_EXCEEDED` exit 2 —— spec §5.4 / 用户 2026-11-24 拍板。
- 生成器指纹固定三项：`tools/docgen/builders/cli.mjs`、`scripts/rule-questions.mjs`、`scripts/rule-baseline.mjs`；按 `--root` 解析；算法见 spec §4.2 —— spec §4.3。
- `--reopen` 开轮前必须做指纹前置校验；正文/指纹变 → exit 2，提示 clean → `rules:apply` → 重签 → 再 reopen —— spec §5.5 / §5.6。
- SLOW：`roundMs >= 600000`（peak≥4 或无法计算）或 `>= 780000`（peak≤3）→ `INCOMPLETE（SLOW）`；peak≤3 且 roundMs 已知一律标「3 并发，10–13 min」—— spec §5.3。
- 段 ≤ 轮：区间按轮窗口钳制；钳制后仍越界 → `timing-inconsistent` + INCOMPLETE —— spec §5.3。
- 旧数据（无 `generatorSha256`、无 `budget.json`）不因新门失败 —— spec §6 / AC10。
- 不改判分口径、答案键、五项执行度定义；不实现 R4 / 5.4.4 / 验收 11 —— spec §2.2。
- 流程纪律：TDD；每 Task 独立测试；不 push；提交前经用户确认 —— plan Global Constraints。

## 遗留裁决与留观项

- 审计 P2 共 10 条（P2-3 已关闭；其余记录不阻塞）——来源：`docs/superpowers/reviews/2026-11-24-rule-eval-prd-gaps/delivery-audit.md` P2 表；收敛时机：实现触碰对应文件时顺手处理，不阻塞开工。
- 上一轮 SDD deferred minors（`safe` 的 `:`→`_` 撞名、锁 mtime 活锁窗口、`run.json` 损坏时 abandon 半态、M1/M6 等）——来源：`.superpowers/sdd/2026-11-24-rule-eval-session-orchestration/progress.md` 尾部；收敛时机：本轮 Task 1（safe）与 Task 4（abandon/reopen）触碰时复核。

## 开工前先做

1. 跑 `git status --short` 确认只有 4 个未跟踪文档路径；再跑 `node --test` 复核基线应为 `tests 1371 / pass 1369 / fail 0 / skipped 2`。
2. 读 `docs/superpowers/plans/2026-11-24-rule-eval-prd-gaps.md` 的 File Structure 与 Task 1（生成器指纹库），按 Step 1–5 做 TDD。
3. 读 `docs/superpowers/specs/2026-11-24-rule-eval-prd-gaps-design.md` §4.2/§4.3，确认指纹算法与固定文本后再写测试。
4. 读 `scripts/rule-report.mjs` 的 `initRun`/`finishRun`/`budgetGate` 与 `scripts/rule-clean.mjs` 的 `writeMarker`，确认 Task 3 的插入点。
5. 就"逐任务本地 commit、不 push"与"三类非目标不纳入"向用户确认（开工第一问）。

## 开场话术

读 `docs/handoffs/2026-11-24-rule-eval-prd-gaps-impl.md`，按交接词继续：实现 rule-eval PRD 缺口补齐计划（Task 1–8）。注意：先处理开工第一问（提交策略与三类非目标）。
