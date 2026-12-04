# Session 交接：retro-skills → 冗余与目录瘦身执行（2026-12-04）

## 元信息

| 键 | 值 |
|---|---|
| 交接时间 | 2026-12-04 17:15（本机时区 Asia/Shanghai） |
| 项目根 | `d:\Seed\retro-skills` |
| HEAD | `f4985ec1f69b5b5ec96ba613569694bda005adcb`；工作树：`M docs/architecture.md`、`D rules/.gitkeep`、`M scripts/rule-eval/eval/rule-baseline.mjs`、`M skills/rule-modeling/SKILL.md`、`?? docs/prd/20261204153013-retro-skills-redundancy-slimming.md`、`?? docs/superpowers/specs/2026-12-04-retro-skills-redundancy-slimming-design.md`、`?? docs/superpowers/specs/2026-12-04-retro-skills-redundancy-slimming-testcase.md`、`?? docs/superpowers/plans/2026-12-04-retro-skills-redundancy-slimming.md`、`?? docs/reports/review/2026-12-04-redundancy-slimming/` |
| 验证基线 | typecheck 0 错误；build 无独立构建（`tsc --noEmit` 即类型门）；unit `# tests 1753 / # pass 1751 / # fail 0 / # skipped 2`；总门禁 `check 全部通过`、`scripts-layout ok（166 个文件）`、`④ markdown 检查通过（792 个文件 / 4437 张表）`（17:15–17:19 实跑，exit 0） |
| 继任自 | 无（本 session 无前一份 handoff；`docs/handoffs/2026-12-04-prose-scan-t0.md` 与本任务无关） |
| 状态 | 可直开工；有 5 个开放问题（见「开放问题」节，其中 T-1 为开工第一问） |

## 项目定位

`d:\Seed\retro-skills` —— 用 Node 22 + TypeScript 维护「rule / skill / agent 三套载体 + 门禁脚本」的仓库，`npm run check` 是唯一总门禁，`output/` 下的生成物不进 git。

## 现状

- 已完成：本 session 走完「PRD → testcase → spec → plan → 交付审计」全流程，产出 PRD 1 份、testcase 1 份（59 条，三轮评审通过）、spec 1 份（两轮评审通过）、plan 1 份（四轮交付审计通过）。
- 已完成：`docs/prd/20261204153013-retro-skills-redundancy-slimming.md` 记录 Q-1…Q-5 裁决（路径见「范围依据」）。
- 已完成：工作树里已有 4 处 B3 相关改动（`rules/.gitkeep` 删除、`rule-baseline.mjs` 补 `--rules-dir`、`SKILL.md` 与 `architecture.md` 路径对齐），**由本 session 之前留下，尚未提交**。
- 验证证据：见元信息表「验证基线」（单源，勿在此重复填写）。
- 提交状态：全部未提交，由用户/下一 session 决定 commit 时机；本 session 未 commit、未 push、未建分支。
- 工作树异常：`.session/reviews/2026-12-04-redundancy-slimming/round-check.md` 在 `.gitignore` 的 `.session/` 下（不进 git），属预期；其余无异常。

## 过程记录

- `docs/superpowers/specs/2026-12-04-retro-skills-redundancy-slimming-testcase.md` §6「审核意见与处置」：31 行处置表（第 1 轮 21 行 + 第 2 轮 10 行），先读该表可知每条评审意见如何落地。
- `.session/reviews/2026-12-04-redundancy-slimming/round-check.md`（先读尾部）：§5 主 agent 第 1 轮、§7 testcase 第 3 轮通过签署、§9 spec 第 2 轮通过签署。
- `docs/reports/review/2026-12-04-redundancy-slimming/delivery-audit.md`（先读 §7 与 §6）：第 4 轮交付审计「通过」，§7.4 列 10 条不阻塞项。
- 历史交接词：`docs/handoffs/2026-12-04-prose-scan-t0.md`（与本任务无继任关系，仅时间相邻）。

## 本次任务

按 plan 执行「冗余与目录瘦身」实现；流程：B0 基线冻结（Task 0）→ B4/B4.1/B4.2 三份 CLI 迁移（Task 1–3）→ B1 扫描器（Task 4）→ B2 baseline 复核（Task 5）→ B3 引用对齐（Task 6）→ B3.1 规则库迁移（Task 7）→ B3.2 分批删除（Task 8）→ B6 接线（Task 9）→ 终验（Task 10）；起点：Task 0。

## 范围依据

- 要读：`docs/superpowers/plans/2026-12-04-retro-skills-redundancy-slimming.md` 的 Task 0–Task 10（全文 1086 行；Task 0 在文件头部「### Task 0」段，终验在「### Task 10」段）。
- 要读：`docs/superpowers/specs/2026-12-04-retro-skills-redundancy-slimming-design.md` §5.1（`parseFlags` 契约）、§5.2–§5.4（扫描器 CLI / 输出 JSON / baseline schema）、§6（状态机）、§12（V-1…V-7）。
- 要读：`docs/superpowers/specs/2026-12-04-retro-skills-redundancy-slimming-testcase.md` §2.1「契约假设」（`file/symbol/reason/decision/dynamicNote/scannedFiles/candidates/kept/registered/stale` 与 `--root/--baseline/--strict/--out`）。
- 要读：`docs/prd/20261204153013-retro-skills-redundancy-slimming.md` §0（Q-1…Q-5 裁决）与 §7（遗留）。
- 勿重做：`docs/prd/20261204153013-retro-skills-redundancy-slimming.md`、`docs/superpowers/specs/2026-12-04-retro-skills-redundancy-slimming-testcase.md`、`docs/superpowers/specs/2026-12-04-retro-skills-redundancy-slimming-design.md`、`docs/superpowers/plans/2026-12-04-retro-skills-redundancy-slimming.md`、`docs/reports/review/2026-12-04-redundancy-slimming/delivery-audit.md`（已定稿；改动即需重走评审）。
- 勿重做：工作树已有的 4 处改动（`rules/.gitkeep` 删除、`scripts/rule-eval/eval/rule-baseline.mjs` 的 `--rules-dir`、`skills/rule-modeling/SKILL.md` 两处路径、`docs/architecture.md:24`）——plan Task 6/7 写的是「只核验并提交」，不要重复改。

