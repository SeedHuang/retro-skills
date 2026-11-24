# rule-eval PRD 未完成项补齐：设计说明

> 状态：待评审｜创建：2026-11-24｜来源：`docs/prd/20261124141524-rule-eval-process-autonomy.md`（下称 PRD）
> 适用范围：`d:\Seed\retro-skills`，2026-11-24 当前 HEAD；只设计，不写实现。
> 回答目标：把 PRD 里「机器待修项与门」尚未落地的部分，定义成可直接排期的设计；明确哪些做、哪些不做、怎么验收。

## 1 背景与目标

上一轮已实现 S1–S5（4 槽账本、会话区间计时、sessionId 三份互异、积分预算门、报告独立性/分段），对应 PRD 的 R6/R7/R8 与 G3/G7/G8。按 PRD 逐条对照后，仍未落地的机器项是：

- **G0/G0.5 模型核对门**：状态探针不输出「当前模型是否已有完整数据」，SKILL 无「已收尾必须先问用户是否重跑」的分支（PRD P-A、§7 G0/G0.5）。
- **R1 `--reopen`**：已收尾轮没有机器重开路径，只能手工改指针（PRD P-D、R1）。
- **R5 生成器指纹**：`rule-hash.json` 只算规则正文 sha，生成链路源码变了机器发现不了（PRD §7 重跑决策表、R5）。
- **SLOW 与「段 ≤ 轮」**：没有整轮 ≥10 min 的标记门；分段时长没有按轮窗口钳制，报告已出现「段 107.8 min > 轮 54.1 min」只作观察（PRD P-C、§5.4.5、验收 4/8）。
- **R8 旧计时键迁移**：只有 legacy 读取回退，没有显式迁移命令（PRD R8）。
- **R3 技能文档**：G0、reopen、指纹、SLOW、迁移与新预算口径未写入 SKILL。
- **R4 重复打点告警**：派发命令已不再写打点，该告警失去输入；本设计宣布 R4 **作废**，不实现。

目标：让 PRD 的 G0/G0.5、R1、R5、SLOW/段≤轮、R8 迁移、R3 文档都有机器可观察的落点，并与现有 S1–S5 共存；不改变判分口径、答案键与五项执行度定义。

## 2 范围与非目标

### 2.1 范围内

| 编号 | 内容 | 类型 |
|---|---|---|
| S-G0 | `rule-eval-status --current-model <id>` 输出 `modelGate` 与 `ask-user` next | 代码 + SKILL |
| S-REOPEN | `rule-report --reopen`：已收尾轮机器重开，旧目录保留，偏差留痕 | 代码 + SKILL |
| S-FINGERPRINT | `rule-hash.json` 增加 `generatorSha256`；init 写入、finish/`--if-rule-changed` 复核 | 代码 + SKILL |
| S-SLOW | 整轮时长门与「段 ≤ 轮」钳制；`SLOW` 标记；状态不得静默 PASS | 代码 + 报告 + SKILL |
| S-MIGRATE | `rule-exec migrate-timing`：旧平铺计时键 → 带 `model/round/kind/session` 的新路径 | 代码 + SKILL |
| S-BUDGET | 预算默认 50；`--no-budget` 关闭；零用量不再阻断 finish | 代码 + SKILL |
| S-DOC | 上述命令、门、退出码、legacy 行为写入 SKILL | 文档 |

### 2.2 非目标

> **2026-11-24 执行期修订**：下列原非目标 1 / 2 / 3 经用户确认纳入本轮——R4 重复打点告警（Task 9：`stampStart` stderr 告警 + `--finish` 报告观察项）、5.4.4 三门（Task 10：`session-timeout` 偏差 + 同对象第 3 次占槽 exit 2 `REDISPATCH_LIMIT` + 占槽前查预算 `BUDGET_EXCEEDED`）、验收 11（Task 11：`rule-exec verify-scheduling` 机检 + `--queued` 字段 + 同一作业清单连跑两次单测）。口径详见 plan 文末「范围增补」。

