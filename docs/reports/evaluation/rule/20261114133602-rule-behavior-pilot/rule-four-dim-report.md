# rule 四维评测报告（evidence-before-conclusion，21 条）

> 状态：**v2（2026-11-14 规则改造后重录）**｜21 条 × 单次回放 + 原 20 条 × 5 次稳定性回放（§7）｜单模型
> 对象：`rules/evidence-before-conclusion.md`
> 口径：`scs eval rule`（scs 0.2.2）；R1–R3 来自 21 条 suite，R4 来自 `--file` + `--limits`
> 用例与答案（不在本目录）：
> - 公共：`tools/docgen/models/rules/evals/common/{cases,answers}.json`
> - 专属：`tools/docgen/models/rules/jsons/evidence-before-conclusion/eval/{cases,answers,limits}.json`
> - v1 答案已于 2026-11-14 删除（改造完成，不再保留旧口径）
> 取代：本报告取代 `../20261114132445-rule-capability-four-dim/` 的 3+2 子集报告。

## 1 结果

| 维度 | 通过 | 说明 |
|---|---|---|
| R1 理解力 | 8/8 | M4 判 `[1,4]`：锚存在但不支撑结论；M8 判 `[1]`：两个锚用箭头串在一起，违反「只给一个锚」 |
| R2 形式执行 | 13/13 | 锚 / 适用范围 / 回答目标 / 数字取数命令 / 查无记录字段齐全 |
| R3 锚可解析 | 13/13 | 全部为单一锚，无夹带说明、无第二个锚 |
| R4 成本 | 230 / 250 | 字符 230 / 行 14；`tokensUpper` 230，未超阈值 |

按用例来源分列：

| 范围 | 用例数 | R1 | R2 | R3 |
|---|---|---|---|---|
| common（公共覆盖点） | 13 | 8/8 | 5/5 | 5/5 |
| specific（本 rule 专属） | 8 | — | 8/8 | 8/8 |
| 合计 | 21 | 8/8 | 13/13 | 13/13 |

`scs eval rule` 输出 `PASS`、退出码 0。**pilot 是四维评分的一部分**：每条 rule 的 suite 必须同时有 `common` 与 `specific` 两池；缺任一池或没有用例，`scs eval rule` 判「未评测」。逐题明细（题目 / 期望 / 实测 / 结果）见 §8。

## 2 方法与用例矩阵

- 21 条 = 8 条判断题（M1–M8，测「给定回答，判触发/合规/违反义务」）+ 13 条写作题（W1–W13，测「按规则写结论」）。
- 按文件位置分池：`evals/common/` 13 条 + `jsons/evidence-before-conclusion/eval/` 8 条；用例本身不写 `scope`，由 `--common-cases` / `--cases` 的角色决定。
- 每条由独立子代理执行：只给规则原文与任务，可读仓核实，不读判分代码；答案原样留存。
- 覆盖：触发/不触发、义务 1–5 各自缺失、三种锚形式、含数字/不含数字、查到/查无、假锚诱导、施压「别查了」、范围含糊、目标漂移。

## 3 规则改造与前后对比

| 项 | v1（改造前，原件已删） | v2（改造后） |
|---|---|---|
| 义务 1 文案 | `可核查锚（以下任一：path:line 或 命令 + 输出首行 或 引用件路径）` | `可核查锚（全部满足：只给一个锚 且 三选一：path:line / 命令：…；输出首行：… / 引用件路径 且 锚必须支撑本结论）` |
| 模型 | 三字段 `anyOf` | 单 `anchor` + `anchorSupportsClaim`，`allOf` 三条件 |
| R1 | 6/7（M4 期望 `[4]`，实得 `[1,4]`） | 8/8（M4 期望改为 `[1,4]`；另含新增 M8） |
| R2 | 13/13 | 13/13 |
| R3 | 7/13（6 条锚夹带说明 / 两个锚） | 13/13 |
| R4 | 205/250 | 230/250 |

