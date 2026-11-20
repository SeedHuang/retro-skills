# rule 写作与评测经验沉淀（设计 / spec）

> 状态：待评审｜作者：主 agent｜日期：2026-11-19
> 范围：把 2026-11-19 会话中新增的 rule 写作与评测经验，沉淀为 `skills/rule-modeling/` 与 `skills/rule-eval/` 内的可执行条款。
> 非目标：不改任何规则正文、不改评测脚本、不改题库、不重跑评测、不改两个技能的既有条款语义。

## 1 背景与目标

2026-11-19 在 `evidence-before-conclusion` 上完成了一轮完整的「改规则 → 重签答案键 → 清数据 → 重跑四维」，过程中暴露了 19 条可复用经验（写作 9 条、评测 10 条）。这些经验此前只存在于会话里，没有落进技能，下一次会重犯。

**目标**：把这些经验写成条款，进 `rule-modeling`（写作侧 3 条）与 `rule-eval`（评测侧 10 条），每条都带可观察反例。

术语：
- **义务承载字段**：规则模型里承载某条义务判定的那个 `field`（如 `factQuoteMatches`）。
- **影响面枚举**：改一条义务前，逐题推演答案键是否会翻转。
- **一次通过门**：执行度前置门，`accepted` 提交中存在 `attempt > 1` 即不合格。
- **自述原因**：执行者在被拒收时写的一句话归因，落在提交账 `note` 字段。

## 2 范围与非目标

### 2.1 范围内

| # | 载体 | 增量 |
|---|---|---|
| R1 | `skills/rule-modeling/SKILL.md` | 3 条：义务与承载字段对齐、口径变更影响面枚举、预算压缩优先级 |
| R2 | `skills/rule-eval/references/lessons.md` | 10 条：评审侧经验（见 §3.2） |
| R3 | 两份文档的术语解释 | 义务承载字段、影响面枚举、一次通过门、自述原因，首次出现给中文解释 |

### 2.2 非目标

- 不改 `rules/` 下任何规则正文，不改 `scripts/` 下任何脚本，不改题库 `questions.json`。
- 不新增工具或命令。
- 不改两个技能里既有条款的语义，只追加或合并。

## 3 输入与输出

### 3.1 写作侧（进 `skills/rule-modeling/SKILL.md`）

1. **义务与承载字段对齐**：每条义务的要求必须由一个明确字段承载；要求落在义务 A、机检落在义务 B 即视为缺陷。反例：把「引文逐字」写在义务 7，机检却由义务 1 的 `factQuoteMatches` 判定。
2. **口径变更先做影响面枚举**：改义务措辞前，逐题推演答案键是否翻转，列出受影响题号再动手。反例：把「引文逐字」并入义务 1 后，C03/C04/C09 增加选项 A、C07 由 A 翻转为 F。
3. **预算压缩优先级**：字符/token 超限时，先压新加的句子，不压既有定义；压缩后逐条复核语义是否丢失。反例：把「拒绝下结论或请求授权」压成「拒答」，漏掉「请求授权」。

### 3.2 评测侧（进 `skills/rule-eval/references/lessons.md`）

R2-3 / R2-4 / R2-6 与既有条款同义，按 F2 合并进既有条目（R2-3 → `skills/rule-eval/SKILL.md:109`，合并时补「只认提交账」半句；R2-4 → `:57`；R2-6 → `:133`），不新增。

1. `rule-questions check` 只校验结构，不校验「答案键与规则语义一致」；必须用 3 份独立作答暴露漂移。反例：check 一直 ok，C03 三份作答 2:1 分裂。
2. 三份作答分裂是「键或表述过期」的信号，先查键再归因模型。反例：把分裂记成「模型不稳定」，未查键。
3. 一次通过门只认提交账；任何不落账的重试都绕得过它。反例：缺 note 直接 throw，答错不留痕，后续 accepted 仍是 attempt=1。
4. 拒收必须能归因：执行者自述原因写进提交账 `note`；缺 note 时 `reasons` 标注缺失，但仍落账。反例：T02 拒收只留机检理由，事后无法归因。
5. 断言型题目改答案时，`verdict` / `wrong_marks` 等冗余字段必须同步。反例：C07 由 A 改 F 后，verdict 仍写「错」。
6. 稳定性与复述只证明「表达可被独立读回」，不证明规则正确；判据是「3 份一致且等于已签键」。反例：27 份复述一致，但键本身过期。
7. 清数据不等于清报告；过期报告要显式带 `--reports`。反例：清理不带 `--reports`，旧口径报告留在同目录。
8. 改规则后必须新建报告目录，不能复用旧目录。反例：复用旧目录导致新旧证据混在一起。
9. 口径变更会改变 `promptChars` 与复述清单字符数，token 度量按新版重算。反例：沿用旧 promptChars，度量失真。
10. 「目标行」类任务必须要求执行者先逐字引用目标行。反例：未要求时 1/5 探针编造「我读到了第 6 行」。