1. **5.4.4 超时 / 重派上限 / 预算联动**：仍是编排协议，不做机器约束（PRD 未列机器项）。
2. **验收 11「同一作业清单连跑两次」**：没有调度器，不做可复现性机器证明。
3. **R4 重复打点告警**：派发命令已不写打点，输入不存在；宣布作废，不实现（见 §10 假设 A6）。
4. **R6/R7/R8 已实现部分**：sessionId 三份互异、预算金额校验、计时键带 model/round 不回退；本设计只补预算默认值与迁移命令。
5. **判分口径、答案键、五项执行度定义、跨模型审计**：不动。
6. **`--reopen` 不重置 attempt**：要重置一次通过门只能升 specVersion 或 `rule-clean --model`；本设计不把 reopen 当「清零」。

## 3 术语

- **modelGate（模型核对门）**：把「编排方当前模型 M」与「该 rule 探针输出的 models 清单」对账，得出四值之一：`new-model` / `complete-active` / `complete-finished` / `unknown`。
- **完整模型**：该模型在探针里 `understanding=complete` 且 `execution=complete`。
- **reopen（重开）**：为一个已收尾轮新建报告目录并重置活动指针，旧轮目录逐字保留；不等于升 specVersion，也不清 runs/submissions。
- **generatorSha256**：对生成链路固定输入文件的内容哈希，用于发现「正文没变但生成逻辑变了」。
- **roundPeak**：本轮窗口内的并发峰值；由 `scheduling.json.events` 在该轮时间窗内重算，缺失时回退累计 `peak`。
- **SLOW**：4 并发下整轮 ≥10 min（或 3 并发下 ≥13 min）的时长门标记；命中时报告不得 PASS。
- **段 ≤ 轮**：每个分段时长（该 kind 会话区间并集）必须 ≤ 整轮墙钟。

## 4 输入与输出

### 4.1 命令契约

| 命令 | 新增参数 | 行为 | 退出码 |
|---|---|---|---|
| `rule-eval-status`（现有） | `--current-model <id>`（可选） | 每条 rule 输出 `modelGate`；`complete-finished` 时 `next` 追加 `ask-user:` 行 | 0；参数错误 2 |
| `rule-report --reopen` | `--rule` `--model` [`--spec-version`] [`--budget <n>`\|`--no-budget`] | 仅当指针存在、`finishedAt` 非空、未放弃：新建报告目录、写 `run.json`、重置指针、写偏差 `reopen`；旧目录不动 | 0；前置错误 2 |
| `rule-report --finish` | `--budget <n>`（可选覆盖本轮上限） | 现有门 + 生成器指纹门 + 时长门；预算默认 50 | 0（报告成功生成，含 FAIL/INCOMPLETE）；前置/预算/指纹错误 2 |
| `rule-report --init` | `--no-budget` | 默认写 `budget.json`（limit=50）；`--budget n` 覆盖；`--no-budget` 不写 | 0；参数错误 2 |
| `rule-report --if-rule-changed`（rule-clean） | 无 | 同时比对正文 sha 与 `generatorSha256`；任一不一致即清理 | 0；参数错误 2 |
| `rule-exec migrate-timing` | `--rule` `--model` [`--round <roundId>`] [`--dry-run`] [`--root`] | 旧平铺 `timing/<key>.json` 复制到新路径；幂等；逐文件偏差 | 0；参数/轮次缺失 2；坏文件 1 |

### 4.2 数据形态

- `rule-hash.json`（现有）新增：
  ```json
  { "rule": "<id>", "rulesPath": "rules/<id>.md", "sha256": "<正文 sha>",
    "generatorSha256": "<64 hex>", "evaluatedAt": "<ISO>" }
  ```
  `generatorSha256` 的规范算法：对 §4.3 清单按**相对路径升序**，逐项取 `sha256(文件字节)`，拼成 `"<rel>\n<sha>\n"` 的 UTF-8 文本，再对整串取 `sha256`。文件按 `--root` 解析（生产环境 `--root` = 仓库根）；任一文件缺失 → 该次计算失败，exit 2。
