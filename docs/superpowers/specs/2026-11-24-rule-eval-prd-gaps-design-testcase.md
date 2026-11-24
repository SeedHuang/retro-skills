# rule-eval PRD 未完成项补齐：测试设计（testcase）

> 对象：`docs/superpowers/specs/2026-11-24-rule-eval-prd-gaps-design.md`（下称 spec）。
> 适用范围：`d:/Seed/retro-skills`，2026-11-24 HEAD（S1–S5 已实现；本文件只做测试设计，不改代码、不跑实现、不 commit）。
> 回答目标：spec 的 AC1–AC10 与 §6 失败面，是否都有可执行、可机检（退出码 / 文件字段 / 报告文本）的测试用例？

## 0 本轮边界声明

- 越界处置动作：0。未修改 spec、未改业务代码、未跑任何命令、未 commit；写入仅限本文件。
- 本席不裁决 spec 内部矛盾；发现的歧义与不可测点全部进入 §8「给开发的建议」，不代改 spec。
- 未引入其它评审席。

## 1 术语（中文解释）

| 术语 | 中文解释 |
|---|---|
| modelGate（模型核对门） | 把「编排方当前模型」与该 rule 探针里的模型清单对账，得到 new-model / complete-active / complete-finished / unknown 四值之一。 |
| 完整模型 | 探针里该模型同时满足 understanding=complete 与 execution=complete。 |
| reopen（重开） | 给已收尾轮新建报告目录并重置活动指针；旧目录保留，不清 runs/submissions，也不重算 attempt。 |
| generatorSha256（生成器指纹） | 对生成链路固定输入文件（§4.3 三个文件）的内容哈希，用来发现「正文没变但生成逻辑变了」。 |
| roundPeak（本轮并发峰值） | 只用本轮时间窗内的 scheduling.json.events 重算出的并发峰值；events 缺失或无 at 时回退累计 peak。 |
| SLOW（慢轮标记） | 整轮墙钟超阈值的标记：4 并发下 ≥10 min，3 并发下 ≥13 min；命中时报告不得 PASS。 |
| 段 ≤ 轮 | 每个分段时长（该 kind 的会话区间并集）必须不大于整轮墙钟；超出即数据不一致。 |
| 钳制（clamp） | 把分段区间先裁到本轮窗口内：起点不早于轮开始，终点不晚于轮结束，负/零时长丢弃。 |
| legacy（旧轮） | 没有 `strictIndependence`、没有 `generatorSha256`、没有 `budget.json` 的历史轮；新门一律放行并在报告标注。 |
| 幂等（idempotent） | 同一输入重复执行不产生额外副作用；本设计里指二次 reopen/init/迁移不重复建目录、不重复计数。 |
| 夹具（fixture） | 测试前构造的临时仓库根与数据文件，供 CLI 在 `--root` 下运行。 |
| 正例 / 负例 / 边界 | 正例验证主路径；负例验证拒绝与退出码；边界验证阈值两侧与临界值。 |

## 2 夹具与命令基线

### 2.1 复用的现有 helper（不重写）

| 名称 | 来源 | 用途 |
|---|---|---|
| `fullFixture()` | `scripts/rule-report.test.mjs:741` | 复制真实 rule 证据到临时根，去掉活动轮与计时；由 plan Task 1 扩展为同时复制三个生成器文件。 |
| `runReport(root, ...args)` | `scripts/rule-report.test.mjs:755` | spawn `scripts/rule-report.mjs --rule <REAL_RULE> --root <root> ...`。 |
| `pointerOf(root)` | `scripts/rule-report.test.mjs:757` | 读 `execution/eval-run.json`。 |
| `ageRound(root, ms)` | `scripts/rule-report.test.mjs:759` | 只前移指针 `startedAt`；本设计另加 `ageRoundBoth`。 |
| `reportFile(root, model)` | `scripts/rule-report.test.mjs:1137` | 报告路径 `<root>/<pointer.reportDir>/rule-four-dim-report-<model>.md`。 |
| `seedFourSegments(root)` | `scripts/rule-report.test.mjs:888` | 写四段平铺计时，供 legacy 用例。 |
| `readJsonAt(p)` | `scripts/rule-report.test.mjs:756` | 去 BOM 读 JSON。 |
| `makeRoot()` / `seedEvidence()` | `scripts/rule-eval-status.test.mjs:17` / `:31` | 复制真实配置、造模型证据。 |
| `tempExec()` / `seedRuns()` | `scripts/rule-exec.test.mjs:104` / `:147` | 造 `demo` 执行度目录与 run。 |
| `slotCliRoot()` | `scripts/rule-exec.test.mjs:2112` | 造带活动轮指针的最小根。 |
| `readDeviations(execDir)` | `scripts/lib/deviations.mjs:5` | 读偏差账本。 |
| `seedRoundSegments(root, roundId)` | `scripts/rule-report.test.mjs:1342` | 写四段已闭合的新路径区间（互异 session），供 AC11 的 PASS/INCOMPLETE 夹具。 |

### 2.2 需新增/扩展的夹具 helper（分布到现有测试文件）

| helper | 构造方式 |
|---|---|
| `fullFixture()`（plan Task 1 扩展） | 在现有 `fullFixture()` 基础上追加复制 `tools/docgen/builders/cli.mjs`、`scripts/rule-questions.mjs`、`scripts/rule-baseline.mjs`；不再另建包装函数。 |
| `ageRoundBoth(root, ms)` | 同时把 `execution/eval-run.json.startedAt` 与 `<reportDir>/run.json.startedAt` 前移 `ms`，保证分段窗口与整轮窗口一致。 |
| `startFixedRound(root, base)` | 调用库函数 `initRun({ root, rule: REAL_RULE, model: REAL_MODEL, specVersion: 'v14', now: base })`，得到精确 `startedAt`。 |
| `finishAt(root, at)` | 调用库函数 `finishRun({ root, rule: REAL_RULE, model: REAL_MODEL, now: at })`，得到精确 `durationMs`。 |
| `writeSched(root, { peak, events })` | 写 `execution/scheduling.json`，形状 `{limit:4, active:[], peak, events}`；事件字段 `sessionId/modelId/kind/action/at`。 |
| `writeInterval(root, { model, round, kind, session, start, end, open })` | 写新路径计时：understanding 落 `understanding/timing/<model>/<round>/<kind>/<session>.json`，其余落 `execution/timing/...`，内容 `{modelId,roundId,kind,sessionId,intervals:[{startedAt,endedAt?}]}`。 |
| `statusRoot({ model, finished, pointer, dropQuestions, lock })` | `makeRoot()` 后按真实 questions（16 题）/tasks（3 任务）循环合成两份 byModel manifest、每模型 3 份 run、3 次复述与 3 个 stability verdict，并写 `execution/eval-run.json`；`dropQuestions` 删题造 authored-missing；`lock='live'` 写 `tmp/rule-eval-locks/demo.lock`（pid=process.pid）；`pointer='none'` 不写指针、`pointer='abandoned'` 写 `abandoned:true`。 |
| `twoRuleStatusRoot(model)` | 同一根下给 `a`、`b` 各复制一套配置与模型证据，供 `--rules a,b`。 |
| `legacyRound()` | `fullFixture()` 后手写不带 `strictIndependence` 的 `run.json`、删 `budget.json`、删标记里的 `generatorSha256`。 |
| `passFixture()` | 在 `fullFixture()` 上按真实 questions（16 题）/tasks（3 任务）合成两份全 pass manifest（每模型每题 3 run、每份 run 3 复述、3 个 stability verdict、`firstPass:true`），写一份不带 `strictIndependence` 的 `run.json`（startedAt=now-60s、finishedAt=now），并 `seedRoundSegments` 四个已闭合区间；用于 AC11 的 PASS=0。 |
| `strictPassFixture()` | `passFixture()` 基础上把 `run.json.strictIndependence` 改为 `true`，且不写复述 session 证据；用于 AC11 的 INCOMPLETE=1。 |
| `resignAnswers(root, rule)` | 重写 `<rule>/eval/answers.json`（保留内容、刷新签名/时间戳），模拟「重签答案键」；用于 AC13 的恢复路径。 |

### 2.3 执行方式与用例分布

