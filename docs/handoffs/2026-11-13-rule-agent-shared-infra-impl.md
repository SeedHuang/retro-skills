# Session 交接：retro-skills → rule/agent 共用基建 ③ 实现（2026-11-13）

## 元信息

| 键 | 值 |
|---|---|
| 交接时间 | 2026-11-13 21:24（Asia/Shanghai） |
| 项目根 | `d:\Seed\retro-skills` |
| HEAD | `3bbb6717547d1ee53f8e528a391a30f427b29cba`；工作树：`M docs/devworkflows/20261113211416-rule-agent-shared-infra/gate-record.md`（新增 ②→③ 行）、`?? docs/reports/review/2026-11-13-rule-agent-shared-infra-plan-review/`、`?? docs/handoffs/2026-11-13-rule-agent-shared-infra-impl.md`（本文件）；其余干净 |
| 验证基线 | typecheck 无（纯 ESM，无独立 typecheck）+ build 无（无构建步骤）+ unit 802/802（pass 800 + skipped 2，fail 0）+ e2e 无；另：`markdown 587 个文件 / 2515 张表`、`gate` 输出 `agents 18/18` + `baseline 19/19`、`gate-record tasks 7 rows 36 bad 0`、`check 全部通过`（2026-11-13 21:24 实跑） |
| 继任自 | `docs/handoffs/2026-11-13-rule-agent-shared-infra-spec.md` |
| 状态 | 可直开工（前置：先提交本文件「提交状态」列出的三项） |

## 项目定位

`d:\Seed\retro-skills` —— 规则 / 技能 / agent 卡与文档生成工具的仓库；本轮把 rule 接入 agent 已跑通的「数据 → 类型 → 渲染 → 校验 → 基线 → 门禁」流水线，抽出共用 `infra/`。

## 现状

- 已完成：
  - ① PRD v0.4：`docs/prd/20261113195604-rule-agent-shared-infra.md`；6 轮评审闭环（`:229-237` 评审记录表末轮「可」）。
  - ② spec v3：`docs/superpowers/specs/2026-11-13-rule-agent-shared-infra-design.md`；testcase v5（75 条）：`docs/superpowers/specs/2026-11-13-rule-agent-shared-infra-design-testcase.md`（计数口径见 testcase `:29`）。
  - ② 三轮互审：`docs/reports/review/2026-11-13-rule-agent-shared-infra-spec-review/audit.md:136`（「可进 plan；② 段审计结论：可签」）、同目录 `sdet.md:204`（「可进 plan」，阻断 0）。
  - plan：`docs/superpowers/plans/2026-11-13-rule-agent-shared-infra.md`（Task 0–12；Task 0 在 `:61`、Task 1 在 `:90`）。
  - 计划门：`docs/reports/review/2026-11-13-rule-agent-shared-infra-plan-review/audit.md:5`（「可进 ③」，P0=0 / P1=9 均非阻断），并已在账本追加 ②→③ 行。
  - ③ 未开始：`Test-Path` 实测 `tools/docgen/infra`、`models/agents/kind.mjs`、`models/rules/kind.mjs`、`builders/cli.mjs`、`bak_rule_workflow`、冻结报告目录均为 False；`git log --oneline -- tools/docgen/infra` 无输出（2026-11-13 21:24 实查）。
- 验证证据：见元信息表「验证基线」（单源）。
- 提交状态：未提交三项，由下个 session 先 commit（`docs:` 前缀，不推送）——`M gate-record.md`（②→③ 行）、`?? docs/reports/review/2026-11-13-rule-agent-shared-infra-plan-review/`、`?? docs/handoffs/2026-11-13-rule-agent-shared-infra-impl.md`（本文件）；其余已提交（`3bbb671` plan/testcase/账本初版、`4da572c` 第 3 轮复核、`20265d4` 第 2 轮修复、`1e42ff7` 第 1 轮修复、`b13e40d` spec+testcase、`e2fd4cb` PRD+评审）。
- 工作树异常：无（仅上述三项未提交）。

