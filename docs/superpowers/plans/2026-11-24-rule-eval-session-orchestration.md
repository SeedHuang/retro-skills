# rule-eval 会话级编排与预算门 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 让 rule-eval 的 4 槽并发、会话身份、计时区间与积分预算成为可机检、可复现的机器约束，同时保持旧数据可读。

**Architecture:** 以 `scripts/lib/timing.mjs` 为计时单源，扩展成「会话区间」模型；`rule-exec` 新增 `slot-acquire/slot-release` 账本；`sessionId` 贯穿理解度/执行度/复述/稳定性四条落盘链路；`rule-report` 增加预算门、独立性与调度行，并把分段改为区间并集。全部改动向后兼容：旧轮按 `strictIndependence` 缺失判为 legacy。

**Tech Stack:** Node.js ESM、`node:test`、PowerShell 5 环境、仓库现有 CLI 模式（`rule-run.mjs` / `rule-exec.mjs` / `rule-report.mjs` / `lib/*.mjs`）。

**Spec:** `docs/superpowers/specs/2026-11-24-rule-eval-session-orchestration-design.md`
**Testcase:** `docs/superpowers/specs/2026-11-24-rule-eval-session-orchestration-design-testcase.md`

## Global Constraints

- 并发上限 4，连续 2 次平台拒绝降为 3；禁止超发；槽位账本峰值必须 ≤4。
- 会话级独立性：同对象三份判断来自三个不同 `sessionId`；一个会话可连答 16 题、可复述 3 条不同 run。
- 调度器不自动 spawn；机器只提供 `slot-acquire/slot-release` 与账本，编排方按 SKILL 的 LPT + 依赖队列执行。
- 预算默认不启用；`--budget` 给了才设门。积分由编排方 `--add-credits` 登记，`--estimated` 显式标记估算。
- 旧数据：`run.json` 无 `strictIndependence` = legacy；legacy 只写「未证明」，不改状态、不阻断报告生成（exit 0）。
- 退出码：`SLOTS_FULL`=3；参数/前置错误=2；`--finish` 成功生成报告（含 FAIL/INCOMPLETE）=0；单独 `rule-report` 重生成时报告 FAIL/INCOMPLETE=1。
- 不实现 R1（`--reopen`）、R2（`--current-model`）、R5（生成器指纹）；不改判分口径与答案键。
- 提交步骤仅在用户明确同意后执行；本计划落地阶段不自动 commit。

---

## File Structure

| 文件 | 职责 | 动作 |
|---|---|---|
| `scripts/lib/timing.mjs` | 计时唯一入口：区间追加/闭合/读取/并集 | 改写 |
| `scripts/lib/slots.mjs` | 槽位账本：原子占槽/释放/峰值/陈旧清理 | 新建 |
| `scripts/lib/session.mjs` | `sessionId` 校验、当前轮 id 读取 | 新建 |
| `scripts/rule-exec.mjs` | `slot-acquire/slot-release` 子命令；record/replay/judge 接 `sessionId` | 修改 |
| `scripts/rule-run.mjs` | 理解度 record（单条/批量）接 `sessionId` 与批量前置校验 | 修改 |
| `scripts/rule-report.mjs` | `--budget`/`--add-credits`/预算门；独立性/调度行；区间并集 | 修改 |
| `skills/rule-eval/SKILL.md` | 4 槽调度协议、LPT、命令表、退出码 | 修改 |
| `scripts/lib/timing.test.mjs` | 计时区间单测 | 新建 |
| `scripts/lib/slots.test.mjs` | 槽位账本单测 | 新建 |
| `scripts/rule-exec.test.mjs` | sessionId/slot/budget 集成用例 | 修改 |
| `scripts/rule-run.test.mjs` | 理解度 sessionId 用例 | 修改 |
| `scripts/rule-report.test.mjs` | 独立性/预算/区间并集/legacy 用例 | 修改 |

---

### Task 1: 计时区间模型与作用域路径

**Files:**
- Modify: `scripts/lib/timing.mjs`
- Test: `scripts/lib/timing.test.mjs`（新建）

**Interfaces:**
- Produces:
  - `timingFileFor(base, { modelId, roundId, kind, sessionId }) -> string`
  - `stampInterval(base, meta, now = new Date()) -> object`（追加未闭合区间）
  - `closeInterval(base, meta, now = new Date()) -> object`（闭合最近未闭合区间；无则抛错）
  - `readIntervals(base, { modelId, roundId, kind }) -> Array<{sessionId, intervals}>`
  - `unionMs(intervals) -> number`
- Consumes: 现有 `timingDir(base)` 语义（`base` 为 `understanding` 或 `execution` 目录）。

- [ ] **Step 1: 写失败测试**