用例分布：`scripts/rule-eval-status.test.mjs`（AC1/AC2/AC12）、`scripts/rule-clean.test.mjs`（AC4 的 `--if-rule-changed`、AC13 的恢复路径）、`scripts/rule-report.test.mjs`（AC3/AC5/AC6/AC8/AC10/AC11/AC13）、`scripts/rule-exec.test.mjs`（AC7）；指纹算法单测 `scripts/lib/generator-fingerprint.test.mjs`。
单个用例：`node --test scripts/<对应文件>.test.mjs --test-name-pattern "TC-G0-01"`。
整批：`node --test scripts/rule-eval-status.test.mjs scripts/rule-clean.test.mjs scripts/rule-report.test.mjs scripts/rule-exec.test.mjs scripts/lib/generator-fingerprint.test.mjs`。
每条用例在对应测试文件中以 `test('TC-xxx ...')` 命名；表中「同 TC-xxx」表示复用该用例的命令入口、只替换参数。
命令的 `--rule` / `--model` 必须与前置夹具一致：`fullFixture()`（含 `legacyRound()` / `passFixture()` / `strictPassFixture()` / `startFixedRound()`）→ `--rule evidence-before-conclusion`、`--model DeepSeek-V4.1-Flash`；`tempExec()` / `makeRoot()`（demo）→ `--rule demo`、`--model M1`。
`runReport(root, ...)` 固定注入 `--rule evidence-before-conclusion`；凡直接写 CLI 的命令按上一句取 rule/model。
所有 `rule-report` 命令（`--init` / `--finish` / `--reopen` / `--abandon` / `--add-credits`）均带 `--model`，不省略。故意不一致的负例只有三处：TC-RO-05 缺 `--model`、TC-G0-12 用不存在的 `--rule no-such`、TC-MIG-06 用不存在的 `--rule nope`；其余命令一律与夹具一致。
不设计任何真实模型调用；模型结论全部由夹具的 manifest/run 合成。

### 2.4 数字取数命令（shell 未执行；已用等价 Grep 工具复核，命中数与下列期望一致）

```
rg -c '^\| TC-[A-Z0-9-]+ \|' docs/superpowers/specs/2026-11-24-rule-eval-prd-gaps-design-testcase.md   # 期望 98
rg -c '^\| TC-[A-Z0-9-]+ \| 正 \|' docs/superpowers/specs/2026-11-24-rule-eval-prd-gaps-design-testcase.md   # 期望 39
rg -c '^\| TC-[A-Z0-9-]+ \| 负 \|' docs/superpowers/specs/2026-11-24-rule-eval-prd-gaps-design-testcase.md   # 期望 27
rg -c '^\| TC-[A-Z0-9-]+ \| 边界 \|' docs/superpowers/specs/2026-11-24-rule-eval-prd-gaps-design-testcase.md   # 期望 32
rg -c '^\| A-[0-9]{2} \|' docs/superpowers/specs/2026-11-24-rule-eval-prd-gaps-design-testcase.md   # 期望 27
rg -c '^\| D[0-9]{2} \|' docs/superpowers/specs/2026-11-24-rule-eval-prd-gaps-design-testcase.md   # 期望 16
```

## 3 覆盖表（AC → 用例）

| AC | 判据摘要（spec） | 用例 | 正 | 负 | 边界 |
|---|---|---|---|---|---|
| AC1 | 四值 modelGate，exit 0；无指针/已放弃 → unknown（spec:177） | TC-G0-01..08、10..13、17、18 | 6 | 3 | 5 |
| AC2 | complete-finished 含 ask-user；new-model 的 next 含 --init（spec:178） | TC-G0-14..16 | 2 | 0 | 1 |
| AC3 | reopen 新目录/指针/旧目录/偏差；缺 marker 重建；正文/指纹变 → exit 2（TC-RO-13..15 见 AC13）（spec:192） | TC-RO-01..12 | 4 | 5 | 3 |
| AC4 | 64 位指纹可复算；改清单文件 finish exit 2；旧标记 legacy（spec:180） | TC-FP-01..15 | 7 | 3 | 5 |
| AC5 | 4 并发 10 min SLOW；3 并发 9/12 min 写标签不 SLOW；3 并发 14 min SLOW（spec:194） | TC-SLOW-01..13 | 3 | 2 | 8 |
| AC6 | 钳制后四段 ≤ 轮；仍越界 → timing-inconsistent（spec:182） | TC-CLAMP-01..05 | 2 | 1 | 2 |
| AC7 | 迁移/幂等/旧留/报告可读；无 kind → exit 1 点名（spec:183） | TC-MIG-01..11 | 5 | 4 | 2 |
| AC8 | 默认 50 / 零用量 / spent=50 / no-budget / 两开关同给（spec:184） | TC-BUD-01..11 | 4 | 3 | 4 |
| AC9 | SKILL 含六项且不再写派发打点（spec:185） | TC-DOC-01..03 | 1 | 1 | 1 |
| AC10 | 旧轮 finish exit 0，不因新门失败（spec:186） | TC-LEG-01..03 | 2 | 0 | 1 |
| AC11 | 单独重生成：PASS=0，FAIL/INCOMPLETE=1（spec:187） | TC-AC11-01..03 | 1 | 2 | 0 |
| AC12 | `--current-model` 缺省输出与现在一致（spec:188） | TC-G0-09、TC-G0-19 | 1 | 1 | 0 |
| AC13 | G0.5 重跑前置校验：正文/指纹变 → 直接 reopen exit 2；清理后 reopen 成功（spec:202） | TC-RO-13..15 | 1 | 2 | 0 |
| 合计 | — | 98 | 39 | 27 | 32 |

## 4 输入空间核对

| 命令 | 输入维度 | 取值域 / 缺省 | 非法输入 | 对应用例 |
|---|---|---|---|---|
| `rule-eval-status` | `--current-model` | `^[A-Za-z0-9._-]{1,64}$`，不 trim；缺省不出门 | 空串、含空格、超 64 字符 | TC-G0-07/08/11/13 |
| `rule-eval-status` | `--rule` / `--rules` | 单 id / 逗号列表 | 未知 id、二者同给、空项 | TC-G0-10/12 |
| `rule-eval-status` | `--json` | 布尔 | — | TC-G0-16 |
| `rule-report --reopen` | `--rule --model [--spec-version] [--budget/--no-budget]` | 已收尾轮；缺省预算 50；开轮前校验 marker 指纹 | 无 model、活动轮、已放弃、无指针、与其它模式同给、两预算开关同给、正文/指纹已变 | TC-RO-01..15 |
| `rule-report --finish` | `--budget <n>` | 十进制正数；缺省用本轮 limit | 0、1e3、负数；在 no-budget 轮给 budget | TC-BUD-03/05/10/11 |
| `rule-report --init` | `--budget <n>` / `--no-budget` | 缺省 50 | 0、1e3；两者同给 | TC-BUD-01/04/06/09 |
| `rule-report --if-rule-changed` | 无新增 | 正文 sha + generatorSha256 | 标记损坏、标记缺失 | TC-FP-07..13 |
| `rule-exec migrate-timing` | `--rule --model [--round] [--dry-run]` | 有旧平铺计时；session 名优先 `meta.sessionId` | 轮次缺失、坏 JSON、未知 rule、缺/未知 kind | TC-MIG-01..11 |

## 5 状态与转移核对

| 当前态 | 事件 | 期望次态 / 输出 | 用例 |
|---|---|---|---|
| 模型完整 + 指针已收尾 | status `--current-model` | complete-finished + ask-user | TC-G0-01/14 |
| 模型完整 + 指针未收尾 | status `--current-model` | complete-active + next 含 --finish | TC-G0-02/14 |
| 模型不完整 / 不在清单 | status `--current-model` | new-model + next 含 --init | TC-G0-03/04 |
| authored-missing 或锁活 | status `--current-model` | unknown + ask-user 确认状态 | TC-G0-05/06 |
| 模型完整但无指针 / 指针已放弃 | status `--current-model` | unknown + `ask-user: 先 --init 开新轮` | TC-G0-17/18 |
| 已收尾轮 | `--reopen` | 新活动轮、旧目录保留、偏差 reopen | TC-RO-01/07/10 |
| 活动轮 / 已放弃 / 无指针 | `--reopen` | exit 2，指针不变 | TC-RO-02/03/04/09 |
| 已收尾轮、marker 缺失 | `--reopen` | 重建 marker + 偏差 marker-rebuilt；finish 按新 marker | TC-RO-08 |
| 已收尾轮、正文 sha 已变 | `--reopen` | exit 2，提示 clean/apply/重签；指针与目录不变 | TC-RO-13 |
| 已收尾轮、generatorSha256 已变 | `--reopen` | exit 2，提示 clean/apply/重签；指针与目录不变 | TC-RO-14 |
| 已收尾轮、按提示清理并重签后 | `--reopen` | exit 0，新目录出现 | TC-RO-15 |
| 已收尾轮、无预算参数 | `--reopen` | budget.json limit=50 | TC-RO-11 |
| 已收尾轮、`--no-budget` | `--reopen` | 无 budget.json | TC-RO-12 |
| 新轮 init | 指纹输入齐全 | 写 64 位 generatorSha256（§4.2 可复算） | TC-FP-01 |
| 生成器文件变化 | `--finish` | exit 2「生成逻辑已变」 | TC-FP-02/03/04 |
| 旧标记无字段 | `--finish` | 不阻断，记 `generator-fingerprint: legacy` | TC-FP-05/LEG-03 |
| 整轮 ≥10 min 且 4 并发 | `--finish` | 报告 `INCOMPLETE（SLOW）`，exit 0 | TC-SLOW-01/04 |
| 整轮 10–13 min 且 3 并发 | `--finish` | 写「3 并发，10–13 min」，不标 SLOW | TC-SLOW-02/06 |
| 整轮 <10 min 且 3 并发 | `--finish` | **仍**写「3 并发，10–13 min」，不标 SLOW | TC-SLOW-13 |
| 整轮 ≥13 min 且 3 并发 | `--finish` | SLOW | TC-SLOW-03/07 |
| 同刻 release+acquire | roundPeak 重算 | 先 release 后 acquire（峰值不抬高） | TC-SLOW-12 |
| 分段跨轮 | `--finish` | 钳制 + clamped 观察项 | TC-CLAMP-01/02 |
| 钳制后段 > 轮（roundMs=durationMs） | 重生成 | timing-inconsistent + INCOMPLETE，exit 1 | TC-CLAMP-04 |
| 旧平铺计时 | migrate-timing | 复制到新路径，源保留，幂等 | TC-MIG-01/02/07 |
| 旧计时有 meta.sessionId | migrate-timing | 文件名用该 session | TC-MIG-10 |
| 旧计时无/未知 kind | migrate-timing | 该项失败并点名，其余继续，exit 1 | TC-MIG-09/11 |
| 新轮未给预算 | `--init` | budget.json limit=50 | TC-BUD-01 |
| 零用量 | `--finish` | exit 0 + 未登记用量 | TC-BUD-02 |
| `--no-budget` 轮再给 `--finish --budget` | `--finish` | exit 2「本轮未启用预算」，不补建 | TC-BUD-11 |
| 单独重生成 | 按报告状态 | PASS=0；FAIL/INCOMPLETE=1 | TC-AC11-01..03 |
| spent ≥ limit | `--finish` | exit 2 BUDGET_EXCEEDED | TC-BUD-03 |