## 开放问题

1. **开工第一问**：PRD:204 的 V-2 写「N 不增」，但 R1/R3 必然新增 2 个 `.mjs`（`cli-args.mjs`、`check-unused-exports.mjs`）。推断：按「N = 166 + 本批新增 `.mjs` 数（168）」执行，因为字面「不增」与新增实现互斥（依据：plan 假设 A-4、testcase §5.2 T-1）。请用户：确认按增量口径，或纠正为「本批不允许新增脚本」。
2. baseline 的 `stale`（登记项已失效）是否纳入验收？推断：不纳入，只作建议（依据：spec 假设 A-5、delivery-audit §7.4）。请用户：确认或纠正。
3. 观察期留档（`data/quality/unused-exports-observation.json`）是否要硬 schema？推断：不要，只要求「能出示三类证据」（依据：spec 假设 A-6、T-3）。请用户：确认或纠正。
4. 转正（把 `--strict` 接进 `scripts/check-all.mjs`）是否本批做？推断：**不做**；plan Task 9 只做「观察期接线 + `--strict` 夹具自测」，TC-R8-02/03/04 记 blocked（依据：plan Task 9 Step 4）。请用户：确认按 blocked 交付，或授权提前转正。
5. `skills/` 文本里出现的 `src/*.ts` 路径是否计入引用索引？推断：v1 不扫（整文件 wild 会把真死导出永久藏起来，依据：plan Task 4 代码注释、delivery-audit §6 P2）。请用户：确认「本批不扫 skills」，或要求按 PRD:144 补扫。

## 既定约束（不要重新讨论、不要重新选型）

- 报错文案与退出码逐字不变，迁移只允许搬移 —— 出处：PRD:135。
- 不新增任何依赖（不引 knip） —— 出处：PRD:17、PRD:149；TC-R3-11。
- 每批删除 ≤10 个对象，一提交一批次 —— 出处：PRD:190。
- 提交信息统一为 `B<n>[.<m>]: <动宾> <k> 个文件` —— 出处：TC-R10-01 的 PFX 正则、plan Global Constraints。
- 不删归档目录（`docs/handoffs/`、`docs/after/`、`docs/superpowers/plans/`、`data/docgen/definitions/`） —— 出处：PRD:19。
- 扫描器只读、`file` 相对 `--root`、输出排序固定 —— 出处：spec §5.3、§9。
- 根 `rules/` 删除的前提是 `scs` 调用已带 `--rules-dir` 指向 `output/rules` —— 出处：PRD:162、spec §3.3。

## 遗留裁决与留观项

- plan 的 10 条 P2 不阻塞项 —— 来源：`docs/reports/review/2026-12-04-redundancy-slimming/delivery-audit.md` §7.4；收敛时机：执行到对应 Task 时逐条处置（其中「skills 是否计入引用」见开放问题 5）。
- testcase 的 6 条 P2 不阻塞项 —— 来源：`round-check.md` §7.4；收敛时机：执行 Task 1–4 时对照 spec §5.2 口径处理。
- `--current-model` 错误优先级（同现非法值与未知旗标时先报哪条）变化 —— 来源：plan Task 3 Step 3 注记；收敛时机：下次触碰 `scripts/rule-eval/eval/rule-eval-status.mjs` 时确认。

## 开工前先做

1. 跑 `git status --porcelain` 与 `git rev-parse HEAD`：确认工作树仍是「4 项已跟踪改动 + 5 项未跟踪」；若已被提交，HEAD 会变，此时按 plan Task 6/7 的「只核验」分支走，不重复改。
2. 读 `docs/superpowers/plans/2026-12-04-retro-skills-redundancy-slimming.md` 的 Task 0 与 Task 1（含 Global Constraints 的提交格式正则），确认 `npm run check` 基线数字与元信息表一致。
3. 读 `docs/superpowers/specs/2026-12-04-retro-skills-redundancy-slimming-design.md` §5.1 与 §5.3，把 `parseFlags` 与输出 JSON 字段抄进实现前的对照单。
4. 读 `.session/reviews/2026-12-04-redundancy-slimming/round-check.md` 尾部（§7、§9）与 `docs/reports/review/2026-12-04-redundancy-slimming/delivery-audit.md` §7.4，确认哪些是已闭合、哪些是不阻塞项。
5. 先答开放问题 1（T-1 的 N 口径），再执行 Task 0；未答则按推断（增量口径 168）执行，并在首个提交信息里注明「按增量口径」。

## 开场话术

读 `docs/handoffs/2026-12-04-redundancy-slimming-execution.md`，按交接词继续：执行 `docs/superpowers/plans/2026-12-04-retro-skills-redundancy-slimming.md` 的 Task 0–Task 10。注意：先答「开放问题 1（V-2 的 N 口径）」；工作树已有 4 处未提交改动，Task 6/7 只核验不重改。
