# gate-record：可判层落地（core-rollout）

> plan = `docs/superpowers/plans/2026-12-08-core-rollout.md`
> spec = `docs/superpowers/specs/2026-12-08-core-rollout-design.md`
> testcase = `docs/superpowers/specs/2026-12-08-core-rollout-design-testcase.md`
> PRD = `docs/prd/20261208171501-core-rollout/index.md`

| 批次 | 结论 | 证据 | 执行 | 审计 | 状态 |
|---|---|---|---|---|---|
| ① 前置 | PRD 已定稿、Q-1…Q-13 全裁、待裁 0 | `docs/prd/20261208171501-core-rollout/index.md:3` 原文 `> **状态**：已定稿`；`index.md:302`–`index.md:314` §7「已裁」表 13 行 = Q-1…Q-13（Q-10 标「并入 Q-4」，其余标「已裁 <日期>（用户）」）；`index.md:347` 原文 `本节无待用户裁定项；待裁项见 §0（当前 0 条）。` | 主 agent | 用户 | 过 |
| B0 契约 + 词表 | 待回填 | `check-contracts --carrier agent --report` → `CONTRACT_MISSING : 0`；`check-vocab --carrier agent` → 两码 `0` | 主 agent | 审计 | 未到（Task 14 回填） |
| B0b `speaker` 退役 | 待回填 | V-22 五条命令 + `rg -l "'speaker'" src` 白名单外命中 `0` | 主 agent | 审计 | 未到（Task 14 回填） |
| B1 六检查器 | 待回填 | 四红齐（`negative.md`）+ `seats_scanned` 字段 | 主 agent | 审计 | 未到（Task 14 回填） |
| B2 零 diff 迁移 | 待回填 | `b2-sha256.txt` 差异 `0 / 14 席` + V-12b 六组计数 | 主 agent | 审计 | 未到（Task 14 回填） |
| B3 债 4 | 待回填 | `CONTENT_IN_CODE : 0` + `b3-sha256.txt` 差异 `0 / 14 席`（该句在 evidence-reader 产物出现 2 次：`description:` 与 `触发：`，前后不变） | 主 agent | 审计 | 未到（Task 14 回填） |
| B3b `doGap` | 待回填 | `"doGap"` 命中 `0` + `b3b-sha256.txt` 差异 `3 / 14 席` + `b3b-worddiff.txt` 每席 `delta L3 -1 / L10 -1` | 主 agent | 审计 | 未到（Task 14 回填） |
| B3c 重复 `scope` | 待回填 | 该席 `"scope"` 命中 `0` + 卡面无「取证取证」 | 主 agent | 审计 | 未到（Task 14 回填） |
| B3d 去后缀 | 待回填 | `11 0` + `b3d-worddiff.txt` 差异席 `11` | 主 agent | 审计 | 未到（Task 14 回填） |
| B4 rule | 待回填 | `output/rules` `5` 份 + 框架句各 `≤1` | 主 agent | 审计 | 未到（Task 14 回填） |
| B5 skill | 待回填 | `SKILL_REF_BROKEN : 0` + `scs check skills` exit 0 | 主 agent | 审计 | 未到（Task 14 回填） |
| V-8 端到端 | 待回填 | `v8-reading.md` 两行去前缀逐字相等 + 冷读 `8/8` | 评审席 | 审计 | 未到（Task 14 回填） |
| V-9 换人复跑 | 待回填 | `v9-seat.md` 五条判定 + 四门 G1–G4b 全过 | 主 agent | 审计 | 未到（Task 14 回填） |
| V-10 指标 | 待回填 | `metrics.md` 七项有值 + 误报数一行 | 主 agent | 审计 | 未到（Task 14 回填） |
| 收口 | 待回填 | `npm run check` exit 0；附录 A `missing 0 dangling 0` | 主 agent | 审计 | 未到（Task 14 回填） |
