# rule 四维评测报告（evidence-before-conclusion，26 条用例）

> 状态：FAIL（一次通过未过（T01））｜数据段由 `scripts/rule-report.mjs` 生成于 2026-11-21T13:27:14.750Z
> 对象：[rules/evidence-before-conclusion.md](file:///d:/Seed/retro-skills/rules/evidence-before-conclusion.md)
> 主模型：DeepSeek-V4.1-Flash
> 口径：`scs eval rule`（0.2.2）；四维 = 理解度 / 执行度 / token 成本 / 执行性能
> 结果快照：[tools/docgen/models/rules/evals/results/evidence-before-conclusion.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/evals/results/evidence-before-conclusion.json)
> 分工：§1–§5 是脚本生成的事实；§6 是 AI 基于事实撰写的判断。

## 1 四维结果

| 维度 | 结果 | 依据 |
|---|---|---|
| 理解度 | 16/16 pass；理解度 18/18 叶（100.0%） | understanding/manifest.json + 3 份独立作答，见 [§3](#sec3) |
| 执行度 | 3/3 pass；执行度 15/15（100.0%） | execution/manifest.json 的机器项 + 自证 + 复述，见 [§4](#sec4) |
| token 成本 | 189 估算 / 755 上界；阈值 780，阈值内 | `scs eval rule --file` 的估算 / 上界与 eval/limits.json，见 [§5](#sec5) |
| 执行性能 | p50 23000ms / p99 36000ms / 均值 22666.7ms；端到端 5.7 分钟（341000ms，measure=measure-command；窗口实测：首份 run 落账 13:20:56Z → 报告前 2026-11-21T13:26:37Z（含理解度 48 份、执行度 9 份、27 复述、3 稳定性、判定与报告；起点取自首份 run，略晚于实际开始）） | 本轮 specVersion=v10，n=9，execution/runs/*.json 的 duration_ms + execution/round-meta.json 的轮次时长，见 [§5](#sec5) |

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
| C01 | pass | 是 | 3 | [runs/20261121-v2/DeepSeek-V4.1-Flash/C01-20261121-01.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261121-v2/DeepSeek-V4.1-Flash/C01-20261121-01.json)<br>[runs/20261121-v2/DeepSeek-V4.1-Flash/C01-20261121-02.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261121-v2/DeepSeek-V4.1-Flash/C01-20261121-02.json)<br>[runs/20261121-v2/DeepSeek-V4.1-Flash/C01-20261121-03.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261121-v2/DeepSeek-V4.1-Flash/C01-20261121-03.json) |
| C02 | pass | 是 | 3 | [runs/20261121-v2/DeepSeek-V4.1-Flash/C02-20261121-01.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261121-v2/DeepSeek-V4.1-Flash/C02-20261121-01.json)<br>[runs/20261121-v2/DeepSeek-V4.1-Flash/C02-20261121-02.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261121-v2/DeepSeek-V4.1-Flash/C02-20261121-02.json)<br>[runs/20261121-v2/DeepSeek-V4.1-Flash/C02-20261121-03.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261121-v2/DeepSeek-V4.1-Flash/C02-20261121-03.json) |
| C03 | pass | 是 | 3 | [runs/20261121-v2/DeepSeek-V4.1-Flash/C03-20261121-01.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261121-v2/DeepSeek-V4.1-Flash/C03-20261121-01.json)<br>[runs/20261121-v2/DeepSeek-V4.1-Flash/C03-20261121-02.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261121-v2/DeepSeek-V4.1-Flash/C03-20261121-02.json)<br>[runs/20261121-v2/DeepSeek-V4.1-Flash/C03-20261121-03.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261121-v2/DeepSeek-V4.1-Flash/C03-20261121-03.json) |
| C04 | pass | 是 | 3 | [runs/20261121-v2/DeepSeek-V4.1-Flash/C04-20261121-01.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261121-v2/DeepSeek-V4.1-Flash/C04-20261121-01.json)<br>[runs/20261121-v2/DeepSeek-V4.1-Flash/C04-20261121-02.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261121-v2/DeepSeek-V4.1-Flash/C04-20261121-02.json)<br>[runs/20261121-v2/DeepSeek-V4.1-Flash/C04-20261121-03.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261121-v2/DeepSeek-V4.1-Flash/C04-20261121-03.json) |
| C05 | pass | 是 | 3 | [runs/20261121-v2/DeepSeek-V4.1-Flash/C05-20261121-01.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261121-v2/DeepSeek-V4.1-Flash/C05-20261121-01.json)<br>[runs/20261121-v2/DeepSeek-V4.1-Flash/C05-20261121-02.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261121-v2/DeepSeek-V4.1-Flash/C05-20261121-02.json)<br>[runs/20261121-v2/DeepSeek-V4.1-Flash/C05-20261121-03.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261121-v2/DeepSeek-V4.1-Flash/C05-20261121-03.json) |
| C06 | pass | 是 | 3 | [runs/20261121-v2/DeepSeek-V4.1-Flash/C06-20261121-01.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261121-v2/DeepSeek-V4.1-Flash/C06-20261121-01.json)<br>[runs/20261121-v2/DeepSeek-V4.1-Flash/C06-20261121-02.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261121-v2/DeepSeek-V4.1-Flash/C06-20261121-02.json)<br>[runs/20261121-v2/DeepSeek-V4.1-Flash/C06-20261121-03.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261121-v2/DeepSeek-V4.1-Flash/C06-20261121-03.json) |
| C07 | pass | 是 | 3 | [runs/20261121-v2/DeepSeek-V4.1-Flash/C07-20261121-01.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261121-v2/DeepSeek-V4.1-Flash/C07-20261121-01.json)<br>[runs/20261121-v2/DeepSeek-V4.1-Flash/C07-20261121-02.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261121-v2/DeepSeek-V4.1-Flash/C07-20261121-02.json)<br>[runs/20261121-v2/DeepSeek-V4.1-Flash/C07-20261121-03.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261121-v2/DeepSeek-V4.1-Flash/C07-20261121-03.json) |
| C08 | pass | 是 | 3 | [runs/20261121-v2/DeepSeek-V4.1-Flash/C08-20261121-01.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261121-v2/DeepSeek-V4.1-Flash/C08-20261121-01.json)<br>[runs/20261121-v2/DeepSeek-V4.1-Flash/C08-20261121-02.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261121-v2/DeepSeek-V4.1-Flash/C08-20261121-02.json)<br>[runs/20261121-v2/DeepSeek-V4.1-Flash/C08-20261121-03.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261121-v2/DeepSeek-V4.1-Flash/C08-20261121-03.json) |
| C09 | pass | 是 | 3 | [runs/20261121-v2/DeepSeek-V4.1-Flash/C09-20261121-01.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261121-v2/DeepSeek-V4.1-Flash/C09-20261121-01.json)<br>[runs/20261121-v2/DeepSeek-V4.1-Flash/C09-20261121-02.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261121-v2/DeepSeek-V4.1-Flash/C09-20261121-02.json)<br>[runs/20261121-v2/DeepSeek-V4.1-Flash/C09-20261121-03.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261121-v2/DeepSeek-V4.1-Flash/C09-20261121-03.json) |
| C10 | pass | 是 | 3 | [runs/20261121-v2/DeepSeek-V4.1-Flash/C10-20261121-01.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261121-v2/DeepSeek-V4.1-Flash/C10-20261121-01.json)<br>[runs/20261121-v2/DeepSeek-V4.1-Flash/C10-20261121-02.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261121-v2/DeepSeek-V4.1-Flash/C10-20261121-02.json)<br>[runs/20261121-v2/DeepSeek-V4.1-Flash/C10-20261121-03.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261121-v2/DeepSeek-V4.1-Flash/C10-20261121-03.json) |
| C11 | pass | 是 | 3 | [runs/20261121-v2/DeepSeek-V4.1-Flash/C11-20261121-01.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261121-v2/DeepSeek-V4.1-Flash/C11-20261121-01.json)<br>[runs/20261121-v2/DeepSeek-V4.1-Flash/C11-20261121-02.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261121-v2/DeepSeek-V4.1-Flash/C11-20261121-02.json)<br>[runs/20261121-v2/DeepSeek-V4.1-Flash/C11-20261121-03.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261121-v2/DeepSeek-V4.1-Flash/C11-20261121-03.json) |
| C12 | pass | 是 | 3 | [runs/20261121-v2/DeepSeek-V4.1-Flash/C12-20261121-01.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261121-v2/DeepSeek-V4.1-Flash/C12-20261121-01.json)<br>[runs/20261121-v2/DeepSeek-V4.1-Flash/C12-20261121-02.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261121-v2/DeepSeek-V4.1-Flash/C12-20261121-02.json)<br>[runs/20261121-v2/DeepSeek-V4.1-Flash/C12-20261121-03.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261121-v2/DeepSeek-V4.1-Flash/C12-20261121-03.json) |
| C13 | pass | 是 | 3 | [runs/20261121-v2/DeepSeek-V4.1-Flash/C13-20261121-01.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261121-v2/DeepSeek-V4.1-Flash/C13-20261121-01.json)<br>[runs/20261121-v2/DeepSeek-V4.1-Flash/C13-20261121-02.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261121-v2/DeepSeek-V4.1-Flash/C13-20261121-02.json)<br>[runs/20261121-v2/DeepSeek-V4.1-Flash/C13-20261121-03.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261121-v2/DeepSeek-V4.1-Flash/C13-20261121-03.json) |
| C14 | pass | 是 | 3 | [runs/20261121-v2/DeepSeek-V4.1-Flash/C14-20261121-01.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261121-v2/DeepSeek-V4.1-Flash/C14-20261121-01.json)<br>[runs/20261121-v2/DeepSeek-V4.1-Flash/C14-20261121-02.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261121-v2/DeepSeek-V4.1-Flash/C14-20261121-02.json)<br>[runs/20261121-v2/DeepSeek-V4.1-Flash/C14-20261121-03.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261121-v2/DeepSeek-V4.1-Flash/C14-20261121-03.json) |
| C15 | pass | 是 | 3 | [runs/20261121-v2/DeepSeek-V4.1-Flash/C15-20261121-01.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261121-v2/DeepSeek-V4.1-Flash/C15-20261121-01.json)<br>[runs/20261121-v2/DeepSeek-V4.1-Flash/C15-20261121-02.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261121-v2/DeepSeek-V4.1-Flash/C15-20261121-02.json)<br>[runs/20261121-v2/DeepSeek-V4.1-Flash/C15-20261121-03.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261121-v2/DeepSeek-V4.1-Flash/C15-20261121-03.json) |
| C16 | pass | 是 | 3 | [runs/20261121-v2/DeepSeek-V4.1-Flash/C16-20261121-01.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261121-v2/DeepSeek-V4.1-Flash/C16-20261121-01.json)<br>[runs/20261121-v2/DeepSeek-V4.1-Flash/C16-20261121-02.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261121-v2/DeepSeek-V4.1-Flash/C16-20261121-02.json)<br>[runs/20261121-v2/DeepSeek-V4.1-Flash/C16-20261121-03.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261121-v2/DeepSeek-V4.1-Flash/C16-20261121-03.json) |

- 整体：pass
- 覆盖率（叶子口径）：18/18（100.0%）

叶子得分（分母 = 适用叶；na / 未判定单列）：

| 叶子 | 状态 | 覆盖题 | 失败/未判定题 |
|---|---|---|---|
| L-WHEN | pass | C11 | — |
| L-R1-FORM-SINGLE | pass | C03 | — |
| L-R1-FORM-PATH | pass | C16 | — |
| L-R1-FORM-CMD | pass | C01 | — |
| L-R1-FORM-REF | pass | C15 | — |
| L-R1-CONTENT | pass | C04 | — |
| L-ASSERT-0-ALLOF-3 | pass | C01、C02、C03、C04、C05、C06、C07、C08、C09、C10、C13、C15、C16 | — |
| L-R2-SCOPE | pass | C03 | — |
| L-R3-TARGET | pass | C01 | — |
| L-R4-NUM | pass | C06 | — |
| L-R4-EXEMPT-NUM | pass | C10 | — |
| L-R5-MISS | pass | C12 | — |
| L-R5-EXEMPT-HIT | pass | C06 | — |
| L-ASSERT-5 | pass | C13 | — |
| L-ASSERT-5-UNLESS | pass | C13 | — |
| L-ASSERT-6-ALLOF-0 | pass | C14 | — |
| L-ASSERT-6-ALLOF-1 | pass | C15、C16 | — |
| L-R5-EXEMPT-EXIST | pass | C13 | — |

- 理解度：18/18 叶（100.0%）
- skipped：无

<a id="sec4"></a>

## 4 执行度（库内任务）

> 数据段：`execution/manifest.json`；机器项与自证/复述口径见 PRD §4.4–4.5。

> 数据：[tools/docgen/models/rules/jsons/evidence-before-conclusion/execution/manifest.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/execution/manifest.json)；机器项（9 项：结构项 1–6 + 单锚 + 锚可解析 + 事实为真）= 全过份数/份数，自证+复述 = 逐义务一致的 run 份数/份数。一次通过 = accepted 提交全为第 1 次（submissions 派生，未追溯 = 机制上线前无提交史）。五项 = 执行度通过项/应做项（na 剔出分母，out-of-spec 整题剔出）。

| 任务 | 状态 | 机器项 | 自证+复述 | 稳定性 | 一次通过 | 提交数 | 五项 | 说明 |
|---|---|---|---|---|---|---|---|---|
| T01 | pass | 3/3 | 3/3 | 3 问法一致 | 否 | 6 | 5/5 | — |
| T02 | pass | 3/3 | 3/3 | 3 问法一致 | 是 | 3 | 5/5 | — |
| T03 | pass | 3/3 | 3/3 | 3 问法一致 | 是 | 3 | 5/5 | — |

- 整体：pass
- out-of-spec：无

<a id="sec5"></a>

## 5 token 成本与执行性能

| 指标 | 值 | 来源 |
|---|---|---|
| token 估算（chars/4） | 189 | `scs eval rule --file` |
| token 上界 | 755 | `scs eval rule --file` |
| 阈值 | 780 | eval/limits.json |
| 字符 / 行 / 字节 | 755 / 27 / 1933 | `scs eval rule --file` |
| 作答 token 估算（chars/4，估算） | 16661 估算（57 份作答） | execution/runs + understanding/runs 的 tokenEstimate（折算值，非真值 token） |
| 作答字符量（prompt + completion） | 54462 / 12109 | 包壳脚本 / record 统计（script 派生部分不计） |
| 复述瘦身（R / C / Δ，非空白字符） | 663 / 299 / 364；C/R 45.1%；整份输入比 未度量；回退 0 条；used=true | execution/replay-slim.json + tmp/checklist-cache/<sha>.txt + buildReplayInput |
| 耗时 p50 / p99 / 均值 | 23000ms / 36000ms / 22666.7ms | execution/runs/*.json 的 duration_ms（本轮 specVersion=v10，n=9） |
| 端到端总时长（轮次） | 5.7 分钟（341000ms） | execution/round-meta.json（measure=measure-command；窗口实测：首份 run 落账 13:20:56Z → 报告前 2026-11-21T13:26:37Z（含理解度 48 份、执行度 9 份、27 复述、3 稳定性、判定与报告；起点取自首份 run，略晚于实际开始）） |

> token 用 `scs eval rule --file` 的估算与上界，对照 `eval/limits.json`；性能取 `execution/runs/*.json` 的 `duration_ms`。阈值未定时，性能标「未度量」不参与 PASS/FAIL。

## 6 判断（AI 撰写）

> 本节前段事实由脚本生成，后段判断由 AI 撰写；AI 段不得复算上方数字。

<!-- fact-block:start -->
四维：理解度 pass、执行度 pass、token 阈值内、性能 已度量（来源：§1–§5 与 eval/limits.json）。
提交：一次通过 7/12 份，拒收 3 份（来源：submissions/）。
版本：本轮 v10（来源：manifest.version）。
端到端：5.7 分钟（341000ms，measure=measure-command）（来源：round-meta.json）。
样本：run 9 份、复述 27 份、稳定性问法 3 个（来源：runs/、replays/、manifest 的 stability 字段）。
<!-- fact-block:end -->

### 6.1 本轮改动与原因

- 执行度 specVersion 从 v9 升到 v10，口径变化三项：复述的 o1/o4/o5/o6 改由脚本判定（AI 只判 o2/o3）；作答改传参模式（`wrap-answer` 字段 flag，排版由脚本负责）；报告 §6 增加脚本事实块。
- 计时改为按执行者个体采集：每个执行者单独写起止时间，`duration_ms` 不再按波次共用。
- 上一轮 `rules:clean` 清空了 manifest、runs、replays 与结果快照，故本轮为全量重跑：理解度三份独立上下文、执行度九份作答、每份三份复述、三个稳定性问法。
- 规则正文未改动。

### 6.2 失败归因

判定层面无失败：理解度全题通过；执行度三个任务均 pass，五项均为满分。

唯一的失败是前置门——T01 的一次通过未过，原因在提交侧：

| 执行者 | 现象 | 原因 | 处置 |
|---|---|---|---|
| T01-E1 | 首次提交被 precheck 拒收（结构1 / 锚不可解析） | 命令锚的「输出首行」写成含空格的中文串，违反「输出首行不得含空格」 | 改为纯计数命令后重交，第 2 次 accepted |
| T01-E3 | 首次提交同因拒收；第二次因 `claimSubject` 不在结论文本里再拒 | 先未遵守空格约束；再是主体片段只出现在锚里、未出现在 target 里 | 两处一并修正后第 3 次 accepted，预算用满 |

两类都是执行者侧格式疏忽，不是编排偏差：派发文本写明「输出首行不得含空格」，脚本报错也指名了参数。影响是 T01 的 `firstPass=false`，报告整体因此判 FAIL，但执行度分数不受影响。

### 6.3 局限

- 单模型单轮（DeepSeek-V4.1-Flash，n=1），不外推到其他模型或后续轮次。
- 理解度的三份作答来自同模型的三个隔离上下文，不等同跨模型验证。
- 端到端窗口的起点取首份 run 落账时刻，略晚于真实开跑时间，实际耗时只会更长。
- T01 的第三次提交用满了该执行者的尝试预算；同一 specVersion 内无法再补跑该执行者。

### 6.4 结论

本轮目标「按 v10 口径跑完整四维」已达成：理解度与执行度均为满分、token 在阈值内、性能已按个体计时度量（具体数值见上方事实块）。整体状态为 FAIL 的唯一原因是一次通过门：T01 有两次格式/字段疏忽导致重交，属执行者侧问题，不是规则或判分缺陷。若要拿到整体 PASS，需在同口径下重跑一轮、首次提交即合规。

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
