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
| `$PROMPT` | `rule-exec exec-prompt` | 只渲染执行者派发文本（任务文本 + 格式规范全文 + 自检清单 + `format-spec-sha` 指纹）；不登记计时，计时由 `slot-acquire --kind exec` 写；唯一形态 elements（`--mode flags` 已移除） |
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
   > **G0 模型核对**：本轮要跑的模型已知时加 `--current-model <modelId>`，输出多一行 `modelGate:`，四值分流：
   > - `complete-finished` → 该模型已评完且已收尾：先问用户是否同意重跑（G0.5），不同意就只重生成报告；
   > - `complete-active` → 该模型有未完成轮：续跑或 `--abandon`，不得另开新轮；
   > - `new-model` → 该模型无数据：正常 `--init` 开轮；
   > - `unknown` → 状态不可判：按 `next` 处理，不自行猜。
   > **G0.5 同意重跑分流**：用户同意重跑时——`rule-hash.json` 正文 hash 或 `generatorSha256` 生成器指纹变了 → 先 `rule-clean --if-rule-changed --yes` → `rules:apply` 重渲染 → 重签答案键 → `--reopen`；没变 → 可选 `rule-clean --model <id>` 清该模型数据 → `--reopen`。用户拒绝重跑 → 直接重生成报告，不开轮。
1. **开工（整轮）**：`node scripts/rule-eval/eval/rule-report.mjs --init --rule <id> --model <modelId> [--spec-version <v>] [--budget <n> | --no-budget]`。它建 `<id>/<版本>/<roundId>/`（`roundId` = `stamp(startedAt)`；legacy 平铺 `<stamp>-<id>-four-dim/` 只识别不新建）、写 `run.json`、`execution/eval-run.json` 与 `rule-hash.json`。**所有新轮都在 `run.json` 写 `strictIndependence:true`（严格轮）；预算默认 `limit=50`**（`--budget <n>` 覆盖上限，`--no-budget` 关闭预算门；关闭时不写 `budget.json`）。`--init` 严格计算生成器指纹（`generatorSha256`，见「生成器指纹」节）：三个输入文件任一缺失 → exit 2 且零落盘。未开工（或轮已收尾/已放弃）时，`rule-questions prompt`、`exec-prompt`、`record`、`replay-input`、`replay`、`stability-prompt`、`slot-acquire`、`slot-release` 一律 exit 2。存在未完成轮时再次 `--init` → exit 2；要放弃本轮用 `--abandon`（只标状态，不删证据）。已收尾轮要重开用 `--reopen`：预检（正文 hash / 生成器指纹 / 答案键）不过 → exit 2 并指路 `rule-clean --if-rule-changed --yes` + `rules:apply` + 重签；`--reopen` **不重置 attempt 计数**，`run.json` 记 `reopenedFrom` 并写 `reopen` 偏差。
2. **叶子与覆盖**：`node "$Q" leaves --rule <id>` → `node "$Q" matrix --rule <id>`；未覆盖叶子必须为 0。
3. **题库自检**：`node "$Q" check --rule <id>`；未签完可先加 `--allow-incomplete` 只报告，签完必须 exit 0。
4. **签答案键**：`keySignature.signer` 不能是 `author`；`validity` 四项（`sourceQuote` / `counterexampleFlip` / `allowedRebuttal` / `humanSample`）齐。
5. **理解度运行**：先 `node "$Q" prompt --rule <id> --handoff <dir>` 渲染 `question.md` 与交接件（任务书 `task.md` + 空骨架 `answers.json`，由 `scripts/rule-eval/lib/handoff.mjs` 生成，编排方不手写模板；`task.md` 同目录），把这份交接件交给答题者（不要给 `questions.json`，它含答案）；交卷前用 `node "$RUN" record --file <answers.json> --check` 预检，`--check` 只校验形态、不落账、不计 attempt。3 个独立上下文各跑一次，每个上下文先 `slot-acquire --kind understanding` 拿到自己的 `sessionId` 区间。多模型（spec 多模型 §4.1）：换模型直接录新 run——预算 3 份是**每模型每 specVersion** 各 3 份，模型间互不挤占；`judge` 给 `--model` 只判该模型，不给则对该题所有有 run 的模型循环判定（真多模型循环时单模型失败不中断其他模型，任一失败退出码 1）。存量数据是旧单值 manifest / 轮次目录布局时，先 `node "$RUN" migrate --rule <id> --yes`（把四个产物目录下沉为模型单层、重写 `statusEvidence`，两阶段提交 + 判定等价校验，预演去 `--yes`）。

```bash
node "$RUN" record --rule <id> --question <qid> --answer '["C","E"]' \
  --model <modelId> --prompt <promptVersion> --context <ctxId> --attempt-kind normal --session-id <sid>
node "$RUN" judge --rule <id> --question <qid> --model <modelId>
node "$RUN" status --rule <id>
```

> `record` 的时间优先级：显式 `--started-at` + `--finished-at` > `--duration-ms` > 该 `(model, sessionId)` 的 `slot-acquire --kind understanding` 区间 > legacy `understanding/timing/batch-1.json`；四者都没有 → exit 2，不写 run。遇到「缺开始时间」先 `slot-acquire --kind understanding`（或 `node "$Q" prompt` 重打批次点），不得用 `--duration-ms` 硬填。
> `--session-id` 必填（正则 `^[A-Za-z0-9._:-]{1,64}$`）；同一题的三份 run 必须来自三个不同 `sessionId`，缺字段/重复 = 独立性未证明。

