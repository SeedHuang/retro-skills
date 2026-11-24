# rule-eval 计时与守卫 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 让 rule 四维评测只走 elements 派发、clean 不误删证据、整轮与单项耗时全部实测。

**Architecture:** 新增计时工具库与偏差账本；派发命令写开始时间、回收命令读开始时间算时长；`rule-report` 增加 `--init` / `--finish` / `--abandon` 管理整轮与报告目录；`rule-clean` 把「无标记」从「清空」改为「只登记」。状态探针的 `next` 保持不变，由 clean 守卫保证安全。

**Tech Stack:** Node ≥ 22、ESM、`node:test` + `node:assert/strict`、现有 `scripts/*.mjs` 结构，不引入新依赖。

**Spec:** `docs/superpowers/specs/2026-11-23-rule-eval-timing-guards-design.md`

## Global Constraints

- 只改 `scripts/` 与 `skills/rule-eval/SKILL.md`；不改 `rules/` 正文、评分口径、报告结构与产物目录布局。
- 默认值必须站在安全侧：elements 唯一；clean 无标记不删；缺开始时间 exit 2。
- 退出码统一：0 成功；1 机检不过或要素不合规；2 前置缺失或参数错误。
- `deviations.json` 只由 `record`、`replay`、`ingest` 写；其它命令只保证退出码。
- 报告目录名一律用现有 `stamp(startedAt)`（本地时区，`scripts/rule-report.mjs:388`），不得用 UTC 字符串。
- 每个任务先写失败测试，再写实现，最后跑该文件全部测试。
- 所有时间一律 ISO 8601；时长单位毫秒；差值必须为正。

---

### Task 1: 派发只保留 elements

**Files:**
- Modify: `scripts/rule-exec.mjs:1044-1094`
- Test: `scripts/rule-exec.test.mjs`

**Interfaces:**
- Produces: `runExecPrompt(flags)` 不再接受 `flags.mode`；缺省与唯一合法值为 `elements`。

- [ ] **Step 1: 写失败测试**

```js
test('exec-prompt 默认产出 elements，指纹等于 formatSpecSha()', () => {
  const out = run(['exec-prompt', '--rule', RULE, '--task', 'T01', '--executor', 'E1'], { capture: true })
  assert.equal(out.code, 0)
  assert.match(out.stdout, new RegExp(`format-spec-sha: ${formatSpecSha()}`))
  assert.match(out.stdout, /hasNumbers:/)
})

test('exec-prompt --mode flags 退出码 2', () => {
  const out = run(['exec-prompt', '--rule', RULE, '--task', 'T01', '--executor', 'E1', '--mode', 'flags'], { capture: true })
  assert.equal(out.code, 2)
  assert.match(out.stderr, /flags 派发模式已移除/)
})
```

- [ ] **Step 2: 跑测试确认失败**

Run: `node --test scripts/rule-exec.test.mjs`
Expected: FAIL（默认 flags，且 `--mode flags` 退出码 0）

- [ ] **Step 3: 改实现**

```js
const mode = flags.mode ?? 'elements'
if (mode !== 'elements') throw fail(2, 'flags 派发模式已移除：exec-prompt 只产出 elements 格式')
```

删除 `if (mode === 'flags') { ... }` 整段分支，只保留 elements 的 `lines.push`。

- [ ] **Step 4: 跑测试确认通过**

Run: `node --test scripts/rule-exec.test.mjs`
Expected: PASS

- [ ] **Step 5: 提交**

```bash
git add scripts/rule-exec.mjs scripts/rule-exec.test.mjs
git commit -m "feat(rule-eval): 派发只保留 elements 模式"
```

---

### Task 2: clean 无标记不清证据 + timing 清理

**Files:**
- Modify: `scripts/rule-clean.mjs:33-60`（参数）、`:106`（导出 writeMarker）、`:150-192`（判定）、`:250-261`（`--all` targets）
- Test: `scripts/rule-clean.test.mjs`

**Interfaces:**
- Produces:
  - `writeMarker(p, rule, sha)` 导出（沿用现有三参签名）。
  - `clearForRuleChange(o, dataRoot)` 导出：仅清模型与派生目标并写标记，`--init` 复用。
  - `--force` 参数；无标记时只写标记。

- [ ] **Step 1: 写失败测试**

```js
test('无标记但有模型目录：--if-rule-changed --yes 不删，只写标记', () => {
  seedArtifacts(root)
  const code = runClean(['--rule', RULE, '--if-rule-changed', '--yes', '--root', root])
  assert.equal(code, 0)
  assert.ok(existsSync(join(root, 'tools/docgen/models/rules/jsons', RULE, 'understanding/runs/m1')))
  assert.ok(existsSync(join(root, 'tools/docgen/models/rules/jsons', RULE, 'rule-hash.json')))
})

test('无标记 + --force 才清空', () => {
  seedArtifacts(root)
  const code = runClean(['--rule', RULE, '--if-rule-changed', '--yes', '--force', '--root', root])
  assert.equal(code, 0)
  assert.equal(existsSync(join(root, 'tools/docgen/models/rules/jsons', RULE, 'understanding/runs/m1')), false)
})

test('--all 删除两个 timing 目录；--if-rule-changed 不删', () => {
  seedTiming(root)
  runClean(['--rule', RULE, '--if-rule-changed', '--yes', '--root', root])
  assert.ok(existsSync(join(root, 'tools/docgen/models/rules/jsons', RULE, 'execution/timing')))
  runClean(['--rule', RULE, '--all', '--yes', '--root', root])
  assert.equal(existsSync(join(root, 'tools/docgen/models/rules/jsons', RULE, 'execution/timing')), false)
  assert.equal(existsSync(join(root, 'tools/docgen/models/rules/jsons', RULE, 'understanding/timing')), false)
})
```

- [ ] **Step 2: 跑测试确认失败**

Run: `node --test scripts/rule-clean.test.mjs`
Expected: FAIL（无标记会被清空；`--force` 未定义；`--all` 不删 timing）

- [ ] **Step 3: 改实现**

```js
// 参数
else if (a === '--force') o.force = true
// 校验
if (o.force && o.all) throw fail(2, '--force 与 --all 不能同用')
// 判定
const shouldClean = o.force ? true : Boolean(marker)
if (!marker && !o.force) console.log('未发现标记，按未变更处理；如需清空请用 --all，或加 --force 并配 --yes')
```

```js
// --all targets 追加
add(join(dataRoot, 'execution', 'timing'), 'dir', '计时')
add(join(dataRoot, 'understanding', 'timing'), 'dir', '计时')
add(join(dataRoot, 'execution', 'eval-run.json'), 'file', '活动轮指针')
// 导出
export function writeMarker(p, rule, sha) { /* 现有三参 writeMarker 逻辑 */ }
export function clearForRuleChange(o, dataRoot) { /* 现有 marker 分支的清空体，供 rule-report --init 复用 */ }
```

- [ ] **Step 4: 跑测试确认通过**