## 6 失败面核对（spec §6 → 用例）

| spec §6 场景 | 用例 |
|---|---|
| `--current-model` 空串 / 非法字符 → exit 2 bad_arg | TC-G0-07/08/13 |
| 探针 unknown 但给了模型 → unknown，不猜 | TC-G0-05/06 |
| reopen 与 init/finish/abandon 同给 → exit 2 | TC-RO-06 |
| reopen 无 model → exit 2 | TC-RO-05 |
| reopen 时 rule-hash 缺失 → 重建 marker + marker-rebuilt，finish 按新 marker | TC-RO-08 |
| reopen 时正文/生成器已变（marker 存在且指纹不一致） → exit 2，提示 clean/apply/重签；指针与目录不变 | TC-RO-13/14 |
| reopen 跳过清理直接重开 → 同上机器门拒绝 | TC-RO-13/14 |
| 按提示 clean/apply/重签后 reopen → exit 0 | TC-RO-15 |
| finish 指纹不一致 → exit 2「生成逻辑已变」 | TC-FP-02/03/04 |
| finish 旧标记无字段 → 不阻断，记 `generator-fingerprint: legacy` | TC-FP-05/LEG-03 |
| migrate 轮次缺失 → exit 2 | TC-MIG-05 |
| migrate 坏 JSON → 该项失败其余继续，有失败 exit 1 | TC-MIG-04 |
| migrate 无 meta.kind / 未知 kind → 该项失败点名，其余继续，exit 1 | TC-MIG-09/11 |
| migrate session 名 → 优先 meta.sessionId，缺失 legacy-<文件名> | TC-MIG-10 |
| migrate 目标已有同一 startedAt → 跳过（幂等） | TC-MIG-02/07 |
| 计时区间跨轮 → 钳制 + clamped | TC-CLAMP-01 |
| 钳制后仍段 > 轮（roundMs=durationMs） → timing-inconsistent + INCOMPLETE | TC-CLAMP-04 |
| SLOW 与 FAIL 同时出现 → INCOMPLETE（SLOW）保留 FAIL 明细 | TC-SLOW-09 |
| 3 并发且整轮 <10 min → 仍写「3 并发，10–13 min」，不标 SLOW | TC-SLOW-13 |
| 预算默认 50 但未登记积分 → 放行 + 未登记用量 | TC-BUD-02 |
| `--no-budget` 轮 → 无 budget.json，finish 不过预算门 | TC-BUD-04 |
| `--no-budget` 与 `--budget` 同给 → exit 2 零落盘 | TC-BUD-06/RO-12 |
| `--finish --budget` 在 no-budget 轮 → exit 2，不补建 | TC-BUD-11 |
| 旧轮无指纹、无 budget.json → 行为不变 | TC-LEG-01/02/03 |

## 7 逐条用例

### AC1：`--current-model` 四值 modelGate（依据 spec:177）

| ID | 类型 | 覆盖 | 前置 | 步骤 | 预期 | 判据 |
|---|---|---|---|---|---|---|
| TC-G0-01 | 正 | AC1 | `statusRoot({model:'M1', finished:true})` | `node scripts/rule-eval-status.mjs --rule demo --root <root> --current-model M1 --json` | exit 0；`rules[0].modelGate === 'complete-finished'`；人类输出含 `modelGate: complete-finished` | 四值之一且为 complete-finished（spec:104） |
| TC-G0-02 | 正 | AC1 | `statusRoot({model:'M1', finished:false})` | 同 TC-G0-01 | exit 0；`modelGate === 'complete-active'` | 指针未收尾 → complete-active（spec:103） |
| TC-G0-03 | 正 | AC1 | `statusRoot({model:'M1', finished:true})` | `--current-model Other-Model --json` | exit 0；`modelGate === 'new-model'`；`next` 含 `--init` | 模型不在清单 → new-model（spec:102） |
| TC-G0-04 | 正 | AC1 | `statusRoot` 后把 M2 只写进 understanding manifest（execution 不给 M2） | `--current-model M2 --json` | exit 0；`modelGate === 'new-model'` | 理解度/执行度任一非 complete → new-model（spec:102） |
| TC-G0-05 | 正 | AC1 | `statusRoot({dropQuestions:true})` | `--current-model M1 --json` | exit 0；`state === 'authored-missing'`；`modelGate === 'unknown'`；next 含 `ask-user: 先确认 authored/locked 状态` | authored-* → unknown（spec:105） |
| TC-G0-06 | 边界 | AC1 | `statusRoot({lock:'live', model:'M1'})`（lock 文件 pid=process.pid） | `--current-model M1 --json` | exit 0；`state === 'locked-live'`；`modelGate === 'unknown'`；next 含 `ask-user: 先确认 authored/locked 状态` | locked-* → unknown（spec:105） |
| TC-G0-07 | 负 | AC1 | `statusRoot({model:'M1'})` | `--current-model '' --json`（spawn 传空串） | exit 2；`error.code === 'bad_arg'`；stdout 无 `modelGate:` | 空串 → exit 2 bad_arg（spec:151） |
| TC-G0-08 | 负 | AC1 | 同上 | `--current-model 'M 1' --json` | exit 2；`error.code === 'bad_arg'` | 非法字符 → exit 2（spec:151） |
| TC-G0-10 | 正 | AC1 | `twoRuleStatusRoot('M1')` | `--rules a,b --current-model M1 --json` | exit 0；`rules.length === 2`；每条 `modelGate` 为四值之一；人类输出恰 2 行 `/modelGate:/` | 每条 rule 各一行（spec:110） |
| TC-G0-11 | 边界 | AC1 | `statusRoot({model:'M1.Alt-2', finished:true})` | `--current-model M1.Alt-2 --json` | exit 0；`modelGate === 'complete-finished'`（点与连字符不判非法） | 合法字符集含 `.`/`-`（spec:107） |
| TC-G0-12 | 负 | AC1 | `statusRoot()` | `--rule no-such --current-model M1 --json` | exit 2；`error.code === 'unknown_rule'`；无任何 modelGate 输出 | 未知 rule 仍 exit 2（spec:151 相邻失败面） |
| TC-G0-13 | 边界 | AC1 | `statusRoot({model:'M1'})` | 两次：`--current-model ' M1 ' --json` 与 `--current-model` + 65 个 `a` | 两次均 exit 2；`error.code === 'bad_arg'`（不 trim、长度 1–64） | 空格与超长均非法（spec:107） |
| TC-G0-17 | 边界 | AC1 | `statusRoot({model:'M1', pointer:'none'})`（模型数据完整、无指针） | `--current-model M1 --json` | exit 0；`modelGate === 'unknown'`；`next` 含 `ask-user: 先 --init 开新轮` | 完整但无指针 → unknown（spec:105） |
| TC-G0-18 | 边界 | AC1 | `statusRoot({model:'M1', pointer:'abandoned'})` | `--current-model M1 --json` | exit 0；`modelGate === 'unknown'`；`next` 含 `ask-user: 先 --init 开新轮` | 完整但已放弃 → unknown（spec:105） |

### AC2：ask-user 与 next（依据 spec:178）

