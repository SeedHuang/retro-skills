# Session 交接：retro-skills → 收口议会 #2 并执行 T1（2026-12-07）

## 元信息

| 键 | 值 |
|---|---|
| 交接时间 | 2026-12-07 16:31（Asia/Shanghai） |
| 项目根 | `d:\Seed\retro-skills` |
| HEAD | `faa5086661e2878fc87cdf076cd03a17dde7c44e`（`docs(spec): sync C-6/C-7 with prd appendix B ratification`）；工作树：仅 `M docs/handoffs/2026-12-07-mvp-probe-trigger-exec.md`（本文件，未提交） |
| 验证基线 | `npm run check`：tests 1721 / pass 1719 / fail 0，末行 `check 全部通过`；`npm run doc:name` 通过；`check-plan.mjs map --plan docs/superpowers/plans/2026-12-07-mvp-probe-trigger.md` → `missing 0 dangling 0（cases 74 / mapped 74）`（16:31 实跑） |
| 继任自 | `docs/handoffs/2026-12-07-mvp-probe-trigger-exec.md`（同名覆盖重生成，旧版作废） |
| 状态 | 可直开工（无阻塞问题；起点为 T0b 收口） |

## 项目定位

`d:\Seed\retro-skills` —— 「rule / skill / agent 建模 + 议会评审 + dev-workflow 门禁」自用工具仓；文档与脚本同为交付物，门禁靠 `npm run check` 与 `scs` 命令。

## 现状

- 已完成：PRD 定稿（Q-1～Q-10 全裁，附录 B 两处事实纠错**已追认**并在 `faa50866` 提交）→ testcase 74 条 → spec 第 5 版（V-1～V-11、G-1～G-7、C-1～C-19、§2.1 S 表 30 行）→ plan（T0–T10 + 附录 A 74 行）→ **T0 已做**（`gate-record.md` 与 `current.json` 条目在位）→ **T0b 已起头**（`.session/reviews/2026-12-07-mvp-probe-trigger/submission.md` 已建）。
- 验证证据：见元信息表『验证基线』（单源，勿重复）。
- 提交状态：已 commit（`faa50866`）；本文件未提交，由接手方自行 commit 或并入 T1 提交。
- 工作树异常：无（唯一改动是本文件）。

## 过程记录

- 计划：`docs/superpowers/plans/2026-12-07-mvp-probe-trigger.md`（T0–T10；附录 A 为 TC 映射）
- 台账：`docs/devworkflows/20261207132048-mvp-probe-trigger/gate-record.md`（① 行已填「过」；② 行待填 → 议会 #2 收口）
- 议会 #2 材料：`.session/reviews/2026-12-07-mvp-probe-trigger/submission.md`（已建，结论未落）
- 登记清单：`docs/superpowers/plans/current.json` 的 `mvp-probe-trigger` 条目（`status=进行中`）
- 历史交接词：本文件同名旧版（已被本次覆盖，勿再参考）；更早的 `docs/handoffs/2026-12-05-b0-scs-doc-impl.md` 属上一任务，与本任务无继任关系。

## 本次任务

收口 T0b（议会 #2 结论落 gate-record ② 行）→ T1（S0 样本表，判据 V-11）→ 继续 T2–T10；流程：议会收口 → S0 → S1 三批 → S2 → 机制门 → 终验；起点：T0b 收口。

## 范围依据

- 要读：
  - `docs/superpowers/plans/2026-12-07-mvp-probe-trigger.md`：全局约束（15–25 行）、T0b（37–45）、T1（47–60）、附录 A（179–256）
  - `docs/superpowers/specs/2026-12-07-mvp-probe-trigger-design.md`：§3.4 批次与放行（195–214）、§3.5 C-1～C-19（217–241）、§4 判据（273–311）、§2.1 S 表（34–76）
  - `docs/superpowers/specs/2026-12-07-mvp-probe-trigger-design-testcase.md`：§4「执行环境（路径替换规则）」（170–172）、§7 评审发现（1107 起）
  - `skills/dev-workflow/references/gate-record-template.md`：六列表与 R1/R2/R3