Run: `node --test scripts/rule-clean.test.mjs`
Expected: PASS

- [ ] **Step 5: 提交**

```bash
git add scripts/rule-clean.mjs scripts/rule-clean.test.mjs
git commit -m "fix(rule-eval): clean 无标记不清证据，--all 清理计时目录"
```

---

### Task 3: 计时工具库与偏差账本

**Files:**
- Create: `scripts/lib/timing.mjs`
- Create: `scripts/lib/deviations.mjs`
- Test: `scripts/lib/timing.test.mjs`
- Test: `scripts/lib/deviations.test.mjs`

**Interfaces:**
- Produces:
  - `timingDir(base): string`
  - `timingFile(base, key): string`
  - `stampStart(base, key, meta, now?): { key, startedAt, meta, previous? }`
  - `readStart(base, key): object | null`
  - `durationMsOf(startedAt, finishedAt?): number`（差值 ≤ 0 抛错）
  - `appendDeviation(base, item): void`
  - `readDeviations(base): { rule, items: [] }`

- [ ] **Step 1: 写失败测试**

```js
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { stampStart, readStart, durationMsOf } from './timing.mjs'

test('stampStart 写入并可读回', () => {
  const base = mkdtempSync(join(tmpdir(), 'timing-'))
  const rec = stampStart(base, 'T01-E1', { task: 'T01' }, new Date('2026-11-23T12:00:00.000Z'))
  assert.equal(rec.startedAt, '2026-11-23T12:00:00.000Z')
  assert.deepEqual(readStart(base, 'T01-E1').meta, { task: 'T01' })
})

test('durationMsOf 返回正数，未来时间抛错', () => {
  assert.equal(durationMsOf('2026-11-23T12:00:00.000Z', new Date('2026-11-23T12:00:05.000Z')), 5000)
  assert.throws(() => durationMsOf('2026-11-23T12:00:05.000Z', new Date('2026-11-23T12:00:00.000Z')))
})

test('appendDeviation 追加且可读回', () => {
  const base = mkdtempSync(join(tmpdir(), 'dev-'))
  appendDeviation(base, { kind: 'missing-start', next: 'exec-prompt' })
  assert.equal(readDeviations(base).items.length, 1)
  assert.equal(readDeviations(base).items[0].kind, 'missing-start')
})
```

- [ ] **Step 2: 跑测试确认失败**

Run: `node --test scripts/lib/timing.test.mjs scripts/lib/deviations.test.mjs`
Expected: FAIL（模块不存在）

- [ ] **Step 3: 写实现**

```js
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'

export const timingDir = (base) => join(base, 'timing')
export const timingFile = (base, key) => join(timingDir(base), `${key}.json`)

export function readStart(base, key) {
  const file = timingFile(base, key)
  if (!existsSync(file)) return null
  return JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/, ''))
}

export function stampStart(base, key, meta = {}, now = new Date()) {
  const file = timingFile(base, key)
  mkdirSync(dirname(file), { recursive: true })
  const old = readStart(base, key)
  const startedAt = now.toISOString()
  const previous = old ? [...(old.previous ?? []), old.startedAt].slice(-5) : []
  const rec = { key, startedAt, meta, ...(previous.length ? { previous } : {}) }
  writeFileSync(file, JSON.stringify(rec, null, 2) + '\n')
  return rec
}

export function durationMsOf(startedAt, finishedAt = new Date()) {
  const from = Date.parse(startedAt)
  const to = finishedAt instanceof Date ? finishedAt.getTime() : Date.parse(finishedAt)
  if (!Number.isFinite(from) || !Number.isFinite(to) || to <= from) throw new Error('时间戳非法或差值不为正')
  return to - from
}
```

`scripts/lib/deviations.mjs`：

```js
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { basename, join } from 'node:path'

export function readDeviations(base) {
  const file = join(base, 'deviations.json')
  return existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : { rule: basename(base), items: [] }
}

export function appendDeviation(base, item) {
  const doc = readDeviations(base)
  doc.items.push({ at: new Date().toISOString(), ...item })
  writeFileSync(join(base, 'deviations.json'), JSON.stringify(doc, null, 2) + '\n')
}
```

- [ ] **Step 4: 跑测试确认通过**

Run: `node --test scripts/lib/timing.test.mjs scripts/lib/deviations.test.mjs`
Expected: PASS

- [ ] **Step 5: 提交**

```bash
git add scripts/lib/timing.mjs scripts/lib/timing.test.mjs
git commit -m "feat(rule-eval): 新增计时工具库"
```

---

### Task 4: 执行度派发与回收计时

**Files:**
- Modify: `scripts/rule-exec.mjs`（`runExecPrompt` 末尾、`runRecord` 时间参数处）
- Test: `scripts/rule-exec.test.mjs`

**Interfaces:**
- Consumes: `stampStart`、`readStart`、`durationMsOf`；`execution/eval-run.json`。
- Produces: `execution/timing/<task>-<executor>.json`；`record` 缺开始时间或本轮未开工 exit 2。

- [ ] **Step 1: 写失败测试**

```js
test('未派发直接 record --elements → exit 2、不落 submissions', () => {
  const before = countSubmissions()
  const out = run(['record', '--rule', RULE, '--task', 'T01', '--executor', 'E1', '--model', 'm1', '--elements', elementsFile], { capture: true })
  assert.equal(out.code, 2)
  assert.equal(countSubmissions(), before)
})

test('派发后 record → duration_ms 为正且与墙钟差 ≤ 2 秒', () => {
  run(['exec-prompt', '--rule', RULE, '--task', 'T01', '--executor', 'E1'])
  const startedAt = readStart(execDir, 'T01-E1').startedAt
  const out = run(['record', '--rule', RULE, '--task', 'T01', '--executor', 'E1', '--model', 'm1', '--elements', elementsFile], { capture: true })
  assert.equal(out.code, 0)
  const runRec = readRun(out.runId)
  assert.ok(runRec.duration_ms > 0)
  assert.ok(Math.abs(runRec.duration_ms - (Date.now() - Date.parse(startedAt))) <= 2000)
})

test('AC17：锚行号越界 → exit 1、rejected、attempt +1', () => {
  const out = run(['record', '--rule', RULE, '--task', 'T01', '--executor', 'E1', '--model', 'm1', '--elements', badAnchorFile], { capture: true })
  assert.equal(out.code, 1)
  assert.equal(readSubmission(out.submissionId).outcome, 'rejected')
  assert.equal(attemptCount(), 1)
})

test('本轮未开工直接 exec-prompt → exit 2', () => {
  removeEvalRunPointer()
  const out = run(['exec-prompt', '--rule', RULE, '--task', 'T01', '--executor', 'E1'], { capture: true })
  assert.equal(out.code, 2)
  assert.match(out.stderr, /rule-report --init/)
})
```

- [ ] **Step 2: 跑测试确认失败**

Run: `node --test scripts/rule-exec.test.mjs`
Expected: FAIL

- [ ] **Step 3: 改实现**