| ID | 类型 | 覆盖 | 前置 | 步骤 | 预期 | 判据 |
|---|---|---|---|---|---|---|
| TC-G0-14 | 正 | AC2 | 两个根：`statusRoot({finished:true})` 与 `statusRoot({finished:false})` | 分别 `--current-model M1` 人类输出 | exit 0；finished 根 stdout 含 `ask-user:`；active 根 `next` 含 `node scripts/rule-report.mjs --finish` | complete-finished 追加 ask-user；active 指 finish（spec:103-104） |
| TC-G0-15 | 正 | AC2 | `statusRoot({dropQuestions:true})` | `--current-model M1` | stdout 含现有 next 且追加 `ask-user: 先确认 authored/locked 状态` | unknown 的 next 文本（spec:105） |
| TC-G0-16 | 边界 | AC2 | `statusRoot({finished:true})` | `--current-model M1 --json` | `rules[0].next` 为数组且存在 `item.startsWith('ask-user:')` | ask-user 进 JSON 而非只进人类文本（spec:104） |

### AC3：reopen（依据 spec:179）

> 夹具：本节统一 `fullFixture()`（REAL_RULE=`evidence-before-conclusion`、REAL_MODEL=`DeepSeek-V4.1-Flash`）。

| ID | 类型 | 覆盖 | 前置 | 步骤 | 预期 | 判据 |
|---|---|---|---|---|---|---|
| TC-RO-01 | 正 | AC3 | `fullFixture()`；`--init --model DeepSeek-V4.1-Flash` exit 0；`ageRoundBoth(60000)`；`--finish --model DeepSeek-V4.1-Flash` exit 0；记录旧 `ptr.reportDir` 与旧目录递归文件数 | `runReport(root,'--model','DeepSeek-V4.1-Flash','--reopen')` | exit 0；`ptr.reportDir !== oldRel`；`ptr.finishedAt === null`；新 `<newRel>/run.json` 键集深等于 `{rule,model,specVersion,startedAt,strictIndependence:true,reopenedFrom}` 且 `reopenedFrom === oldRel`；旧目录文件数不变；`execution/deviations.json` 含 `{kind:'reopen',from:oldRel,to:newRel}` | 新目录 + 指针重置 + 旧目录保留 + reopen 偏差（spec:179/145） |
| TC-RO-02 | 负 | AC3 | `--init --model DeepSeek-V4.1-Flash` 后（活动轮） | `--reopen --model DeepSeek-V4.1-Flash` | exit 2；`ptr.startedAt/reportDir` 不变；报告目录数不变 | 活动轮重开 → 拒绝（spec:117） |
| TC-RO-03 | 负 | AC3 | `--init --model DeepSeek-V4.1-Flash` 后 `--abandon --model DeepSeek-V4.1-Flash` | `--reopen --model DeepSeek-V4.1-Flash` | exit 2；`ptr.abandoned === true` 不变；无新目录 | 已放弃 → 拒绝（spec:118） |
| TC-RO-04 | 负 | AC3 | `fullFixture()`，不 init（无指针） | `--reopen --model DeepSeek-V4.1-Flash` | exit 2；`pointerOf` 仍不存在；报告目录数为 0 | 无指针 → 拒绝（spec:118） |
| TC-RO-05 | 负 | AC3 | 已收尾轮 | `--reopen`（故意不带 `--model`） | exit 2；stderr 含 `--model` | 缺 model → exit 2（spec:154） |
| TC-RO-06 | 负 | AC3 | 已收尾轮 | 三次分别 `--reopen --model DeepSeek-V4.1-Flash --init`、`--reopen --model DeepSeek-V4.1-Flash --finish`、`--reopen --model DeepSeek-V4.1-Flash --abandon` | 三次均 exit 2；指针与目录不变 | 模式互斥 → exit 2（spec:153） |
| TC-RO-07 | 边界 | AC3 | 已收尾轮；记录 runs/submissions 文件数 | `--reopen --model DeepSeek-V4.1-Flash --spec-version v99` | exit 0；新 `run.json.specVersion === 'v99'`；`ptr.specVersion === 'v99'`；runs/submissions 文件数不变 | 显式 specVersion 生效且不重置 attempt（spec:144） |
| TC-RO-08 | 边界 | AC3 | 已收尾轮；删除 `execution/rule-hash.json` | `--reopen --model DeepSeek-V4.1-Flash` 后读新 `execution/rule-hash.json`；再 `ageRoundBoth` + `--finish --model DeepSeek-V4.1-Flash` | reopen exit 0；marker 存在且 `sha256` = 当前正文 sha、`generatorSha256` = 当前指纹；`execution/deviations.json` 含 `kind:'marker-rebuilt'`；finish exit 0（走新 marker，不再 legacy） | 缺 marker 重建并记偏差（spec:142/155） |
| TC-RO-09 | 边界 | AC3 | 已收尾轮 `--reopen --model DeepSeek-V4.1-Flash` 成功后（活动轮） | 再次 `--reopen --model DeepSeek-V4.1-Flash` | 第二次 exit 2；旧收尾目录仍在且文件数不变 | 同轮已有活动轮 → 拒绝（spec:119） |
| TC-RO-10 | 正 | AC3 | 已收尾轮 `--reopen --model DeepSeek-V4.1-Flash` 后；再 `ageRoundBoth(60000)` | `--finish --model DeepSeek-V4.1-Flash` | exit 0；新 `run.json.finishedAt` 非空；旧目录文件数不变；submissions 文件数不变 | 重开后新轮可正常收尾且旧轮不动（spec:116/144） |
| TC-RO-11 | 正 | AC3 | 已收尾轮 | `--reopen --model DeepSeek-V4.1-Flash`（不带预算参数） | exit 0；新 `<newRel>/budget.json` 深等于 `{limit:50,spent:0,warnedAt:null,entries:[]}` | reopen 默认预算 50（spec:135） |
| TC-RO-12 | 正 | AC3 | 已收尾轮 | `--reopen --model DeepSeek-V4.1-Flash --no-budget` | exit 0；新 `<newRel>/budget.json` 不存在；`--reopen --model DeepSeek-V4.1-Flash --no-budget --budget 50` 另跑一次 → exit 2 且零落盘 | no-budget 与互斥（spec:135） |

### AC4：生成器指纹（依据 spec:180）

> 夹具：本节统一 `fullFixture()`（REAL_RULE=`evidence-before-conclusion`、REAL_MODEL=`DeepSeek-V4.1-Flash`）。

| ID | 类型 | 覆盖 | 前置 | 步骤 | 预期 | 判据 |
|---|---|---|---|---|---|---|
| TC-FP-01 | 正 | AC4 | `fullFixture()` | `--init --model DeepSeek-V4.1-Flash` 后读 `execution/rule-hash.json`；测试侧按 §4.2 复算：三文件按相对路径升序，逐项 `sha256(文件字节)`，拼 `"<rel>\n<sha>\n"` 后整体 sha256 | `generatorSha256` 匹配 `/^[0-9a-f]{64}$/` 且等于复算值；两次复算一致 | 新轮 64 位指纹且可按 §4.2 复算（spec:180/74） |
| TC-FP-02 | 正 | AC4 | `--init --model DeepSeek-V4.1-Flash`；追加一行注释到 `<root>/tools/docgen/builders/cli.mjs` | `ageRoundBoth`；`--finish --model DeepSeek-V4.1-Flash` | exit 2；stderr 含 `生成逻辑已变` 与 `--abandon`；`ptr.finishedAt === null` | 改清单文件 → finish 拒绝（spec:159/180） |
| TC-FP-03 | 正 | AC4 | `--init --model DeepSeek-V4.1-Flash`；追加注释到 `<root>/scripts/rule-questions.mjs` | 同 TC-FP-02 | exit 2；含 `生成逻辑已变` | 清单第二项同样覆盖（spec:91） |
| TC-FP-04 | 正 | AC4 | `--init --model DeepSeek-V4.1-Flash`；追加注释到 `<root>/scripts/rule-baseline.mjs` | 同 TC-FP-02 | exit 2；含 `生成逻辑已变` | 清单第三项同样覆盖（spec:92） |
| TC-FP-05 | 边界 | AC4 | `--init --model DeepSeek-V4.1-Flash`；从 marker 删 `generatorSha256`；再改 `<root>/scripts/rule-baseline.mjs` | `ageRoundBoth`；`--finish --model DeepSeek-V4.1-Flash` | exit 0；报告匹配 `/generator-fingerprint:\s*legacy/` | 旧标记无字段不阻断（spec:160） |
| TC-FP-06 | 负 | AC4 | `fullFixture()`；删除 `<root>/tools/docgen/builders/cli.mjs` | `--init --model DeepSeek-V4.1-Flash` | exit 2；stderr 含 `生成器指纹` 或 `文件缺失`；无指针、无新报告目录、marker 未被改写 | 缺文件不得静默跳过（spec:94） |
| TC-FP-07 | 正 | AC4 | `--init --model DeepSeek-V4.1-Flash`；改 `<root>/scripts/rule-questions.mjs` | `node scripts/rule-clean.mjs --rule evidence-before-conclusion --if-rule-changed --root <root>`（dry-run） | exit 0；stdout 含 `生成器指纹已变`；`understanding/runs`、`execution/runs` 仍存在 | 预演输出提示且不删除（spec:180） |
| TC-FP-08 | 正 | AC4 | 同 TC-FP-07 | 再跑 `--if-rule-changed --yes` | exit 0；模型目录被清；marker 的 `generatorSha256` 变为新值 | 指纹变化触发清理并重签（spec:180） |
| TC-FP-09 | 边界 | AC4 | `--init --model DeepSeek-V4.1-Flash` 后不做任何改动 | `--if-rule-changed --yes` | exit 0；stdout 含 `rule 未变`；`understanding/runs` 仍在 | 双指纹一致 → 跳过（spec:180） |
| TC-FP-10 | 边界 | AC4 | `--init --model DeepSeek-V4.1-Flash`；只改生成器文件，正文不动 | `--if-rule-changed`（dry-run） | stdout 不匹配 `/rule 未变/`，且含 `生成器指纹已变` | 判定是「或」而非只看正文（spec:180） |
| TC-FP-11 | 负 | AC4 | 把 `execution/rule-hash.json` 写成 `{bad json` | `--if-rule-changed` | exit 2；stderr 含 `标记不可解析`；证据目录未删 | 坏标记前置错误（spec:160 相邻） |
| TC-FP-12 | 负 | AC4 | `--init --model DeepSeek-V4.1-Flash`；删除 `execution/rule-hash.json` | `ageRoundBoth`；`--finish --model DeepSeek-V4.1-Flash` | exit 2；stderr 含 `规则正文已变` 或 `标记`；`ptr.finishedAt === null` | 既有正文 sha 门不被绕过（spec:159 相邻） |
| TC-FP-13 | 边界 | AC4 | `--init --model DeepSeek-V4.1-Flash`；只改 `rules/evidence-before-conclusion.md` 正文，生成器不动 | `--if-rule-changed --yes` | exit 0；模型目录被清；marker `sha256` 更新 | 正文变化仍按原逻辑清理（spec:64） |
| TC-FP-14 | 边界 | AC4 | `--init --model DeepSeek-V4.1-Flash`；把 `<root>/scripts/rule-baseline.mjs` 截成 0 字节 | 新轮 `--init --model DeepSeek-V4.1-Flash` | exit 0；marker `generatorSha256` 与截断前不同 | 空文件算「存在」，不得误判缺失（spec:94） |
| TC-FP-15 | 正 | AC4 | `--init --model DeepSeek-V4.1-Flash`；只在 `<root>/scripts/rule-questions.mjs` 末尾加空行 | 新轮 `--init --model DeepSeek-V4.1-Flash` 后读 marker | `generatorSha256` 与上一轮不同 | 内容哈希覆盖空白变化（spec:49） |

