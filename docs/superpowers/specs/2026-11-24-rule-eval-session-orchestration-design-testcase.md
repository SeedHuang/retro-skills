# rule-eval 会话级编排与预算门：测试用例

> 编写者：senior-sdet
> 编写时间：2026-11-24（第 5 版，按审计打回项收紧）
> 被测 spec：[2026-11-24-rule-eval-session-orchestration-design.md](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-24-rule-eval-session-orchestration-design.md)
> 独立性声明：本席未参与该 spec 的编写，未参与任何实现，未与实现者讨论过用例结论；本文件仅依据修订后的 spec 正文与仓内既有代码/测试只读取证编写，不修改 spec、不修改业务代码。
> 当前实现状态：本文件按 spec §4.1 的**目标契约**编写。`slot-acquire` / `slot-release` / `--add-credits` / `--budget` / `--session-id` / `judge --stability` 三变体身份 / intervals 计时 / `strictIndependence` 在仓内尚未实现，因此相关用例预期先红，属契约测试而非回归测试。
> 第 5 版变更摘要：稳定性三例改用 `slot-acquire --kind stability` 产生区间（不依赖 `stability-prompt`）；ENTRY-N4 只让第 2 条缺 sessionId；TIME-P2/§2.1 路径补 `<kind>`；SLOT-B1 允许其余为 3 或 2；SLOT-B4 降为记录项；新增 IND-N4（replay 重复）；预算错误码按未开轮/已收尾/未启用三分；`--add-credits` 统一补 `--model`。

## 1 术语（中文解释）