批量（48 份录入 / 16 题判定）：`record --file batch.json`（`{ defaults, runs }`）/ `judge --file batch.json`（`{ questions }`）。`defaults` 复用 model / prompt / attemptKind 等重复字段；单条失败只记该项，不中断整批，有失败则退出码 1；但「缺开始时间 / 开始时间非法」属整批前置缺失，`replay --file` 直接退出码 2。

6. **执行度**：`node "$EXEC" tasks --rule <id>` → 派执行 agent 跑任务（每个任务一个独立上下文；不要让同一 agent 串做近形任务，会对称污染；同一任务的三份执行必须三个不同 `sessionId`）→ 交答案：项目提供 `$WRAP` 时，每人只写实质要素行（`hasNumbers` / `numbersCommand` / `anchor` / `applicability` / `target` / `claimSubject` / `claimValue` 等，`selfCheck` 与排版层由脚本派生），用 `node "$EXEC" record --rule <id> --task <tid> --executor <eid> --model <modelId> --session-id <sid> [--note "<一句话理由>"] --elements <file>`。派发文本必须来自 `node "$EXEC" exec-prompt --rule <id> --task <tid> --executor <eid> --handoff <dir>` 渲染件（唯一形态：elements；`--mode flags` 已移除，传了直接 exit 2；`--handoff` 额外产出 `task.md` 与空骨架 `elements.json`，两者都由 `scripts/rule-eval/lib/handoff.mjs` 生成）；该命令只产出文本、不写计时——计时由派发前 `node "$EXEC" slot-acquire --rule <id> --model <modelId> --session-id <sid> --kind exec` 写，禁止编排方手抄格式细则或手工填时间。交卷前先跑 `node "$EXEC" record --elements <elements.json> --check`：只校验形态，不写 `submissions/`、不计 attempt。派执行 agent 时明确要求：作答前先逐字引用目标行（如「第 N 行」），引用不出来不得用义务或定义编号替代行号；要素文件首行须含 `format-spec-sha: <短哈希>`（从派发文本原样复制）。`record --elements` 校验该指纹：缺失或不匹配 → 当场拒、不写 `submissions/`、不计 attempt，报告 §6.2 记「编排偏差」，不得归因模型。`record` 缺开始时间或起止非法 → exit 2，同样记偏差、不落模型账。未提供 `$WRAP` 时，用 `record --model <modelId> --session-id <sid> [--note "<一句话理由>"] --answer '<完整答案 JSON>'`（JSON 在 PowerShell 下转义困难时改用 `--answer-file <答案 JSON 文件>`）交完整答案 → 要素层错误（缺必填、`hasNumbers`/`numbersCommand` 互斥、`claimSubject`/`claimValue` 不在锚或引文里、`applicability`/`target`/`anchor` 含盘符绝对路径）由 `wrapAnswer` 当场拒，**不写 `submissions/`、不计 attempt**；机器项与事实为真被拒才落 `submissions/` 并 exit 1，改完重交 → 每份 run 的复述会话先 `slot-acquire --kind replay`（同一会话可连做 3 条不同 run 的复述，但同 run 三份必须三个 `sessionId`；`replay-input` 只产出文本、不写计时）→ `replay-input --handoff <dir>` 产出任务书与 `replay-items.json` 空骨架 → 派 3 个复述 agent（默认整条规则，`--mode slim` 才用清单；清单生成失败自动回退整条规则）→ 交卷前 `replay --items-file <replay-items.json> --check` 预检 → `replay`（每次提交落 `replays/<模型>/<runId>/<replayerId>/attempt-<N>.json`，被拒也留痕、读侧只取最新一条）→ 每个变体先 `slot-acquire --kind stability`，再 `stability-prompt --rule <id> --task <tid> --variant v1|v2|v3 --handoff <dir>` 三次 → `stability-verdict --rule <id> --task <tid> --runs <r1,r2,r3> --json`（材料字段比对，输出可直接喂 `judge --stability-file`）→ `judge --stability`（带 `--model`；三变体 `sessionId` 必须互异；失败时再带 `attribution`）。**落账类拒收**（`--answer` / precheck：机器项、事实为真、形态、绝对路径）落 `submissions/`、计 attempt、需 `--note` 归因：一句话说明错在哪；accepted 可不写。缺 note 的落账类拒收仍会落账并标『缺 --note』。**不落账类拒收**（`--elements` 指纹缺失/不匹配、`wrapAnswer` 要素层错误）当场拒，不写 `submissions/`、不计 attempt、无需 note。note 只能随提交写入，已拒收无法补写；重交必为 attempt≥2，一次通过门已不可通过。要保住首提，只能首次提交即 accepted；本 specVersion 内无法补救，需升 specVersion 重跑。理由只用于归因，不计分。**派发与预检纪律**：agent 直接写要素 / items 产出文件（如 `--elements <file>`），编排方不得转录；预检只允许「拒收并退回重判」，不得自动把模型答案对齐到脚本判定（否则复述降为照表填）。
7. **收尾与报告**：`node scripts/rule-eval/eval/rule-report.mjs --finish --rule <id> --model <modelId> [--budget <n>]`。门序：**生成器指纹门先于预算门**——正文 hash 不一致 → exit 2；`generatorSha256` 与当前指纹不匹配 → exit 2「生成逻辑已变」并指路 `--abandon` 后 `rules:apply` + 重签；旧标记无该字段 → 放行并记 `generator-fingerprint` legacy 偏差。`--budget <n>` 在 finish 时给则覆盖上限。预算零用量**不再阻断**（无 `BUDGET_UNMEASURED`），报告积分行写「未登记用量」；`spent ≥ limit` **不阻断收尾**——按已落账证据生成报告并标 `INCOMPLETE` + `BUDGET_EXCEEDED`（停止派发由 `slot-acquire` 负责）。它把 `finishedAt` / `durationMs` / `measure=wall-clock` 写入 `run.json`，并在本轮目录生成报告（§5 输出整轮 + 理解度 / 执行度 / 复述 / 稳定性四段实测时长；任一段缺失写「未完成」，顶部不得 PASS）。**SLOW 门**：`roundMs ≥ 600000`（peak≥4 或峰值不可算）或 `≥ 780000`（peak≤3）→ 状态行 `INCOMPLETE（SLOW）`；peak≤3 且轮时长已知 → 性能对照写「<peak> 并发，10–13 min（4 并发基准 10 min）」。**段 ≤ 轮**：四段区间按 `[startedAt, finishedAt]` 钳制——越界部分标观察项 `clamped`；钳制前段耗时超整轮 → 观察项 `timing-inconsistent` 且该段置未完成、状态 `INCOMPLETE`。**观察项**（只标注、不改状态除注明外）：`duplicate-stamp`（旧平铺键 previous 非空 = 重复打点）、`session-timeout`（会话超该 kind 预期时长，见偏差账）。**收尾不跑 clean**；要放弃本轮用 `--abandon`。需要重生成报告时直接跑 `node "$REPORT" --rule <id>`（活动轮未收尾时落在指针目录，否则新建目录）；`--model <id>` 只出该模型（不存在 exit 2），不给则对每个数据完整的模型各出一份、数据不完整的跳过并在 stdout 说明；数据段由脚本写，AI 只补 §6。单独重生成的退出码：PASS=0、FAIL / INCOMPLETE / INCOMPLETE（SLOW）=1；`--finish` 只要报告成功生成（含上述状态）仍 exit 0。