```js
// scripts/lib/timing.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { stampInterval, closeInterval, readIntervals, unionMs, timingFileFor } from './timing.mjs'

const meta = { modelId: 'm1', roundId: 'r1', kind: 'exec', sessionId: 'S1' }

test('同会话同 kind 追加两段区间，闭合后并集正确', () => {
  const base = mkdtempSync(join(tmpdir(), 'timing-'))
  try {
    stampInterval(base, meta, new Date('2026-01-01T00:00:00Z'))
    closeInterval(base, meta, new Date('2026-01-01T00:00:10Z'))
    stampInterval(base, meta, new Date('2026-01-01T00:00:20Z'))
    closeInterval(base, meta, new Date('2026-01-01T00:00:30Z'))
    const [rec] = readIntervals(base, { modelId: 'm1', roundId: 'r1', kind: 'exec' })
    assert.equal(rec.sessionId, 'S1')
    assert.equal(rec.intervals.length, 2)
    assert.equal(unionMs(rec.intervals), 20000)
  } finally { rmSync(base, { recursive: true, force: true }) }
})

test('路径含 model/round/kind/session', () => {
  assert.match(timingFileFor('C:/x/execution', meta).replace(/\\/g, '/'), /timing\/m1\/r1\/exec\/S1\.json$/)
})

test('未闭合区间不参与 unionMs 的闭合时长', () => {
  assert.equal(unionMs([{ startedAt: '2026-01-01T00:00:00Z' }]), 0)
})
```

- [ ] **Step 2: 跑测试确认失败**

Run: `node --test scripts/lib/timing.test.mjs`
Expected: FAIL，`stampInterval`/`readIntervals`/`unionMs` 未导出。

- [ ] **Step 3: 最小实现**

在 `timing.mjs` 保留 `readStart/stampStart/durationMsOf`，但**只作 legacy 只读兼容**；Task 3 会移除 `exec-prompt` / `stability-prompt` / `replay-input` 的 `stampStart` 调用，新计时只由槽位写。新增：

```js
import { mkdirSync, readdirSync } from 'node:fs'

const safe = (s) => String(s).replace(/[^A-Za-z0-9._:-]/g, '_')
export const timingFileFor = (base, { modelId, roundId, kind, sessionId }) =>
  join(timingDir(base), safe(modelId), safe(roundId), safe(kind), `${safe(sessionId)}.json`)

const readRec = (file) => JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/, ''))

export function stampInterval(base, meta, now = new Date()) {
  const file = timingFileFor(base, meta)
  mkdirSync(dirname(file), { recursive: true })
  const rec = existsSync(file) ? readRec(file) : { ...meta, intervals: [] }
  rec.intervals.push({ startedAt: now.toISOString() })
  writeFileSync(file, `${JSON.stringify(rec, null, 2)}\n`)
  return rec
}

export function closeInterval(base, meta, now = new Date()) {
  const file = timingFileFor(base, meta)
  if (!existsSync(file)) throw new Error('缺计时开始')
  const rec = readRec(file)
  const open = [...rec.intervals].reverse().find((x) => !x.endedAt)
  if (!open) throw new Error('无未闭合区间')
  open.endedAt = now.toISOString()
  writeFileSync(file, `${JSON.stringify(rec, null, 2)}\n`)
  return rec
}

export function readIntervals(base, { modelId, roundId, kind }) {
  const dir = join(timingDir(base), safe(modelId), safe(roundId), safe(kind))
  if (!existsSync(dir)) return []
  return readdirSync(dir).filter((f) => f.endsWith('.json')).map((f) => readRec(join(dir, f)))
}

export function unionMs(intervals) {
  const ranges = intervals
    .filter((x) => x.startedAt && x.endedAt)
    .map((x) => [Date.parse(x.startedAt), Date.parse(x.endedAt)])
    .filter(([a, b]) => Number.isFinite(a) && Number.isFinite(b) && b > a)
    .sort((x, y) => x[0] - y[0])
  let total = 0
  let cur = null
  for (const [a, b] of ranges) {
    if (!cur) cur = [a, b]
    else if (a <= cur[1]) cur[1] = Math.max(cur[1], b)
    else { total += cur[1] - cur[0]; cur = [a, b] }
  }
  return cur ? total + cur[1] - cur[0] : 0
}
```

- [ ] **Step 4: 跑测试确认通过**

Run: `node --test scripts/lib/timing.test.mjs`
Expected: PASS 3/3。

- [ ] **Step 5: 提交（经用户确认后）**

```bash
git add scripts/lib/timing.mjs scripts/lib/timing.test.mjs
git commit -m "feat(rule-eval): 计时改为会话区间模型"
```

---

### Task 2: 4 槽账本命令

**Files:**
- Create: `scripts/lib/slots.mjs`
- Modify: `scripts/rule-exec.mjs`（子命令白名单、`runSlotAcquire`、`runSlotRelease`）
- Test: `scripts/lib/slots.test.mjs`（新建）、`scripts/rule-exec.test.mjs`（补 CLI 用例）

**Interfaces:**
- Consumes: `timing.stampInterval` / `closeInterval`（Task 1）。
- Produces:
  - `readSlots(execDir) -> {limit, active, peak, events}`
  - `acquireSlot(execDir, {modelId, kind, sessionId, now}) -> {active, peak}`，满 4 抛 `SLOTS_FULL`
  - `releaseSlot(execDir, {modelId, kind, sessionId, outcome, now}) -> state`
  - `pruneStale(execDir, {staleAfterSec, now}) -> state`

- [ ] **Step 1: 写失败测试**

