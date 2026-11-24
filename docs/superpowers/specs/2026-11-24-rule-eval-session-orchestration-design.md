# rule-eval 会话级编排与预算门设计

> 状态：待评审｜日期：2026-11-24｜需求来源：本对话已确认的 PRD 补充（4 并发调度、积分预算、独立性可审计、计时可复现）
> 关联 PRD：[20261124141524-rule-eval-process-autonomy.md](file:///d:/Seed/retro-skills/docs/prd/20261124141524-rule-eval-process-autonomy.md)
> 测试用例文件：`docs/superpowers/specs/2026-11-24-rule-eval-session-orchestration-design-testcase.md`

## 1 背景与目标

2026-11-24 的评测轮暴露四个工程缺口：

1. 「3 个独立上下文」没有机检判据，复述 27 份在 80 秒内落盘，无法证明独立性（[PRD §1 P-E](file:///d:/Seed/retro-skills/docs/prd/20261124141524-rule-eval-process-autonomy.md)）。
2. 计时键不带模型/轮次，GLM 轮覆盖 DeepSeek 轮：`T01-E1.json` 的 `previous=04:03:03Z`、当前 `startedAt=05:14:16Z`；`batch-1.json` 的 `previous=03:59:01Z`、当前 `04:59:11Z`。
3. 分段时长按「段首打点 → 收尾」计算，四段相加 770688ms 大于整轮 452289ms，不能当净耗时。
4. 没有积分预算门；PRD 原估 20–30 min，与历史 39 次调用轮 12.1 min / 49 积分矛盾（[script-first PRD:7](file:///d:/Seed/retro-skills/docs/prd/20261121130746-rule-eval-script-first/index.md#L7)）。

目标：

- G1：4 并发可机检——同一时刻在飞 ≤4，峰值与调度事件可复核。
- G2：独立性可审计——同题/同 run 的三份判断必须来自三个不同 `sessionId`。
- G3：计时可复现——同一规则连续两轮互不覆盖；分段用互斥区间并集，不再出现「段 > 轮」。
- G4：预算可控——开轮登记积分上限，收尾前超限拒绝；报告给出已用/上限。
- G5：在上述约束下，整轮目标 <10 min、积分 ≤50（时间/积分是目标值，不是本 spec 的验收测量值）。

## 2 范围与非目标

**范围（本 spec 要设计的机器改动）**

| 编号 | 内容 | 对应 PRD |
|---|---|---|
| S1 | `sessionId` 落盘与三份互异机检（理解度 `rule-run record`、执行 `rule-exec record`、复述 `replay`、稳定性 `judge --stability`） | R6 |
| S2 | 计时键加 `modelId`/`roundId`，分段改互斥区间 | R8、§5.4.5 |
| S3 | 积分预算门 `--budget` 与报告预算行 | R7 |
| S4 | 4 槽调度账本（`slot-acquire` / `slot-release`）与峰值校验 | §5.4 |
| S5 | SKILL 编排协议：LPT + 依赖队列 + 4 槽命令 | R3 |

**非目标**

- 不做自动 spawn 子代理的调度守护进程；调度仍由编排方执行，机器只提供发号/记账/校验命令。
- 不实现 R1（`--reopen`）、R2（`--current-model`）、R5（生成器指纹）；它们是独立任务。
- 不改判分口径、不改五项执行度定义、不改答案键。
- 不把积分换算写死；仓内无账单字段，换算率只作估算。
- 不迁移历史证据；旧数据按 legacy 读取，不允许崩溃。

## 3 术语

- **会话（session）**：一次独立的 agent 上下文；由 `sessionId` 标识。同一会话可连续处理多个作答项。
- **三份互异（triad-distinct）**：同一被测对象的三份判断分别来自三个不同 `sessionId`。被测对象包括：一道理解题、一个执行任务、一条 run、一个稳定性任务。
- **槽位（slot）**：并发许可。上限 4；拿到槽位才能派发会话。
- **轮次（round）**：一次 `--init` 到 `--finish` 的评测周期；`roundId` 取报告目录名。
- **积分（credit）**：平台账单侧计量单位；仓内无对应字段，本 spec 只定义登记与闸门，不负责换算真值。

## 4 输入与输出

### 4.1 CLI 契约

| 命令 | 新增参数 | 行为 | 失败 |
|---|---|---|---|
| `rule-exec record` | `--session-id <id>`（必填） | 单条提交写入 `sessionId`、`roundId` | 缺失/非法 → exit 2 |
| `rule-run record`（理解度） | `--session-id <id>`（必填）；`--file` 支持 `defaults.sessionId` 与逐条 `sessionId` | 写入理解度 run 的 `sessionId`、`roundId` | 单条缺失/非法 → exit 2；批量任一条缺失 → 整批 exit 2、零落账 |
| `rule-exec replay` | `--session-id <id>`（必填）；`--file` 支持 `defaults.sessionId` 与逐条 | 写入 replay 的 `sessionId`、`roundId` | 同上 |
| `rule-exec judge --stability` | 每个变体条目必须带 `sessionId`；该变体须已有 `slot-acquire --kind stability --session-id` 的计时区间 | 校验三变体互异，按区间起点到 judge 时刻算 `elapsedMs`，结果写入 `manifest.stability[]` | 缺 `sessionId`/重复/缺区间 → exit 2 |
| `rule-exec slot-acquire` | `--rule --model <id> --session-id --kind understanding\|exec\|replay\|stability` | 原子占槽；向该 `(model,kind,session)` 计时文件追加未闭合区间；`active` 条目写 `modelId`；成功输出 `{active, peak}` | 4 个在飞 → exit 3 `SLOTS_FULL`；同 `sessionId` 重复/同 kind 未 release 再占 → exit 2 `SESSION_ACTIVE`；缺 `--model` → exit 2 |
| `rule-exec slot-release` | `--rule --model <id> --session-id --outcome ok\|fail\|timeout` | 释放槽位；闭合该会话最近一个未闭合区间 | 未占槽 / `modelId` 或 `sessionId` 不匹配 → exit 2 |
| `rule-report --init` | `--budget <n>`（可选；给了才启用预算门） | 写 `budget.json`（`limit`、`spent=0`、`entries=[]`、`warnedAt:null`）；`run.json` 写 `strictIndependence:true` | `n` 非正数 → exit 2（在建目录之前校验） |
| `rule-report --add-credits` | `--rule --model <id> --session-id <id> --credits <n> [--estimated]` | 仅活动轮且预算已启用可写；追加用量；首次跨 90% 写 `warnedAt` 并输出 `BUDGET_WARN` | 未开轮/已收尾/已放弃 → exit 2；未启用预算 → exit 2 `BUDGET_DISABLED`；非法数值 → exit 2 |
| `rule-report --finish` | 无新增 | 顺序：活动轮存在 → 未收尾 → 预算门 → 规则 hash/判定 → 生成报告 | `spent ≥ limit` → exit 2 `BUDGET_EXCEEDED`；启用了预算但无任何用量记录 → exit 2 `BUDGET_UNMEASURED` |

### 4.2 数据形态

- `understanding/runs/<model>/...`、`execution/runs/<model>/<runId>.json`、`submissions/...`、`replays/...`、稳定性记录新增：
  `sessionId: string`（`[A-Za-z0-9._:-]{1,64}`）、`roundId: string`。
- `run.json` 新增 `strictIndependence: true`（新轮）；旧轮无此字段 = legacy 模式。**读取源唯一：报告目录的 `run.json`**，不从 `eval-run.json` 推断。
- 稳定性记录不在独立文件，写在 `execution/manifest.json` 的 `tasks.<tid>.models.<model>.stability[]`，每项 `{ variant, verdict, sessionId }`。
- `execution/scheduling.json`：
  ```json
  { "limit": 4, "active": [{ "sessionId": "...", "modelId": "...", "kind": "exec", "startedAt": "..." }],
    "peak": 3, "events": [
      { "sessionId": "...", "modelId": "...", "kind": "exec", "action": "acquire|release|reject|stale-release", "at": "..." } ] }
  ```
  拒绝占槽只写 `action:"reject"`，不改 `active` 与 `peak`。
- 计时不再由派发命令写，而由槽位生命周期写。文件路径：
  `understanding/timing/<modelId>/<roundId>/<kind>/<sessionId>.json`、
  `execution/timing/<modelId>/<roundId>/<kind>/<sessionId>.json`。
  文件形态：`{ "modelId": "...", "roundId": "...", "kind": "...", "sessionId": "...",
  "intervals": [{ "startedAt": "...", "endedAt": "..." }, { "startedAt": "..." }] }`。
  `slot-acquire` 追加未闭合区间；`slot-release` 闭合最近一个未闭合区间（`timeout` 也按 release 时刻闭合，事件记 outcome）。同一会话必须 release 后才能再次 acquire；跨多次 acquire/release → 同一文件多区间，分段 = 区间并集。
- 报告目录 `budget.json`：`{ "limit": 50, "spent": 37.8, "warnedAt": "..." | null, "entries": [{ "credits": 1.2, "sessionId": "...", "estimated": true, "at": "..." }] }`。

### 4.3 报告输出

- §1 新增「独立性与调度」行：三份互异通过数/应检数、并发峰值、积分 `spent/limit`。
- §5.1 分段 = 各会话计时文件 `intervals[]` 的并集；任一会话存在未闭合区间 → 该段「未完成」。
- 任一必检 triad 缺 `sessionId` 或重复 → 该维度「独立性未证明」。`strictIndependence:true` 的新轮整体状态 `INCOMPLETE`；legacy 旧轮只写「未证明」，不改状态、不阻断生成（退出码仍为 0）。
- 预算启用且 `spent ≥ limit` → `BUDGET_EXCEEDED`；启用但无记录 → `BUDGET_UNMEASURED`；`spent ≥90%×limit` 时报告固定写 `BUDGET_WARN`（由 `warnedAt` 决定，重生成不漂移）；CLI 只在 `--add-credits` 首次跨过 90% 时输出一次。
- 退出码统一：`--finish` 只要报告成功生成（含 INCOMPLETE / FAIL）→ exit 0；`--finish` 被预算门或参数门拦下 → exit 2。单独运行 `rule-report` 重生成报告时，报告为 FAIL 或 INCOMPLETE → exit 1。

## 5 状态与转移

| 当前态 | 事件 | 动作 | 次态 |
|---|---|---|---|
| 活动轮 | `slot-acquire` 且 active < 4 | 追加 active，peak 更新 | 占槽 |
| 占槽 | `slot-release` | 移除 active，写事件 | 空闲 |
| 活动轮 | `slot-acquire` 且 active = 4 | 拒绝，exit 3，events 写 `reject`，不改 active/peak | 活动轮 |
| 活动轮 | `record/replay/stability` 带合法 `sessionId` | 落盘并写 `roundId` | 活动轮 |
| 活动轮 | record/replay 缺 `sessionId` | exit 2，runs/submissions/replays 零新增（允许 deviations 追加） | 活动轮 |
| 活动轮 | 同一 triad 出现重复 `sessionId` | 该份仍落账，报告标「独立性未证明」；strict 轮整体 INCOMPLETE | 活动轮 |
| 活动轮 | `--add-credits` 且未启用预算 | exit 2 `BUDGET_DISABLED` | 活动轮 |
| 活动轮 | `--add-credits` | 追加用量，累计 spent；首次 ≥90% 写 `warnedAt` 并输出 `BUDGET_WARN` | 活动轮 |
| 活动轮 | `--finish` 且预算未启用 | 跳过预算门 | 已收尾 |
| 活动轮 | `--finish` 且 spent < limit 且有记录 | 生成报告 | 已收尾 |
| 活动轮 | `--finish` 且 spent ≥ limit | exit 2 `BUDGET_EXCEEDED` | 活动轮 |
| 活动轮 | `--finish` 且启用预算但无记录 | exit 2 `BUDGET_UNMEASURED` | 活动轮 |
| 已收尾 | 重生成报告 | 只读本轮数据 | 已收尾 |

## 6 失败面与边界

1. **并发竞争**：两个 `slot-acquire` 同时读改写 `scheduling.json` → 用临时文件 + 原子 rename + 重试（最多 3 次）；仍失败 exit 2。
2. **槽位泄漏**：会话异常退出未 `slot-release` → `slot-acquire` 提供 `--stale-after <seconds>`（默认 600）把超时 active 标 `stale` 并释放，事件记 `stale-release`。
3. **sessionId 伪造**：机检只能发现「同一 triad 重复」，不能证明三个 id 真来自三个会话；报告必须写「已登记，不等于已审计」，不得宣称「已验证真实独立性」。
4. **计时缺失**：只有 `startedAt` 没有 `endedAt`（会话未 `slot-release`）→ 该段「未完成」，整体 `INCOMPLETE`；不得用「收尾时刻」补齐。`endedAt` 的唯一写入者是 `slot-release`。
5. **旧计时键**：平铺的 `timing/<key>.json` 仍可读，标 `legacy`。只允许 **legacy 轮**（`run.json` 无 `strictIndependence`）回退旧键；strict 新轮不读旧键。旧键无 model/round，其区间按「轮级」计入并标 `legacy（轮级，不按模型拆分）`，不得摊到某个模型名下。
6. **旧数据无 sessionId**：`run.json` 无 `strictIndependence` = legacy；报告写「未证明」但不改状态、不阻断生成。新轮 `strictIndependence:true` 才判 `INCOMPLETE`。读取源只认报告目录 `run.json`。
7. **预算换算**：`--add-credits` 的 `credits` 由编排方提供；`--estimated` 标记估算。仓内不得把 token 估算当账单；报告分列「实测/估算」。
8. **批量入口**：批量只存在于 `rule-run record --file`（理解度）与 `rule-exec replay --file`（复述）；`rule-exec record` 保持单条。批量的 `sessionId` 缺失属**整批前置缺失**：先全量校验，再统一落盘，任一条缺失 → exit 2、零新增。`replay --file` 的项级错误仍按现有语义返回 1，但「缺 sessionId」不走项级错误。
9. **预算数值**：`--budget 0`、`--credits` 负数或非数、`--credits` 超过 2 位小数 → exit 2；允许整数或 1–2 位小数。
10. **多模型同轮**：`roundId` 相同、`modelId` 不同 → 计时路径不同，不互相覆盖；报告按模型取数。
11. **稳定性入口**：仓内没有独立 `stability` 子命令；稳定性会话身份由 `judge --stability` 的变体条目携带，三个变体 `sessionId` 必须互异，缺失/重复 → exit 2；结果写入 `manifest.json` 的 `stability[]`。
12. **同会话多角色**：一个会话先后承担 exec / replay / stability → 按 `kind` 分目录，各有一份计时文件。同一 `(sessionId, kind)` 必须 `slot-release` 后才能再次 `slot-acquire`；未释放再占 → exit 2 `SESSION_ACTIVE`。
13. **重试次数不可观察**：§6.1 的「重试 3 次」是内部实现约束，不作为 AC；对外只断言最终 exit 2 与账本不变。
14. **已收尾轮用量**：`--add-credits` 只在活动轮且预算已启用时可用；已收尾/已放弃/未启用 → exit 2，不补账。
15. **timeout 闭合**：`--outcome timeout` 仍在 release 时闭合区间（计入耗时），事件 `action:"release"` 且 `outcome:"timeout"`；stale 释放用检测时刻闭合，事件 `stale-release`。
16. **AC12 的写入面**：只查 `runs/`、`submissions/`、`replays/` 与 `manifest.json.stability[]`；`deviations.jsonl` 不计入零新增断言。

## 7 可观察的验收判据

| # | 判据 | 判定方式 |
|---|---|---|
| AC1 | 连续 4 次 `slot-acquire` 成功，第 5 次 exit 3；释放一个后第 6 次成功 | CLI 退出码 + `scheduling.json.peak` |
| AC2 | `scheduling.json` 的 `peak ≤ 4`，且 `active` 从不出现 5 条 | 读文件断言 |
| AC3 | 同题 3 份 run 的 `sessionId` 两两不同 → 报告「独立性已证明」 | 报告文本/字段 |
| AC4 | 同题 3 份 run 有重复 `sessionId` → 报告「独立性未证明」，整体 `INCOMPLETE` | 报告状态 |
| AC5 | 同 run 3 份 replay 的 `sessionId` 两两不同 → 复述维度已证明 | 报告文本/字段 |
| AC6 | 计时文件路径含 `modelId` 与 `roundId`；同规则同模型跑两轮，第一轮文件仍在且内容不变 | 文件存在性 + 内容比较 |
| AC7 | 四段时长均为区间并集，满足「任一段 ≤ 整轮」 | 报告 §5.1 数值 |
| AC8 | 某段缺 `endedAt` → §5.1 写「未完成」，状态 `INCOMPLETE`；`--finish` 成功生成报告 → exit 0 | 报告状态 + 退出码 |
| AC9 | `--init --budget 50` 后 `--add-credits 45` → 告警；再 `--add-credits 5` → `--finish` exit 2 `BUDGET_EXCEEDED` | CLI 退出码 + 报告 |
| AC10 | 启用预算但无 `--add-credits` → `--finish` exit 2 `BUDGET_UNMEASURED` | CLI 退出码 |
| AC11 | 未给 `--budget` → 不设门，报告写「未设预算」 | 报告文本 |
| AC12 | `record` / `replay` / `judge --stability` 缺 `sessionId` → exit 2；runs / submissions / replays 零新增（允许 `deviations.jsonl` 追加一条） | CLI 退出码 + 目录计数 |
| AC13 | 批量 `rule-run record --file` 或 `rule-exec replay --file` 任一条缺 `sessionId` → 整批 exit 2、零新增 | CLI 退出码 + 目录计数 |
| AC14 | 旧平铺计时键仍可被读取并标 `legacy`，不崩溃 | 报告生成成功 + 文本 |
| AC15 | `--budget 0` / `--credits -1` / `--credits abc` / `--credits 1.234` → exit 2 | CLI 退出码 |
| AC16 | 理解度 `rule-run record` 缺 `--session-id` → exit 2，理解度 runs 零新增 | CLI 退出码 + 目录计数 |
| AC17 | legacy 旧轮缺 `sessionId`：报告生成成功、重生成退出码 0、文本「未证明」且状态非 INCOMPLETE；同条件 strict 新轮 → `INCOMPLETE`，重生成退出码 1，`--finish` 仍为 0 | 报告文本 + 退出码 |
| AC18 | `--init --budget 50` 后 `--add-credits 45` → stdout 含固定串 `BUDGET_WARN` | stdout 文本 |
| AC19 | `judge --stability` 三变体 `sessionId` 有重复 → exit 2；三者互异 → 通过并落盘 | CLI 退出码 + 文件字段 |
| AC20 | `slot-acquire --model` 追加未闭合区间、`slot-release` 闭合最近区间；路径含 `modelId/roundId/kind/sessionId`，同会话同 kind 多区间合并且不重复计时 | 文件字段 + 报告 §5.1 |
| AC21 | 活动轮未启用预算时 `--add-credits` → exit 2 `BUDGET_DISABLED`；已收尾轮同命令 → exit 2 | CLI 退出码 |

## 8 测试

测什么、为什么：

- 并发槽位：验证上限是硬约束，不靠人自觉（AC1–AC2）。
- 独立性：验证「三份互异」是机检而非口头声明（AC3–AC5）。
- 计时：验证跨轮不覆盖、分段不再嵌套（AC6–AC8、AC14）。
- 预算：验证超限与未测量都能拦住收尾（AC9–AC11、AC15）。
- 入口纪律：验证缺 `sessionId` 不被默认值掩盖（AC12–AC13）。

用例文件：`docs/superpowers/specs/2026-11-24-rule-eval-session-orchestration-design-testcase.md`（由 senior-sdet 独立编写，本 spec 不内联用例）。

## 9 依据锚

- 计时唯一入口：[timing.mjs:5-28](file:///d:/Seed/retro-skills/scripts/lib/timing.mjs#L5-L28)（`timingFile` / `stampStart`）；分段现状 [rule-report.mjs:968-978](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L968-L978)（段末一律取 `now`）。
- 执行派发打点键：[rule-exec.mjs:1115](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L1115-L1115)（exec）、[rule-exec.mjs:1147](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L1147-L1147)（stability）。
- 提交落盘结构：[rule-exec.mjs:321-363](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L321-L363)（submission 字段与 attempt 键）。
- 复述落盘：[rule-exec.mjs:722-738](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L722-L738)。
- 理解度批量入口：[rule-run.mjs:64](file:///d:/Seed/retro-skills/scripts/rule-run.mjs#L64-L64)（`recordRun`）、[rule-run.mjs:753-775](file:///d:/Seed/retro-skills/scripts/rule-run.mjs#L753-L775)（`--file` 读取）。
- 稳定性入口：[rule-exec.mjs:1124](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L1124-L1124)（`stability-prompt`）、[rule-exec.mjs:1593-1625](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L1593-L1625)（`judge --stability` 与三变体时长）。
- 子命令白名单：[rule-exec.mjs:1745](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L1745-L1745)（新增 `slot-acquire`/`slot-release` 必须同步）。
- 开轮/收尾：[rule-report.mjs:918-955](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L918-L955)、[rule-report.mjs:1034-1070](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L1034-L1070)。
- 理解度批量开始时间：[SKILL.md:68](file:///d:/Seed/retro-skills/skills/rule-eval/SKILL.md#L68)（`batch-1.json` 作为批次开始）。
- 需求原文：本对话「A」（用户确认 4 并发）与 PRD [§5.4](file:///d:/Seed/retro-skills/docs/prd/20261124141524-rule-eval-process-autonomy.md#L168-L216)。

## 10 依赖与风险

| 依赖/风险 | 说明 | 缓解 |
|---|---|---|
| 报告生成依赖新字段 | 现有测试夹具无 `sessionId` | 先落地「缺失 = 未证明」分支，再批量更新夹具 |
| 计时迁移 | 旧键与新路径并存 | 双读：新路径优先，旧键标 legacy；写入只写新路径 |
| 槽位账本并发 | 多进程同时 acquire | 原子 rename + 重试；单机文件锁 |
| 预算数据来源 | 仓内无账单 | `--add` 由编排方登记；`--estimated` 显式标记；报告分列实测/估算 |
| 严格 INCOMPLETE 影响面 | 旧轮重生成报告会变 INCOMPLETE | 旧轮按 legacy 模式（无新字段）写「未证明」但不阻断生成；新轮才强制 |
| 调度仍靠人 | 机器只记账，不自动 spawn | SKILL 写死 LPT/依赖队列；验收看 `scheduling.json` 峰值与空转 |

## 11 显式假设

1. 用户已于 2026-11-24 拍板并发上限 4（本对话「A」）；平台硬顶 5，降级线 3。
2. 「会话级独立性」已按 PRD §5.4 口径接受：一个会话可连续答 16 题、可复述 3 条不同 run；同对象三份必须来自三个会话。
3. 时间 <10 min、积分 ≤50 是目标值；本 spec 只保证可测量与可拦截，不保证单轮必达。
4. 积分换算率不写入代码；默认估算口径 `1.26 积分/调用` 来自历史 49 积分 / 39 调用，仅作 `--estimated` 的默认提示，可在 `--add-credits` 时覆盖。
5. `roundId` 取报告目录 basename（`initRun` 已生成唯一时间戳目录，[rule-report.mjs:943-945](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L943-L945)）。
6. 自动调度器不在本 spec：编排方按 SKILL 协议执行，机器提供 `slot-acquire/release` 账本；计时起止由槽位生命周期写。
7. 稳定性没有独立落盘命令：会话身份由 `judge --stability` 的三变体条目携带（见 §6.11）。
8. 批量能力只存在于 `rule-run record --file` 与 `rule-exec replay --file`；`rule-exec record` 不新增批量。
9. `strictIndependence` 只在新轮 `--init` 写入；判断「新/旧」以该字段为准（读取报告目录 `run.json`），不以文件时间或 sessionId 有无推断。
10. 槽位命令必须带 `--model`，与 record/replay 的 `--model` 同值；缺省不推断。
