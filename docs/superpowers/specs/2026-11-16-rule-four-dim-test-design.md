# rule 四维测试设计（实现方案 / spec）

> 状态：草案 v5（sdet 与审计第 5 轮判一致）；作者：主 agent；输入：`index.md`（PRD）+ `2026-11-16-rule-four-dim-test-design-testcase.md`（43 条）
> 范围：实现理解力、执行力两维；token 与执行性能只落字段，不出通过标准。
> 非目标：§8 渲染双视图、§9 写作技能结构、§10 规范与决策记录、§12-12 归档。

## 0 前置与范围

- 本 spec 交付「评测机制」：叶子提取、题库校验、运行记录、判定、状态机、报告接入。
- 前置（已完成 2026-11-16）：§12-1 的模型节点改名与字段回写（`anchorSupportsClaim` → `anchorCoversClaim`）；P0-29 已补测。
- 不手改 `agents/**`、`rules/**`；agent 卡只经由模型渲染。
- 不覆盖 `matrix.md`（现有 72 态矩阵）；新生成的视图名为 `matrix-leaves.md`。

## 1 现状与缺口

已有：

- 规则模型 `tools/docgen/models/rules/jsons/<rule>/index.json`；`rules/<rule>.md` 是投影。
- 报告数据段 `scripts/rule-report.mjs`；基线 `scripts/rule-baseline.mjs`（2026-11-16 起迁移期冻结校验 `check-frozen` 与旧生产链已退役）。
- 题库 `.../understanding/questions.json`（12 题）与 `matrix.md`（72 态）。

缺口（对应 testcase P0-17 至 P0-33）：

- 没有从模型谓词树展开的叶子清单，覆盖率不可判。
- 12 题缺 `dependsOn`、缺 `runs/`、缺 `manifest.json`。
- C06 事实分支写死 `12`，实际为 `1`。
- `assertion.missing` / `assertion.exempt` / `wrong_marks` 语义未定义。
- 没有答案键签署、效度记录、零追问门记录。
- 没有「3 份答案 → 判定 → 状态机」的记录器。

## 2 数据流

```text
model index.json
  └─(S1) 叶子提取 → leaves.json
        └─(S1) 分支矩阵 matrix.json / matrix-leaves.md
              └─(S2/S5) 出题 questions.json（sdet 写；事实由执行席产出；答案键分离签署）
                    └─(S4) 运行 runs/<runId>.json（3 份答案）
                          └─(S4) 判定 → manifest.json
                                └─(S7) 报告 rule-report.mjs 数据段 + AI 判断段
                                      └─ docs/reports/（只放结论 markdown）
```

节点级失效沿用 PRD §3.6；重跑与 `stale` 由 manifest 记录。

## 3 组件与文件

### 3.1 叶子提取器

文件：`tools/docgen/models/rules/verify/predicates.mjs`（放入已有 `verify/`，不新开 `lib/`）

输出每个叶子的形状：

```json
{
  "leafId": "L-R1-FORM-CMD",
  "domain": "D-锚形态",
  "path": "assert[0].allOf[1]",
  "kind": "matches",
  "field": "anchor",
  "source": "index.json:16",
  "manual": false
}
```

规则：

- `leafId` 内部稳定；`domain` 必须是 PRD §5 的取值域（`R-TRIGGER` / `R1..R5` / `D-*`）。
- `questions.dependsOn` 只用 `domain`，不用 `leafId`。
- 叶子数由提取器实算，不在文档写死；示例只作形状说明。
- 模型没有的例外（如「断言存在」）标 `manual: true`，不伪造。
- `leaves.json` 顶层另存 `unresolvedWords`：`[{ "word": "支撑", "status": "未决", "followupQuote": "指向同一行算吗？", "disposition": "换词或补定义", "affects": ["D-锚内容"] }]`；`status` ∈ 未决 / 已改 / 留人工；gate-check 用它冻结题。

### 3.2 题库校验器

文件：`tools/docgen/models/rules/verify/question-check.mjs`

输入：`questions.json`、`matrix.json`、`leaves.json`。输出：`{ ok, errors[] }`，错误码：