```js
import { stampStart, readStart, durationMsOf } from './lib/timing.mjs'

function assertActiveRun(execDir, rule, model) {
  const ptrFile = join(execDir, 'eval-run.json')
  if (!existsSync(ptrFile)) throw fail(2, `本轮未开工：先跑 node scripts/rule-report.mjs --init --rule ${rule} --model ${model}`)
  const ptr = JSON.parse(readFileSync(ptrFile, 'utf8'))
  if (ptr.finishedAt) throw fail(2, '本轮已收尾：先跑 rule-report --init 开新轮')
  if (ptr.abandoned) throw fail(2, '本轮已放弃：先跑 rule-report --init 开新轮')
}

// runExecPrompt 开头
assertActiveRun(execDirOf(flags), flags.rule, flags.model ?? '<model>')
// runExecPrompt 末尾
stampStart(execDirOf(flags), `${flags.task}-${flags.executor}`, {
  kind: 'exec',
  task: flags.task,
  executor: flags.executor,
  formatSpecSha: formatSpecSha(),
})

// runRecord 计算时间处
assertActiveRun(execDir, flags.rule, flags.model)
const stampKey = `${flags.task}-${flags.executor}`
let stamp
try { stamp = readStart(execDir, stampKey) } catch { throw fail(2, 'timing 文件解析失败：回到 exec-prompt 重新派发') }
let durationMs
if (flags['started-at'] || flags['finished-at']) {
  try { durationMs = msBetween(flags['started-at'], flags['finished-at']) }
  catch { throw fail(2, '起止时间非法：请用 exec-prompt 重新派发，或给合法的 --started-at/--finished-at') }
}
else if (flags['duration-ms'] !== undefined) durationMs = Number(flags['duration-ms'])
else if (stamp) {
  try { durationMs = durationMsOf(stamp.startedAt) }
  catch { throw fail(2, '开始时间非法（在未来或差值不为正）：回到 exec-prompt 重新派发') }
}
else throw fail(2, `缺开始时间：先跑 node scripts/rule-exec.mjs exec-prompt --rule ${flags.rule} --task ${flags.task} --executor ${flags.executor}`)
if (stamp?.meta?.formatSpecSha && stamp.meta.formatSpecSha !== formatSpecSha()) {
  throw fail(2, '本轮格式规范已变化：请重开本轮（rule-report --abandon 后 --init）')
}
```

- [ ] **Step 4: 跑测试确认通过**

Run: `node --test scripts/rule-exec.test.mjs`
Expected: PASS

- [ ] **Step 5: 提交**

```bash
git add scripts/rule-exec.mjs scripts/rule-exec.test.mjs
git commit -m "feat(rule-eval): 执行度开始时间与活轮守卫"
```

---

### Task 5: 复述计时

**Files:**
- Modify: `scripts/rule-exec.mjs`（`runReplayInput`、`runReplay`）
- Test: `scripts/rule-exec.test.mjs`

**Interfaces:**
- Produces: `execution/timing/<runId>-<replayerId>.json`；replay JSON 新增 `durationMs`。

- [ ] **Step 1: 写失败测试**

```js
test('replay 缺开始时间 exit 2；replay-input 后 replay 成功并写 durationMs', () => {
  const no = run(['replay', '--rule', RULE, '--task', 'T01', '--run', RUN_ID, '--replayer', 'R1', '--items-file', itemsFile], { capture: true })
  assert.equal(no.code, 2)
  run(['replay-input', '--rule', RULE, '--run', RUN_ID])
  const ok = run(['replay', '--rule', RULE, '--task', 'T01', '--run', RUN_ID, '--replayer', 'R1', '--items-file', itemsFile], { capture: true })
  assert.equal(ok.code, 0)
  assert.ok(readReplay(RUN_ID, 'R1').durationMs > 0)
})
```

- [ ] **Step 2: 跑测试确认失败**

Run: `node --test scripts/rule-exec.test.mjs`
Expected: FAIL

- [ ] **Step 3: 改实现**

```js
// runReplayInput 末尾
stampStart(execDir, `${flags.run}-${flags.replayer}`, { kind: 'replay', run: flags.run, replayer: flags.replayer })

// runReplay 写盘前
const stamp = readStart(execDir, `${flags.run}-${flags.replayer}`)
if (!stamp) {
  appendDeviation(execDir, { kind: 'missing-start', run: flags.run, replayer: flags.replayer, next: `replay-input --rule ${flags.rule} --run ${flags.run}` })
  throw fail(2, `缺开始时间：先跑 node scripts/rule-exec.mjs replay-input --rule ${flags.rule} --run ${flags.run}`)
}
const durationMs = durationMsOf(stamp.startedAt)
writeReplay({ ...replay, at: new Date().toISOString(), durationMs })
```

- [ ] **Step 4: 跑测试确认通过**

Run: `node --test scripts/rule-exec.test.mjs`
Expected: PASS

- [ ] **Step 5: 提交**

```bash
git add scripts/rule-exec.mjs scripts/rule-exec.test.mjs
git commit -m "feat(rule-eval): 复述记录开始时间并写时长"
```

---

### Task 6: 理解度计时与开工守卫

**Files:**
- Modify: `scripts/rule-questions.mjs`（prompt 分支）、`scripts/rule-run.mjs:841-875`
- Test: `scripts/rule-questions.test.mjs`、`scripts/rule-run.test.mjs`

**Interfaces:**
- Consumes: `execution/eval-run.json`、计时工具库。
- Produces: `understanding/timing/batch-<n>.json`；`prompt` 缺活动轮 exit 2。

- [ ] **Step 1: 写失败测试**

```js
test('无活动轮时 prompt 退出 2 并提示 --init', () => {
  const out = runQuestions(['prompt', '--rule', RULE], { capture: true })
  assert.equal(out.code, 2)
  assert.match(out.stderr, /rule-report --init/)
})

test('record 缺批次开始时间 → exit 2，不写 run', () => {
  const out = runRun(['record', '--rule', RULE, '--question', 'C01', '--answer', '["A"]', '--model', 'm1', '--prompt', 'p1', '--context', 'ctx1', '--attempt-kind', 'normal'], { capture: true })
  assert.equal(out.code, 2)
  assert.equal(countRuns(), 0)
})
```

- [ ] **Step 2: 跑测试确认失败**

Run: `node --test scripts/rule-questions.test.mjs scripts/rule-run.test.mjs`
Expected: FAIL

- [ ] **Step 3: 改实现**