### AC5：SLOW 三档与并发口径（依据 spec:181）

> 夹具：本节统一 `fullFixture()` + `startFixedRound`（REAL_MODEL=`DeepSeek-V4.1-Flash`）。

| ID | 类型 | 覆盖 | 前置 | 步骤 | 预期 | 判据 |
|---|---|---|---|---|---|---|
| TC-SLOW-01 | 正 | AC5 | `fullFixture()`；`startFixedRound(root, base)`；`writeSched` 内 4 条 acquire（at=base+1s）+ 4 条 release（at=base+2s）、peak=4；写 exec 区间 base+1s..base+590s | `finishAt(root, base+600000)` | exit 0；报告首部含 `状态：INCOMPLETE（SLOW）` | 4 并发 10 min → SLOW（spec:128/181） |
| TC-SLOW-02 | 正 | AC5 | 同上，`writeSched({peak:3, events:[]})`；区间 base+1s..base+700s | `finishAt(root, base+720000)` | exit 0；报告含 `/3 并发，10[–-]13 min/`；不含 `SLOW` | 3 并发 12 min 不标 SLOW（spec:129/181） |
| TC-SLOW-03 | 正 | AC5 | 同上，peak=3 | `finishAt(root, base+840000)` | exit 0；报告含 `状态：INCOMPLETE（SLOW）` | 3 并发 14 min → SLOW（spec:129/181） |
| TC-SLOW-04 | 边界 | AC5 | peak=4；区间 base+1s..base+590s | `finishAt(root, base+600000)` | 报告含 `INCOMPLETE（SLOW）` | 4 并发下 600000 为闭区间下界（spec:128） |
| TC-SLOW-05 | 边界 | AC5 | peak=4 | `finishAt(root, base+599000)` | 报告不含 `SLOW` | 阈值下方不误报（spec:128） |
| TC-SLOW-06 | 边界 | AC5 | peak=3 | `finishAt(root, base+600000)` | 报告含「3 并发，10–13 min」；不含 `SLOW` | 3 并发下 600000 仍不 SLOW（spec:129） |
| TC-SLOW-07 | 边界 | AC5 | peak=3 | `finishAt(root, base+780000)` | 报告含 `SLOW` | 3 并发下 780000 为闭区间上界（spec:129） |
| TC-SLOW-08 | 边界 | AC5 | peak=4，events 每条缺 `at` | `finishAt(root, base+600000)` | 报告含 `SLOW` 与 `peak（累计）` | events 无 at → 整轮回退累计 peak（spec:124） |
| TC-SLOW-09 | 负 | AC5 | 同 TC-SLOW-01；再把 execution manifest 的 T01/该模型 status 改为 `failed` 并给 reasons | `finishAt(root, base+600000)` | 报告含 `INCOMPLETE（SLOW）`，且 §4 仍出现该失败行（`failed`） | SLOW 不掩盖 FAIL 明细（spec:168） |
| TC-SLOW-10 | 边界 | AC5 | peak=2 | 两次：`finishAt(base+700000)` 与 `finishAt(base+820000)` | 700000 不含 SLOW 且含「3 并发」；820000 含 SLOW | ≤2 并发按 3 并发口径（spec:130） |
| TC-SLOW-11 | 负 | AC5 | TC-SLOW-01 收尾后 | `runReport(root,'--model','DeepSeek-V4.1-Flash')`（单独重生成） | exit 1；报告仍是 `INCOMPLETE（SLOW）` | 单独重生成 exit 1（spec:131） |
| TC-SLOW-12 | 边界 | AC5 | `startFixedRound`；events：base+1s acquire S1/S2/S3；base+2s 同刻 acquire S4 + release S2；base+3s release S1/S3/S4；peak 字段写 0 | `finishAt(root, base+600000)` | 报告含「3 并发，10–13 min」且不含 `SLOW`（同刻先 release 后 acquire，峰值=3；若先 acquire 会到 4 而误判 SLOW） | 同刻顺序按 D04 算法（spec:124） |
| TC-SLOW-13 | 边界 | AC5 | `fullFixture()`；`startFixedRound(root, base)`；`writeSched({peak:3, events:[]})`；写 exec 区间 base+1s..base+539s | `finishAt(root, base+540000)`（9 min） | exit 0；报告含 `/3 并发，10[–-]13 min/`；不含 `SLOW` | peak=3 且 roundMs 已知 → 一律写标签（spec:129/194） |

### AC6：段 ≤ 轮与钳制（依据 spec:182）

> 夹具：本节统一 `fullFixture()` + `startFixedRound`（REAL_MODEL=`DeepSeek-V4.1-Flash`）。

| ID | 类型 | 覆盖 | 前置 | 步骤 | 预期 | 判据 |
|---|---|---|---|---|---|---|
| TC-CLAMP-01 | 正 | AC6 | `startFixedRound(root, base)`；`writeInterval` exec 段 base-300s..base+300s（起点早于轮开始） | `finishAt(root, base+600000)` | exit 0；报告 exec 段毫秒数 ≤ `run.json.durationMs`；报告含 `clamped` | 跨轮区间钳制到轮开始（spec:125/166） |
| TC-CLAMP-02 | 边界 | AC6 | 同轮；exec 段 base+100s..base+700s（终点晚于轮结束） | `finishAt(root, base+600000)` | 报告 exec 段毫秒数 ≤ 600000；含 `clamped` | 终点钳制到 roundFinishedAt（spec:125） |
| TC-CLAMP-03 | 边界 | AC6 | 同轮；exec 段 base-300s..base-200s（整段在窗口外） | `finishAt(root, base+600000)` | 报告执行度行写 `未完成`；报告不含负数分钟 | 钳制后负/零时长丢弃（spec:125） |
| TC-CLAMP-04 | 负 | AC6 | 同轮；exec 段 base+1s..base+300s；正常 finish 后把 `run.json.durationMs` 改为 60000（roundMs 唯一来源取 durationMs） | `runReport(root,'--model','DeepSeek-V4.1-Flash')`（单独重生成） | exit 1；报告含精确子串 `timing-inconsistent` 与 `状态：INCOMPLETE` | 钳制后仍段 > 轮（roundMs=durationMs，容差 0）（spec:126/167） |
| TC-CLAMP-05 | 正 | AC6 | 取 TC-CLAMP-01 的报告 | 解析四行（整轮/理解度/执行度/复述/稳定性）中的毫秒值 | 每个分段毫秒值 ≤ `run.json.durationMs`；无任何行出现段 > 轮 | 回归守住「不再出现段 > 轮」（spec:182） |

