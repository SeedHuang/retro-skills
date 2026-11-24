---
name: rule-eval
description: rule 与 agent 的能力评测——rule 走四维（理解度 / 执行度 / token 成本 / 执行性能）：叶子覆盖、答案键签署、零追问门、3 份独立作答、执行度任务与报告；agent 走行为回放。当用户说「跑 rule 评测 / 四维评分 / 理解度 / 执行度 / 行为回放」时触发。不自动触发。Do not use for 改规则（走 rule-modeling）、文档形态体检（走 scs check rules）、改 agent 卡（走 agent-modeling）。
---

# rule-eval：能力评测的编排层

## 适用边界

- rule 评测读项目配置目录下的 `<id>/understanding/`、`execution/`、`eval/`（本仓：`tools/docgen/models/rules/jsons/<id>/`）；不读人工结论当数据。
- 只判不改：改规则走 `rule-modeling`，改 agent 走 `agent-modeling`；评测过程不改被评对象。
- 判分只认脚本退出码；对话里手算的分数不算结论。
- 技能只带判据、模板与流程；项目入口与数据目录由调用方提供（见「项目入口」），不假设技能目录能读到项目文件。

## 项目入口（调用前确认）

开始前确认项目提供下列入口，并记成变量；项目没提供时只能出「未评测」，不得手算。

| 变量 | 入口 | 用途 |
|---|---|---|
| `$Q` | `rule-questions` | 叶子 / 矩阵 / 题库自检 |
| `$RUN` | `rule-run` | 理解度记录与判定 |
| `$EXEC` | `rule-exec` | 执行度记录与判定 |
| `$PROMPT` | `rule-exec exec-prompt` | 渲染执行者派发文本（任务文本 + 格式规范全文 + 自检清单 + `format-spec-sha` 指纹），并写开始时间；唯一形态 elements（`--mode flags` 已移除） |
| `$WRAP` | `wrap-answer` | 执行度答案要素化包壳（要素行 → 答案 JSON + 字符量）；项目未提供时用 `record --answer` |
| `$REPORT` | `rule-report` | 报告数据段 |
| `$CLEAN` | `rule-clean` | 按 rule hash 判定是否清空产物；`--all` / `--model` 手动清理 |
| `$STATUS` | `rule-eval-status` | 只读状态探针；先跑它，按 `next` 执行 |
| `$SESSION` | `rule-eval-session` | 多 rule 会话账本与 rule 锁 |

本仓示例：八个入口都在 `<项目根>/scripts/`，数据在 `<项目根>/tools/docgen/models/rules/jsons/<id>/`。

## rule 四维

| 维度 | 看什么 | 资产 | 通过条件 |
|---|---|---|---|
| 理解度 | 只读规则正文，能否答对「缺哪条义务 / 触发不触发」 | `understanding/questions.json` + `runs/` | 每题 3 份独立作答一致且等于已签署答案键；犹豫记观察项（`hesitant`），不单独否决；理解度 = 过叶 / 适用叶 × 100%（100% 放行） |
| 执行度 | 给真实任务，能否按规则产出结论 | `execution/tasks.json` + `runs/` + `replays/` + `submissions/` | 机器项（含事实为真）全过；义务 1–6 自证无缺项且 3 份独立复述逐条一致；稳定性一致；执行度五项 100%（na 剔分母） |
| token 成本 | 规则正文的 token 规模 | `eval/limits.json`、`scs measure text` | 报告写估算 / 上界 / 阈值；阈值待项目定 |
| 执行性能 | 执行 run 的耗时 | `execution/runs/*.json` 的 `duration_ms` | 报告 p50 / p99 / 均值；阈值待定；未度量标「未度量」 |

> 语义可核（`keySignature` + `grounding`：签署人非 author、效度四项齐、锚可解析）是理解度的**前置门**，不单列为维度。
> `scs eval rule` 的 R1 / R2 / R3 是用例评分（理解度 / 形式执行 / 锚可解析），作为附录，不充当四维。

## 评测顺序

0. **状态判定**：`node "$STATUS" --rule <id>`（多 rule 用 `--rules a,b`）。按输出 `state` 执行：
   - `fresh` / `legacy-no-marker` → 直接开工（无标记只写标记、不清旧产物）；
   - `rule-changed` → 先 `node "$CLEAN" --rule <id> --if-rule-changed` 预演，确认后加 `--yes`，再开工；
   - `ready` → 开工；
   - `partial` / `stale-version` → 只补缺失项；
   - `evaluated-pass` / `evaluated-fail` → 先收尾（若上一轮未收尾）或直接重生成报告；
   - `authored-*` / `locked-*` / `unknown` → 按 `next` 处理，不自行猜。
   > `--if-rule-changed` 属**开工动作**：只在 `--init` 之前跑，不放到收尾。
