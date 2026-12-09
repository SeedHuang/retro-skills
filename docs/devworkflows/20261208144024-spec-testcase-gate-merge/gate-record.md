# gate-record：spec-testcase-gate 并入 designing-testcase-first

> plan = `docs/superpowers/plans/2026-12-08-spec-testcase-gate-merge.md`
> spec = `docs/superpowers/specs/2026-12-08-spec-testcase-gate-merge-design.md`
> testcase = `docs/superpowers/specs/2026-12-08-spec-testcase-gate-merge-design-testcase.md`
> PRD = `docs/prd/20261208144024-spec-testcase-gate-merge/index.md`

| 段 | 出口判据（逐条） | 核了什么（命令输出首行 或 path:line） | 申报人 | 签字人 | 结论 |
|---|---|---|---|---|---|
| ① | PRD 已定稿：Q-1 至 Q-4 全裁、待裁 0 | `docs/prd/20261208144024-spec-testcase-gate-merge/index.md:3` 原文 `> **状态**：已定稿`；§0 四行均为「已裁」 | 主 agent | 用户 | 过 |
| ② | spec + testcase 已送审并通过 | `.session/reviews/2026-12-08-panel-spec-gate-merge/submission.md` 三方签字三行齐 | 主 agent | 审计 | 过 |
| ③ | plan 门：TC 全集 − 附录 A 认领 = ∅ | 附录 A 41 行；`node -e`（plan Task 4 Step 5 逐字命令）输出首行 `cases 41 mapped 41 missing 0` | 主 agent | 审计 | 过 |
| ④ | 交付审计：V-1 至 V-13 全过、`npm run check` 绿 | `npm run check` 末行 `check 全部通过`；`docs/reports/acceptance/20261208155822-spec-testcase-gate-merge/acceptance.md:15-27` 十三条结果列逐条命中期望值，`:55` 原文 `对表结果：TC 41 条、S 17 行、差集 0` | 主 agent | 审计 | 过 |
| ⑤ | 交付签字：历史件与冻结件 0 diff、登记面 16→15 | `git status --porcelain -- docs/testRefFiles data/docgen/models/rules/jsons/evidence-before-conclusion/eval/answers.json` 空输出 → tracked 工作树 0 diff；`node -e "const m=require('./skilldependencies/manifest.json');console.log(m.skills.length, m.skills.includes('spec-testcase-gate'))"` 输出首行 `15 false` | 主 agent | 用户 | 过（用户签字 2026-12-08；tracked 0 diff；manifest 15 false） |
