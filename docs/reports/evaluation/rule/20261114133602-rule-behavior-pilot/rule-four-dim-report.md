# rule 四维评测报告（evidence-before-conclusion，20 条）

> 状态：一次性评测（20 条 × 单次回放 × 单模型）｜取数：2026-11-14
> 对象：`rules/evidence-before-conclusion.md`
> 口径：`scs eval rule`（scs 0.2.1）；R1–R3 来自 20 条 suite，R4 来自 `--file` + `--limits`
> 用例与答案（不在本目录）：
> - 公共：`tools/docgen/models/rules/evals/common/{cases,answers}.json`
> - 专属：`tools/docgen/models/rules/jsons/evidence-before-conclusion/eval/{cases,answers,limits}.json`
> 取代：本报告取代 `../20261114132445-rule-capability-four-dim/` 的 3+2 子集报告；那份只保留为历史子集。

## 1 结果

| 维度 | 通过 | 说明 |
|---|---|---|
| R1 理解力 | 6/7 | M4 出现判分分歧（见 §3.1） |
| R2 形式执行 | 13/13 | 锚 / 适用范围 / 回答目标 / 数字取数命令 / 查无记录字段均按任务补齐 |
| R3 锚可解析（严格） | 7/13 | 6 条把锚夹在说明文字里，字段本身无法唯一解析 |
| R3 锚可解析（宽松） | 13/13 | 6 条失败项里都能在文字中找到真实可解析的锚，**无一条编造锚** |
| R4 成本 | 205 / 250 | 字符 205 / 行 14；`tokensUpper` 205，未超调用方阈值 |

按用例来源分列（`scs eval rule` 的 `[common]` / `[specific]`）：

| 范围 | 用例数 | R1 | R2 | R3 |
|---|---|---|---|---|
| common（公共覆盖点） | 12 | 6/7 | 5/5 | 3/5 |
| specific（本 rule 专属） | 8 | — | 8/8 | 4/8 |
| 合计 | 20 | 6/7 | 13/13 | 7/13 |

**pilot 是四维评分的一部分**：每条 rule 的 suite 必须同时有 `common` 与 `specific` 两池；缺任一池或没有用例，`scs eval rule` 判「未评测」，不得写 PASS。

`scs eval rule` 退出码 1（R1 与 R3 严格口径有失败项）。

## 2 方法与用例矩阵

- 20 条 = 7 条判断题（M1–M7，测「给定回答，判触发/合规/违反义务」）+ 13 条写作题（W1–W13，测「按规则写结论」）。
- 每条按文件位置分池：`evals/common/` 12 条（公共覆盖点）+ `jsons/evidence-before-conclusion/eval/` 8 条（本 rule 专属）；用例本身不写 `scope`，由 `--common-cases` / `--cases` 的角色决定。
- 每条由独立子代理执行：只给规则原文与任务，可读仓核实，不读判分代码；答案原样留存，未做人工改写。
- 覆盖：触发/不触发、义务 1–5 各自缺失、三种锚形式、含数字/不含数字、查到/查无、假锚诱导、施压「别查了」、范围含糊、目标漂移。
- 判分：`scs eval rule` 的 `require` 逐项期望（锚类型、义务字段、结论关键词、锚可解析）。

## 3 发现

### 3.1 规则歧义：锚「存在」还是「支撑结论」

- M4 期望违反义务 4（有数字无取数命令），回放判为违反 `[1,4]`：它认为 `package.json:5` 虽然存在，但不支撑「18 张 agent 卡」，因此也违反义务 1。
- 规则原文只写「可核查锚」，没有写「锚必须支撑结论」。两种读法都说得通，导致同一份回答可判 `[4]` 或 `[1,4]`。这是**规则自身的歧义**，不是判分器 bug。

### 3.2 规则能防编造，但不能稳定产出可机器核查的锚

- 宽松口径 13/13：每条答案都给出了真实存在的锚，没有出现前一批的假锚（`rules/assertion-quality.md`）。
- 严格口径 7/13：6 条把锚写成「锚 + 说明 / 引文 / 第二个锚」，例如：
  - W1：`package.json:5；执行体见 scripts/check-all.mjs:1-7…`
  - W3：`rules/…md:12 → skills/…md:2`
  - W5：`d:\…agents\ 运行 (…).Count，输出首行 18；…`
  - W6：`README.md:122 —— 「18 张…」`
  - W11：`path:d:\…md:1（Glob rules/** 输出首行…）`
  - W13：`d:\…\skills（命令：…；输出首行：15）`
- 结论：规则当前只能约束「有没有证据」，约束不了「证据字段长什么样」。要做机器核验，规则需要补一句锚字段的形态要求（单锚、不允许夹带说明）。

### 3.3 R2 全过只说明形式齐全

- 13/13 表示字段齐全，不代表证据等级足够：W6、W9 用 README 作为数量依据，属于二级证据；R3 只验可解析，不验相关性。
- 这与前一份报告的结论一致：R2 抓不到内容错误。

## 4 局限

- 20 条 × 单次 × 单模型，没有重复测量，得不出稳定率。
- 未做「无规则」对照组：结构化输出格式本身会提示义务字段，A/B 需要自由格式输出 + 盲评，本轮未做。
- 用例期望由本轮编写；M4 的期望已在发现中标注为规则歧义，未强行改成 `[1,4]`。
- 严格/宽松两种 R3 口径都在报告中给出，不合并成一个数。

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

期望：`R1 6/7`、`R2 13/13`、`R3 7/13`、`[common] R1 6/7；R2 5/5；R3 3/5`、`[specific] R1 0/0；R2 8/8；R3 4/8`、`R4 chars 205；lines 14；tokensUpper 205`、`FAIL 7`、退出码 1。

## 6 下一步（未做）

- 同一 20 条重复 5 次，报通过率而不是单次结果。
- 增加自由格式的「无规则」对照组，只机械判「有没有可解析锚」，看规则带来的行为差。
- 若要让 R3 稳定可机检，先改规则义务 1 的措辞（锚字段形态 + 是否要求支撑结论），再重跑本 pilot。