1. **开工（整轮）**：`node scripts/rule-report.mjs --init --rule <id> --model <modelId> [--spec-version <v>]`。它建 `<stamp(startedAt)>-<id>-four-dim/`、写 `run.json`、`execution/eval-run.json` 与 `rule-hash.json`。未开工（或轮已收尾/已放弃）时，`rule-questions prompt`、`exec-prompt`、`record`、`replay-input`、`replay`、`stability-prompt` 一律 exit 2。存在未完成轮时再次 `--init` → exit 2；要放弃本轮用 `--abandon`（只标状态，不删证据）。
2. **叶子与覆盖**：`node "$Q" leaves --rule <id>` → `node "$Q" matrix --rule <id>`；未覆盖叶子必须为 0。
3. **题库自检**：`node "$Q" check --rule <id>`；未签完可先加 `--allow-incomplete` 只报告，签完必须 exit 0。
4. **签答案键**：`keySignature.signer` 不能是 `author`；`validity` 四项（`sourceQuote` / `counterexampleFlip` / `allowedRebuttal` / `humanSample`）齐。
5. **理解度运行**：先 `node "$Q" prompt --rule <id>` 渲染 `question.md`（同时写 `understanding/timing/batch-1.json` 批次开始时间），把这份 markdown 交给答题者（不要给 `questions.json`，它含答案）；3 个独立上下文各跑一次。多模型（spec 多模型 §4.1）：换模型直接录新 run——预算 3 份是**每模型每 specVersion** 各 3 份，模型间互不挤占；`judge` 给 `--model` 只判该模型，不给则对该题所有有 run 的模型循环判定（真多模型循环时单模型失败不中断其他模型，任一失败退出码 1）。存量数据是旧单值 manifest / 轮次目录布局时，先 `node "$RUN" migrate --rule <id> --yes`（把四个产物目录下沉为模型单层、重写 `statusEvidence`，两阶段提交 + 判定等价校验，预演去 `--yes`）。

```bash
node "$RUN" record --rule <id> --question <qid> --answer '["C","E"]' \
  --model <modelId> --prompt <promptVersion> --context <ctxId> --attempt-kind normal
node "$RUN" judge --rule <id> --question <qid> --model <modelId>
node "$RUN" status --rule <id>
```

> `record` 的时间优先级：显式 `--started-at` + `--finished-at` > `--duration-ms` > `understanding/timing/batch-1.json`；三者都没有 → exit 2，不写 run。遇到「缺理解度批次开始时间」回到 `node "$Q" prompt --rule <id>`，不得用 `--duration-ms` 硬填。

批量（48 份录入 / 16 题判定）：`record --file batch.json`（`{ defaults, runs }`）/ `judge --file batch.json`（`{ questions }`）。`defaults` 复用 model / prompt / attemptKind 等重复字段；单条失败只记该项，不中断整批，有失败则退出码 1；但「缺开始时间 / 开始时间非法」属整批前置缺失，`replay --file` 直接退出码 2。

