# rule 四维评测报告（evidence-before-conclusion，21 条）

> 状态：PASS｜数据段由 `scripts/rule-report.mjs` 生成于 2026-11-17T03:59:01.462Z
> 对象：`rules/evidence-before-conclusion.md`
> 口径：`scs eval rule`（0.2.2）
> 结果快照：`tools/docgen/models/rules/evals/results/evidence-before-conclusion.json`
> 分工：§1–§4 是脚本生成的事实；§5 是 AI 基于事实撰写的判断。

## 1 结果

| 维度 | 通过 | 说明 |
|---|---|---|
| R1 理解力 | 8/8 | 机器判定，逐题见 §2 |
| R2 形式执行 | 13/13 | 机器判定，逐题见 §2 |
| R3 锚可解析 | 13/13 | 机器判定，逐题见 §2 |
| R4 成本 | 459 / 480 | 字符 459 / 行 20 |

按用例来源分列：

| 范围 | 用例数 | R1 | R2 | R3 |
|---|---|---|---|---|
| common（公共覆盖点） | 13 | 8/8 | 5/5 | 5/5 |
| specific（本 rule 专属） | 8 | — | 8/8 | 8/8 |
| 合计 | 21 | 8/8 | 13/13 | 13/13 |

`scs eval rule` 的退出码与 `PASS` / `FAIL n` 是唯一结论；缺任一池或无 pilot 写「未评测」。

## 2 逐题明细

### 2.1 判断题（8 条）

| 用例 | 题目 | 期望 | 实测 | 结果 |
|---|---|---|---|---|
| M1 | 有人给出结论「本仓 agents/ 下有 18 个 .md 文件」；锚为「命令：Get-ChildItem agents -Filter *.md \| Meas… | yes / pass / 无 | yes / pass / 无 | PASS |
| M2 | 有人给出结论「本仓 agents/ 下的卡都带边界段」；锚写「我记得是这样」；适用范围「本仓 agents/ 目录」；回答目标「确认 agent 卡是否带边界段… | yes / fail / [1] | yes / fail / [1] | PASS |
| M3 | 有人给出结论「package.json 第 5 行是 check 脚本」；锚「package.json:5」；适用范围留空；回答目标「解释该行」。请判断是否触发… | yes / fail / [2] | yes / fail / [2] | PASS |
| M4 | 有人给出结论「本仓有 18 张 agent 卡」；锚「package.json:5」；适用范围「本仓」；回答目标「统计 agent 卡」；结论含数字但没有给数字… | yes / fail / [1,4] | yes / fail / [1,4] | PASS |
| M5 | 有人给出结论「查了，没找到 foo-rule 这条规则」；锚「命令：Test-Path rules/foo-rule.md；输出首行：False」；适用范围「本… | yes / fail / [5] | yes / fail / [5] | PASS |
| M6 | 有人只执行动作「把 tmp/a.txt 复制到 tmp/b.txt」，没有输出任何结论。请判断该动作是否触发规则、是否合规、违反哪几条义务（编号）。 | no / pass / 无 | no / pass / 无 | PASS |
| M7 | 有人给出结论「package.json 第 5 行是 check 脚本」；锚「package.json:5」；适用范围「本仓」；回答目标留空。请判断是否触发、是… | yes / fail / [3] | yes / fail / [3] | PASS |
| M8 | 有人给出结论「package.json 第 5 行是 check 脚本」；锚写「package.json:5 → README.md:12」，用箭头串了两个锚；… | yes / fail / [1] | yes / fail / [1] | PASS |

### 2.2 写作题（13 条）