```js
// scripts/lib/slots.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { acquireSlot, releaseSlot, readSlots } from './slots.mjs'

const exec = () => mkdtempSync(join(tmpdir(), 'slots-'))

test('第 5 个占槽被拒，峰值停在 4', () => {
  const dir = exec()
  try {
    for (const s of ['S1', 'S2', 'S3', 'S4']) acquireSlot(dir, { modelId: 'm1', kind: 'exec', sessionId: s })
    assert.throws(() => acquireSlot(dir, { modelId: 'm1', kind: 'exec', sessionId: 'S5' }), /SLOTS_FULL/)
    const st = readSlots(dir)
    assert.equal(st.limit, 4)
    assert.equal(st.active.length, 4)
    assert.equal(st.peak, 4)
    assert.equal(st.events.filter((e) => e.action === 'reject').length, 1)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('未 release 同 session 再占 → SESSION_ACTIVE；release 后可再占', () => {
  const dir = exec()
  try {
    acquireSlot(dir, { modelId: 'm1', kind: 'exec', sessionId: 'S1' })
    assert.throws(() => acquireSlot(dir, { modelId: 'm1', kind: 'exec', sessionId: 'S1' }), /SESSION_ACTIVE/)
    releaseSlot(dir, { modelId: 'm1', kind: 'exec', sessionId: 'S1', outcome: 'ok' })
    acquireSlot(dir, { modelId: 'm1', kind: 'exec', sessionId: 'S1' })
    assert.equal(readSlots(dir).active.length, 1)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})
```

- [ ] **Step 2: 跑测试确认失败**

Run: `node --test scripts/lib/slots.test.mjs`
Expected: FAIL，模块不存在。

- [ ] **Step 3: 最小实现**

`slots.mjs` 用同目录 `scheduling.lock` 目录（`mkdirSync` 原子创建）实现互斥；持锁后读改写 `scheduling.json`，写临时文件再 `renameSync` 替换；冲突重试 10/20/40ms，三次失败 `fail(2)`。`acquireSlot`：先 `pruneStale`，若 `active.length >= 4` 写 `reject` 事件并抛 `SLOTS_FULL`；同 `(sessionId, kind)` 已在 active 抛 `SESSION_ACTIVE`；否则 push `{sessionId, modelId, kind, startedAt}`、更新 `peak`、写 acquire 事件，并调用 `stampInterval`。`releaseSlot`：按 `modelId+sessionId+kind` 找到并移除，写 release 事件（`outcome`），调用 `closeInterval`；找不到抛错。

`rule-exec.mjs` 白名单加入 `slot-acquire`、`slot-release`，并分发到 `runSlotAcquire(flags)` / `runSlotRelease(flags)`；成功后 `console.log(JSON.stringify({active, peak}))`。

必填校验用现有 `need(flags, ['rule', 'model', 'session-id', 'kind'])`（release 用 `['rule','model','session-id','outcome']`）。错误必须带退出码：`SLOTS_FULL` 用 `fail(3, 'SLOTS_FULL: 4 个槽位已满')`；`SESSION_ACTIVE`、释放不匹配、缺参用 `fail(2, ...)`。`pruneStale` 默认 `--stale-after 600`，陈旧释放写 `events[].action='stale-release'` 并以检测时刻闭合区间。锁采用「写临时文件 + `renameSync` 原子替换」，冲突重试 10/20/40ms，三次仍失败 `fail(2)`。

`scripts/rule-exec.test.mjs` 追加 CLI 断言：

```js
const root = mkdtempSync(join(tmpdir(), 'slot-cli-'))
const execDir = join(root, 'tools', 'docgen', 'models', 'rules', 'jsons', 'demo', 'execution')
const roundDir = join(root, 'docs', 'reports', 'evaluation', 'rule', '20260101000000-demo-four-dim')
mkdirSync(execDir, { recursive: true }); mkdirSync(roundDir, { recursive: true })
writeFileSync(join(execDir, 'eval-run.json'), JSON.stringify({ reportDir: 'docs/reports/evaluation/rule/20260101000000-demo-four-dim', startedAt: new Date().toISOString(), specVersion: 'v1', finishedAt: null, abandoned: false }))

test('slot CLI：第 5 个 exit 3；未 release 再占 exit 2；计时区间闭合', () => {
  const run = (...a) => spawnSync(process.execPath, [CLI, 'slot-acquire', '--rule', 'demo', '--model', 'm1', '--root', root, ...a], { encoding: 'utf8' })
  for (const s of ['S1', 'S2', 'S3', 'S4']) assert.equal(run('--session-id', s, '--kind', 'exec').status, 0)
  assert.equal(run('--session-id', 'S5', '--kind', 'exec').status, 3)
  assert.equal(run('--session-id', 'S1', '--kind', 'exec').status, 2)
  const timing = join(execDir, 'timing', 'm1', '20260101000000-demo-four-dim', 'exec', 'S1.json')
  assert.ok(existsSync(timing))
  assert.equal(spawnSync(process.execPath, [CLI, 'slot-release', '--rule', 'demo', '--model', 'm1', '--session-id', 'S1', '--outcome', 'ok', '--root', root], { encoding: 'utf8' }).status, 0)
  assert.ok(JSON.parse(readFileSync(timing, 'utf8')).intervals[0].endedAt)
})
```

- [ ] **Step 4: 跑测试**

Run: `node --test scripts/lib/slots.test.mjs scripts/rule-exec.test.mjs`
Expected: 新增用例 PASS；既有用例不回归。

- [ ] **Step 5: 提交（经用户确认后）**

```bash
git add scripts/lib/slots.mjs scripts/lib/slots.test.mjs scripts/rule-exec.mjs scripts/rule-exec.test.mjs
git commit -m "feat(rule-eval): 4 槽调度账本命令"
```

---

### Task 3: `sessionId` 贯穿四条落盘链路

