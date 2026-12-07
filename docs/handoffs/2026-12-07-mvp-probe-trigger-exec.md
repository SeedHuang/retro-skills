# Session 交接：retro-skills → 从 T1 开始执行（2026-12-07）

## 元信息

| 键 | 值 |
|---|---|
| 交接时间 | 2026-12-07 17:0x（Asia/Shanghai） |
| 项目根 | `d:\Seed\retro-skills` |
| HEAD | `4ad236d09ec244591961529a6c0a37e935c6db88`；工作树：`M docs/superpowers/plans/2026-12-07-mvp-probe-trigger.md`（删除 T0b、改顶部说明）、`M docs/handoffs/2026-12-07-mvp-probe-trigger-exec.md`（本文件），均未提交 |
| 验证基线 | `npm run check`：tests 1721 / pass 1719 / fail 0，末行 `check 全部通过`；`npm run doc:name` 通过；`check-plan.mjs map --plan docs/superpowers/plans/2026-12-07-mvp-probe-trigger.md` → `missing 0 dangling 0（cases 74 / mapped 74）`（16:44 实跑，改动后重跑见「开工前先做」第 1 条） |
| 继任自 | 无（重写版；此前同名文件已作废两版） |
| 状态 | 可直开工；无阻塞问题 |

## 项目定位

`d:\Seed\retro-skills` —— 「rule / skill / agent 建模 + 议会评审 + dev-workflow 门禁」自用工具仓；文档与脚本同为交付物，门禁靠 `npm run check` 与 `scs`。

## 现状

- 已完成：PRD 定稿（Q-1～Q-10 全裁；附录 B 两处事实纠错已追认，提交 `faa50866`）→ testcase 74 条 → spec 第 5 版（V-1～V-11、G-1～G-7、C-1～C-19、§2.1 S 表 30 行）→ plan（T1–T10 + 附录 A 74 行；**T0b 已删除**）→ T0 完成（`gate-record.md` ① 行「过」、`current.json` 有 `mvp-probe-trigger` 条目）。
- 本任务**不设议会 #2**：spec + testcase 已由两席（`senior-sdet` / `reviewer-audit`）7 轮评审收敛到 P0/P1=0；plan 顶部已写明该口径。`.session/reviews/2026-12-07-mvp-probe-trigger/submission.md` 保留作历史材料，不驱动任何动作。
- T1 未开工：`docs/reports/20261207132048-mvp-probe-trigger/s0-sample.md` 与 `docs/reports/evidence/20261207132048-mvp-probe-trigger/tc-exec.md` 都不存在。
- 验证证据：见元信息表『验证基线』（单源，勿重复）。
- 提交状态：已 commit 到 `4ad236d0`；本文件与 plan 改动未提交，接手方自行提交或并入 T1 那笔。
- 工作树异常：无。

## 过程记录

- 计划：`docs/superpowers/plans/2026-12-07-mvp-probe-trigger.md`（T1–T10；附录 A 为 TC 映射；顶部说明含「不设议会 #2」）。
- 台账：`docs/devworkflows/20261207132048-mvp-probe-trigger/gate-record.md`（① 行「过」；② 行空，按「两席 7 轮已收敛」记，不新开评审）。
- 登记清单：`docs/superpowers/plans/current.json` 的 `mvp-probe-trigger`（`status=进行中`）。
- 历史材料：`.session/reviews/2026-12-07-mvp-probe-trigger/submission.md`（旧送审说明，仅存档）。

## 本次任务

**直接从 T1 开工，不做评审会、不派评审子代理。**

- T1：建 `docs/reports/20261207132048-mvp-probe-trigger/s0-sample.md` —— 20 正例 + 10 反例（反例按「改错字 / 补链接 / 聊天讨论 / 找回出处」四桶各 ≥1），`系统判定` 列留空，打标人 = `senior-sdet`；按 V-11 四项自核（正例 20 / 反例 10 / 正例去重仍 20 / `系统判定` 全空）后提交 `docs(s0): add trigger replay sample`。
- 之后按 plan 依次 T2 → T3 → T4 → T5 → T6 → T7 → T8 → T9 → T10；每批出口跑 `npm run check`。