6. **执行度**：`node "$EXEC" tasks --rule <id>` → 派执行 agent 跑任务（每个任务一个独立上下文；不要让同一 agent 串做近形任务，会对称污染）→ 交答案：项目提供 `$WRAP` 时，每人只写实质要素行（`hasNumbers` / `numbersCommand` / `anchor` / `applicability` / `target` / `claimSubject` / `claimValue` 等，`selfCheck` 与排版层由脚本派生），用 `node "$EXEC" record --rule <id> --task <tid> --executor <eid> --model <modelId> [--note "<一句话理由>"] --elements <file>`。派发文本必须来自 `node "$EXEC" exec-prompt --rule <id> --task <tid> --executor <eid>` 渲染件（唯一形态：elements；`--mode flags` 已移除，传了直接 exit 2），该命令同时写 `execution/timing/<tid>-<eid>.json` 开始时间，禁止编排方手抄格式细则或手工填时间。派执行 agent 时明确要求：作答前先逐字引用目标行（如「第 N 行」），引用不出来不得用义务或定义编号替代行号；要素文件首行须含 `format-spec-sha: <短哈希>`（从派发文本原样复制）。`record --elements` 校验该指纹：缺失或不匹配 → 当场拒、不写 `submissions/`、不计 attempt，报告 §6.2 记「编排偏差」，不得归因模型。`record` 缺开始时间或起止非法 → exit 2，同样记偏差、不落模型账。未提供 `$WRAP` 时，用 `record --model <modelId> [--note "<一句话理由>"] --answer '<完整答案 JSON>'`（JSON 在 PowerShell 下转义困难时改用 `--answer-file <答案 JSON 文件>`）交完整答案 → 要素层错误（缺必填、`hasNumbers`/`numbersCommand` 互斥、`claimSubject`/`claimValue` 不在锚或引文里、`applicability`/`target`/`anchor` 含盘符绝对路径）由 `wrapAnswer` 当场拒，**不写 `submissions/`、不计 attempt**；机器项与事实为真被拒才落 `submissions/` 并 exit 1，改完重交 → 每份 run 先 `node "$EXEC" replay-input --rule <id> --run <runId> [--replayer R1]` 写复述开始时间（缺省 R1），再派 3 个复述 agent（只看清单 + 答案；清单生成失败时回退整条规则）→ `replay` → `stability-prompt --rule <id> --task <tid> --variant v1|v2|v3` 三次 → `judge`（带 `stability`；失败时再带 `attribution`）。提交**被拒收**时请写 `--note`（自述原因：执行者被拒收时写的一句话归因，落在提交账 `note` 字段）：一句话说明错在哪；accepted 可不写。缺 note 的拒收仍会落账，并在 reasons 里标『缺 --note』。note 只能随提交写入，已拒收无法补写；重交必为 attempt≥2，一次通过门已不可通过。要保住首提，只能首次提交即 accepted；本 specVersion 内无法补救，需升 specVersion 重跑。理由只用于归因，不计分。
7. **收尾与报告**：`node scripts/rule-report.mjs --finish --rule <id> --model <modelId>`。它校验规则正文 hash 与标记一致、理解度/执行度判定已完成，把 `finishedAt` / `durationMs` / `measure=wall-clock` 写入 `run.json`，并在本轮目录生成报告（§5 输出整轮 + 理解度 / 执行度 / 复述 / 稳定性四段实测时长；任一段缺失写「未完成」，顶部不得 PASS）。**收尾不跑 clean**；要放弃本轮用 `--abandon`。需要重生成报告时直接跑 `node "$REPORT" --rule <id>`（活动轮未收尾时落在指针目录，否则新建目录）；`--model <id>` 只出该模型（不存在 exit 2），不给则对每个数据完整的模型各出一份、数据不完整的跳过并在 stdout 说明；数据段由脚本写，AI 只补 §6。

**失败补步表**（报错子串 → 回退命令）：

| 报错含 | 回退动作 |
|---|---|
| `缺开始时间` / `开始时间非法` | 回到对应派发命令（`exec-prompt` / `replay-input` / `stability-prompt` / `rule-questions prompt` / `rule-cross packet`）重新派发；不得用 `--duration-ms` 硬填 |
| `本轮未开工` / `本轮已收尾` / `本轮已放弃` | `node scripts/rule-report.mjs --init --rule <id> --model <modelId>`（收尾/放弃后开新轮） |
| `本轮格式规范已变化` | `--abandon` 后 `--init`，重新派发 |
| `规则正文已变` / `重开本轮` | `--abandon` 后 `--init`，重签答案键并重跑 |
| `缺 format-spec-sha` / `format-spec-sha 不匹配` | 重新 `exec-prompt` 并原样复制指纹行 |
| `缺稳定性开始时间` | `node "$EXEC" stability-prompt --rule <id> --task <tid> --variant <v>` |

多条 rule 时：每条 rule 先用 rule-eval-session 的 begin 取锁并记账——`node "$SESSION" begin --rule <id> --model <modelId>`；结束时 rule-eval-session 的 end 写状态——`node "$SESSION" end --rule <id> --model <modelId> --status <pass|fail|partial|aborted>`；查看用 rule-eval-session 的 list——`node "$SESSION" list --session <stamp>`。会话账本与 rule 锁由 `$SESSION` 维护；同 rule 已有活锁则跳过等待。

## 快速验证与全量验证

改一条 rule 或一题后，先跑快速验证，再决定是否全量；两者产出不可混用。