### AC7：migrate-timing（依据 spec:183）

| ID | 类型 | 覆盖 | 前置 | 步骤 | 预期 | 判据 |
|---|---|---|---|---|---|---|
| TC-MIG-01 | 正 | AC7 | `fullFixture()`；写活动指针指向 `20260101000000-demo-four-dim`；写 `execution/timing/T01-E1.json`（key=startedAt=now-30s、meta.kind=exec） | `node scripts/rule-exec.mjs migrate-timing --rule evidence-before-conclusion --model DeepSeek-V4.1-Flash --round 20260101000000-demo-four-dim --root <root>` | exit 0；`execution/timing/DeepSeek-V4.1-Flash/<round>/exec/` 下恰 1 个 json 且含原 key 与 startedAt；旧平铺文件仍存在 | 复制到新路径且源保留（spec:183/65） |
| TC-MIG-02 | 正 | AC7 | TC-MIG-01 之后 | 同命令再跑一次 | exit 0；stdout 含 `migrated=0`；skipped ≥ 1；新路径仍 1 个文件 | 二次迁移幂等（spec:183/164） |
| TC-MIG-03 | 正 | AC7 | `fullFixture()` + 一个旧平铺文件 | 加 `--dry-run` | exit 0；stdout 打印计划且含该文件名；新路径目录不存在 | 预演只打印不写盘（spec:65） |
| TC-MIG-04 | 负 | AC7 | `fullFixture()` + 两个旧平铺文件：`T01-E1.json` 正常、`bad.json` 内容 `{bad` | 同 migrate | exit 1；正常文件已迁移；`bad.json` 未迁移；stderr/stdout 点名 bad；`execution/deviations.json` 含 `kind:'timing-migrate-failed'` | 坏文件逐项失败其余继续（spec:162） |
| TC-MIG-05 | 负 | AC7 | `fullFixture()`（无活动指针），且不给 `--round` | 同 migrate | exit 2；stderr 含 `回合` 或 `--round`；无新目录 | 轮次缺失 exit 2（spec:161） |
| TC-MIG-06 | 负 | AC7 | `fullFixture()` | `--rule nope --model DeepSeek-V4.1-Flash --round r1` | exit 2；stderr 含找不到 rule 目录；不建目录 | 未知 rule 前置错误（spec:161 相邻） |
| TC-MIG-07 | 边界 | AC7 | `fullFixture()`；预写目标 `execution/timing/DeepSeek-V4.1-Flash/<round>/exec/<session>.json`，startedAt 与源相同 | 同 migrate | exit 0；stdout skipped ≥ 1、migrated=0；目标文件字节不变 | 同 startedAt 跳过（spec:164） |
| TC-MIG-08 | 正 | AC7 | `fullFixture()`；写 `understanding/timing/batch-1.json`（meta.kind=understanding） | 同 migrate（带 rule=evidence-before-conclusion/model=DeepSeek-V4.1-Flash/round） | exit 0；`understanding/timing/DeepSeek-V4.1-Flash/<round>/understanding/` 下出现对应文件且内容保留 | 理解度落 understanding 计时根（spec:65） |
| TC-MIG-09 | 边界 | AC7 | `fullFixture()`；旧平铺文件无 `meta.kind` | 同 migrate | exit 1；该项记失败并写明 `缺 kind`；其余文件继续；不静默跳过 | 无 kind 显式失败（spec:163） |
| TC-MIG-10 | 正 | AC7 | `fullFixture()`；旧平铺 `execution/timing/T01-E1.json` 的 `meta.sessionId='E1'`；另一份无 sessionId 的 `T01-E2.json` | 同 migrate | exit 0；`E1.json` 落到 `.../exec/E1.json`；`T01-E2` 落到 `.../exec/legacy-T01-E2.json`；两个源文件都在 | session 名优先 meta.sessionId，缺失用 legacy-<文件名>（spec:165） |
| TC-MIG-11 | 负 | AC7 | `fullFixture()`；一份 `meta.kind='bogus'` 的旧平铺文件 | 同 migrate | exit 1；stdout/stderr 点名该文件与「未知 kind」；其余合法文件已迁移；偏差账含 `timing-migrate-failed` | 未知 kind 该项失败（spec:163） |

### AC8：预算默认与门（依据 spec:184）

> 夹具：本节统一 `fullFixture()`（REAL_RULE=`evidence-before-conclusion`、REAL_MODEL=`DeepSeek-V4.1-Flash`）。

| ID | 类型 | 覆盖 | 前置 | 步骤 | 预期 | 判据 |
|---|---|---|---|---|---|---|
| TC-BUD-01 | 正 | AC8 | `fullFixture()` | `--init --model DeepSeek-V4.1-Flash --spec-version v1`（不带 budget） | exit 0；`<reportDir>/budget.json` 深等于 `{limit:50,spent:0,warnedAt:null,entries:[]}` | 新轮默认 50（spec:135/184） |
| TC-BUD-02 | 正 | AC8 | 同 TC-BUD-01；不登记积分 | `ageRoundBoth`；`--finish --model DeepSeek-V4.1-Flash` | exit 0；报告含 `未登记用量` | 零用量不阻断（spec:137/169） |
| TC-BUD-03 | 正 | AC8 | 同 TC-BUD-01 | `--add-credits --model DeepSeek-V4.1-Flash --session-id S1 --credits 50`；`ageRoundBoth`；`--finish --model DeepSeek-V4.1-Flash` | add exit 0；finish exit 2；stderr 含 `BUDGET_EXCEEDED` | spent=50 拒绝（spec:138/184） |
| TC-BUD-04 | 正 | AC8 | 同 TC-BUD-01 | `--init --model DeepSeek-V4.1-Flash --no-budget`；`ageRoundBoth`；`--finish --model DeepSeek-V4.1-Flash` | init exit 0；无 `budget.json`；finish exit 0；报告含 `未设预算` | --no-budget 不建文件不过门（spec:135/170） |
| TC-BUD-05 | 边界 | AC8 | 同 TC-BUD-01；累计 spent=60 | `--finish --model DeepSeek-V4.1-Flash --budget 100` | exit 0；`budget.json.limit === 100`；报告积分行含 `上限 100` | finish 覆盖本轮 limit 并留痕（spec:136/138） |
| TC-BUD-06 | 负 | AC8 | 同 TC-BUD-01 | `--init --model DeepSeek-V4.1-Flash --no-budget --budget 50` | exit 2；无指针、无报告目录、无 budget.json | 两开关互斥（spec:135/157） |
| TC-BUD-07 | 边界 | AC8 | 同 TC-BUD-01 | `--add-credits --model DeepSeek-V4.1-Flash --session-id S1 --credits 49.9`；`--finish --model DeepSeek-V4.1-Flash` | exit 0；`budget.json.warnedAt` 非空 | 低于 limit 放行且已告警（spec:138） |
| TC-BUD-08 | 边界 | AC8 | 同 TC-BUD-01 | `--add-credits --model DeepSeek-V4.1-Flash --session-id S1 --credits 45` 后 `--add-credits --model DeepSeek-V4.1-Flash --session-id S2 --credits 4`；`--finish --model DeepSeek-V4.1-Flash` | 第一次 stdout 含 `BUDGET_WARN`；第二次不含；finish exit 0 | 90% 首次告警不变（spec:138） |
| TC-BUD-09 | 负 | AC8 | 同 TC-BUD-01 | `--init --model DeepSeek-V4.1-Flash --budget 0` | exit 2；无指针、无报告目录、无 budget.json | 非法预算零落盘（既有行为） |
| TC-BUD-10 | 边界 | AC8 | 同 TC-BUD-01 | `--finish --model DeepSeek-V4.1-Flash --budget 1e3` | exit 2；`budget.json.limit` 仍为 50；`ptr.finishedAt === null` | 非法覆盖值不落盘（spec:136） |
| TC-BUD-11 | 负 | AC8 | 同 TC-BUD-01，`--init --model DeepSeek-V4.1-Flash --no-budget` 后不建 budget.json | `--finish --model DeepSeek-V4.1-Flash --budget 50` | exit 2；stderr 含 `本轮未启用预算`；`budget.json` 仍不存在 | no-budget 轮不得补开预算（spec:136/158） |

### AC9：SKILL 文档（依据 spec:185）

| ID | 类型 | 覆盖 | 前置 | 步骤 | 预期 | 判据 |
|---|---|---|---|---|---|---|
| TC-DOC-01 | 正 | AC9 | 仓库根 | `rg -n 'modelGate|--reopen|generatorSha256|SLOW|migrate-timing|--no-budget' skills/rule-eval/SKILL.md` | 六类关键词均至少命中 1 行 | SKILL 含六项（spec:185） |
| TC-DOC-02 | 负 | AC9 | 仓库根 | `rg -n '派发命令写开始时间|exec-prompt.*写开始时间' skills/rule-eval/SKILL.md` | 无命中；且 `rg -n '只产出文本|不写开始时间'` 有命中 | 不再出现旧口径（spec:185） |
| TC-DOC-03 | 边界 | AC9 | 仓库根 | `rg -n -A5 'migrate-timing' skills/rule-eval/SKILL.md` | 邻近文本出现 `0`、`1`、`2` 三个退出码说明 | 迁移退出码写入文档（spec:65） |