**失败补步表**（报错子串 → 回退命令）：

| 报错含 | 回退动作 |
|---|---|
| `缺开始时间` / `开始时间非法` | 先 `node "$EXEC" slot-acquire --rule <id> --model <modelId> --session-id <sid> --kind <exec\|replay\|understanding\|stability>` 重开区间（理解度也可回到 `rule-questions prompt` 重打批次点）；不得用 `--duration-ms` 硬填 |
| `本轮未开工` / `本轮已收尾` / `本轮已放弃` | `node scripts/rule-eval/eval/rule-report.mjs --init --rule <id> --model <modelId>`（收尾/放弃后开新轮） |
| `本轮格式规范已变化` | `--abandon` 后 `--init`，重新派发 |
| `规则正文已变` / `重开本轮` | `--abandon` 后 `--init`，重签答案键并重跑 |
| `缺 format-spec-sha` / `format-spec-sha 不匹配` | 重新 `exec-prompt` 并原样复制指纹行 |
| `复述与脚本判定不一致` | 换新 `sessionId` 重派；仍不一致记归因，不改判分器 |
| `缺稳定性开始时间` | `node "$EXEC" slot-acquire --rule <id> --model <modelId> --session-id <变体 sid> --kind stability`，再重跑 `judge --stability` |
| `SLOTS_FULL` | 等任一在飞会话 `slot-release` 后再占；连续 2 次平台拒绝则编排方自行降到 3 槽 |
| `生成逻辑已变` | `--abandon` → `rules:apply` 重渲染 → 重签答案键 → `--init` 新轮；不得沿用旧轮 finish |
| `预检不过` / reopen 报「规则正文已变」「生成器指纹已变」 | `rule-clean --if-rule-changed --yes` → `rules:apply` → 重签 → 再 `--reopen` |
| `REDISPATCH_LIMIT` | 该对象本轮已重派 1 次，不得再占槽：按已有结果收尾并在 §6 说明；确要重跑走新轮 |
| `BUDGET_EXCEEDED`（slot-acquire 时） | 停止派发，按当前结果 `--finish` 收尾；需放宽上限用 `--finish --budget <n>` |
| `OVER_ISSUE_GLOBAL` | 跨 rule 全局超发：降低跨 rule 在飞数后重跑 `verify-scheduling --rules <a,b>` 复核；已落账证据按 `--finish` 收尾，不丢证据 |
| `生成器指纹缺文件` | 恢复 `tools/docgen/builders/cli.mjs`、`scripts/rule-eval/eval/rule-questions.mjs`、`scripts/rule-eval/eval/rule-baseline.mjs` 后重试 `--init` |

多条 rule 时：每条 rule 先用 rule-eval-session 的 begin 取锁并记账——`node "$SESSION" begin --rule <id> --model <modelId>`；结束时 rule-eval-session 的 end 写状态——`node "$SESSION" end --rule <id> --model <modelId> --status <pass|fail|partial|aborted>`；查看用 rule-eval-session 的 list——`node "$SESSION" list --session <stamp>`。会话账本与 rule 锁由 `$SESSION` 维护；同 rule 已有活锁则跳过等待。

## 会话级编排协议（4 槽 + 会话身份 + 预算）

### 4 槽上限与降级线