```js
import { stampStart, readStart, durationMsOf } from './lib/timing.mjs'
import { appendDeviation } from './lib/deviations.mjs'

// rule-questions prompt（本文件无 execDirOf，用 ruleDir 拼）
const undDir = join(ruleDir(ruleId), 'understanding')
const evalRunFile = join(ruleDir(ruleId), 'execution', 'eval-run.json')
const evalRun = existsSync(evalRunFile) ? JSON.parse(readFileSync(evalRunFile, 'utf8')) : null
if (!evalRun || evalRun.finishedAt || evalRun.abandoned) {
  console.error(`本轮未开工：先跑 node scripts/rule-report.mjs --init --rule ${ruleId} --model <model>`)
  process.exit(2)
}
stampStart(undDir, 'batch-1', { kind: 'understanding', promptVersion: 'p1' })

// rule-run record（本文件已有 understandingDir）
const start = readStart(understandingDir(ruleId), 'batch-1')
if (!start && flags['duration-ms'] === undefined) {
  appendDeviation(understandingDir(ruleId), { kind: 'missing-start', question: flags.question, next: `rule-questions prompt --rule ${ruleId}` })
  throw fail(2, '缺理解度批次开始时间：先跑 node scripts/rule-questions.mjs prompt --rule ' + ruleId)
}
const durationMs = flags['duration-ms'] !== undefined ? Number(flags['duration-ms']) : durationMsOf(start.startedAt)
```

- [ ] **Step 4: 跑测试确认通过**

Run: `node --test scripts/rule-questions.test.mjs scripts/rule-run.test.mjs`
Expected: PASS

- [ ] **Step 5: 提交**

```bash
git add scripts/rule-questions.mjs scripts/rule-run.mjs scripts/rule-questions.test.mjs scripts/rule-run.test.mjs
git commit -m "feat(rule-eval): 理解度批次计时与开工守卫"
```

---

### Task 7: 整轮 init / finish / abandon 与报告时长

**Files:**
- Modify: `scripts/rule-report.mjs:388`（stamp）、`:485`（reportDirFor）、`:860-931`（parseArgs/catch/CLI）
- Modify: `skills/rule-eval/assets/report-template.md`（§5 增加 `{{perfRows}}` 占位）
- Test: `scripts/rule-report.test.mjs`

**Interfaces:**
- Produces:
  - `reportDirFor(root, rule, startedAt)`（新增 `startedAt` 入参）
  - `initRun({ root, rule, model, specVersion, now })`
  - `finishRun({ root, rule, model, now })`
  - `abandonRun({ root, rule, model })`
  - `segmentSpans({ root, rule, now })` → `{ understanding, execution, replay, stability }`（每段 `{ start, end, ms } | null`）

- [ ] **Step 1: 写失败测试**

> 夹具 helper（`seedSegmentRecords` / `seedJudgedState` / `readReport` / `listEvidence` 等）放在 `rule-report.test.mjs` 顶部自行实现；它们只造最小文件，不改业务代码。

```js
test('--init 建目录（本地戳）并写 run.json、eval-run.json、标记', () => {
  const out = runReport(['--rule', RULE, '--model', 'm1', '--init'], { capture: true })
  assert.equal(out.code, 0)
  const ptr = readJson(join(ruleDir, 'execution/eval-run.json'))
  assert.equal(basename(ptr.reportDir), `${stamp(new Date(ptr.startedAt))}-${RULE}-four-dim`)
  assert.ok(existsSync(join(root, ptr.reportDir, 'run.json')))
  assert.ok(existsSync(join(ruleDir, 'rule-hash.json')))
})

test('未完成轮再 --init → exit 2，提示 --finish 与 --abandon', () => {
  runReport(['--rule', RULE, '--model', 'm1', '--init'])
  const out = runReport(['--rule', RULE, '--model', 'm1', '--init'], { capture: true })
  assert.equal(out.code, 2)
  assert.match(out.stderr, /--finish/)
  assert.match(out.stderr, /--abandon/)
})

test('--abandon 置 abandoned，证据不变，可重新 --init', () => {
  runReport(['--rule', RULE, '--model', 'm1', '--init'])
  const before = listEvidence()
  assert.equal(runReport(['--rule', RULE, '--model', 'm1', '--abandon'], { capture: true }).code, 0)
  assert.equal(readJson(join(ruleDir, 'execution/eval-run.json')).abandoned, true)
  assert.deepEqual(listEvidence(), before)
  assert.equal(runReport(['--rule', RULE, '--model', 'm1', '--init'], { capture: true }).code, 0)
})

test('已完成轮再次 --init → 幂等，目录与 startedAt 不变', () => {
  runReport(['--rule', RULE, '--model', 'm1', '--init'])
  seedJudgedState()
  runReport(['--rule', RULE, '--model', 'm1', '--finish'])
  const before = readJson(join(ruleDir, 'execution/eval-run.json'))
  const dirsBefore = listReportDirs(RULE)
  const out = runReport(['--rule', RULE, '--model', 'm1', '--init'], { capture: true })
  assert.equal(out.code, 0)
  const after = readJson(join(ruleDir, 'execution/eval-run.json'))
  assert.deepEqual(listReportDirs(RULE), dirsBefore)
  assert.equal(after.startedAt, before.startedAt)
})

test('--finish 正文 hash 与标记不一致 → exit 2 并提示重开本轮', () => {
  runReport(['--rule', RULE, '--model', 'm1', '--init'])
  appendRuleText('\n新增一行')
  const out = runReport(['--rule', RULE, '--model', 'm1', '--finish'], { capture: true })
  assert.equal(out.code, 2)
  assert.match(out.stderr, /重开本轮/)
})

test('--finish 后 §5 有整轮 + 四段时长，measure=wall-clock', () => {
  runReport(['--rule', RULE, '--model', 'm1', '--init'])
  seedSegmentRecords()
  seedJudgedState()
  const out = runReport(['--rule', RULE, '--model', 'm1', '--finish'], { capture: true })
  assert.equal(out.code, 0)
  const md = readFileSync(join(root, readJson(join(ruleDir, 'execution/eval-run.json')).reportDir, `rule-four-dim-report-m1.md`), 'utf8')
  for (const label of ['整轮', '理解度', '执行度', '复述', '稳定性']) assert.match(md, new RegExp(label))
  assert.match(md, /wall-clock/)
})

test('缺执行度时长 → 顶部不 PASS，§5 该格「未完成」', () => {
  runReport(['--rule', RULE, '--model', 'm1', '--init'])
  seedJudgedState()
  runReport(['--rule', RULE, '--model', 'm1', '--finish'])
  const md = readReport(RULE, 'm1')
  assert.doesNotMatch(md.split('\n').slice(0, 20).join('\n'), /PASS/)
  assert.match(md, /执行度[^\n]*未完成/)
})
```

- [ ] **Step 2: 跑测试确认失败**

Run: `node --test scripts/rule-report.test.mjs`
Expected: FAIL（无三子命令；目录用 UTC；无四段聚合）

- [ ] **Step 3: 改实现**

