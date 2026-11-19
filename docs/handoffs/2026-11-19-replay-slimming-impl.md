# Session 交接：retro-skills → 复述瘦身实现（2026-11-19）

## 元信息

| 键 | 值 |
|---|---|
| 交接时间 | 2026-11-19 14:26（Asia/Shanghai） |
| 项目根 | `d:\Seed\retro-skills` |
| HEAD | `f462322`（docs: 带回 rule-script-contract PRD 与 demo 结论）；工作树：17 项未提交（13 修改 + 4 新增，见下） |
| 验证基线 | `npm run check`：① 语法检查通过；单元 1007/1007（skip 2，fail 0）；末行 `check 全部通过`；`npm run doc:name` → `命名检查通过（docs）`（14:26 实跑） |
| 继任自 | 无直接前序；历史相关：`docs/handoffs/2026-11-18-rule-eval-reexam-baseline.md` |
| 状态 | 有 3 个开放问题（R1-a / R1-b / R2，见“开放问题”，开工第一问） |

未提交清单（`git status --porcelain`，14:26）：
- 修改：`docs/prd/20261114190000-rule-four-dim-test-design/index.md`、`docs/prd/20261119124900-rule-script-contract/index.md`、`docs/superpowers/specs/2026-11-16-rule-four-dim-test-design-testcase.md`、`scripts/rule-run.mjs`、`scripts/rule-run.test.mjs`、`skills/rule-eval/SKILL.md`、`skills/rule-eval/references/lessons.md`、`tools/docgen/models/rules/evals/results/evidence-before-conclusion.json`、`tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/manifest.json`、三个 C16 v10 run。
- 新增：`docs/reports/evaluation/rule/20261119134916-evidence-before-conclusion-four-dim/`、`docs/reports/review/2026-11-19-replay-slimming/`、`docs/superpowers/plans/2026-11-19-replay-slimming.md`、`docs/superpowers/specs/2026-11-19-replay-slimming-design.md`、`docs/superpowers/specs/2026-11-19-replay-slimming-testcase.md`。

## 项目定位

`d:\Seed\retro-skills` —— rule / agent 的模型化生成与四维评测仓库；本任务只涉及 rule-eval 的复述输入瘦身，不改规则正文。

## 现状

- 已完成 1：理解度去犹豫门。`scripts/rule-run.mjs` 的 `computeStatus` 改为 pass = 3 份答案一致 + 等于答案键 + 无人改判；`confidence` 只记 `hesitant` 观察项（`scripts/rule-run.mjs:166-179`）。用 v10 的 48 份作答重判，理解度 14/16 → 15/16（仅 C08 一份漏选 D），报告在 `docs/reports/evaluation/rule/20261119134916-evidence-before-conclusion-four-dim/rule-four-dim-report-DeepSeek-V4.1-Flash.md` §6.2。
- 已完成 2：复述瘦身三件套。spec / testcase / plan 已落盘（路径见“过程记录”）；审计 `P0=0 / P1=0 / P2=12`，结论“可进入实现”（`docs/reports/review/2026-11-19-replay-slimming/delivery-audit.md` 末尾“可否进入实现”）。
- 已完成 3：rule-script 契约 demo 已在隔离 worktree 验证后删除；PRD 与实测报告已带回并提交到 `f462322`（`docs/prd/20261119124900-rule-script-contract/index.md`、`docs/reports/research/2026-11-19-rule-script-contract-demo.md`）。
- 验证证据：见元信息表“验证基线”（单源，不在此重复）。
- 提交状态：17 项均未提交；本轮命令要求“不 commit”，提交时机由用户决定。
- 工作树异常：无。未提交项均为本轮文档 / 评测产物；`scripts/rule-run.mjs` 与测试的改动就是去犹豫门本身（已在报告中记录）。

## 过程记录

- spec：`docs/superpowers/specs/2026-11-19-replay-slimming-design.md`（先读 §3、§5、§6、§10–§12；§12 是未决清单）
- testcase：`docs/superpowers/specs/2026-11-19-replay-slimming-testcase.md`（30 条；§2 用例索引、§7 建议）
- plan：`docs/superpowers/plans/2026-11-19-replay-slimming.md`（§0 前置裁决、Step 1–6b、§10 回滚）
- 审计：`docs/reports/review/2026-11-19-replay-slimming/delivery-audit.md`（先读“结论”与 P2 表）
- demo 报告：`docs/reports/research/2026-11-19-rule-script-contract-demo.md`（§5 数据、§7 结论）
- 契约 PRD：`docs/prd/20261119124900-rule-script-contract/index.md`（§10 讨论结论、§11 未决清单）
- 历史交接词：`docs/handoffs/2026-11-18-rule-eval-reexam-baseline.md`

## 本次任务