- **上限 4**：同一时刻在飞的 agent ≤4；拿到槽位才允许派发一个会话。槽位由 `slot-acquire` / `slot-release` 发号记账，**调度器只有一个**（编排方），脚本判定与报告生成不占槽。
- **降级线 3**：平台连续 2 次拒绝 spawn → 编排方自行把在飞上限降为 3 并重排剩余队列，偏差账记 `concurrency-downgraded`，报告如实标「3 并发，预期 10–13 min」。3 是降级底线，不是默认目标；`<execution>/scheduling.json` 的 `limit` 恒为 4（账本不改降级值），限流由编排方执行。
- **禁止超发**：一次申请的 agent 数 ≤ 当前空闲槽位；每有槽位空闲而就绪队列非空，视为调度缺陷并记偏差。
- **多 rule 并发时全局共享 4 槽**：每条 rule 的 `scheduling.json.limit` 是**单 rule 上限，不是并发额度**；同一时刻跨 rule 总在飞仍须 ≤4。多 rule 批处理由编排方在全局层面分配槽位，收尾前用 `node "$EXEC" verify-scheduling --rules <a,b> --root <root>` 核对跨账本全局峰值（>4 exit 1）。
- **降级轮不传 `--queued`**：平台连续 2 次拒绝、在飞上限降为 3 后，`--queued` 会让「窗口段最大在飞=4」的机检必然误报；降级轮只按实际在飞数派发，不再传 `--queued`。

### 作业清单（24 会话 / 93 作答项）

| 作业 | 会话数 | 每会话内容 | 依赖 | 预计单会话时长 |
|---|---|---|---|---|
| U 理解度 | 3（U1–U3） | 16 题 | 题库门通过即可 | 2.5–3.5 min |
| E 执行度 | 9（E1–E9） | 1 个 task-executor | 无 | 50–90 s |
| T 稳定性 | 3（T1–T3） | 3 个任务的同一变体 | 无 | 60–90 s |
| P 复述 | 9（P1–P9） | 3 条不同 run（3×3 拉丁方） | 该会话 3 条 run 均 `accepted` | 30–45 s |

合计 24 次调用覆盖 93 个作答项（48 理解 + 9 执行 + 27 复述 + 9 稳定）。**一个会话可连答 16 题、可复述 3 条不同 run**；独立性约束落在「同一对象的三份判断来自三个不同 `sessionId`」，不是「每项一个会话」。禁止同一会话产出同一对象的两份判断；执行者不跨任务复用。

**LPT + 依赖就绪队列**（与机器账本配套的人工协议）：

1. 就绪队列初始为 U1–U3、E1–E9、T1–T3；P1–P9 初始不在队列。
2. 取队首派发，同一时刻在飞 ≤4；派发前 `slot-acquire`，把同一 `sessionId` 写进该会话的 run / replay。
3. 任一会话返回：先落账（`record` / `replay` / `judge`）→ `slot-release` → 立即从就绪队列补位；**不攒批、不按波次等齐**。**每窗落账后**调用 `node scripts/rule-eval/eval/rule-report.mjs --add-credits --rule <id> --model <modelId> --session-id <窗口标识> --credits <n> [--estimated]` 登记该窗积分；`--finish` 后不可补记，不得把 token 估算自动换算成积分。
4. 队列按**预计时长从长到短（LPT）**排序；同长时优先级 `U > E > T > P`，长作业先占槽、短作业填尾。
5. 每有 run `accepted`，重算 P 作业依赖；依赖齐的 P 立即入队并参与同一排序。
6. 全部作业落账且判定齐 → `--finish`。平台拒绝不占槽：2 s → 4 s → 8 s 退避，连续 2 次拒绝触发降 3 槽。

### `slot-acquire` / `slot-release` 命令表

| 命令 | 参数 | 行为 | 失败 |
|---|---|---|---|
| `rule-exec slot-acquire` | `--rule`、`--model`（必填）、`--session-id`、`--kind understanding\|exec\|replay\|stability`、[`--stale-after <秒，默认 600>`]、[`--queued <非负整数>`]、`--root` | 原子占 1 槽；向该 `(model, round, kind, session)` 计时文件追加未闭合区间；**占槽前查预算**（`budget.json.spent ≥ limit` → exit 2 `BUDGET_EXCEEDED`，不动账本）；成功 stdout 输出 `{active, peak}`；`--queued` 记派发时队列剩余（供 `verify-scheduling` 机检） | 4 个在飞 → **exit 3** `SLOTS_FULL`；同 `(sessionId, kind)` 未 release 再占 → **exit 2** `SESSION_ACTIVE`；同对象本轮第 3 次占槽（重派超 1 次，PRD 5.4.4）→ **exit 2** `REDISPATCH_LIMIT`；缺 `--model` / `--kind` / `--session-id`、无活动轮、`--stale-after` 非正整数、`--queued` 非负整数校验不过 → **exit 2** |
| `rule-exec slot-release` | `--rule`、`--model`（必填）、`--session-id`、`--outcome ok\|fail\|timeout`、[`--kind` 用于同会话多槽消歧]、[`--queued <非负整数>`]、`--root` | 释放槽位；闭合该会话**最近一个**未闭合区间；时长超该 kind 预期（U 5.25 min / E 2.25 min / P 1.125 min / T 2.25 min，作业清单估计上限×1.5）→ 写 `session-timeout` 偏差并在报告列观察项；stdout 输出 `{active, peak}` | 未占槽 / `modelId` 或 `sessionId` 不匹配 / 同会话多槽未给 `--kind` → **exit 2** |
| `rule-exec verify-scheduling` | `--rule` 或 `--rules a,b`（≥2 条、逗号分隔、去重；与 `--rule` 互斥）、`--root` | 机检调度账本不变量：峰值 ≤4、无超发、acquire/release 配对、无未闭合、`--queued>0` 时窗口段内最大在飞必须为 4（release 后须紧跟补位）；给 `--rules` 时跨账本按 `at` 合并，核对全局在飞 ≤4；OK 输出 `{events, sessions, peak}` 或 `{rules, events, peak}` | 有缺陷 → **exit 1** 逐条点名（`OVER_ISSUE` / `OVER_ISSUE_GLOBAL` / `UNPAIRED_RELEASE` / `DOUBLE_ACQUIRE` / `UNCLOSED` / `IDLE_SPIN`）；`--rule` 与 `--rules` 同给 → **exit 2** 互斥；`--rules` 少于 2 条 / 无账本 / 账本坏 / 事件 `at` 非法 → **exit 2** |