| | 快速验证（≤3 分钟） | 全量验证 |
|---|---|---|
| 用途 | 暴露题面歧义、机检契约缺口、口径分歧 | 出正式四维报告 |
| 范围 | 改动点：0–1 题理解 + 0–1 个执行任务 × 1 份作答/复述 | 16 题 × 3 份 + 3 任务 × 3 执行 × 3 复述 |
| 落盘 | **不写** `runs/`、`submissions/`、`replays/`、manifest；证据写在回报里 | 全部落盘，`record` / `judge` 正常计数 |
| 能否引用 | 不能写进报告、不能算分数、不能当基线 | 唯一可引用的结果 |
| 结论 | 「可进入全量」或「先修 X」 | `overall` + 四维明细 |

- 快速验证不改 `attempts`、不改 `specVersion`，同一轮可反复跑；发现问题先修再跑。
- `rules:apply` 只清理投影（规则卡 / 矩阵 / 题面 / baseline），不产生任何实测证据；实测证据只能来自全量验证。
- 全量验证每轮新建报告目录；改动口径必须升 `--version`。

### 定点重跑（只补失败项）

改动只落在某个任务 / 某道题时，不要重跑全量：只补该项证据，判该项，再重生成报告（报告只读 manifest，秒级）。

```bash
# 执行度：只补失败任务（已 accepted 的 run 不动；复述只补新 run）
node scripts/rule-exec.mjs exec-prompt --rule <id> --task T01 --executor E1
node scripts/rule-exec.mjs record      --rule <id> --task T01 --executor E1 --model <modelId> --elements <file>
node scripts/rule-exec.mjs replay-input --rule <id> --run <新 runId> --replayer R1
node scripts/rule-exec.mjs replay      --rule <id> --task T01 --run <新 runId> --replayer R1 --items-file <file>
node scripts/rule-exec.mjs stability-prompt --rule <id> --task T01 --variant v1
node scripts/rule-exec.mjs judge       --rule <id> --task T01 --stability '<3 个变体>'

# 理解度：只补失败题（受 3 次预算约束，超了判 failed；先跑 prompt 打批次点）
node scripts/rule-questions.mjs prompt --rule <id>
node scripts/rule-run.mjs record --rule <id> --question C16 --answer '["I"]' --model <modelId> --context <ctx> --attempt-kind normal
node scripts/rule-run.mjs judge  --rule <id> --question C16

# 收尾：读 manifest 生成报告，不重跑评测
node scripts/rule-report.mjs --finish --rule <id> --model <modelId>
```

- 仍必须全量：改规则正文、改 `FORMAT_SPEC` / 判分器、改任务口径——全局判据一变，所有项都可能翻转。
- 定点重跑写证据、计 attempt，不等于快速验证；理解度同题超过 3 份按 `failed` 处理（`scripts/rule-run.mjs:149`）。

## 报告目录与命名

- 一次 `rule-eval` 测试 = 一个文件夹；不要用 `--out` 复用上一轮的目录。
- 四维报告：`<stamp>-<rule>-four-dim/rule-four-dim-report-<模型>.md`，**一文件夹多模型多份报告**；每份报告只呈现该模型的数据（token / 性能 / 判定均按模型过滤，互不串账）。主评测模型不再唯一——哪个模型数据完整就出哪份。
- 跨模型：产物直接放评测文件夹根——`cross-model.json`（唯一原始作答卷，按模型分节，同模型再 ingest 整节覆盖）+ `cross-model-report.md`；`rule-cross.mjs` 用 `--out <评测文件夹>`。
- 模型数 ≥3：`node scripts/rule-report-index.mjs --dir <该文件夹>` 生成 `index.md`；不足 3 个跳过。
- 模型来源：只用 agent 当前能调用的模型（用户切换 IDE 模型作答）；**禁止本地模型（Ollama 等）**，一律走 `packet` 导出题面 → 模型作答 → `ingest` 收回；每轮至少换 1 个与上轮不同的模型（由用户切换 IDE 模型）。
- 跨模型只作题库审计：审计结果进 `cross-model-report.md`，不改主 manifest；其他模型要出四维报告，就走多模型评测（录 run → judge → report），不走审计轨道。

## 判定口径