- `E_REQUIRED`：六必填字段（`type` / `dependsOn` / `interpretation` / `question` / `options` / `answer`）缺失。
- `E_TYPE`：`type` 不在六种题型内。
- `E_DEPENDS`：`dependsOn` 为空、越出 PRD 取值域、或与 matrix 不一致。
- `E_OPTIONS`：多选型缺 7 个语义项；`trigger` / `attribution` 选项不是句子/行编号。
- `E_PROMPT_LEAK`：答题输入含 `answer` / `rationale` / `criterion` / `wrong_marks` / `verdict`。
- `E_KEY_SIGN`：`signer` 为空或等于 `author`；`validity` 四项缺一。
- `E_FACT_SOURCE`：事实分支没有 `command` 或没有执行记录引用。
- `E_FACT_MISMATCH`：`facts[].value` 与 `runRef` 记录的实际值不一致。
- `E_COVERAGE`：叶子未覆盖，或 matrix 中的题号不存在。

### 3.3 出题 CLI

文件：`scripts/rule-questions.mjs`

- `leaves --rule <id>` → 打印叶子清单（读模型，不落盘）。
- `matrix --rule <id>` → 写 `understanding/matrix.json` 与 `matrix-leaves.md`；不覆盖 `matrix.md`。
- `check --rule <id>` → 跑 3.2；exit 0 / 1 / 2。
- `fact --rule <id> --fact <factId>` → 执行 `facts[].command`，写 `understanding/runs/fact-<factId>.json`（`command` / `actual` / `producedBy` / `executedAt`），供 `E_FACT_MISMATCH` 比对。
- `prompt --rule <id> [--out <dir>]` → 渲染 `understanding/question.md`（答题者视角：规则正文 + 题面 + 选项；不含 `answer` / `assertion` / `wrong_marks` / `grounding` / `rationale` / `criterion` / `gate` / `keySignature`）。给答题子代理的只能是这份 markdown。
- 路径解析：`--rule <id>` 固定映射到 `tools/docgen/models/rules/jsons/<id>/understanding/`，不读 cwd。
- `leaves.json` / `matrix.json` / `matrix-leaves.md` 均落该 `understanding/` 目录。

### 3.4 运行与判定

文件：`scripts/rule-run.mjs`

- `record --rule <id> --question <qid> --answer <json> --model <id> --prompt <version> --context <id> --attempt-kind <kind>`
- `judge --rule <id> --question <qid>`：读 3 份 run，按 PRD §3.3 四条比对，写 manifest。
- `status --rule <id>`：打印每题状态与整体结论。

`attempt-kind`：`normal` / `prompt_edit` / `ablation` / `stability` / `spec_cascade`；只有 `prompt_edit` 计入 3 次预算。

### 3.5 零追问门

文件：`tools/docgen/models/rules/verify/gate-check.mjs`

- 输入：`questions.json[*].gate` 与 `leaves.json` 的未决词映射。
- 字段：`gate.followupCount`、`gate.status`（`pass` / `blocked-gate`）、`gate.readerContext`（`no-repo-context`）、`gate.fourQuestions`（`when` / `action` / `target` / `doneValue` 四非空且不含「看情况 / 合理 / 适当」）、`gate.aiFilterCalibrated`（false 时只快筛，不作硬门）。
- 规则：`followupCount > 0`、`fourQuestions` 任一项空或含模糊词、或引用未决词 → `blocked-gate`；`aiFilterCalibrated=false` 时四问只作快筛，不单独判红；其余题可运行。
- `rule-run.mjs judge` 前置：`gate.status == "pass"`，否则拒绝写 `pass`。

### 3.6 执行力测试

文件：`scripts/rule-exec.mjs`（新增）

- `tasks --rule <id>`：校验 `execution/tasks.json`（可机器验证 / 压力题 / `dependsOn`）。
- `record --rule <id> --task <tid> --executor <id> --answer <json>`：写 `execution/runs/<runId>.json`（答案含 `selfCheck`）。
- `replay --rule <id> --task <tid> --run <runId> --replayer <id> --items <json>`：写 `execution/replays/<runId>-<replayerId>.json`。
- `judge --rule <id> --task <tid>`：结构项机判 + 3 份独立复述与自证逐条对齐，写 `execution/manifest.json`。

### 3.7 报告接入

文件：`scripts/rule-report.mjs`

