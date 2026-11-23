# 代码审查记录：rule-eval 产物去轮次层（失败分支）

> 日期：2026-11-23｜范围：`scripts/rule-clean.mjs`、`scripts/rule-run.mjs`｜方式：只读代码审查（spec §2 非目标 5 / §9-A7：不提供故障注入钩子）

## 审查项

| # | 项 | 结论 | 证据 |
|---|---|---|---|
| 1 | 清理中途失败：输出已删项与失败项，删除旧标记，退出 1 | 通过 | [rule-clean.mjs:178-182](file:///d:/Seed/retro-skills/scripts/rule-clean.mjs#L178-L182)「`if (failed.length) {`」「`已删：`」「`删除失败：`」「`rmSync(markerFile, { force: true })`」；随后 `process.exitCode = 1` |
| 2 | 迁移中断：删除已创建副本，源与 manifest 保持迁移前布局 | 通过 | [rule-run.mjs:691-693](file:///d:/Seed/retro-skills/scripts/rule-run.mjs#L691-L693)「`for (const p of created) {`」「`unlinkSync(p)`」；manifest 写入在删源之前（[rule-run.mjs:684](file:///d:/Seed/retro-skills/scripts/rule-run.mjs#L684)），runId 校验失败时在删源前抛出（[rule-run.mjs:682](file:///d:/Seed/retro-skills/scripts/rule-run.mjs#L682)） |
| 3 | 无故障注入后门 | 通过 | 命令 `node scripts/search.mjs 'RULE_CLEAN_FAIL_AFTER|RULE_MIGRATE_FAIL_AFTER' --regex --include 'scripts/*.mjs'` → `hits=0 files=0` |

## 结论

- 三项均通过；TC-CLN-13 / TC-MIG-15 的验收债按 spec A7 由本审查覆盖，不新增测试钩子。
- 已知限制：迁移在「manifest 已写、删源半途失败」时无法完全回滚；已删除项由调用方用 git 恢复。该限制与 spec §6.4「中断 → 删除已创建副本」的尽力回滚口径一致。
