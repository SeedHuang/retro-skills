# Session 交接：retro-skills → 提交留痕+包壳方案实现（2026-11-17）

## 元信息

| 键 | 值 |
|---|---|
| 交接时间 | 2026-11-17 21:56（Asia/Shanghai） |
| 项目根 | d:\Seed\retro-skills |
| HEAD | 7d917f7（docs: 更新规则运行结果说明及清理旧测试数据）；工作树：未提交 3 项——`M docs/after/20261117195000-rule-eval-glm-full-reexam-retrospective.md`、`M docs/superpowers/specs/2026-11-17-execution-submission-trail-design.md`、`?? docs/superpowers/specs/2026-11-17-token-estimate-design.md`（git status --short 实查，21:55） |
| 验证基线 | `npm run check` 全部通过 exit 0：tests 966 / pass 964 / fail 0 / skipped 2（21:54–21:55 实跑）；`npm run doc:name` 命名检查通过（21:47 实跑）；machine-paths ok（123 个文件，check 内段） |
| 继任自 | docs/handoffs/2026-11-16-rule-four-dim-s1.md（同主题最近一份；本 session 开工时未从任何 handoff 显式接续，由压缩对话续接） |
| 状态 | 可直开工，但有 3 个开放问题（见「开放问题」，第 1 题为开工第一问） |

## 项目定位

