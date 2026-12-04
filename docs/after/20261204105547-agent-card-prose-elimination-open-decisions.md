# 剩余未决：P4 改名（TC-044）与上游 PRD §11 正文同步

> 来源任务：agent 卡「0 散文」收口（plan `docs/superpowers/plans/2026-12-04-agent-card-prose-elimination.md`，2026-12-04 已收口）
> 台账：`docs/devworkflows/20261204064716-agent-card-prose-elimination/gate-record.md`（§8.6 第 5 条记本偏差）
> 状态：**未决**（2 项）
> 何时搬走：每项满足「完成判据」后，该段落删除或并入对应 spec / plan；本文件只留还没做完的，不留已完成档

## 1 P4 改名：`perspective` → `dimension`（TC-044 未满足）

| 项 | 内容 |
|---|---|
| 判据 | `"dimension":` 键形态 11 席、`"perspective"` 归零（TC-044 ①③） |
| 当前实测 | `"dimension":` 0 个文件；`"perspective"` 22 处 |
| 为什么没做 | 用户 2026-12-04 裁决「另立批」；本任务 T3 起按现写法执行，不阻塞收口 |
| 完成判据 | 改名落地 → TC-044 正例重跑通过 → 受影响席重签 `_baseline.json` |
| 何时可做 | 需要新批（`docs/superpowers/plans/` 与 `docs/superpowers/specs/` 下目前无此批立档） |

复算命令（仓根执行）：

```powershell
(Select-String -Path data/docgen/models/agents/jsons/*/index.json -Pattern '"dimension":' | Select-Object -ExpandProperty Path -Unique).Count
(Select-String -Path data/docgen/models/agents/jsons/*/index.json -Pattern '"perspective"' -AllMatches | ForEach-Object { $_.Matches.Count } | Measure-Object -Sum).Sum
```

实测输出：`0` / `22`。

## 2 上游 PRD §11 第 1–5 条正文未同步

| 项 | 内容 |
|---|---|
| 判据 | 上游 PRD §11 正文与签字状态一致 |
| 当前实测 | `docs/prd/20261203162000-agent-trigger-capability-model.md:4` 仍写「第 1–5 条待签」（`:490` 同口径） |
| 为什么没做 | 本任务按用户 2026-12-04 授权「视为已签」执行；PRD 正文属上游载体，不在本任务改动面 |
| 完成判据 | 上游 §11 第 1–5 条实际签字并同步正文；或明确「不签、按现写法定稿」并改掉「待签」字样 |
| 何时可做 | 上游 PRD 下一次修订时 |

## 3 待顺手修的记录漂移（不影响验收）

| 项 | 内容 |
|---|---|
| 现象 | plan T0 Step 6 写「单测 10 条」，`scripts/common/checks/prose-scan.test.mjs` 实际 14 条（台账 §3 记 14 条） |
| 完成判据 | plan 该行改为 14 条，或写明「10 条为原计划、落地 14 条」 |
| 何时可做 | plan 下一次改动时顺手改 |

## 4 已不属未决（留痕指引，不在此处记账）

本任务 ③@T3 的停工（2026-12-04 10:55 起）已由 ③@T3b 复工完成覆盖；停工经过见台账 ③@T3 / ③@T3b 两行与 git 历史，本文件不复述。
