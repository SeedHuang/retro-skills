---
name: rule-eval
description: rule 与 agent 的能力评测——rule 走四维（理解力 / 执行力 / 语义可核 / 成本）：叶子覆盖、答案键签署、零追问门、3 份独立作答、执行力任务与报告；agent 走行为回放。当用户说「跑 rule 评测 / 四维评分 / 理解力 / 执行力 / 行为回放」时触发。不自动触发。Do not use for 改规则（走 rule-modeling）、文档形态体检（走 scs check rules）、改 agent 卡（走 agent-modeling）。
---

# rule-eval：能力评测的编排层

## 适用边界

- rule 评测读项目配置目录下的 `<id>/understanding/`、`execution/`、`eval/`（本仓：`tools/docgen/models/rules/jsons/<id>/`）；不读人工结论当数据。
- 只判不改：改规则走 `rule-modeling`，改 agent 走 `agent-modeling`；评测过程不改被评对象。
- 判分只认脚本退出码；对话里手算的分数不算结论。
- 技能只带判据、模板与流程；项目入口与数据目录由调用方提供（见「项目入口」），不假设技能目录能读到项目文件。

## 项目入口（调用前确认）

开始前确认项目提供这四个入口，并记成变量；项目没提供时只能出「未评测」，不得手算。

| 变量 | 入口 | 用途 |
|---|---|---|
| `$Q` | `rule-questions` | 叶子 / 矩阵 / 题库自检 |
| `$RUN` | `rule-run` | 理解力记录与判定 |
| `$EXEC` | `rule-exec` | 执行力记录与判定 |
| `$REPORT` | `rule-report` | 报告数据段 |

本仓示例：四个入口都在 `<项目根>/scripts/`，数据在 `<项目根>/tools/docgen/models/rules/jsons/<id>/`。

## rule 四维

| 维度 | 看什么 | 资产 | 通过条件 |
|---|---|---|---|
| 理解力 | 只读规则正文，能否答对「缺哪条义务 / 触发不触发」 | `understanding/questions.json` + `runs/` | 每题 3 份独立作答一致且确定，等于已签署答案键 |
| 执行力 | 给真实任务，能否按规则产出结论 | `execution/tasks.json` + `runs/` + `replays/` | 机器项全过；自证无缺项且 3 份独立复述逐条一致；稳定性一致 |
| 语义可核 | 答案键的出处与反例可复现 | `keySignature` + `grounding` | 签署人非 author；效度四项齐；锚可解析 |
| 成本 | token / 耗时 / 漂移 | `eval/limits.json`、`token`、`duration_ms` | 项目阈值内；漂移 0 |

## 评测顺序

1. **叶子与覆盖**：`node "$Q" leaves --rule <id>` → `node "$Q" matrix --rule <id>`；未覆盖叶子必须为 0。
2. **题库自检**：`node "$Q" check --rule <id>`；未签完可先加 `--allow-incomplete` 只报告，签完必须 exit 0。
3. **签答案键**：`keySignature.signer` 不能是 `author`；`validity` 四项（`sourceQuote` / `counterexampleFlip` / `allowedRebuttal` / `humanSample`）齐。
4. **理解力运行**：先 `node "$Q" prompt --rule <id>` 渲染 `question.md`，把这份 markdown 交给答题者（不要给 `questions.json`，它含答案）；3 个独立上下文各跑一次。

```bash
node "$RUN" record --rule <id> --question <qid> --answer '["C","E"]' \
  --model <modelId> --prompt <promptVersion> --context <ctxId> --attempt-kind normal
node "$RUN" judge --rule <id> --question <qid>
node "$RUN" status --rule <id>
```

5. **执行力**：`node "$EXEC" tasks --rule <id>` → 派 3 个执行 agent 跑任务（答案带 `selfCheck` 逐义务自证）→ `record` → 每份 run 派 3 个复述 agent（只看规则 + 答案）→ `replay` → `judge`（带 `stability`；失败时再带 `attribution`）。
6. **报告**：`node "$REPORT" --rule <id>`；数据段由脚本写，AI 只补归因。

## 判定口径

- 整体 `overall == pass` 的唯一条件：每题 `status == pass`；任一非 pass → fail。
- 报告顶部状态 = 旧四维 + 理解力 + 执行力全部 pass；缺 manifest 记未判定，不写 PASS。
- `gate.status != pass` 时 `rule-run judge` 拒绝写 pass；零追问门没过就不算通过。
- `stability` 不一致，或 `attempt` 累计 3 次仍失败 → 不计 pass。
- `skipped` 题不进分母，也不写状态。

## 硬约束

1. **无签署 = 未评测**：`E_KEY_SIGN` 未清零时只能报「未评测」，不能写 PASS。
2. **无 runs = 未判定**：缺 `manifest.json` / `runs/` 时报告写「未判定」，不得用作者声明代替。
3. **覆盖率不是通过**：`rate 1` 只说明每个叶子有题，不说明答得对。
4. **改规则后必须重签**：正文、义务语义、行号任一变化 → 旧答案键作废，重判再签。
5. **不为分数改题**：题面歧义先修规则或题面，禁止调 cases 迁就模型。
6. **报告数据段只由脚本生成**：报告脚本填 `{{...}}`，AI 不手抄数字。

## 写 rule 的经验（评测侧）

- 规则一改，答案键先作废：语义漂移比行号漂移更常见。
- `gate.status = pass` 是作者声明；没有零追问实测就是未验证。
- 3 份作答必须来自独立上下文；同一上下文跑 3 次不算 3/3。
- 复述方只看规则 + 执行答案，不看自证；一致只证「表达可被独立读回」，不证规则本身正确。
- `grounding` 指到具体 `path:line`；行号随正文变，签名前重核。
- 压力题允许 `out-of-spec`；不要为「都能答」硬造义务。

## 资产与报告落点（项目提供）

下表相对路径都在项目配置目录下，不是技能目录；本仓示例见括号。

- 理解力：`<id>/understanding/{leaves,matrix,questions,manifest}.json` + `runs/`
- 执行力：`<id>/execution/{tasks,manifest}.json` + `runs/`
- 成本 / 回归：`<id>/eval/`、公共池 `evals/common/`、结果 `evals/results/`
- 报告：调用方指定（本仓：`docs/reports/evaluation/rule/<YYYYMMDDHHmmss>-<主题>/`）
- 报告模板：`assets/report-template.md`（技能内，脚本填占位符）

## agent 评测

`scs eval agent --answers <answers.json> --cases <cases.json> --json`；无 `answers.json` 只列用例，不判分。
维度 A1–A5 见 `references/dimensions.md`；格式见 `references/answer-schema.md`。

## 参考文件

- `references/dimensions.md`：R1–R4 / A1–A5 定义与推荐阈值
- `references/scoring-rules.md`：判分总则与失败处置
- `references/answer-schema.md`：`eval/` 的 cases / answers 格式
- `references/legacy-scoring.md`：为什么 `scs check rules` 的 D1–D5 不能当门槛
