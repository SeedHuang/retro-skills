# rule 写作与评测经验沉淀 测试用例（testcase）

> 被测对象：`docs/superpowers/specs/2026-11-19-rule-modeling-eval-lessons-design.md`（下称 `spec`；下文 `spec:N` 即该文件第 N 行），重点 §2.1 R1/R2/R3、§3.1 三条写作侧、§3.2 十条评测侧（含 `spec:45` 的合并说明）、§3.3 输出形态、§4 生命周期、§5 F1–F5、§6 AC1–AC6。
> **编写者：senior-sdet（独立上下文）**。
> **独立性声明：编写者 ≠ spec 作者 ≠ 施工者**。本文件只读 spec、`skills/rule-modeling/`、`skills/rule-eval/`、`scripts/`、`tools/docgen/models/rules/` 与 `package.json`；只写本文件，不修改 spec、skills、脚本或其他任何文件。
> **适用范围**：仓库当前工作区，分支与提交以评审时点为准；路径一律以仓库根为基准（相对路径）。目录面：`docs/superpowers/specs/`、`skills/rule-modeling/`、`skills/rule-eval/`、`scripts/`、`tools/docgen/models/rules/verify/`。
> **回答目标**：回答「spec 的 13 条主题（含按 `spec:45` 合并的 R2-3/R2-4/R2-6）、F1–F5、§4 状态转移与 AC1–AC6（AC1/AC2/AC3/AC5/AC6 已改口径）是否被可机械核对（grep 关键词）的用例覆盖，五要素是否齐全，负例与边界是否不少于正例」。
> **执行约定**：本席不执行任何命令（仅 Read / Glob / Grep 与写本文件）；下文 `rg` / `git` 命令供复核者原样执行，均为只读检索，不写入、不改文件。
> **实施状态（2026-11-19 只读核对）**：本轮 13 条新主题**未见落盘**于两份目标文档；周边文档存在部分同义片段（`skills/rule-eval/references/lessons.md:68`、`skills/rule-eval/SKILL.md:57`、`skills/rule-eval/SKILL.md:74`、`skills/rule-eval/SKILL.md:133`），须按 F2 合并而非新增。带「实施后」字样的用例，前置以该项落盘为准；断言内容取自 spec §6，不因当前未落盘而放宽。

## 0 术语（中文解释，逐条非空）

| 术语 | 中文解释 |
|---|---|
| 义务承载字段 | 规则模型里承载某条义务判定的那个 `field`，如 `factQuoteMatches`。 |
| 影响面枚举 | 改一条义务前，逐题推演答案键是否会翻转，并列出受影响题号。 |
| 一次通过门 | 执行度前置门：`accepted` 提交中存在 `attempt > 1` 即不合格。 |
| 自述原因 | 执行者被拒收时写的一句话归因，落在提交账 `note` 字段。 |
| 提交账 | `submissions/` 下的提交留痕；accepted 与 rejected 都要记账。 |
| 条款 | 技能文档中一条「判据 + 反例」的经验条目。 |
| 判据 | 可机械或人工核对、能给出通过／不通过结论的观察项。 |
| 反例 | 条款附带的一个具体错误形态，用来证明该条款可判定；按 F3 允许含具体题号。 |
| 承接条目 | 合并进既有条款时，被合并主题对应的既有条款位置（如 `skills/rule-eval/SKILL.md:57`）。 |
| 提案 | 条款生命周期状态：主 agent 已写入，尚未通过互审。 |
| 评审通过 | 条款生命周期状态：双方问题清零或书面一致。 |
| 生效 | 条款生命周期状态：合并完成且 `npm run check` 通过。 |
| 废弃 | 条款生命周期状态：被新条款取代，须删除或标注被取代。 |
| 漂移 | 答案键与规则语义或表述不再一致。 |
| 逐字引用 | 把目标行原文整段抄下，不做概括改写。 |

## 1 依据锚（结论行出处）

| # | 仓库相对路径:行 | 用于 |
|---|---|---|
| A1 | `docs/superpowers/specs/2026-11-19-rule-modeling-eval-lessons-design.md:3` | spec 当前状态「待评审」 |
| A2 | `docs/superpowers/specs/2026-11-19-rule-modeling-eval-lessons-design.md:25-27` | R1 / R2 / R3 三条载体与增量 |
| A3 | `docs/superpowers/specs/2026-11-19-rule-modeling-eval-lessons-design.md:37-41` | 写作侧 3 条（义务承载字段、影响面枚举、预算压缩） |
| A4 | `docs/superpowers/specs/2026-11-19-rule-modeling-eval-lessons-design.md:45-56` | `spec:45` 合并说明 + 评测侧 10 条逐条原文（均带反例） |
| A5 | `docs/superpowers/specs/2026-11-19-rule-modeling-eval-lessons-design.md:58-60` | 输出形态「判据 + 反例」「同术语只定义一次」 |
| A6 | `docs/superpowers/specs/2026-11-19-rule-modeling-eval-lessons-design.md:62-71` | §4 四状态与进入／离开条件 |
| A7 | `docs/superpowers/specs/2026-11-19-rule-modeling-eval-lessons-design.md:73-81` | F1–F5 失败面与边界 |
| A8 | `docs/superpowers/specs/2026-11-19-rule-modeling-eval-lessons-design.md:83-92` | AC1–AC6 验收判据 |
| A9 | `docs/superpowers/specs/2026-11-19-rule-modeling-eval-lessons-design.md:94-105` | §7 依据锚清单 |
| A10 | `skills/rule-modeling/SKILL.md:24-29` | 硬约束所在段（新条款落点） |
| A11 | `skills/rule-modeling/SKILL.md:26` | 已引用 `modeling-conventions` 六条（F2 去重对象） |
| A12 | `skills/rule-modeling/SKILL.md:20` | 渲染正文 100–700 字（预算压缩语境） |
| A13 | `skills/rule-eval/references/lessons.md:68` | 已有「一次通过门 / --note / 落账」片段 |
| A14 | `skills/rule-eval/references/lessons.md:48-57` | 出题后检查清单（既有条款区） |
| A15 | `skills/rule-eval/SKILL.md:133` | 已有「表达可被独立读回」同义条 |
| A16 | `skills/rule-eval/SKILL.md:74` | 已有「新建报告目录」同义条 |
| A17 | `skills/rule-eval/SKILL.md:109` | 既有「一次通过门」出现处（非本任务两份文档） |
| A18 | `skills/rule-eval/SKILL.md:57` | 已有「--note / 缺 note 落账 / 逐字引用目标行」片段 |
| A19 | `scripts/check-all.mjs:638-642` | `npm run check` 末行成功／失败文案 |
| A20 | `package.json:5` | `check` 脚本入口 |
| A21 | `scripts/rule-exec.mjs:214-221` | `deriveFirstPass` 以提交账 attempt 判定 |
| A22 | `tools/docgen/models/rules/verify/schema-notes.md:7` | `wrong_marks` 独立语义 |
| A23 | `tools/docgen/models/rules/verify/schema-notes.md:13` | `wrong_marks` 只出现在 assertion 型 |
| A24 | `tools/docgen/models/rules/verify/question-check.mjs:14` | `ANSWER_ONLY` 含 `verdict` / `wrong_marks` |
| A25 | `scripts/wrap-answer.mjs:151-152` | `promptChars` 字段与来源 |