- 账本：`<rule>/execution/scheduling.json`，形态 `{limit:4, active[], peak, events[]}`；事件 `action` 取 `acquire / release / reject / stale-release`，acquire 事件带 `roundId`、给了 `--queued` 时带 `queued`。拒绝占槽只追加 `reject` 事件，不改 `active` 与 `peak`。
- **计时只由槽位生命周期写**：`slot-acquire` 写 `startedAt`、`slot-release` 写 `endedAt`。路径 `understanding/timing/<modelId>/<roundId>/<kind>/<sessionId>.json`（理解度）与 `execution/timing/<modelId>/<roundId>/<kind>/<sessionId>.json`（`exec` / `replay` / `stability`）；`roundId` = `execution/eval-run.json.reportDir` 的 basename。
- 同一 `(sessionId, kind)` 必须 `slot-release` 后才能再次 `slot-acquire`；跨多次 acquire/release → 同一文件多区间，分段取**区间并集**，不重复计时。`--outcome timeout` 仍在 release 时刻闭合（事件带 `outcome:"timeout"`）；`--stale-after` 到期按检测时刻闭合并记 `stale-release`。
- 派发命令（`exec-prompt` / `replay-input` / `stability-prompt`）**只产出文本与交接件，开始时间一律由 `slot-acquire` 写**；`--handoff` 与 `--check` 不写计时、不落账、不计 attempt。`record` / `replay` / `judge --stability` 缺区间时才回退旧平铺打点（仅 legacy 轮）。

### `sessionId` 规则

- 形态：正则 `^[A-Za-z0-9._:-]{1,64}$`；缺失或非法 → exit 2。
- 必填入口：`rule-run record`（单条与 `--file`；批量支持 `defaults.sessionId`，逐条 `sessionId` 优先）、`rule-exec record`、`rule-exec replay`（单条与 `--file`，同样支持 `defaults.sessionId`）、`judge --stability` 的每个变体条目。
- 批量中任一条缺 `sessionId` 属**整批前置缺失**：整批 exit 2、零新增（`runs/` / `submissions/` / `replays/` 不新增，`deviations.jsonl` 允许追加）。
- 同一 triad 的三份必须**三个互异 `sessionId`**（同题的 3 份 run、同任务的 3 份执行、同 run 的 3 份复述、同任务的 3 个稳定变体）；缺字段或重复 = 「独立性未证明」。
- 落盘字段：run / submission / replay 均写 `sessionId` 与 `roundId`；稳定性记录写在 `execution/manifest.json` 的 `tasks.<tid>.models.<model>.stability[]`，每项 `{variant, verdict, sessionId}`。
- 机检只能发现「同一 triad 重复」，**不能证明 id 真来自三个会话**；报告固定写「已登记，不等于已审计」，不得宣称已验证真实独立性。

### 积分预算：`--budget` / `--add-credits`

| 命令 | 参数 | 行为 | 失败 |
|---|---|---|---|
| `rule-report --init` | [`--budget <n>`]（正数、最多 2 位小数）或 [`--no-budget`]，二者互斥 | **默认预算 `limit=50`（建议值，非硬性：`--budget` 覆盖、`--no-budget` 关闭）**，写 `budget.json`（`limit`、`spent=0`、`warnedAt:null`、`entries:[]`）；`--budget` 覆盖上限；`--no-budget` 关闭预算门且不写 `budget.json`；所有新轮都写 `run.json.strictIndependence:true` | `n` 非正 / 非十进制 → exit 2，建目录前拒绝；`--no-budget` 与 `--budget` 同时给 → exit 2 零落盘 |
| `rule-report --add-credits` | `--rule`、`--model`、`--session-id`、`--credits <n>`、[`--estimated`] | 仅活动轮且预算已启用可追加；累计 `spent`；首次从 <90% 跨到 ≥90% 写 `warnedAt` 并输出一次 `BUDGET_WARN` | 未开轮 / 已收尾 / 已放弃 → exit 2；未启用预算 → exit 2 `BUDGET_DISABLED`；负数 / 非数 / 超 2 位小数 → exit 2 |
| `rule-report --finish` | [`--budget <n>`]（覆盖本轮上限） | 生成器指纹门先于预算门；零用量**不再阻断**，报告积分行写「未登记用量」；`spent ≥ limit` **不阻断收尾**——按已落账证据收尾，报告标 `INCOMPLETE` + `BUDGET_EXCEEDED`（停止派发由 `slot-acquire` 负责）；生成报告（含 FAIL / INCOMPLETE / SLOW）即 exit 0 | `--budget` 非法 → exit 2 不改 `limit`；`--no-budget` 轮传 `--budget` → exit 2「本轮未启用预算」 |