## 过程记录

- `docs/devworkflows/20261113211416-rule-agent-shared-infra/gate-record.md`（先读尾部：① 用户签、② 审计签、②→③ 审计签）
- `docs/reports/review/2026-11-13-rule-agent-shared-infra-spec-review/audit.md`（先读第 3 轮 `:136`）；同目录 `sdet.md`（第 3 轮 `:204`）
- `docs/reports/review/2026-11-13-rule-agent-shared-infra-plan-review/audit.md`（先读头部与 P1 表）
- `docs/superpowers/plans/2026-11-13-rule-agent-shared-infra.md`（Task 0 `:61`、Task 1 `:90`、Task 2–12 `:145-378`、Rollback `:379`）
- `docs/superpowers/specs/2026-11-13-rule-agent-shared-infra-design.md`（§2 `:38`、§3 `:57`、§4 `:128`、§5 `:250`、§6 `:313`、§7 `:407`、§8 `:464`、§9 `:524`、§11 `:549`、§12 `:561`）
- 历史交接词：`docs/handoffs/2026-11-13-rule-agent-prd-review.md` → `docs/handoffs/2026-11-13-rule-agent-m0a.md` → `docs/handoffs/2026-11-13-rule-agent-shared-infra-spec.md` → 本文件

## 本次任务

执行 ③ 实现：按 plan Task 0–12 落 `infra/` 六模块、agent kind 接入、rule kind、统一 gate、nested 迁移与旧链收口；流程：③ 实现（本 plan）→ ④ 质量（senior-sdet，按 testcase 75 条验收）→ ⑤ 交付（用户）；起点：Task 0（开工门）→ Task 1（冻结 A1–A5）。

## 范围依据

- 要读：
  - plan `:15-58`（Global Constraints 与 File Structure）、Task 0 `:61-89`、Task 1 `:90-144`、Task 2–5 `:145-232`、Task 6–8 `:233-286`、Task 9–12 `:287-378`。
  - spec §2 D1–D14（`:38-56`）、§3 契约与 I1–I4（`:57-127`）、§4 六模块（`:128-249`）、§5 目录迁移（`:250-312`）、§6 CLI/退出码/JSON（`:313-406`）、§7 rule kind（`:407-463`）、§8 A1–A10 与 `check-frozen` 契约（`:464-523`）、§9 里程碑（`:524-535`）、§11 差异（`:549-560`）、§12 TD 裁决（`:561-602`）。
  - testcase §1 矩阵（`:32-111`）、§2 明细（`:112-194`）、§3/§3.1（`:195-236`）、§4 自检（`:237-250`）。
  - 现状代码：`tools/docgen/models/agents/source.mjs`、`models/agents/verify-models.mjs`、`models/agents/render/index.mjs`、`models/agents/scripts/update-baseline.mjs`、`builders/agents/cli.mjs`、`builders/rules/schema.mjs`、`builders/rules/build.mjs`、`D:\Seed\skill-common-script\src\commands\check-criteria-engine.ts:41,78-86,182-234`。
- 勿重做：
  - 不改 `agents/*.md` 与 `rules/evidence-before-conclusion.md` 的现有内容（A1/A2 护栏）。
  - 不重开 PRD / spec / testcase 已闭环评审，不改 PRD 结论。
  - 不实现 skill 的 CLI kind；不搬 `builders/agents/{policy,templates,components}` 到 `models/agents/`（spec §11-2）。
  - 旧 `builders/rules/**` 在 M4 前保持可用、不改语义；新代码不得 import `bak_rule_workflow/**`。

## 开放问题

1. **开工第一问**：是否直接开始 Task 0–1（先提交本轮三项未提交记录）？推断：是；依据：gate-record 末尾 ① / ② / ②→③ 均已签，plan-review `audit.md:5` 判「可进 ③」。请用户：确认 / 纠正。
2. M3 的 scs nested 适配要改外部仓 `D:\Seed\skill-common-script` 并发布新版本；推断：由用户在 Task 11 前完成或明确授权改外部仓；依据：spec §9-M3 与 §10「scs 未及时支持 nested」风险行。请用户：确认执行人与时点。