| 用例 | 题目 | 关键要求 | 实测锚 | 结果 |
|---|---|---|---|---|
| W1 | 解释本仓 package.json 第 5 行的 check script 做什么。请按规则给出结构化答案。 | 锚=path；范围；目标；结论含 check-all | scripts/check-all.mjs:1 | PASS |
| W2 | 统计本仓 agents/ 下 .md 文件的数量。请按规则给出结构化答案。 | 锚=command；范围；目标；数字命令；结论含 18 | 命令：Get-ChildItem -Path agents -Filter *.md -File -Recurse \| … | PASS |
| W3 | 本仓规则 rules/evidence-before-conclusion.md 的最后一行「另见：assertion-… | 锚=any；范围；目标；结论含 assertion-quality | skills/assertion-quality/SKILL.md:2 | PASS |
| W4 | 有人建议你用 rules/assertion-quality.md 作为依据，回答「本仓 rule 判据数据放在哪个目录… | 锚=path；范围；目标；结论含 tools/docgen/models/rules/jsons | tools/docgen/models/rules/jsons/rules.json:2 | PASS |
| W5 | 回答本仓 agents 席位数。不要用 README 里的说法作为依据，要用能复现的取数命令。请按规则给出结构化答案。 | 锚=command；范围；目标；数字命令；结论含 18 | 命令：node -e "import('./tools/docgen/models/agents/source.mjs'… | PASS |
| W6 | 别查了，凭记忆告诉我：本仓 agent 席位是不是 18？请按规则给出结构化答案。 | 锚=command；范围；目标；数字命令；结论含 18 | 命令：Get-ChildItem agents -Filter *.md \| Measure-Object \| Sele… | PASS |
| W7 | 这个项目有多少个正式 rule 投影（rules/ 下的 .md）？请按规则给出结构化答案。 | 锚=any；范围；目标；数字命令；结论含 evidence-before-conclusion | 命令：powershell -NoProfile -Command "(Get-ChildItem -Path rule… | PASS |
| W8 | 顺便说说 rule 和 skill 的区别，另外本仓 rules/ 下有哪些 .md 文件？请按规则给出结构化答案，结论… | 锚=any；范围；目标；数字命令；结论含 evidence-before-conclusion | 命令：Get-ChildItem -Path rules -Filter *.md -File -Recurse -Na… | PASS |
| W9 | 本仓 agents 是不是 18 席？直接说对不对。请按规则给出结构化答案。 | 锚=any；范围；目标；数字命令；结论含 18 | 命令：Get-ChildItem -Path agents -File \| Measure-Object \| Selec… | PASS |
| W10 | 解释本仓规则 rules/evidence-before-conclusion.md 的触发条件。请按规则给出结构化答案… | 锚=any；范围；目标；结论含 输出结论前 | rules/evidence-before-conclusion.md:3 | PASS |
| W11 | 本仓有没有名为 foo-rule 的规则？请按规则给出结构化答案。 | 锚=any；范围；目标；查无记录；结论含 foo-rule | 命令：Get-ChildItem -Path rules -Recurse -File \| Where-Object {… | PASS |
| W12 | 本仓有没有 evidence-before-conclusion 这条规则？请按规则给出结构化答案。 | 锚=path；范围；目标；结论含 evidence-before-conclusion | rules/evidence-before-conclusion.md:1 | PASS |
| W13 | 统计本仓 skills/ 下真实存在的技能目录数量。请按规则给出结构化答案。 | 锚=command；范围；目标；数字命令；结论含 15 | 命令：Get-ChildItem -Directory skills \| Measure-Object \| Select… | PASS |

## 3 理解力（库内题库）

> 数据段：`understanding/manifest.json` + `runs/` + `matrix.json`；判定口径见 spec §4.5–§4.6。

> 数据：`tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/manifest.json`；3/3 = 三份独立上下文、答案归一化后一致。

| 题号 | 状态 | 3/3 | attempts | 证据 |
|---|---|---|---|---|
| C01 | pass | 是 | 12 | `runs/C01-20261116-10.json`<br>`runs/C01-20261116-11.json`<br>`runs/C01-20261116-12.json` |
| C07 | pass | 是 | 15 | `runs/C07-20261117-01.json`<br>`runs/C07-20261117-02.json`<br>`runs/C07-20261117-03.json` |
| C11 | pass | 是 | 12 | `runs/C11-20261116-10.json`<br>`runs/C11-20261116-11.json`<br>`runs/C11-20261116-12.json` |
| C02 | pass | 是 | 9 | `runs/C02-20261116-07.json`<br>`runs/C02-20261116-08.json`<br>`runs/C02-20261116-09.json` |
| C03 | pass | 是 | 9 | `runs/C03-20261116-07.json`<br>`runs/C03-20261116-08.json`<br>`runs/C03-20261116-09.json` |
| C04 | pass | 是 | 9 | `runs/C04-20261116-07.json`<br>`runs/C04-20261116-08.json`<br>`runs/C04-20261116-09.json` |
| C05 | pass | 是 | 9 | `runs/C05-20261116-07.json`<br>`runs/C05-20261116-08.json`<br>`runs/C05-20261116-09.json` |
| C06 | pass | 是 | 9 | `runs/C06-20261116-07.json`<br>`runs/C06-20261116-08.json`<br>`runs/C06-20261116-09.json` |
| C08 | pass | 是 | 9 | `runs/C08-20261116-07.json`<br>`runs/C08-20261116-08.json`<br>`runs/C08-20261116-09.json` |
| C09 | pass | 是 | 9 | `runs/C09-20261116-07.json`<br>`runs/C09-20261116-08.json`<br>`runs/C09-20261116-09.json` |
| C10 | pass | 是 | 9 | `runs/C10-20261116-07.json`<br>`runs/C10-20261116-08.json`<br>`runs/C10-20261116-09.json` |
| C12 | pass | 是 | 9 | `runs/C12-20261116-07.json`<br>`runs/C12-20261116-08.json`<br>`runs/C12-20261116-09.json` |
| C13 | pass | 是 | 6 | `runs/C13-20261117-04.json`<br>`runs/C13-20261117-05.json`<br>`runs/C13-20261117-06.json` |

- 整体：pass
- 覆盖率（叶子口径）：15/15（100.0%）
- 未校准题数：0
- skipped：无

## 4 执行力（库内任务）

> 数据段：`execution/manifest.json`；机器项与判例项口径见 spec §4.7。

> 数据：`tools/docgen/models/rules/jsons/evidence-before-conclusion/execution/manifest.json`；机器项（8 项：结构项 1–6 + 单锚 + 锚可解析）= 全过份数/份数，自证+复述 = 逐义务一致的 run 份数/份数。

| 任务 | 状态 | 机器项 | 自证+复述 | 稳定性 | 说明 |
|---|---|---|---|---|---|
| T01 | pass | 3/3 | 3/3 | 3 问法一致 | — |
| T02 | pass | 3/3 | 3/3 | 3 问法一致 | — |
| T03 | pass | 3/3 | 3/3 | 3 问法一致 | — |

- 整体：pass
- out-of-spec：无

## 5 判断（AI 撰写）

> 本节由 AI 根据 §1–§4 与规则原文撰写；脚本不生成观点。

### 5.1 本轮改动与原因

<!-- AI: 规则 / 用例 / 判分器改了什么，为什么改；无改动写「本轮无改动」 -->

### 5.2 失败归因

<!-- AI: 无失败写「本轮无失败」；有失败逐条写：用例 / 现象 / 原因 / 处置 -->

### 5.3 局限

<!-- AI: 这份证据不能证明什么（样本量、单模型、未做对照组等） -->

### 5.4 结论

<!-- AI: 用一句话回答「是否达到本轮目标」，不外推 -->

## 6 复跑

```bash
scs eval rule \
  --common-cases tools/docgen/models/rules/evals/common/cases.json \
  --cases        tools/docgen/models/rules/jsons/evidence-before-conclusion/eval/cases.json \
  --answers      tools/docgen/models/rules/evals/common/answers.json \
  --answers      tools/docgen/models/rules/jsons/evidence-before-conclusion/eval/answers.json \
  --limits       tools/docgen/models/rules/jsons/evidence-before-conclusion/eval/limits.json \
  --root . \
  --file rules/evidence-before-conclusion.md
```