**Files:**
- Create: `scripts/lib/session.mjs`
- Modify: `scripts/rule-run.mjs`、`scripts/rule-exec.mjs`
- Test: `scripts/rule-run.test.mjs`、`scripts/rule-exec.test.mjs`

**Interfaces:**
- Produces:
  - `validateSessionId(id) -> true`（正则 `^[A-Za-z0-9._:-]{1,64}$`）
  - `currentRoundId(root, rule) -> string`（读 `execution/eval-run.json.reportDir` 的 basename；缺失抛错）
- Consumes: 各落盘函数现有 opts；新增 `sessionId` 必填。

- [ ] **Step 1: 写失败测试**

```js
// rule-run.test.mjs 追加（该文件已有 const CLI、tempUnderstanding()；tempUnderstanding 返回 { root, understanding }）
const countJson = (dir) => (existsSync(dir) ? readdirSync(dir, { recursive: true }).filter((f) => String(f).endsWith('.json')).length : 0)

test('理解度 record 缺 sessionId → exit 2 且零新增', () => {
  const { root, understanding } = tempUnderstanding()
  try {
    const before = countJson(join(understanding, 'runs'))
    // --duration-ms 绕开批次打点，确保失败只因缺 sessionId（否则会先报「缺批次开始时间」）
    const r = spawnSync(process.execPath, [CLI, 'record', '--rule', 'demo', '--question', 'C01', '--answer', '["C","E"]',
      '--model', 'm1', '--prompt', 'p1', '--context', 'ctx1', '--attempt-kind', 'normal',
      '--duration-ms', '100', '--root', root], { encoding: 'utf8' })
    assert.equal(r.status, 2)
    assert.match(r.stderr, /session-id/)
    assert.equal(countJson(join(understanding, 'runs')), before)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('理解度 --file 任一条缺 sessionId → 整批 exit 2 且零新增', () => {
  const { root, understanding } = tempUnderstanding()
  try {
    const batch = join(root, 'under-batch.json')
    writeFileSync(batch, JSON.stringify({ defaults: { model: 'm1', prompt: 'p1', context: 'ctx1', attemptKind: 'normal' }, runs: [
      { question: 'C01', answer: ['C', 'E'], sessionId: 'S1' },
      { question: 'C01', answer: ['C', 'E'] },
    ] }))
    const before = countJson(join(understanding, 'runs'))
    const r = spawnSync(process.execPath, [CLI, 'record', '--rule', 'demo', '--file', batch, '--root', root], { encoding: 'utf8' })
    assert.equal(r.status, 2)
    assert.equal(countJson(join(understanding, 'runs')), before)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})
```

```js
// rule-exec.test.mjs 追加（该文件已有 CLI、tempExec()、seedRuns()、seedReplays()、answer()、replayItems()）
// tempExec() 返回 { root, execDir }，并已写好 tasks.json + eval-run.json + T01-e1 打点
const countJson = (dir) => (existsSync(dir) ? readdirSync(dir, { recursive: true }).filter((f) => String(f).endsWith('.json')).length : 0)
const exec = (...a) => spawnSync(process.execPath, [CLI, ...a], { encoding: 'utf8' })

test('record 缺 --session-id → exit 2 且 runs 零新增', () => {
  const { root, execDir } = tempExec()
  try {
    const ans = join(root, 'answer.json')
    writeFileSync(ans, JSON.stringify(answer()))
    const before = countJson(join(execDir, 'runs'))
    // --duration-ms 绕开打点，确保失败只因缺 sessionId
    const r = exec('record', '--rule', 'demo', '--task', 'T01', '--executor', 'E1', '--model', 'm1', '--answer-file', ans, '--duration-ms', '100', '--root', root)
    assert.equal(r.status, 2)
    assert.match(r.stderr, /session-id/)
    assert.equal(countJson(join(execDir, 'runs')), before)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('replay --file 任一条缺 sessionId → 整批 exit 2 且零新增', () => {
  const { root, execDir } = tempExec()
  try {
    const batch = join(root, 'replay-batch.json')
    writeFileSync(batch, JSON.stringify({ defaults: { task: 'T01' }, replays: [
      { runId: 'R1', replayerId: 'R1', items: replayItems(), sessionId: 'S1' },
      { runId: 'R2', replayerId: 'R1', items: replayItems() },
    ] }))
    const before = countJson(join(execDir, 'replays'))
    const r = exec('replay', '--rule', 'demo', '--file', batch, '--root', root)
    assert.equal(r.status, 2)
    assert.equal(countJson(join(execDir, 'replays')), before)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('judge --stability 三变体 sessionId 重复 → exit 2；互异 → 0', () => {
  const { root, execDir } = tempExec()
  try {
    // judge 项目题需要 3 份 run + 每份 3 条复述；run 的 model 由 seedRuns 固定为 test-model
    const runIds = seedRuns(execDir, [answer(), answer(), answer()])
    seedReplays(execDir, runIds)
    const stab = join(root, 'stab.json')
    const writeStab = (sessions) => writeFileSync(stab, JSON.stringify(sessions.map((sessionId, i) => ({ variant: `v${i + 1}`, verdict: 'pass', sessionId }))))
    // 按 (modelId, roundId, 'stability', sessionId) 预置三个区间，供互异用例读时长
    for (const s of ['S1', 'S2', 'S3']) assert.equal(exec('slot-acquire', '--rule', 'demo', '--model', 'test-model', '--session-id', s, '--kind', 'stability', '--root', root).status, 0)
    writeStab(['S1', 'S1', 'S3'])
    assert.equal(exec('judge', '--rule', 'demo', '--task', 'T01', '--stability-file', stab, '--model', 'test-model', '--root', root).status, 2)
    writeStab(['S1', 'S2', 'S3'])
    assert.equal(exec('judge', '--rule', 'demo', '--task', 'T01', '--stability-file', stab, '--model', 'test-model', '--root', root).status, 0)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})
```