- 整体 `overall == pass` 的唯一条件：所有「有数据的 (题, 模型)」都 `status == pass`；任一非 pass → fail；被清理置 null 的题视为未判定，不参与 fail 判定。
- **多模型圈定（spec 多模型 §4.1/§4.2）**：判定与统计的圈定单位是 `(specVersion, modelId)`——预算 3 份 = 每模型每 specVersion 3 份；`attemptNo` / attempt 按模型内递增；`judge` 不带 `--model` 时循环判定所有有 run 的模型，真多模型循环中单模型失败不中断其他模型、任一失败退出码 1；manifest 按模型分键（`questions.<qid>.models.<modelId>`），分数与计数挂 `manifest.models.<modelId>`。
- 执行度 = 通过项 / 应做项 × 100%（5 项：义务覆盖 / 事实为真 / 第三方可核查 / 稳定性 / 自证一致）；`na` 剔出分母、out-of-spec 整题剔出、一次通过门是前置门不进分数；门只认提交账：已落账的提交计入 attempt；`--elements` 包壳拒收（缺必填、hasNumbers/numbersCommand 互斥、claimSubject/claimValue 不在锚或引文、applicability/target/anchor 含盘符）不落账、不计 attempt；`--answer` 与 precheck 拒收（形态、绝对路径、机器项、事实为真）落账并计 attempt。
- 理解度 = 过叶数 / 适用叶数 × 100%；叶过 ⇔ 覆盖该叶的每道适用题都 pass；`out-of-spec` / `skipped` / 机制阻塞题不参与，未判定叶单列不混入分母。
- 报告顶部状态 = 理解度 + 执行度 + 两维 100% 放行线（含一次通过门）+ 语义可核前置门 + token 阈值内；**整轮或任一分段缺实测时长 → 状态 `INCOMPLETE`，不得 PASS**；执行性能未设阈值时标「未度量」；每份模型报告按该模型的数据单独判。
- 跨模型对照只做审计：用 agent 当前可调用的其他模型（`packet` / `ingest`，禁止本地模型）；每轮至少换 1 个与上轮不同的模型；不改主 manifest。
- 模型必填：所有 `record` 都带 `--model <modelId>`，modelId 取**你当前运行的模型名**（系统提示里的模型名）；不得省略、不得写 `unknown` / `auto`；脚本缺参直接 exit 2。
- 执行性能：`duration_ms` / `durationMs` 一律取自派发时写入的 `timing/<key>.json`（显式 `--started-at`+`--finished-at` > `--duration-ms` > 时间戳文件；三者皆无 exit 2，不再静默写 0）；报告只统计当前 `specVersion`，全 0 判「未度量」。整轮时长由 `rule-report --init` 到 `--finish` 实测，`measure=wall-clock`。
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
- 复述方只看清单（清单生成失败时回退整条规则）+ 执行答案，不看自证；一致只证「表达可被独立读回」，不证规则本身正确。回退路径的复述仍计入复述一致性；报告须在观察项标注 fallback 的版本与时间。若要剔除，须先加 source 字段并固定分母。
- `grounding` 指到具体 `path:line`；行号随正文变，签名前重核。
- 压力题允许 `out-of-spec`；不要为「都能答」硬造义务。

## 资产与报告落点（项目提供）

下表相对路径都在项目配置目录下，不是技能目录；本仓示例见括号。

- 理解度：`<id>/understanding/{leaves,matrix,questions,manifest}.json` + `runs/<模型>/<runId>.json`
- 执行度：`<id>/execution/{tasks,manifest}.json` + `runs/<模型>/`（只放 accepted）+ `submissions/<模型>/<specVersion>--<submissionId>.json`（完整提交账，rejected 也留痕；与 run 双向链）
- 成本 / 回归：`<id>/eval/`、公共池 `evals/common/`、结果 `evals/results/`
- 报告：调用方指定（本仓：`docs/reports/evaluation/rule/<YYYYMMDDHHmmss>-<rule>-four-dim/`，四维报告带主模型名，跨模型与 `index.md` 同目录）
- 报告模板：`assets/report-template.md`（技能内，脚本填占位符）

## agent 评测

`scs eval agent --answers <answers.json> --cases <cases.json> --json`；无 `answers.json` 只列用例，不判分。
维度 A1–A5 见 `references/dimensions.md`；格式见 `references/answer-schema.md`。

## 参考文件

- `references/dimensions.md`：四维（rule）/ A1–A5（agent）定义与推荐阈值
- `references/lessons.md`：建模、出题、事实、歧义、覆盖、预算、报告与修复的经验清单；动手修之前按 §9–§10 产出「失败项 → 谓词 → 改动类型 → 验证方式」四列，缺一列不算修完
- `references/scoring-rules.md`：判分总则与失败处置
- `references/answer-schema.md`：`eval/` 的 cases / answers 格式
- `references/legacy-scoring.md`：为什么 `scs check rules` 的 D1–D5 不能当门槛