- `run.json`（reopen 新轮）完整键集：`{rule, model, specVersion, startedAt, strictIndependence:true, reopenedFrom:"<旧 reportDir 相对路径>"}`；`finishedAt` 收尾时才写。
- `budget.json`：默认 `{limit:50, spent:0, warnedAt:null, entries:[]}`；`--no-budget` 时文件不存在。
- `deviations.json`：统一写 `<rule>/execution/deviations.json`（规则级）；新增 kind：`reopen`、`timing-migrated`、`timing-migrate-failed`、`marker-rebuilt`。
- 报告固定文本（可机检）：
  - SLOW：`状态：INCOMPLETE（SLOW）`
  - 段越界：`timing-inconsistent`
  - 段钳制观察项：`clamped`
  - 旧标记指纹：`generator-fingerprint: legacy`
  - 预算零用量：`未登记用量`
  - 3 并发标签：`3 并发，10–13 min`（允许 `-` 或 `–`）

### 4.3 生成器指纹输入清单（单一来源）

按 PRD §7 指定的三类，固定为：

1. `tools/docgen/builders/cli.mjs`
2. `scripts/rule-questions.mjs`
3. `scripts/rule-baseline.mjs`

清单以常量数组放在 `scripts/lib/generator-fingerprint.mjs`；文件按 `--root` 解析（生产 `--root` = 仓库根），文件缺失 → 该次指纹计算失败（exit 2），不得静默跳过。测试夹具需提供 `fullFixtureWithGenerator()` 复制这三个文件。

## 5 状态与转移

### 5.1 G0 判定

| modelGate | 判定条件 | next 追加 |
|---|---|---|
| `new-model` | 探针 models 不含 M，或 M 理解度/执行度任一非 complete | `node scripts/rule-report.mjs --init --rule <id> --model <M>`（若存在活动轮则先 finish/abandon） |
| `complete-active` | M 完整且指针未收尾、未放弃 | `node scripts/rule-report.mjs --finish --rule <id> --model <M>` |
| `complete-finished` | M 完整且指针已收尾 | `ask-user: 是否重跑该模型完整四维评估？（拒绝=重生成报告；同意=按 hash/指纹分流）` |
| `unknown` | 探针 state 为 `authored-*` / `locked-*` / `unknown`；或模型数据完整但无活动指针 / 指针已放弃（无法确定轮次状态） | 沿用现有 `next`，并追加 `ask-user: 先确认 authored/locked 状态`（无指针/已放弃时文案改为 `ask-user: 先 --init 开新轮`） |

- `--current-model` 合法值：`^[A-Za-z0-9._-]{1,64}$`；不做 trim；空串/含空格/超长 → exit 2 `bad_arg`。
- `--json` 输出：每条 rule 增加 `modelGate` 字段（`rules[i].modelGate`）；人类输出每条 rule 恰一行 `modelGate: <值>`。
- `--current-model` 缺省时不输出 `modelGate`，行为与现在完全一致。
- `--rules a,b` 时每个 rule 各输出一行 `modelGate`。

### 5.2 reopen 转移

| 当前态 | 事件 | 动作 | 次态 |
|---|---|---|---|
| 已收尾（finishedAt 非空、未放弃） | `--reopen --model M` | 新建目录 + 新 `startedAt` + 指针重置；写 `reopenedFrom` 与偏差 | 活动轮 |
| 活动轮 | `--reopen` | 拒绝 | 活动轮 |
| 已放弃 / 无指针 | `--reopen` | 拒绝 | 不变 |
| 已收尾 | `--reopen` 且同轮已有活动轮 | 拒绝（指针非 finishedAt） | 不变 |

### 5.3 时长与 SLOW