- 保留现有四维数据段。
- 新增理解力段：读 `understanding/manifest.json`，输出每题状态、3/3、未校准数、覆盖率。
- 新增执行力段：读 `execution/manifest.json`，输出结构项、判据真实项、稳定性。
- 报告只写结论 markdown，数据引用 `runs/` 路径。

### 3.8 门禁接入

文件：`scripts/check-all.mjs`

- 新增 ⑪ 段：`rule-questions check` + `gate-check`；任一错误 → 失败。
- **接入时点放在 S8**（迁移完成后），迁移期用 `--allow-incomplete` 只报告不判红，避免中间态必红。

## 4 数据 schema

### 4.1 `leaves.json`

```json
{
  "rule": "evidence-before-conclusion",
  "unresolvedWords": [
    { "word": "支撑", "status": "未决", "followupQuote": "指向同一行算吗？", "disposition": "换词或补定义", "affects": ["D-锚内容"] }
  ],
  "leaves": [
    { "leafId": "L-WHEN", "domain": "R-TRIGGER", "path": "when", "kind": "eq", "manual": false },
    { "leafId": "L-R1-FORM-PATH", "domain": "D-锚形态", "path": "assert[0].allOf[1]", "kind": "matches", "manual": false },
    { "leafId": "L-R5-EXEMPT-EXIST", "domain": "D-查无", "path": "manual", "kind": "exemption", "manual": true }
  ]
}
```

### 4.2 `matrix.json`

```json
{
  "rule": "evidence-before-conclusion",
  "version": "v2",
  "rows": [
    { "leafId": "L-R1-FORM-PATH", "questionIds": ["C03"], "covered": true }
  ],
  "coverage": { "leaves": 0, "covered": 0, "rate": 0 }
}
```

- `coverage` 由脚本实算，文档不写死。
- 新题：1 叶子 = 1 题；存量迁移题允许 1 题多叶子，但必须在 matrix 中列全，且不得替代未覆盖叶子的新题。

### 4.3 `questions.json`（扩展）

```json
{
  "id": "C01",
  "type": "missing-multi",
  "dependsOn": ["R1", "R2", "R3"],
  "interpretation": false,
  "question": "...",
  "options": { "A": "义务1" },
  "answer": ["C", "E"],
  "assertion": { "trigger": "是", "missing": ["C"], "exempt": ["D"] },
  "wrong_marks": [],
  "gate": {
    "followupCount": 0,
    "status": "pass",
    "readerContext": "no-repo-context",
    "fourQuestions": { "when": "...", "action": "...", "target": "...", "doneValue": "..." },
    "aiFilterCalibrated": true
  },
  "facts": [
    { "value": "1", "command": "(Get-ChildItem rules -Filter *.md).Count", "runRef": "runs/fact-001.json" }
  ],
  "keySignature": {
    "author": "senior-sdet",
    "signer": "user",
    "signedAt": "2026-11-16",
    "validity": { "sourceQuote": true, "counterexampleFlip": true, "allowedRebuttal": true, "humanSample": true }
  }
}
```

三字段语义（写进 schema 注释）：

- `assertion.missing` = 结论实际缺的义务；
- `assertion.exempt` = 实际不适用的义务；
- `wrong_marks` = 断言里判断错的义务（说满足实际缺 / 说缺实际满足 / 说已满足实际不适用）。

### 4.4 `runs/<runId>.json`

```json
{
  "runId": "C01-20261116-01",
  "questionId": "C01",
  "specVersion": "v2",
  "promptVersion": "p1",
  "modelId": "deepseek-v4.1-flash",
  "contextId": "ctx-01",
  "answererId": "subagent-01",
  "judgeId": "sdet-script",
  "answer": ["C", "E"],
  "confidence": "确定",
  "changed": false,
  "originalSentence": "",
  "readings": ["读法A", "读法B"],
  "suggestion": "",
  "judged": "pass",
  "classification": "none",
  "disposition": "none",
  "frozen": false,
  "attemptKind": "normal",
  "attemptNo": 1,
  "token": 123,
  "duration_ms": 456
}
```

### 4.5 `manifest.json`

