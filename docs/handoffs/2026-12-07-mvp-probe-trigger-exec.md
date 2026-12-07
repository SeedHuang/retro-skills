# Session 交接：retro-skills → 执行 mvp-probe-trigger 计划（2026-12-07）

## 元信息

| 键 | 值 |
|---|---|
| 交接时间 | 2026-12-07 16:14（Asia/Shanghai） |
| 项目根 | `d:\Seed\retro-skills` |
| HEAD | `2f8bcf070f0e854fff0c7410df8420dc5cea2782`；工作树：clean（`git status --porcelain` 空） |
| 验证基线 | `npm run check`：tests 1721 / pass 1719 / fail 0，末行 `check 全部通过`；`npm run doc:name` 通过；`check-plan.mjs map --plan docs/superpowers/plans/2026-12-07-mvp-probe-trigger.md` → `missing 0 dangling 0（cases 74 / mapped 74）`（16:14 实跑） |
| 继任自 | 无（本任务首份 handoff） |
| 状态 | 有 2 个开放问题（见「开放问题」），其中 1 条为开工第一问 |

## 项目定位

`d:\Seed\retro-skills` —— 一套「rule / skill / agent 建模 + 议会评审 + dev-workflow 门禁」自用工具仓，文档与脚本同为交付物，门禁靠 `npm run check` 与 `scs` 命令。

## 现状

- 已完成：①PRD 定稿（Q-1～Q-10 全裁）；②testcase 74 条（正 15 / 负 43 / 边 16）；③spec 第 5 版（V-1～V-11、G-1～G-7、C-1～C-19、§2.1 S 表 30 行）；④实施计划（T0–T10 + 附录 A 74 行）已落盘并登记 `current.json`；⑤spec 经两席 7 轮、plan 经审计 5 轮，均已收敛到 P0=0 / P1=0。
- 验证证据：见元信息表『验证基线』（单源，勿重复）。
- 提交状态：已 commit（`2f8bcf07`，工作树 clean，无需再提交遗留改动）。
- 工作树异常：无。

## 过程记录

- 计划与台账入口：`docs/superpowers/plans/2026-12-07-mvp-probe-trigger.md`（先读「全局约束」与 T0/T0b）
- 登记清单：`docs/superpowers/plans/current.json` 的 `mvp-probe-trigger` 条目（`status=进行中`）
- 台账（**尚未创建，T0 的产物**）：`docs/devworkflows/20261207132048-mvp-probe-trigger/gate-record.md`
- 评审过程：本 session 内两席（SDET `senior-sdet`、审计 `reviewer-audit`）逐轮结论只在对话里，未落 `round-check.md`；收敛结论 = spec P0=0/P1=0、plan P0=0/P1=0，已写入各自修订记录（spec §5）与 plan 修订后的正文
- 历史交接词：`docs/handoffs/2026-12-05-b0-scs-doc-impl.md`（上一任务 scs doc 实施，与本任务无继任关系）

## 本次任务

执行 `mvp-probe-trigger` 计划：先 T0（登记 + gate-record ① 行）→ T0b（议会 #2 送审）→ T1（S0 样本表）→ T2/T3/T4（S1 三批）→ T5（S2 四节点指针）→ T6/T7/T8（覆盖机制门）→ T9（扩 checker）→ T10（终验 + delivery-audit）。
流程：plan 已定稿 → 施工 → 各批出口 `npm run check` → 终验签字；起点：**T0**。

## 范围依据

- 要读：
  - `docs/superpowers/plans/2026-12-07-mvp-probe-trigger.md`：§全局约束（第 15–25 行）、T0（第 27–35 行）、T0b（第 37–45 行）、T1（第 47–60 行）、附录 A（第 179–256 行）
  - `docs/superpowers/specs/2026-12-07-mvp-probe-trigger-design.md`：§3.4 批次与放行（第 195–214 行）、§3.5 口径裁定 C-1～C-19（第 217–241 行）、§4 验收判据 V-1～V-11 / G-1～G-7（第 273–311 行）、§2.1 S 表（第 34–76 行）
  - `docs/superpowers/specs/2026-12-07-mvp-probe-trigger-design-testcase.md`：§4 开头的「执行环境（路径替换规则）」（第 170–172 行）、§7 评审发现（第 1107 行起）
  - `skills/dev-workflow/references/gate-record-template.md`：六列表与 R1/R2/R3 判据（建 gate-record 前必读）
- 勿重做：spec 与 testcase 的全部评审（已 5～7 轮收敛、P0/P1=0）；plan 的全部评审（已 5 轮收敛）；`current.json` 的 `mvp-probe-trigger` 条目（已存在，勿重复追加）；`tmp/mvp/`（11 个文件，冻结基线，不得搬改）。

## 开放问题