- **roundMs 唯一来源**：优先 `run.json.durationMs`；缺失时用 `finishedAt - startedAt`；两者都没有（legacy 未收尾）→ 不判 SLOW、不做段越界判定。
- **roundPeak 算法**：读 `execution/scheduling.json.events`，只取 `at ∈ [roundStart, roundEnd]` 的事件，按 `at` 升序；同一时刻先处理 `release`/`stale-release` 再处理 `acquire`；`acquire` +1、`release`/`stale-release` -1，记录最大值；未配对的 release 忽略、`at` 缺失或非法 → 整体回退累计 `peak`。回退时报告写 `peak（累计）`。
- 分段区间先按轮窗口钳制：`start' = max(start, roundStartedAt)`，`end' = min(end, roundFinishedAt ?? now)`；负数/零时长丢弃；有钳制时报告写 `clamped` 观察项。
- 任一分段 `ms > roundMs`（钳制后仍越界，容差 0）→ `timing-inconsistent`，状态 `INCOMPLETE`。
- SLOW 判定：
  - `roundPeak >= 4` 或无法计算：`roundMs >= 600000` → SLOW；
  - `roundPeak == 3`：`roundMs >= 780000` → SLOW；`roundMs` 已知且 `< 780000` → **一律**写「3 并发，10–13 min」（不要求 ≥600000），不标 SLOW；
  - `roundPeak <= 2`：按 3 并发口径处理（同一标签，更保守）。
- SLOW 命中：报告顶部 `状态：INCOMPLETE（SLOW）`；`--finish` 仍 exit 0；**单独重生成**（不带 `--init/--finish/--reopen/--abandon`）按报告状态返回：PASS=0，FAIL/INCOMPLETE（含 SLOW、timing-inconsistent、独立性未证明）=1。

### 5.4 预算

- 新轮（`--init` / `--reopen`）未给 `--budget` 时默认 `limit=50`；`--no-budget` 不建 `budget.json`；`--budget` 与 `--no-budget` 同给 → exit 2，零落盘。
- `--finish --budget n`：若给了，覆盖本轮 `budget.json.limit`（写盘留痕）后再过门；若本轮是 `--no-budget`（无 `budget.json`），`--finish --budget` → exit 2「本轮未启用预算」，不得在收尾时补开。
- 零用量（`entries` 为空）不再阻断 finish；报告写「未登记用量」观察项。
- `spent >= limit` 仍 `BUDGET_EXCEEDED` exit 2；90% 首次告警不变。

### 5.5 reopen 与标记

- `--reopen` 时若 `execution/rule-hash.json` 缺失：用**当前正文 sha + 当前 generatorSha256** 重建标记，并写偏差 `marker-rebuilt`；不阻断重开。
- `--reopen` **开轮前必须做指纹前置校验**：marker 存在时，`sha256` 与 `generatorSha256` 都必须等于当前值；任一不一致 → exit 2，提示 `rule-clean --if-rule-changed --yes` → `npm run rules:apply -- <id>` → 重签答案键 → 再 `--reopen`。不得先把整轮跑完再在 `--finish` 拦。
- `--reopen` 不自动清理、不自动 `rules:apply`；清理动作由编排方按 §5.6 执行，reopen 只负责校验与开轮。
- `--reopen` 不重置 attempt；要清零走升 specVersion 或 `rule-clean --model`。
- `--reopen --spec-version <v>`：同时写新 `run.json.specVersion` 与 `eval-run.json.specVersion`；未给时沿用旧轮指针的 `specVersion`，两处必须一致。
- reopen 偏差字段：`{kind:'reopen', from:'<旧 reportDir>', to:'<新 reportDir>', at:'<ISO>'}`，写 `<rule>/execution/deviations.json`。

### 5.6 G0.5 同意重跑的分流（编排协议，机器门在 reopen）

`modelGate=complete-finished` 时先问用户；用户**拒绝** → 只重生成报告结束；用户**同意** → 按下面顺序：

1. 比对当前规则正文 `sha256` 与 `generatorSha256`。
2. **任一变化**：`rule-clean --if-rule-changed`（先预演，再 `--yes`）→ `npm run rules:apply -- <rule>` → 重签答案键 → `--reopen`（reopen 的指纹前置校验此时通过）。
3. **都没变**：可选 `rule-clean --model <M>` 清旧账防 attempt 污染 → `--reopen`。
4. 若用户跳过第 2 步直接 `--reopen`，机器 exit 2 并给出第 2 步命令；不得放行。

