# docs/devworkflows/：历史出口签字账（仅原始凭证）

本目录下各任务目录的 `gate-record.md` 是 dev-workflow 流程时期的出口签字账原件。

**状态（2026-12-08 起）**：

- 不再受 ⑧ 出口签字账检查约束：`dev-workflow` 技能已整体归档到仓外 `D:\Seed\bak_markdown\skills\dev-workflow`，其 `check-gate-record` / `check-current-plans` 等检查脚本已从本仓删除（`scripts/dev-workflow/` 目录不再存在），`npm run check` 不再校验这些文件。
- 但 `check-baseline-note`（`scripts/common/checks/check-baseline-note.mjs`）仍会把本目录下所有 `gate-record.md` 当作「基线变更说明」的载体：`_baseline.json` 相对 HEAD 变更时，只要任一 `gate-record.md` 里提到该 id 即算有说明。
- 因此这些文件**只作原始凭证**保留：不改写、不补签、不当作当前流程的判据来源；新任务的出口记录走 `light-review-panel` 的账本（`.session/reviews/<YYYY-MM-DD>-panel-<slug>/`）。