```js
// parseArgs：新增三旗标
else if (a === '--init') o.init = true
else if (a === '--finish') o.finish = true
else if (a === '--abandon') o.abandon = true

// 文件头补齐
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { dirname, join, relative } from 'node:path'
import { clearForRuleChange, writeMarker } from './rule-clean.mjs'
import { classifyRule, loadRuleState } from './lib/rule-eval-state.mjs'
import { durationMsOf } from './lib/timing.mjs'

// 错误与 JSON 辅助
const fail = (code, msg) => Object.assign(new Error(msg), { exitCode: code })
const readJson = (p) => JSON.parse(readFileSync(p, 'utf8').replace(/^\uFEFF/, ''))
const writeJson = (p, v) => { mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, JSON.stringify(v, null, 2) + '\n') }
const sha256 = (buf) => createHash('sha256').update(buf).digest('hex')

// 目录戳复用本地时间（必须定义在分派之前）
export const reportDirFor = (root, rule, startedAt = new Date()) =>
  join(root, 'docs', 'reports', 'evaluation', 'rule', `${stamp(new Date(startedAt))}-${rule}-four-dim`)

// CLI：三选一（opt 为现有入口变量）
const modes = ['init', 'finish', 'abandon'].filter((k) => opt[k])
if (modes.length > 1) throw fail(2, '--init / --finish / --abandon 只能选一个')
if (modes.length === 1 && !opt.model) throw fail(2, '--model 必填')

// 子命令分派（helpers 与 reportDirFor 之后）
if (opt.init) { const r = initRun({ root: opt.root, rule: opt.rule, model: opt.model, specVersion: opt['spec-version'] }); console.log(`init=${r.reportDir}`); process.exit(0) }
if (opt.finish) { const r = finishRun({ root: opt.root, rule: opt.rule, model: opt.model }); console.log(`finish=${r.reportDir} durationMs=${r.durationMs}`); process.exit(0) }
if (opt.abandon) { const r = abandonRun({ root: opt.root, rule: opt.rule, model: opt.model }); console.log(`abandon=${r.reportDir}`); process.exit(0) }

// 入口 catch
catch (e) { process.exitCode = Number.isInteger(e.exitCode) ? e.exitCode : (e.code === 'NOT_READY' ? 2 : 1) }

// 目录戳复用本地时间（见分派前定义）

export function initRun({ root, rule, model, specVersion, now = new Date() }) {
  const ruleDir = join(root, 'tools/docgen/models/rules/jsons', rule)
  const ptrFile = join(ruleDir, 'execution', 'eval-run.json')
  if (existsSync(ptrFile)) {
    const ptr = readJson(ptrFile)
    if (!ptr.finishedAt && !ptr.abandoned) throw fail(2, '存在未完成轮：先跑 --finish，或 --abandon 后重开')
    if (ptr.finishedAt && !ptr.abandoned) return { reportDir: ptr.reportDir, startedAt: ptr.startedAt, idempotent: true }
    // 已放弃：继续建新轮
  }
  const sha = sha256(readFileSync(join(root, 'rules', `${rule}.md`)))
  const markerFile = join(ruleDir, 'rule-hash.json')
  if (existsSync(markerFile) && readJson(markerFile).sha256 !== sha) clearForRuleChange({ root, rule }, ruleDir)
  const reportDir = reportDirFor(root, rule, now)
  mkdirSync(reportDir, { recursive: true })
  writeJson(join(reportDir, 'run.json'), { rule, model, specVersion, startedAt: now.toISOString() })
  writeJson(ptrFile, { reportDir: relative(root, reportDir), startedAt: now.toISOString(), specVersion, finishedAt: null, abandoned: false })
  writeMarker(join(ruleDir, 'rule-hash.json'), rule, sha)
  return { reportDir, startedAt: now.toISOString() }
}

export function finishRun({ root, rule, model, now = new Date() }) {
  const ruleDir = join(root, 'tools/docgen/models/rules/jsons', rule)
  const ptrFile = join(ruleDir, 'execution', 'eval-run.json')
  if (!existsSync(ptrFile)) throw fail(2, '没有未完成轮：先跑 rule-report --init')
  const ptr = readJson(ptrFile)
  if (ptr.finishedAt) throw fail(2, '本轮已收尾：先跑 --init 开新轮')
  if (ptr.abandoned) throw fail(2, '本轮已放弃：先跑 --init 开新轮')
  const sha = sha256(readFileSync(join(root, 'rules', `${rule}.md`)))
  if (readJson(join(ruleDir, 'rule-hash.json')).sha256 !== sha) throw fail(2, '规则正文已变：请重开本轮（--abandon 后 --init）')
  const state = classifyRule(loadRuleState(root, rule)).state
  if (!['evaluated-pass', 'evaluated-fail'].includes(state)) throw fail(2, `三轮判定未完成（当前 ${state}）：先生成判定再 --finish`)
  const durationMs = durationMsOf(ptr.startedAt, now)
  const runFile = join(root, ptr.reportDir, 'run.json')
  writeJson(runFile, { ...readJson(runFile), finishedAt: now.toISOString(), durationMs, measure: 'wall-clock' })
  writeJson(ptrFile, { ...ptr, finishedAt: now.toISOString() })
  generateReports({ root, rule, model, outDir: join(root, ptr.reportDir) })
  return { reportDir: ptr.reportDir, startedAt: ptr.startedAt, finishedAt: now.toISOString(), durationMs }
}

// 从现有 CLI 报告循环（rule-report.mjs:880-925）提取
export function generateReports({ root, rule, outDir, model }) {
  const cfg = locateConfig(root, rule)
  assertReady(cfg)
  const { cases, answers } = loadInputs(cfg)
  const { result } = runEval(cfg, root)
  const fact = factGate(root, cases, answers)
  mkdirSync(dirname(cfg.snapshot), { recursive: true })
  writeFileSync(cfg.snapshot, JSON.stringify({ rule, generatedAt: new Date().toISOString(), scsVersion: scsVersion(), inputs: {
    rule: relative(root, cfg.ruleFile).replace(/\\/g, '/'),
    commonCases: relative(root, cfg.commonCases).replace(/\\/g, '/'),
    cases: relative(root, cfg.cases).replace(/\\/g, '/'),
  }, ...result }, null, 2) + '\n')
  const out = reportPathFor(outDir, model)
  mkdirSync(dirname(out), { recursive: true })
  const ptr = readJson(join(root, 'tools/docgen/models/rules/jsons', rule, 'execution', 'eval-run.json'))
  const runMeta = readJson(join(root, ptr.reportDir, 'run.json'))
  const spans = segmentSpans({ root, rule })
  const perfComplete = runMeta.durationMs > 0 && Object.values(spans).every(Boolean)
  const md = renderReport({ cfg, root, result, cases, answers, version: scsVersion(), generatedAt: new Date().toISOString(), snapshotPath: cfg.snapshot, model, modelId: model, fact, perfComplete })
    .replaceAll('{{perfRows}}', renderPerfRows(runMeta, spans))
  writeFileSync(out, md)
  return out
}

export function abandonRun({ root, rule, model }) {
  const ruleDir = join(root, 'tools/docgen/models/rules/jsons', rule)
  const ptrFile = join(ruleDir, 'execution', 'eval-run.json')
  if (!existsSync(ptrFile)) throw fail(2, '没有可放弃的未完成轮')
  const ptr = readJson(ptrFile)
  if (ptr.finishedAt || ptr.abandoned) throw fail(2, '没有可放弃的未完成轮')
  const runFile = join(root, ptr.reportDir, 'run.json')
  if (existsSync(runFile)) writeJson(runFile, { ...readJson(runFile), abandoned: true })
  writeJson(ptrFile, { ...ptr, abandoned: true })
  return { reportDir: ptr.reportDir }
}
```