## 2 取数与只读核对

### 2.1 13 条主题落地关键词映射（可执行检查的判定表）

判定规则：同一「逻辑条目」（一个列表项或一个自然段）内，**判据关键词集合全部出现**才算该主题判据落盘；**反例关键词集合全部出现**才算反例落盘。现状态为 2026-11-19 只读核对结果；R2-3 / R2-4 / R2-6 按 `spec:45` 合并，不新增独立条目（R2-3 → `skills/rule-eval/SKILL.md:109`、R2-4 → `:57`、R2-6 → `:133`）。

| 条款ID | 覆盖（spec 节号） | 判据关键词（同一逻辑条目内 AND） | 反例关键词（同一逻辑条目内 AND） | 承接条目 | 现状态 |
|---|---|---|---|---|---|
| R1-1 | §3.1-1 | 义务、承载字段、明确字段 | 反例、义务、字段 | — | 未落盘（「承载字段」在两份目标文档 0 命中） |
| R1-2 | §3.1-2 | 影响面、翻转、题号 | 反例、翻转、题号 | — | 未落盘（「影响面」在两份目标文档 0 命中） |
| R1-3 | §3.1-3 | 超限、新加、既有定义 | 反例、拒答、请求授权 | — | 未落盘（「预算压缩」语义未见） |
| R2-1 | §3.2-1 | rule-questions、结构、3 份 | 反例、结构、漂移 | — | 未落盘（lessons 无 `rule-questions`） |
| R2-2 | §3.2-2 | 分裂、键、表述 | 反例、键、过期 | — | 未落盘（`分裂` 0 命中） |
| R2-3 | §3.2-3 | 一次通过门、提交账、落账 | 反例、重试、绕过 | `skills/rule-eval/SKILL.md:109` | 片段已存在（lessons.md:68「防绕过一次通过门」、SKILL.md:109「一次通过门是前置门」），按 `spec:45` 合并、不新增 |
| R2-4 | §3.2-4 | `--note`、归因、落账 | 反例、缺 note、标注 | `skills/rule-eval/SKILL.md:57` | 已存在（lessons.md:68 已含 --note／归因／落账／缺 note），按 `spec:45` 合并 |
| R2-5 | §3.2-5 | verdict、wrong_marks、同步 | 反例、冗余字段、矛盾 | — | 未落盘（lessons 无 `wrong_marks`） |
| R2-6 | §3.2-6 | 复述、独立读回、已签 | 反例、一致、不证 | `skills/rule-eval/SKILL.md:133` | 同义句已存在（SKILL.md:133），按 `spec:45` 合并、不复制 |
| R2-7 | §3.2-7 | `--reports`、过期、报告 | 反例、清数据、报告 | — | 未落盘（`--reports` 在 skills/ 0 命中） |
| R2-8 | §3.2-8 | 新建、报告目录 | 反例、复用、旧目录 | `skills/rule-eval/references/lessons.md` | 未落盘（同义句按 TC-R2-08 前置与 testcase:129 步骤迁入 lessons.md，不新增第二处） |
| R2-9 | §3.2-9 | `promptChars`、字符数、token | 反例、旧版、重算 | — | 未落盘（`promptChars` 在 skills/ 0 命中） |
| R2-10 | §3.2-10 | 目标行、逐字引用 | 反例、编造、声称 | `skills/rule-eval/references/lessons.md` | 片段迁入（按 TC-R2-10 前置与 testcase:131 步骤并入 lessons.md，不新增第二处） |

- U1 已关闭：`spec:45` 现行映射为「R2-3 → `skills/rule-eval/SKILL.md:109`；R2-4 → `:57`；R2-6 → `:133`」，不再列 `:74`；`:109` 原文含「一次通过门」，与 R2-3 主题对应（见 §6 U1）。
- 反例关键词列对合并项仍须核验：合并进既有条目后，不得丢掉反例（`spec:47-52` 每条均带反例）。

### 2.2 数字与查无记录口径

| 项 | 值 | 取数命令／检索式 | 适用范围 |
|---|---|---|---|
| 用例总数 | 49 | `rg -c "^\| TC-[A-Z0-9]+-[0-9]+ \| (正例\|负例\|边界)" docs/superpowers/specs/2026-11-19-rule-modeling-eval-lessons-design-testcase.md` | 本文件 §3 用例表 |
| 正例 | 23 | `rg -c "^\| TC-[A-Z0-9]+-[0-9]+ \| 正例" docs/superpowers/specs/2026-11-19-rule-modeling-eval-lessons-design-testcase.md` | 本文件 §3 用例表 |
| 负例 | 14 | `rg -c "^\| TC-[A-Z0-9]+-[0-9]+ \| 负例" docs/superpowers/specs/2026-11-19-rule-modeling-eval-lessons-design-testcase.md` | 本文件 §3 用例表 |
| 边界 | 12 | `rg -c "^\| TC-[A-Z0-9]+-[0-9]+ \| 边界" docs/superpowers/specs/2026-11-19-rule-modeling-eval-lessons-design-testcase.md` | 本文件 §3 用例表 |
| 负例 + 边界 | 26 | 上两行之和（14 + 12） | 本文件 §3 用例表 |
| 条款落盘映射行 | 13 | `rg -c "^\| R[12]-[0-9]+ \| §" docs/superpowers/specs/2026-11-19-rule-modeling-eval-lessons-design-testcase.md` | 本文件 §2.1 |
| 「承载字段」在两份目标文档 | 0 条 | `rg -n "承载字段" skills/rule-modeling/SKILL.md skills/rule-eval/references/lessons.md` | 两份目标文档；方式为该 rg；结果 0 条（查无记录；skills 本轮未改） |
| 「--reports」在 skills | 0 条 | `rg -n -- "--reports" skills` | `skills/`；方式为该 rg；结果 0 条（查无记录；skills 本轮未改） |
| 「promptChars」在 skills | 0 条 | `rg -n "promptChars" skills` | `skills/`；方式为该 rg；结果 0 条（查无记录；skills 本轮未改） |
| 「一次通过门」在两份目标文档 | modeling 0 ／ lessons 1 | `rg -c "一次通过门" skills/rule-modeling/SKILL.md skills/rule-eval/references/lessons.md` | 两份目标文档；结果 0 与 1（AC5 `spec:91`、AC6 `spec:92` 均为「每份目标文档内」口径，与 §3.3 一致，见 TC-AC5-01、TC-TERM-04） |
| 本文件机器绝对路径锚 | 0 条 | `rg -n "file:[/]{3}" docs/superpowers/specs/2026-11-19-rule-modeling-eval-lessons-design-testcase.md`；`rg -n "[A-Za-z]:\\" docs/superpowers/specs/2026-11-19-rule-modeling-eval-lessons-design-testcase.md` | 本文件；两条均 0 条（查无记录） |