### AC10：旧轮（依据 spec:186）

> 夹具：本节统一 `legacyRound()`（基于 `fullFixture()`；REAL_RULE=`evidence-before-conclusion`、REAL_MODEL=`DeepSeek-V4.1-Flash`）。

| ID | 类型 | 覆盖 | 前置 | 步骤 | 预期 | 判据 |
|---|---|---|---|---|---|---|
| TC-LEG-01 | 正 | AC10 | `legacyRound()`：手写无 `strictIndependence` 的 `run.json`、无 `budget.json`、marker 删 `generatorSha256`；`seedFourSegments`；`ageRoundBoth` | `--finish --model DeepSeek-V4.1-Flash` | exit 0；报告不含 `生成逻辑已变`；状态不因新门变 INCOMPLETE | 旧轮行为不变（spec:171/186） |
| TC-LEG-02 | 正 | AC10 | TC-LEG-01 收尾后 | 连续两次 `runReport(root,'--model','DeepSeek-V4.1-Flash')` 重生成 | 两次 exit 相同；两次 `> 状态：` 行逐字相等 | 重生成状态不漂移（spec:186） |
| TC-LEG-03 | 边界 | AC10 | `legacyRound()`；再改 `<root>/scripts/rule-questions.mjs` | `ageRoundBoth`；`--finish --model DeepSeek-V4.1-Flash` | exit 0；报告或 `execution/deviations.json` 匹配 `/generator-fingerprint:\s*legacy/` | 旧标记下生成器变化不阻断（spec:160/171） |

### AC11：单独重生成退出码（依据 spec:187）

> 夹具：本节统一基于 `fullFixture()` 的 `passFixture()` / `strictPassFixture()`（REAL_RULE=`evidence-before-conclusion`、REAL_MODEL=`DeepSeek-V4.1-Flash`）。

| ID | 类型 | 覆盖 | 前置 | 步骤 | 预期 | 判据 |
|---|---|---|---|---|---|---|
| TC-AC11-01 | 正 | AC11 | `passFixture()`：全 pass 两份 manifest + legacy `run.json` + `seedRoundSegments` 四个已闭合区间 | `runReport(root,'--model','DeepSeek-V4.1-Flash')`（不带 init/finish/reopen/abandon） | exit 0；stdout 含 `status=PASS`；报告首部 `状态：PASS` | PASS → 0（spec:131/187） |
| TC-AC11-02 | 负 | AC11 | `fullFixture()` + legacy `run.json` + `seedFourSegments`（真实 manifest overall=fail） | 同 TC-AC11-01 | exit 1；stdout 含 `status=FAIL`；报告 `状态：FAIL` | FAIL → 1（spec:131/187） |
| TC-AC11-03 | 负 | AC11 | `strictPassFixture()`（全 pass 但 strict 轮独立性未证明） | 同 TC-AC11-01 | exit 1；stdout 含 `status=INCOMPLETE`；报告 `状态：INCOMPLETE` | INCOMPLETE → 1（spec:131/187） |

### AC12：`--current-model` 缺省行为（依据 spec:188）

| ID | 类型 | 覆盖 | 前置 | 步骤 | 预期 | 判据 |
|---|---|---|---|---|---|---|
| TC-G0-09 | 负 | AC12 | `statusRoot({model:'M1'})` | 不带 `--current-model`，`--json` 与人类各一次 | exit 0；人类输出不含 `modelGate`；JSON `rules[0]` 无 `modelGate` 键 | 缺省不输出 modelGate（spec:109） |
| TC-G0-19 | 正 | AC12 | `statusRoot({model:'M1'})` | 同命令不带 `--current-model` 连跑两次（人类与 `--json` 各两次） | 两次人类 stdout 逐字节相等；两次 JSON 深相等；`rules[0]` 键集恰为 `rule,state,marker,authored,models,report,lock,next` | 缺省输出与现在一致（spec:188） |

### AC13：G0.5 重跑前置校验（依据 spec:202）

> 夹具：本节统一 `fullFixture()` + 已收尾轮（`--init` → `ageRoundBoth` → `--finish`）；REAL_RULE=`evidence-before-conclusion`、REAL_MODEL=`DeepSeek-V4.1-Flash`。

| ID | 类型 | 覆盖 | 前置 | 步骤 | 预期 | 判据 |
|---|---|---|---|---|---|---|
| TC-RO-13 | 负 | AC13 | `fullFixture()`；已收尾轮；记录 `ptr` 与报告目录数；向 `rules/evidence-before-conclusion.md` 追加一行 | `--reopen --model DeepSeek-V4.1-Flash` | exit 2；stderr 含 `--if-rule-changed`、`rules:apply`、`重签`；`ptr.reportDir/startedAt` 不变；报告目录数不变 | 正文 sha 变 → 开轮前拒绝（spec:143/167/202） |
| TC-RO-14 | 负 | AC13 | `fullFixture()`；已收尾轮；记录 `ptr` 与报告目录数；向 `<root>/scripts/rule-questions.mjs` 追加注释 | `--reopen --model DeepSeek-V4.1-Flash` | exit 2；stderr 含 `--if-rule-changed`、`rules:apply`、`重签`；`ptr.reportDir/startedAt` 不变；报告目录数不变 | generatorSha256 变 → 开轮前拒绝（spec:143/167/202） |
| TC-RO-15 | 正 | AC13 | 承接 TC-RO-13 或 TC-RO-14 的已变状态 | ① `node scripts/rule-clean.mjs --rule evidence-before-conclusion --if-rule-changed --yes --root <root>`；② `npm run rules:apply -- evidence-before-conclusion`（仓库根执行；测试桩记录调用，不改 `<root>` 正文）；③ 模拟重签：`resignAnswers(root,'evidence-before-conclusion')` 重写 `eval/answers.json`；④ `--reopen --model DeepSeek-V4.1-Flash` | ①–③ exit 0；④ exit 0；新报告目录出现；`ptr.finishedAt === null`；新 marker 的 `sha256`/`generatorSha256` 等于当前值；旧目录文件数不变 | 按提示清理/重签后 reopen 成功（spec:154/202） |

## 8 给开发的建议处置结果

| ID | 原问题 | spec 处置锚 | 状态 |
|---|---|---|---|
| D01 | reopen 缺 marker 与 finish 正文 sha 门冲突 | spec:142/155（重建 marker + marker-rebuilt） | 已关闭 |
| D02 | 指纹输入按 root 还是仓库根未定 | spec:94（按 --root，统一 `fullFixture()`） | 已关闭 |
| D03 | generatorSha256 拼接算法未定 | spec:74（相对路径升序 + `"<rel>\n<sha>\n"` + 整体 sha256） | 已关闭 |
| D04 | roundPeak 同刻/未配对/at 非法未定 | spec:124（窗口过滤、at 升序、同刻 release 先、未配对忽略、at 非法整轮回退） | 已关闭 |
| D05 | roundMs 来源未定 | spec:123（优先 durationMs，缺失用 finishedAt-startedAt） | 已关闭 |
| D06 | 单独重生成退出码未定 | spec:131（PASS=0，FAIL/INCOMPLETE=1） | 已关闭 |
| D07 | 偏差落点未定 | spec:77（`<rule>/execution/deviations.json`） | 已关闭 |
| D08 | reopen run.json 键集未定 | spec:75（显式键集，收尾前无 finishedAt） | 已关闭 |
| D09 | --no-budget 与 --budget 同给未定 | spec:135（exit 2，零落盘） | 已关闭 |
| D10 | no-budget 轮给 finish --budget 未定 | spec:136（exit 2，不补建） | 已关闭 |
| D11 | migrate session 名来源未定 | spec:165（meta.sessionId，缺失 legacy-<文件名>） | 已关闭 |
| D12 | 无/未知 kind 行为未定 | spec:163（该项失败，其余继续，exit 1） | 已关闭 |
| D13 | --current-model 字符集未定 | spec:107（`^[A-Za-z0-9._-]{1,64}$`，不 trim） | 已关闭 |
| D14 | 完整但无指针/已放弃的 modelGate 未定 | spec:105（unknown + `ask-user: 先 --init 开新轮`） | 已关闭 |
| D15 | modelGate 的 JSON/人类输出未定 | spec:108（`rules[i].modelGate`；每 rule 一行） | 已关闭 |
| D16 | 报告固定文本未定 | spec:78-84（六条固定文本） | 已关闭 |

剩余未解决建议：0 条；全过、无问题（本轮无未解决项）。

## 9 自检表

### 9.1 覆盖账