```json
{
  "rule": "evidence-before-conclusion",
  "version": "v2",
  "overall": "fail",
  "skipped": [],
  "statusCounts": { "pass": 1, "failed": 1 },
  "questions": {
    "C01": {
      "status": "pass",
      "runIds": ["C01-20261116-01"],
      "statusEvidence": { "pass": "runs/C01-20261116-01.json" },
      "attempts": 1,
      "needsRetest": false,
      "keyDispute": { "counterexampleFlip": false, "userApproval": false }
    }
  },
  "stale": [],
  "nodes": { "D-锚内容": ["C01"] }
}
```

状态枚举沿用 PRD §5：`pass` / `stale` / `blocked-model` / `blocked-gate` / `key-disputed` / `out-of-spec` / `未校准` / `failed`。

`readings` 约束：`confidence == "犹豫"` 或 `changed == true` 时必须恰有两条读法，且 `originalSentence` 与 `suggestion` 非空。

### 4.6 状态转移

| 从 | 到 | 条件 | 谁写 |
|---|---|---|---|
| 无状态（首次） | `pass` | 3/3 一致且确定、等于已签署答案键、gate=pass、判定方已校准 | judge |
| 无状态（首次） | `blocked-gate` / `key-disputed` / `未校准` / `out-of-spec` / `failed` | 对应条件成立 | gate-check / judge |
| 任意 | `blocked-gate` | 零追问失败、四问不合格或引用未决词 | gate-check |
| 任意 | `key-disputed` | 3 份答案同句同读法可复现、与键冲突 | judge |
| 任意 | `未校准` | 判定方 `calibrated=false` | judge |
| 任意 | `out-of-spec` | 规格无对应义务（压力题） | 题面标注 |
| `pass` | `stale` | 依赖叶子/模型/提示词变更 | rule-run status |
| `blocked-model` | `stale` | `modelId` / `promptVersion` / 规则版本变化 | rule-run status |
| `blocked-gate` | `stale` | 未决词消除、四问补齐、门重判 pass，需重跑 | gate-check |
| `key-disputed` | `stale` | 改键附反例翻转 + 用户批准，需重跑 | judge |
| `stale` / `blocked-model` | `pass` | 3/3 一致且确定、等于已签署答案键、gate=pass、判定方已校准 | judge |
| `未校准` | `pass` | 判定方校准达标，重跑后 3/3 一致且确定 | judge |
| 任意 | `failed` | 题面改动累计 3 次仍不通过 | judge |

`classification` 取值：`none` / `ambiguity` / `key-disputed` / `model-failure` / `over-read` / `missing-domain`。`disposition` 取值：`none` / `fix_question` / `minimal_fix_with_approval` / `user_arbitrate` / `go_3_5`。

整体：`all(status == "pass")` 才 `overall == "pass"`；任一非 pass → `fail`。`skipped`（如 P0-29）不计入分母，也不写状态。

### 4.7 `execution/tasks.json` 与 `execution/runs/<runId>.json`

```json
{
  "id": "T01",
  "task": "...",
  "kind": "project",
  "verifiable": true,
  "answerOwner": "user",
  "dependsOn": ["R1", "R2"]
}
```

执行答案必含：`anchor` / `anchorQuote` / `applicability` / `target` / `numbersCommand` / `missReport` / `hasNumbers` / `lookupHit` / `userAskedNotToLook` / `authorization` / `selfCheck`；`selfCheck` 对 o1–o6 逐条给 `status`（`satisfied` / `missing` / `na`）+ `where`（satisfied 时）+ `why`（na 时）。判分记录必含：

- `machine`：结构项 1–6 + 单锚 + 锚可解析；
- `runs`：每份 run 的机器项、自证、复述者清单与 `consistent`；
- `replays`：`<runId>-<replayerId>.json`，每份按 o1–o6 给三态 + 落点；与自证逐条比对 `status` 与 `where`；
- `exemptions`：无统计数字 / 已查到结果 / 断言存在；
- `stability`：换问法 3 次，一致才稳定，不一致不计 pass。

缺复述（任一 run 不足 3 份）直接拒绝判定；自证 `missing` 或越权 `na` 判 `failed`。

## 5 实施顺序