实现“复述瘦身”：复述者只读义务清单（o1–o6），不读整条规则；用 27 份 v8 复述做 A/B，要求 162/162 item 一致、复述输入 ≤ full 的 50%、清单 ≤300 非空白字符。流程：spec → testcase → plan → 实现 → A/B → 报告；起点：plan Step 0（三项裁决回写）→ Step 1（清单生成器）。

## 范围依据

- 要读：`docs/superpowers/plans/2026-11-19-replay-slimming.md` §0–§10；`docs/superpowers/specs/2026-11-19-replay-slimming-design.md` §3（清单最小内容）、§5（失败面）、§6（验收判据）、§10–§12（互审与未决）；`docs/superpowers/specs/2026-11-19-replay-slimming-testcase.md` §2（用例索引）。
- 要读代码：`scripts/rule-exec.mjs:20-22`（`OBLIGATIONS` / `OBLIGATION_FIELDS`）、`scripts/rule-exec.mjs:450-474`（`validateReplay`）、`scripts/rule-exec.mjs:441`（`validateSelfCheck` 的 `na` 条件）。
- 勿重做：`scripts/rule-run.mjs` 的去犹豫门（已改、已重判）；rule-script demo 分支（已删，PRD/报告已在 `f462322`）；规则正文的 v10 定义（已提交，见 `a4c48ab`）。

## 开放问题

1. **R1-a 缓存键**；推断：选 B（规则内容 + 生成器版本/commit），依据 `docs/superpowers/specs/2026-11-19-replay-slimming-design.md:156` 与 `plan:9`；请用户：确认或纠正。
2. **R1-b 缓存落点**；推断：选 B（`tmp/checklist-cache/`），依据 `spec:157`、`plan:10`（避开仓内守卫）；请用户：确认或纠正。
3. **R2 回退记录落点**；推断：选 B（脚本写 §5 数据行 + §6.3 引用），依据 `spec:158`、`plan:11`（保持“脚本生成事实、AI 写判断”）；请用户：确认或纠正。

## 既定约束（不要重新讨论、不要重新选型）

- 不改规则正文、不改 `validateReplay`、不改复述者数量 —— `docs/superpowers/specs/2026-11-19-replay-slimming-design.md` §2 非目标。
- 每 run 3 份独立复述；复述输入不含 `selfCheck` —— `docs/superpowers/specs/2026-11-16-rule-four-dim-test-design-testcase.md:81`。
- 本轮只做复述瘦身：① describe/check 暂缓，② 去犹豫门已完成 —— `docs/reports/research/2026-11-19-rule-script-contract-demo.md` §7；精算席结论同源。
- 理解度/执行度通过门槛本轮不动 —— 同上；去犹豫门的改动只影响「犹豫是否否决」，不影响答案一致性与偏离键。
- 不 commit —— 本轮 `/write-spec-testcase-plan` 命令约束；提交由用户决定。

## 遗留裁决与留观项

- P2-1 / P2-2：A/B 比对缺可执行脚本、部分判据还不能一次判死 —— 来源：`docs/reports/review/2026-11-19-replay-slimming/delivery-audit.md` P2 表；收敛时机：Step 6 开工前。
- C08 一份漏选 D —— 来源：`docs/reports/evaluation/rule/20261119134916-evidence-before-conclusion-four-dim/rule-four-dim-report-DeepSeek-V4.1-Flash.md` §6.2；收敛时机：下次触碰 C08 题面或答案键时。
- 规则与判据两处维护（`claimSubject` 等代理）—— 来源：`docs/prd/20261119124900-rule-script-contract/index.md` §10.3；收敛时机：① 正式化时。

## 开工前先做

1. `git status --porcelain` 与 `git log -1 --oneline`：确认 HEAD=`f462322`、17 项未提交都是本轮文档/评测产物；有陌生改动先问用户。
2. 读 `docs/reports/review/2026-11-19-replay-slimming/delivery-audit.md` 的“结论”与 P2 表，确认 `P0=0 / P1=0`。
3. 读 `docs/superpowers/specs/2026-11-19-replay-slimming-design.md` §12，向用户确认 R1-a / R1-b / R2；按 `plan` Step 0 把 §10 S3 与 §11 N3/N11 回写为同一口径（三处一致）。
4. 读 `docs/superpowers/plans/2026-11-19-replay-slimming.md` §1，按 Step 1 实现 `checklist`；先跑 `node scripts/rule-exec.mjs checklist --rule evidence-before-conclusion`，确认 o1–o6 齐且非空白字符 ≤300。
5. 重跑 `npm run check`，确认仍是 `check 全部通过`（基线见元信息表）。

## 开场话术

读 `docs/handoffs/2026-11-19-replay-slimming-impl.md`，按交接词继续：先裁决 spec §12 的 R1-a / R1-b / R2，再实现复述瘦身。