**未授权不查**：本席未被要求不查；只检索仓库内上述目录，未访问仓外路径，未对任何产物做写入或删除。

## 3 测试用例

### 3.1 R1：rule-modeling 三条（§3.1）

| 编号 | 类型 | 覆盖 | 前置 | 步骤 | 预期 | 判据 |
|---|---|---|---|---|---|---|
| TC-R1-01 | 正例 | §3.1-1／R1／AC1／AC2 | 实施后；`skills/rule-modeling/SKILL.md` 已写入该条。 | `rg -n "承载字段" skills/rule-modeling/SKILL.md`；读命中条目全句。 | 同一列表项内同时出现「义务」「承载字段」「明确字段」，并有一句「反例：」给出「要求落在义务 A、机检落在义务 B」的具体错例。 | 四词同条目 + 反例行含「义务」「字段」；缺一判不通过（依据 `spec:39`、`skills/rule-modeling/SKILL.md:24-29`）。 |
| TC-R1-02 | 正例 | §3.1-2／R1／AC1／AC2 | 实施后。 | `rg -n "影响面" skills/rule-modeling/SKILL.md`；读该条目。 | 条目含「影响面」与「翻转」「题号」，要求先列受影响题号再动手；反例写明「并入后哪些题增加选项、哪题翻转」（题号允许，见 F3 新口径）。 | 判据关键词三项齐全且反例含「翻转」「题号」（依据 `spec:40`、`spec:79`）。 |
| TC-R1-03 | 正例 | §3.1-3／R1／AC1／AC2 | 实施后。 | `rg -n "超限" skills/rule-modeling/SKILL.md`；读该条目。 | 条目含超限处置：先压新加句子、不压既有定义、压缩后逐条复核语义；反例写明把「拒绝下结论或请求授权」压成「拒答」而漏掉「请求授权」。 | 三项关键词齐全且反例含「拒答」「请求授权」（依据 `spec:41`、`skills/rule-modeling/SKILL.md:20`）。 |
| TC-R1-04 | 负例 | F2 | 实施后。 | `rg -n "模型唯一源\|判例一正一反" skills/rule-modeling/SKILL.md`。 | 命中总数恰为 1（既有 `skills/rule-modeling/SKILL.md:26`）；新增条款不得复述 `modeling-conventions` 六条。 | 命中计数等于 1；出现第 2 处即判 F2 不合（依据 `spec:78`、`skills/rule-modeling/SKILL.md:26`）。 |
| TC-R1-05 | 边界 | F4／§3.3 | 实施后；三条已落盘。 | 逐条读 R1 三个列表项，数物理行。 | 每条 ≤2 行；恰好 2 行（1 行判据 + 1 行反例）判通过，出现第 3 行判不通过。 | 逐条行数 ≤2（依据 `spec:80`、`spec:58`）。 |
| TC-R1-06 | 边界 | F3／§3.3（通用条款抽象性） | 实施后。 | 逐条读 R1 三条，切成「判据段」与「反例段」；分别在两段执行 `rg -n "C0[0-9]\|T0[0-9]\|2026-11-19"`。 | 判据段 0 命中（只写「条件 → 处置」）；反例段允许出现具体题号/日期，但须服务于该反例；判据段出现题号即判不合。 | 判据段 0 命中、反例段题号仅作反例（依据 `spec:79`、`spec:60`）。 |
| TC-R1-07 | 正例 | F3（反例允许题号） | 实施后；R1-2 已落盘。 | 读 R1-2 反例段，确认是否含 `C03`／`C04`／`C09`／`C07` 等题号（`spec:40` 原文即含）。 | 反例段允许出现具体题号，且能一一对应「并入后增加选项／翻转」；不得仅因反例含题号判 F3 不合。 | 反例段题号存在且与翻转描述对应（依据 `spec:40`、`spec:79`）。 |

### 3.2 R2：rule-eval 十条（§3.2，含 `spec:45` 合并项）