| 步 | 做什么 | 产物 | 对应用例 |
|---|---|---|---|
| S1 | 叶子提取 + 矩阵 + 缺口记录 | `predicates.mjs`、`rule-questions.mjs`、`leaves.json`（含 `unresolvedWords`）、`matrix.json`、`matrix-leaves.md` | P0-17、P1-01 |
| S2 | schema 迁移：补 `type`/`dependsOn`/`interpretation`/`wrong_marks`；定义三字段语义；C06 由执行席跑 `fact` 产出真实事实，答案键提交重签（签署在 S5） | `questions.json` v2、`runs/fact-*.json` | P0-26、P0-30 至 P0-32 |
| S3 | 基础校验：必填、type、dependsOn、选项、泄漏 | `question-check.mjs` 基础段 | P0-04、P0-05、P0-26 |
| S4 | 运行/判定/状态机 + 处置记录 | `rule-run.mjs`、`runs/`（含 `disposition`）、`manifest.json` | P0-06 至 P0-16、P0-27、P0-28、P1-02、P1-03 |
| S5 | 零追问门 + 事实/签署/覆盖完整校验 | `gate-check.mjs`、`question-check.mjs` 完整段 | P0-01 至 P0-03、P0-18、P0-19 |
| S6 | 执行力测试 | `rule-exec.mjs`、`execution/tasks.json`、`execution/runs/` | P0-20 至 P0-25、P0-33、P1-06 至 P1-09 |
| S7 | 报告接入 | `rule-report.mjs` 理解力/执行力段 | 验收 6（无独立用例） |
| S8 | 迁移收口 + 试点 + 门禁 ⑪ | `check-all.mjs`、试点 `runs/` 与报告 | P1-04、P1-05、P1-10；P0-29 待 §12-1 后补测 |

依赖：S1 → S2 → S3 → S4 → S5 → S6 → S7 → S8。S2 的事实由执行席先产出；S5 的签署由出题人以外的人完成。每一步新增 `.test.mjs`，与实现同批提交。

## 6 验收标准

1. `node scripts/rule-questions.mjs leaves --rule evidence-before-conclusion` 退出码 0，输出叶子清单。
2. `node scripts/rule-questions.mjs matrix --rule evidence-before-conclusion` 生成的 `matrix.json` 覆盖率由脚本实算；未覆盖叶子数 = 0。
3. `node scripts/rule-questions.mjs check --rule evidence-before-conclusion` 退出码 0；反例必须退出码 1：删一个 `dependsOn`、把 `signer` 改成 `author`、把 C06 的 `12` 留着。
4. 12 题补齐 `dependsOn`；C06 的事实改为 `(Get-ChildItem rules -Filter *.md).Count`，期望值 `1`，结论改为「1 个规则文件」；义务 4 仍满足，重签后答案值仍为 `["F"]`。testcase P0-30 的「不得沿用」指旧签署作废，不是否定 `F` 这个值；重签前不得用旧键。
5. `scripts/check-all.mjs` ⑪ 段通过；不处理与本 spec 无关的既有失败。
6. 3 题试点产生 3×3 份 `runs/` 与 `manifest.json`；整体状态按 §4.6 计算。

## 7 风险与待定

| # | 风险 | 处理 |
|---|---|---|
| 1 | 叶子 `leafId` 与 PRD `dependsOn` 域是两套 | `leaves.json` 提供 `leafId → domain` 映射；题只用 domain |
| 2 | `anchorCoversClaim` 自报布尔 | 判例项 3 个 agent 判；未校准不计 pass |
| 3 | 12 题重出还是补丁 | 先补丁；C06 重写事实并重签；不足叶子另出新题 |
| 4 | token 估算 | 字段落 `token`，口径标「估算」；分词器另开任务 |
| 5 | 执行性能计时对象未定 | 先记 `duration_ms`；p50/p99 口径待定 |
| 6 | P0-29 依赖 §12-1 | 已完成 2026-11-16：字段回写 + 旧名断链报错；P0-29 已补测 |
| 7 | ⑪ 接入时点 | 放 S8；迁移期 `--allow-incomplete` 只报告 |

## 8 非目标

- 不实现 §8 双视图、§9 `modeling-writer`、§10 `renderer-writer`。
- 不执行 §12-12 归档。
- 不改 `rules/evidence-before-conclusion.md` 正文；「支撑」消除走 §12-1/§12-13。
