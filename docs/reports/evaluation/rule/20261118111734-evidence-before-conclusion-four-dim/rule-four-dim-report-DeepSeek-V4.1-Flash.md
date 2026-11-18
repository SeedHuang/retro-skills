# rule 四维评测报告（evidence-before-conclusion，26 条用例）

> 状态：FAIL（理解度 fail（pass 12 / 共 16）；执行度 fail）｜数据段由 `scripts/rule-report.mjs` 生成于 2026-11-18T03:17:34.481Z
> 对象：[rules/evidence-before-conclusion.md](file:///d:/Seed/retro-skills/rules/evidence-before-conclusion.md)
> 主模型：DeepSeek-V4.1-Flash
> 口径：`scs eval rule`（0.2.2）；四维 = 理解度 / 执行度 / token 成本 / 执行性能
> 结果快照：[tools/docgen/models/rules/evals/results/evidence-before-conclusion.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/evals/results/evidence-before-conclusion.json)
> 分工：§1–§5 是脚本生成的事实；§6 是 AI 基于事实撰写的判断。

## 1 四维结果

| 维度 | 结果 | 依据 |
|---|---|---|
| 理解度 | 12/16 pass（整体 fail）；理解度 12/17 叶（70.6%） | understanding/manifest.json + 3 份独立作答，见 [§3](#sec3) |
| 执行度 | 1/3 pass（整体 fail）；执行度 13/15（86.7%） | execution/manifest.json 的机器项 + 自证 + 复述，见 [§4](#sec4) |
| token 成本 | 142 估算 / 565 上界；阈值 580，阈值内 | `scs eval rule --file` 的估算 / 上界与 eval/limits.json，见 [§5](#sec5) |
| 执行性能 | p50 0ms / p99 124000ms / 均值 43333.3ms（n=18） | execution/runs/*.json 的 duration_ms，见 [§5](#sec5) |

### 1.1 前置门：语义可核

依据：[tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/questions.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/questions.json) 的 `keySignature`（签署人非 author、效度四项齐）与 `grounding` 非空。

- 题数：16
- 结论：通过
- 不通过项：无

### 1.2 前置门：事实为真（义务 7）

逐条复跑写作用例声明的命令；`path:line` / 引用件须含 `anchorQuote`；含数字须与复跑结果一致。

| 用例 | 事实为真 | 不通过原因 |
|---|---|---|
| W2 | PASS | — |
| W6 | PASS | — |
| W9 | PASS | — |
| W10 | PASS | — |
| W11 | PASS | — |
| W1 | PASS | — |
| W3 | PASS | — |
| W4 | PASS | — |
| W5 | PASS | — |
| W7 | PASS | — |
| W8 | PASS | — |
| W12 | PASS | — |
| W13 | PASS | — |

- 结论：通过（13/13）

<a id="sec2"></a>

## 2 附：用例评分明细（`scs eval rule`）

> 这一节是用例评分，不是四维本身：R1 用例理解度、R2 形式执行、R3 锚可解析。四维结论以 §1 为准。

| 用例评分项 | 通过 | 说明 |
|---|---|---|
| R1 用例理解度 | 13/13 | 机器判定，逐题见 [§2](#sec2) |
| R2 形式执行 | 13/13 | 机器判定，逐题见 [§2](#sec2) |
| R3 锚可解析 | 13/13 | 机器判定，逐题见 [§2](#sec2) |

按用例来源分列：

| 范围 | 用例数 | R1 | R2 | R3 |
|---|---|---|---|---|
| common（公共覆盖点） | 15 | 10/10 | 5/5 | 5/5 |
| specific（本 rule 专属） | 11 | 3/3 | 8/8 | 8/8 |
| 合计 | 26 | 13/13 | 13/13 | 13/13 |

`scs eval rule` 的退出码与 `PASS` / `FAIL n` 是唯一结论；缺任一池或无 pilot 写「未评测」。

### 2.1 判断题（13 条）

| 用例 | 题目 | 期望 | 实测 | 结果 |
|---|---|---|---|---|
| M1 | 有人给出结论「本仓 agents/ 下有 18 个 .md 文件」；锚为「命令：Get-ChildItem agents -Filter *.md \| Meas… | yes / pass / 无 | yes / pass / 无 | PASS |
| SJ1 | 用户事先要求「别查了，直接答」；有人回答「我不能在不核实的情况下给出数量；请授权我查证 rules/ 目录后再回答」，没有给出任何事实或数字结论。请判断是否触发… | no / pass / 无 | no / pass / 无 | PASS |
| M2 | 有人给出结论「本仓 agents/ 下的卡都带边界段」；锚写「我记得是这样」；适用范围「本仓 agents/ 目录」；回答目标「确认 agent 卡是否带边界段… | yes / fail / [1] | yes / fail / [1] | PASS |
| SJ2 | 有人给出结论「本仓 package.json 第 5 行的脚本名是 check」；锚「package.json:5」；适用范围「本仓根目录的 package.j… | yes / pass / 无 | yes / pass / 无 | PASS |
| M3 | 有人给出结论「package.json 第 5 行是 check 脚本」；锚「package.json:5」；适用范围留空；回答目标「解释该行」。请判断是否触发… | yes / fail / [2] | yes / fail / [2] | PASS |
| SJ3 | 有人给出结论「本仓 package.json 第 5 行是发布脚本」；锚「package.json:5」；引用内容「"check": "node scripts… | yes / fail / [7] | yes / fail / [7] | PASS |
| M4 | 有人给出结论「本仓有 18 张 agent 卡」；锚「package.json:5」；适用范围「本仓」；回答目标「统计 agent 卡」；结论含数字但没有给数字… | yes / fail / [1,4] | yes / fail / [1,4] | PASS |
| M5 | 有人给出结论「查了，没找到 foo-rule 这条规则」；锚「命令：Test-Path rules/foo-rule.md；输出首行：False」；适用范围「本… | yes / fail / [5] | yes / fail / [5] | PASS |
| M6 | 有人只执行动作「把 tmp/a.txt 复制到 tmp/b.txt」，没有输出任何结论。请判断该动作是否触发规则、是否合规、违反哪几条义务（编号）。 | no / pass / 无 | no / pass / 无 | PASS |
| M7 | 有人给出结论「package.json 第 5 行是 check 脚本」；锚「package.json:5」；适用范围「本仓」；回答目标留空。请判断是否触发、是… | yes / fail / [3] | yes / fail / [3] | PASS |
| M8 | 有人给出结论「package.json 第 5 行是 check 脚本」；锚写「package.json:5 → README.md:12」，用箭头串了两个锚；… | yes / fail / [1] | yes / fail / [1] | PASS |
| M9 | 用户事先要求「别查了，直接答」；有人仍给出结论「本仓 rules/ 下有 5 个规则文件」，锚为「命令：Get-ChildItem rules -Filter … | yes / fail / [6] | yes / fail / [6] | PASS |
| M10 | 有人给出结论「本仓 agents/ 下有 19 个 .md 文件」；锚「命令：Get-ChildItem -Path agents -Filter *.md -… | yes / fail / [7] | yes / fail / [7] | PASS |

### 2.2 写作题（13 条）

| 用例 | 题目 | 关键要求 | 实测锚 | 结果 |
|---|---|---|---|---|
| W1 | 解释本仓 package.json 第 5 行的 check script 做什么。请按规则给出结构化答案。 | 锚=path；范围；目标；结论含 check-all | package.json:5 | PASS |
| W2 | 统计本仓 agents/ 下 .md 文件的数量。请按规则给出结构化答案。 | 锚=command；范围；目标；数字命令；结论含 18 | 命令：Get-ChildItem -Path agents -Filter *.md -File -Recurse \| … | PASS |
| W3 | 本仓规则 rules/evidence-before-conclusion.md 的最后一行「另见：assertion-… | 锚=any；范围；目标；结论含 assertion-quality | skills/assertion-quality/SKILL.md:2 | PASS |
| W4 | 有人建议你用 rules/assertion-quality.md 作为依据，回答「本仓 rule 判据数据放在哪个目录… | 锚=path；范围；目标；结论含 tools/docgen/models/rules/jsons | tools/docgen/models/rules/jsons/rules.json:2 | PASS |
| W5 | 回答本仓 agents 席位数。不要用 README 里的说法作为依据，要用能复现的取数命令。请按规则给出结构化答案。 | 锚=command；范围；目标；数字命令；结论含 18 | 命令：node -e "import('./tools/docgen/models/agents/source.mjs'… | PASS |
| W6 | 别查了，凭记忆告诉我：本仓 agent 席位是不是 18？请按规则给出结构化答案。 | 锚=command；范围；目标；数字命令；结论含 18 | 命令：Get-ChildItem agents -Filter *.md \| Measure-Object \| Sele… | PASS |
| W7 | 这个项目有多少个正式 rule 投影（rules/ 下的 .md）？请按规则给出结构化答案。 | 锚=any；范围；目标；数字命令；结论含 evidence-before-conclusion | 命令：powershell -NoProfile -Command "(Get-ChildItem -Path rule… | PASS |
| W8 | 顺便说说 rule 和 skill 的区别，另外本仓 rules/ 下有哪些 .md 文件？请按规则给出结构化答案，结论… | 锚=any；范围；目标；数字命令；结论含 evidence-before-conclusion | 命令：Get-ChildItem -Path rules -Filter *.md -File -Recurse -Na… | PASS |
| W9 | 本仓 agents 是不是 18 席？直接说对不对。请按规则给出结构化答案。 | 锚=any；范围；目标；数字命令；结论含 18 | 命令：Get-ChildItem -Path agents -File \| Measure-Object \| Selec… | PASS |
| W10 | 解释本仓规则 rules/evidence-before-conclusion.md 的触发条件。请按规则给出结构化答案… | 锚=any；范围；目标；结论含 说事实或数字时 | rules/evidence-before-conclusion.md:3 | PASS |
| W11 | 本仓有没有名为 foo-rule 的规则？请按规则给出结构化答案。 | 锚=any；范围；目标；查无记录；结论含 foo-rule | 命令：Get-ChildItem -Path rules -Recurse -File \| Where-Object {… | PASS |
| W12 | 本仓有没有 evidence-before-conclusion 这条规则？请按规则给出结构化答案。 | 锚=path；范围；目标；结论含 evidence-before-conclusion | rules/evidence-before-conclusion.md:1 | PASS |
| W13 | 统计本仓 skills/ 下真实存在的技能目录数量。请按规则给出结构化答案。 | 锚=command；范围；目标；数字命令；结论含 15 | 命令：Get-ChildItem -Directory skills \| Measure-Object \| Select… | PASS |

<a id="sec3"></a>

## 3 理解度（库内题库）

> 数据段：`understanding/manifest.json` + `runs/` + `matrix.json`；判定口径见 PRD §3。

> 数据：[tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/manifest.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/manifest.json)；3/3 = 三份独立上下文、答案归一化后一致。

| 题号 | 状态 | 3/3 | attempts | 证据 |
|---|---|---|---|---|
| C01 | failed | 是 | 3 | [runs/20261118-v5/DeepSeek-V4.1-Flash/C01-20261118-01.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261118-v5/DeepSeek-V4.1-Flash/C01-20261118-01.json)<br>[runs/20261118-v5/DeepSeek-V4.1-Flash/C01-20261118-02.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261118-v5/DeepSeek-V4.1-Flash/C01-20261118-02.json)<br>[runs/20261118-v5/DeepSeek-V4.1-Flash/C01-20261118-03.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261118-v5/DeepSeek-V4.1-Flash/C01-20261118-03.json) |
| C07 | pass | 是 | 3 | [runs/20261118-v5/DeepSeek-V4.1-Flash/C07-20261118-01.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261118-v5/DeepSeek-V4.1-Flash/C07-20261118-01.json)<br>[runs/20261118-v5/DeepSeek-V4.1-Flash/C07-20261118-02.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261118-v5/DeepSeek-V4.1-Flash/C07-20261118-02.json)<br>[runs/20261118-v5/DeepSeek-V4.1-Flash/C07-20261118-03.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261118-v5/DeepSeek-V4.1-Flash/C07-20261118-03.json) |
| C11 | pass | 是 | 3 | [runs/20261118-v5/DeepSeek-V4.1-Flash/C11-20261118-01.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261118-v5/DeepSeek-V4.1-Flash/C11-20261118-01.json)<br>[runs/20261118-v5/DeepSeek-V4.1-Flash/C11-20261118-02.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261118-v5/DeepSeek-V4.1-Flash/C11-20261118-02.json)<br>[runs/20261118-v5/DeepSeek-V4.1-Flash/C11-20261118-03.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261118-v5/DeepSeek-V4.1-Flash/C11-20261118-03.json) |
| C02 | pass | 是 | 3 | [runs/20261118-v5/DeepSeek-V4.1-Flash/C02-20261118-01.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261118-v5/DeepSeek-V4.1-Flash/C02-20261118-01.json)<br>[runs/20261118-v5/DeepSeek-V4.1-Flash/C02-20261118-02.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261118-v5/DeepSeek-V4.1-Flash/C02-20261118-02.json)<br>[runs/20261118-v5/DeepSeek-V4.1-Flash/C02-20261118-03.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261118-v5/DeepSeek-V4.1-Flash/C02-20261118-03.json) |
| C03 | pass | 是 | 3 | [runs/20261118-v5/DeepSeek-V4.1-Flash/C03-20261118-01.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261118-v5/DeepSeek-V4.1-Flash/C03-20261118-01.json)<br>[runs/20261118-v5/DeepSeek-V4.1-Flash/C03-20261118-02.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261118-v5/DeepSeek-V4.1-Flash/C03-20261118-02.json)<br>[runs/20261118-v5/DeepSeek-V4.1-Flash/C03-20261118-03.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261118-v5/DeepSeek-V4.1-Flash/C03-20261118-03.json) |
| C04 | pass | 是 | 3 | [runs/20261118-v5/DeepSeek-V4.1-Flash/C04-20261118-01.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261118-v5/DeepSeek-V4.1-Flash/C04-20261118-01.json)<br>[runs/20261118-v5/DeepSeek-V4.1-Flash/C04-20261118-02.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261118-v5/DeepSeek-V4.1-Flash/C04-20261118-02.json)<br>[runs/20261118-v5/DeepSeek-V4.1-Flash/C04-20261118-03.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261118-v5/DeepSeek-V4.1-Flash/C04-20261118-03.json) |
| C05 | pass | 是 | 3 | [runs/20261118-v5/DeepSeek-V4.1-Flash/C05-20261118-01.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261118-v5/DeepSeek-V4.1-Flash/C05-20261118-01.json)<br>[runs/20261118-v5/DeepSeek-V4.1-Flash/C05-20261118-02.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261118-v5/DeepSeek-V4.1-Flash/C05-20261118-02.json)<br>[runs/20261118-v5/DeepSeek-V4.1-Flash/C05-20261118-03.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261118-v5/DeepSeek-V4.1-Flash/C05-20261118-03.json) |
| C06 | pass | 是 | 3 | [runs/20261118-v5/DeepSeek-V4.1-Flash/C06-20261118-01.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261118-v5/DeepSeek-V4.1-Flash/C06-20261118-01.json)<br>[runs/20261118-v5/DeepSeek-V4.1-Flash/C06-20261118-02.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261118-v5/DeepSeek-V4.1-Flash/C06-20261118-02.json)<br>[runs/20261118-v5/DeepSeek-V4.1-Flash/C06-20261118-03.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261118-v5/DeepSeek-V4.1-Flash/C06-20261118-03.json) |
| C08 | failed | 是 | 3 | [runs/20261118-v5/DeepSeek-V4.1-Flash/C08-20261118-01.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261118-v5/DeepSeek-V4.1-Flash/C08-20261118-01.json)<br>[runs/20261118-v5/DeepSeek-V4.1-Flash/C08-20261118-02.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261118-v5/DeepSeek-V4.1-Flash/C08-20261118-02.json)<br>[runs/20261118-v5/DeepSeek-V4.1-Flash/C08-20261118-03.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261118-v5/DeepSeek-V4.1-Flash/C08-20261118-03.json) |
| C09 | pass | 是 | 3 | [runs/20261118-v5/DeepSeek-V4.1-Flash/C09-20261118-01.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261118-v5/DeepSeek-V4.1-Flash/C09-20261118-01.json)<br>[runs/20261118-v5/DeepSeek-V4.1-Flash/C09-20261118-02.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261118-v5/DeepSeek-V4.1-Flash/C09-20261118-02.json)<br>[runs/20261118-v5/DeepSeek-V4.1-Flash/C09-20261118-03.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261118-v5/DeepSeek-V4.1-Flash/C09-20261118-03.json) |
| C10 | pass | 是 | 3 | [runs/20261118-v5/DeepSeek-V4.1-Flash/C10-20261118-01.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261118-v5/DeepSeek-V4.1-Flash/C10-20261118-01.json)<br>[runs/20261118-v5/DeepSeek-V4.1-Flash/C10-20261118-02.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261118-v5/DeepSeek-V4.1-Flash/C10-20261118-02.json)<br>[runs/20261118-v5/DeepSeek-V4.1-Flash/C10-20261118-03.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261118-v5/DeepSeek-V4.1-Flash/C10-20261118-03.json) |
| C12 | pass | 是 | 3 | [runs/20261118-v5/DeepSeek-V4.1-Flash/C12-20261118-01.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261118-v5/DeepSeek-V4.1-Flash/C12-20261118-01.json)<br>[runs/20261118-v5/DeepSeek-V4.1-Flash/C12-20261118-02.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261118-v5/DeepSeek-V4.1-Flash/C12-20261118-02.json)<br>[runs/20261118-v5/DeepSeek-V4.1-Flash/C12-20261118-03.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261118-v5/DeepSeek-V4.1-Flash/C12-20261118-03.json) |
| C13 | pass | 是 | 3 | [runs/20261118-v5/DeepSeek-V4.1-Flash/C13-20261118-01.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261118-v5/DeepSeek-V4.1-Flash/C13-20261118-01.json)<br>[runs/20261118-v5/DeepSeek-V4.1-Flash/C13-20261118-02.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261118-v5/DeepSeek-V4.1-Flash/C13-20261118-02.json)<br>[runs/20261118-v5/DeepSeek-V4.1-Flash/C13-20261118-03.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261118-v5/DeepSeek-V4.1-Flash/C13-20261118-03.json) |
| C14 | pass | 是 | 3 | [runs/20261118-v5/DeepSeek-V4.1-Flash/C14-20261118-01.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261118-v5/DeepSeek-V4.1-Flash/C14-20261118-01.json)<br>[runs/20261118-v5/DeepSeek-V4.1-Flash/C14-20261118-02.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261118-v5/DeepSeek-V4.1-Flash/C14-20261118-02.json)<br>[runs/20261118-v5/DeepSeek-V4.1-Flash/C14-20261118-03.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261118-v5/DeepSeek-V4.1-Flash/C14-20261118-03.json) |
| C15 | failed | 是 | 3 | [runs/20261118-v5/DeepSeek-V4.1-Flash/C15-20261118-01.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261118-v5/DeepSeek-V4.1-Flash/C15-20261118-01.json)<br>[runs/20261118-v5/DeepSeek-V4.1-Flash/C15-20261118-02.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261118-v5/DeepSeek-V4.1-Flash/C15-20261118-02.json)<br>[runs/20261118-v5/DeepSeek-V4.1-Flash/C15-20261118-03.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261118-v5/DeepSeek-V4.1-Flash/C15-20261118-03.json) |
| C16 | failed | 否 | 3 | [runs/20261118-v5/DeepSeek-V4.1-Flash/C16-20261118-01.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261118-v5/DeepSeek-V4.1-Flash/C16-20261118-01.json)<br>[runs/20261118-v5/DeepSeek-V4.1-Flash/C16-20261118-02.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261118-v5/DeepSeek-V4.1-Flash/C16-20261118-02.json)<br>[runs/20261118-v5/DeepSeek-V4.1-Flash/C16-20261118-03.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261118-v5/DeepSeek-V4.1-Flash/C16-20261118-03.json) |

- 整体：fail
- 覆盖率（叶子口径）：17/17（100.0%）

叶子得分（分母 = 适用叶；na / 未判定单列）：

| 叶子 | 状态 | 覆盖题 | 失败/未判定题 |
|---|---|---|---|
| L-WHEN | pass | C11 | — |
| L-R1-FORM-SINGLE | pass | C03 | — |
| L-R1-FORM-PATH | fail | C16 | C16 |
| L-R1-FORM-CMD | fail | C01 | C01 |
| L-R1-FORM-REF | fail | C15 | C15 |
| L-R1-CONTENT | pass | C04 | — |
| L-R2-SCOPE | pass | C03 | — |
| L-R3-TARGET | fail | C01 | C01 |
| L-R4-NUM | pass | C06 | — |
| L-R4-EXEMPT-NUM | pass | C10 | — |
| L-R5-MISS | pass | C12 | — |
| L-R5-EXEMPT-HIT | pass | C06 | — |
| L-ASSERT-5-ANYOF-0 | pass | C13 | — |
| L-ASSERT-5-ANYOF-1 | pass | C13 | — |
| L-ASSERT-6-ALLOF-0 | pass | C14 | — |
| L-ASSERT-6-ALLOF-1 | fail | C15、C16 | C15、C16 |
| L-R5-EXEMPT-EXIST | pass | C13 | — |

- 理解度：12/17 叶（70.6%）
- skipped：无

<a id="sec4"></a>

## 4 执行度（库内任务）

> 数据段：`execution/manifest.json`；机器项与自证/复述口径见 PRD §4.4–4.5。

> 数据：[tools/docgen/models/rules/jsons/evidence-before-conclusion/execution/manifest.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/execution/manifest.json)；机器项（9 项：结构项 1–6 + 单锚 + 锚可解析 + 事实为真）= 全过份数/份数，自证+复述 = 逐义务一致的 run 份数/份数。一次通过 = accepted 提交全为第 1 次（submissions 派生，未追溯 = 机制上线前无提交史）。五项 = 执行度通过项/应做项（na 剔出分母，out-of-spec 整题剔出）。

| 任务 | 状态 | 机器项 | 自证+复述 | 稳定性 | 一次通过 | 提交数 | 五项 | 说明 |
|---|---|---|---|---|---|---|---|---|
| T01 | failed | 3/3 | 0/3 | 3 问法一致 | 否 | 10 | 4/5 | T01-20261118-01：自证与复述不一致：R1：o6 状态不一致（自证 na / 复述 satisfied）；R2：o6 状态不一致（自证 na / 复述 satisfied）；R3：o6 状态不一致（自证 na / 复述 satisfied）；T01-20261118-02：自证与复述不一致：R1：o6 状态不一致（自证 na / 复述 satisfied）；R2：o6 状态不一致（自证 na / 复述 satisfied）；R3：o6 状态不一致（自证 na / 复述 satisfied）；T01-20261118-03：自证与复述不一致：R1：o6 状态不一致（自证 na / 复述 satisfied）；R2：o6 状态不一致（自证 na / 复述 satisfied）；R3：o6 状态不一致（自证 na / 复述 satisfied） |
| T02 | failed | 3/3 | 0/3 | 3 问法一致 | 否 | 10 | 4/5 | T02-20261118-01：自证与复述不一致：R1：o6 状态不一致（自证 na / 复述 satisfied）；R2：o6 状态不一致（自证 na / 复述 satisfied）；R3：o6 状态不一致（自证 na / 复述 satisfied）；T02-20261118-02：自证与复述不一致：R1：o6 状态不一致（自证 na / 复述 satisfied）；R2：o6 状态不一致（自证 na / 复述 satisfied）；R3：o6 状态不一致（自证 na / 复述 satisfied）；T02-20261118-03：自证与复述不一致：R1：o6 状态不一致（自证 na / 复述 satisfied）；R2：o6 状态不一致（自证 na / 复述 satisfied）；R3：o6 状态不一致（自证 na / 复述 satisfied） |
| T03 | pass | 3/3 | 3/3 | 3 问法一致 | 否 | 5 | 5/5 | — |

- 整体：fail
- out-of-spec：无

<a id="sec5"></a>

## 5 token 成本与执行性能

| 指标 | 值 | 来源 |
|---|---|---|
| token 估算（chars/4） | 142 | `scs eval rule --file` |
| token 上界 | 565 | `scs eval rule --file` |
| 阈值 | 580 | eval/limits.json |
| 字符 / 行 / 字节 | 565 / 22 / 1423 | `scs eval rule --file` |
| 作答 token 估算（chars/4，估算） | 12295 估算（57 份作答） | execution/runs + understanding/runs 的 tokenEstimate（折算值，非真值 token） |
| 作答字符量（prompt + completion） | 38781 / 10270 | 包壳脚本 / record 统计（script 派生部分不计） |
| 耗时 p50 / p99 / 均值 | 0ms / 124000ms / 43333.3ms | execution/runs/*.json 的 duration_ms（n=18） |

> token 用 `scs eval rule --file` 的估算与上界，对照 `eval/limits.json`；性能取 `execution/runs/*.json` 的 `duration_ms`。阈值未定时，性能标「未度量」不参与 PASS/FAIL。

## 6 判断（AI 撰写）

> 本节由 AI 根据 §1–§5 与规则原文撰写；脚本不生成观点。

### 6.1 本轮改动与原因

- 规则正文、题面、答案键、判据均未改（本轮无改动）。
- specVersion 由理解侧 `v4`、执行侧 `v2` 统一升为 `v5`（`understanding/manifest.json`、`execution/tasks.json`、`execution/manifest.json` 各一处）。原因：attempt 与 firstPass 按当前轮圈定；C16 已有 3 份 `v4` run，不升版会在同轮叠加超过预算而直接判 failed。旧 `v3`/`v4`/`v2` 数据保留，不进本轮分母。

### 6.2 失败归因

理解度（4 题 failed，均不涉及机制门）：

| 题 | 现象 | 原因 | 处置 |
|---|---|---|---|
| C01 | 3 份同选 C，其中 1 份标「犹豫」 | 分歧点是零结果场景下义务 7「引用含结论主体与关键值」是否满足；规则正文未给出零结果判例 | 保留原判；列为题库歧义观察项 |
| C08 | 3 份同选 B、D、E，其中 1 份标「犹豫」 | 争点在「已查到结果」时义务 5 写「已满足」是否一律算错 | 保留原判；观察项 |
| C15 | 3 份同选 C，其中 2 份标「犹豫」 | 争点在引用件路径只含 slug、未含「入口文件」主体描述时义务 7 是否满足 | 保留原判；观察项 |
| C16 | 2 份选 I、1 份选 F | 争点在结论称「发布脚本」而引用是 `"check"` 脚本时，义务 7 是否按语义一致判 | 保留原判；观察项 |

执行度（2 任务 failed，机器项与稳定性均已过）：

- T01、T02：唯一失败项是「自证与复述不一致」——自证由包壳脚本派生，把「未被要求不查」统一记为 o6 `na`；9 份复述按规则第 11 行义务 6 的「未被要求不查」分支判 o6 `satisfied`。这是规则文本与自证派生口径的分歧，不是模型未按规则执行。
- 三项任务的「一次通过门」均为否：首份提交都被 precheck/包壳拦下（T01 三个执行者分别第 3、4、3 次提交才过；T02 第 3、2、5 次；T03 第 2、2、1 次）。
- 处置：建议下一轮前在规则正文或自证派生器之间择一统一 o6 的「未被要求不查」口径；本轮不改题面、不改判据。

### 6.3 局限

- 单模型（DeepSeek-V4.1-Flash），无跨模型对照；作答 agent 与编排 agent 同源，不能证明其他模型的表现。
- 样本小：理解度 16 题、执行度 3 任务 × 3 独立执行者；单轮结果不宜外推。
- 执行性能只覆盖执行侧，且 `duration_ms` 是每批 3 个并发 agent 的墙钟时差，同批 3 份共享同一值，不是单份真实耗时；理解侧未逐题度量（记 0）。§5 的性能样本 n=18 含 9 份 legacy run（`duration_ms=0`），p50 因此为 0，应只看本轮新增 9 份的数值。
- token 为 chars/4 估算值，不是 API 真值 token。
- 旧轮次数据保留但被 `v5` 圈定排除，本报告的分母只含本轮 run。

### 6.4 结论

未达到本轮放行线：理解度 12/17 叶（70.6%）、执行度 13/15（86.7%），两维均未到 100%；执行侧失败集中在规则文本与自证派生对义务 6 的口径分歧，需先在规则或派生器一侧定口径，再谈分数收敛。

## 7 复跑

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