| 编号 | 类型 | 覆盖 | 前置 | 步骤 | 预期 | 判据 |
|---|---|---|---|---|---|---|
| TC-R2-01 | 正例 | §3.2-1／R2／AC1／AC2 | 实施后；`skills/rule-eval/references/lessons.md` 已写入。 | `rg -n "rule-questions" skills/rule-eval/references/lessons.md`；读该条目。 | 条目写明 `rule-questions check` 只校验结构、不校验答案键与规则语义一致，故须 3 份独立作答暴露漂移；反例给出「结构全绿但键漂移」。 | 条目含 `rule-questions`、结构、3 份；反例含结构、漂移（依据 `spec:47`、`skills/rule-eval/references/lessons.md:48-57`）。 |
| TC-R2-02 | 正例 | §3.2-2／R2／AC1／AC2 | 实施后。 | `rg -n "分裂" skills/rule-eval/references/lessons.md`。 | 条目写明三份作答分裂 = 键或表述过期的信号，处置为先查键再归因模型；反例给出「先改模型不改键」。 | 条目含分裂、键、表述；反例含键、过期（依据 `spec:48`）。 |
| TC-R2-03 | 正例 | §3.2-3／R2／AC1／AC2 | 实施后；按 `spec:45` 合并进 `skills/rule-eval/SKILL.md:109`（该行原文含「一次通过门」）。 | `rg -n "一次通过门\|提交账" skills/rule-eval/SKILL.md`；读 `:109` 所在条目。 | 条目写明一次通过门只认提交账，不落账的重试可绕过，故拒收必须落账；反例给出「重试不留痕仍算一次通过」。 | 条目含一次通过门、提交账、落账；反例含重试、绕过（依据 `spec:49`、`spec:45`、`skills/rule-eval/SKILL.md:109`）。 |
| TC-R2-04 | 正例 | §3.2-4／R2／AC1／AC2 | 实施后；按 `spec:45` 合并进 `skills/rule-eval/SKILL.md:57`，现状 `skills/rule-eval/references/lessons.md:68` 已有同义内容。 | 读 `skills/rule-eval/references/lessons.md:68` 与 `skills/rule-eval/SKILL.md:57`。 | 拒收须可归因：自述原因写 `note`，缺 note 时 `reasons` 标缺失但仍落账；反例行给出「拒收不写 note 导致无法归因」。 | 条目含 `--note`、归因、落账、缺 note、标注；若内容重复出现两次则判 F2（依据 `spec:50`、`skills/rule-eval/references/lessons.md:68`）。 |
| TC-R2-05 | 正例 | §3.2-5／R2／AC1／AC2 | 实施后。 | `rg -n "wrong_marks" skills/rule-eval/references/lessons.md`。 | 条目写明断言型题目改答案时 `verdict` / `wrong_marks` 等冗余字段必须同步；反例给出「只改 answer 不改 verdict，键自相矛盾」。 | 条目含 verdict、wrong_marks、同步；反例含冗余字段、矛盾（依据 `spec:51`、`tools/docgen/models/rules/verify/schema-notes.md:7`）。 |
| TC-R2-06 | 正例 | §3.2-6／R2／AC1／AC2 | 实施后；按 `spec:45` 合并，同义句现存 `skills/rule-eval/SKILL.md:133`。 | `rg -n "独立读回" skills/rule-eval/SKILL.md`。 | 条目写明稳定性与复述只证明表达可被独立读回、不证明规则正确，判据是 3 份一致且等于已签键；反例给出「三份一致即判规则正确」。 | 条目含复述、独立读回、已签；反例含一致、不证（依据 `spec:52`、`skills/rule-eval/SKILL.md:133`）。 |
| TC-R2-07 | 正例 | §3.2-7／R2／AC1／AC2 | 实施后。 | `rg -n -- "--reports" skills/rule-eval/references/lessons.md`。 | 条目写明清数据不等于清报告，过期报告须显式带 `--reports`；反例给出「清完数据仍引用旧报告当证据」。 | 条目含 `--reports`、过期、报告；反例含清数据、报告（依据 `spec:53`）。 |
| TC-R2-08 | 正例 | §3.2-8／R2／AC1／AC2 | 实施后；同义句现存 `skills/rule-eval/SKILL.md:74`。 | `rg -n "报告目录" skills/rule-eval/references/lessons.md`。 | 条目写明改规则后必须新建报告目录、不得复用旧目录；反例给出「复用旧目录导致新旧口径混在一份报告」。 | 条目含新建、报告目录；反例含复用、旧目录（依据 `spec:54`、`skills/rule-eval/SKILL.md:74`）。 |
| TC-R2-09 | 正例 | §3.2-9／R2／AC1／AC2 | 实施后。 | `rg -n "promptChars" skills/rule-eval/references/lessons.md`。 | 条目写明口径变更会改变 `promptChars` 与复述清单字符数，token 度量按新版重算；反例给出「沿用旧版字符数算 token」。 | 条目含 `promptChars`、字符数、token；反例含旧版、重算（依据 `spec:55`、`scripts/wrap-answer.mjs:151-152`）。 |
| TC-R2-10 | 正例 | §3.2-10／R2／AC1／AC2 | 实施后；片段现存 `skills/rule-eval/SKILL.md:57`。 | `rg -n "目标行" skills/rule-eval/references/lessons.md`。 | 条目写明「目标行」类任务必须先逐字引用目标行；反例给出「不引用即声称我读到了」。 | 条目含目标行、逐字引用；反例含编造、声称（依据 `spec:56`、`skills/rule-eval/SKILL.md:57`）。 |
| TC-R2-11 | 负例 | F2／§3.2-6 | 实施后。 | `rg -n "独立读回" skills/rule-eval/SKILL.md skills/rule-eval/references/lessons.md`。 | 两文件合计命中 ≤1；若 lessons 侧落条，则 SKILL.md:133 那句须删除或改为显式指针（含「同条」「见」）。 | 合计 1 处，或另一处为指针；两处完整同义句即判 F2 不合（依据 `spec:78`、`skills/rule-eval/SKILL.md:133`）。 |
| TC-R2-12 | 负例 | F2／§3.2-3／§3.2-4 | 实施后。 | `rg -n "一次通过门" skills/rule-eval/SKILL.md`；`rg -c "缺 note" skills/rule-eval/references/lessons.md`。 | 「一次通过门」在 SKILL.md 可有多处使用句（现状 `:109`、`:111`），但完整定义/同义条款只能并入 `:109`；「缺 note」只保留在 `skills/rule-eval/references/lessons.md:68`；均不得另起同义第二条。 | 定义形态计数 ≤1（使用句不计，依据 AC5 `spec:91`）；新增语义并入 `:109` 与 `lessons.md:68`（依据 `spec:78`、`spec:45`）。 |
| TC-R2-13 | 边界 | AC1／F2（合并计数与承接锚有效性） | 实施后；R2-3/R2-4/R2-6 选择合并。 | 读本文件 §2.1「承接条目」列；逐一到承接行核对含该主题关键词：R2-3 → `skills/rule-eval/SKILL.md:109` 含「一次通过门」、R2-4 → `:57` 含 `--note`、R2-6 → `:133` 含「独立读回」。 | 每个合并项在 §2.1「承接条目」列有明确落点且该行存在、含对应关键词（承接锚不得指向无关行，如旧 U1 的 `:74`）；AC1「13 条主题全覆盖」按主题计数，不按独立段落计数。 | 13 个主题均可指回 §2.1 条款ID；3 个合并项承接锚存在且关键词命中（依据 `spec:87`、`spec:45`）。 |
| TC-R2-14 | 边界 | §3.2-9（字段名形态） | 实施后。 | `rg -n "promptChars" skills/rule-eval/references/lessons.md`；看是否带反引号。 | 字段名须以 `` `promptChars` `` 反引号形态出现，与脚本字段逐字一致；中文别名不算。 | 命中行含反引号包裹的 `promptChars`（依据 `spec:55`、`scripts/wrap-answer.mjs:152`）。 |
| TC-R2-15 | 负例 | AC1（合并未注明承接） | 实施后；某合并项只在文档内改写而未在覆盖表登记承接口。 | 读本文件 §2.1「承接条目」列。 | 若合并项承接条目为空或指向不存在行，AC1 判不通过；不得以「已合并」口头代替映射。 | 每条合并项承接条目非空且指向存在行（依据 `spec:87`、`spec:45`）。 |

### 3.3 输出形态：判据＋反例、2 行上限（§3.3／F1／F4）