| 术语 | 中文解释 |
|---|---|
| 临时 root | 用 `--root` 指向的一次性目录（如 `$env:TEMP` 下新建），被测 CLI 的全部落盘都在其中，避免污染仓库真实数据。三个 CLI 都支持 `--root`：[rule-exec.mjs:1008](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L1008)、[rule-report.mjs:1077](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L1077)、[rule-run.mjs:751](file:///d:/Seed/retro-skills/scripts/rule-run.mjs#L751)。 |
| 夹具（fixture） | 为了让评测命令跑通而预置的最小目录与 JSON 文件集合。 |
| 槽位（slot） | 并发许可，上限 4；拿到槽位才允许派发一个会话。 |
| triad-distinct | 「三份互异」：同一被测对象的三份判断必须来自三个不同 `sessionId`。 |
| 区间并集（union） | 多段 `[startedAt, endedAt]` 重叠/相接后合并成的总覆盖长度，不等于各段简单相加。 |
| legacy | 旧格式：指迁移前的平铺计时键 `timing/<key>.json`，或 `run.json` 无 `strictIndependence` 的旧轮。 |
| strict 轮 | 新轮，`run.json` 含 `strictIndependence:true`；独立性未证明时整体 `INCOMPLETE` 且退出码 1。 |
| INCOMPLETE | 报告的整体状态取值之一，表示存在必检项未完成或未证明，不等于命令崩溃。 |
| 零新增 | 命令失败时 runs / submissions / replays 文件数不发生任何新增（`deviations.jsonl` 允许追加一条）。 |
| 理解度 run | `rule-run record` 写出的答题记录，落在 `understanding/runs/`。 |

## 2 执行前置与夹具

### 2.1 环境约定

- 所有命令在仓库根 `d:\Seed\retro-skills` 下执行；`$ROOT` 为一次性绝对目录，例如 PowerShell：
  `$ROOT = Join-Path $env:TEMP ("rule-eval-tc-" + [guid]::NewGuid())`
- **每条命令都必须带 `--root $ROOT`**，否则会写仓库真实数据。
- 目录计数统一用：
  `Get-ChildItem -Recurse $ROOT\tools\docgen\models\rules\jsons\demo -Filter *.json | Measure-Object`
- 文件哈希统一用：`Get-FileHash <path> -Algorithm SHA256`。
- 计时路径约定（spec §4.2）：`understanding/timing/<modelId>/<roundId>/<kind>/<sessionId>.json`、`execution/timing/<modelId>/<roundId>/<kind>/<sessionId>.json`；`roundId` = 报告目录 basename。

### 2.2 夹具 FIX-A（槽位/预算最小轮次）

按 [rule-report.test.mjs:27-43](file:///d:/Seed/retro-skills/scripts/rule-report.test.mjs#L27-L43) 的结构建：

- `rules/demo.md`
- `skills/rule-eval/assets/report-template.md`（从仓内复制）
- `tools/docgen/models/rules/jsons/demo/execution/tasks.json`（从仓内真实文件复制，含 `version`）
- 不预置 `execution/eval-run.json`（由 `--init` 生成）

### 2.3 夹具 FIX-B（可收尾轮次）

在 FIX-A 基础上补齐 [rule-report.test.mjs:38-41](file:///d:/Seed/retro-skills/scripts/rule-report.test.mjs#L38-L41) 的两池 cases/answers，使 `--finish` 能通过判定状态门；执行度 `record` 的合法 payload 形态参照 [rule-exec.test.mjs:641](file:///d:/Seed/retro-skills/scripts/rule-exec.test.mjs#L641)。

### 2.4 夹具 FIX-C（理解度）

在 FIX-B 基础上补 `tools/docgen/models/rules/jsons/demo/understanding/questions.json`（至少 1 题 `Q1`，字段按 [rule-run.mjs:64-100](file:///d:/Seed/retro-skills/scripts/rule-run.mjs#L64-L100) 的 `recordRun` 需要：`cases[].id`、`question`、`options`）。理解度单条 `record` 用 `--duration-ms 1000` 避免依赖批次打点；批量 `--file` 结构为 `{ defaults, runs:[...] }`（[rule-run.mjs:757-763](file:///d:/Seed/retro-skills/scripts/rule-run.mjs#L757-L763)）。

### 2.5 命令签名与计时形态说明（测试假设）

- `slot-acquire` / `slot-release` 均**必须**带 `--model`（[spec §4.1](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-24-rule-eval-session-orchestration-design.md#L62)），本文件全组命令已带 `--model m1`；缺省行为由 SLOT-N4/N5 覆盖。
- 计时路径（[spec §4.2](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-24-rule-eval-session-orchestration-design.md#L81-L86)）：`understanding/timing/<modelId>/<roundId>/<kind>/<sessionId>.json`、`execution/timing/<modelId>/<roundId>/<kind>/<sessionId>.json`；文件形态 `{ modelId, roundId, kind, sessionId, intervals:[{startedAt, endedAt?}] }`；`slot-acquire` 追加未闭合区间，`slot-release` 闭合最近一个。
- **顺序假设**：同一 `(sessionId, kind)` 必须先 `slot-release` 再 `slot-acquire`，未释放再占 → exit 2 `SESSION_ACTIVE`（SLOT-N2 覆盖）。
- `rule-report` 当前是 flag 解析、无子命令分发（[rule-report.mjs:1072-1085](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L1072-L1085)）；本文件按 spec 的 flag 形态 `--add-credits` 写命令。

## 3 覆盖总表

| 用例 ID | 覆盖目标（spec 节号 / AC） | 类型 |
|---|---|---|
| SLOT-P1 | §4.1 slot-acquire、AC1 | 正例 |
| SLOT-P2 | AC1（释放后可再占） | 正例 |
| SLOT-N1 | §4.1 / §5 拒绝行、AC1 | 负例 |
| SLOT-N2 | §4.1 同 `(sessionId,kind)` 未 release 再占 → `SESSION_ACTIVE`（AC2） | 负例 |
| SLOT-N3 | §4.1 slot-release 未占槽、AC2 | 负例 |
| SLOT-N4 | §4.1 slot-acquire 缺 `--model`（AC20） | 负例 |
| SLOT-N5 | §4.1 slot-release 模型不匹配（AC20） | 负例 |
| SLOT-B1 | AC2 峰值与 active 上限 | 边界 |
| SLOT-B2 | §6.2 槽位泄漏 stale-after 默认 600（AC2） | 边界 |
| SLOT-B3 | §6.2 stale-after 未到期不释放（AC2） | 边界 |
| SLOT-B4 | §6.1 重试后 exit 2（记录项，不计入 AC2） | 边界 |
| IND-P1 | AC3 执行任务三份互异 | 正例 |
| IND-P2 | AC5 复述三份互异 | 正例 |
| IND-P3 | AC3 理解度同题三份互异 | 正例 |
| IND-N1 | AC4 执行任务重复 sessionId | 负例 |
| IND-N2 | AC4 / AC17 strict 轮缺字段 → INCOMPLETE + exit 1 | 负例 |
| IND-N3 | AC4 理解度同题重复 sessionId | 负例 |
| IND-N4 | AC5 同 run 3 份 replay 重复 sessionId → 未证明 | 负例 |
| IND-B1 | §6.3 「已登记 ≠ 已审计」 | 边界 |
| IND-B2 | AC17 legacy 旧轮：exit 0、状态非 INCOMPLETE | 边界 |
| TIME-P1 | AC6 / AC20 槽位写计时路径与字段 | 正例 |
| TIME-P2 | AC7 段为区间并集且 ≤ 整轮 | 正例 |
| TIME-P3 | AC14 旧平铺键可读标 legacy | 正例 |
| TIME-B1 | AC6 两轮互不覆盖 | 边界 |
| TIME-B2 | AC7 重叠区间取并集非相加 | 边界 |
| TIME-B3 | §6.10 同轮多模型不互相覆盖（AC6） | 边界 |
| TIME-B4 | §6.5 strict 新轮不读旧键（AC14） | 边界 |
| TIME-B5 | §4.2 / §6.12 同会话同 kind 多区间合并且不重复计时（AC20） | 边界 |
| TIME-B6 | §6.15 timeout 在 release 时刻闭合（AC20） | 边界 |
| TIME-B7 | §6.12 同会话不同 kind 分文件（AC20） | 边界 |
| TIME-B8 | §6.5 legacy 旧键轮级计入、不按模型拆分（AC14） | 边界 |
| TIME-N1 | AC8 acquire 后不 release → 未完成 | 负例 |
| TIME-N2 | §6.4 不得用收尾时刻补齐（AC8） | 负例 |
| BUD-P1 | AC9 init 写 budget.json | 正例 |
| BUD-P2 | AC11 未设预算 | 正例 |
| BUD-P3 | §5 spent < limit 且有记录可收尾（AC9） | 正例 |
| BUD-N1 | AC9 spent ≥ limit → BUDGET_EXCEEDED | 负例 |
| BUD-N2 | AC10 启用预算无记录 → BUDGET_UNMEASURED | 负例 |
| BUD-N3 | AC15 `--budget 0` | 负例 |
| BUD-N4 | AC15 `--credits -1` | 负例 |
| BUD-N5 | AC15 `--credits abc` | 负例 |
| BUD-N6 | §4.1 未开轮 `--add-credits`（AC10） | 负例 |
| BUD-N7 | §6.14 已收尾轮 `--add-credits` → exit 2（AC21） | 负例 |
| BUD-N8 | §6.9 / AC15 三位小数 `--credits 1.234` | 负例 |
| BUD-N9 | AC21 活动轮未启用预算 → `BUDGET_DISABLED` | 负例 |
| BUD-B1 | AC18 90% 固定串 `BUDGET_WARN` | 边界 |
| BUD-B2 | §6.7 实测/估算分列（AC9） | 边界 |
| BUD-B3 | AC9 spent 49.99 临界可收尾 | 边界 |
| BUD-B4 | §3 积分/§6.7 仓内无账单（AC10） | 边界 |
| BUD-B5 | AC18 90% 仅首次跨越告警一次 | 边界 |
| ENTRY-P1 | §4.2 执行度 sessionId + roundId 落盘（AC12） | 正例 |
| ENTRY-P2 | §4.2 理解度 run sessionId + roundId 落盘（AC16） | 正例 |
| ENTRY-P3 | AC19 三变体互异 → 通过并落盘 | 正例 |
| ENTRY-N1 | AC12 执行度 record 缺 session-id | 负例 |
| ENTRY-N2 | AC12 replay 缺 session-id | 负例 |
| ENTRY-N3 | AC12 / AC19 judge --stability 缺 sessionId | 负例 |
| ENTRY-N4 | AC13 rule-run record --file 任一条缺失 | 负例 |
| ENTRY-N5 | AC13 rule-exec replay --file 任一条缺失 | 负例 |
| ENTRY-N6 | §4.2 sessionId 非法字符/超长（AC12） | 负例 |
| ENTRY-N7 | AC16 理解度单条 record 缺 session-id | 负例 |
| ENTRY-N8 | AC19 judge --stability 三变体重复 sessionId | 负例 |
| ENTRY-B1 | §4.2 长度 64/65 临界（AC12） | 边界 |
| ENTRY-B2 | §4.1 批量 defaults.sessionId 语义（AC13） | 边界 |

## 4 逐条用例

### 4.1 槽位与并发（SLOT）

**SLOT-P1｜活动轮内连续 4 次占槽成功**
- 覆盖：§4.1 `slot-acquire`、AC1（4 次成功部分）
- 前置：FIX-A；`node scripts/rule-report.mjs --root $ROOT --rule demo --model m1 --init --spec-version v1` 成功，活动轮存在。
- 步骤：
  1. `node scripts/rule-exec.mjs slot-acquire --root $ROOT --rule demo --session-id S1 --kind exec --model m1`
  2. 同命令依次把 `S1` 换成 `S2`、`S3`、`S4` 再各执行一次。
  3. 读 `$ROOT/tools/docgen/models/rules/jsons/demo/execution/scheduling.json`。
- 预期：4 条命令退出码均为 0；第 4 条 stdout 解析后 `active=4`、`peak=4`；`scheduling.json` 中 `limit=4`、`active.length=4`、`peak=4`，每条 active 均含 `sessionId` 与 `modelId:"m1"`。
- 判据：退出码全 0 且 `peak` 到达 4 且 `active.length === 4`；只出现 4 个不同 `sessionId`；4 条 `modelId` 均为 `m1`。

**SLOT-P2｜释放一个槽位后可再占**
- 覆盖：§5「占槽 → slot-release → 空闲」、AC1（释放后第 6 次成功）
- 前置：SLOT-P1 状态（4 个在飞）。
- 步骤：
  1. `node scripts/rule-exec.mjs slot-release --root $ROOT --rule demo --model m1 --session-id S1 --outcome ok`
  2. `node scripts/rule-exec.mjs slot-acquire --root $ROOT --rule demo --session-id S5 --kind exec --model m1`
  3. 读 `scheduling.json`。
- 预期：两条命令退出码 0；释放后 `active.length=3`；再占后 `active.length=4`、`peak=4`（不升高）；`events` 末尾依次有 `release`、`acquire`。
- 判据：退出码 0 且 `active.length` 回到 4 且 `peak` 仍为 4。

**SLOT-N1｜第 5 个占槽被拒（exit 3，事件写 reject）**
- 覆盖：§4.1 `SLOTS_FULL`、§5 拒绝行、§4.2 reject 事件、AC1
- 前置：SLOT-P1 状态；记录 `scheduling.json` 的 SHA256 与 `events` 长度。
- 步骤：
  1. `node scripts/rule-exec.mjs slot-acquire --root $ROOT --rule demo --session-id S5 --kind exec --model m1`
  2. 读 `scheduling.json`。
- 预期：退出码 3；stderr 含 `SLOTS_FULL`；`active` 仍为原 4 条，`peak=4`；`events` 新增一条 `action:"reject"` 且 `sessionId=S5`、`modelId:"m1"`；`active`/`peak` 不变。
- 判据：退出码精确为 3 + active/peak 不变 + 新增 reject 事件 1 条（带 `modelId`）。

**SLOT-N2｜同一 `(sessionId, kind)` 未 release 再占 → exit 2 `SESSION_ACTIVE`**
- 覆盖：§4.1「同 kind 未 release 再占 → exit 2 `SESSION_ACTIVE`」、§6.12、AC2
- 前置：SLOT-P1 的 S1（`kind:"exec"`）在飞，未 release；记录 `S1` 计时文件的 intervals 长度。
- 步骤：
  1. `node scripts/rule-exec.mjs slot-acquire --root $ROOT --rule demo --model m1 --session-id S1 --kind exec`
  2. 读 `scheduling.json` 与 `execution/timing/m1/<roundId>/exec/S1.json`。
- 预期：退出码 2；stderr 含 `SESSION_ACTIVE`；`active` 中 S1 仍只有 1 条；计时文件未追加新区间（`intervals.length` 不变）。
- 判据：退出码 2 + 错误码 `SESSION_ACTIVE` + active 计数 1 + intervals 长度不变。

**SLOT-N3｜未占槽直接释放（exit 2）**
- 覆盖：§4.1「`slot-release` 未占槽 → exit 2」、AC2
- 前置：FIX-A 已 init，`scheduling.json` 中无 `S9`。
- 步骤：
  1. `node scripts/rule-exec.mjs slot-release --root $ROOT --rule demo --model m1 --session-id S9 --outcome fail`
- 预期：退出码 2；`active` 与 `events` 均无 S9 记录；不崩溃、不产生新文件。
- 判据：退出码 2 且 `scheduling.json` 事件数不变。

**SLOT-N4｜slot-acquire 缺 `--model` → exit 2**
- 覆盖：§4.1「缺 `--model` → exit 2」、AC20
- 前置：FIX-A 已 init；`scheduling.json` 为初始空账本；记录计时目录文件数。
- 步骤：
  1. `node scripts/rule-exec.mjs slot-acquire --root $ROOT --rule demo --session-id S1 --kind exec`
  2. 读 `scheduling.json` 与计时目录。
- 预期：退出码 2；`active` 仍为空、`peak=0`；不产生任何计时文件。
- 判据：退出码 2 + `active.length === 0` + 计时目录文件数不变。

**SLOT-N5｜slot-release 的 `--model` 与占槽时不一致 → exit 2**
- 覆盖：§4.1「模型不匹配 → exit 2」、AC20
- 前置：FIX-A 已 init；用 `--model m1` 占槽 S1。
- 步骤：
  1. `node scripts/rule-exec.mjs slot-release --root $ROOT --rule demo --model m2 --session-id S1 --outcome ok`
  2. 读 `scheduling.json` 与 `execution/timing/m1/<roundId>/S1.json`。
- 预期：退出码 2；S1 仍在 `active`；`m1` 计时文件的最近区间仍未闭合（无 `endedAt`）。
- 判据：退出码 2 + `active` 仍含 S1 + `intervals[last].endedAt` 缺失。

**SLOT-B1｜8 路并发抢占：峰值与 active 不得为 5**
- 覆盖：AC2、§6.1、§4.2 reject 事件
- 前置：FIX-A 已 init；`scheduling.json` 为初始 `{limit:4, active:[], peak:0, events:[]}`。
- 步骤（示例，Node 子进程并行，写进 `$ROOT/par.mjs` 后执行）：
  ```js
  // node $ROOT/par.mjs "$ROOT"
  const { spawn } = require('node:child_process')
  const root = process.argv[2]
  const run = (i) => new Promise((res) => {
    const p = spawn(process.execPath, ['scripts/rule-exec.mjs', 'slot-acquire', '--root', root,
      '--rule', 'demo', '--session-id', 'P' + i, '--kind', 'exec', '--model', 'm1'], { cwd: process.cwd() })
    let out = ''
    p.stdout.on('data', (d) => (out += d))
    p.on('close', (code) => res({ i, code, out }))
  })
  Promise.all([...Array(8)].map((_, i) => run(i))).then((r) => console.log(JSON.stringify(r)))
  ```
- 预期：恰好 4 个 `code=0`；其余 4 个为 `code=3` 或 `code=2`（并发重试耗尽）；终态 `active.length=4`、`peak=4`；`events` 中 `acquire` 4 条、`reject` 至少 4 条，均带 `modelId:"m1"`；不存在任一时刻 `active` 出现 5 条。
- 判据：成功数 = 4、其余 ∈ {3,2}、`peak === 4`；按事件序列任意前缀 `acquire − release ≤ 4`；事件条目均含 `modelId`。

**SLOT-B2｜槽位泄漏：默认 stale-after 600 秒回收**
- 覆盖：§6.2、§5、AC2
- 前置：FIX-A 已 init；手工写 `scheduling.json`：`active` 含 `{sessionId:"OLD", modelId:"m1", kind:"exec", startedAt:"<now-601s ISO>"}`，`peak:1`。
- 步骤：
  1. `node scripts/rule-exec.mjs slot-acquire --root $ROOT --rule demo --session-id S9 --kind exec --model m1`
  2. 读 `scheduling.json`。
- 预期：退出码 0（未传 `--stale-after` 时默认 600）；`OLD` 被移除；`events` 出现 `action="stale-release"` 且对象为 `OLD`；`active` 只剩未超时项。
- 判据：退出码 0 且 `events` 含 `stale-release` + `OLD`，且 `active` 不含 `OLD`。

**SLOT-B3｜stale-after 未到期不误杀**
- 覆盖：§6.2（自定义阈值下界）、AC2
- 前置：`active` 含 `{sessionId:"RECENT", modelId:"m1", kind:"exec", startedAt:"<now-5s ISO>"}`。
- 步骤：
  1. `node scripts/rule-exec.mjs slot-acquire --root $ROOT --rule demo --session-id S9 --kind exec --model m1 --stale-after 10`
  2. 读 `scheduling.json`。
- 预期：退出码 0；`RECENT` 仍在 `active`；`events` 无 `RECENT` 的 `stale-release`。
- 判据：`active` 同时含 `RECENT` 与 `S9`，且无 stale 事件。

**SLOT-B4｜并发写冲突 3 次重试后 exit 2（记录项，不计入 AC2 覆盖）**
- 覆盖：§6.1（记录项，不计入 AC2 覆盖）
- 前置：FIX-A 已 init；把 `scheduling.json` 置为只读以诱发 rename 失败（Windows：`attrib +R <path>`），并在步骤后恢复 `attrib -R`。
- 步骤：
  1. `attrib +R $ROOT\tools\docgen\models\rules\jsons\demo\execution\scheduling.json`
  2. `node scripts/rule-exec.mjs slot-acquire --root $ROOT --rule demo --session-id S1 --kind exec --model m1`
  3. 恢复只读属性；`Get-FileHash` 比对 `scheduling.json`。
- 预期：退出码 2；`scheduling.json` 内容不变（哈希一致）；目录内无临时文件残留。
- 判据：退出码 2 + 哈希不变。**备注**：spec §6.13 已明确「重试 3 次」是内部约束、不作为 AC；本条只断言最终行为，内部次数不可观察。

### 4.2 独立性（IND）

**IND-P1｜执行任务 3 个 executor 的 sessionId 两两不同 → 独立性已证明**
- 覆盖：AC3（执行任务）、§4.3
- 前置：FIX-B 已 init；同一 task 下 3 份 accepted run，`sessionId` 分别为 `S1/S2/S3`。
- 步骤：
  1. 先占槽再落盘（见 §4.4 TIME-P1 的槽位前置），依次执行 3 次：
     `node scripts/rule-exec.mjs record --root $ROOT --rule demo --task T01 --executor e1 --model m1 --session-id S1 --answer-file <a1.json>`
     （`S2`/`S3` 同形；executor 可同为 e1 或不同）
  2. `node scripts/rule-report.mjs --root $ROOT --rule demo --model m1`
  3. 打开 `$ROOT/docs/reports/evaluation/rule/<roundId>-demo-four-dim/<报告>.md` 的 §1。
- 预期：报告「独立性与调度」行显示 `3/3` 且文本含「独立性已证明」；整体状态不是 `INCOMPLETE`。
- 判据：报告文本含「独立性已证明」且通过数/应检数为 `3/3`；状态行不含 `INCOMPLETE`。

**IND-P2｜同 run 3 份 replay 的 sessionId 两两不同 → 复述维度已证明**
- 覆盖：AC5、§4.3
- 前置：IND-P1 的一条 run（`runId=R1`）存在；已用 `replay-input` 为该 run 打过开始时点。
- 步骤：
  1. 用 `S4/S5/S6` 各执行一次：
     `node scripts/rule-exec.mjs replay --root $ROOT --rule demo --task T01 --run R1 --replayer r1 --model m1 --session-id S4 --items-file <items.json>`
     （`r1/r2/r3` + `S4/S5/S6` 组合）
  2. `node scripts/rule-report.mjs --root $ROOT --rule demo --model m1`
- 预期：3 份 replay 落盘且各含 `sessionId`；报告复述维度写「已证明」，且 `3/3`。
- 判据：报告复述维度行含「已证明」且有 `3/3`；三份 replay 文件 `sessionId` 互异。

**IND-P3｜理解度同题 3 份 run 的 sessionId 两两不同 → 理解度维度已证明**
- 覆盖：AC3（理解度被测对象）、§4.1 `rule-run record`
- 前置：FIX-C；活动轮已 `--init`（`roundId` 已知）；`questions.json` 含 `Q1`。
- 步骤：
  1. 用三个会话各答一次同一题：
     `node scripts/rule-run.mjs record --root $ROOT --rule demo --question Q1 --answer '["A"]' --model m1 --prompt p1 --context ctx1 --attempt-kind first --session-id S1 --duration-ms 1000`
     （`S2`、`S3` 同形，其余参数相同）
  2. `node scripts/rule-report.mjs --root $ROOT --rule demo --model m1`
  3. 读报告 §1。
- 预期：3 份理解度 run 落盘且 `sessionId` 互异；报告「独立性与调度」行把理解度 triad 计为 `3/3` 且含「独立性已证明」。
- 判据：`understanding/runs/` 下同题 3 份 run 的 `sessionId` 集合大小 = 3；报告含「独立性已证明」且理解度维度 `3/3`。

**IND-N1｜执行任务 3 份 run 有重复 sessionId → 未证明 + INCOMPLETE**
- 覆盖：AC4、§5 重复行、§4.3 strict
- 前置：FIX-B 已 init（新轮，`run.json.strictIndependence:true`）；3 份 run 的 `sessionId` 为 `S1/S1/S2`。
- 步骤：
  1. 按 IND-P1 步骤造 3 份 run（第 2 份复用 `--session-id S1`）。
  2. `node scripts/rule-report.mjs --root $ROOT --rule demo --model m1`
- 预期：报告含「独立性未证明」；整体状态 `INCOMPLETE`；三份 run 仍然都落盘；CLI 退出码 1。
- 判据：报告文本含「独立性未证明」且状态行含 `INCOMPLETE`；退出码 1；`runs/` 下文件数为 3。

**IND-N2｜strict 轮某 triad 缺 sessionId → INCOMPLETE 且 exit 1**
- 覆盖：AC4、AC17（strict 分支）、§6.6
- 前置：新轮 `run.json.strictIndependence:true`；3 份执行 run 中第 3 份手工删去 `sessionId`。
- 步骤：
  1. `node scripts/rule-report.mjs --root $ROOT --rule demo --model m1`
  2. 记录退出码。
- 预期：命令不抛栈、报告成功生成；该维度「独立性未证明」；整体 `INCOMPLETE`；退出码 1。
- 判据：报告文件存在 + 含「未证明」+ 状态含 `INCOMPLETE` + 退出码 1。

**IND-N3｜理解度同题 3 份 run 有重复 sessionId → 未证明**
- 覆盖：AC4（理解度被测对象）
- 前置：FIX-C 新轮；同题 `Q1` 的 3 份 run，`sessionId` 为 `S1/S3/S3`。
- 步骤：
  1. 三次 `rule-run record`（第 2、3 次复用 `--session-id S3`）。
  2. `node scripts/rule-report.mjs --root $ROOT --rule demo --model m1`
- 预期：报告含「独立性未证明」；strict 轮整体 `INCOMPLETE`；三份 run 仍落盘。
- 判据：报告文本含「独立性未证明」+ 状态 `INCOMPLETE`；`understanding/runs/` 同题文件数 = 3。

**IND-N4｜同 run 3 份 replay 有重复 sessionId → 复述维度未证明**
- 覆盖：AC5（负向：重复 sessionId）
- 前置：IND-P1 的 run `R1` 存在；已用 `replay-input` 打点；3 份 replay 的 `sessionId` 为 `S4/S4/S6`。
- 步骤：
  1. 用 `S4`、`S4`、`S6` 各执行一次 `replay`（`replayer` 为 `r1/r2/r3`）：
     `node scripts/rule-exec.mjs replay --root $ROOT --rule demo --task T01 --run R1 --replayer r1 --model m1 --session-id S4 --items-file <items.json>`
  2. `node scripts/rule-report.mjs --root $ROOT --rule demo --model m1`
- 预期：3 份 replay 落盘；报告复述维度写「独立性未证明」；strict 轮整体 `INCOMPLETE`。
- 判据：报告文本含「独立性未证明」+ 复述维度未达 `3/3` + 状态 `INCOMPLETE`；`replays/` 下该 run 文件数为 3。

**IND-B1｜sessionId 伪造：只能证明「已登记」不能证明「已审计」**
- 覆盖：§6.3、AC3（对「已证明」断言的边界约束）
- 前置：3 份 run 的 `sessionId` 为 `S1/S2/S3`（实际由同一会话手填三个不同值，机器无法识别）。
- 步骤：
  1. `node scripts/rule-report.mjs --root $ROOT --rule demo --model m1`
  2. 在报告 §1 检索文案。
- 预期：报告输出「已登记，不等于已审计」（或语义等价且含「已登记」「已审计」两词的固定句）；**不得**出现「已验证真实独立性」「真实独立」等断言。
- 判据：正则断言 `/已登记[，,].*已审计/` 命中；反向断言不含 `/已验证真实独立性|真实独立/`。**说明**：真独立性不可测，见 §6.3 R1。

**IND-B2｜legacy 旧轮缺 sessionId：exit 0、状态非 INCOMPLETE、文本未证明**
- 覆盖：AC17（legacy 分支）、§4.3 §6.6
- 前置：构造「已收尾」的旧轮报告目录，**报告目录的 `run.json`** 不含 `strictIndependence`（旧/新判定只认此文件，不从 `eval-run.json` 推断，[spec §4.2](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-24-rule-eval-session-orchestration-design.md#L72)）；3 份 run 均无 `sessionId` 与 `roundId`。
- 步骤：
  1. `node scripts/rule-report.mjs --root $ROOT --rule demo --model m1`
  2. 记录退出码、报告文本与状态行。
- 预期：报告重新生成成功；退出码 0；文本写「未证明」；状态行**不含** `INCOMPLETE`；不因缺字段崩溃。
- 判据：退出码 = 0 + 报告存在 + 含「未证明」+ 状态行不含 `INCOMPLETE`。与 IND-N2 共同锁定 legacy/strict 分叉。

### 4.3 计时（TIME）

**TIME-P1｜slot-acquire 追加未闭合区间、slot-release 闭合，路径含 modelId/roundId/sessionId**
- 覆盖：AC20、AC6、§4.1 §4.2
- 前置：FIX-B 已 init；`roundId` = `eval-run.json.reportDir` basename；`execution/timing/` 下无本会话文件。
- 步骤：
  1. `node scripts/rule-exec.mjs exec-prompt --root $ROOT --rule demo --task T01 --executor e1 --out $ROOT/prompt.txt`
  2. 列出 `execution/timing/`，确认派发命令未产生计时文件。
  3. `node scripts/rule-exec.mjs slot-acquire --root $ROOT --rule demo --model m1 --session-id S1 --kind exec`
  4. 读 `execution/timing/m1/<roundId>/exec/S1.json`。
  5. `node scripts/rule-exec.mjs slot-release --root $ROOT --rule demo --model m1 --session-id S1 --outcome ok`
  6. 再读同一文件。
- 预期：第 2 步无新计时文件；第 4 步文件含 `modelId:"m1"`、`roundId`、`sessionId:"S1"`、`kind:"exec"`、`intervals.length === 1` 且该区间无 `endedAt`；第 6 步 `intervals.length` 仍为 1，该区间新增 `endedAt > startedAt`。
- 判据：路径 = `execution/timing/m1/<roundId>/exec/S1.json`（含 `<kind>` 段）；五字段齐全；`exec-prompt` 前后计时目录无变化；release 只闭合最近一个区间、不新增区间。

**TIME-P2｜分段为区间并集且每段 ≤ 整轮**
- 覆盖：AC7、§4.3 §5.1
- 前置：FIX-B；手工写入 4 类计时文件（`intervals` 形态，均含 `endedAt`）：understanding 两段、exec 两段、replay 一段、stability 一段，各段均落在轮次区间内。
- 步骤：
  1. 按夹具写 `understanding/timing/m1/<roundId>/<kind>/*.json` 与 `execution/timing/m1/<roundId>/<kind>/*.json`（文件内 `intervals:[{startedAt,endedAt},...]`）。
  2. `node scripts/rule-report.mjs --root $ROOT --rule demo --model m1 --finish`
  3. 解析报告 §5.1 四行数值与 `run.json.durationMs`。
- 预期：四段 ms 均 ≤ `durationMs`；执行度 ms = 两个区间的并集长度（示例：`[10:00,10:10]` + `[10:12,10:20]` → 18 分钟 = 1080000ms），不等于「最早开始到收尾」。
- 判据：四段逐一 `ms <= durationMs`；执行度 `ms` 与手算并集值误差 ≤ 1000ms。

**TIME-P3｜legacy 旧轮读旧平铺键并标 `legacy（轮级，不按模型拆分）`**
- 覆盖：AC14、§6.5
- 前置：构造 **legacy 轮**（报告目录 `run.json` **不含** `strictIndependence`）；手工写 `execution/timing/T01-e1.json`（`startedAt` + `meta.kind:"exec"`，无 `endedAt`）；`execution/timing/m1/<roundId>/` 不存在。
- 步骤：
  1. `node scripts/rule-report.mjs --root $ROOT --rule demo --model m1`
  2. 读报告 §5.1。
- 预期：命令正常产出报告（不崩溃）；§5.1 对应行标注 `legacy（轮级，不按模型拆分）`；因旧键无 `endedAt`，该段写「未完成」。
- 判据：报告文件存在 + 文本含 `legacy（轮级，不按模型拆分）` + 含「未完成」；无异常栈。

**TIME-B1｜同规则同模型两轮互不覆盖**
- 覆盖：AC6、§1 缺口 2
- 前置：FIX-B；第一轮已 `slot-acquire + slot-release`（S1）。
- 步骤：
  1. 记录第一轮计时文件 `execution/timing/m1/<roundId1>/exec/S1.json` 的 SHA256。
  2. `node scripts/rule-report.mjs --root $ROOT --rule demo --model m1 --finish`
  3. `node scripts/rule-report.mjs --root $ROOT --rule demo --model m1 --init --spec-version v1`
  4. 再 `slot-acquire + slot-release`（同 sessionId `S1`，同 model m1）。
  5. 复算第一轮文件哈希，并列两轮目录。
- 预期：`<roundId2>` 与 `<roundId1>` 不同；第一轮文件仍存在且哈希不变；两轮各有一份 `S1.json`，各自 `intervals.length === 1`。
- 判据：第一轮哈希前后相等；`timing/m1/` 下有两个不同 `<roundId>` 子目录。

**TIME-B2｜重叠区间取并集而非相加**
- 覆盖：AC7（「段 > 轮」回归）
- 前置：exec 两段：`[T, T+10min]` 与 `[T+5min, T+15min]`；整轮 `[T-1min, T+16min]`。
- 步骤：
  1. 写两个会话的执行度计时文件（`S1`、`S2`，`kind:"exec"`，各含一个带 `endedAt` 的 interval）。
  2. `--finish` 后读 §5.1 执行度行。
- 预期：执行度 = 15 分钟（900000ms），不是 20 分钟（相加），也不超过整轮 17 分钟。
- 判据：执行度 ms ∈ [899000, 901000]；且 `< 1200000`（相加值）。

**TIME-B3｜同轮多模型计时互不覆盖**
- 覆盖：§6.10、AC6
- 前置：同一 `<roundId>`，m1 与 m2 各占一次槽。
- 步骤：
  1. `slot-acquire --rule demo --model m1 --session-id S1 --kind exec` → `slot-release --model m1 --session-id S1 --outcome ok`
  2. `slot-acquire --rule demo --model m2 --session-id S2 --kind exec` → `slot-release --model m2 --session-id S2 --outcome ok`
  3. 列出 `execution/timing/` 下目录。
- 预期：存在 `timing/m1/<roundId>/exec/S1.json` 与 `timing/m2/<roundId>/exec/S2.json`，各自 `modelId` 正确；互不覆盖。
- 判据：两个路径均存在且 `modelId` 分别等于 m1/m2；两文件 `intervals` 互不混入。

**TIME-B4｜strict 新轮不读平铺旧键，且新写入不覆盖旧键**
- 覆盖：§6.5（strict 新轮不读旧键）、AC14、AC6
- 前置：FIX-B 已 init（strict 新轮，`run.json.strictIndependence:true`）；预先写 `execution/timing/T01-e1.json`（legacy，含 `startedAt` + `meta.kind:"exec"`，记 SHA256 与长度 L_old）。
- 步骤：
  1. `slot-acquire --model m1 --session-id S1 --kind exec` → `slot-release --model m1 --session-id S1 --outcome ok`
  2. 复算 legacy 文件哈希。
  3. 生成报告，读 §5.1 执行度数值与文本。
- 预期：新文件落在 `timing/m1/<roundId>/exec/S1.json`；legacy 哈希不变；strict 轮报告**只计新区间**，不出现 legacy 段，也不出现 double count。
- 判据：legacy 哈希前后相等；执行度 ms 与新区间长度误差 ≤ 1000ms；报告该行不含 `legacy`。

**TIME-B5｜同会话同 kind 多次 acquire → 同一文件多区间，报告只计并集**
- 覆盖：§4.2 L84、§6.12、AC20
- 前置：FIX-B 已 init；同一 sessionId `S1`、同 `kind:"exec"`，连续两轮 `acquire → release`（先 release 再 acquire）。
- 步骤：
  1. `slot-acquire --model m1 --session-id S1 --kind exec` → `slot-release --model m1 --session-id S1 --outcome ok`
  2. 间隔 1 秒后再 `slot-acquire` → `slot-release`（同参数）。
  3. 读 `execution/timing/m1/<roundId>/exec/S1.json`。
  4. 生成报告读 §5.1 执行度。
- 预期：仍只有 1 份 `S1.json`；`intervals.length === 2`；两个区间都有 `endedAt`；报告执行度 = 两区间并集，不是两倍时长。
- 判据：文件数 = 1 + `intervals.length === 2` + 执行度 ≈ 两区间总跨度（不重复计）。

**TIME-B6｜`--outcome timeout` 仍在 release 时刻闭合区间**
- 覆盖：§6.15、AC20
- 前置：FIX-B 已 init；占槽 S1（kind exec）。
- 步骤：
  1. 等待约 2 秒。
  2. `node scripts/rule-exec.mjs slot-release --root $ROOT --rule demo --model m1 --session-id S1 --outcome timeout`
  3. 读 `scheduling.json` 与 `execution/timing/m1/<roundId>/exec/S1.json`。
- 预期：退出码 0；`S1.json` 最近区间有 `endedAt`（≈ release 时刻）；`events` 该条 `action:"release"` 且 `outcome:"timeout"`；报告该段不是「未完成」。
- 判据：`intervals[last].endedAt` 存在且在 release 时刻 ±2 秒内；`events` 含 `outcome:"timeout"`。

**TIME-B7｜同会话不同 kind → 各自独立计时，报告不串段**
- 覆盖：§6.12、AC20
- 前置：FIX-B 已 init；同一 sessionId `S1` 先 exec 后 replay（各自 acquire/release）。
- 步骤：
  1. `slot-acquire --root $ROOT --rule demo --session-id S1 --kind exec --model m1` → `slot-release --root $ROOT --rule demo --model m1 --session-id S1 --outcome ok`
  2. `slot-acquire --root $ROOT --rule demo --session-id S1 --kind replay --model m1` → `slot-release --root $ROOT --rule demo --model m1 --session-id S1 --outcome ok`
  3. 读两个具体路径。
  4. 生成报告读 §5.1 执行度与复述两行。
- 预期：分别存在 `execution/timing/m1/<roundId>/exec/S1.json` 与 `execution/timing/m1/<roundId>/replay/S1.json`；两份文件各自 `kind` 正确、`intervals` 互不相同；报告执行度与复述两段各自取数、不串段。
- 判据：两个含 `<kind>` 的路径均存在；`kind` 分别为 `exec`/`replay`；报告两行数值分别对应各自区间。

**TIME-B8｜legacy 旧键按轮级计入，不摊到模型名下**
- 覆盖：§6.5「legacy（轮级，不按模型拆分）」、AC14
- 前置：构造 **legacy 轮**（`run.json` 无 `strictIndependence`）；手工写 `execution/timing/T01-e1.json`（`meta.kind:"exec"`，含一个带 `endedAt` 的区间，长度 L）；分别对 m1、m2 生成报告。
- 步骤：
  1. `node scripts/rule-report.mjs --root $ROOT --rule demo --model m1`
  2. `node scripts/rule-report.mjs --root $ROOT --rule demo --model m2`
  3. 比较两份报告 §5.1 执行度行的 `legacy` 标注形态与数值。
- 预期：两份报告都出现同一个轮级 `legacy（轮级，不按模型拆分）` 标注，且数值均为 L；不会出现把 L 摊到 `m1` 或 `m2` 名下的独立分段。
- 判据：两份报告该行均含「轮级，不按模型拆分」且执行度数值均 ≈ L；不出现 `m1: L` / `m2: L` 式的按模型拆分文本。

**TIME-N1｜acquire 后不 release → 该段未完成且整体 INCOMPLETE**
- 覆盖：AC8、§4.3 §5.1、§6.4
- 前置：FIX-B 新轮；`slot-acquire --model m1 --session-id S1 --kind exec` 成功，**不** release（`intervals[0]` 无 `endedAt`）。
- 步骤：
  1. `node scripts/rule-report.mjs --root $ROOT --rule demo --model m1 --finish`
  2. 读报告 §5.1 与状态行。
- 预期：执行度该行写「未完成」；整体状态 `INCOMPLETE`（`--finish` 自身退出码仍为 0，状态由报告承载）。
- 判据：报告执行度行含「未完成」且状态行含 `INCOMPLETE`。

**TIME-N2｜缺 endedAt 时不得用收尾时刻补齐**
- 覆盖：§6.4、AC8
- 前置：同 TIME-N1；整轮 `durationMs` 已知。
- 步骤：
  1. 完成 `--finish` 后读执行度行数值。
- 预期：执行度显示「未完成」（无数值）；**不得**出现等于「收尾时刻 − startedAt」的数值；即不重演 [rule-report.mjs:977](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L977) 的 `end: now` 行为。
- 判据：执行度行不含 `ms` 数字；且不存在与 `durationMs - (startedAt-runStart)` 差值 ≤ 1000ms 的数值。

### 4.4 预算（BUD）

**BUD-P1｜`--init --budget 50` 写 budget.json 与 strictIndependence**
- 覆盖：AC9（登记面）、§4.1 §4.2
- 前置：FIX-B，无活动轮。
- 步骤：
  1. `node scripts/rule-report.mjs --root $ROOT --rule demo --model m1 --init --spec-version v1 --budget 50`
  2. 读 `<reportDir>/budget.json` 与 `<reportDir>/run.json`。
- 预期：退出码 0；`budget.json` = `{"limit":50,"spent":0,"warnedAt":null,"entries":[]}`；`run.json.strictIndependence === true`。
- 判据：四字段精确匹配（`warnedAt === null`）+ `strictIndependence === true`。

**BUD-P2｜未给 `--budget` 不设门**
- 覆盖：AC11、§4.3
- 前置：FIX-B，`--init` 不带 `--budget`。
- 步骤：
  1. `node scripts/rule-report.mjs --root $ROOT --rule demo --model m1 --init --spec-version v1`
  2. 造出可收尾数据后 `--finish`。
  3. 读报告 §1。
- 预期：`--finish` 退出码 0；报告写「未设预算」；不因预算改变状态；stdout 无 `BUDGET_WARN`。
- 判据：退出码 0 + 报告含「未设预算」+ 全文无 `BUDGET_` 串。

**BUD-P3｜spent < limit 且有记录可正常收尾**
- 覆盖：§5「spent < limit 且有记录 → 生成报告」、AC9
- 前置：FIX-B，`--init --budget 50`，已 `--add-credits --model m1 --session-id S1 --credits 10`。
- 步骤：
  1. `node scripts/rule-report.mjs --root $ROOT --rule demo --model m1 --add-credits --session-id S1 --credits 10`
  2. `node scripts/rule-report.mjs --root $ROOT --rule demo --model m1 --finish`
  3. 读报告 §1 与 `budget.json`。
- 预期：两条命令退出码 0；`spent=10`；报告 §1 显示 `10/50`。
- 判据：退出码 0 + `spent === 10` + 报告含 `10/50`。

**BUD-N1｜spent ≥ limit → exit 2 BUDGET_EXCEEDED**
- 覆盖：AC9、§4.1 §5
- 前置：FIX-B，`--init --budget 50`。
- 步骤：
  1. `--add-credits --model m1 --session-id S1 --credits 45`
  2. `--add-credits --model m1 --session-id S2 --credits 5`
  3. `--finish`
- 预期：第 1 步退出码 0；第 2 步后 `spent=50`；第 3 步退出码 2 且消息含 `BUDGET_EXCEEDED`；`eval-run.json.finishedAt` 仍为 `null`。
- 判据：`--finish` 退出码 2 + 消息含 `BUDGET_EXCEEDED` + 指针未收尾。

**BUD-N2｜启用预算但无用量记录 → BUDGET_UNMEASURED**
- 覆盖：AC10
- 前置：FIX-B，`--init --budget 50`，未调用 `--add-credits`。
- 步骤：
  1. `node scripts/rule-report.mjs --root $ROOT --rule demo --model m1 --finish`
- 预期：退出码 2；消息含 `BUDGET_UNMEASURED`；本轮未收尾。
- 判据：退出码 2 + 消息关键词 + `finishedAt === null`。

**BUD-N3｜`--budget 0` 被拒**
- 覆盖：AC15、§6.9
- 前置：FIX-B，无活动轮。
- 步骤：
  1. `node scripts/rule-report.mjs --root $ROOT --rule demo --model m1 --init --spec-version v1 --budget 0`
- 预期：退出码 2；不创建报告目录、不写 `eval-run.json`、不写 `budget.json`。
- 判据：退出码 2 且 `docs/reports/evaluation/rule/` 下无本轮目录。

**BUD-N4｜`--credits -1` 被拒**
- 覆盖：AC15、§6.9
- 前置：活动轮 + `--budget 50`，`spent=0`。
- 步骤：
  1. `node scripts/rule-report.mjs --root $ROOT --rule demo --model m1 --add-credits --session-id S1 --credits -1`
  2. 读 `budget.json`。
- 预期：退出码 2；`spent` 仍为 0；`entries` 不新增。
- 判据：退出码 2 + `spent === 0` + `entries.length === 0`。

**BUD-N5｜`--credits abc` 被拒**
- 覆盖：AC15、§6.9
- 前置：同 BUD-N4。
- 步骤：
  1. `node scripts/rule-report.mjs --root $ROOT --rule demo --model m1 --add-credits --session-id S1 --credits abc`
- 预期：退出码 2；不写 `NaN` 到 `budget.json`（`spent` 仍 0）。
- 判据：退出码 2 + `budget.json` 无 `null`/`NaN` + `spent === 0`。

**BUD-N6｜未开轮 `--add-credits` 被拒**
- 覆盖：§4.1「未开轮 → exit 2」、AC10（预算门必须有活动轮）
- 前置：FIX-B，未 `--init`。
- 步骤：
  1. `node scripts/rule-report.mjs --root $ROOT --rule demo --model m1 --add-credits --session-id S1 --credits 5`
- 预期：退出码 2；不凭空创建 `budget.json`。
- 判据：退出码 2 且报告目录下无 `budget.json`。

**BUD-N7｜已收尾轮 `--add-credits` → exit 2 不补账**
- 覆盖：§6.14、AC21
- 前置：FIX-B，`--init --budget 50` 后 `--add-credits 10` 再 `--finish`（轮已收尾）；记录 `budget.json` 的 `spent` 与 SHA256。
- 步骤：
  1. `node scripts/rule-report.mjs --root $ROOT --rule demo --model m1 --add-credits --session-id S2 --credits 5`
  2. 读 `budget.json`。
- 预期：退出码 2；`spent` 仍为 10；`entries` 不新增；`finishedAt` 不变。
- 判据：退出码 2 + `spent === 10` + `entries.length` 不变。

**BUD-N8｜`--credits 1.234`（3 位小数）→ exit 2**
- 覆盖：AC15、§6.9
- 前置：活动轮 + `--budget 50`，`spent=0`。
- 步骤：
  1. `node scripts/rule-report.mjs --root $ROOT --rule demo --model m1 --add-credits --session-id S1 --credits 1.234`
  2. 读 `budget.json`。
- 预期：退出码 2；`spent` 仍为 0；不静默四舍五入。
- 判据：退出码 2 + `spent === 0`。与 BUD-B3（49.99 两位小数合法）共同锁定「最多 2 位」。

**BUD-N9｜活动轮未启用预算时 `--add-credits` → exit 2 `BUDGET_DISABLED`**
- 覆盖：AC21、§4.1 L65、§5「活动轮 + 未启用预算」、§6.14
- 前置：FIX-B 已 `--init`（**不带** `--budget`），活动轮存在；报告目录无 `budget.json`。
- 步骤：
  1. `node scripts/rule-report.mjs --root $ROOT --rule demo --model m1 --add-credits --session-id S1 --credits 5`
  2. 读报告目录。
- 预期：退出码 2；stderr 含 `BUDGET_DISABLED`；不创建 `budget.json`；`spent` 无处落账。
- 判据：退出码 2 + 错误码 `BUDGET_DISABLED` + 无 `budget.json`。

**BUD-B1｜`--credits 45`（90%）输出固定串 `BUDGET_WARN`**
- 覆盖：AC18、§4.1 §4.3
- 前置：`--init --budget 50`，`spent=0`（尚未跨过 90%）。
- 步骤：
  1. `node scripts/rule-report.mjs --root $ROOT --rule demo --model m1 --add-credits --session-id S1 --credits 45`
  2. 观察 stdout 与 `budget.json`；再 `--finish` 后读报告 §1。
- 预期：退出码 0；`spent=45`；`warnedAt` 非空（ISO 时间）；stdout 精确含固定串 `BUDGET_WARN`；报告 §1 亦含 `BUDGET_WARN`。
- 判据：stdout 含 `BUDGET_WARN` + `spent === 45` + `warnedAt !== null` + 报告含 `BUDGET_WARN`。与 BUD-B3（49.99 无超限）区分「告警」与「拒绝」。

**BUD-B2｜实测/估算分列**
- 覆盖：§6.7、§4.3、AC9
- 前置：`--budget 50`；一条 `--credits 2`（无 `--estimated`）、一条 `--credits 3.5 --estimated`。
- 步骤：
  1. 执行两条 `--add-credits`。
  2. `--finish` 后读报告 §1。
- 预期：`spent=5.5`；报告分列「实测 2」「估算 3.5」（或等价两栏），不把估算并入实测。
- 判据：报告同时含「实测」「估算」两词及对应数值；`budget.json.entries[].estimated` 分别为 `false`/`true`。

**BUD-B3｜spent = 49.99 临界可收尾**
- 覆盖：AC9 边界（strict `≥`）
- 前置：`--budget 50`。
- 步骤：
  1. `--add-credits --model m1 --session-id S1 --credits 49.99`
  2. `--finish`
- 预期：退出码 0；报告生成；`spent=49.99`；stdout 含 `BUDGET_WARN`（因 ≥45）。
- 判据：退出码 0 + `spent === 49.99`；与 BUD-N1（=50 被拒）共同锁定 `≥` 的严格边界。

**BUD-B4｜仓内无账单：不得把 token 估算当账单**
- 覆盖：§3 术语「积分」、§6.7、AC10
- 前置：`--init --budget 50`；执行若干 `record`/`replay` 产生 token 用量，但**不**调用 `--add-credits`。
- 步骤：
  1. 执行 `record` 若干次。
  2. 读 `budget.json`。
  3. `--finish`。
- 预期：`entries` 仍为空、`spent=0`；`--finish` 返回 exit 2 `BUDGET_UNMEASURED`；不出现由 token 自动换算的条目。
- 判据：`entries.length === 0` 且无自动生成的 credits；`--finish` 退出码 2。**说明**：仓内无账单字段（[spec §3 术语](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-24-rule-eval-session-orchestration-design.md#L50)），积分真值不可验证，只能验证「不伪造账单」。

**BUD-B5｜跨过 90% 只告警一次，重复追加不再告警**
- 覆盖：AC18、§4.1「首次从 <90% 跨到 ≥90%」、§4.3「重复追加不重复告警」
- 前置：`--init --budget 50`，`spent=0`。
- 步骤：
  1. `--add-credits --model m1 --session-id S1 --credits 45`（首次跨 90%）→ 观察 stdout。
  2. `--add-credits --model m1 --session-id S2 --credits 1`（已 ≥90%）→ 观察 stdout。
  3. `--add-credits --model m1 --session-id S3 --credits 1` → 观察 stdout。
  4. `--finish` 后重生成一次报告，比较两次报告 §1 的 `BUDGET_WARN` 与 `warnedAt`。
- 预期：第 1 次 stdout 含 `BUDGET_WARN`；第 2、3 次 stdout **不含** `BUDGET_WARN`；`spent=47`；`warnedAt` 三次操作后为同一值；报告重生成仍含 `BUDGET_WARN`，且不改变 `warnedAt`。
- 判据：第 1 次命中、第 2/3 次不命中；`spent === 47`；`warnedAt` 全程不变；两次报告均含 `BUDGET_WARN`。

### 4.5 入口纪律（ENTRY）

**ENTRY-P1｜执行度 record 合法 sessionId 与 roundId 落盘**
- 覆盖：§4.2、§4.1、AC12（入口纪律正向对照）
- 前置：FIX-B 已 init；`roundId` = `eval-run.json.reportDir` basename。
- 步骤：
  1. `node scripts/rule-exec.mjs record --root $ROOT --rule demo --task T01 --executor e1 --model m1 --session-id S1 --answer-file <a1.json>`
  2. 读 `execution/runs/m1/<runId>.json` 与 `execution/submissions/m1/*.json` 最新一份。
- 预期：退出码 0；两份文件均含 `sessionId:"S1"` 与 `roundId:<roundId>`。
- 判据：两文件字段精确匹配 `S1` 与同一 `roundId`。

**ENTRY-P2｜理解度 record 合法 sessionId 与 roundId 落盘**
- 覆盖：§4.2、§4.1 `rule-run record`、AC16（正向对照）
- 前置：FIX-C 已 init；`roundId` 已知。
- 步骤：
  1. `node scripts/rule-run.mjs record --root $ROOT --rule demo --question Q1 --answer '["A"]' --model m1 --prompt p1 --context ctx1 --attempt-kind first --session-id S1 --duration-ms 1000`
  2. 读 `understanding/runs/Q1-*.json` 最新一份。
- 预期：退出码 0；run 文件含 `sessionId:"S1"`、`roundId:<roundId>`，`answer` 与输入一致。
- 判据：两字段精确匹配；理解度 runs 计数 +1。

**ENTRY-P3｜judge --stability 三变体 sessionId 互异 → 通过并落盘**
- 覆盖：AC19（正向）、§4.1 §6.11
- 前置：FIX-B；task `T01` 有 1 份 accepted run；先为每个变体占槽以产生稳定性计时区间：
  `node scripts/rule-exec.mjs slot-acquire --rule demo --model m1 --session-id S1 --kind stability --root $ROOT`（`S2`、`S3` 同形，各自一次）；
  三变体输入 `[{variant:"v1",verdict:"pass",sessionId:"S1"},{variant:"v2",...,"S2"},{variant:"v3",...,"S3"}]`。**不依赖 `stability-prompt` 打点**。
- 步骤：
  1. `node scripts/rule-exec.mjs judge --root $ROOT --rule demo --task T01 --model m1 --stability-file $ROOT/stab.json`
  2. 读 `execution/manifest.json` 的 `tasks.T01.models.m1.stability[]`（[spec §4.2](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-24-rule-eval-session-orchestration-design.md#L73)）与三个 `stability` 计时文件。
- 预期：退出码 0；`stability[]` 有 3 项，每项含 `{variant, verdict, sessionId}`，三个 `sessionId` 互异；`elapsedMs` 由该变体的 stability 区间起点到 judge 时刻算出（不读 `stability-prompt` 打点）。
- 判据：数组长度 = 3 + 每项三字段齐全 + `sessionId` 集合大小 = 3 + 每项 `elapsedMs` ≥ 对应区间跨度。

**ENTRY-N1｜执行度 record 缺 `--session-id` → exit 2 且 runs/submissions 零新增**
- 覆盖：AC12、§5
- 前置：FIX-B 已 init；记录 `execution/runs`、`execution/submissions` 的 JSON 总数与 `execution/manifest.json` 的 `stability[]` 长度。
- 步骤：
  1. `node scripts/rule-exec.mjs record --root $ROOT --rule demo --task T01 --executor e1 --model m1 --answer-file <a1.json>`
  2. 重新计数。
- 预期：退出码 2；stderr 提及 `session-id`；runs/submissions 计数均不变；`manifest.stability[]` 不变；`deviations.jsonl` 不计入零新增断言。
- 判据：退出码 2 + runs/submissions 计数不变 + `stability[]` 长度不变。

**ENTRY-N2｜replay 缺 `--session-id` → exit 2 且 replays 零新增**
- 覆盖：AC12
- 前置：存在 run `R1` 与 `replay-input` 打点；记录 `replays/` 计数。
- 步骤：
  1. `node scripts/rule-exec.mjs replay --root $ROOT --rule demo --task T01 --run R1 --replayer r1 --model m1 --items-file <items.json>`
  2. 重新计数 `replays/`。
- 预期：退出码 2；replays 计数不变；`manifest.stability[]` 不变。
- 判据：退出码 2 + replays 计数不变 + `stability[]` 长度不变。

**ENTRY-N3｜judge --stability 某变体缺 sessionId → exit 2**
- 覆盖：AC12、AC19、§6.11
- 前置：FIX-B；先为三个变体各执行一次 `node scripts/rule-exec.mjs slot-acquire --rule demo --model m1 --session-id <Sv> --kind stability --root $ROOT`；三变体输入中第 3 个条目无 `sessionId`；记录 run/submission/replay 计数与 `manifest.stability[]` 长度。
- 步骤：
  1. `node scripts/rule-exec.mjs judge --root $ROOT --rule demo --task T01 --model m1 --stability-file $ROOT/stab-missing.json`
- 预期：退出码 2；错误消息提及稳定性身份缺失；runs/submissions/replays 零新增；`manifest.stability[]` 不变。
- 判据：退出码 2 + 三类计数不变 + `stability[]` 长度不变。**备注**：不要断言存在 `rule-exec stability` 子命令，spec §6.11 已明确没有；也不要用 `stability-prompt` 代替区间打点。

**ENTRY-N4｜理解度批量 `rule-run record --file` 任一条缺 sessionId → 整批 exit 2 零新增**
- 覆盖：AC13、§6.8
- 前置：FIX-C 已 init；`$ROOT/u-batch.json` = `{defaults:{model:"m1",prompt:"p1",context:"ctx1",attemptKind:"first"}, runs:[{question:"Q1",answer:["A"],sessionId:"S1"},{question:"Q1",answer:["B"]}]}`；**第 1 条含合法 `sessionId`，仅第 2 条缺**（defaults 不提供 `sessionId`）；记录 `understanding/runs` 计数。
- 步骤：
  1. `node scripts/rule-run.mjs record --root $ROOT --rule demo --file $ROOT/u-batch.json`
  2. 重新计数。
- 预期：退出码 2；**两条都不落账**（含第 1 条合法项）；理解度 runs 计数不变。
- 判据：退出码 2 + 计数不变（原子性：不允许「第 1 条先写、第 2 条失败」）。

**ENTRY-N5｜`rule-exec replay --file` 任一条缺 sessionId → 整批 exit 2 零新增**
- 覆盖：AC13、§6.8
- 前置：`$ROOT/replays-batch.json` 含 2 条，第 2 条缺 `sessionId`；记录 `replays/` 计数。
- 步骤：
  1. `node scripts/rule-exec.mjs replay --root $ROOT --rule demo --file $ROOT/replays-batch.json`
  2. 重新计数。
- 预期：退出码 2；replays 零新增。
- 判据：退出码 2 + 计数不变。**冲突提示**：现实现项级错误返回 1（[rule-exec.mjs:1496](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L1496)），但「缺 sessionId」按 §6.8 不走项级错误。

**ENTRY-N6｜sessionId 非法字符/超长被拒**
- 覆盖：§4.2 正则 `[A-Za-z0-9._:-]{1,64}`、§4.1「非法 → exit 2」、AC12
- 前置：FIX-C 已 init。
- 步骤：分别执行三次理解度 `record`，`--session-id` 取：
  1. `"bad id"`（含空格）
  2. `"会话一"`（中文）
  3. 65 个 `a`
- 预期：三次退出码均为 2；三次均零新增。
- 判据：三条退出码全 2 + `understanding/runs` 计数不变。

**ENTRY-N7｜理解度单条 record 缺 `--session-id` → exit 2 且 runs 零新增**
- 覆盖：AC16
- 前置：FIX-C 已 init；记录 `understanding/runs` 计数。
- 步骤：
  1. `node scripts/rule-run.mjs record --root $ROOT --rule demo --question Q1 --answer '["A"]' --model m1 --prompt p1 --context ctx1 --attempt-kind first --duration-ms 1000`
  2. 重新计数。
- 预期：退出码 2；stderr 提及 `session-id`；runs 计数不变；`manifest.stability[]` 不变。
- 判据：退出码 2 + runs 计数不变 + `stability[]` 长度不变。

**ENTRY-N8｜judge --stability 三变体 sessionId 重复 → exit 2**
- 覆盖：AC19（负向）、§6.11
- 前置：FIX-B；先为每个变体执行一次 `node scripts/rule-exec.mjs slot-acquire --rule demo --model m1 --session-id <Sv> --kind stability --root $ROOT`（三变体分别 S1/S2/S1）；记录 `manifest.stability[]` 长度。
- 步骤：
  1. `node scripts/rule-exec.mjs judge --root $ROOT --rule demo --task T01 --model m1 --stability-file $ROOT/stab-dup.json`
  2. 读 `execution/manifest.json` 的 `tasks.T01.models.m1.stability[]` 前后值。
- 预期：退出码 2；错误消息提及重复/互异；不写入稳定性记录。
- 判据：退出码 2 + `manifest.stability[]` 不变（或文件内容哈希不变）。

**ENTRY-B1｜长度 64 合法 / 65 非法**
- 覆盖：§4.2 长度边界、AC12
- 前置：FIX-C 已 init。
- 步骤：
  1. `--session-id` = 64 个 `a` 执行理解度 `record`。
  2. `--session-id` = 65 个 `a` 执行理解度 `record`。
- 预期：第 1 次退出码 0 并落盘；第 2 次退出码 2 且不落盘。
- 判据：两次退出码分别为 0/2；仅第一次新增 1 份 run。

**ENTRY-B2｜批量 defaults.sessionId 与逐条覆盖**
- 覆盖：§4.1「`--file` 支持 `defaults.sessionId` 与逐条 `sessionId`」、AC13
- 前置：FIX-C 已 init；`$ROOT/u-batch2.json` 含 `defaults.sessionId:"SD"`，第 1 条不写 `sessionId`，第 2 条写 `"SX"`。
- 步骤：
  1. `node scripts/rule-run.mjs record --root $ROOT --rule demo --file $ROOT/u-batch2.json`
  2. 读两份 run 的 `sessionId`。
- 预期：两条均成功；第 1 条落 `SD`，第 2 条落 `SX`（逐条优先）；不因 `defaults` 存在而放宽 AC13 的缺失判据。
- 判据：两份 run 的 `sessionId` 分别为 `SD`、`SX`。

## 5 覆盖账（AC ↔ 用例）

| AC | 覆盖用例 | 状态 |
|---|---|---|
| AC1 | SLOT-P1、SLOT-P2、SLOT-N1 | 已覆盖 |
| AC2 | SLOT-B1、SLOT-B2、SLOT-B3、SLOT-N2、SLOT-N3 | 已覆盖 |
| AC3 | IND-P1、IND-P3、IND-B1 | 已覆盖 |
| AC4 | IND-N1、IND-N2、IND-N3 | 已覆盖 |
| AC5 | IND-P2、IND-N4 | 已覆盖 |
| AC6 | TIME-P1、TIME-B1、TIME-B3 | 已覆盖 |
| AC7 | TIME-P2、TIME-B2 | 已覆盖 |
| AC8 | TIME-N1、TIME-N2 | 已覆盖 |
| AC9 | BUD-P1、BUD-P3、BUD-N1、BUD-B2、BUD-B3 | 已覆盖 |
| AC10 | BUD-N2、BUD-N6、BUD-B4 | 已覆盖 |
| AC11 | BUD-P2 | 已覆盖 |
| AC12 | ENTRY-P1、ENTRY-N1、ENTRY-N2、ENTRY-N3、ENTRY-N6、ENTRY-B1 | 已覆盖 |
| AC13 | ENTRY-N4、ENTRY-N5、ENTRY-B2 | 已覆盖 |
| AC14 | TIME-P3、TIME-B4、TIME-B8 | 已覆盖 |
| AC15 | BUD-N3、BUD-N4、BUD-N5、BUD-N8 | 已覆盖 |
| AC16 | ENTRY-P2、ENTRY-N7 | 已覆盖 |
| AC17 | IND-B2（legacy）、IND-N2（strict） | 已覆盖 |
| AC18 | BUD-B1、BUD-B5 | 已覆盖 |
| AC19 | ENTRY-P3、ENTRY-N3、ENTRY-N8 | 已覆盖 |
| AC20 | TIME-P1、TIME-B5、TIME-B6、TIME-B7、SLOT-N4、SLOT-N5 | 已覆盖 |
| AC21 | BUD-N9、BUD-N7 | 已覆盖 |

未覆盖项：无。AC1–AC21 全部至少一条用例覆盖。

**不可测点（明示）**

| 点 | 为何不可测 | 已用什么替代判据 |
|---|---|---|
| 三个 sessionId 是否真来自三个会话 | 机检只能比较字符串是否重复（[spec §6.3](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-24-rule-eval-session-orchestration-design.md#L114)），无进程/上下文指纹 | IND-B1 只断言报告文案不得宣称「已验证真实独立性」 |
| 积分真值 | 仓内无账单字段，credits 由编排方手填（[spec §3](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-24-rule-eval-session-orchestration-design.md#L50)） | BUD-B4 断言系统不自动造账单；BUD-B2 断言实测/估算分列 |
| 并发重试 3 次 | 外部只能看最终退出码，看不到内部尝试次数 | SLOT-B4 只断言 exit 2 与状态不变 |
| 旧平铺键的轮级归属 | 旧键无 `modelId`，只能整轮计入；具体如何并入 §5.1 数值由实现决定 | TIME-P3/B8 只断言标注与数值一致、不按模型拆分 |

## 6 给开发的建议（不改 spec 正文，只提意见）

### 6.1 第 1 轮 15 条的处理结果

| # | 原建议 | 状态 | 依据 |
|---|---|---|---|
| 1 | 槽位命令无落点 | 已解决 | §4.1 新增 `slot-acquire`/`slot-release`（L62-63）；§9 白名单提醒（L169） |
| 2 | `rule-report budget` 子命令冲突 | 已解决 | 改为 flag `--add-credits`（L65） |
| 3 | 计时路径/写入口径冲突 | 已解决 | 槽位生命周期写（L62-63、L81-86）；§6.5 仅 legacy 轮回退（L121） |
| 4 | `endedAt` 写入者未定义 | 已解决 | §6.4「唯一写入者是 `slot-release`」（L120） |
| 5 | AC12 与 deviations 冲突 | 已解决 | §5 L105 / §6.16 L132 / AC12：deviations 不计入零新增 |
| 6 | 批量入口与退出码 | 已解决（spec），实现待办 | §6.8（L122）；现实现 rule-run 批量「单条失败只记该项」（[rule-run.mjs:758](file:///d:/Seed/retro-skills/scripts/rule-run.mjs#L758)）需改 |
| 7 | stability 命令不存在 | 已解决 | §4.1 L61、§6.11 L125、§11.7 L193 |
| 8 | finish 门序未定义 | 已解决 | §4.1 L66 |
| 9 | 告警阈值/文案不可判定 | 已解决 | 90% + `BUDGET_WARN`（L65、L94、AC18） |
| 10 | 重试次数不可观察 | 已解决 | §6.13「重试 3 次是内部约束，不作为 AC」（L129） |
| 11 | §6.3 文案漂移风险 | 已解决 | §6.3 固定串（L119） |
| 12 | 旧轮 §4.3 与 §10 冲突 | 已解决 | §4.3 L93 + §6.6 L122 + AC17 |
| 13 | 槽位拒绝是否入账 | 已解决 | §4.2 L80 + §5 L103 |
| 14 | legacy 双读口径 | 已解决 | §6.5 L121 legacy 轮专读 + 轮级 |
| 15 | §9 锚点行号漂移 | 已解决 | §9 已改 1147（stability）（L164） |

### 6.2 第 2 轮 11 条的处理结果

| 原条目 | 状态 | 依据 |
|---|---|---|
| sessionId 真伪不可审计 | 转为不可测限制（R1），非 spec 缺陷 | §6.3 定义即「只能发现重复」 |
| §6.1 重试/临时文件不可观察 | 已解决 | §6.13（L129）明确不作 AC |
| N1 `slot-acquire` 缺 `--model` | 已解决 | §4.1 L62 必填 `--model`、缺 → exit 2 |
| N2 同会话多 kind 覆盖计时 | 已解决 | §4.2 L84-86 `intervals[]` + §6.12 L128 按 kind 分目录 |
| N3 新旧键不同构 | 已解决 | §6.5 L121 改为目录层 + 轮级归属、不做同键比较 |
| N4 稳定性落盘对象未定义 | 已解决 | §4.2 L73 `manifest.json` 的 `stability[]` |
| N5 `strictIndependence` 读取源 | 已解决 | §4.2 L72「读取源唯一：报告目录 `run.json`」 |
| N6 已收尾轮 `--add-credits` | 已解决 | §4.1 L65 + §6.14 L130 → exit 2 |
| N7 `BUDGET_WARN` 频次 | 已解决 | §4.1 L65 / §4.3 L94 首次跨越写 `warnedAt`；报告由 `warnedAt` 决定不漂移（R7 关闭） |
| N8 `--credits` 小数位 | 已解决 | §6.9 L125「超过 2 位小数 → exit 2」 |
| N9 timeout 的 `endedAt` 语义 | 已解决 | §6.15 L131 release 时刻闭合，事件记 outcome |

### 6.3 第 3 轮 7 条的处理结果（全部关闭）

| 原条目 | 状态 | 依据 |
|---|---|---|
| R1 sessionId 真伪不可审计 | 已书面接受（不计待修） | §6.3 L119 明确机检边界；IND-B1 约束文案 |
| R2 旧键归属与 kind 目录 | 已解决 | §4.2 L81-86 路径补 `<kind>`；§6.5 L121 仅 legacy 轮回退、轮级计入并标「legacy（轮级，不按模型拆分）」 |
| R3 活动轮未启用预算 | 已解决（新增 AC21） | §4.1 L65 / §5 L107 / AC21：`BUDGET_DISABLED` |
| R4 `active` 缺 `modelId` | 已解决 | §4.2 L76-78 active 与 events 都带 `modelId`；§4.1 L63 校验 `modelId+sessionId` |
| R5 同 kind 再占顺序 | 已解决 | §4.1 L62 / §6.12 L128：未 release 再占 → exit 2 `SESSION_ACTIVE` |
| R6 AC12 写入面 | 已解决 | §6.16 L132 + AC12：写入面含 `manifest.stability[]`，`deviations.jsonl` 不计入 |
| R7 `BUDGET_WARN` 重生成 | 已解决 | §4.2 L87 `warnedAt` + §4.3 L94 由 `warnedAt` 决定 |

**剩余未解决建议：0 条；全过、无问题（本轮无未解决项）。** R1 已按用户口径计入「已书面接受」，不再作为待修项；本轮无新增未解决条目。

### 6.4 本轮审计 9 项处置

| 审计项 | 处置 |
|---|---|
| P1-4 稳定性区间来源 | ENTRY-P3/N3/N8 前置改为逐变体 `slot-acquire --kind stability`，注明 judge 按区间起点算 `elapsedMs` |
| P1-8 批量夹具 | ENTRY-N4 第 1 条含合法 `sessionId`，仅第 2 条缺；保留「第 1 条也不落账」 |
| P1-9 计时路径 | §2.1 与 TIME-P2 补 `<kind>` 段 |
| P2-6 并发断言 | SLOT-B1 改为「恰好 4 个 0，其余 3 或 2」 |
| P2-7 SLOT-B4 | 标注「记录项，不计入 AC2 覆盖」，AC2 覆盖改为 B1/B2/B3/N2/N3 |
| P2-8 自检结论 | 改为「全过、无问题（本轮无未解决项）」 |
| P2-11 replay 重复 | 新增 IND-N4；AC5 覆盖改为 IND-P2 + IND-N4 |
| 预算错误码 | BUD-N6/N7 只断言 exit 2；仅 BUD-N9 断言 `BUDGET_DISABLED` |
| `--add-credits --model` | 全部命令补 `--model m1` |

### 6.5 实现侧提醒（不计入未解决条数）

`rule-report` 需补 `--add-credits` 到 flag 解析（[rule-report.mjs:1072-1085](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L1072-L1085)）；`rule-exec` 子命令白名单需补 `slot-acquire`/`slot-release`（[rule-exec.mjs:1745](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L1745)）；`rule-run` 批量需从「逐项失败累计」改为「先全量校验再统一落盘」（[rule-run.mjs:758-810](file:///d:/Seed/retro-skills/scripts/rule-run.mjs#L758-L810)）。

## 7 附录：本席清单自检（10 项）

| # | 条目 | 原文摘句（非空） | 判定 |
|---|---|---|---|
| 1 | 输入空间核对 | §4.1：「`rule-run record`（理解度） \| `--session-id <id>`（必填）；`--file` 支持 `defaults.sessionId` 与逐条 `sessionId`」 | hit |
| 2 | 状态与转移核对 | §5：「活动轮 \| 同一 triad 出现重复 `sessionId` \| 该份仍落账，报告标「独立性未证明」；strict 轮整体 INCOMPLETE」 | hit |
| 3 | 失败面核对 | §6.8：「批量只存在于 `rule-run record --file`（理解度）与 `rule-exec replay --file`（复述）；`rule-exec record` 保持单条。」 | hit |
| 4 | 判据来源核对 | AC18：「`--init --budget 50` 后 `--add-credits 45` → stdout 含固定串 `BUDGET_WARN`」 | hit |
| 5 | 确定性核对 | §6.4：「只有 `startedAt` 没有 `endedAt`（会话未 `slot-release`）→ 该段「未完成」……`endedAt` 的唯一写入者是 `slot-release`。」 | hit |
| 6 | 回归资产核对 | §6.5：「只允许 **legacy 轮**（`run.json` 无 `strictIndependence`）回退旧键；strict 新轮不读旧键。旧键无 model/round，其区间按「轮级」计入并标 `legacy（轮级，不按模型拆分）`」 | hit |
| 7 | 判别力核对 | AC17：「legacy 旧轮缺 `sessionId`：报告生成成功、退出码 0、文本「未证明」且状态非 INCOMPLETE；同条件 strict 新轮 → `INCOMPLETE`、退出码 1」 | hit |
| 8 | 盲点雷达核对 | §6.3：「机检只能发现「同一 triad 重复」，不能证明三个 id 真来自三个会话；报告必须写「已登记，不等于已审计」」 | hit |
| 9 | 覆盖账核对 | 本文 §5 覆盖账：AC1–AC21 逐条列出覆盖用例，未覆盖项写「无」 | hit |
| 10 | 出题分支覆盖核对 | 本文覆盖分支 = SLOT / IND / TIME / BUD / ENTRY 5 组，共 63 条（正例 14 / 负例 28 / 边界 21） | hit |

**问题项**：全过、无问题（本轮无未解决项）。前 3 轮建议全部关闭（含 1 条转为书面接受的不可测限制），本轮审计 9 项已按项收紧；因此不适用「诊断出问题」的表述。

**依据锚计数与来源**：本文件结论均带锚，锚覆盖修订后 spec 与其引用的 4 个代码/测试文件（`scripts/lib/timing.mjs`、`scripts/rule-report.mjs`、`scripts/rule-exec.mjs`、`scripts/rule-run.mjs`），满足「≥2 个不同文件」。
