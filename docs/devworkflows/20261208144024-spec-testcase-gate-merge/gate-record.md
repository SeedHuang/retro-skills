# gate-record：spec-testcase-gate 并入 designing-testcase-first

> plan = `docs/superpowers/plans/2026-12-08-spec-testcase-gate-merge.md`
> spec = `docs/superpowers/specs/2026-12-08-spec-testcase-gate-merge-design.md`
> testcase = `docs/superpowers/specs/2026-12-08-spec-testcase-gate-merge-design-testcase.md`
> PRD = `docs/prd/20261208144024-spec-testcase-gate-merge/index.md`

| 段 | 出口判据（逐条） | 核了什么（命令输出首行 或 path:line） | 申报人 | 签字人 | 结论 |
|---|---|---|---|---|---|
| ① | PRD 已定稿：Q-1 至 Q-4 全裁、待裁 0 | `docs/prd/20261208144024-spec-testcase-gate-merge/index.md:3` 原文 `> **状态**：已定稿`；§0 四行均为「已裁」 | 主 agent | 用户 | 过 |
| ② | spec + testcase 已送审并通过 | `.session/reviews/2026-12-08-panel-spec-gate-merge/submission.md` 三方签字三行齐 | 主 agent | 审计 | 过 |
| ③ | plan 门：TC 全集 − 附录 A 认领 = ∅ | 附录 A 41 行；`missing 0`（Task 4 复跑） | 主 agent | 审计 | 未到（Task 4 回填） |
| ④ | 交付审计：V-1 至 V-13 全过、`npm run check` 绿 | `docs/reports/2026-12-08-spec-testcase-gate-merge/acceptance.md` 十三条全过 | 主 agent | 审计 | 未到（Task 4 回填） |
| ⑤ | 交付签字：历史件与冻结件 0 diff、登记面 16→15 | `git status --porcelain -- docs/testRefFiles data/docgen/models/rules/jsons/evidence-before-conclusion/eval/answers.json` 空输出；manifest `15 false` | 主 agent | 用户 | 未到（Task 4 回填） |