1. **【开工第一问】PRD 附录 B 的两处事实纠错是否追认**；推断：追认——复跑已证（`rg -n "probing|预演|成立条件" skills/rule-eval/SKILL.md` → 3 处命中在 `:53` / `:69` / `:183`，原文写 `:3` 错；`(Get-ChildItem tmp/mvp -File).Count` → `11`，原文写「六件」错）；请用户：确认追认（我改 `docs/prd/20261207132048-mvp-probe-trigger/index.md` 附录 B 的「待追认」为「已追认 2026-12-07（用户）」）或纠正（按回退条件改回原文，spec C-6 / C-7 改为直引实测）。
2. **开工顺序**：先 T0 + T0b（议会 #2）还是先跑 T1（S0 打标）；推断：先 T0 → T0b，因为 spec 把「议会 #2 通过」写在终验放行总条件里（spec §3.4 第 213 行），且 T0b 打回会废掉后续施工；请用户：确认或改正顺序。

## 既定约束（不要重新讨论、不要重新选型）

- 档位 **全量 / N=3**；N=3 = 同一复核人（`reviewer-audit`）独立运行三次、三次输出逐字一致，人工判据为三份逐行结论表 —— 出处：spec §1「N 的含义」、§3.4「N=3 的落点」。
- S 表 30 行、覆盖 74 条 TC、单行 ≤3 条 TC、TC 列逐条列举不写 `～` 区间 —— 出处：spec §2.1 判据（第 36–40 行）。
- V-5（四节点指针）只归 S2；S1 三批顺序 T2 提交必须早于 T4 提交（G-7 ② 用 `git merge-base --is-ancestor` 判先后）—— 出处：spec §3.4「批次边界」、plan 全局约束。
- S0 只判形态（V-11：20/10、去重 20、打标人 ≠ 作者、`系统判定` 全空）；V-1 / V-2 归 S1 回填后判 —— 出处：spec §3.4 S0 行、§4 V-11。
- `src/`、`scripts/` 只许白名单三文件（`scripts/dev-workflow/checks/check-plan.mjs`、`check-gate-record.mjs`、`src/docgen/builders/agents/test/dev-workflow-files.test.ts`）；`output/rules`、`data/docgen/models/rules`、`data/docgen/models` 一律 0 行 diff —— 出处：spec §1「不做什么」、G-5。
- 不改 `output/rules` 与 rule 模型（PRD Q-7 裁「不改 rule」）；`tmp/mvp/` 不迁移、不补造 `runs.log`。
- 角色六角互不兼任（执行者主 agent / 采集方 senior-sdet / 核算人 reviewer-actuary / 判定人 reviewer-reader / 复核人 reviewer-audit / 三席 qa·product·interaction）；打标人 = senior-sdet，与采集方同席但不同批 —— 出处：spec §3.2 角色表、plan 全局约束显式声明。
- 规则文本单源 = `skills/designing-testcase-first/SKILL.md` 门 1；spec §2.1 五条是本任务落地收紧，T8 回写前不得外推 —— 出处：spec §2.1「单源声明 / 失效条件」（第 42–44 行）。

## 遗留裁决与留观项

- plan 门（附录 A「验收命令」列）**尚未落地**：`skills/dev-workflow/references/stage-2b-plan-gate.md:7` 仍只要求「首列即用例 ID」——来源：plan T6；收敛时机：T6 批次。
- 设计门口径临时双源（spec §2.1 五条 vs 技能门 1 四条）：由 spec §2.1「失效条件」兜住，只对本任务有效 —— 来源：spec 第 44 行；收敛时机：T8 Step 4/4b。
- 历史文档里「五条判据」指 spec-testcase-gate 判据 1–5，不追溯（判据 6 于 2026-12-07 增补）—— 来源：`skills/spec-testcase-gate/SKILL.md` 第 27 行注释。

## 开工前先做

1. `git status --porcelain`（应为空）+ `npm run check` 复核（末行须 `check 全部通过`；记录 tests / pass 数字与时间，写入 T0 的 gate-record）。
2. 读 `docs/superpowers/plans/2026-12-07-mvp-probe-trigger.md` 第 15–45 行（全局约束 + T0 + T0b），照 T0 Step 1「核对 `current.json` 已有条目、不重复追加」。
3. 读 `skills/dev-workflow/references/gate-record-template.md` 的六列表与 R1/R2/R3，再建 `docs/devworkflows/20261207132048-mvp-probe-trigger/gate-record.md`，填 ① 行（申报产品经理 / 签字用户）。
4. 读 `docs/superpowers/specs/2026-12-07-mvp-probe-trigger-design.md` 第 195–214 行（批次与放行）与第 273–311 行（全部判据），确认 T0b 送审材料清单。
5. 用户回答「开放问题 1」后再动 PRD 附录 B；未答前不动。

## 开场话术

```
读 docs/handoffs/2026-12-07-mvp-probe-trigger-exec.md，按交接词继续：执行 mvp-probe-trigger 计划（T0 → T0b → T1…）。
注意：先确认开放问题 1（PRD 附录 B 两处事实纠错是否追认），再动 T0。
```
