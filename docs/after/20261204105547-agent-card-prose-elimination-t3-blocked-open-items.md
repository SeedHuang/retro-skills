# T3 停工：上游 PRD §11 第 1/2/3 条未签（未决清单）

> 任务：agent 卡「0 散文」收口（plan `docs/superpowers/plans/2026-12-04-agent-card-prose-elimination.md`）
> 台账：`docs/devworkflows/20261204064716-agent-card-prose-elimination/gate-record.md`
> 处置依据：plan T3 Step 0「逐条，缺一停工」——三条签字行任一缺 → 停工并写本文件。
> 日期：2026-12-04 10:55（Asia/Shanghai）

## 1 结论

**T3（`duty` / `conflict` 迁移）不得开工，已停工。** T4 依赖 T3，一并在本文件挂起。

## 2 判据与取证（逐条）

| # | 判据（plan Step 0 原文） | 命令 | 实测 |
|---|---|---|---|
| 1 | `rg "§11 第 1" <gate-record>` 命中 | `rg -n "§11 第 1" docs/devworkflows/20261204064716-agent-card-prose-elimination/gate-record.md` | 无输出（exit 1） |
| 2 | `rg "§11 第 2" <gate-record>` 命中 | `rg -n "§11 第 2" …/gate-record.md` | 无输出（exit 1） |
| 3 | `rg "§11 第 3" <gate-record>` 命中 | `rg -n "§11 第 3" …/gate-record.md` | 无输出（exit 1） |
| 4 | 上游签字状态 | `rg -n "签字状态" docs/prd/20261203162000-agent-trigger-capability-model.md` | `:490` 原文 `第 6、7 条已签字（2026-12-03）…第 1–5 条待签，正文暂按现写法。` |
| 5 | TC-044：`"dimension":` 键形态 = 11 席 | `node tmp/check-dim.mjs`（逐文件计数 `"dimension":` 与 `"perspective"`） | `dimension=0 files=0 perspective=22`（两项均不符：11→0、0→22） |

## 3 待签条目（上游 PRD §11）

| 条 | 问题 | 建议 | T3 为何被卡 |
|---|---|---|---|
| 第 1 条 | `for`（为谁）是否独立 | 新增独立 `for`；`objects` 迁为 `for`；`object` 单独放「对什么」 | `duty` 目标形状依赖「为谁 / 对什么」两槽；未签则 `capabilityAction` 六槽口径未定 |
| 第 2 条 | `capabilities[]` 是否替换 `duty.action` | 替换、分两版（v1 并存 + fallback 告警，v2 删除） | T3 的 `duty` 三句要按 `capabilities[]` 六槽出句；替换节奏未签即返工风险 |
| 第 3 条 | `keywords` 是否必要 | 暂不新增字段；召回词由 `capabilities` 派生 | 与 §6.1/§6.8 的 `capabilities` 形状同批，需一并定稿 |

另：§11 第 7 条（`perspective` → `dimension` 改名）虽已签（上游 PRD:490「第 6、7 条已签字」），但**落地未做**：`dimension=` 键形态 0 席、`perspective` 22 处仍在。TC-044 依赖该落地，故 T3 即便拿到 1/2/3 条签字，仍需先完成 P4 改名。

## 4 复工条件（全部满足才解除停工）

1. `gate-record` 出现三条逐条签字行（TC-042 口径：`§11-1 已签 <日期>` / `§11-2 已签 <日期>` / `§11-3 已签 <日期>`，一条一行，不得合并成「§11 已签」）。
2. 上游 PRD §11 第 1/2/3 条正文按签字同步（现为「正文暂按现写法」）。
3. `"dimension":` 键形态 11 席、`perspective` 归零（TC-044 ①③）——若第 7 条落地不在本任务范围，需在上游另立批并写明完成时点。

## 5 影响面

| 项 | 影响 |
|---|---|
| T1 / T2 | 不受影响（已完成，`POLICY_PROSE=4`、`permissions`/`ban` legacy 0） |
| T3（`duty`/`conflict`） | 停工 |
| T4（`must`） | 停工（plan `Depends: T3`） |
| T5（切红 + 删 `boundary.kind` + 死树） | 停工（`Depends: T4`） |
| T6（终验与回滚演练） | 停工 |

> 已交付部分不回退：T1/T2 的产物与基线保持现状；本文件只登记未决，不改任何 spec/PRD/产物。