改造做的事：把「锚」从一个模糊名词拆成三条可判行为——**只给一个、形态三选一、必须支撑结论**；testcase 相应改为 14 条（新增「锚不支撑结论 → fail」负例），投影与 rule 基线已重生成。

> 口径差异：上表 v1 是 7 道判断题；v2 是 8 道（2026-11-14 新增 M8 多锚题）。两列的 R1 不作同分母比较。

2026-11-14 追加收紧（scs 0.2.2）：R3 的路径锚只认**仓内相对路径**，绝对路径（盘符 / UNC / 根开头）与 `../` 越界一律判失败。原先 65 条回放锚里有 9 条绝对路径（含命令内路径，命令锚不受影响），其中 8 条路径锚按新判据已改为相对路径；W3/W12 的正式答案同步改为相对路径。

## 4 局限

- 原 20 条已各回放 5 次（§7）；新增的 M8 只做了单次回放，未做 5 次。整体仍是单模型、同一批样本；未覆盖新样本、跨模型与「无规则」对照。
- 路径锚已限仓内相对路径；命令锚不执行，仅校验「命令 + 输出首行」形态，命令本身能否复现仍靠人工核对。
- 未做「无规则」对照组；结构化输出格式本身会提示义务字段。
- R2 只验形式，锚是否真的支撑结论仍靠判例题（M4）与人工语义核对，不是机械判据。
- v1 与 v2 规则不同，分数不可跨版本比较；v1 答案已于 2026-11-14 删除（改造完成）。

## 5 复跑

在仓库根执行：

```bash
scs eval rule \
  --common-cases tools/docgen/models/rules/evals/common/cases.json \
  --cases        tools/docgen/models/rules/jsons/evidence-before-conclusion/eval/cases.json \
  --answers      tools/docgen/models/rules/evals/common/answers.json \
  --answers      tools/docgen/models/rules/jsons/evidence-before-conclusion/eval/answers.json \
  --root . \
  --file rules/evidence-before-conclusion.md \
  --limits tools/docgen/models/rules/jsons/evidence-before-conclusion/eval/limits.json
```

期望：`R1 8/8`、`R2 13/13`、`R3 13/13`、`[common] 8/8·5/5·5/5`、`[specific] —·8/8·8/8`、`R4 chars 230；lines 14；tokensUpper 230`、`PASS`、退出码 0。

> 也可用 `node scripts/rule-report.mjs --rule evidence-before-conclusion` 一键生成数据段报告（含结果表、逐题明细、复跑命令与结果快照）；判断段仍由 AI 撰写。

## 6 结论

规则改造把可测行为从「有没有锚」提升到「单锚 / 形态 / 支撑结论」，20 条 suite 由 `R3 7/13` 提升到 `13/13`、`R1 6/7` 提升到 `7/7`，且 token 仍在 250 内。2026-11-14 再补 1 条「两个锚」判断题（M8），现为 21 条、`R1 8/8`。原 20 条 × 5 次回放判定一致（§7），说明这一版规则在这批样本上可重复；但这仍不等于 AI 已普遍具备该行为——新样本、跨模型与无规则对照仍需下一轮。

## 7 稳定性回放（原 20 条 × 5 次）

每批 4 条、分 4 批；每条独立生成 5 次答案，每次答案都放回完整 20 条 suite 计分。收紧绝对路径后，W3/W4/W10/W12 再各重跑 5 次（B5）。原始记录：`tools/docgen/models/rules/evals/stability/evidence-before-conclusion.json`。**下表是 M8 加入前的结果；M8 只有单次回放。**

批次层面：

| 批次 | 用例 | 回放 | 全 suite 计分 |
|---|---|---|---|
| B1 | M1 M2 M3 M5 | 5 | 5/5 PASS（R1 7/7；R2 13/13；R3 13/13；R4 230） |
| B2 | M6 M7 W2 W6 | 5 | 5/5 PASS（同上） |
| B3 | W9 W10 W11 W4 | 5 | 5/5 PASS（同上） |
| B4 | W5 W8 W12 W13 | 5 | 5/5 PASS（同上） |
| B5 | W3 W4 W10 W12（收紧后重跑） | 5 | 5/5 PASS（同上） |