报告输出目录解析：优先读 `execution/eval-run.json` 的 `reportDir`；无指针或已收尾时用 `reportDirFor(root, rule, now)`。`--finish` 只写 `run.json` 与指针，md 生成复用现有流程并写入该目录。

分段聚合与渲染：

```js
export function segmentSpans({ root, rule, now = new Date() }) {
  const ruleDir = join(root, 'tools/docgen/models/rules/jsons', rule)
  const readTiming = (dir) => existsSync(dir)
    ? readdirSync(dir).filter((f) => f.endsWith('.json')).map((f) => readJson(join(dir, f)))
    : []
  const all = [...readTiming(join(ruleDir, 'understanding', 'timing')), ...readTiming(join(ruleDir, 'execution', 'timing'))]
  const span = (kind) => {
    const starts = all.filter((x) => x.meta?.kind === kind).map((x) => Date.parse(x.startedAt))
    return starts.length ? { start: Math.min(...starts), end: now.getTime(), ms: now.getTime() - Math.min(...starts) } : null
  }
  return { understanding: span('understanding'), execution: span('exec'), replay: span('replay'), stability: span('stability') }
}
```

报告 §5 固定输出五行：整轮（`run.json.durationMs`）与四段（`segmentSpans`，段末取 `--finish` 时刻）；任一 `null` 写「未完成」，顶部不得 PASS。

```js
export function renderPerfRows(run, spans) {
  const fmt = (ms) => (ms == null ? '未完成' : `${(ms / 60000).toFixed(1)} 分钟（${ms}ms）`)
  return [
    `| 整轮 | ${fmt(run.durationMs)} | run.json |`,
    `| 理解度 | ${fmt(spans.understanding?.ms)} | timing |`,
    `| 执行度 | ${fmt(spans.execution?.ms)} | timing |`,
    `| 复述 | ${fmt(spans.replay?.ms)} | timing |`,
    `| 稳定性 | ${fmt(spans.stability?.ms)} | timing |`,
  ].join('\n')
}
```

在 `assets/report-template.md` 的 §5 表格末尾追加占位行 `{{perfRows}}`；`renderReport` 内追加：

```js
const ptr = readJson(join(root, 'tools/docgen/models/rules/jsons', rule, 'execution', 'eval-run.json'))
.replaceAll('{{perfRows}}', renderPerfRows(readJson(join(root, ptr.reportDir, 'run.json')), segmentSpans({ root, rule })))
```

顶部状态：`renderPerfRows` 返回任一行含「未完成」时，`overallStatus` 强制非 PASS。

- [ ] **Step 3b: 模板与顶部状态**

1. 编辑 `skills/rule-eval/assets/report-template.md`，在 §5 表格末尾加一行占位：`{{perfRows}}`。
2. `renderReport` 签名追加 `perfComplete = true`；内部在头部状态处：

```js
export function renderReport({ cfg, root, result, cases, answers, version, generatedAt, snapshotPath, understandingSection, executionSection, model, modelId, fact, perfComplete = true }) {
  // …现有实现
  const status = perfComplete ? overallStatus(root, cfg.rule, result, fact, { modelId }) : { status: 'INCOMPLETE', ok: false }
}
```

3. `overallStatus` 签名追加 `{ perfComplete = true }`，并在函数开头：

```js
export function overallStatus(root, rule, result, factInput, { modelId, perfComplete = true } = {}) {
  if (!perfComplete) return { status: 'INCOMPLETE', ok: false }
  // …现有实现
}
```

4. `generateReports` 内计算 `const runMeta = readJson(run.json)`、`const spans = segmentSpans(...)`、`const perfComplete = runMeta.durationMs > 0 && Object.values(spans).every(Boolean)`，并传给 `renderReport`；普通 CLI 的 `overallStatus` 调用同步传 `{ modelId: model, perfComplete }`。整轮缺少 `durationMs` 时必须判为不完整。
5. 普通 CLI 生成路径改为复用 `generateReports`（可把已算好的 `result/fact` 作为可选入参传入避免重算）：

```js
for (const model of targets) {
  const out = generateReports({ root: opt.root, rule: opt.rule, outDir: dir, model })
  const runMeta = readJson(join(opt.root, 'docs/reports/evaluation/rule', basename(dir), 'run.json'))
  const spans = segmentSpans({ root: opt.root, rule: opt.rule })
  const perfComplete = runMeta.durationMs > 0 && Object.values(spans).every(Boolean)
  const overall = overallStatus(opt.root, opt.rule, result, fact, { modelId: model, perfComplete })
  console.log(`report=${relative(opt.root, out).replace(/\\/g, '/')}`)
  console.log(`model=${model}`)
  console.log(`status=${overall.status}`)
  if (!overall.ok) allOk = false
}
```

删除原先直接 `renderReport(...)` + `writeFileSync` 的循环，避免两套生成逻辑。

顶部状态：`overallStatus` 增加 `{ perfComplete = true }` 选项；false 时返回 `{ status: 'INCOMPLETE', ok: false }`。

- [ ] **Step 4: 跑测试确认通过**

Run: `node --test scripts/rule-report.test.mjs`
Expected: PASS

- [ ] **Step 5: 提交**

```bash
git add scripts/rule-report.mjs scripts/rule-report.test.mjs
git commit -m "feat(rule-eval): 整轮 init/finish/abandon 与分段实测时长"
```

---

### Task 8: 状态探针与 clean 组合回归

**Files:**
- Test: `scripts/rule-eval-status.test.mjs`
- 不改 `scripts/lib/rule-eval-state.mjs`（按 testcase TC-ST-01 保持 `next=clean`）

**Interfaces:**
- Consumes: 现有 `classifyRule` 与 Task 2 的 clean 守卫。
- Produces: 回归证明「按 next 跑也不会误删」。

- [ ] **Step 1: 写失败测试**

```js
test('legacy-no-marker 的 next 仍是 dry-run clean，且执行后不删产物', () => {
  seedArtifactsWithoutMarker(root)
  const r = classifyRule(loadRuleState(root, RULE))
  assert.equal(r.state, 'legacy-no-marker')
  assert.match(r.next[0], /rule-clean\.mjs .*--if-rule-changed/)
  const code = runClean(['--rule', RULE, '--if-rule-changed', '--yes', '--root', root])
  assert.equal(code, 0)
  assert.ok(existsSync(join(root, 'tools/docgen/models/rules/jsons', RULE, 'understanding/runs/m1')))
})
```

- [ ] **Step 2: 跑测试确认失败**

