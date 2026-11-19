# 理解力题库与 rule 建模 schema 说明（rule 四维评测，spec §4.3）

> 三字段语义与 `dependsOn` 口径；随 questions.json 同目录维护，防语义漂移。

## 1 三字段语义

`assertion.missing` / `assertion.exempt` / `wrong_marks` 各自独立，互不顶替（testcase P0-32）：

| 字段 | 语义 | 与答案的关系 |
|---|---|---|
| `assertion.missing` | 结论实际缺的义务 | ≠ 题目答案；answer 才是作答键 |
| `assertion.exempt` | 实际不适用（豁免）的义务 | 不适用 ≠ 缺，不得计进 missing |
| `wrong_marks` | 断言里判断错的义务：说满足实际缺 / 说缺实际满足 / 说已满足实际不适用 | 只出现在 `assertion` 型；其余题型恒为 `[]` |

示例（C07/C08）：

- C07：`missing=["C","D"]`、`exempt=["E"]`、`wrong_marks=["A","C"]`、`answer=["A","C"]`。断言把义务1说成缺（实际满足）、把义务3说成满足（实际缺），两处判断错。
- C08：`wrong_marks=["B","D","E"]`。E 进 wrong_marks 是因断言把「不适用」说成「已满足」，不属于 missing。

## 2 `dependsOn` 口径

- 取值域 = PRD §5 节点集：`R-TRIGGER` / `R1..R5` / `D-锚形态` / `D-锚内容` / `D-范围` / `D-目标` / `D-数字` / `D-查无`。
- 题只用 `domain`，不用 `leafId`（spec §3.1：`leafId` 只在 leaves.json 内稳定）。
- 未决词按其影响域冻结依赖它的题（spec §3.8 / §3.0），见 leaves.json 的 `unresolvedWords`。

## 3 事实分支

- 出题人不得自填未跑过的结果（spec §3.9 / PRD §3.9）；`facts[].value` 由执行席跑真实命令产出，落 `runs/fact-<id>.json`，题面结论引用其输出。
- 本批事实：C06 `(Get-ChildItem rules -Filter *.md).Count` → `1`（旧题面自填 `12` 作废，答案键须重签）。

## 4 后续步骤才落地的字段

- `gate`（零追问门）与 `keySignature`（答案键签署）在 S5 落地；S2 只补 `type` / `dependsOn` / `interpretation` / `wrong_marks` / `facts`，无签署记录的题按未签署处理，不计 `pass`。

## 5 rule 正文与定义预算

阈值只在 `types/schema.mjs` 定义，校验器引用常量，不在别处复制数字：

| 常量 | 值 | 判定 | 超限处理 |
|---|---|---|---|
| `RULE_MIN_CHARS` / `RULE_MAX_CHARS` | 100 / 700 | `RuleUnderBudget` / `RuleOverBudget` | 超 700 只提示「建议改用 skill」，是否迁移由用户决定，工具不改写正文 |
| `DEFINITION_MAX_CHARS` | 100 | `DefinitionOverBudget` | 定义写不短，说明该名词应删掉或换词 |

口径：字数 = 渲染正文去掉空白后的字符数；术语字数 = `renderGloss(g, i+1)` 去空白后的字符数。

### 5.1 术语解释（挂在义务上，不另建模型）

术语写在对应 `assert[i].gloss[]`，文案由 `renderGloss(g, i+1)` 派生；义务编号取自所在位置，不在 gloss 里重复写：

| `kind` | 必填字段 | 派生文案 |
|---|---|---|
| `exempt` | `examples[]` | `版本号、日期、行号不算。` |
| `report` | `parts[]` `zeroCountsAsReport?` | `范围 + 方式 + 结果；0 条也算。` |
| `scope` | `accepts[]` `rejects[]` | `写明仓库、分支或目录；文件对象名不算，命令或锚里的路径不算。` |
| `reportMethod` | `accepts[]` `rejects[]` | `检索命令或检索式；仅 path:line 锚不算方式。` |
| `exemptState` | `state` `wrongClaim` | `查无记录命中时义务 5 记不适用；说「已满足」算判断错。` |

顶层 `definitions` 已移除：同一领域只保留 `assert` 一份判据模型。