- 三个固定串：`BUDGET_WARN`（首次跨 90%，stdout 一次）、`BUDGET_EXCEEDED`、`BUDGET_DISABLED`；`slot-acquire` 侧 `BUDGET_EXCEEDED` 为 exit 2（停止派发），`--finish` 侧只标记不阻断（exit 0）；`SESSION_ACTIVE` 为 exit 2，`SLOTS_FULL` 为 exit 3。（`BUDGET_UNMEASURED` 已取消：零用量不阻断 finish。）
- `--estimated` 只标记估算条目；仓内无账单字段，**不得把 token 估算自动换算成积分**。报告 §1 的「独立性与调度」行写三份互异通过数/应检数 + 并发 `peak（累计）`，另写「已登记，不等于已审计」；「积分」行按 `budget.entries[].estimated` 分列 `实测 X / 估算 Y / 上限 L`，≥90% 时追加 `BUDGET_WARN`，未启用写「未设预算」。

### 生成器指纹（`generatorSha256`）

- 输入固定三项（按 `--root` 解析）：`tools/docgen/builders/cli.mjs`、`scripts/rule-eval/eval/rule-questions.mjs`、`scripts/rule-eval/eval/rule-baseline.mjs`。
- 算法：相对路径升序 → 逐文件 `sha256(字节)` → 拼 `"<rel>\n<sha>\n"` → 整体 `sha256`。
- `--init` 严格计算：任一输入文件缺失 → exit 2「生成器指纹缺文件」且零落盘；`rule-hash.json` 标记写双指纹（`sha256` 正文 + `generatorSha256`）。
- `rule-clean --if-rule-changed`：正文 hash 或生成器指纹**任一**不一致 → 提示清理；清理后同时重写两个指纹。
- `--finish` / `--reopen` 的指纹门：不一致 → exit 2（finish 报「生成逻辑已变」、reopen 报「生成器指纹已变」）；旧标记无 `generatorSha256` → 放行并记 `generator-fingerprint: legacy` 偏差。

### migrate-timing（旧平铺计时键迁移）

- 命令：`node "$EXEC" migrate-timing --rule <id> --model <modelId> [--round <roundId>] [--dry-run] --root <root>`；`--round` 缺省取当前轮活动指针，取不到 → exit 2 指路传 `--round`。
- 行为：把 `understanding` / `execution` 两侧 `timing/` 顶层旧平铺键下沉为嵌套布局 `timing/<modelId>/<roundId>/<kind>/<sessionId>.json`（`intervals` 合并、写 `timing-migrated` 偏差）；目标已有同 `startedAt` → 跳过，可重复执行（幂等）。
- 退出码：`0` = 迁移/跳过全部正常（stdout `migrated=N skipped=N failed=0`）；`1` = 有坏文件（坏 JSON / 缺 kind / 未知 kind / 缺 `startedAt`，逐条点名 `failed <文件> <原因>`，合法文件已迁移，记 `timing-migrate-failed` 偏差）；`2` = 缺参数或轮次不可判。
- `--dry-run` 只预演 `dry-run <src> -> <dst>` 与计数，零落盘。
- 重复打点：旧平铺键 `previous` 非空 → `stampStart` 在 stderr 打 `WARN duplicate-stamp` 告警；`--finish` 报告把该情况列为 `duplicate-stamp` 观察项。

### legacy 行为（旧轮不阻断）

- `run.json` **没有** `strictIndependence` = legacy 轮：报告只写「未证明」（或「无可检对象」），**不改状态、不阻断生成**，单独重生成 exit 0。
- **所有 `--init` 新轮都是严格轮**（`strictIndependence:true`）：独立性未证明 → 整体 `INCOMPLETE`，单独重生成 exit 1；但 `--finish` 只要报告成功生成（含 `INCOMPLETE` / `FAIL`）仍 exit 0。
- 旧平铺计时键 `timing/<key>.json` 仍可读并标 `legacy`（轮级计入、不按模型拆分）；**只有 legacy 轮**可回退旧键，严格轮不读旧键；一次性迁移走 `migrate-timing`。
- 旧轮不因新门失败：marker 无 `generatorSha256` → finish / reopen 指纹门放行（记 legacy 偏差）；无 `budget.json` → 预算门放行，报告写「未设预算」。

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
node scripts/rule-eval/eval/rule-exec.mjs slot-acquire --rule <id> --model <modelId> --session-id E10 --kind exec
node scripts/rule-eval/eval/rule-exec.mjs exec-prompt --rule <id> --task T01 --executor E1
node scripts/rule-eval/eval/rule-exec.mjs record      --rule <id> --task T01 --executor E1 --model <modelId> --session-id E10 --elements <file>
node scripts/rule-eval/eval/rule-exec.mjs slot-release --rule <id> --model <modelId> --session-id E10 --outcome ok
node scripts/rule-eval/eval/rule-exec.mjs slot-acquire --rule <id> --model <modelId> --session-id R10 --kind replay
node scripts/rule-eval/eval/rule-exec.mjs replay-input --rule <id> --run <新 runId> --replayer R1
node scripts/rule-eval/eval/rule-exec.mjs replay      --rule <id> --task T01 --run <新 runId> --replayer R1 --session-id R10 --items-file <file>
node scripts/rule-eval/eval/rule-exec.mjs slot-release --rule <id> --model <modelId> --session-id R10 --outcome ok
node scripts/rule-eval/eval/rule-exec.mjs slot-acquire --rule <id> --model <modelId> --session-id T10 --kind stability
node scripts/rule-eval/eval/rule-exec.mjs slot-acquire --rule <id> --model <modelId> --session-id T11 --kind stability
node scripts/rule-eval/eval/rule-exec.mjs slot-acquire --rule <id> --model <modelId> --session-id T12 --kind stability
node scripts/rule-eval/eval/rule-exec.mjs stability-prompt --rule <id> --task T01 --variant v1
node scripts/rule-eval/eval/rule-exec.mjs judge       --rule <id> --model <modelId> --task T01 --stability-file <3 变体 JSON：variant/verdict 各一，sessionId 分别填 T10/T11/T12>
node scripts/rule-eval/eval/rule-exec.mjs slot-release --rule <id> --model <modelId> --session-id T10 --outcome ok
node scripts/rule-eval/eval/rule-exec.mjs slot-release --rule <id> --model <modelId> --session-id T11 --outcome ok
node scripts/rule-eval/eval/rule-exec.mjs slot-release --rule <id> --model <modelId> --session-id T12 --outcome ok

