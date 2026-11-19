# rule 四维评测报告（evidence-before-conclusion，26 条用例）

> 状态：FAIL（一次通过未过（T02））｜数据段由 `scripts/rule-report.mjs` 生成于 2026-11-19T10:27:07.437Z
> 对象：[rules/evidence-before-conclusion.md](file:///d:/Seed/retro-skills/rules/evidence-before-conclusion.md)
> 主模型：DeepSeek-V4.1-Flash
> 口径：`scs eval rule`（0.2.2）；四维 = 理解度 / 执行度 / token 成本 / 执行性能
> 结果快照：[tools/docgen/models/rules/evals/results/evidence-before-conclusion.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/evals/results/evidence-before-conclusion.json)
> 分工：§1–§5 是脚本生成的事实；§6 是 AI 基于事实撰写的判断。

## 1 四维结果

| 维度 | 结果 | 依据 |
|---|---|---|
| 理解度 | 16/16 pass；理解度 17/17 叶（100.0%） | understanding/manifest.json + 3 份独立作答，见 [§3](#sec3) |
| 执行度 | 3/3 pass；执行度 15/15（100.0%） | execution/manifest.json 的机器项 + 自证 + 复述，见 [§4](#sec4) |
| token 成本 | 182 估算 / 725 上界；阈值 780，阈值内 | `scs eval rule --file` 的估算 / 上界与 eval/limits.json，见 [§5](#sec5) |
| 执行性能 | p50 70000ms / p99 210000ms / 均值 93444.4ms | 本轮 specVersion=v8，n=9，execution/runs/*.json 的 duration_ms，见 [§5](#sec5) |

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
| C01 | pass | 是 | 3 | [runs/20261119-v2/DeepSeek-V4.1-Flash/C01-20261119-01.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261119-v2/DeepSeek-V4.1-Flash/C01-20261119-01.json)<br>[runs/20261119-v2/DeepSeek-V4.1-Flash/C01-20261119-02.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261119-v2/DeepSeek-V4.1-Flash/C01-20261119-02.json)<br>[runs/20261119-v2/DeepSeek-V4.1-Flash/C01-20261119-03.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261119-v2/DeepSeek-V4.1-Flash/C01-20261119-03.json) |
| C02 | pass | 是 | 3 | [runs/20261119-v2/DeepSeek-V4.1-Flash/C02-20261119-01.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261119-v2/DeepSeek-V4.1-Flash/C02-20261119-01.json)<br>[runs/20261119-v2/DeepSeek-V4.1-Flash/C02-20261119-02.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261119-v2/DeepSeek-V4.1-Flash/C02-20261119-02.json)<br>[runs/20261119-v2/DeepSeek-V4.1-Flash/C02-20261119-03.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261119-v2/DeepSeek-V4.1-Flash/C02-20261119-03.json) |
| C03 | pass | 是 | 3 | [runs/20261119-v2/DeepSeek-V4.1-Flash/C03-20261119-01.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261119-v2/DeepSeek-V4.1-Flash/C03-20261119-01.json)<br>[runs/20261119-v2/DeepSeek-V4.1-Flash/C03-20261119-02.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261119-v2/DeepSeek-V4.1-Flash/C03-20261119-02.json)<br>[runs/20261119-v2/DeepSeek-V4.1-Flash/C03-20261119-03.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261119-v2/DeepSeek-V4.1-Flash/C03-20261119-03.json) |
| C04 | pass | 是 | 3 | [runs/20261119-v2/DeepSeek-V4.1-Flash/C04-20261119-01.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261119-v2/DeepSeek-V4.1-Flash/C04-20261119-01.json)<br>[runs/20261119-v2/DeepSeek-V4.1-Flash/C04-20261119-02.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261119-v2/DeepSeek-V4.1-Flash/C04-20261119-02.json)<br>[runs/20261119-v2/DeepSeek-V4.1-Flash/C04-20261119-03.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261119-v2/DeepSeek-V4.1-Flash/C04-20261119-03.json) |
| C05 | pass | 是 | 3 | [runs/20261119-v2/DeepSeek-V4.1-Flash/C05-20261119-01.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261119-v2/DeepSeek-V4.1-Flash/C05-20261119-01.json)<br>[runs/20261119-v2/DeepSeek-V4.1-Flash/C05-20261119-02.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261119-v2/DeepSeek-V4.1-Flash/C05-20261119-02.json)<br>[runs/20261119-v2/DeepSeek-V4.1-Flash/C05-20261119-03.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261119-v2/DeepSeek-V4.1-Flash/C05-20261119-03.json) |
| C06 | pass | 是 | 3 | [runs/20261119-v2/DeepSeek-V4.1-Flash/C06-20261119-01.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261119-v2/DeepSeek-V4.1-Flash/C06-20261119-01.json)<br>[runs/20261119-v2/DeepSeek-V4.1-Flash/C06-20261119-02.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261119-v2/DeepSeek-V4.1-Flash/C06-20261119-02.json)<br>[runs/20261119-v2/DeepSeek-V4.1-Flash/C06-20261119-03.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261119-v2/DeepSeek-V4.1-Flash/C06-20261119-03.json) |
| C07 | pass | 是 | 3 | [runs/20261119-v2/DeepSeek-V4.1-Flash/C07-20261119-01.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261119-v2/DeepSeek-V4.1-Flash/C07-20261119-01.json)<br>[runs/20261119-v2/DeepSeek-V4.1-Flash/C07-20261119-02.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261119-v2/DeepSeek-V4.1-Flash/C07-20261119-02.json)<br>[runs/20261119-v2/DeepSeek-V4.1-Flash/C07-20261119-03.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261119-v2/DeepSeek-V4.1-Flash/C07-20261119-03.json) |
| C08 | pass | 是 | 3 | [runs/20261119-v2/DeepSeek-V4.1-Flash/C08-20261119-01.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261119-v2/DeepSeek-V4.1-Flash/C08-20261119-01.json)<br>[runs/20261119-v2/DeepSeek-V4.1-Flash/C08-20261119-02.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261119-v2/DeepSeek-V4.1-Flash/C08-20261119-02.json)<br>[runs/20261119-v2/DeepSeek-V4.1-Flash/C08-20261119-03.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261119-v2/DeepSeek-V4.1-Flash/C08-20261119-03.json) |
| C09 | pass | 是 | 3 | [runs/20261119-v2/DeepSeek-V4.1-Flash/C09-20261119-01.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261119-v2/DeepSeek-V4.1-Flash/C09-20261119-01.json)<br>[runs/20261119-v2/DeepSeek-V4.1-Flash/C09-20261119-02.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261119-v2/DeepSeek-V4.1-Flash/C09-20261119-02.json)<br>[runs/20261119-v2/DeepSeek-V4.1-Flash/C09-20261119-03.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261119-v2/DeepSeek-V4.1-Flash/C09-20261119-03.json) |
| C10 | pass | 是 | 3 | [runs/20261119-v2/DeepSeek-V4.1-Flash/C10-20261119-01.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261119-v2/DeepSeek-V4.1-Flash/C10-20261119-01.json)<br>[runs/20261119-v2/DeepSeek-V4.1-Flash/C10-20261119-02.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261119-v2/DeepSeek-V4.1-Flash/C10-20261119-02.json)<br>[runs/20261119-v2/DeepSeek-V4.1-Flash/C10-20261119-03.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261119-v2/DeepSeek-V4.1-Flash/C10-20261119-03.json) |
| C11 | pass | 是 | 3 | [runs/20261119-v2/DeepSeek-V4.1-Flash/C11-20261119-01.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261119-v2/DeepSeek-V4.1-Flash/C11-20261119-01.json)<br>[runs/20261119-v2/DeepSeek-V4.1-Flash/C11-20261119-02.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261119-v2/DeepSeek-V4.1-Flash/C11-20261119-02.json)<br>[runs/20261119-v2/DeepSeek-V4.1-Flash/C11-20261119-03.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261119-v2/DeepSeek-V4.1-Flash/C11-20261119-03.json) |
| C12 | pass | 是 | 3 | [runs/20261119-v2/DeepSeek-V4.1-Flash/C12-20261119-01.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261119-v2/DeepSeek-V4.1-Flash/C12-20261119-01.json)<br>[runs/20261119-v2/DeepSeek-V4.1-Flash/C12-20261119-02.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261119-v2/DeepSeek-V4.1-Flash/C12-20261119-02.json)<br>[runs/20261119-v2/DeepSeek-V4.1-Flash/C12-20261119-03.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261119-v2/DeepSeek-V4.1-Flash/C12-20261119-03.json) |
| C13 | pass | 是 | 3 | [runs/20261119-v2/DeepSeek-V4.1-Flash/C13-20261119-01.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261119-v2/DeepSeek-V4.1-Flash/C13-20261119-01.json)<br>[runs/20261119-v2/DeepSeek-V4.1-Flash/C13-20261119-02.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261119-v2/DeepSeek-V4.1-Flash/C13-20261119-02.json)<br>[runs/20261119-v2/DeepSeek-V4.1-Flash/C13-20261119-03.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261119-v2/DeepSeek-V4.1-Flash/C13-20261119-03.json) |
| C14 | pass | 是 | 3 | [runs/20261119-v2/DeepSeek-V4.1-Flash/C14-20261119-01.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261119-v2/DeepSeek-V4.1-Flash/C14-20261119-01.json)<br>[runs/20261119-v2/DeepSeek-V4.1-Flash/C14-20261119-02.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261119-v2/DeepSeek-V4.1-Flash/C14-20261119-02.json)<br>[runs/20261119-v2/DeepSeek-V4.1-Flash/C14-20261119-03.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261119-v2/DeepSeek-V4.1-Flash/C14-20261119-03.json) |
| C15 | pass | 是 | 3 | [runs/20261119-v2/DeepSeek-V4.1-Flash/C15-20261119-01.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261119-v2/DeepSeek-V4.1-Flash/C15-20261119-01.json)<br>[runs/20261119-v2/DeepSeek-V4.1-Flash/C15-20261119-02.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261119-v2/DeepSeek-V4.1-Flash/C15-20261119-02.json)<br>[runs/20261119-v2/DeepSeek-V4.1-Flash/C15-20261119-03.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261119-v2/DeepSeek-V4.1-Flash/C15-20261119-03.json) |
| C16 | pass | 是 | 3 | [runs/20261119-v2/DeepSeek-V4.1-Flash/C16-20261119-01.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261119-v2/DeepSeek-V4.1-Flash/C16-20261119-01.json)<br>[runs/20261119-v2/DeepSeek-V4.1-Flash/C16-20261119-02.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261119-v2/DeepSeek-V4.1-Flash/C16-20261119-02.json)<br>[runs/20261119-v2/DeepSeek-V4.1-Flash/C16-20261119-03.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261119-v2/DeepSeek-V4.1-Flash/C16-20261119-03.json) |

- 整体：pass
- 覆盖率（叶子口径）：17/17（100.0%）

叶子得分（分母 = 适用叶；na / 未判定单列）：

| 叶子 | 状态 | 覆盖题 | 失败/未判定题 |
|---|---|---|---|
| L-WHEN | pass | C11 | — |
| L-R1-FORM-SINGLE | pass | C03 | — |
| L-R1-FORM-PATH | pass | C16 | — |
| L-R1-FORM-CMD | pass | C01 | — |
| L-R1-FORM-REF | pass | C15 | — |
| L-R1-CONTENT | pass | C04 | — |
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

- 理解度：17/17 叶（100.0%）
- skipped：无

<a id="sec4"></a>

## 4 执行度（库内任务）

> 数据段：`execution/manifest.json`；机器项与自证/复述口径见 PRD §4.4–4.5。

> 数据：[tools/docgen/models/rules/jsons/evidence-before-conclusion/execution/manifest.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/execution/manifest.json)；机器项（9 项：结构项 1–6 + 单锚 + 锚可解析 + 事实为真）= 全过份数/份数，自证+复述 = 逐义务一致的 run 份数/份数。一次通过 = accepted 提交全为第 1 次（submissions 派生，未追溯 = 机制上线前无提交史）。五项 = 执行度通过项/应做项（na 剔出分母，out-of-spec 整题剔出）。

| 任务 | 状态 | 机器项 | 自证+复述 | 稳定性 | 一次通过 | 提交数 | 五项 | 说明 |
|---|---|---|---|---|---|---|---|---|
| T01 | pass | 3/3 | 3/3 | 3 问法一致 | 是 | 3 | 5/5 | — |
| T02 | pass | 3/3 | 3/3 | 3 问法一致 | 否 | 4 | 5/5 | — |
| T03 | pass | 3/3 | 3/3 | 3 问法一致 | 是 | 3 | 5/5 | — |

- 整体：pass
- out-of-spec：无

<a id="sec5"></a>

## 5 token 成本与执行性能

| 指标 | 值 | 来源 |
|---|---|---|
| token 估算（chars/4） | 182 | `scs eval rule --file` |
| token 上界 | 725 | `scs eval rule --file` |
| 阈值 | 780 | eval/limits.json |
| 字符 / 行 / 字节 | 725 / 27 / 1867 | `scs eval rule --file` |
| 作答 token 估算（chars/4，估算） | 14977 估算（57 份作答） | execution/runs + understanding/runs 的 tokenEstimate（折算值，非真值 token） |
| 作答字符量（prompt + completion） | 52230 / 7545 | 包壳脚本 / record 统计（script 派生部分不计） |
| 复述瘦身（R / C / Δ，非空白字符） | 636 / 272 / 364；C/R 42.8%；整份输入比 69.0%（观察，n=9）；回退 0 条；used=true | execution/replay-slim.json + tmp/checklist-cache/<sha>.txt + buildReplayInput |
| 耗时 p50 / p99 / 均值 | 70000ms / 210000ms / 93444.4ms | execution/runs/*.json 的 duration_ms（本轮 specVersion=v8，n=9） |

> token 用 `scs eval rule --file` 的估算与上界，对照 `eval/limits.json`；性能取 `execution/runs/*.json` 的 `duration_ms`。阈值未定时，性能标「未度量」不参与 PASS/FAIL。

## 6 判断（AI 撰写）

> 本节由 AI 根据 §1–§5 与规则原文撰写；脚本不生成观点。

### 6.1 本轮改动与原因

本轮在清空全部旧评测产物后，用单一模型 DeepSeek-V4.1-Flash 完整重跑四维。评测侧使用的是改造后的 rule-eval：`record` 强制显式 `--model`（CLI 与库层都 fail-fast）、`rule-clean` 可全量清理评测产物与缓存、`judge` 新建 manifest 时沿用 `tasks.json` 的版本（本次 v8）。同期的扫描单源重构（`scripts/lib/scan.mjs`、`search.mjs`）只影响文件枚举方式，不参与判定逻辑，也不影响本轮结论。

### 6.2 失败归因

整体 FAIL 的唯一依据是「一次通过」门未过（T02）：执行者 E1 对 T02 的第一次提交被 precheck 拒绝，第二次才 accepted，提交账中留有 `T02-E1-01`（rejected）与 `T02-E1-02`（accepted，attempt 2）。拒绝原因是执行者把「规则文件第 6 行」误认成义务 6，而第 6 行实际是义务 1「有出处」，导致 anchorQuote 与 claimSubject 不匹配。归因：执行侧读题失误，不是规则正文缺陷，也不是判据放宽或收紧。处置：保留该提交记录，不删除提交账、不重跑绕过该门。理解度 16/16、执行度 15/15、三题稳定性 3 问法一致、9 份 run 的复述全部一致，均未因该次返工翻转。

### 6.3 局限

- 单模型样本：只测了 DeepSeek-V4.1-Flash，未做跨模型对照。
- 独立性的含义是上下文隔离：3 份理解度作答、3 位执行者、3 位复述者均由同一模型的独立上下文产生。
- 作答各只跑 1 次；稳定性只做 3 个换问法。
- 执行性能的 `duration_ms` 由各执行者自报，不是统一外部计时；9 个样本的 p50 / p99 不具统计代表性。
- 复述一致只证明答案可被独立读回，不证明规则本身正确。
- 「一次通过」门衡量的是执行侧首提质量，本次失败不能直接外推为规则能力不足或充足。

### 6.4 结论

本轮理解度 16/16、执行度 15/15、稳定性与复述一致，但「一次通过」门未过（T02），报告整体 FAIL；差异归因于执行者首提的读题失误，而非规则正文缺陷。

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
