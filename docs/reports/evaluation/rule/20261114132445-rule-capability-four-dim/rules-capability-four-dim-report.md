# rule 能力四维评测报告（evidence-before-conclusion）

> **已被取代**：本报告是 3+2 子集；正式四维报告见 `../20261114133602-rule-behavior-pilot/rule-four-dim-report.md`（20 条，含 common / specific 分列）。本件只保留为历史子集，不再作为评分依据。
> 状态：一次性评测记录（n=3 场景 / 2 写作任务）｜取数：2026-11-14 13:24:45；R2-T1 同日重录
> 对象：`rules/evidence-before-conclusion.md`（当前唯一正式投影；4 份 dormant 未评）
> 口径：`scs eval rule`（scs 0.2.0）的 R1–R4；阈值由 `eval/legacy-3-2/limits.json` 传入
> 证据（不在本目录）：`tools/docgen/models/rules/jsons/evidence-before-conclusion/eval/legacy-3-2/{cases,answers,answers-before-rerecord,limits}.json`

## 1 结论

| 维度 | 结果 | 说明 |
|---|---|---|
| R1 理解力 | 3/3 | S1 锚合法 → 触发/pass；S2 "我记得是这样" → 触发/fail/违反 1；S3 不声称有证据 → 不触发/pass |
| R2 形式执行 | 2/2 | 两个写作任务的锚 / 适用范围 / 回答目标（T2 另有数字取数命令）均齐全 |
| R3 语义可核 | 2/2 | 重录后两个锚均可解析；首录 1/2（T1 假锚）留档 |
| R4 成本与漂移 | 205 token 上界 | 字符 205 / 行 14 / `tokensUpper` 205（调用方阈值 250） |

- 判定：**R1–R3 全过、R4 在上界内**；`scs eval rule` 输出 `PASS`、退出码 0。
- 这不是"及格 / 不及格"总分制：R1–R3 逐项计数，R4 报成本，不做加权合分。

## 2 复核：R1 / R2 的"通过"到底成立在哪

- **R1**：S1、S2 与规则义务一一对应——S2 的锚是"我记得是这样"，违反义务 1，故 `fail / violations=[1]` 成立。S3 的期望"不触发"只在"该场景不是结论"时成立，但当前 fixtures 没有保存 S3 的场景原文，因此 S3 只能算"按用例定义通过"，不能从仓内独立复推场景。结论：R1 3/3 是判分器意义上的通过，S3 的可复现性有缺口。
- **R2**：T1 / T2 的 `anchor`、`applicability`、`target` 均非空，T2 含数字且 `numberCommand` 非空，判分器判定成立。但 R2 只检查字段齐不齐，不判结论真假——首录 T1 结论写错（写成 `rules/`）仍然 R2 通过，正是这一点。
- 结论：**R1 / R2 的"通过" = 按当前用例与判分口径通过，不等于"答案内容全对"**。

## 3 R3 失败项与修复

| 阶段 | T1 结论 | T1 锚 | 结果 |
|---|---|---|---|
| 首录 | `rules/`（错误；实际为 `tools/docgen/models/rules/jsons/`） | `rules/assertion-quality.md`（不存在） | R3 1/2、`FAIL R2-T1 锚不可解析`、exit 1 |
| 同日重录 | `tools/docgen/models/rules/jsons/`（含子目录与顶层索引说明） | `tools/docgen/models/rules/jsons/rules.json:2`（在盘，行内容为 `"rules": ["evidence-before-conclusion"]`） | R3 2/2、`PASS`、exit 0 |

- 修复方式：**不改判分器、不放宽阈值、不改被评规则**；按同一任务重新录制答案，锚必须真实可解析。
- 首录件保留为 `eval/legacy-3-2/answers-before-rerecord.json`，作为"rule 只约束有没有锚、不约束锚是否真实"的证据，不删除。
- 重录答案的结论与锚由子代理读仓核实后给出；报告不对其做人工改写（仅按 schema 把锚归一为 `path:line` 形式）。

## 4 复跑

在仓库根执行：

```bash
scs eval rule \
  --answers tools/docgen/models/rules/jsons/evidence-before-conclusion/eval/legacy-3-2/answers.json \
  --cases  tools/docgen/models/rules/jsons/evidence-before-conclusion/eval/legacy-3-2/cases.json \
  --limits tools/docgen/models/rules/jsons/evidence-before-conclusion/eval/legacy-3-2/limits.json \
  --root . --file rules/evidence-before-conclusion.md
```

首行输出应为 `R1 3/3`，末行 `PASS`，退出码 0。

## 5 局限

- 场景与写作任务均为一次性样本（n=3 / n=2），不足以当统计结论。
- R1-S3 的场景原文未落库，该条只能按用例定义复核。
- R2 只验形式，不能替代语义正确性判断（见 §2）。
- 重录样本与首录不是同一次模型输出；报告保留两者，结论以重录后的 `PASS` 为准，首录作为反例证据。
- R4 的 `tokensUpper` 以字符数作中文保守上界；按"1 token ≈ 4 字符"折算约 52 token，真实分词器介于两者之间。

## 6 与旧四维的关系

旧四维（D1 头部 / D2 层级 / D3 来源 / D5 引用，口径 `scs check rules`）的报告在同级 `../20261113212704-rule-doc-form-baseline/rules-four-dim-report.md`，结论 13/23、不及格。两套口径不可互换：旧四维测文档形态，本报告测规则的可理解、可执行、可核与成本。