Run: `node --test scripts/rule-eval-status.test.mjs`
Expected: FAIL（Task 2 之前会删）

- [ ] **Step 3: 无需改实现**

本任务只验证；若失败，回到 Task 2 修 clean 判定。

- [ ] **Step 4: 跑测试确认通过**

Run: `node --test scripts/rule-eval-status.test.mjs`
Expected: PASS

- [ ] **Step 5: 提交**

```bash
git add scripts/rule-eval-status.test.mjs
git commit -m "test(rule-eval): 状态探针 next 与 clean 守卫组合回归"
```

---

### Task 9: 稳定性变体计时

**Files:**
- Modify: `scripts/rule-exec.mjs`（新增 `stability-prompt`、`judge`）
- Test: `scripts/rule-exec.test.mjs`

**Interfaces:**
- Produces: `execution/timing/stability-<task>-<variant>.json`；judge 在 manifest 的 stability 条目写 `elapsedMs`。

- [ ] **Step 1: 写失败测试**

```js
test('stability-prompt 写开始时间；judge 缺任一变体时长 exit 2', () => {
  run(['stability-prompt', '--rule', RULE, '--task', 'T01', '--variant', 'V1'])
  assert.ok(existsSync(join(execDir, 'timing/stability-T01-V1.json')))
  const out = run(['judge', '--rule', RULE, '--task', 'T01', '--stability-file', onlyTwoVariants], { capture: true })
  assert.equal(out.code, 2)
})
```

- [ ] **Step 2: 跑测试确认失败**

Run: `node --test scripts/rule-exec.test.mjs`
Expected: FAIL（无 stability-prompt）

- [ ] **Step 3: 改实现**

```js
if (sub === 'stability-prompt') {
  need(flags, ['rule', 'task', 'variant'])
  const task = loadTasks(execDirOf(flags)).tasks.find((t) => t.id === flags.task)
  const text = [`# 稳定性派发：task=${flags.task} variant=${flags.variant}`, '', '## 任务', String(task.task ?? ''), '', '## 作答格式', FORMAT_SPEC, '', `format-spec-sha: ${formatSpecSha()}`, ''].join('\n')
  process.stdout.write(text)
  stampStart(execDirOf(flags), `stability-${flags.task}-${flags.variant}`, { kind: 'stability', task: flags.task, variant: flags.variant, formatSpecSha: formatSpecSha() })
  return 0
}
// judge
for (const v of stability) {
  const start = readStart(execDir, `stability-${flags.task}-${v.variant}`)
  if (!start) throw fail(2, `缺稳定性开始时间：先跑 stability-prompt --task ${flags.task} --variant ${v.variant}`)
  v.elapsedMs = durationMsOf(start.startedAt)
}
```

- [ ] **Step 4: 跑测试确认通过**

Run: `node --test scripts/rule-exec.test.mjs`
Expected: PASS

- [ ] **Step 5: 提交**

```bash
git add scripts/rule-exec.mjs scripts/rule-exec.test.mjs
git commit -m "feat(rule-eval): 稳定性变体计时"
```

---

### Task 10: 跨模型计时与退出码

**Files:**
- Modify: `scripts/rule-cross.mjs:25-38`（错误）、`:68-114`（packet/ingest）、`:221`（入口 catch）
- Test: `scripts/rule-cross-ingest.test.mjs`

**Interfaces:**
- Produces: `execution/timing/cross-<model>.json`；`cross-model.json` 每个模型含 `durationMs`；缺开始时 exit 2。

- [ ] **Step 1: 写失败测试**

```js
test('packet 写开始时间；ingest 得到正数 durationMs', () => {
  runCross(['packet', '--model', 'm1', '--out', packetPath])
  assert.ok(existsSync(join(execDir, 'timing/cross-m1.json')))
  runCross(['ingest', '--model', 'm1', '--file', answerPath, '--out', reportDir])
  assert.ok(readJson(join(reportDir, 'cross-model.json')).models.m1.durationMs > 0)
})

test('ingest 缺开始时间 exit 2', () => {
  removeTiming('cross-m1')
  const r = runCross(['ingest', '--model', 'm1', '--file', answerPath, '--out', reportDir], { capture: true })
  assert.equal(r.code, 2)
})
```

- [ ] **Step 2: 跑测试确认失败**

Run: `node --test scripts/rule-cross-ingest.test.mjs`
Expected: FAIL（退出码 1、无计时）

- [ ] **Step 3: 改实现**

```js
import { stampStart, readStart, durationMsOf } from './lib/timing.mjs'

