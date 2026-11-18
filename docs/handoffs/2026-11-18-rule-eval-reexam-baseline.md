# Session 交接：retro-skills → rule 四维评测下一轮重考（出真基线）（2026-11-18）

## 元信息

| 键 | 值 |
|---|---|
| 交接时间 | 2026-11-18 10:45（Asia/Shanghai） |
| 项目根 | d:\Seed\retro-skills |
| HEAD | f545773（docs: 统一「理解力题」为「理解度题」并移除进程级 factCache）；工作树：clean（`git status --short` 实查，10:44） |
| 验证基线 | `npm run check` exit 0：tests 998 / pass 996 / fail 0 / skipped 2（10:44 实跑）；`npm run doc:name` 命名检查通过（10:45 实跑） |
| 继任自 | docs/handoffs/2026-11-17-submission-trail-wrap-impl.md |
| 状态 | 可直开工，但有 4 个开放问题（第 1 题为开工第一问） |

## 项目定位

d:\Seed\retro-skills —— rule/skill/agent 的评测与治理仓库：规则建模数据区 + 机具脚本（scripts/*.mjs）+ 四维评测体系（理解度/执行度/token 成本/执行性能）。

## 现状

- 已完成（跨 2026-11-17 与 2026-11-18 两个 session，均已提交）：
  - 提交留痕：`record` 内嵌 precheck（机检/自证/机器绝对路径），rejected 落 `submissions/` 并 exit 1，run 与 accepted 双向链；一致性守卫进 check（scripts/check-exec-submissions.mjs）。
  - 一次通过判定：`firstPass`/`submissionCount` 由提交史派生（scripts/rule-exec.mjs 的 `deriveFirstPass`），按当前轮圈定。
  - 执行度五项：`scoreExecution` 派生，判 `manifest.executionScore`（scripts/rule-exec.mjs）。
  - 理解度叶子计分：`scoreUnderstanding` 派生，判 `manifest.understandingScore`（scripts/rule-run.mjs）。
  - 门接线：`overallStatus` 已把「一次通过未过 / 两维未满 100% / 理解度未判定叶」纳入 FAIL（scripts/rule-report.mjs 约 L396-432）。
  - 答案要素化包壳：scripts/wrap-answer.mjs；`record --elements`。
  - token 折算：`promptChars`/`completionChars`/`tokenEstimate`（exec 与理解两侧 record）；报告 §5 作答侧估算行。
  - 批量 CLI：`rule-run record/judge --file`（defaults 复用、单条失败不断批）。
  - 四维改名（理解力→理解度、执行力→执行度、token 消耗→token 成本）全量落地，含 senior-sdet 模型与渲染卡。
  - 复盘改进项 A/B/C 落地；复盘 §6.4 第 4 条 factCache 风险已消除（缓存移除）。
- 验证证据：见元信息表『验证基线』（单源，勿在此重复）。
- 提交状态：已 commit（hash 见元信息表『HEAD』）。
- 工作树异常：无。

## 过程记录

- 复盘账本：docs/after/20261117195000-rule-eval-glm-full-reexam-retrospective.md（先读 §6.2 并发/时间账、§6.3 ROI 清单；A/B/C 状态与 factCache 处置在 §4、§6.4）
- 提交留痕与计分 spec：docs/superpowers/specs/2026-11-17-execution-submission-trail-design.md（§1 口径、§2 数据结构、§3 机制、§5 验收、§7 待办、§8 包壳与调度）
- token 折算 spec：docs/superpowers/specs/2026-11-17-token-estimate-design.md（§2 公式、§3 统计范围、§5 落点）
- 理解度计分计划（已执行，复选框除 Commit 外均已勾）：docs/superpowers/plans/2026-11-18-understanding-leaf-score.md
- 上轮评测报告（旧口径基线）：docs/reports/evaluation/rule/20261117193538-evidence-before-conclusion-four-dim/rule-four-dim-report-glm-5.3-flash.md
- 历史交接词：docs/handoffs/2026-11-16-rule-four-dim-s1.md → docs/handoffs/2026-11-17-submission-trail-wrap-impl.md → 本份

## 本次任务

跑 `evidence-before-conclusion` 的下一轮四维评测，产出第一份带真实 `tokenEstimate`/`duration_ms`、`firstPass`、理解度/执行度百分比与门接线结论的报告；流程：①确认模型与 specVersion → ②批①3 考官×16 题（独立上下文）→ 批量 `record --file` + `judge --file` → ③批②9 个单任务执行者（写要素行 → `record --elements`，precheck 当场判）→ `judge` → ④批③27 份复述（3 组）→ `replay` → `judge` → ⑤`node scripts/rule-report.mjs --rule evidence-before-conclusion` → ⑥`npm run check` 收口；起点：环节①。

## 范围依据

- 要读：
  - docs/superpowers/specs/2026-11-17-execution-submission-trail-design.md §1（两维口径与门）、§3（record/judge/firstPass）、§8.3（派生红线）、§8.4（批次串行、9 个单任务执行者）、§8.5（23-26 分时间账）
  - docs/superpowers/specs/2026-11-17-token-estimate-design.md §2/§3/§5（char 口径、script 派生不计）
  - skills/rule-eval/SKILL.md 的「评测顺序」第 3–6 步、「判定口径」、「硬约束」
  - scripts/rule-run.mjs 的 `runRecordBatch`/`runJudgeBatch`（约 L378-461）与 `scoreUnderstanding`（约 L195-236）
  - scripts/rule-exec.mjs 的 `validateExecAnswer`（约 L199-222）、`recordExecRun`、`scoreExecution`
  - scripts/rule-report.mjs 的 `overallStatus`（约 L396-432）与 `buildUnderstandingSection`/`buildExecutionSection`
  - tools/docgen/models/rules/jsons/evidence-before-conclusion/{understanding,execution}/（manifest.json、leaves.json、questions.json、tasks.json 与 runs/）
- 勿重做：提交留痕与守卫（scripts/rule-exec.mjs、scripts/check-exec-submissions.mjs）、两项计分与门接线、批量 CLI、四维改名、路径守卫、Windows 中文回归测试、factCache 移除 —— 均已在 HEAD f545773 中实现并通过 check。

## 开放问题

1. **（开工第一问）本轮用哪个模型作答？**；推断：沿用 `glm-5.3-flash`（依据：上轮报告文件名 `rule-four-dim-report-glm-5.3-flash.md`，docs/reports/evaluation/rule/20261117193538-…/）；请用户：确认或指定其它模型。
2. **是否升 specVersion（v2 → v3）？**；推断：升 v3（依据：attempt 与 firstPass 均按轮圈定，见 scripts/rule-exec.mjs `deriveFirstPass` 与 scripts/rule-run.mjs `countAttempts`；不升版新 run 会与旧 run 同轮混算）；请用户：确认。若确认，需同时改 `tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/manifest.json` 的 `version` 与 `execution/tasks.json` 的 `version`（record 读 doc.version）。
3. **是否授权派子代理执行作答？**；推断：授权（依据：spec §8.4 已定批次串行、每批满载 3；流程已全部脚本化）；请用户：确认（3 考官 / 9 执行者 / 3 复述）。
4. **旧数据是否保留？**；推断：保留 9 份 legacy run 与旧 manifest 作历史证据（依据：守卫对无 `specVersion` 的 run 计 legacy、不判错，见 scripts/check-exec-submissions.mjs）；请用户：确认。

## 既定约束（不要重新讨论、不要重新选型）

- 9 个单任务执行者，不合并、不串做近形任务 —— spec §8.4 + 用户 2026-11-17 裁决（对称污染会虚增稳定性）。
- 批次串行、每批满载 3（批①考官 → 批②执行者 → 批③复述）—— spec §8.4（并发上限实测 3，两链并行不成立）。
- script 只派生排版层，不得代跑取数命令、不得代写结论 —— spec §8.3 红线。
- 机制件一律是前置门，不进分数；一次通过门 = 第 1 次提交即过全部适用机检 —— spec §1。
- 理解度/执行度放行线均 100%；`na` 与未判定叶单列、不稀释分母 —— spec §1 + scripts/rule-report.mjs `overallStatus`。
- 理解度侧不做留痕 —— spec §4。
- 3 份作答必须来自独立上下文，同一上下文跑 3 次不算 3/3 —— skills/rule-eval/SKILL.md 硬约束。
- 报告数据段只由脚本生成，AI 不手抄数字 —— skills/rule-eval/SKILL.md 硬约束。

## 遗留裁决与留观项

- 9 份 legacy run 无提交史：`firstPass=unknown`、执行度五项按 reasons 兜底 —— 来源：spec §3.4 + scripts/rule-exec.mjs `deriveFirstPass`；收敛时机：本轮重考后新 run 全部带提交史。
- 两维分数对旧 manifest 只就地派生、不回写历史文件 —— 来源：spec §3.4/§7；收敛时机：本轮 judge 后写入新 manifest。
- `token` 真值仍缺，只有 chars/4 估算 —— 来源：token spec §4；收敛时机：API 链路就绪后。
- 上轮 C01–C15 记 v3、C16 记 v4 并存 —— 来源：上轮报告 §6.3；收敛时机：本轮统一到新 specVersion。

## 开工前先做

1. `git status --short` 确认 clean、`git log --oneline -1` 确认 HEAD=f545773；实跑 `npm run check` 复核基线（对照：tests 998 / pass 996 / fail 0 / skipped 2，exit 0）
2. 读 docs/superpowers/specs/2026-11-17-execution-submission-trail-design.md §8.3/§8.4/§8.5 与 skills/rule-eval/SKILL.md「评测顺序」第 3–6 步，确认批次与红线
3. 读 tools/docgen/models/rules/jsons/evidence-before-conclusion/{understanding,execution}/manifest.json 与 tasks.json，确认当前 version 与已判定题数
4. 向用户确认开放问题 1–3（模型、specVersion、是否授权派 agent）后再派任何作答 agent
5. 若升版：改 understanding/manifest.json 与 execution/tasks.json 的 `version` 后，跑 `node scripts/rule-questions.mjs prompt --rule evidence-before-conclusion` 重渲染题面

## 开场话术

读 docs/handoffs/2026-11-18-rule-eval-reexam-baseline.md，按交接词继续：跑下一轮四维重考出真基线。注意：先确认开放问题 1–3（模型、specVersion、是否授权派 agent），未确认前不要派作答 agent。
