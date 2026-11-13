# PRD 评审 · reviewer-audit（第 1 轮）

- 对象：`docs/prd/20261113195604-rule-agent-shared-infra.md` v0.1
- 角色：reviewer-audit（过程与证据审计）
- 结论：**需先修**（2 P0 / 5 P1）

## P0（阻断）

| # | 问题 | 证据 |
|---|---|---|
| A1 | 技改扩围：F3/F4 判据与上一轮不同（rule 首次获得 `_baseline.json`、CLI 增 `--kind skill`），ID 同 ≠ 功能同，按例外二不能直接免议会 | 本轮 PRD `:45-46`；旧 PRD `:41-42`；`skills/dev-workflow/SKILL.md:55` |
| A2 | ② 要件缺：例外二要求 sdet + 审计结论落 `docs/reports/<批次>/` 并在账内记 `path:line`；PRD 仅写「同批附」，且仓库无对应批次目录 | 本轮 PRD `:4`；`skills/dev-workflow/SKILL.md:55` |

## P1（应修）

| # | 问题 | 证据 |
|---|---|---|
| A3 | §10 锚点抽查 5 条：2 错 1 偏 —— `build.mjs:1-10` 仅头/import（编排在 25-60）；`update-baseline.mjs:2-27` 无生成逻辑（在 30-53）；`source.mjs:15-51` 起点偏 2 行（`SEAT_ORDER` 起 13）；`schema.mjs:20-56`、`check-criteria-engine.ts:52/132` 属实 | 本轮 PRD `:171-181` |
| A4 | A5「红点不新增」无改造前冻结基线，③ 不可复算 | 本轮 PRD `:130`；旧 PRD `:81-89` |
| A5 | §6 中 sdet 同格兼 testcase 申报与 ④ 定性，未写 ④ 行申报人，存自签风险 | 本轮 PRD `:139`；`references/gate-record-template.md:24` |
| A6 | §8 漏 scs 跨仓发布/版本与顺序：`npm run check` 依赖全局 scs，未更新即 M3 红；投影换落点未同步 `package.json:12`、`check-all.mjs:549` 两个消费者 | 本轮 PRD `:158-159`；`check-all.mjs:549-552` |
| A7 | §7 M3 出口「扩展点测试通过」在 §5 无对应判据 | 本轮 PRD `:150` vs `:124-132` |

## 第 2 轮复核（v0.2）

- 未闭合项：无。A1 §2 `:45-50` 已收窄 F3（skill 不开 CLI kind）并声明超界退回 ①；A2 `sdet.md` / `audit.md` 在位且头部 `:4` 引用；A3 三锚 `source.mjs:13-51`、`build.mjs:25-60`、`update-baseline.mjs:30-53` 属实；A4 §5 `:136/:144` 已定冻结；A5 §6 `:151-158` 申报 ∩ 签字为空；A6 §8 `:175-177` 补 scs 顺序与两消费者；A7 §5 `:147` / §7 `:167` 对应。
- 结论：**可进 spec**。
- 复核：reviewer-audit｜2026-11-13

## 第 3–5 轮（v0.3 → v0.4）

| 轮 | 结论 | 要点 |
|---|---|---|
| 3 | 仍需修 | §8「≥原强度」不成立：A2–A5 漏 criteria-engine 的预算/结构/共享片段闸（`check-criteria-engine.ts:78-86`、`:182-194`、`:223-234`）；A4/A5 取数命令未写；`assertion-quality/SKILL.md:60` 仍引用退役命令 |
| 4 | 仍需修 | §8 `:201` 称五类闸对应 A2–A5+A9+A10，但 `:218-220`（registered 投影字节漂移）未被覆盖，应补 A7 |
| 5 | **可进 spec** | §8 `:201` 已映射 A7；A7 `:166` 补 registered 投影漂移（`RuleProjectionDrift`）；A9/A10 范围与 criteria-engine 默认一致 |

- 终核：reviewer-audit｜2026-11-13

## 第 6 轮（M4 收口方式增量）

- 结论：**可**（调用点清单补齐 6 类；M4 正则 `builders[\\/]rules[\\/]...` 兼容正/反斜杠；扫描范围含 `skills`）。
- 复核：reviewer-audit｜2026-11-13