# 理解度：只补失败题（受 3 次预算约束，超了判 failed；先占 understanding 槽或跑 prompt 打批次点）
node scripts/rule-eval/eval/rule-questions.mjs prompt --rule <id>
node scripts/rule-eval/eval/rule-exec.mjs slot-acquire --rule <id> --model <modelId> --session-id U10 --kind understanding
node scripts/rule-eval/eval/rule-run.mjs record --rule <id> --question C16 --answer '["I"]' --model <modelId> --context <ctx> --attempt-kind normal --session-id U10
node scripts/rule-eval/eval/rule-exec.mjs slot-release --rule <id> --model <modelId> --session-id U10 --outcome ok
node scripts/rule-eval/eval/rule-run.mjs judge  --rule <id> --question C16

# 收尾：读 manifest 生成报告，不重跑评测
node scripts/rule-eval/eval/rule-report.mjs --finish --rule <id> --model <modelId>
```

- 补跑不得复用该对象已用过的 `sessionId`（例如原执行用了 E1–E9，补跑从 E10 起；复述 / 稳定 / 理解度同理）。
- 仍必须全量：改规则正文、改 `FORMAT_SPEC` / 判分器、改任务口径——全局判据一变，所有项都可能翻转。
- 定点重跑写证据、计 attempt，不等于快速验证；理解度同题超过 3 份按 `failed` 处理（`scripts/rule-eval/eval/rule-run.mjs:149`）。

## 报告目录与命名

- 一次 `rule-eval` 测试 = 一个文件夹；不要用 `--out` 复用上一轮的目录。
- 四维报告：`<rule>/<版本>/<roundId>/rule-four-dim-report-<模型>.md`（legacy 平铺 `<stamp>-<rule>-four-dim/` 只识别不新建），**一文件夹多模型多份报告**；每份报告只呈现该模型的数据（token / 性能 / 判定均按模型过滤，互不串账）。主评测模型不再唯一——哪个模型数据完整就出哪份。
- 跨模型：产物直接放评测文件夹根——`cross-model.json`（唯一原始作答卷，按模型分节，同模型再 ingest 整节覆盖）+ `cross-model-report.md`；`rule-cross.mjs` 用 `--out <评测文件夹>`。
- 模型数 ≥3：`node scripts/rule-eval/eval/rule-report-index.mjs --dir <该文件夹>` 生成 `index.md`；不足 3 个跳过。
- 模型来源：只用 agent 当前能调用的模型（用户切换 IDE 模型作答）；**禁止本地模型（Ollama 等）**，一律走 `packet` 导出题面 → 模型作答 → `ingest` 收回；每轮至少换 1 个与上轮不同的模型（由用户切换 IDE 模型）。
- 跨模型只作题库审计：审计结果进 `cross-model-report.md`，不改主 manifest；其他模型要出四维报告，就走多模型评测（录 run → judge → report），不走审计轨道。

## 判定口径

- 整体 `overall == pass` 的唯一条件：所有「有数据的 (题, 模型)」都 `status == pass`；任一非 pass → fail；被清理置 null 的题视为未判定，不参与 fail 判定。
- **多模型圈定（spec 多模型 §4.1/§4.2）**：判定与统计的圈定单位是 `(specVersion, modelId)`——预算 3 份 = 每模型每 specVersion 3 份；`attemptNo` / attempt 按模型内递增；`judge` 不带 `--model` 时循环判定所有有 run 的模型，真多模型循环中单模型失败不中断其他模型、任一失败退出码 1；manifest 按模型分键（`questions.<qid>.models.<modelId>`），分数与计数挂 `manifest.models.<modelId>`。
- 执行度 = 通过项 / 应做项 × 100%（5 项：义务覆盖 / 事实为真 / 第三方可核查 / 稳定性 / 自证一致）；`na` 剔出分母、out-of-spec 整题剔出、一次通过门是前置门不进分数；门只认提交账：已落账的提交计入 attempt；**不落账类拒收**（`--elements` 包壳：缺必填、hasNumbers/numbersCommand 互斥、claimSubject/claimValue 不在锚或引文、applicability/target/anchor 含盘符）不落账、不计 attempt、无需 note；**落账类拒收**（`--answer` 与 precheck：形态、绝对路径、机器项、事实为真）落账并计 attempt、需 `--note`。
- 理解度 = 过叶数 / 适用叶数 × 100%；叶过 ⇔ 覆盖该叶的每道适用题都 pass；`out-of-spec` / `skipped` / 机制阻塞题不参与，未判定叶单列不混入分母。
- 报告顶部状态 = 理解度 + 执行度 + 两维 100% 放行线（含一次通过门）+ 语义可核前置门 + token 阈值内；**整轮或任一分段缺实测时长 → 状态 `INCOMPLETE`，不得 PASS**；执行性能未设阈值时标「未度量」；每份模型报告按该模型的数据单独判。
- 跨模型对照只做审计：用 agent 当前可调用的其他模型（`packet` / `ingest`，禁止本地模型）；每轮至少换 1 个与上轮不同的模型；不改主 manifest。
- 模型必填：所有 `record` 都带 `--model <modelId>`，modelId 取**你当前运行的模型名**（系统提示里的模型名）；不得省略、不得写 `unknown` / `auto`；脚本缺参直接 exit 2。
- 执行性能：`duration_ms` / `durationMs` 一律取自**槽位区间**（`slot-acquire` 到 `slot-release` 的 `(model, round, kind, session)` 计时文件，多区间取并集）；显式 `--started-at`+`--finished-at` > `--duration-ms` > 区间 > legacy 平铺 `timing/<key>.json`；四者皆无 exit 2，不再静默写 0。报告只统计当前 `specVersion`，全 0 判「未度量」。整轮时长由 `rule-report --init` 到 `--finish` 实测，`measure=wall-clock`。
- 独立性与预算：报告按 `run.json.strictIndependence` 分 strict / legacy（见「legacy 行为」）；预算门只拦 `--finish`，不拦 `record` / `replay` / `judge`；`BUDGET_*` 不改变报告的四维判定，只在顶部与「积分」行标注。
- `gate.status != pass` 时 `rule-run judge` 拒绝写 pass；零追问门没过就不算通过。
- `stability` 不一致，或 `attempt` 累计 3 次仍失败 → 不计 pass。
- **题型决定判据**：有唯一标准答案的才是默写题，才配逐字相等（如规则钉死「拒绝类主体必须写未授权不查」）；只要求语义成立的属理解题（如「引用含结论主体与关键值」），等价即对。拿逐字相等判理解题，会把语义都对的答案判成失败。
- **进逐字比较的字段，取值口径必须唯一**：`MATERIAL_FIELDS` 等会被 `Object.is` 逐字比较的字段，派发文本必须写到可判定（截取边界：路径取首段、命令锚取输出数字、定义行取冒号后主干短语），不能只给「最短关键串」这类宽泛范围；口径不唯一时，稳定性失败先归因题面缺陷，不算模型失败。
- `skipped` 题不进分母，也不写状态。

## 硬约束

1. **无签署 = 未评测**：`E_KEY_SIGN` 未清零时只能报「未评测」，不能写 PASS。
2. **无 runs = 未判定**：缺 `manifest.json` / `runs/` 时报告写「未判定」，不得用作者声明代替。
3. **覆盖率不是通过**：`rate 1` 只说明每个叶子有题，不说明答得对。
4. **改规则后必须重签**：正文、义务语义、行号任一变化 → 旧答案键作废，重判再签。
5. **不为分数改题**：题面歧义先修规则或题面，禁止调 cases 迁就模型。
6. **报告数据段只由脚本生成**：报告脚本填 `{{...}}`，AI 不手抄数字。
7. **题型与判据匹配**：理解题不得用逐字相等判一致；凡进逐字比较的字段，取值规则必须在派发文本里写到可判定——消除歧义，不是指定答案。

## 写 rule 的经验（评测侧）

- 规则一改，答案键先作废：语义漂移比行号漂移更常见。
- `gate.status = pass` 是作者声明；没有零追问实测就是未验证。
- 3 份作答必须来自独立上下文；同一上下文跑 3 次不算 3/3。
- 复述默认读整条规则；`--mode slim` 才用义务清单；清单生成失败自动回退整条规则。复述方仍不看自证（selfCheck），只看输入 + 执行答案；一致只证「表达可被独立读回」，不证规则本身正确。回退路径的复述仍计入复述一致性；报告须在观察项标注 fallback 的版本与时间。若要剔除，须先加 source 字段并固定分母。
- `grounding` 指到具体 `path:line`；行号随正文变，签名前重核。
- 压力题允许 `out-of-spec`；不要为「都能答」硬造义务。

## 资产与报告落点（项目提供）

下表相对路径都在项目配置目录下，不是技能目录；本仓示例见括号。

- 理解度：`<id>/understanding/{leaves,matrix,questions,manifest}.json` + `runs/<模型>/<runId>.json`
- 执行度：`<id>/execution/{tasks,manifest}.json` + `runs/<模型>/`（只放 accepted）+ `submissions/<模型>/<submissionId>.json`（版本只留在 `specVersion` 字段；完整提交账，rejected 也留痕；与 run 双向链）+ `replays/<模型>/<runId>/<replayerId>/attempt-<N>.json`（被拒也留痕；旧平铺 `replays/<模型>/<runId>-<replayerId>.json` 按 attempt 1 兼容读）
- 成本 / 回归：`<id>/eval/`、公共池 `evals/common/`、结果 `evals/results/`
- 报告：调用方指定（本仓：`docs/reports/evaluation/rule/<rule>/<版本>/<YYYYMMDDHHmmss>/`，`--finish` 自动生成版本级 `index.md`；四维报告带主模型名，跨模型与 `index.md` 同目录）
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