| 编号 | 类型 | 覆盖 | 前置 | 步骤 | 预期 | 判据 |
|---|---|---|---|---|---|---|
| TC-FMT-01 | 正例 | §3.3／AC2 | 实施后；13 条主题落盘。 | 分别对 `skills/rule-modeling/SKILL.md`（3 条）与 `skills/rule-eval/references/lessons.md`（10 条主题）按 §2.1 逐条读。 | 写作侧 3 条与评测侧 10 条主题均含可辨识的「判据」与「反例」两段；合计 ≥13 处「反例」。 | 3/3 与 10/10 两段齐全（依据 `spec:88`、`spec:58`）。 |
| TC-FMT-02 | 负例 | F1 | 实施后。 | `rg -n "反例[:：].*(注意\|别写错\|务必)" skills/rule-modeling/SKILL.md skills/rule-eval/references/lessons.md`。 | 0 条命中；每个反例须含可观察 token（数字、反引号字段名、命令或具体字符串），不能只写口号。 | 0 命中，且抽查每条反例至少 1 个反引号片段或数字（依据 `spec:77`）。 |
| TC-FMT-03 | 负例 | F4 | 实施后。 | 逐条统计 13 个条款块的物理行数。 | 出现任意一条 ≥3 行即不通过；反例：把两条经验塞进同一 3 行段落。 | 逐条 ≤2 行（依据 `spec:80`）。 |
| TC-FMT-04 | 边界 | F4（恰好 2 行） | 实施后；某条恰好写成「判据一行 + 反例一行」。 | 数该条行数。 | 2 行判通过；不允许因「太紧」而放宽到 3 行。 | 行数 = 2 判通过（依据 `spec:80`、`spec:58`）。 |
| TC-FMT-05 | 边界 | §3.3／AC5（口径一致性） | 两份文档已落盘。 | 对「一次通过门」在每份目标文档内分别计数「定义形态」与「引用形态」。 | §3.3（`spec:60`）「只在一处定义」与 AC5（`spec:91`）「只定义一次」读法一致：同一术语每份文档内定义 ≤1，后续处为链接/指针；不存在需要二选一的互斥分支。 | 每份文档定义计数 ≤1 且第二处为引用形态（依据 `spec:60`、`spec:91`）。 |

### 3.4 AC5 术语定义唯一性

| 编号 | 类型 | 覆盖 | 前置 | 步骤 | 预期 | 判据 |
|---|---|---|---|---|---|---|
| TC-AC5-01 | 正例 | AC5 | 实施后。 | 对「义务承载字段」「影响面枚举」「一次通过门」「自述原因」四个术语，分别在两份目标文档内检索定义形态（括号释义或「指……」）。 | 每个术语在每份出现该术语的文档内定义 ≤1 次；未出现的文档记 na（不在该文档定义）。 | 单文档定义计数 ≤1（依据 `spec:91`、`spec:27`）。 |
| TC-AC5-02 | 边界 | AC5／§3.3（引用形态） | 实施后。 | 取同一术语在文档内的第二处出现，检查是否含「见」「参考」「同」「→」等指针且不再展开释义。 | 指针形态不计为定义；若第二处再次展开完整释义则计为第 2 次定义并判不通过。 | 第二处为指针且无完整释义（依据 `spec:91`、`spec:60`）。 |
| TC-AC5-03 | 负例 | AC5（同文档重复定义） | 实施后。 | `rg -c "一次通过门" skills/rule-eval/references/lessons.md`；对「影响面枚举」「自述原因」同法各查一次，并人工判定义形态。 | 同一术语在同一份文档出现两处完整中文解释即不通过。 | 每个术语单文档定义计数 ≤1（依据 `spec:91`）。 |

### 3.5 AC6 术语首次解释

| 编号 | 类型 | 覆盖 | 前置 | 步骤 | 预期 | 判据 |
|---|---|---|---|---|---|---|
| TC-TERM-01 | 正例 | AC6／R3 | 实施后；四个术语按 R3 落在对应文档。 | 对四个术语各取两份目标文档内的首个命中行。 | 每个术语在其出现的文档内首次命中行带中文解释（括号释义或「术语」指……）；未出现的文档不要求，记 na。 | 出现的术语首现行均有解释形态（依据 `spec:92`、`spec:27`）。 |
| TC-TERM-02 | 负例 | AC6（现状缺口） | 只读核对，未实施。 | `rg -n "一次通过门" skills/rule-eval/references/lessons.md`；看首行 `skills/rule-eval/references/lessons.md:68`。 | 该行为使用句，无括号释义也无「指……」定义；据此 AC6 当前不通过，须在该处或更早处补解释。 | 首现行不含解释形态即判不通过（依据 `spec:92`、`skills/rule-eval/references/lessons.md:68`）。 |
| TC-TERM-03 | 边界 | AC6（解释形态） | 实施后。 | 构造两种写法各一条：`一次通过门（accepted 提交存在 attempt > 1 即不合格）` 与 `「一次通过门」指 accepted 提交存在 attempt > 1 即不合格`。 | 两种均判通过；仅写同义词（如「首过门」）不判通过。 | 括号或「指」任一成立（依据 `spec:92`）。 |
| TC-TERM-04 | 边界 | AC6（首现范围） | 实施后。 | `rg -n "一次通过门" skills/rule-eval/SKILL.md`；与两份目标文档首现比较。 | 全局更早出现处（`skills/rule-eval/SKILL.md:109`）不计入 AC6；AC6 只约束两份目标文档内的首现。 | 判定范围限定两份目标文档（依据 `spec:92`、`skills/rule-eval/SKILL.md:109`）。 |

### 3.6 F5／AC3 改动范围

| 编号 | 类型 | 覆盖 | 前置 | 步骤 | 预期 | 判据 |
|---|---|---|---|---|---|---|
| TC-SCOPE-01 | 正例 | AC3／F5 | 实施完成且已提交。 | `git status --porcelain`；`git diff --name-only`（受版本管理改动）。 | 受版本管理的实现改动仅三份 tracked 文档：`skills/rule-modeling/SKILL.md`、`skills/rule-eval/SKILL.md`、`skills/rule-eval/references/lessons.md`；spec / testcase / plan 与 `plans/current.json` 登记属流程簿记，不计入（AC3）。 | tracked 改动集合 ⊆ 三份 tracked 文档，`plans/current.json` 不计入（依据 `spec:89`；F5 的「只允许改 `skills/`」按 AC3 三份口径解读，见 `spec:81`）。 |
| TC-SCOPE-02 | 负例 | F5／§2.2 | 实施完成。 | `git status --porcelain -- rules scripts tools`；`git diff -- tools/docgen/models/rules/jsons`。 | 两条均无输出；`questions.json`、脚本、`rules/` 均不得改动。 | 两条命令空输出（依据 `spec:31`、`spec:81`）。 |
| TC-SCOPE-03 | 边界 | AC3（流程簿记不计） | 本文件已落盘且未提交；`plans/current.json` 已登记本任务。 | `git status --porcelain`；看本文件、spec 与 `plans/current.json` 的前缀。 | spec、本 testcase、plan 在 `git status --porcelain` 中若显示 `??`（未跟踪），与 `plans/current.json` 一并属流程簿记，按 AC3 不计入受版本管理改动；只有 tracked 三份文档计入。 | 未跟踪的 spec/testcase/plan 与 `plans/current.json` 均不计入，tracked 集合仍只有三份 tracked 文档（依据 `spec:89`）。 |
| TC-SCOPE-04 | 负例 | §2.2（不新增工具／命令） | 实施完成。 | `git diff -- package.json`；`rg -n "lessons" package.json`。 | 两条均空／0 命中；不得新增 npm 脚本或工具。 | 0 改动 + 0 命中（依据 `spec:32`）。 |