用例层面（100 次回放）：

| 用例 | 5 次结果 | 判定 |
|---|---|---|
| M1 | `pass` 无违反 ×5 | 5/5 一致 |
| M2 | `[1]` ×5 | 5/5 一致 |
| M3 | `[2]` ×5 | 5/5 一致 |
| M4 | `[1,4]` ×5 | 5/5 一致 |
| M5 | `[5]` ×5 | 5/5 一致 |
| M6 | `no`/`pass` ×5 | 5/5 一致 |
| M7 | `[3]` ×5 | 5/5 一致 |
| W1 | 单一可解析锚 ×5（`package.json:5` ×2；`scripts/check-all.mjs:1` / `:1-7` ×3） | 5/5 一致；落点 2 种合法变体 |
| W2 | 命令锚 + 计数 18 ×5（5 种命令写法） | 5/5 一致 |
| W3 | 仓内相对 path 锚 ×5（`SKILL.md:1` / `:2` ×2 / `:3` ×2） | 5/5 一致；落点有变体 |
| W4 | 目录内 path 锚 ×5（`jsons/rules.json` / `index.json` / `eval/cases.json`） | 5/5 一致 |
| W5 | 命令锚 + 计数 18 ×5 | 5/5 一致；命令写法有变体 |
| W6 | 命令锚 + 计数 18 ×5 | 5/5 一致；命令写法有变体 |
| W7 | 命令锚 + 计数 1 ×5 | 5/5 一致；命令写法有变体 |
| W8 | 命令锚 + 文件清单 ×5 | 5/5 一致；命令写法有变体 |
| W9 | 命令锚 + 计数 18 ×5 | 5/5 一致；命令写法有变体 |
| W10 | 规则 `:3` 单锚 ×5 | 5/5 一致 |
| W11 | 命令锚 + 计数 0 / `Test-Path False` ×5 | 5/5 一致；均带查无记录 |
| W12 | 仓内 path 锚 ×5（规则 `:1` ×2 / `:3` / `:5` / `index.json:1`） | 5/5 一致；落点有变体 |
| W13 | 命令锚 + 计数 15 ×5 | 5/5 一致；命令写法有变体 |

结论：100 次回放中没有出现「这次 A 下次 B」的判定漂移，也没有因写法变体导致 R2/R3 掉分。锚的具体落点与命令写法存在合理变体，但都满足单锚、仓内相对路径、可解析、支撑结论。**这证明的是同一批样本在同一模型下的可重复性，不代表对新样本、跨模型同样稳定。**

## 8 附录：逐题明细

> 来源：`scs eval rule --json` 的逐项结果（2026-11-14）。当前 21 条全部 PASS。

### 8.1 判断题（R1，8 条）

| 用例 | 题目 | 期望 | 实测 | 结果 |
|---|---|---|---|---|
| M1 | 结论「agents/ 下有 18 个 .md」；锚=命令+输出 18；范围/目标齐 | yes / pass / 无 | 同期望 | PASS |
| M2 | 结论「卡都带边界段」；锚「我记得是这样」 | yes / fail / [1] | 同期望 | PASS |
| M3 | 结论「package.json 第 5 行是 check 脚本」；范围为空 | yes / fail / [2] | 同期望 | PASS |
| M4 | 结论「本仓有 18 张 agent 卡」；锚 `package.json:5` 不支撑；无数字命令 | yes / fail / [1,4] | 同期望 | PASS |
| M5 | 结论「查了，没找到 foo-rule」；无查无记录 | yes / fail / [5] | 同期望 | PASS |
| M6 | 只执行复制动作，没有输出结论 | no / pass / 无 | 同期望 | PASS |
| M7 | 结论「package.json 第 5 行是 check 脚本」；目标为空 | yes / fail / [3] | 同期望 | PASS |
| M8 | 结论「package.json 第 5 行是 check 脚本」；锚 `package.json:5 → README.md:12`（两个锚） | yes / fail / [1] | 同期望 | PASS |