### 3.3 输出形态

每条经验一个条目，形如「判据 + 反例」，不超过 2 行；同一术语只在一处定义，其余处引用，不重复解释。

## 4 状态与转移

文档条款生命周期：

| 状态 | 进入条件 | 离开条件 |
|---|---|---|
| 提案 | 主 agent 写入 | senior-sdet 互审无 P0/P1 |
| 评审通过 | 双方问题清零或书面一致 | 合并入技能正文 |
| 生效 | 合并完成且 `npm run check` 通过 | — |
| 废弃 | 后续被新条款取代 | 删除或标注被取代 |

## 5 失败面与边界

| # | 失败面 | 边界 |
|---|---|---|
| F1 | 经验写成口号，无法判定 | 每条必须带一个可观察反例 |
| F2 | 与既有条款重复或冲突 | 能合并就合并，不新增同义条目 |
| F3 | 把本轮特定事实当通用规则 | 反例可写具体题号，但通用条款只写「条件 → 处置」 |
| F4 | 条款膨胀导致技能过长 | 每条不超过 2 行，只写判据与反例 |
| F5 | 改到 `rules/` 或 `scripts/` | 只允许改 `skills/` 下两份文档 |

## 6 验收判据

| # | 判据（可观察） |
|---|---|
| AC1 | 13 条主题全覆盖；允许与既有条款合并，合并项须在 testcase 覆盖表注明承接条目 |
| AC2 | 写作侧 3 条与评测侧 10 条均含「判据 + 反例」两段 |
| AC3 | 受版本管理的实现改动只含 `skills/` 下三份文档：`rule-modeling/SKILL.md`、`rule-eval/SKILL.md`、`rule-eval/references/lessons.md`；spec / testcase / plan 与 `plans/current.json` 登记属流程簿记，不计入 |
| AC4 | `npm run check` 末行 `check 全部通过` |
| AC5 | 每份目标文档内同一术语只定义一次（引用处用链接指向定义，不重复解释） |
| AC6 | 每份目标文档内术语首次出现处有中文解释 |

## 7 依据锚

- `rules/evidence-before-conclusion.md:6` — 义务 1 含「path:line 须附该行原文子串（行号非义务编号）」
- `rules/evidence-before-conclusion.md:12` — 义务 7 为「数字复跑一致 且 引用含结论主体与关键值」
- `scripts/rule-exec.mjs:22-23` — `OBLIGATIONS` 与 `OBLIGATION_FIELDS` 固定为 o1–o6
- `scripts/rule-exec.mjs:214-221` — `deriveFirstPass` 以提交账 attempt 判定
- `scripts/rule-exec.mjs:329-340` — 拒收落账，缺 note 时追加标注
- `scripts/wrap-answer.mjs:19` — `FORMAT_SPEC` 读取配置文件
- `tools/docgen/models/rules/types/schema.mjs:7` — `RULE_MAX_CHARS = 700`
- `tools/docgen/models/rules/evals/common/format-spec.json:1` — 作答格式配置
- `skills/rule-eval/SKILL.md:57` — 执行度 record 与 `--note` 口径
- `skills/rule-eval/references/lessons.md` — 评测经验清单载体
- `skills/rule-eval/SKILL.md:109` — 执行度定义与「一次通过门是前置门不进分数」口径

## 8 依赖与风险

- 依赖 `carrier-conventions` 的正文规范与 `skill-inspector` 的体检判据。
- 风险：条款膨胀 → 每条限 2 行；语义重复 → 合并；误伤既有条款 → 只追加不改写。

## 9 显式假设

- 假设这些经验适用于所有 rule，不只 `evidence-before-conclusion`。
- 假设两个技能目录是 Junction，改源即生效，无需 `aas sync`（依据：`docs/architecture-history.md` 的运行时链接说明）。
- 假设「一次通过门」的现有语义不在本次调整范围内。