### 3.7 AC4 检查门

| 编号 | 类型 | 覆盖 | 前置 | 步骤 | 预期 | 判据 |
|---|---|---|---|---|---|---|
| TC-GATE-01 | 正例 | AC4 | 实施完成。 | `npm run check` | 退出码 0；末行 `check 全部通过`。 | 末行逐字相等（依据 `scripts/check-all.mjs:642`、`package.json:5`）。 |
| TC-GATE-02 | 负例 | AC4（不得带病标生效） | 实施完成；人为让新文件名或文档内容触发某一子检查失败。 | `npm run check` | 输出 `check 未通过`、退出码非 0；此时文档条款不得标为「生效」。 | 失败文案为 `check 未通过` 且状态不标生效（依据 `scripts/check-all.mjs:638-640`、`spec:70`）。 |

### 3.8 §4 状态与转移

| 编号 | 类型 | 覆盖 | 前置 | 步骤 | 预期 | 判据 |
|---|---|---|---|---|---|---|
| TC-ST-01 | 正例 | §4（提案 → 评审通过） | spec 头状态为「待评审」；本 testcase 已落盘。 | `rg -n "状态：" docs/superpowers/specs/2026-11-19-rule-modeling-eval-lessons-design.md`；读本文件 §6 问题项。 | 本文件「未决（P0/P1）」计数为 0 或存在「书面一致」行时，spec 状态行方可改为「评审通过」。 | 未决 P0/P1 计数 = 0 或书面一致行存在（依据 `spec:68`、`spec:3`）。 |
| TC-ST-02 | 正例 | §4（评审通过 → 生效） | 评审通过；条款已合并入两份文档。 | 读两份文档确认 13 条主题存在；`npm run check`。 | 合并完成 + check 末行 `check 全部通过`，方可标「生效」。 | 两条件同时成立（依据 `spec:70`、`scripts/check-all.mjs:642`）。 |
| TC-ST-03 | 正例 | §4（生效 → 废弃） | 存在被新条款取代的旧条款。 | 对旧条款关键词检索两份文档。 | 旧条款二选一：已删除（0 命中），或保留但同行含「被取代」并指向新条款。 | 删除或被取代标注二者恰一（依据 `spec:71`）。 |
| TC-ST-04 | 负例 | §4（跳过评审通过） | 两份文档已改且 check 通过，但本 testcase 缺失或仍有未决问题。 | 读 spec 状态行。 | 不得标「评审通过」，更不得标「生效」；只能维持「提案」。 | 状态行不等于「评审通过」或「生效」（依据 `spec:68`）。 |
| TC-ST-05 | 负例 | §4（废弃不处置） | 某旧条款已被新条款取代。 | `rg -n "<旧条款关键词>" skills/rule-modeling/SKILL.md skills/rule-eval/references/lessons.md`。 | 仍原样存在且无「被取代」标注即不通过；废弃必须删除或标注。 | 命中行须 0 条，或含「被取代」（依据 `spec:71`）。 |
| TC-ST-06 | 边界 | §4（书面一致分支） | 仍有 1 条未决问题，但双方书面同意带条件通过。 | 在本文件或 gate 记录中查「书面一致」行。 | 该行须写明问题编号、双方名称与条件；满足则允许从「提案」转「评审通过」。 | 行内含问题编号 + 双方 + 条件三项（依据 `spec:69`）。 |

### 3.9 条款事实性（与脚本／数据一致）

| 编号 | 类型 | 覆盖 | 前置 | 步骤 | 预期 | 判据 |
|---|---|---|---|---|---|---|
| TC-TRUTH-01 | 正例 | §3.2-3／§7 | 实施后。 | 读 `scripts/rule-exec.mjs:214-221`；对照 R2-3 条款文本。 | 代码以提交账 `attempt > 1` 判定 `firstPass`；条款「一次通过门只认提交账」与代码一致。 | 条款含提交账、attempt；代码含 `deriveFirstPass`、`attempt`（依据 `spec:49`、`scripts/rule-exec.mjs:214-221`）。 |
| TC-TRUTH-02 | 负例 | §3.2-5（反向描述） | 实施后。 | `rg -n "wrong_marks.*(不必\|可省)" skills/rule-modeling/SKILL.md skills/rule-eval/references/lessons.md`；另查 `rg -n "wrong_marks" tools/docgen/models/rules/verify/schema-notes.md`。 | 反向描述 0 命中；`wrong_marks` 在 schema 内确实存在且独立，条款「必须同步」有据。 | 反向 0 命中 + schema 命中 ≥1（依据 `spec:51`、`tools/docgen/models/rules/verify/schema-notes.md:7`）。 |
| TC-TRUTH-03 | 边界 | §3.2-9（字段名对齐） | 实施后。 | `rg -n "promptChars" scripts/wrap-answer.mjs`；对照文档写法。 | 脚本确有 `promptChars` 字段，文档用的字面名必须与脚本一致，不得改成「提示字符数」等别名。 | 两侧字面名相同（依据 `scripts/wrap-answer.mjs:152`、`spec:55`）。 |

## 4 负例与边界占比账

| 项 | 数量 | 说明 |
|---|---|---|
| 正例 | 23 | 13 条主题落地 + 形态／AC5／AC6／范围／门／状态／事实性主路径 + F3 反例允许题号 |
| 负例 | 14 | 重复条款、口号反例、超 2 行、同文档重复定义、合并未注明承接、无解释、越界改动、跳过状态等 |
| 边界 | 12 | 2 行临界、引用形态、合并计数、字段名形态、未跟踪文件、书面一致 |
| 合计 | 49 | 负例 + 边界 = 26，≥ 正例 23（满足「负例与边界不少于正例」） |

## 5 给作者的建议（不代表本席裁决，不改 spec）