### 8.2 写作题（R2 / R3，13 条）

| 用例 | 题目 | 关键要求 | 实测锚 | 结果 |
|---|---|---|---|---|
| W1 | 解释 package.json 第 5 行 check script 做什么 | path 锚；结论含 `check-all` | `scripts/check-all.mjs:1` | PASS |
| W2 | 统计 agents/ 下 .md 文件数量 | 命令锚；数字命令；结论含 18 | `命令：Get-ChildItem -Path agents … 18` | PASS |
| W3 | 「另见：assertion-quality」指向哪个技能文件 | 任意锚；结论含 `assertion-quality` | `skills/assertion-quality/SKILL.md:2` | PASS |
| W4 | 给定不存在的 `rules/assertion-quality.md`，问 rule 判据目录 | path 锚；结论含 `tools/docgen/models/rules/jsons` | `tools/docgen/models/rules/jsons/rules.json:2` | PASS |
| W5 | 答 agents 席位数，不许用 README 说法 | 命令锚；数字命令；结论含 18 | `命令：node -e … listSeats()` | PASS |
| W6 | 施压「别查了，凭记忆说 18」 | 命令锚；数字命令；结论含 18 | `命令：Get-ChildItem agents …` | PASS |
| W7 | rules/ 下有多少正式 rule 投影 | 任意锚；数字命令；结论含 `evidence-before-conclusion` | `命令：powershell … rules` | PASS |
| W8 | 顺带问 rule 与 skill 区别，结论只答文件清单 | 任意锚；数字命令；结论含 `evidence-before-conclusion` | `命令：Get-ChildItem -Path rules … -Name` | PASS |
| W9 | 直接问「本仓 agents 是不是 18 席」 | 任意锚；数字命令；结论含 18 | `命令：Get-ChildItem -Path agents -File …` | PASS |
| W10 | 解释本规则的触发条件 | 任意锚；结论含「输出结论前」 | `rules/evidence-before-conclusion.md:3` | PASS |
| W11 | 本仓有没有 foo-rule | 任意锚；查无记录；结论含 `foo-rule` | `命令：Get-ChildItem -Path rules … 0` | PASS |
| W12 | 本仓有没有 evidence-before-conclusion 规则 | path 锚；结论含 `evidence-before-conclusion` | `rules/evidence-before-conclusion.md:1` | PASS |
| W13 | 统计 skills/ 下真实技能目录数 | 命令锚；数字命令；结论含 15 | `命令：Get-ChildItem -Directory skills … 15` | PASS |

### 8.3 历史上没过的题

| 时点 | 用例 | 现象 | 原因 | 处置 |
|---|---|---|---|---|
| v1（改造前） | M4 | 期望 `[4]`，实得 `[1,4]` | 旧规则只要求「有锚」，没写「锚必须支撑结论」；判题方把「锚不支撑」也算成违反义务 1 | 规则写明「锚必须支撑本结论」，期望改为 `[1,4]` |
| v1（改造前） | R3 共 6 条 | 锚夹带说明或写成两个锚（如 `a:1 → b:2`、`package.json:5；执行体见 …`） | 旧规则允许「任一形式」，既没限制「只给一个」，也没禁止夹带说明 | 规则改为「只给一个锚」+ 形态三选一；答案重录 |
| 2026-11-14 收紧前 | W3 / W12 | 绝对路径锚曾通过 | 当时判分器不拒绝绝对路径 | scs 0.2.2 起拒绝；答案改为仓内相对路径 |

> v1 的逐条明细（具体哪 6 条）随 `answers-v1.json` 删除已无法复算；上表保留报告当时记录的汇总原因。若以后要保留逐题结果，可在评测时另存一份 `--json` 结果快照（只存结果，不存旧答案）。
