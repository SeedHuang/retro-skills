# Session 交接：retro-skills → 实现 rule-eval 计时与守卫（2026-11-24）

## 元信息

| 键 | 值 |
|---|---|
| 交接时间 | 2026-11-24 11:14（Asia/Shanghai） |
| 项目根 | d:\Seed\retro-skills |
| HEAD | 7782e173af05d8f8e5ac209453fced5df0bb482e；工作树：96 个已跟踪文件被修改（评测产物重建）+ 6 项未跟踪（PRD、报告目录、审计目录、plan、spec、testcase） |
| 验证基线 | typecheck 无独立环节 + build 无独立环节 + unit 561/561 + e2e 无（11:14 实跑，Node v24.22.2，duration 4.5s） |
| 继任自 | 无（本任务首份 handoff） |
| 状态 | 可直开工（有 2 个开放问题，见下） |

## 项目定位

d:\Seed\retro-skills —— 规则 / 技能 / agent 的建模、四维评测与评审工具链（Node ESM CLI + docs 账本）。

## 现状

- 已完成：
  - `evidence-before-conclusion` 四维评测完成（PASS），报告在 `docs/reports/evaluation/rule/20261123200317-evidence-before-conclusion-four-dim/`。
  - 返工与计时缺失的根因已定位：elements/flags 双通道、clean 无标记即清空、派发不打开始时间。
  - PRD 已定稿：`docs/prd/20261123202000-rule-eval-elements-only-and-clean-guard.md`（§4 改派发与 clean，§5 标记前移，§6 打点）。
  - spec / testcase / plan 已产出并通过 2 轮互审（58 例，AC1–AC17 全覆盖）。
  - 交付审计经 10 轮复审，P0 9 条、P1 19 条全部清零；审计文件在 `docs/reports/review/2026-11-23-rule-eval-timing-guards/delivery-audit.md`。
- 验证证据：见元信息表『验证基线』（单源）。
- 提交状态：**未提交**；未提交项由用户自行决定是否 commit，下个 session 不得自行 commit。
- 工作树异常：`git status --short` 显示 96 个 `M`（understanding / execution 的 runs、submissions、replays、manifest、round-meta、rule-hash、results 快照，均为本轮重放重建的证据）与 6 个 `??`（PRD、评测报告目录、审计目录、plan、spec、testcase）。

## 过程记录

- docs/reports/review/2026-11-23-rule-eval-timing-guards/delivery-audit.md（先读 §1 复审摘要与 §8 P2 清单）
- docs/prd/20261123202000-rule-eval-elements-only-and-clean-guard.md（§4、§5、§6、§10、§11）
- docs/superpowers/specs/2026-11-23-rule-eval-timing-guards-design.md（§4.1 退出码、§5 状态与守卫、§7 AC1–AC17、§10 假设、§11 评审结论）
- docs/superpowers/specs/2026-11-23-rule-eval-timing-guards-design-testcase.md（§A.8 活动轮夹具、§8.1 AC 映射、§11 验收债）
- docs/superpowers/plans/2026-11-23-rule-eval-timing-guards.md（Task 1–13，含 Files / Interfaces / Steps）
- 历史交接词：无（本任务首份）

## 本次任务

按 plan 实现 rule-eval 计时与守卫（elements 唯一、clean 无标记不删、整轮与单项开始时间打点）；流程：spec → testcase → 互审 2 轮 → plan → 审计 10 轮（已闭环）；起点：S1-a（Task 1–3）。

## 范围依据

- 要读：
  - `docs/superpowers/plans/2026-11-23-rule-eval-timing-guards.md` Task 1–3（elements / clean / timing+deviations 库），再读 Task 4–7（执行度、复述、理解度、整轮 init/finish）。
  - `docs/superpowers/specs/2026-11-23-rule-eval-timing-guards-design.md` §4.1（退出码与时间优先级）、§5.3（守卫矩阵）、§7（AC1–AC17）。
  - `docs/superpowers/specs/2026-11-23-rule-eval-timing-guards-design-testcase.md` §A.8（预置活动轮）与 §8.1（AC→用例映射）。
  - `docs/reports/review/2026-11-23-rule-eval-timing-guards/delivery-audit.md` §8 的 P2-25（模板 `{{perfRows}}`）、P2-27（删除旧 replaceAll 片段）、P2-30（`--out` 与 reportDir 语义）。