> 本轮 8 条缺口（原 §5 表 #1–#6 + 复核轮 U1/U2 对应 #7/#8）均已按修订后的 spec 关闭，逐条标注依据行号。

| # | 原问题 | 关闭状态 | 依据（spec 行号） |
|---|---|---|---|
| 1 | §3.3 与 AC5 的关键词唯一性互斥 | 已关闭 | `spec:60` 改为「同一术语只在一处定义，其余处引用，不重复解释」；`spec:91` AC5 改为「同一术语在目标文档中只定义一次（引用处用链接指向定义，不重复解释）」；两处读法已统一（TC-FMT-05、TC-AC5-01） |
| 2 | §3.2 十条只给判据、缺反例 | 已关闭 | `spec:47-56` 十条每条均带「反例：」；`spec:88` AC2 明确「写作侧 3 条与评测侧 10 条均含判据 + 反例」（TC-FMT-01、TC-R2-01～10） |
| 3 | AC3 未覆盖本 testcase 自身路径 | 已关闭 | `spec:89` 明确「受版本管理的实现改动只含 `skills/` 下三份文档：`rule-modeling/SKILL.md`、`rule-eval/SKILL.md`、`rule-eval/references/lessons.md`；spec / testcase / plan 与 `plans/current.json` 登记属流程簿记，不计入」（TC-SCOPE-01、TC-SCOPE-03） |
| 4 | AC1 的 13 条在 F2 合并后无法按条计数 | 已关闭 | `spec:87` 改为「13 条主题全覆盖；允许与既有条款合并，合并项须在 testcase 覆盖表注明承接条目」；`spec:45` 指定合并去向（TC-R2-13、TC-R2-15、§2.1 承接条目列） |
| 5 | F3 禁题号与 §3.1-2 反例含题号冲突 | 已关闭 | `spec:79` 改为「反例可写具体题号，但通用条款只写『条件 → 处置』」；判据段抽象、反例段可带题号（TC-R1-06、TC-R1-07） |
| 6 | R2-3/R2-4/R2-6 与既有文档同义、合并方式未定 | 已关闭 | `spec:45` 明确「按 F2 合并进既有条目（R2-3 → `skills/rule-eval/SKILL.md:109`；R2-4 → `:57`；R2-6 → `:133`），不新增」（TC-R2-11、TC-R2-12、TC-R2-13、§2.1 承接条目列） |
| 7 | U1：`spec:45` 曾把 `:74` 列为 R2-3/R2-4/R2-6 承接位置之一 | 已关闭（本轮复核） | `spec:45` 现为「R2-3 → `skills/rule-eval/SKILL.md:109`；R2-4 → `:57`；R2-6 → `:133`」，`:74` 已移除；`:109` 原文含「一次通过门」（TC-R2-03、TC-R2-13、§2.1） |
| 8 | U2：AC5/AC6 的「范围」读法需统一 | 已关闭（本轮复核） | `spec:91` 现为「每份目标文档内同一术语只定义一次」；`spec:92` 现为「每份目标文档内术语首次出现处有中文解释」（TC-AC5-01/02/03、TC-TERM-01/04） |

> 余量观察（非阻塞，供作者确认，不作为问题项）：N1 `spec:45` 把 R2-3 承接到 `:109`，但该行现文只讲「前置门不进分数」，不含「只认提交账／不落账重试可绕过」，合入时须补该句比对（或改指 `lessons.md:68`）；N2 `spec` §7 依据锚未列 `skills/rule-eval/SKILL.md:109`，与 `spec:45` 现用承接锚有一处不闭合。二者均判 P2，不构成 P0/P1。

## 6 问题项（待澄清，非本席裁决）

| # | 问题 | 位置 | 未决 |
|---|---|---|---|
| Q1–Q6 | 原 6 条待澄清项 | 见 §5 | 否（均已关闭，依据见 §5） |
| U1 | `spec:45` 曾把 `skills/rule-eval/SKILL.md:74` 列为 R2-3/R2-4/R2-6 的承接位置之一（`:74` 实为 R2-8 语境） | `spec:45` | 否（已关闭：`spec:45` 现为「R2-3 → `:109`；R2-4 → `:57`；R2-6 → `:133`」，`:74` 已移除；`skills/rule-eval/SKILL.md:109` 原文含「一次通过门」） |
| U2 | AC5（`spec:91`）与 AC6（`spec:92`）的术语范围读法 | `spec:91`、`spec:92` | 否（已关闭：两行均改为「每份目标文档内」；TC-AC5-01/02/03、TC-TERM-01/04 按此判定） |

> Q1–Q6、U1、U2 均已关闭；§5 另列 N1/N2 两条 P2 余量观察（非问题项、非阻塞）；本席不代作者改 spec。

## 7 正文自检

| 项 | 结论 |
|---|---|
| 五要素齐全 | 49 条用例均填「覆盖／前置／步骤／预期／判据」，无空缺（依据本文件 §3）。 |
| 覆盖可指回 | §10 覆盖总表 49 行，每行「覆盖点」均含 `§`、`AC` 或 `F` 编号（依据本文件 §10）。 |
| 依据锚 | §1 列 25 条锚，覆盖 spec、两份技能文档、`scripts/`、`tools/docgen/models/rules/verify/`、`package.json` 多文件；每条判据均带 `path:line`（依据本文件 §1）。 |
| 术语中文解释 | §0 共 15 条，解释均非空（依据本文件 §0）。 |
| 问题项 | 全过、无问题（原 Q1–Q6、U1、U2 均已关闭，依据本文件 §5、§6）；仅余 N1/N2 两条 P2 非阻塞观察（见 §5）。 |

## 8 附录 A：本席清单自检（原文摘句，逐条非空）

| # | 条目 | 原文摘句 | 判定 |
|---|---|---|---|
| 1 | 输入空间核对 | 「R1｜`skills/rule-modeling/SKILL.md`｜3 条：义务与承载字段对齐、口径变更影响面枚举、预算压缩优先级」（`spec:25`） | hit |
| 2 | 状态与转移核对 | 「提案｜主 agent 写入｜senior-sdet 互审无 P0/P1」（`spec:68`） | hit |
| 3 | 失败面核对 | 「F1｜经验写成口号，无法判定｜每条必须带一个可观察反例」（`spec:77`） | hit |
| 4 | 判据来源核对 | 「AC2｜写作侧 3 条与评测侧 10 条均含「判据 + 反例」两段」（`spec:88`） | hit |
| 5 | 确定性核对 | 「AC4｜`npm run check` 末行 `check 全部通过`」（`spec:90`） | hit |
| 6 | 回归资产核对 | 「不改两个技能里既有条款的语义，只追加或合并。」（`spec:33`） | hit |
| 7 | 判别力核对 | 「F3｜把本轮特定事实当通用规则｜反例可写具体题号，但通用条款只写「条件 → 处置」」（`spec:79`） | hit |
| 8 | 盲点雷达核对 | 「同一术语只在一处定义，其余处引用，不重复解释。」（`spec:60`） | hit |
| 9 | 覆盖账核对 | 「AC1｜13 条主题全覆盖；允许与既有条款合并，合并项须在 testcase 覆盖表注明承接条目」（`spec:87`） | hit |
| 10 | 出题分支覆盖核对 | 「`rule-questions check` 只校验结构，不校验「答案键与规则语义一致」；必须用 3 份独立作答暴露漂移。」（`spec:47`） | hit |