d:\Seed\retro-skills —— rule/skill/agent 的评测与治理仓库：规则建模数据区 + 机具脚本（scripts/*.mjs）+ 四维评测体系（理解度/执行度/token 成本/执行性能）。

## 现状

- 已完成（本 session）：
  - 提交留痕 spec 升 v2：[docs/superpowers/specs/2026-11-17-execution-submission-trail-design.md](../superpowers/specs/2026-11-17-execution-submission-trail-design.md)——v1（§1 口径/§2 数据结构/§3 机制/§5 验收）+ 新补 §8 提效方案（答案要素化+script 包壳、派生边界红线、批次串行调度、全链时间账 23-26 分修正、token 补账）。
  - token 折算 spec 新建：[docs/superpowers/specs/2026-11-17-token-estimate-design.md](../superpowers/specs/2026-11-17-token-estimate-design.md)——`tokenEstimate = ceil((promptChars+completionChars)/4)`，系数沿用 scs chars/4 口径，折算对象是 agent 生成内容（script 包壳派生部分 0 token 不计）。
  - 实测取证（当日，同机同题 T01）：手写完整 JSON 39.2 秒/1259 字符 → 要素化+包壳 15.1 秒/575 字符（anchor 也派生后 273）；取数命令本身 46.5ms（Measure-Command）。依据已写入 spec §8.2。
  - 执行性能「未度量」根因已定位：9 份执行 run 与 48 份理解 run 的 `duration_ms`/`token` 全为 0（record 时未采集），报告按规则如实标「未度量」（[报告 §1/§5/§6.3](../reports/evaluation/rule/20261117193538-evidence-before-conclusion-four-dim/rule-four-dim-report-glm-5.3-flash.md)）。
- 验证证据：见元信息表『验证基线』（单源，勿在此重复）。
- 提交状态：上述 3 个文件未提交，由用户自行 commit。
- 工作树异常：无（仅上述预期改动）。
- 注意：复盘文档 `docs/after/20261117195000-rule-eval-glm-full-reexam-retrospective.md` 的 §3/§6/§6.7 并发修正处于**回退态**（用户指示「先讨论，讨论好一起改」）——工作树的 M 是该文件更早轮次的其他改动。

## 过程记录

- 复盘账本：docs/after/20261117195000-rule-eval-glm-full-reexam-retrospective.md（先读 §6 联审提效方案与 §6.3 ROI 清单；§6.7 两张 Mermaid 图当前是**回退后旧版**，与 spec §8.4 不一致属预期，待用户确认后同步）
- 提交留痕 spec：docs/superpowers/specs/2026-11-17-execution-submission-trail-design.md（定稿 v2，全文）
- token 折算 spec：docs/superpowers/specs/2026-11-17-token-estimate-design.md（定稿 v1，待实现）
- 本轮评测报告：docs/reports/evaluation/rule/20261117193538-evidence-before-conclusion-four-dim/rule-four-dim-report-glm-5.3-flash.md（PASS：理解度 16/16、执行度 3/3、事实门 13/13）
- 历史交接词链：docs/handoffs/2026-11-16-rule-four-dim-s1.md → 本份（docs/handoffs/2026-11-17-submission-trail-wrap-impl.md）

## 本次任务

实现「提交留痕 + 一次通过判定 + 答案要素化包壳 + tokenEstimate」机制；流程：①exec run 补 specVersion 字段 → ②record 内嵌 precheck + submissions 落账（spec §2/§3）→ ③一致性守卫进 npm run check（spec §3.2）→ ④firstPass 派生 + 报告 §4 列（spec §3.3）→ ⑤wrap-answer 转正进 scripts/（spec §8.1）→ ⑥tokenEstimate/duration_ms 真实记录（token spec §5 + spec §8.6）→ ⑦复盘文档 §3/§6/§6.7 并发修正落盘（随实现一起，待用户确认）→ ⑧`npm run check` 全绿收口。起点：环节①（无已闭环前置；实现顺序依据 spec §7 待办）。

## 范围依据

- 要读：
  - docs/superpowers/specs/2026-11-17-execution-submission-trail-design.md 全文（重点 §2.2 字段表、§3 机制 4 条、§5 验收判据、§8.1 方案与 §8.3 红线）
  - docs/superpowers/specs/2026-11-17-token-estimate-design.md 全文（§2 口径、§3 统计范围、§5 实现落点）
  - scripts/rule-exec.mjs 的 record 段（约行 168-201）与 judge 段（约行 345 起）——record 目前只查字段+selfCheck，judge 才跑 machineItems，precheck 前移就是把这个调用挪进 record
  - scripts/lib/fact-check.mjs:26-37（GBK→UTF-8 修复处，改进项 C 回归测试的目标）
  - scripts/check-all.mjs 分段结构（一致性守卫的接入点）
- 勿重做：理解力侧留痕（spec §4 明确不做）；机器项判据语义（spec §6 零改动）；「12-15 分」时间预估（已被 spec §8.5 修正为 23-26 分，别按旧数说话）。

## 开放问题

1. **（开工第一问）9 个执行者是否合并为 3 个 agent 各做 3 任务？**；推断：维持 9 个单任务执行者（依据 spec §8.4：同序做近形任务产生对称污染，虚增稳定性，第④⑤项测量失效；实测单题 15-39 秒，合并省时有限）；请用户：确认或纠正。
2. 「≤10 分钟」目标与 23-26 分物理下限的取舍（减题/减样本/换更快模型）；推断：接受 23-26 分不动质量（依据 spec §8.5：理解作答批 ~19 分实测压不动）；请用户：拍板。
3. 复盘文档 §3/§6/§6.7 的并发修正何时落盘；推断：随本次实现完成后一起改（用户原话「先讨论，讨论好如果不对，一起改」）；请用户：确认时机。

## 既定约束（不要重新讨论、不要重新选型）

- script 只许派生排版层，不得代跑取数命令、不得代写结论——否则 3 执行者答案逐字节相同，④⑤两项失效 —— spec §8.3 红线
- 机制件一律是前置门不进分数；一次通过门 = 第 1 次提交即过全部适用机检，第 2 次及以后 = 不合格（次数只作诊断）—— spec §1
- 并发上限实测 3；两链并行不成立，改批次串行每批满载 3 —— spec §8.4（用户实测指出）
- rejected 提交不计入 attempts 预算（预算管作答重考，留痕管提交历史，分账）—— spec §6
- 理解力侧不做留痕 —— spec §4
- tokenEstimate 系数统一 chars/4、与真值 token 字段分离、报告须标「估算」 —— token spec §2/§4
- 3 份作答必须来自独立上下文，同一上下文跑 3 次不算 3/3 —— skills/rule-eval/SKILL.md:88
- 评测资产不得含机器绝对路径（machine-paths 守卫） —— scripts/check-machine-paths.mjs
- 报告数据段只由脚本生成，AI 不手抄数字 —— skills/rule-eval/SKILL.md:92

## 遗留裁决与留观项

- 执行性能/token 维度「未度量」占位 —— 来源：报告 §5 + spec §8.6；收敛时机：本次任务环节⑥落地后，下轮重考出真基线
- C01–C15 run 记 specVersion v3、C16 记 v4，manifest 版本 v4 并存 —— 来源：报告 §6.3；收敛时机：下轮全量重考统一版本
- 复盘 §6.7 流程图与 spec §8.4 暂不一致（回退态） —— 来源：本 session 用户指示；收敛时机：开放问题 3 拍板后

## 开工前先做

1. `git status --short` 确认工作树与本表一致；实跑 `npm run check` 复核基线（对照：tests 966 / pass 964 / fail 0 / skipped 2，exit 0）
2. 读 docs/superpowers/specs/2026-11-17-execution-submission-trail-design.md 全文 + docs/superpowers/specs/2026-11-17-token-estimate-design.md 全文
3. 读 scripts/rule-exec.mjs record/judge 两段与 scripts/check-all.mjs 分段结构，画出 precheck 前移与守卫接入点
4. 向用户确认开放问题 1（执行者派发结构）与 3（复盘落盘时机）后再动工
5. 按本次任务流程环节①→⑧顺序实现；每步完成后跑对应验收（spec §5 四条 + token spec §5.4）

## 开场话术

读 docs/handoffs/2026-11-17-submission-trail-wrap-impl.md，按交接词继续：实现「提交留痕+一次通过判定+答案要素化包壳+tokenEstimate」机制。注意：先确认开放问题 1（9 执行者是否合并为 3）再动工。