- 勿重做：spec 与 testcase 的评审（5～7 轮已收敛，P0/P1=0）；plan 的评审（5 轮已收敛）；`current.json` 条目（已存在）；`tmp/mvp/`（11 文件冻结基线，不得搬改）；PRD 附录 B 两处纠错（已追认，不得回退）。

## 开放问题

无。

（易变状态的条件判据，供自行判断、不要当提问对象：① PRD 附录 B——若 `docs/prd/20261207132048-mvp-probe-trigger/index.md:321` 写「已追认」则直接用，若写「待追认」才需请示；② 议会 #2——若 `gate-record.md` ② 行结论非空则跳过收口，若为空则先跑 T0b。）

## 既定约束（不要重新讨论、不要重新选型）

- 档位全量 / N=3；N=3 = 同一复核人（`reviewer-audit`）独立运行三次、三次输出逐字一致，人工判据为三份逐行结论表 —— spec §1、§3.4。
- S 表 30 行 / 覆盖 74 条 TC / 单行 ≤3 条 / TC 列逐条列举 —— spec §2.1（36–40 行）。
- V-5 只归 S2；S1 三批中 T2 提交必须早于 T4（G-7 ② 用 `git merge-base --is-ancestor`）—— spec §3.4、plan 全局约束。
- S0 只判形态（V-11）；V-1 / V-2 归 S1 回填后判 —— spec §3.4 S0 行、§4 V-11。
- `src/`、`scripts/` 只许白名单三文件（`check-plan.mjs`、`check-gate-record.mjs`、`dev-workflow-files.test.ts`）；`output/rules`、`data/docgen/models/rules`、`data/docgen/models` 0 行 diff —— spec §1、G-5。
- 不改 rule（PRD Q-7）；`tmp/mvp/` 不迁移不补造 `runs.log`。
- 六角互不兼任；打标人 = senior-sdet（与采集方同席但不同批，plan 已显式声明）—— spec §3.2、plan 全局约束。
- 规则单源 = `skills/designing-testcase-first/SKILL.md` 门 1；spec §2.1 五条为本任务落地收紧，T8 回写前不外推 —— spec §2.1（42–44 行）。
- PRD 附录 B 已追认（`index.md:321`），spec C-6 / C-7 可照现文引用 —— 提交 `faa50866`。

## 遗留裁决与留观项

- plan 门「验收命令」列未落地：`skills/dev-workflow/references/stage-2b-plan-gate.md:7` 仍只要求「首列即用例 ID」—— plan T6 收敛。
- 设计门口径临时双源（spec §2.1 五条 vs 技能门 1 四条）：由 spec §2.1「失效条件」兜住 —— T8 Step 4/4b 收敛。
- 历史文档「五条判据」= spec-testcase-gate 判据 1–5，不追溯（判据 6 于 2026-12-07 增补）—— `skills/spec-testcase-gate/SKILL.md:27`。

## 开工前先做

1. `git status --porcelain`（应只有本文件一处改动）+ `npm run check` 复核（末行须 `check 全部通过`，记录 tests / pass 与时间）。
2. 读 `gate-record.md` 的 ② 行：为空 → 按 T0b 收口（读 `.session/reviews/2026-12-07-mvp-probe-trigger/submission.md`，把轮次与结论写入 ② 行）；非空 → 直接进 T1。
3. 读 `docs/superpowers/plans/2026-12-07-mvp-probe-trigger.md` 第 47–60 行（T1）与 `docs/superpowers/specs/2026-12-07-mvp-probe-trigger-design.md` 第 133–146 行（S0 样本表结构）。
4. 建 `docs/reports/20261207132048-mvp-probe-trigger/s0-sample.md`（20 正例 + 10 反例，四桶各 ≥1，`系统判定` 列留空），按 V-11 四项自核后提交。
5. 提交本 handoff（或与 T1 合并为同一笔，提交信息注明）。

## 开场话术

```
读 docs/handoffs/2026-12-07-mvp-probe-trigger-exec.md，按交接词继续：收口议会 #2（gate-record ② 行）后执行 T1（S0 样本表）。
```