## 6 失败面与边界

| 场景 | 期望 |
|---|---|
| `--current-model` 空串 / 非法字符 | exit 2，`bad_arg` |
| 探针状态 `unknown` 但给了 `--current-model` | `modelGate=unknown`，不猜 |
| `--reopen` 与 `--init/--finish/--abandon` 同给 | exit 2，互斥 |
| `--reopen` 无 `--model` | exit 2 |
| `--reopen` 时 `rule-hash.json` 缺失 | 重开成功；用当前正文 sha + 当前指纹重建 marker，偏差记 `marker-rebuilt`；finish 按新 marker 校验 |
| `--reopen` 时正文/生成器已变（marker 存在且指纹不一致） | exit 2，提示 `rule-clean --if-rule-changed --yes` → `rules:apply` → 重签 → 再 reopen；指针与报告目录不变 |
| `--reopen` 时用户跳过清理直接重开 | 同上，机器门拒绝；不得先跑完整轮再在 finish 拦 |
| 3 并发且整轮 <10 min | 报告**仍**写「3 并发，10–13 min」，不标 SLOW |
| `--no-budget` 与 `--budget` 同给 | exit 2，零落盘 |
| `--finish --budget` 但本轮 `--no-budget` | exit 2「本轮未启用预算」，不补建 budget.json |
| finish 时 `generatorSha256` 不一致 | exit 2「生成逻辑已变：--abandon 后 rules:apply + 重签」 |
| finish 时 marker 无 `generatorSha256`（旧标记） | 不阻断；报告/偏差记 `generator-fingerprint: legacy` |
| `migrate-timing` 轮次缺失 | exit 2，提示给 `--round` |
| `migrate-timing` 坏 JSON | 该项记 `timing-migrate-failed`，其余继续；有失败 exit 1 |
| `migrate-timing` 无 `meta.kind` / 未知 kind | 该项失败并写明 `缺 kind` / `未知 kind`；其余继续；exit 1 |
| `migrate-timing` 目标已有同一 `startedAt` | 跳过（幂等），计入 skipped |
| `migrate-timing` session 名 | 优先 `meta.sessionId`；缺失用 `legacy-<源文件名去 .json>`；经 `timing.safe` 归一 |
| 计时区间跨轮（start < 轮开始） | 钳制到轮开始；报告标 `clamped` 观察项 |
| 钳制后仍段 > 轮 | `timing-inconsistent` + INCOMPLETE |
| SLOW 与 FAIL 同时出现 | 状态 `INCOMPLETE（SLOW）`，报告保留 FAIL 明细 |
| 预算默认 50 但用户没登记积分 | finish 放行，报告「未登记用量」 |
| `--no-budget` 轮 | 不建 budget.json，finish 不过预算门，报告「未设预算」 |
| 旧轮（无 generatorSha256、无 budget.json） | 行为不变：finish 放行，报告标 legacy |

## 7 可观察的验收判据

