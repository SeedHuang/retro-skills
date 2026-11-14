# Session 交接：retro-skills → rule/agent 共用基建 spec（2026-11-13）

## 元信息

| 键 | 值 |
|---|---|
| 交接时间 | 2026-11-13 20:18（Asia/Shanghai） |
| 项目根 | `d:\Seed\retro-skills` |
| HEAD | `4fed9cf444637f071fe3dd1856e6aae380c2b687`；工作树：分支 `feat/rule-agent-shared-infra`，2 个未跟踪路径（PRD + 评审记录目录），无已跟踪改动 |
| 验证基线 | typecheck 无（纯 ESM）+ build 无（无构建步骤）+ unit 802/802（pass 800 + skipped 2）+ e2e 无；另：`agents 18/18`、`baseline 19/19`、`判据 5 条 / 绿 34 / 红 0`、`check 全部通过`、`gate-record tasks 6 rows 33 bad 0`、`sweep ok`（20:18 实跑） |
| 继任自 | `docs/handoffs/2026-11-13-rule-agent-m0a.md` |
| 状态 | 有 3 个开放问题（见「开放问题」节，其中 1 个为开工第一问） |

## 项目定位

`d:\Seed\retro-skills` —— 规则 / 技能 / agent 卡与文档生成工具的仓库。本轮目标：把 rule 接入 agent 已跑通的「数据 → 类型 → 渲染 → 校验 → 基线 → 门禁」流水线，抽出共用基建，为将来 skill 复用铺路。

## 现状

- 已完成：
  - 上一轮「rule/agent 渲染拉齐」Task 0–11 全部完成并已合并 master：`d8bebcc`（TC-04 收口）、`4fed9cf`（勾选 plan 全部步骤）；③ 已由 reviewer-audit 签字（`docs/devworkflows/20261113161413-rule-agent-render-alignment/gate-record.md` 第 14 行）。
  - 本轮 PRD v0.4 已写完：`docs/prd/20261113195604-rule-agent-shared-infra.md`；核心是 §4.2 统一入参契约、§5 A1–A10 验收、§7 M0–M4 里程碑。
  - 三角色 6 轮评审闭环：`senior-sdet` 与 `reviewer-audit` 均给出「可进 spec」，记录在 `docs/reports/review/2026-11-13-rule-agent-shared-infra-prd-review/{sdet.md,audit.md}`（先读尾部第 6 轮）。
  - 旧 rule 生产链处置已定：M4 移入 `tools/docgen/bak_rule_workflow/`，不删除（PRD §2「旧流程处置」）。
- 验证证据：见元信息表「验证基线」（单源）。
- 提交状态：未提交；PRD 与评审记录两个未跟踪路径由用户决定是否 commit。
- 工作树异常：无（`git status --porcelain` 仅上述 2 项）。

## 过程记录

- `docs/prd/20261113195604-rule-agent-shared-infra.md`（先读 §11 评审记录表与 §5 A1–A10）
- `docs/reports/review/2026-11-13-rule-agent-shared-infra-prd-review/sdet.md`（先读尾部第 6 轮）
- `docs/reports/review/2026-11-13-rule-agent-shared-infra-prd-review/audit.md`（先读尾部第 6 轮）
- `docs/devworkflows/20261113161413-rule-agent-render-alignment/gate-record.md`（上一轮 ③ 签字，勿改）
- 历史交接词链：`docs/handoffs/2026-11-13-rule-agent-prd-review.md` → `docs/handoffs/2026-11-13-rule-agent-m0a.md` → 本文件

## 本次任务

写 rule/agent 共用基建的 spec（② 段）；流程：spec → testcase（senior-sdet）→ 互审 → plan → 计划门 → 实现 M0–M4；起点：spec 起草。

- spec 落盘：`docs/superpowers/specs/2026-11-13-rule-agent-shared-infra-design.md`
- testcase 落盘：同目录 `...-design-testcase.md`（由 senior-sdet 起草）
- plan 落盘：`docs/superpowers/plans/2026-11-13-rule-agent-shared-infra.md`

## 范围依据