## 既定约束（不要重新讨论、不要重新选型）

- 分支必须 `feat/rule-agent-shared-infra`，不在 master 开发，验证通过后再合并 —— 用户 2026-11-13 指令。
- 18 卡 + 18 基线逐字节不变（A1）；rule 义务 13、样例 34、触发/落点 5 对整行、A5 13/23 + 10 红点（A2–A5）—— PRD §5；冻结值只能来自 M0 冻结报告。
- `infra/**` 领域词 0 命中；新增 kind 不改 `infra/**` —— spec §3.3 I1/I2。
- `gate` 启动预检 `scs --version`，不可用 → exit 2 —— spec §2 D8 / §12.2（用户 2026-11-13 确认）。
- 旧 rule 生产链 M4 整体移入 `tools/docgen/bak_rule_workflow/`，不删除 —— PRD §2「旧流程处置」。
- A10 承接面 = `skills/**` + `tools/docgen/**`，不排除目录 —— PRD A10；spec §6.5。
- 不改 `docs/**` 历史归档 —— PRD §3。
- 每任务结束 `gate` 退出 0 且 `node scripts/check-all.mjs` 末行 `check 全部通过` —— plan Global Constraints `:15-27`。

## 遗留裁决与留观项

- plan-review 的 9 条 P1 均非阻断：Task 9 覆盖补 TC-68/71/72、TC-74 归 Task 5、Task 12 调用点补 `builders/agents/test/rule-render.test.mjs` —— 来源：`docs/reports/review/2026-11-13-rule-agent-shared-infra-plan-review/audit.md` P1 表；收敛时机：执行对应 Task 时顺手补。
- A9 总量闸（`maxTotal=26513`）在当前 `500×9` 下不可达，按观测项保留，不作必绿门槛 —— 来源：spec §12-TD6（`:571`）；收敛时机：M2 实现时保留并标注。
- dormant 4 条迁移后无常驻投影漂移闸，A2–A4 仍逐条判 —— 来源：spec §11-7（`:558`）；收敛时机：M4 终验。
- gate-record 的 `③` 行待实现与实跑后补（申报人 主 agent，签字人 审计）—— 来源：`docs/devworkflows/20261113211416-rule-agent-shared-infra/gate-record.md` 出口签字表；收敛时机：④ 段前。

## 开工前先做

1. `git status --porcelain`（应仅 `M docs/devworkflows/20261113211416-rule-agent-shared-infra/gate-record.md`、`?? docs/reports/review/2026-11-13-rule-agent-shared-infra-plan-review/`、`?? docs/handoffs/2026-11-13-rule-agent-shared-infra-impl.md`）；`npm run check`（应 `# tests 802 / pass 800 / fail 0`、`agents 18/18`、`baseline 19/19`、`check 全部通过`）；先提交这三项。
2. 读 plan Task 0（`:61-89`）与 Task 1（`:90-144`），以及 spec §8.1 的 `check-frozen` 契约（`:468-491`）。
3. 读 gate-record 末尾，确认 ②→③ 行结论为「过 —— plan 覆盖 A1–A10，可进 ③」。
4. 跑 Task 0 三条命令，记录 HEAD 与基线数字到 Task 1 提交说明。
5. 开始 Task 1：先写 `check-frozen.test.mjs`（预期红），再实现 `--freeze` 与只读比对。

## 开场话术

读 `docs/handoffs/2026-11-13-rule-agent-shared-infra-impl.md`，按交接词继续：执行 ③ 实现，从 plan Task 0–1（开工门 + 冻结 A1–A5）开始。注意：先提交 gate-record 的 ②→③ 行、plan-review 报告与本交接词。