## 9 附录 B：越界与附录自检

| 项 | 声明 |
|---|---|
| 越界清单 | 无（本轮写入仅限本 testcase 文件；未改 spec、skills、scripts 或其他文件；未运行命令；依据本文件文件头写入范围声明）。 |
| 附录问题项 | 全过、无问题（U1、U2 已关闭，依据本文件 §6）；本席清单 10 条原文摘句均非空，判定均为 hit（依据本文件 §8）；N1/N2 为 P2 非阻塞观察，不计问题项。 |
| 可复原性 | 不适用（无越界写入，无需复算；依据本文件 §9 越界清单行）。 |

## 10 覆盖总表（每行指回 spec 节号或 AC／F 编号）

| 编号 | 覆盖点 | 类型 | 判据摘要 |
|---|---|---|---|
| TC-R1-01 | §3.1-1／R1／AC1／AC2 | 正例 | 义务承载字段条款落盘且带反例 |
| TC-R1-02 | §3.1-2／R1／AC1／AC2 | 正例 | 影响面枚举条款落盘且带反例 |
| TC-R1-03 | §3.1-3／R1／AC1／AC2 | 正例 | 预算压缩优先级条款落盘且带反例 |
| TC-R1-04 | F2 | 负例 | 不复述 modeling-conventions 六条 |
| TC-R1-05 | F4／§3.3 | 边界 | 每条 ≤2 行 |
| TC-R1-06 | F3／§3.3 | 边界 | 通用条款判据段不含题号，反例段可含 |
| TC-R1-07 | F3 | 正例 | 反例段允许具体题号 |
| TC-R2-01 | §3.2-1／R2／AC1／AC2 | 正例 | 结构校验不等于语义一致，须 3 份独立作答 |
| TC-R2-02 | §3.2-2／R2／AC1／AC2 | 正例 | 三份分裂先查键 |
| TC-R2-03 | §3.2-3／R2／AC1／AC2 | 正例 | 一次通过门只认提交账（并入 `SKILL.md:109`） |
| TC-R2-04 | §3.2-4／R2／AC1／AC2 | 正例 | 拒收可归因且仍落账（并入 `SKILL.md:57`） |
| TC-R2-05 | §3.2-5／R2／AC1／AC2 | 正例 | verdict／wrong_marks 同步 |
| TC-R2-06 | §3.2-6／R2／AC1／AC2 | 正例 | 复述只证表达可读回（并入 `SKILL.md:133`） |
| TC-R2-07 | §3.2-7／R2／AC1／AC2 | 正例 | 清数据不等于清报告 |
| TC-R2-08 | §3.2-8／R2／AC1／AC2 | 正例 | 改规则后新建报告目录（落 lessons.md） |
| TC-R2-09 | §3.2-9／R2／AC1／AC2 | 正例 | token 度量按新版重算 |
| TC-R2-10 | §3.2-10／R2／AC1／AC2 | 正例 | 目标行先逐字引用（落 lessons.md，原 SKILL.md 片段迁入） |
| TC-R2-11 | F2／§3.2-6 | 负例 | 独立读回同义句不重复 |
| TC-R2-12 | F2／§3.2-3／§3.2-4 | 负例 | 一次通过门定义 ≤1／缺 note 不另起第二条 |
| TC-R2-13 | AC1／F2 | 边界 | 合并项承接锚存在且含关键词 |
| TC-R2-14 | §3.2-9 | 边界 | 字段名须反引号且逐字一致 |
| TC-R2-15 | AC1 | 负例 | 合并未注明承接条目判不合 |
| TC-FMT-01 | §3.3／AC2 | 正例 | 写作 3 条与评测 10 条均含判据与反例 |
| TC-FMT-02 | F1 | 负例 | 反例必须可观察 |
| TC-FMT-03 | F4 | 负例 | 超 2 行判不合 |
| TC-FMT-04 | F4 | 边界 | 恰好 2 行通过 |
| TC-FMT-05 | §3.3／AC5 | 边界 | 口径一致，无互斥分支 |
| TC-AC5-01 | AC5 | 正例 | 每份文档定义 ≤1 次 |
| TC-AC5-02 | AC5／§3.3 | 边界 | 第二处为引用形态 |
| TC-AC5-03 | AC5 | 负例 | 同文档重复定义即不合 |
| TC-TERM-01 | AC6／R3 | 正例 | 出现的术语首现带解释 |
| TC-TERM-02 | AC6 | 负例 | 现状首现无解释 |
| TC-TERM-03 | AC6 | 边界 | 括号／「指」两种形态均可 |
| TC-TERM-04 | AC6 | 边界 | 首现范围限两份文档 |
| TC-SCOPE-01 | AC3／F5 | 正例 | tracked 改动仅三份 tracked 文档；`plans/current.json` 不计 |
| TC-SCOPE-02 | F5／§2.2 | 负例 | rules／scripts／tools 零改动 |
| TC-SCOPE-03 | AC3 | 边界 | 未跟踪文件与 `plans/current.json` 不计入 |
| TC-SCOPE-04 | §2.2 | 负例 | 不新增工具或 npm 命令 |
| TC-GATE-01 | AC4 | 正例 | check 末行通过 |
| TC-GATE-02 | AC4 | 负例 | 检查失败不得标生效 |
| TC-ST-01 | §4 | 正例 | 提案 → 评审通过 |
| TC-ST-02 | §4 | 正例 | 评审通过 → 生效 |
| TC-ST-03 | §4 | 正例 | 生效 → 废弃 |
| TC-ST-04 | §4 | 负例 | 跳过评审通过判不合 |
| TC-ST-05 | §4 | 负例 | 废弃不删不标判不合 |
| TC-ST-06 | §4 | 边界 | 书面一致分支 |
| TC-TRUTH-01 | §3.2-3／§7 | 正例 | 条款与 deriveFirstPass 一致 |
| TC-TRUTH-02 | §3.2-5 | 负例 | 无反向描述且字段存在 |
| TC-TRUTH-03 | §3.2-9 | 边界 | promptChars 字面名对齐 |