| AC | 覆盖用例 | 条数 | 状态 |
|---|---|---|---|
| AC1 | TC-G0-01..08、10..13、17、18 | 14 | 已覆盖（四值齐全 + 无指针/已放弃 + 非法输入） |
| AC2 | TC-G0-14..16 | 3 | 已覆盖（人类与 JSON） |
| AC3 | TC-RO-01..12 | 12 | 已覆盖（正例 + 三类拒绝 + 互斥 + marker 重建 + 预算；指纹前置见 AC13） |
| AC4 | TC-FP-01..15 | 15 | 已覆盖（三文件各一例 + 算法复算 + 旧标记 + 预演） |
| AC5 | TC-SLOW-01..13 | 13 | 已覆盖（三档 + 9/12/14 min + 阈值两侧 + 同刻顺序 + FAIL 共存） |
| AC6 | TC-CLAMP-01..05 | 5 | 已覆盖（钳制 + 仍越界 + 回归） |
| AC7 | TC-MIG-01..11 | 11 | 已覆盖（迁移/幂等/旧留/坏文件/无 kind/session 名） |
| AC8 | TC-BUD-01..11 | 11 | 已覆盖（默认 50 / no-budget / 零用量 / 50 拒绝 / no-budget 补开拒绝） |
| AC9 | TC-DOC-01..03 | 3 | 已覆盖（六项 + 旧口径负例） |
| AC10 | TC-LEG-01..03 | 3 | 已覆盖（旧轮放行 + 不漂移） |
| AC11 | TC-AC11-01..03 | 3 | 已覆盖（PASS=0 / FAIL=1 / INCOMPLETE=1） |
| AC12 | TC-G0-09、TC-G0-19 | 2 | 已覆盖（无 modelGate + 两次输出一致） |
| AC13 | TC-RO-13..15 | 3 | 已覆盖（正文/指纹变 exit 2 + 清理后成功） |

### 9.2 计数

| 项 | 数值 | 取数命令 |
|---|---|---|
| 用例总数 | 98 | `rg -c '^\| TC-[A-Z0-9-]+ \|' <本文件>` |
| 正例 | 39 | `rg -c '^\| TC-[A-Z0-9-]+ \| 正 \|' <本文件>` |
| 负例 | 27 | `rg -c '^\| TC-[A-Z0-9-]+ \| 负 \|' <本文件>` |
| 边界 | 32 | `rg -c '^\| TC-[A-Z0-9-]+ \| 边界 \|' <本文件>` |
| 负例 + 边界 | 59（≥ 正例 39） | 上式相加 |
| 依据锚 | 27 条 / 9 个文件 | `rg -c '^\| A-[0-9]{2} \|' <本文件>` |
| 给开发建议 | 16 条（已关闭 16，未解决 0） | `rg -c '^\| D[0-9]{2} \|' <本文件>` |

本轮同步（reopen 指纹前置校验、3 并发 <10 min 标签）后：98 / 正 39 / 负 27 / 边界 32；依据锚 27；建议 16。

### 9.3 剩余未解决建议

0 条；全过、无问题（本轮无未解决项）。

## 10 本席清单自检

| # | 条目 | 判定 | 依据（文件:行 + 原文摘句） |
|---|---|---|---|
| 1 | SDET 席卡：输入空间核对 | hit | `docs/superpowers/specs/2026-11-24-rule-eval-prd-gaps-design.md:60`：「`--current-model <id>`（可选）」；本文件 §4 逐命令列维度 |
| 2 | SDET 席卡：状态与转移核对 | hit | spec:116：「已收尾（finishedAt 非空、未放弃）」；本文件 §5 转移表 |
| 3 | SDET 席卡：失败面核对 | hit | spec:162：「`--current-model` 空串 / 非法字符」与「exit 2，`bad_arg`」；本文件 §6 逐行映射 |
| 4 | SDET 席卡：判据来源核对 | hit | spec:190：「输出 `modelGate: <四值之一>`；退出码 0」；每条用例判据带 spec 行锚 |
| 5 | SDET 席卡：确定性核对 | hit | `scripts/rule-report.test.mjs:759`：「function ageRound(root, ms = 60000)」；本文件改用 `startFixedRound`/`finishAt` 固定时钟，阈值用例不靠墙钟余量 |
| 6 | SDET 席卡：回归资产核对 | hit | `scripts/rule-report.test.mjs:741`：「function fullFixture()」；`scripts/rule-exec.test.mjs:2112`：「const slotCliRoot = () =>」；复用清单见 §2.1 |
| 7 | SDET 席卡：判别力核对 | hit | spec:180：「钳制后仍段 > 轮」与「`timing-inconsistent` + INCOMPLETE」；TC-CLAMP-04 与 TC-CLAMP-01 互为反例 |
| 8 | SDET 席卡：盲点雷达核对 | hit | spec:228：「生成器指纹误伤｜清单文件小改（注释）也会触发清理」；已转为 TC-FP-15 |
| 9 | SDET 席卡：覆盖账核对 | hit | spec:190：「输出 `modelGate: <四值之一>`；退出码 0」；本文件 §9.1 十三行覆盖账合计 98 条 |
| 10 | SDET 席卡：出题分支覆盖核对 | hit | spec:46：「`new-model` / `complete-active` / `complete-finished` / `unknown`」；四值各有正例与左近边界 |

附录问题项为空：全过、无问题。

## 11 依据锚

| ID | 位置 | 原文摘句 / 事实 | 用途 |
|---|---|---|---|
| A-01 | `docs/superpowers/specs/2026-11-24-rule-eval-prd-gaps-design.md:46` | 「modelGate（模型核对门）」四值定义 | AC1 判据 |
| A-02 | 同上 `:109` | 「`--current-model` 缺省时不输出 `modelGate`」 | TC-G0-09 |
| A-03 | 同上 `:116` | 「已收尾（finishedAt 非空、未放弃）」 | TC-RO-01 |
| A-04 | 同上 `:125` | 「`start' = max(start, roundStartedAt)`」 | TC-CLAMP-01/02 |
| A-05 | 同上 `:76` | 「`budget.json`：默认 `{limit:50, spent:0, warnedAt:null, entries:[]}`」 | TC-BUD-01 |
| A-06 | 同上 `:90` | 「`tools/docgen/builders/cli.mjs`」 | TC-FP-02 |
| A-07 | 同上 `:173` | 「marker 无 `generatorSha256`（旧标记）」 | TC-FP-05 |
| A-08 | 同上 `:190` | 「输出 `modelGate: <四值之一>`；退出码 0」 | 判据来源 |
| A-09 | 同上 `:199` | 「旧轮（无指纹、无 budget.json）`--finish` 行为与现在一致」 | 判据来源 |
| A-10 | `scripts/rule-report.test.mjs:741` | 「function fullFixture()」 | 夹具复用 |
| A-11 | `scripts/rule-report.test.mjs:759` | 「function ageRound(root, ms = 60000)」 | 计时常量 |
| A-12 | `scripts/rule-report.test.mjs:1137` | 「const reportFile = (root, model) =>」 | 报告路径 |
| A-13 | `scripts/rule-exec.test.mjs:104` | 「function tempExec()」 | 执行度夹具 |
| A-14 | `scripts/rule-exec.test.mjs:2112` | 「const slotCliRoot = () =>」 | 指针夹具 |
| A-15 | `scripts/rule-eval-status.test.mjs:17` | 「function makeRoot({ rule = 'demo' } = {})」 | status 夹具 |
| A-16 | `scripts/lib/slots.mjs:110` | 「const eventOf = (entry, action, at, extra = {}) =>」 | roundPeak 事件形状 |
| A-17 | `scripts/lib/timing.mjs:45` | 「export const timingFileFor = (base, { modelId, roundId, kind, sessionId }) =>」 | 新路径计时 |
| A-18 | `scripts/rule-clean.mjs:152` | 「function runIfRuleChanged(o, dataRoot)」 | 指纹预演 |
| A-19 | `scripts/rule-report.mjs:1337` | 「export function finishRun({ root = REPO_ROOT, rule, model, now = new Date() })」 | 固定时钟收尾 |
| A-20 | `scripts/lib/deviations.mjs:5` | 「export function readDeviations(base)」 | 偏差断言 |
| A-21 | `docs/superpowers/specs/2026-11-24-rule-eval-prd-gaps-design.md:74` | 「`generatorSha256` 的规范算法」 | TC-FP-01 复算 |
| A-22 | 同上 `:124` | 「roundPeak 算法」 | TC-SLOW-12 |
| A-23 | 同上 `:105` | 「模型数据完整但无活动指针 / 指针已放弃」 | TC-G0-17/18 |
| A-24 | 同上 `:78` | 「报告固定文本（可机检）」 | TC-SLOW/CLAMP/FP |
| A-25 | 同上 `:143` | 「`--reopen` **开轮前必须做指纹前置校验**」 | TC-RO-13/14 |
| A-26 | 同上 `:129` | 「`roundPeak == 3`：`roundMs >= 780000` → SLOW」与「不要求 ≥600000」 | TC-SLOW-13 |
| A-27 | 同上 `:202` | 「G0.5 同意重跑：正文/指纹变」 | AC13 |