| AC | 判据 | 观察点 |
|---|---|---|
| AC1 | `rule-eval-status --rule <id> --current-model <M>` 输出 `modelGate: <四值之一>`；退出码 0 | stdout / `--json` |
| AC2 | `complete-finished` 时 stdout 含 `ask-user:` 行；`new-model` 时 `next` 含 `--init` | stdout |
| AC3 | 已收尾轮 `--reopen` 后：新目录出现、指针 `finishedAt=null`、旧目录文件数不变、`deviations.json` 含 `reopen`；活动轮再 `--reopen` exit 2；缺 marker 时重建并记 `marker-rebuilt`；正文/指纹变时 exit 2 并提示 clean/apply/重签 | 目录/指针/偏差/标记/stdout |
| AC4 | 新轮 `rule-hash.json` 含 64 位 `generatorSha256`（按 §4.2 算法可复算）；改动清单任一文件后 `--finish` exit 2 且含「生成逻辑已变」；`--if-rule-changed` 预演输出「生成器指纹已变」；旧标记无字段时报告含 `generator-fingerprint: legacy` | 标记文件/退出码/stdout/报告 |
| AC5 | 4 并发 10 min → 报告 `状态：INCOMPLETE（SLOW）`；3 并发 9/12 min → 均含「3 并发，10–13 min」且不含 SLOW；3 并发 14 min → SLOW；events 缺 `at` 回退累计 peak | 报告顶部 + 耗时行 |
| AC6 | 构造「区间起点早于轮开始 / 终点晚于轮结束」夹具，报告含 `clamped` 且四段均 ≤ `run.json.durationMs`；钳制后仍越界 → `timing-inconsistent` + INCOMPLETE | 报告 §5 行 |
| AC7 | 旧平铺 `timing/T01-E1.json` 迁移后：新路径文件存在、旧文件保留、二次迁移 `migrated=0`、报告能读到该段；无 kind / 坏 JSON → exit 1 并点名 | 文件 + 报告 + 退出码 |
| AC8 | 新轮不带参数 → `budget.json.limit=50`；零用量 `--finish` exit 0 且报告含「未登记用量」；`spent=50` → exit 2 `BUDGET_EXCEEDED`；`--no-budget` → 无 `budget.json`；`--no-budget` + `--budget` 同给 → exit 2 | 文件/退出码/报告 |
| AC9 | SKILL 含 G0 表、reopen、指纹、SLOW、migrate、预算默认；不再出现「派发命令写开始时间」 | SKILL 文本 |
| AC10 | 旧轮（无指纹、无 budget.json）`--finish` 行为与现在一致：exit 0，报告不因新门失败 | 退出码 + 报告 |
| AC11 | 单独重生成退出码：PASS=0，FAIL/INCOMPLETE（含 SLOW、timing-inconsistent、独立性未证明）=1 | 退出码 |
| AC12 | `--current-model` 缺省时输出与现在逐字一致（无 `modelGate`） | stdout / `--json` |
| AC13 | G0.5 同意重跑：正文/指纹变 → 直接 `--reopen` exit 2，**stderr** 含 `rule-clean --if-rule-changed`、`rules:apply`、重签；按提示清理后 reopen 成功；都没变 → 直接 reopen 成功 | 退出码/stderr/目录 |

## 8 依据锚

- PRD 问题清单与目标：`docs/prd/20261124141524-rule-eval-process-autonomy.md:8-15`、`:27-33`。
- PRD 流程总图（G0/G0.5/reopen/指纹/SLOW）：`docs/prd/20261124141524-rule-eval-process-autonomy.md:43-102`。
- PRD 门与判据汇总：`docs/prd/20261124141524-rule-eval-process-autonomy.md:226-254`。
- PRD 机器待修项 R1–R8：`docs/prd/20261124141524-rule-eval-process-autonomy.md:255-262`。
- PRD 验收 1–11：`docs/prd/20261124141524-rule-eval-process-autonomy.md:265-275`。
- 探针现状（无 current-model 入参）：`scripts/rule-eval-status.mjs:21-53`；输出模型行 `:74-90`。
- init/finish/abandon/budget 现状：`scripts/rule-report.mjs:981`、`:1337`、`:1037`、`:1094`。
- resolveReportDir 现状：`scripts/rule-report.mjs:974`。
- 分段与状态门现状：`scripts/rule-report.mjs:1226`、`:1127`。
- 计时段落轮窗口缺失：`scripts/rule-report.mjs:1226-1260`。
- 标记与 `--if-rule-changed`：`scripts/rule-clean.mjs:109`、`:144-166`。
- 生成链路命令：`scripts/rules-apply.mjs:5-9`；基线脚本 `scripts/rule-baseline.mjs:1`。
- 旧平铺计时读取：`scripts/lib/timing.mjs:12`；槽位计时写入：`skills/rule-eval/SKILL.md:126`。
- SKILL 第 0 步只有 state 分支：`skills/rule-eval/SKILL.md:47-53`。
- 上一轮 plan 排除 R1/R2/R5：`docs/superpowers/plans/2026-11-24-rule-eval-session-orchestration.md:22`。
- 段 > 轮实例：`docs/reports/evaluation/rule/20261124125847-evidence-before-conclusion-four-dim/rule-four-dim-report-GLM-5.3-Flash.md:241`。