// 顶部
const fail = (exitCode, message) => Object.assign(new Error(message), { exitCode })
const ruleExecDir = (o) => join(o.root ?? '.', 'tools', 'docgen', 'models', 'rules', 'jsons', o.rule, 'execution')
// 入口 catch
catch (e) { console.error(e.message); process.exitCode = Number.isInteger(e.exitCode) ? e.exitCode : 1 }
// packet 末尾
stampStart(ruleExecDir(o), `cross-${o.model}`, { kind: 'cross', model: o.model })
// ingest 开头
const stamp = readStart(ruleExecDir(o), `cross-${o.model}`)
if (!stamp) throw fail(2, `缺跨模型开始时间：先跑 rule-cross.mjs packet --model ${o.model}`)
const durationMs = durationMsOf(stamp.startedAt)
```

- [ ] **Step 4: 跑测试确认通过**

Run: `node --test scripts/rule-cross-ingest.test.mjs`
Expected: PASS

- [ ] **Step 5: 提交**

```bash
git add scripts/rule-cross.mjs scripts/rule-cross-ingest.test.mjs
git commit -m "feat(rule-eval): 跨模型计时与退出码语义"
```

---

### Task 11: 偏差接入与汇总

**Files:**
- Modify: `scripts/rule-exec.mjs`（六处拒收点）、`scripts/rule-run.mjs`（一处）、`scripts/rule-report.mjs`（`--finish` 汇总）
- Test: `scripts/rule-exec.test.mjs`、`scripts/rule-run.test.mjs`

**Interfaces:**
- Consumes: `appendDeviation`、`readDeviations`（Task 3 已提供）。

- [ ] **Step 1: 写失败测试**

```js
test('四类偏差都落账：缺开始时间、指纹不匹配、未开工、格式规范变化', () => {
  const before = readDeviations(execDir).items.length
  run(['record', '--rule', RULE, '--task', 'T01', '--executor', 'E1', '--model', 'm1', '--elements', elementsFile], { capture: true })
  run(['record', '--rule', RULE, '--task', 'T01', '--executor', 'E2', '--model', 'm1', '--elements', badShaFile], { capture: true })
  run(['record', '--rule', RULE, '--task', 'T01', '--executor', 'E3', '--model', 'm1', '--elements', changedSpecFile], { capture: true })
  const items = readDeviations(execDir).items.slice(before)
  assert.deepEqual(items.map((x) => x.kind), ['missing-start', 'bad-format-spec-sha', 'format-spec-changed'])
})
```

- [ ] **Step 2: 跑测试确认失败**

Run: `node --test scripts/rule-exec.test.mjs`
Expected: FAIL（新增 deviations 断言未满足）

- [ ] **Step 3: 接入拒收点**

接入点（各自在 `throw fail(...)` 前调用；Task 4/5/6 的分支由本任务补这一行）：

```js
appendDeviation(execDir, { kind: 'missing-start', task: flags.task, executor: flags.executor, next: `exec-prompt --rule ${flags.rule} --task ${flags.task} --executor ${flags.executor}` })
appendDeviation(execDir, { kind: 'bad-format-spec-sha', task: flags.task, executor: flags.executor, next: 'exec-prompt 重新派发并原样复制指纹' })
appendDeviation(execDir, { kind: 'no-active-run', next: `rule-report --init --rule ${flags.rule} --model ${flags.model}` })
appendDeviation(execDir, { kind: 'format-spec-changed', task: flags.task, executor: flags.executor, next: 'rule-report --abandon 后 --init' })
appendDeviation(execDir, { kind: 'invalid-time', task: flags.task, executor: flags.executor, next: 'exec-prompt 重新派发' })
```

`rule-run record` 的偏差写 `understanding/deviations.json`；`--finish` 汇总时同时读这两处。replay 与 understanding 的拒绝点已在 Task 5/6 接入，本任务不重复加，避免双计数。`invalid-time` 需在 exec 的两处 catch（显式起止非法、timing 差值非法/解析失败）各调用一次。

- [ ] **Step 4: 跑测试确认通过**

Run: `node --test scripts/rule-exec.test.mjs scripts/rule-run.test.mjs`
Expected: PASS

- [ ] **Step 5: 提交**

```bash
git add scripts/lib/deviations.mjs scripts/rule-exec.mjs scripts/rule-report.mjs scripts/lib/deviations.test.mjs scripts/rule-exec.test.mjs
git commit -m "feat(rule-eval): 编排偏差留痕"
```

---

### Task 12: 更新 SKILL 执行契约

**Files:**
- Modify: `skills/rule-eval/SKILL.md:24`、`:45-60`

**Interfaces:**
- Consumes: 前 11 个任务已实现的命令与退出码（spec §2.1 命令变化、§4.1 退出码、§5.3 守卫矩阵）。

- [ ] **Step 1: 按清单改写 SKILL**

逐条写入以下五段（不得写「按 spec §x 自行理解」）：

1. **步骤 0**：`rule-eval-status` → 按 `next` 执行；`--if-rule-changed` 属于开工动作，不得放到收尾。
2. **开工**：`node scripts/rule-report.mjs --init --rule <id> --model <model>`；它写 `run.json`、`eval-run.json` 与 `rule-hash.json`。
3. **派发**：唯一入口 `exec-prompt` / `replay-input` / `stability-prompt` / `rule-questions prompt` / `rule-cross packet`；开始时间由这些命令写，禁止手工填。
4. **回收**：`record --elements` / `replay` / `run-record` / `ingest`；报「缺开始时间」时，回到对应派发命令，不得用 `--duration-ms` 硬填。
5. **收尾**：`node scripts/rule-report.mjs --finish --rule <id> --model <model>`；不跑 clean；要放弃本轮用 `--abandon`。

并附「失败补步表」：错误子串 → 回退命令（`缺开始时间` → 派发；`本轮未开工` → `--init`；`格式规范已变化` → `--abandon` 后 `--init`；`规则正文已变` → `--abandon` 后 `--init`）。

- [ ] **Step 2: 自查命令存在性**

Run: `node scripts/rule-exec.mjs exec-prompt --rule evidence-before-conclusion --task T01 --executor E1`
Expected: 输出含 `format-spec-sha:` 与 `hasNumbers:`

- [ ] **Step 3: 提交**

```bash
git add skills/rule-eval/SKILL.md
git commit -m "docs(rule-eval): 更新执行契约与计时说明"
```

---

### Task 13: 最小冒烟

**Files:**
- 无新增；产生 `execution/eval-run.json`、`execution/timing/*`、`execution/deviations.json`、报告

- [ ] **Step 1: 开工**

Run: `node scripts/rule-report.mjs --init --rule evidence-before-conclusion --model smoke`
Expected: 报告目录生成，`run.json` 含 `startedAt`，`eval-run.json` 存在

- [ ] **Step 2: 跑 1 个执行任务（派发 → 提交 → 复述）**

Run: `node scripts/rule-exec.mjs exec-prompt --rule evidence-before-conclusion --task T01 --executor smoke`
Expected: `execution/timing/T01-smoke.json` 生成；随后按 testcase 的 TC-EX-01 步骤提交 1 份要素

- [ ] **Step 3: 收尾**

Run: `node scripts/rule-report.mjs --finish --rule evidence-before-conclusion --model smoke`
Expected: `run.json` 有 `finishedAt` 与正数 `durationMs`；报告 §5 有整轮与四段（缺失段标「未完成」）

- [ ] **Step 4: 验证误删防护**

Run: `node scripts/rule-clean.mjs --rule evidence-before-conclusion --if-rule-changed --yes`
Expected: 输出「rule 未变，跳过清理」，产物不变

- [ ] **Step 5: 提交**

```bash
git add docs/reports/evaluation/rule/*-evidence-before-conclusion-four-dim
git commit -m "test(rule-eval): 计时与守卫最小冒烟"
```

---

## Self-Review

- **Spec coverage**（逐 AC 到任务）：
  - AC1、AC2 → Task 1（指纹用 `formatSpecSha()` 比对；`--mode flags` exit 2）。
  - AC3、AC4 → Task 4（未派发 exit 2 + deviations；duration 正数且 ±2 秒）。
  - AC5、AC6、AC11、AC12、AC13 → Task 7（本地戳目录、四段聚合与 §5、hash 比对、单段缺失、init/abandon 状态机）。
  - AC7、AC8、AC9、AC16 → Task 2 + Task 8（无标记不删、`--force`、rule 未变跳过、`--all` 删 timing）。
  - AC10 → Task 6（prompt 缺活动轮 exit 2 并给完整 init 命令）。
  - AC14 → Task 10（packet/ingest 计时与 exit 2）。
  - AC15 → Task 9（stability-prompt + judge 校验三变体）。
  - AC17 → Task 4（锚越界 exit 1 / rejected / attempt +1 / deviations 不增）。
- **Placeholder scan**：无 TBD；每个代码步骤都有可执行片段或命令。
- **Type consistency**：`stampStart` / `readStart` / `durationMsOf` 在 Task 3 定义后同名复用；`reportDirFor(root, rule, startedAt)`、`initRun` / `finishRun` / `abandonRun` / `segmentSpans` 在 Task 7 定义，Task 8/13 按同名调用；`eval-run.json` 字段与 spec §4.2 一致。
- **已知验收债**：spec §11 列出的 B4–B13、B15 不在本计划展开；实现时若与 testcase 判据冲突，以 testcase 为准并登记。