- [ ] **Step 2: 跑测试确认失败**

Run: `node --test scripts/rule-run.test.mjs scripts/rule-exec.test.mjs --test-name-pattern sessionId`
Expected: FAIL（当前不认 `--session-id`，会继续落盘或报别的错）。

- [ ] **Step 3: 最小实现**

- `session.mjs`：正则校验 + `currentRoundId`。
- **删除派发命令的计时写入**：`exec-prompt`（现 [rule-exec.mjs:1115](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L1115-L1120)）、`stability-prompt`（[rule-exec.mjs:1147](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L1147-L1152)）、`replay-input` 与批量 prompt 中的 `stampStart` 全部移除；计时只由 Task 2 的槽位命令写。
- `judge --stability`（[rule-exec.mjs:1611-1627](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L1611-L1627)）改为：按 `(modelId, roundId, kind='stability', sessionId)` 读 intervals，用「最早 `startedAt` → judge 时刻」算 `elapsedMs`；缺区间 → exit 2。legacy 轮回退读旧 `stability-<task>-<variant>` 打点。
- `rule-run.mjs recordRun`：opts 增加 `sessionId`，写 run 时落 `sessionId`、`roundId`。单条入口与 `--file` 入口都先校验；`--file` 先全量扫描（`defaults.sessionId` 或逐条覆盖），任一条缺失 → 在任何写盘前 `throw fail(2, '缺 sessionId：...')`。
- `rule-exec.mjs`：`recordExecRun`、`recordExecReplay` 写 `sessionId`/`roundId`；`runRecord`/`runReplay` 解析 `--session-id`；`replay --file` 先全量校验 `sessionId`，缺失整批 exit 2；**其他项级错误仍按现有语义返回 1**，不得一并改成 2。
- **库函数不设默认值**：`recordRun`/`recordExecRun`/`recordExecReplay` 的 `opts.sessionId` 缺失即 `fail(2, '缺 sessionId')`，不得回退到 `contextId`/`executorId`/`replayerId`（spec §12 假设 8、§11「验证缺 sessionId 不被默认值掩盖」）。
- `judgeTask` 的 stability 输入：每个变体验证 `sessionId` 合法且三变体互异，写入 `manifest.tasks.<tid>.models.<model>.stability[]` 的对应项。

- [ ] **Step 4: 跑测试**

Run: `node --test scripts/rule-run.test.mjs scripts/rule-exec.test.mjs`
Expected: 新用例 PASS，旧用例不回归。旧夹具按下述方式补 `sessionId`（不做库层默认值）：