## 范围依据

- 要读：
  - `docs/superpowers/plans/2026-12-07-mvp-probe-trigger.md`：顶部说明（3–6 行）、全局约束（15–24）、T1（27–40）、T2–T5、附录 A（约 165–242）
  - `docs/superpowers/specs/2026-12-07-mvp-probe-trigger-design.md`：§3.4 批次与放行（196–215）、§4 判据 V-1～V-11 / G-1～G-7（274–312）、§2.1 S 表（34–76）、S0 表结构（§3.2，约 128–146）
  - `docs/superpowers/specs/2026-12-07-mvp-probe-trigger-design-testcase.md`：§4「执行环境（路径替换规则）」（170–172）
  - `skills/dev-workflow/references/gate-record-template.md`：六列表与 R1/R2/R3
- 勿重做：spec / testcase 评审（7 轮，P0/P1=0）；plan 评审（5 轮，P0/P1=0）；`current.json` 条目；`tmp/mvp/`（11 文件冻结）；PRD 附录 B 两处纠错（已追认）。

## 开放问题

无。（易变状态按条件自判：`s0-sample.md` 已存在 → 跳过 T1；`gate-record.md` ② 行非空 → 不再动它。）

## 既定约束（不要重新讨论、不要重新选型）

- 全量 / N=3；N=3 = 同一复核人（`reviewer-audit`）三次、三次输出逐字一致，人工判据三份逐行表 —— spec §1、§3.4。
- S 表 30 行 / 74 条 TC / 单行 ≤3 条 / 逐条列举 —— spec §2.1（36–40）。
- V-5 只归 S2；T2 提交须早于 T4（G-7 ② 用 `git merge-base --is-ancestor`）—— spec §3.4、plan 全局约束。
- S0 只判形态（V-11）；V-1 / V-2 归 S1 回填后判。
- `src/`、`scripts/` 只许白名单三文件；`output/rules`、`data/docgen/models/rules`、`data/docgen/models` 0 行 diff —— spec §1、G-5。
- 不改 rule（PRD Q-7）；`tmp/mvp/` 不迁移不补造 `runs.log`。
- 六角互不兼任；打标人 = senior-sdet（与采集方同席但不同批）。
- 规则单源 = `skills/designing-testcase-first/SKILL.md` 门 1；spec §2.1 五条为本任务落地收紧。

## 遗留裁决与留观项

- plan 门「验收命令」列未落地（`skills/dev-workflow/references/stage-2b-plan-gate.md:7`）—— plan T6 收敛。
- 设计门口径临时双源（spec §2.1 五条 vs 技能门 1 四条）—— 由 spec §2.1「失效条件」兜住，T8 Step 4/4b 收敛。
- 历史文档「五条判据」= spec-testcase-gate 判据 1–5，不追溯（`SKILL.md:27`）。

## 开工前先做

1. `git status --porcelain` + `npm run check`（末行须 `check 全部通过`，记 tests / pass 与时间）；再跑 `node scripts/dev-workflow/checks/check-plan.mjs map --plan docs/superpowers/plans/2026-12-07-mvp-probe-trigger.md`（应 `missing 0 dangling 0`）。
2. 读 plan 顶部 3–6 行（确认「不设议会 #2」）与 T1（27–40 行）。
3. 读 spec §3.2 的 S0 样本表结构（约 128–146 行）与 §4 V-11（约 301 行）。
4. 建 `s0-sample.md` 并按 V-11 四项自核，提交 `docs(s0): add trigger replay sample`。
5. 提交本文件与 plan 改动（可与 T1 合并为一笔）。

## 开场话术

```
读 docs/handoffs/2026-12-07-mvp-probe-trigger-exec.md，按交接词继续：从 T1（S0 样本表）直接开工，不做评审会。
```