- 勿重做：spec、testcase、plan、audit 已定稿，不要重写或重新评审；PRD 口径已定，不要再改「elements 唯一 / clean 无标记不删 / 打点必填」三项；`rules/` 正文与评分口径不动。

## 开放问题

1. **开工第一问**：当前未提交的评测产物（96 个 M）与 6 项新文档是否先整批 commit 形成干净基线？推断：先 commit（依据 `git status --short` 显示这些产物由本轮重放重建，且报告与审计引用它们；不提交会让后续 TDD 的 diff 混入大量数据文件）。请用户确认或纠正。
2. 实现是否严格按 plan 的 Task 顺序（S1-a 先做 Task 1–3）？推断：是（依据 plan §11.1 与 audit 结论「P0/P1 清零、按 §4 处理 P2」）；请用户确认。

## 既定约束（不要重新讨论、不要重新选型）

- 派发只保留 elements，传 `--mode flags` 直接 exit 2 —— spec §2.1 + AC2。
- clean 无标记只写标记、不删证据；清空只走 `--all` 或 `--force`；两者同用 exit 2 —— spec §5.3 + AC7/AC8。
- 三类记录缺开始时间一律 exit 2，不写 submissions、不计 attempt —— spec §4.1 + AC3。
- 退出码 0 成功 / 1 机检或要素不合规 / 2 前置或参数错误 —— spec §4.1。
- 报告目录名用 `stamp(startedAt)`（本地时区）—— spec §4.2。
- clean 属开工动作，收尾不跑 clean；标记在 `--init` 写入 —— PRD §5 + spec §2.1。
- 只改 `scripts/` 与 `skills/rule-eval/SKILL.md`；不改评分口径、报告结构、产物目录布局 —— spec §2.2。

## 遗留裁决与留观项

- P2-25 模板 `{{perfRows}}` 占位需在 `skills/rule-eval/assets/report-template.md` 落地 —— 来源：audit §8 P2-25；收敛时机：S1-a 的 Task 7。
- P2-27 删除旧 `renderReport + writeFileSync` 直连片段，避免两套生成逻辑 —— 来源：audit §8 P2-27；收敛时机：Task 7。
- P2-30 `--out` 与 `eval-run.reportDir` 的优先级语义 —— 来源：audit §8 P2-30；收敛时机：Task 7 完成后。
- 验收债 B4–B13、B15（聚合口径、去重上限、文案、`--force` 是否连带删 timing 等）—— 来源：spec §11；收敛时机：实现中若与 testcase 判据冲突，以 testcase 为准并登记。

## 开工前先做

1. `git status --short` 确认工作树；再跑 `$files = Get-ChildItem scripts -Recurse -Filter *.test.mjs | ForEach-Object { $_.FullName }; node --test $files`，预期 561/561、0 fail。
2. 读 `docs/superpowers/plans/2026-11-23-rule-eval-timing-guards.md` Task 1–3，确认要改的文件与接口签名。
3. 读 spec §4.1 与 §5.3，抄下退出码与守卫矩阵，作为测试断言来源。
4. 读 testcase §A.8 与 §8.1，确认夹具「预置活动轮」与 AC→用例映射。
5. 按 Task 1 先写失败测试，再改实现；每个 Task 末尾跑对应测试文件。

## 开场话术

读 docs/handoffs/2026-11-24-rule-eval-timing-guards-impl.md，按交接词继续：按 plan 实现 rule-eval 计时与守卫（从 S1-a 起）。注意：先处理开工第一问（未提交产物是否先 commit）。