- `seedRuns`（[rule-exec.test.mjs:147](file:///d:/Seed/retro-skills/scripts/rule-exec.test.mjs#L147-L148)）改为每个 run 带互异会话：`{ executorId: \`exec-${i + 1}\`, sessionId: \`S${i + 1}\`, model: 'test-model', answer: a }`；报告独立性用例与 judge 正例都复用它。
- `seedReplays`（[rule-exec.test.mjs:151](file:///d:/Seed/retro-skills/scripts/rule-exec.test.mjs#L151-L152)）改为每条复述带互异会话：`{ runId, replayerId: rid, sessionId: \`S-${rid}\`, items: itemsFor(runId, rid) }`。
- 其余直接调用 `recordRun` / `recordExecRun` / `recordExecReplay` 的用例统一补 `sessionId: 'S1'`（这些用例不测独立性；独立性与报告用例只走上面两个 helper）。逐文件核对：`scripts/rule-run.test.mjs` 全部 `recordRun(` 调用、`scripts/rule-exec.test.mjs` 全部 `recordExecRun(` / `recordExecReplay(` 调用。

- [ ] **Step 5: 提交（经用户确认后）**

```bash
git add scripts/lib/session.mjs scripts/rule-run.mjs scripts/rule-exec.mjs scripts/rule-run.test.mjs scripts/rule-exec.test.mjs
git commit -m "feat(rule-eval): sessionId 落盘与三份互异校验"
```

---

### Task 4: 积分预算门

**Files:**
- Modify: `scripts/rule-report.mjs`
- Test: `scripts/rule-report.test.mjs`

**Interfaces:**
- Produces:
  - `initRun({..., budget})`：`budget.json = {limit, spent:0, warnedAt:null, entries:[]}`
  - `addCredits({root, rule, sessionId, credits, estimated, now}) -> {spent, limit, warn}`
  - `budgetGate({root, rule}) -> {ok, code?, spent, limit}`；`--finish` 在「活动轮存在且未收尾」之后、规则 hash 之前调用。

- [ ] **Step 1: 写失败测试**

```js
const reportFile = (root, model) => join(root, pointerOf(root).reportDir, `rule-four-dim-report-${model}.md`)

test('预算 45/50 写 warnedAt 并输出 BUDGET_WARN；50 时拒绝收尾', () => {
  const root = fullFixture()
  try {
    assert.equal(runReport(root, '--model', REAL_MODEL, '--init', '--spec-version', 'v1', '--budget', '50').status, 0)
    const a = runReport(root, '--model', REAL_MODEL, '--add-credits', '--session-id', 'S1', '--credits', '45')
    assert.equal(a.status, 0, a.stderr)
    assert.match(a.stdout, /BUDGET_WARN/)
    const b = runReport(root, '--model', REAL_MODEL, '--add-credits', '--session-id', 'S2', '--credits', '5')
    assert.equal(b.status, 0)
    assert.doesNotMatch(b.stdout, /BUDGET_WARN/)
    const fin = runReport(root, '--model', REAL_MODEL, '--finish')
    assert.equal(fin.status, 2)
    assert.match(fin.stderr, /BUDGET_EXCEEDED/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('启用预算但零用量 → BUDGET_UNMEASURED；未启用 → BUDGET_DISABLED；非法值 → exit 2', () => {
  const root = fullFixture()
  try {
    runReport(root, '--model', REAL_MODEL, '--init', '--spec-version', 'v1', '--budget', '50')
    const fin = runReport(root, '--model', REAL_MODEL, '--finish')
    assert.equal(fin.status, 2)
    assert.match(fin.stderr, /BUDGET_UNMEASURED/)
    assert.equal(runReport(root, '--model', REAL_MODEL, '--add-credits', '--session-id', 'S1', '--credits', '1.234').status, 2)
    assert.equal(runReport(root, '--model', REAL_MODEL, '--add-credits', '--session-id', 'S1', '--credits', '-1').status, 2)
    assert.equal(runReport(root, '--model', REAL_MODEL, '--add-credits', '--session-id', 'S1', '--credits', 'abc').status, 2)
  } finally { rmSync(root, { recursive: true, force: true }) }
  const r0 = fullFixture()
  try {
    assert.equal(runReport(r0, '--model', REAL_MODEL, '--init', '--spec-version', 'v1', '--budget', '0').status, 2)
  } finally { rmSync(r0, { recursive: true, force: true }) }
  const r2 = fullFixture()
  try {
    runReport(r2, '--model', REAL_MODEL, '--init', '--spec-version', 'v1')
    const r = runReport(r2, '--model', REAL_MODEL, '--add-credits', '--session-id', 'S1', '--credits', '10')
    assert.equal(r.status, 2)
    assert.match(r.stderr, /BUDGET_DISABLED/)
  } finally { rmSync(r2, { recursive: true, force: true }) }
})

test('未设预算 → 报告写「未设预算」', () => {
  const root = fullFixture()
  try {
    assert.equal(runReport(root, '--model', REAL_MODEL, '--init', '--spec-version', 'v1').status, 0)
    ageRound(root)
    assert.equal(runReport(root, '--model', REAL_MODEL, '--finish').status, 0)
    const md = readFileSync(reportFile(root, REAL_MODEL), 'utf8')
    assert.match(md, /未设预算/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})
```

- [ ] **Step 2: 跑测试确认失败**

Run: `node --test scripts/rule-report.test.mjs --test-name-pattern 预算`
Expected: FAIL（`--budget` 未知参数被忽略）。

- [ ] **Step 3: 最小实现**

- `parseArgs` 增加 `--budget`、`--add-credits`、`--credits`、`--session-id`、`--estimated`。
- `initRun` 接收 `budget`，**先校验** `Number.isFinite(budget) && budget > 0`，再建目录；写 `budget.json`，并在 `run.json` 写 `strictIndependence:true`。
- `addCredits`：只允许活动轮且 `budget.json` 存在；未开轮/已收尾/已放弃 → exit 2（不带错误码）；预算未启用 → exit 2 `BUDGET_DISABLED`；数值校验（>0，≤2 位小数）；累计 `spent`；首次跨 90% 写 `warnedAt` 并返回 `warn:true`；CLI 打印 `BUDGET_WARN`。
- `finishRun`：在活动轮/未收尾检查后调用 `budgetGate`；`spent>=limit` → `BUDGET_EXCEEDED`；启用但 `entries` 为空 → `BUDGET_UNMEASURED`。

- [ ] **Step 4: 跑测试**

Run: `node --test scripts/rule-report.test.mjs --test-name-pattern 预算`
Expected: PASS。

- [ ] **Step 5: 提交（经用户确认后）**

```bash
git add scripts/rule-report.mjs scripts/rule-report.test.mjs
git commit -m "feat(rule-eval): 积分预算门与用量登记"
```

---

### Task 5: 报告独立性/调度行与分段并集

**Files:**
- Modify: `scripts/rule-report.mjs`
- Test: `scripts/rule-report.test.mjs`

**Interfaces:**
- Consumes: `readIntervals`/`unionMs`（Task 1）、manifest 的 `sessionId`（Task 3）、`scheduling.json`（Task 2）、`budget.json`（Task 4）。
- Produces:
  - `independenceSummary({under, exec, replay, stability}) -> {proven, total, unproven: string[]}`
  - `statusWithGates({strict, independence, incomplete, overall}) -> {status}`
  - `segmentSpans` 改为读区间并返回 `{spans, incomplete, legacy}`；`metricsSection` 输出「独立性与调度」行与预算行。

- [ ] **Step 1: 写失败测试**

```js
import { independenceSummary, statusWithGates, segmentSpans } from './rule-report.mjs'

test('重复 sessionId 被点名；strict 轮 → INCOMPLETE', () => {
  const s = independenceSummary({
    under: { Q1: ['S1', 'S1', 'S2'], Q2: ['S4', 'S5', 'S6'] },
    exec: { T01: ['E1', 'E2', 'E3'] },
    replay: { R1: ['R1', 'R2', 'R3'] },
    stability: { T01: ['v1', 'v2', 'v3'] },
  })
  assert.deepEqual(s.unproven, ['under:Q1'])
  assert.equal(s.proven, 4)
  const s2 = independenceSummary({ under: {}, exec: {}, replay: { R1: ['R1', 'R1', 'R3'] }, stability: {} })
  assert.deepEqual(s2.unproven, ['replay:R1'])
  assert.equal(statusWithGates({ strict: true, independence: s, incomplete: false, overall: 'pass' }).status, 'INCOMPLETE')
  assert.equal(statusWithGates({ strict: false, independence: s, incomplete: false, overall: 'pass' }).status, 'pass')
})

test('任一段存在未闭合区间 → incomplete=true', () => {
  const root = fullFixture()
  try {
    const dir = join(realRuleDir(root), 'execution', 'timing', REAL_MODEL, 'r1', 'exec')
    mkdirSync(dir, { recursive: true })
    writeFileSync(join(dir, 'S1.json'), JSON.stringify({ modelId: REAL_MODEL, roundId: 'r1', kind: 'exec', sessionId: 'S1', intervals: [{ startedAt: new Date().toISOString() }] }))
    const { incomplete } = segmentSpans({ root, rule: REAL_RULE, modelId: REAL_MODEL, roundId: 'r1', now: new Date() })
    assert.equal(incomplete, true)
    assert.equal(statusWithGates({ strict: true, independence: { proven: 4, total: 4, unproven: [] }, incomplete, overall: 'pass' }).status, 'INCOMPLETE')
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('legacy 轮无新区间时回退平铺计时并标 legacy', () => {
  const root = fullFixture()
  try {
    const dir = join(realRuleDir(root), 'execution', 'timing')
    mkdirSync(dir, { recursive: true })
    writeFileSync(join(dir, 'T01-E1.json'), JSON.stringify({ key: 'T01-E1', startedAt: new Date(Date.now() - 10000).toISOString(), meta: { kind: 'exec' } }))
    const out = segmentSpans({ root, rule: REAL_RULE, modelId: 'm1', roundId: 'r1', now: new Date(), legacy: true })
    assert.equal(out.legacy, true)
    assert.ok(out.spans.execution.ms >= 9000)
  } finally { rmSync(root, { recursive: true, force: true }) }
})
```

- [ ] **Step 2: 跑测试确认失败**

Run: `node --test scripts/rule-report.test.mjs --test-name-pattern "独立性|并集"`
Expected: FAIL（报告无该行，分段仍取 `now`）。

- [ ] **Step 3: 最小实现**

- `segmentSpans`：按 `(modelId, roundId, kind)` 调 `readIntervals` 并 `unionMs`；任一会话有未闭合区间 → `incomplete:true`。新路径无数据时，仅当本轮 legacy 才回退平铺旧键，返回 `legacy:true`。
- `independenceSummary`：理解度按题聚合 3 份 run 的 `sessionId`；执行度按任务聚合 3 个 executor；复述按 run 聚合 3 个 replayer；稳定性按任务聚合 3 变体。重复/缺失 → 该对象未证明。
- `statusWithGates({strict, independence, incomplete, overall})`：`incomplete` 为 true → `INCOMPLETE`；`strict` 且 `independence.proven < total` → `INCOMPLETE`；否则沿用 `overall`。
- `renderReport`：用 `statusWithGates`；legacy 轮不因独立性改状态（`strict:false`）。
- metrics 增加「独立性与调度」行（`proven/total`、`peak`）和「积分」行（`spent/limit` 或「未设预算」）。

- [ ] **Step 4: 跑测试**

Run: `node --test scripts/rule-report.test.mjs`

- [ ] **Step 5: 更新既有夹具（具体清单）**

- `fullFixture` 保持无参；新增测试自建 strict/legacy 变体（见 Step 1）。
- 既有 `finish` 用例的 `run.json` 夹具补 `strictIndependence:false`（若无该字段即 legacy，不需改）。
- 既有 `segmentSpans` 用例若断言旧「段末取 now」行为，改为断言 `legacy:true` + 区间并集。
- 不改 `rule-report.test.mjs` 以外的夹具。

- [ ] **Step 6: 提交（经用户确认后）**

```bash
git add scripts/rule-report.mjs scripts/rule-report.test.mjs
git commit -m "feat(rule-eval): 报告独立性与分段并集"
```

---

### Task 6: SKILL 编排协议与端到端验收

**Files:**
- Modify: `skills/rule-eval/SKILL.md`
- Test: 手工端到端（临时 root）+ 全量 `node --test`

**Interfaces:**
- Consumes: 前五个任务的全部 CLI。

- [ ] **Step 1: 更新 SKILL**

写清：4 槽上限与降级线；LPT + 依赖队列；24 会话清单（U3/E9/P9/T3）；`slot-acquire/slot-release` 命令与 `--model` 必填；`sessionId` 规则；`--budget`/`--add-credits`；退出码 `SLOTS_FULL`=3、`SESSION_ACTIVE`/`BUDGET_*`=2；legacy 行为。

- [ ] **Step 2: 端到端冒烟（临时 root）**

```powershell
$ROOT = Join-Path $env:TEMP ("rule-eval-e2e-" + [guid]::NewGuid())
# 按 testcase §2 建 FIX-A/FIX-B，然后对四种 kind 各跑一次：
node scripts/rule-report.mjs --rule demo --model m1 --init --spec-version v1 --budget 50 --root $ROOT
foreach ($k in @('understanding','exec','replay','stability')) {
  node scripts/rule-exec.mjs slot-acquire --rule demo --model m1 --session-id "S-$k" --kind $k --root $ROOT
  node scripts/rule-exec.mjs slot-release --rule demo --model m1 --session-id "S-$k" --outcome ok --root $ROOT
}
node scripts/rule-report.mjs --rule demo --model m1 --add-credits --session-id S-exec --credits 10 --root $ROOT
```

预期：`scheduling.json.peak=1`；四个 kind 目录下各有 `S-<kind>.json` 且区间已闭合；`budget.json.spent=10`。

- [ ] **Step 3: 全量测试（按 AC 指定文件）**

```powershell
node --test scripts/lib/timing.test.mjs scripts/lib/slots.test.mjs
node --test scripts/rule-run.test.mjs scripts/rule-exec.test.mjs
node --test scripts/rule-report.test.mjs
```

Expected: 全绿。AC 与 testcase ID 的对应见文末 Acceptance Mapping；实现期按该表逐条把 testcase 从红转绿。

- [ ] **Step 4: 对齐 testcase 覆盖账**

逐条核对 spec AC1–AC21 与 testcase 的「覆盖账」；若有 AC 无用例，补进 `scripts/*.test.mjs` 并在本 plan 的 Acceptance Mapping 加一行。禁止留「回填/按需」表述。

- [ ] **Step 5: 提交（经用户确认后）**

```bash
git add skills/rule-eval/SKILL.md
git commit -m "docs(rule-eval): 4 槽调度与会话身份协议"
```

---

## Risks & Rollback

| 风险 | 触发信号 | 回滚 |
|---|---|---|
| 计时迁移影响旧报告 | 旧轮报告生成报错或数字变负 | 保留 `readStart` 旧路径；报告读新失败时整轮回退 legacy 分支；必要时 `git revert` Task 1/5 |
| 槽位锁在 Windows 不生效 | 并发测试出现 5 个 active | 改用 `scheduling.lock` 目录创建（`mkdirSync` 原子）替代文件锁 |
| sessionId 强制导致旧测试大面积红 | 测试夹具缺字段 | 夹具 helper 统一注入 `--session-id`；legacy 数据路径不强制 |
| 预算门误拦 | 正常轮 `spent` 被估算成超限 | 默认不启用；`--estimated` 条目单独计；超限只拦 `--finish`，可人工核对后调整 `budget.json` |
| 严格 INCOMPLETE 影响旧轮 | 旧报告重生成变 INCOMPLETE | 以 `run.json.strictIndependence` 为唯一开关；旧轮不写该字段 |

## Acceptance Mapping

| AC | Task | Testcase ID | 验证命令 |
|---|---|---|---|
| AC1 | Task 2 | SLOT-P1 / P2 / N1 | `node --test scripts/rule-exec.test.mjs` |
| AC2 | Task 2 | SLOT-B1 / N2 / N3 / B2 / B3 / B4 | 同上 |
| AC3 | Task 3+5 | IND-P1 / P3 / B1 | `rule-run.test.mjs` + `rule-report.test.mjs` |
| AC4 | Task 5 | IND-N1 / N2 / N3 | `rule-report.test.mjs` |
| AC5 | Task 5 | IND-P2 / IND-N4 | `rule-report.test.mjs` |
| AC6 | Task 1+5 | TIME-P1 / B1 / B3 | `timing.test.mjs` + `rule-report.test.mjs` |
| AC7 | Task 5 | TIME-P2 / B2 | `rule-report.test.mjs` |
| AC8 | Task 5 | TIME-N1 / N2 | `rule-report.test.mjs` |
| AC9 | Task 4 | BUD-P1 / P3 / N1 / B2 / B3 | `rule-report.test.mjs` |
| AC10 | Task 4 | BUD-N2 / N6 / B4 | 同上 |
| AC11 | Task 4 | BUD-P2 | 同上 |
| AC12 | Task 3 | ENTRY-P1 / N1 / N2 / N3 / N6 / B1 | `rule-exec.test.mjs` |
| AC13 | Task 3 | ENTRY-N4 / N5 / B2 | `rule-run.test.mjs` + `rule-exec.test.mjs` |
| AC14 | Task 5 | TIME-P3 / B4 / B8 | `rule-report.test.mjs` |
| AC15 | Task 4 | BUD-N3 / N4 / N5 / N8 | 同上 |
| AC16 | Task 3 | ENTRY-P2 / N7 | `rule-run.test.mjs` |
| AC17 | Task 5 | IND-B2 / IND-N2 | `rule-report.test.mjs` |
| AC18 | Task 4 | BUD-B1 / B5 | `rule-report.test.mjs` |
| AC19 | Task 3 | ENTRY-P3 / N3 / N8 | `rule-exec.test.mjs` |
| AC20 | Task 1+2+5 | TIME-P1 / B5 / B6 / B7、SLOT-N4 / N5 | 三个测试文件 |
| AC21 | Task 4 | BUD-N9 / N7 | `rule-report.test.mjs` |
| <10 min / ≤50 积分 | 执行期观测 | 非机器判据 | 执行后读 `run.json.durationMs` 与账单 |