## 9 依赖与风险

| 依赖/风险 | 说明 | 缓解 |
|---|---|---|
| `scheduling.json.events` 无 round 维度 | roundPeak 需按事件时间窗重算；旧账本事件可能缺 `at` | 缺事件时回退累计 `peak`，报告注明「累计峰值」 |
| 生成器指纹误伤 | 清单文件小改（注释）也会触发清理 | 指纹只覆盖三个入口文件；`--finish` 失败时给明确下一步；提供 `--adopt-generator`（待定，见假设 A7） |
| 现有测试夹具无生成器文件 | `fullFixture()` 不复制三个清单文件，新 `--init` 会 exit 2 | 测试统一改用 `fullFixtureWithGenerator()`；plan 里单列夹具迁移任务 |
| reopen 与 attempt | reopen 不重置 attempt，用户以为「重开就清零」 | SKILL 明写；要清零用 specVersion 或 `rule-clean --model` |
| 预算默认 50 | 现有无预算轮的行为改变；测试需更新 | 旧轮（无 budget.json）不受影响；新轮首跑会建 budget.json |
| 段钳制掩盖真问题 | 钳制后段≤轮，但可能掩盖打点错误 | 同时输出「clamped」观察项与原始值 |
| 迁移重复计时 | 源与目标同时被读取 | 迁移只复制不清源；报告读新路径优先；SKILL 要求迁移后人工确认再删旧键 |
| 探针模型名来源 | 脚本无法知道编排方当前模型 | 由编排方从系统提示传入 `--current-model`；不传则不出门 |

## 10 显式假设

- A1：生成器指纹输入就是 §4.3 三个文件；若实际渲染链路还有共享模块，后续以常量清单扩展，不在本设计临时加。
- A2：`--current-model` 的值由编排方从系统提示取；脚本不探测。
- A3：reopen 使用同一 specVersion，不重置 attempt；「清零」由升版或 `rule-clean --model` 承担。
- A4：roundPeak 优先按 events 时间窗计算；同刻先 release 后 acquire；events 缺失/无 `at` 时回退累计 `peak`，并按 4 并发口径判 SLOW。
- A5：SLOW 阈值固定为 10 min（≥4 并发）/13 min（≤3 并发）；其他并发值按 4 并发处理。
- A6：R4「重复打点告警」作废——`exec-prompt` / `replay-input` / `stability-prompt` 已不写打点（上一轮实现），需要的是「重复 slot-acquire」告警，而它已由 `SESSION_ACTIVE` 覆盖。
- A7：生成器指纹不一致时**不自动清理**；只拒绝 finish 并给出 `--abandon` → `rules:apply` → 重签 → `--init` 的步骤。是否提供 `--adopt-generator` 留待用户裁决，不纳入本设计。
- A8：`migrate-timing` 默认复制不删除；`--dry-run` 只打印计划。
- A9：预算默认 50 只作用于新轮/重开轮；旧轮没有 `budget.json` 时仍视为「未设预算」。
- A10：报告状态字符串保持现有 `PASS / FAIL / INCOMPLETE` 三值；SLOW 以 `INCOMPLETE（SLOW）` 表达，不新增第四种状态。
- A11：roundMs 以 `run.json.durationMs` 为唯一准值；`finishedAt-startedAt` 只在该字段缺失时回退。
- A12：reopen 缺 marker 时重建标记属「修复前置数据」，不算变更正文；重建值用当前正文与当前指纹，偏差留痕。
- A13：reopen 的指纹前置校验只拦「marker 存在且不一致」；marker 缺失按重建处理，不拦。

---

全过、无问题（本轮无未解决项；P2 见审计表，均记录不阻塞）。
