# 出口签字账：rule / agent 共用基建

> 实例路径：`docs/devworkflows/20261113211416-rule-agent-shared-infra/gate-record.md`；格式源 `skills/dev-workflow/references/gate-record-template.md`。

## 出口签字表

| 段 | 出口判据（逐条） | 核了什么（命令输出首行 或 path:line） | 申报人 | 签字人 | 结论 |
|---|---|---|---|---|---|
| ① | PRD v0.4 定稿：F1–F6 不变；旧链 M4 移入 bak 已定；A1–A10 可机判；6 轮评审闭环 | `docs/prd/20261113195604-rule-agent-shared-infra.md#L229-L237`（评审记录表末轮「可」）；`docs/reports/review/2026-11-13-rule-agent-shared-infra-prd-review/sdet.md#L46-L49` | 主 agent | 用户 | 过 —— 用户 2026-11-13 指令「技改、不用大 review」 |
| ② | spec v3 + testcase v5 可进 plan；3 轮互审阻断 0；A1–A10 落点与命令齐备 | `docs/reports/review/2026-11-13-rule-agent-shared-infra-spec-review/audit.md#L136`（「可进 plan；② 段审计结论：可签」）；`docs/reports/review/2026-11-13-rule-agent-shared-infra-spec-review/sdet.md#L204`（「可进 plan」，阻断 0） | 主 agent、senior-sdet | 审计（reviewer-audit） | 过 —— 第 3 轮收敛，阻断 0 |
| ②→③ | plan 覆盖 A1–A10；Task 0–12 承接；关键顺序 M1/M3/M4 可执行；无新判据 | `docs/superpowers/plans/2026-11-13-rule-agent-shared-infra.md#L1-L20`；`docs/reports/review/2026-11-13-rule-agent-shared-infra-plan-review/audit.md#L1-L10` | 主 agent | 审计（reviewer-audit） | 过 —— plan 覆盖 A1–A10，可进 ③ |
| ③ | A1–A5 冻结有；infra 六模块 + gate 有；agent 18 卡/18 基线逐字节相等；rule 5/5 投影字节相等；M3 迁移、M4 旧链入 bak 尚无 | `node tools/docgen/builders/cli.mjs gate` 首行 `agents 18/18`；`node docs/reports/evaluation/rule/20261113212704-rule-four-dim-baseline/check-frozen.mjs --agents` 首行 `agents 36/36 bad 0` | 主 agent | 审计（待签） | 进行中 —— Task 0–10 已过（M2 出口），待 Task 11–12 收口后改签 |
| ③@M4 | 旧链入 bak 有；0 引用（排除 bak）有；A1–A5 五项 bad 0；gate 三行；check 全绿 | `node tools/docgen/builders/cli.mjs gate` 首行 `agents 18/18`；`node docs/reports/evaluation/rule/20261113212704-rule-four-dim-baseline/check-frozen.mjs --cases tmp/g.json` 首行 `cases 34/34 bad 0` | 主 agent | 审计（待签） | 实现完成 —— 待 ④ 审计按 testcase 75 条验收签字 |