- 要读：
  - PRD `docs/prd/20261113195604-rule-agent-shared-infra.md` 的 §2（F1–F6 与旧流程处置）、§4.1–§4.5（基建模块 / 入参契约 / 目录 / 退出码 / 样本）、§5（A1–A10）、§7（M0–M4）、§8（风险）。
  - agent 侧现状：`tools/docgen/models/agents/source.mjs:13-51`、`types/index.mjs:6-15`、`types/derived.mjs:6-33`、`verify-models.mjs:95-139`、`render/index.mjs:8-41`、`scripts/update-baseline.mjs:30-53`。
  - rule 旧链：`tools/docgen/builders/rules/schema.mjs:20-56` 与 `:345-353`、`interpreters.mjs:10-38`、`rules.mjs:17-41`、`build.mjs:25-60`。
  - scs 契约：`D:\Seed\skill-common-script\src\commands\check-criteria-engine.ts:52`、`:132`、`:78-86`、`:182-194`、`:218-220`、`:223-234`。
- 勿重做：
  - 上一轮 Task 0–11（块渲染拉齐、M0a/M0b、TC-04 收口）已合并 master，不要重开。
  - 6 轮 PRD 评审已闭环，不要重开评审或改 PRD 结论（只允许按 spec 需要做实现细化）。
  - 不改 `agents/*.md` 与 `tools/docgen/builders/rules/*.md` 的现有内容（A1/A2 护栏）。

## 开放问题

1. **开工第一问**：PRD 与两份评审记录是否先提交到 `feat/rule-agent-shared-infra`？推断：先提交（`docs:` 前缀，不推送），再开 spec；依据：分支隔离 + 评审证据需落库供 ② 审计引用。请用户：确认 / 纠正。
2. `infra` 物理位置：`tools/docgen/infra/`（PRD §9.4 默认）还是 `tools/docgen/models/_infra/`；推断：前者；依据：PRD §4.1 模块表与 §4.3 目录树。请用户：确认 / 纠正。
3. rule `_baseline.json` 冻结字段取几项：`rule` 原文 / `testcase` 判定摘要 / 投影 sha；推断：三项全取但只存摘要与 sha，不复制正文；依据：PRD §9.3。请用户：确认 / 纠正。

## 既定约束（不要重新讨论、不要重新选型）

- 分支必须 `feat/` 前缀，不在 master 开发，验证通过后再合并 —— 用户 2026-11-13 指令；当前分支 `feat/rule-agent-shared-infra`。
- 三角色（主 agent / senior-sdet / reviewer-audit），不设议会；② 由审计签 —— PRD 头部与 §6。
- agent 18 席逐字节不变；rule 允许产物变化，但 A2–A5 不降 —— PRD §5。
- 不实现 skill kind，只用空插件验证扩展点 —— PRD §3。
- 旧 rule 生产链 M4 移入 `tools/docgen/bak_rule_workflow/`，不删除 —— PRD §2。
- 不改 `docs/**` 历史归档 —— PRD §3。

## 遗留裁决与留观项

- A9 阈值（非空白字符 min/max、条数与总量）未定 —— 来源：sdet 第 5 轮结论；收敛时机：spec 落实具体数值。
- rule 产物允许重排版，但「意图/执行力/约束力不降」的精确定义需在 spec 落成断言 —— 来源：用户 2026-11-13 指令 + PRD §5；收敛时机：spec。
- 上一轮 ③ 的 TC-04 口径差已按 spec §3.4 收口（`renderDoc` 0 命中），无需再动 —— 来源：`gate-record.md:14`。

## 开工前先做

1. `git status --porcelain`（应仅 `docs/prd/20261113195604-rule-agent-shared-infra.md` 与 `docs/reports/review/2026-11-13-rule-agent-shared-infra-prd-review/` 两项）；`npm run check`（应 `# tests 802 / pass 800 / fail 0`、`agents 18/18`、`baseline 19/19`）。
2. 读 PRD `§2 / §4.1–§4.5 / §5 / §7 / §8`。
3. 读 `docs/reports/review/2026-11-13-rule-agent-shared-infra-prd-review/sdet.md` 与 `audit.md` 的第 6 轮。
4. 决策开放问题 1（是否先提交 PRD 与评审记录）并执行。
5. 起草 spec：`docs/superpowers/specs/2026-11-13-rule-agent-shared-infra-design.md`，至少覆盖 §4.2 契约的类型定义、`infra` 六模块接口、目录迁移映射、A1–A10 的落点与命令。

## 开场话术

读 `docs/handoffs/2026-11-13-rule-agent-shared-infra-spec.md`，按交接词继续：先定 PRD 是否提交，再写 rule/agent 共用基建的 spec。注意：当前分支 `feat/rule-agent-shared-infra`，不要在 master 上改。
