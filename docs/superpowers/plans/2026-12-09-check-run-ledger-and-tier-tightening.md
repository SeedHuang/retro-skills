# check 运行账本与档位收紧 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 给四档 check 加一份默认开启、零参数的运行账本与汇总报告，并把 5 处提交节点的全量使用点降为影响面档、用 C2c 堵住「写理由就过」。

**Architecture:** 新增一个账本写方模块，在 `check-all.mjs`、`check-impact.mjs` 与新增的 L1 壳入口处调用；事件行异步追加到 `.session/log/check/runs.jsonl`，结束行同步写。另加一个只读汇总脚本，按 `id` 配对 start 与 end，输出按档位的次数、中位、p90、输出字节、finding 命中率与最慢子门。技能侧只改正文：C2c、取数节、范围对齐与 5 处降档。

**Tech Stack:** Node 22+（仅内置模块 `node:fs` / `node:path` / `node:child_process`）、`node:test`、PowerShell 5 验收命令、`scs` 公共 CLI（`search` / `check skills` / `doc`）。

**Spec:** `docs/superpowers/specs/2026-12-09-check-run-ledger-and-tier-tightening-design.md`

## Global Constraints

- 设计档：全量｜N=3；testcase 是 `docs/superpowers/specs/2026-12-09-check-run-ledger-and-tier-tightening-design-testcase.md`，48 条 TC 全部认领（见附录 A）。
- 账本落点固定 `.session/log/check/runs.jsonl`；`.session/` 已 gitignore，不进库。
- 事件行字段：`v` / `id` / `kind` / `tier` / `cmd` / `argv` / `at` / `atMs` / `durMs` / `exit` / `outBytes` / `errBytes` / `findings` / `branch` / `pid` / `parent` / `changed` / `affected` / `tests` / `gate`。单行序列化后 ≤1024 字节。
- `parent` 只写在 start 行；报告按 `id` 合并 start 与 end 后判顶层。
- `tier` 取 `L1` / `L2` / `L3` / `L4` / `sub`；`sub` 是运行种类标记，不是第五档，`byTier` 只统计 L1–L4。
- `slowGates[]` 固定 `{gate, n, medMs, totalMs, bad}`；`medMs` 是中位数，不是均值。
- 账本写入失败一律静默，不得改变被检查命令的退出码。
- 技能侧不改任何 checker 的判据与覆盖面；不回填 `docs/superpowers/**` 历史档。
- 每个 Task 结束必须 `npm run check:impact -- --files <本 Task 改动文件>` exit 0，再提交。

---

## File Structure

| 文件 | 职责 | 动作 |
|---|---|---|
| `scripts/common/lib/check-run-log.mjs` | 账本写方：start / gate / end 三类事件、字节计数、findings 计数、exit 钩子 | 新建 |
| `scripts/common/lib/check-run-log.test.mjs` | 写方单测：开关、落点、同 id 配对、降级、单行上限 | 新建 |
| `scripts/common/tools/check-runs-report.mjs` | 只读汇总：配对、分档统计、中位数、最慢门、`--since` / `--top` / `--json` | 新建 |
| `scripts/common/tools/check-runs-report.test.mjs` | 报告单测：空账本、坏行、窗口、中位数、顶层墙钟 | 新建 |
| `scripts/common/checks/check-run-instrumentation.test.mjs` | 接线守卫：三个入口确实调用写方，`SESSION_ALLOWED` 含 `log` | 新建 |
| `scripts/common/tools/check-l1.mjs` | L1 壳：`--targets` 多目标与 `-- <bin>` 两种形态，透传输出与退出码 | 新建 |
| `scripts/common/tools/check-l1.test.mjs` | 壳单测：透传退出码、不改首行、缺参 exit 2 | 新建 |
| `scripts/check-all.mjs` | 入口计时、测试段计时、`runCheck` 计时、`SESSION_ALLOWED` 加 `log` | 改 |
| `scripts/common/tools/check-impact.mjs` | 入口计时、影响面字段、升级时给子进程打标记 | 改 |
| `package.json` | 新增 `check:runs`；13 个 `check:<域>` 改走壳 | 改 |
| `scripts/common/checks/check-observable.test.mjs` | 钉死的 `check:observable` 入口值随壳改造更新 | 改 |
| `scripts/common/checks/check-skill-criteria.test.mjs` | 钉死的 `check:skill-criteria` 入口值随壳改造更新 | 改 |
| `skills/reviewing-check-usage/SKILL.md` | C2c、取数节、范围对齐、基线不写死 | 改 |
| 5 个提交载体 + 2 个交付载体 + `docs/guide/checks/README.md` | 降档与证据形态 | 改 |

---

### Task 1: 账本写方

**Files:**
- Create: `scripts/common/lib/check-run-log.mjs`
- Test: `scripts/common/lib/check-run-log.test.mjs`

**Interfaces:**
- Consumes: 无（只用 Node 内置模块）。
- Produces: `startCheckRun({ tier, cmd, argv }) => void`；`setRunMeta(patch) => void`；`logGateRun(gate, durMs, exit, outBytes) => void`；常量 `RUN_LOG_REL = '.session/log/check/runs.jsonl'`。

- [ ] **Step 1: 写失败测试**

```javascript
// scripts/common/lib/check-run-log.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, writeFileSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const SELF = fileURLToPath(import.meta.url)
// 子进程跑一段最小脚本，避免在测试进程里绑 exit 钩子
function runWithLog(env, body) {
  const script = join(mkdtempSync(join(tmpdir(), 'crl-')), 'probe.mjs')
  writeFileSync(script, body)
  return spawnSync(process.execPath, [script], { encoding: 'utf8', env: { ...process.env, ...env } })
}

test('默认写 start 与 end，同 id，durMs > 0', () => {
  const dir = mkdtempSync(join(tmpdir(), 'crl-log-'))
  const file = join(dir, 'runs.jsonl')
  const body = `
    import { startCheckRun, logGateRun } from ${JSON.stringify(new URL('./check-run-log.mjs', import.meta.url).href)}
    startCheckRun({ tier: 'L3', cmd: 'check:impact', argv: ['--plan'] })
    logGateRun('tests', 12, 0, 3)
    console.log('x'.repeat(10))
  `
  const r = runWithLog({ CHECK_RUN_LOG_FILE: file }, body)
  assert.equal(r.status, 0, r.stderr)
  const rows = readFileSync(file, 'utf8').trim().split('\n').map(JSON.parse)
  const start = rows.find((x) => x.kind === 'start')
  const end = rows.find((x) => x.kind === 'end')
  const gate = rows.find((x) => x.kind === 'gate')
  assert.equal(start.tier, 'L3')
  assert.equal(start.id, end.id)
  assert.ok(end.durMs >= 0)
  assert.ok(end.outBytes > 0)
  assert.equal(gate.gate, 'tests')
})

test('CHECK_RUN_LOG=0 不写文件', () => {
  const dir = mkdtempSync(join(tmpdir(), 'crl-off-'))
  const file = join(dir, 'runs.jsonl')
  const body = `
    import { startCheckRun } from ${JSON.stringify(new URL('./check-run-log.mjs', import.meta.url).href)}
    startCheckRun({ tier: 'L4', cmd: 'check', argv: [] })
    console.log('y')
  `
  const r = runWithLog({ CHECK_RUN_LOG: '0', CHECK_RUN_LOG_FILE: file }, body)
  assert.equal(r.status, 0)
  assert.equal(existsSync(file), false)
})

test('落点不可写时不改退出码', () => {
  const body = `
    import { startCheckRun } from ${JSON.stringify(new URL('./check-run-log.mjs', import.meta.url).href)}
    startCheckRun({ tier: 'L4', cmd: 'check', argv: [] })
    process.exitCode = 3
  `
  const r = runWithLog({ CHECK_RUN_LOG_FILE: join(tmpdir(), 'no-such-dir', 'x', 'runs.jsonl') }, body)
  assert.equal(r.status, 3)
})

test('单行 ≤1024 字节', () => {
  const dir = mkdtempSync(join(tmpdir(), 'crl-size-'))
  const file = join(dir, 'runs.jsonl')
  const body = `
    import { startCheckRun, setRunMeta } from ${JSON.stringify(new URL('./check-run-log.mjs', import.meta.url).href)}
    startCheckRun({ tier: 'L3', cmd: 'check:impact', argv: ['a'.repeat(2000)] })
    setRunMeta({ changed: 1 })
  `
  const r = runWithLog({ CHECK_RUN_LOG_FILE: file }, body)
  assert.equal(r.status, 0, r.stderr)
  for (const line of readFileSync(file, 'utf8').trim().split('\n')) assert.ok(Buffer.byteLength(line) <= 1024, line.slice(0, 60))
})
```

- [ ] **Step 2: 跑测试确认失败**

Run: `node --test scripts/common/lib/check-run-log.test.mjs`
Expected: FAIL，报 `Cannot find module ... check-run-log.mjs`

- [ ] **Step 3: 写最小实现**

完整实现以 `docs/prd/20261209115452-check-run-ledger-and-tier-tightening/demo-code.md` §1 为底稿，逐字落地。必须满足的四点：

```javascript
// 关键结构（其余逐字取 demo §1）
const enabled = process.env.CHECK_RUN_LOG !== '0'
const file = process.env.CHECK_RUN_LOG_FILE
  ? (isAbsolute(process.env.CHECK_RUN_LOG_FILE) ? process.env.CHECK_RUN_LOG_FILE : join(REPO, process.env.CHECK_RUN_LOG_FILE))
  : join(REPO, RUN_LOG_REL)

export function startCheckRun({ tier, cmd, argv = [] }) {
  if (!enabled || bound) return
  bound = true
  tap(process.stdout, 'out')   // 只计数，不改内容
  tap(process.stderr, 'err')
  appendAsync({ kind: 'start', tier, cmd, argv, at: startedAt.toISOString(), atMs: startedMs, branch: readBranch(), pid: process.pid, parent: process.env.CHECK_LOG_PARENT ?? null, root: REPO })
  process.on('exit', (code) => {
    appendSync({ kind: 'end', tier, cmd, at: new Date().toISOString(), atMs: Date.now(), durMs: Math.round(Number(process.hrtime.bigint() - t0) / 1e6), exit: typeof code === 'number' ? code : (process.exitCode ?? 0), outBytes: counts.out, errBytes: counts.err, findings: findingsCount(), ...meta })
  })
}
```

单行超限时截断 `argv`（保留前 200 字符），保证 ≤1024 字节。

- [ ] **Step 4: 跑测试确认通过**

Run: `node --test scripts/common/lib/check-run-log.test.mjs`
Expected: PASS 4 个用例

- [ ] **Step 5: 提交**

```bash
git add scripts/common/lib/check-run-log.mjs scripts/common/lib/check-run-log.test.mjs
git commit -m "feat(check): add default run ledger writer"
```

---

### Task 2: 汇总报告

**Files:**
- Create: `scripts/common/tools/check-runs-report.mjs`
- Test: `scripts/common/tools/check-runs-report.test.mjs`

**Interfaces:**
- Consumes: 账本 jsonl（Task 1 的格式）与 `RUN_LOG_REL`。
- Produces: CLI `check-runs-report.mjs [--since <n>d|<n>h|<n>m|all] [--top N] [--json]`；`--json` 顶层 `file` / `window` / `runs` / `byTier` / `cost` / `findings` / `slowGates`。

- [ ] **Step 1: 写失败测试**

```javascript
// scripts/common/tools/check-runs-report.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const CLI = fileURLToPath(new URL('./check-runs-report.mjs', import.meta.url))
const now = Date.now()
function run(rows, args = []) {
  const dir = mkdtempSync(join(tmpdir(), 'crr-'))
  const file = join(dir, 'runs.jsonl')
  writeFileSync(file, rows.map((r) => JSON.stringify(r)).join('\n') + '\n')
  return spawnSync(process.execPath, [CLI, ...args], { encoding: 'utf8', env: { ...process.env, CHECK_RUN_LOG_FILE: file } })
}
const end = (id, tier, durMs, outBytes = 10, findings = 0, parent = null) => ({ v: 1, id, kind: 'end', tier, cmd: 'x', atMs: now, durMs, exit: 0, outBytes, errBytes: 0, findings })
const start = (id, tier, parent = null) => ({ v: 1, id, kind: 'start', tier, cmd: 'x', atMs: now, parent, branch: 'master', pid: 1 })
const gate = (id, gate, durMs) => ({ v: 1, id, kind: 'gate', gate, atMs: now, durMs, exit: 0, outBytes: 0 })

test('空账本首行 check-runs：无记录，exit 0', () => {
  const r = run([])
  assert.equal(r.status, 0)
  assert.match(r.stdout, /^check-runs：无记录/)
})

test('有样本首行 check-runs 报告，四段齐', () => {
  const r = run([start('a', 'L3'), end('a', 'L3', 20), gate('a', 'tests', 5)], ['--json'])
  assert.equal(r.status, 0)
  const j = JSON.parse(r.stdout)
  for (const k of ['byTier', 'cost', 'findings', 'slowGates']) assert.ok(k in j, k)
  assert.equal(j.runs.topLevel, 1)
})

test('medMs 是中位数而不是均值', () => {
  const r = run([
    start('a', 'L4'), end('a', 'L4', 1), gate('a', 't', 1000),
    gate('a', 't', 1000), gate('a', 't', 9000),
  ], ['--top', '50', '--json'])
  const j = JSON.parse(r.stdout)
  const g = j.slowGates.find((x) => x.gate === 't')
  assert.equal(g.n, 3)
  assert.equal(g.medMs, 1000)
  assert.equal(g.totalMs, 11000)
})

test('子运行不计入顶层墙钟', () => {
  const r = run([
    start('p', 'L3'), start('c', 'L4', 'impact'),
    end('c', 'L4', 80, 10, 0), end('p', 'L3', 100, 10, 0),
  ], ['--json'])
  const j = JSON.parse(r.stdout)
  assert.equal(j.runs.topLevel, 1)
  assert.equal(j.runs.subRuns, 1)
  assert.equal(j.cost.wallMs, 100)
})

test('--since 非法 exit 2 并给枚举', () => {
  const r = run([start('a', 'L3'), end('a', 'L3', 1)], ['--since', '7x'])
  assert.equal(r.status, 2)
  assert.match(r.stderr, /<n>d/)
})

test('坏行跳过，exit 0', () => {
  const dir = mkdtempSync(join(tmpdir(), 'crr-bad-'))
  const file = join(dir, 'runs.jsonl')
  writeFileSync(file, '{not json}\n' + JSON.stringify(end('a', 'L3', 1)) + '\n')
  const r = spawnSync(process.execPath, [CLI, '--json'], { encoding: 'utf8', env: { ...process.env, CHECK_RUN_LOG_FILE: file } })
  assert.equal(r.status, 0)
  assert.equal(JSON.parse(r.stdout).runs.total, 1)
})
```

- [ ] **Step 2: 跑测试确认失败**

Run: `node --test scripts/common/tools/check-runs-report.test.mjs`
Expected: FAIL，`Cannot find module ... check-runs-report.mjs`

- [ ] **Step 3: 写最小实现**

完整实现以 `docs/prd/20261209115452-check-run-ledger-and-tier-tightening/demo-code.md` §2 为底稿。报告读 `CHECK_RUN_LOG_FILE`（缺省 `RUN_LOG_REL`），关键点：

```javascript
const median = (arr) => {
  const s = [...arr].sort((x, y) => x - y)
  return s[Math.floor((s.length - 1) / 2)]
}
const top = runs.filter((r) => !r.parent)          // D-1：顶层只算父运行
const slowGates = [...gateAgg.entries()].map(([gate, arr]) => ({
  gate, n: arr.length,
  medMs: median(arr.map((g) => g.durMs)),
  totalMs: arr.reduce((s, g) => s + g.durMs, 0),
  bad: arr.filter((g) => g.exit !== 0).length,
})).sort((a, b) => b.totalMs - a.totalMs).slice(0, topN)
```

- [ ] **Step 4: 跑测试确认通过**

Run: `node --test scripts/common/tools/check-runs-report.test.mjs`
Expected: PASS 6 个用例

- [ ] **Step 5: 提交**

```bash
git add scripts/common/tools/check-runs-report.mjs scripts/common/tools/check-runs-report.test.mjs
git commit -m "feat(check): add run ledger report"
```

---

### Task 3: 接线 check-all 与 check-impact

**Files:**
- Modify: `scripts/check-all.mjs`
- Modify: `scripts/common/tools/check-impact.mjs`
- Test: `scripts/common/checks/check-run-instrumentation.test.mjs`

**Interfaces:**
- Consumes: Task 1 的 `startCheckRun` / `setRunMeta` / `logGateRun`。
- Produces: 账本在 `npm run check`、`check:impact`、`check:quick` 下自动产生 start / gate / end；`SESSION_ALLOWED` 含 `log`。

- [ ] **Step 1: 写失败测试（接线守卫，读源码）**

```javascript
// scripts/common/checks/check-run-instrumentation.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { REPO } from '../lib/repo-root.mjs'

const all = readFileSync(join(REPO, 'scripts', 'check-all.mjs'), 'utf8')
const impact = readFileSync(join(REPO, 'scripts', 'common', 'tools', 'check-impact.mjs'), 'utf8')

test('check-all 在入口调用写方并记测试段与子门', () => {
  assert.match(all, /startCheckRun\(\{ tier: skipTests \? 'sub' : 'L4'/)
  assert.match(all, /logGateRun\('tests'/)
  assert.match(all, /logGateRun\(label/)
})

test('SESSION_ALLOWED 放行 log', () => {
  assert.match(all, /new Set\(\[[^\]]*'log'[^\]]*\]\)/)
})

test('check-impact 记入口、影响面与父标记', () => {
  assert.match(impact, /startCheckRun\(\{ tier: quick \? 'L2' : 'L3'/)
  assert.match(impact, /setRunMeta\(\{ changed/)
  assert.match(impact, /CHECK_LOG_PARENT: 'impact'/)
})
```

- [ ] **Step 2: 跑测试确认失败**

Run: `node --test scripts/common/checks/check-run-instrumentation.test.mjs`
Expected: FAIL，三个断言至少各红一次

- [ ] **Step 3: 接线**

`scripts/check-all.mjs`：

```javascript
import { startCheckRun, logGateRun } from './common/lib/check-run-log.mjs'
// ...
const skipTests = process.argv.includes('--skip-tests')
startCheckRun({ tier: skipTests ? 'sub' : 'L4', cmd: 'check', argv: process.argv.slice(2) })
// ② 测试段
const t0Tests = process.hrtime.bigint()
const t = skipTests ? { stdout: '', status: 0, error: null } : spawnSync(/* 原参数不变 */)
logGateRun('tests', Number(process.hrtime.bigint() - t0Tests) / 1e6, t.status ?? null, (t.stdout || '').length)
// runCheck 内
const t0Gate = process.hrtime.bigint()
const r = spawnSync(/* 原参数不变 */)
logGateRun(label, Number(process.hrtime.bigint() - t0Gate) / 1e6, r.status ?? null, (r.stdout || '').length)
// ⑤ 段
const SESSION_ALLOWED = new Set([...原 6 项, 'log'])
```

`scripts/common/tools/check-impact.mjs`：

```javascript
import { startCheckRun, setRunMeta } from '../lib/check-run-log.mjs'
// ...
const quick = argv.includes('--quick')
startCheckRun({ tier: quick ? 'L2' : 'L3', cmd: quick ? 'check:quick' : 'check:impact', argv })
// 影响面算出后
setRunMeta({ changed: changed.length, affected: affected.length, tests: tests.length })
// runFull 内
const r = spawnSync(process.execPath, [join(REPO, 'scripts', 'check-all.mjs')], { cwd: REPO, stdio: 'inherit', env: { ...process.env, CHECK_LOG_PARENT: 'impact' } })
```

- [ ] **Step 4: 跑测试与一次真实运行**

Run: `node --test scripts/common/checks/check-run-instrumentation.test.mjs`
Expected: PASS 3 个用例

Run: `Remove-Item Env:CHECK_RUN_LOG_FILE -ErrorAction SilentlyContinue; npm run check:impact -- --files docs/guide/checks/README.md; Get-Content .session\log\check\runs.jsonl -Tail 4`
Expected: 末 4 行含 `"kind":"start"`、`"tier":"L3"`、`"kind":"gate"`、`"kind":"end"`

- [ ] **Step 5: 提交**

```bash
git add scripts/check-all.mjs scripts/common/tools/check-impact.mjs scripts/common/checks/check-run-instrumentation.test.mjs
git commit -m "feat(check): wire run ledger into check-all and check-impact"
```

---

### Task 4: L1 壳与 13 个入口

**Files:**
- Create: `scripts/common/tools/check-l1.mjs`
- Test: `scripts/common/tools/check-l1.test.mjs`
- Modify: `package.json`
- Modify: `scripts/common/checks/check-observable.test.mjs`
- Modify: `scripts/common/checks/check-skill-criteria.test.mjs`

**Interfaces:**
- Consumes: Task 1 的 `startCheckRun`。
- Produces: `node scripts/common/tools/check-l1.mjs --cmd <name> --targets <a.mjs,b.mjs>` 或 `-- <bin> [args]`；退出码等于目标；stdout 首行不变。

- [ ] **Step 1: 写失败测试**

```javascript
// scripts/common/tools/check-l1.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const CLI = fileURLToPath(new URL('./check-l1.mjs', import.meta.url))
function fixture(body) {
  const dir = mkdtempSync(join(tmpdir(), 'l1-'))
  const p = join(dir, 'target.mjs')
  writeFileSync(p, body)
  return { dir, p }
}

test('透传非零退出码并保留首行', () => {
  const { dir, p } = fixture(`console.log('check-x ok'); process.exit(3)`)
  const file = join(dir, 'runs.jsonl')
  const r = spawnSync(process.execPath, [CLI, '--cmd', 'check:x', '--targets', p], {
    encoding: 'utf8', env: { ...process.env, CHECK_RUN_LOG_FILE: file },
  })
  assert.equal(r.status, 3)
  assert.match(r.stdout, /^check-x ok/)
  const end = readFileSync(file, 'utf8').trim().split('\n').map(JSON.parse).find((x) => x.kind === 'end')
  assert.equal(end.tier, 'L1')
  assert.equal(end.exit, 3)
})

test('缺 --cmd exit 2', () => {
  const r = spawnSync(process.execPath, [CLI, '--targets', 'x.mjs'], { encoding: 'utf8' })
  assert.equal(r.status, 2)
  assert.match(r.stderr, /--cmd/)
})

test('目标不存在 exit 2', () => {
  const r = spawnSync(process.execPath, [CLI, '--cmd', 'check:x', '--targets', 'no/such.mjs'], { encoding: 'utf8' })
  assert.equal(r.status, 2)
  assert.match(r.stderr, /目标不存在/)
})
```

- [ ] **Step 2: 跑测试确认失败**

Run: `node --test scripts/common/tools/check-l1.test.mjs`
Expected: FAIL，`Cannot find module ... check-l1.mjs`

- [ ] **Step 3: 写壳**

```javascript
// scripts/common/tools/check-l1.mjs
import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { startCheckRun } from '../lib/check-run-log.mjs'
import { REPO } from '../lib/repo-root.mjs'

const argv = process.argv.slice(2)
const valueOf = (flag) => { const i = argv.indexOf(flag); return i >= 0 ? argv[i + 1] : null }
const cmd = valueOf('--cmd')
const sep = argv.indexOf('--')
const targets = String(valueOf('--targets') ?? '').split(',').filter(Boolean)
const bin = sep >= 0 ? argv[sep + 1] : null
const binArgs = sep >= 0 ? argv.slice(sep + 2) : []

if (!cmd) { console.error('check-l1: 缺 --cmd <check:域>'); process.exit(2) }
if (targets.length === 0 && !bin) { console.error('check-l1: 缺 --targets 或 -- <bin>'); process.exit(2) }
for (const t of targets) {
  if (!existsSync(resolve(REPO, t))) { console.error(`check-l1: 目标不存在：${t}`); process.exit(2) }
}

startCheckRun({ tier: 'L1', cmd, argv })
let code = 0
const pass = (r) => {
  if (r.stdout) process.stdout.write(r.stdout)
  if (r.stderr) process.stderr.write(r.stderr)
  code = r.status ?? 1
}
if (bin) {
  pass(spawnSync(bin, binArgs, { cwd: REPO, encoding: 'buffer', stdio: ['inherit', 'pipe', 'pipe'] }))
} else {
  for (const t of targets) {
    pass(spawnSync(process.execPath, [join(REPO, t)], { cwd: REPO, encoding: 'buffer', stdio: ['inherit', 'pipe', 'pipe'] }))
    if (code !== 0) break
  }
}
process.exit(code)
```

- [ ] **Step 4: 改 13 个入口并同步两处钉死测试**

`package.json` 的 13 条新值：

```text
check:cli-help        node scripts/common/tools/check-l1.mjs --cmd check:cli-help --targets scripts/common/checks/check-cli-help.mjs
check:slots           node scripts/common/tools/check-l1.mjs --cmd check:slots --targets scripts/common/checks/check-slots.mjs
check:contracts       node scripts/common/tools/check-l1.mjs --cmd check:contracts --targets scripts/common/checks/check-contracts.mjs
check:single-source   node scripts/common/tools/check-l1.mjs --cmd check:single-source --targets scripts/common/checks/check-single-source.mjs
check:attribution     node scripts/common/tools/check-l1.mjs --cmd check:attribution --targets scripts/common/checks/check-attribution.mjs
check:vocab           node scripts/common/tools/check-l1.mjs --cmd check:vocab --targets scripts/common/checks/check-vocab.mjs
check:skill-refs      node scripts/common/tools/check-l1.mjs --cmd check:skill-refs --targets scripts/common/checks/check-skill-refs.mjs
check:legacy-paths    node scripts/common/tools/check-l1.mjs --cmd check:legacy-paths -- node scripts/common/checks/check-legacy-paths.mjs --phase=live
check:legacy-paths:shim node scripts/common/tools/check-l1.mjs --cmd check:legacy-paths:shim -- node scripts/common/checks/check-legacy-paths.mjs --phase=shim
check:model           node scripts/common/tools/check-l1.mjs --cmd check:model --targets scripts/common/checks/check-model-values.mjs,scripts/common/checks/check-doc-nodes.mjs
check:skills          node scripts/common/tools/check-l1.mjs --cmd check:skills --targets scripts/common/checks/check-skill-single-source.mjs
check:observable      node scripts/common/tools/check-l1.mjs --cmd check:observable -- scs check observable --check --terms data/docgen/models/rules/vocab/observable-terms.json --exempt data/docgen/models/rules/vocab/observable-exempt.json
check:skill-criteria  node scripts/common/tools/check-l1.mjs --cmd check:skill-criteria --targets scripts/common/checks/check-skill-criteria.mjs
```

两处钉死测试同步改为匹配新入口值：

```javascript
// scripts/common/checks/check-observable.test.mjs
assert.match(obs, /^node scripts\/common\/tools\/check-l1\.mjs --cmd check:observable -- scs check observable( --check)? --terms \S+ --exempt \S+$/)
// scripts/common/checks/check-skill-criteria.test.mjs
assert.equal(pkg.scripts['check:skill-criteria'], 'node scripts/common/tools/check-l1.mjs --cmd check:skill-criteria --targets scripts/common/checks/check-skill-criteria.mjs')
```

- [ ] **Step 5: 跑测试与 L1 冒烟**

Run: `node --test scripts/common/tools/check-l1.test.mjs scripts/common/checks/check-observable.test.mjs scripts/common/checks/check-skill-criteria.test.mjs`
Expected: PASS

Run: `npm run check:skills; Select-String -Path .session\log\check\runs.jsonl -Pattern '"tier":"L1"' | Select-Object -Last 2`
Expected: 命中 ≥2 行（start 与 end 各一）

- [ ] **Step 6: 提交**

```bash
git add scripts/common/tools/check-l1.mjs scripts/common/tools/check-l1.test.mjs package.json scripts/common/checks/check-observable.test.mjs scripts/common/checks/check-skill-criteria.test.mjs
git commit -m "feat(check): route L1 domain gates through wrapper"
```

---

### Task 5: 技能正文收紧

**Files:**
- Modify: `skills/reviewing-check-usage/SKILL.md`
- Modify: `skills/modeling-conventions/SKILL.md:26`
- Modify: `skills/modeling-conventions/references/modeling.md:20`
- Modify: `skills/rule-modeling/SKILL.md:30,43`
- Modify: `skills/carrier-conventions/references/skill-structure.md:20`
- Modify: `skills/agent-modeling/SKILL.md:60`
- Modify: `skills/agent-modeling/references/tpl-model-interpreter.md:51`
- Modify: `docs/guide/checks/README.md`

**Interfaces:**
- Consumes: Task 1–4 不参与；纯正文改动。
- Produces: 使用点入集门槛取消、C2c、取数节、5 处降档、2 处交付证据。

- [ ] **Step 1: 先跑判据，确认当前全红（判别力反证）**

Run: `npx scs search "C2c 全量闸" --path skills/reviewing-check-usage/SKILL.md --json --limit 5`
Expected: `total=0`

Run: `npx scs search "npm run check:impact" --path skills/modeling-conventions skills/rule-modeling skills/carrier-conventions --json --limit 50`
Expected: `total` <5

- [ ] **Step 2: 改技能正文**

`skills/reviewing-check-usage/SKILL.md` 四处：

1. 范围：活载体改为 `skills/**`、`docs/prd/**`、`docs/guide/**`、`README.md`、`skilldependencies/**`、`src/docgen/models/**`；`docs/superpowers/**` 为准活载体；`docs/devworkflows/**` 等不取点；使用点定义改为「执行性指令行即入集」并给封闭豁免清单；基线不写死数字。
2. 新增「取数（scs search）」节：清单 / 只数 / 落盘 / 单载体 / 分页五条命令，写明 `--out` 三条约束与 `--include` basename 陷阱。
3. C2a 末句加「L4 另受 C2c 约束」；新增「### C2c 全量闸」三条：L4 只在送审 / 交付、须带「全量理由：」、同 diff ≤1 条；并写「C2c 优先出卡，C7 不再重复出 P2」。
4. 删「存量 31 行」的写死数字，改为基线取命令的 `total`。

5 处降档与 2 处证据的逐行替换文本，逐字取 `docs/prd/20261209115452-check-run-ledger-and-tier-tightening/demo-code.md` §4 的表；指南只新增提交节点示例，原全量示例不动（`docs/guide/checks/README.md` 在「# 全量门禁」前插入三行 `check:impact` 示例）。

- [ ] **Step 3: 跑判据确认转绿**

Run: `npx scs search "C2c 全量闸" --path skills/reviewing-check-usage/SKILL.md --json --limit 5`
Expected: `total=1`

Run: `npx scs search "npm run check:impact" --path skills/modeling-conventions skills/rule-modeling skills/carrier-conventions --json --limit 50`
Expected: `total` ≥5

Run: `npx scs search "交付节点" --path skills/agent-modeling --json --limit 20`
Expected: 命中行同时含 `末行` 或 `exit 0`

- [ ] **Step 4: 跑形态门**

Run: `npx scs check skills --root . --manifest skilldependencies/manifest.json --json`
Expected: `"findings": []`

Run: `node scripts/check-all.mjs --skip-tests 2>&1 | Select-String -Pattern 'markdown 检查|未通过'`
Expected: `④ markdown 检查通过`

- [ ] **Step 5: 跑使用点审查**

按 `skills/reviewing-check-usage/SKILL.md` 对本次 diff 自演一次：5 处降档行按 C1/C2a/C3/C5/C7/C2c 逐条核，交付两行按 C2c 核「全量理由」。输出汇总行与问题卡；P0/P1 必须为 0，凭证追加到 `docs/reports/check-keys.jsonl`（每行一条，key 按五元组 sha1 复算）。

- [ ] **Step 6: 提交**

```bash
git add skills/reviewing-check-usage/SKILL.md skills/modeling-conventions/SKILL.md skills/modeling-conventions/references/modeling.md skills/rule-modeling/SKILL.md skills/carrier-conventions/references/skill-structure.md skills/agent-modeling/SKILL.md skills/agent-modeling/references/tpl-model-interpreter.md docs/guide/checks/README.md docs/reports/check-keys.jsonl
git commit -m "docs(check): tighten L4 gate and downgrade commit-node usage"
```

---

### Task 6: 交付验收与数据回收

**Files:**
- Create: `docs/devworkflows/20261209115452-check-run-ledger-and-tier-tightening/gate-record.md`
- Create: `docs/reports/20261209115452-check-run-ledger-and-tier-tightening/delivery-audit.md`

**Interfaces:**
- Consumes: Task 1–5 全部产物。
- Produces: 全量门禁绿、账本样本、交付审计记录；B3 的数据入口。

- [ ] **Step 1: 跑全量门禁**

Run: `npm run check`
Expected: 末行 `check 全部通过`，exit 0

- [ ] **Step 2: 核 V-1 至 V-16**

按 spec §4 逐条跑；V-14 / V-15 样本不足 5 时写「未定」，不判红。把每条的命令输出首行记入 delivery-audit。

- [ ] **Step 3: 出报告并留样本**

Run: `npm run check:runs --since all`
Expected: 首行含 `check-runs 报告`，`byTier` 至少含 L1/L3/L4 与 `sub` 分列，`slowGates` 行数 ≥4

- [ ] **Step 4: 写 gate-record 与 delivery-audit**

gate-record 六列齐：批次 / 内容 / 出口判据 / 结果 / 回滚 / 备注；delivery-audit 每行「验收项 / 命令或 path:line / 结论」。两份都要写清「gate-record 当前无自动消费者」（dev-workflow 已于 2026-12-08 归档）。

- [ ] **Step 5: 提交**

```bash
git add docs/devworkflows/20261209115452-check-run-ledger-and-tier-tightening/gate-record.md docs/reports/20261209115452-check-run-ledger-and-tier-tightening/delivery-audit.md
git commit -m "docs(check): record delivery audit for run ledger"
```

---

## 附录 A TC 认领表

| TC | 验收命令 | 任务 |
|---|---|---|
| TC-001 | `npm run check:impact` 后账本含 L3 的 start 与同 id 的 end | Task 1、3 |
| TC-002 | `npm run check` 后账本含 `"tier":"L4"` 的 end | Task 1、3 |
| TC-003 | 账本含同 id 的 start / gate / end，且 `gate` 为 `tests` | Task 1、3 |
| TC-004 | `CHECK_RUN_LOG=0` 前后账本行数差为 0 | Task 1 |
| TC-005 | `CHECK_RUN_LOG_FILE` 改落点后新文件有行、默认落点不增 | Task 1 |
| TC-006 | 手删一条 end 后 `runs.interrupted` ≥1 | Task 2 |
| TC-007 | 同一 id 的 end 的 `durMs` ≥0 且 `atMs` 不早于 start | Task 1 |
| TC-008 | 落点不可写时命令退出码不变 | Task 1 |
| TC-009 | `npm run check:runs` 首行含 `check-runs 报告`，exit 0 | Task 2 |
| TC-010 | `npm run check:runs -- --json` 含 byTier / cost / findings / slowGates | Task 2 |
| TC-011 | `--top 50 --json` 的 slowGates ≥4，`t11-probe` 的 medMs = 1000 | Task 2 |
| TC-012 | 空账本首行 `check-runs：无记录`，exit 0 | Task 2 |
| TC-013 | 账本目录缺失走同一分支且无异常栈 | Task 2 |
| TC-014 | `--since 7x` exit 2 且 stderr 含 `<n>d` | Task 2 |
| TC-015 | `--since 24h` 排除 3 天前样本 | Task 2 |
| TC-016 | `--top 1` 的 slowGates 长度 = 1 | Task 2 |
| TC-017 | 坏行跳过，其余照算，exit 0 | Task 2 |
| TC-018 | 单行账本 ≤1024 字节 | Task 1 |
| TC-019 | impact 的 end 行含 changed / affected / tests | Task 3 |
| TC-020 | 升级后 topLevel +1、wallMs 增量为父 durMs、subRuns +1 | Task 2、3 |
| TC-021 | 无改动时新增 2 行且首行 `impact 未执行` | Task 3 |
| TC-022 | 子运行失败时父 exit = 1 且父子 tier 为 L3 / L4 | Task 3 |
| TC-023 | `.session/log` 放行后 ⑤ 段通过且无 `[session]` | Task 3 |
| TC-024 | 未放行目录形态 ⑤ 段判红，exit 1 | Task 3 |
| TC-025 | 账本目录删除后 ⑤ 段走跳过 | Task 3 |
| TC-026 | `C2c 全量闸` 在技能正文命中 1 次 | Task 5 |
| TC-027 | 提交节点 L4 判 P1 | Task 5 |
| TC-028 | 送审 L4 缺全量理由判 P1 | Task 5 |
| TC-029 | 同 diff 两条 L4 判 P1 | Task 5 |
| TC-030 | 送审 L4 带全量理由放行 | Task 5 |
| TC-031 | 删 C2c 段后检索 total = 0 | Task 5 |
| TC-032 | 提交节点 L3 不判 C2c | Task 5 |
| TC-033 | 取数节在位，`scs search` 出现 ≥2 次 | Task 5 |
| TC-034 | `--out` 仓外成功，正文含两条约束 | Task 5 |
| TC-035 | `--out` 目标已存在非零退出且原文件不变 | Task 5 |
| TC-036 | `--out` 落在 root 内被拒 | Task 5 |
| TC-037 | `--files-only` 与 `--out` 互斥 | Task 5 |
| TC-038 | 正文无写死基线数字 | Task 5 |
| TC-039 | 三技能目录 `check:impact` 命中 ≥5 | Task 5 |
| TC-040 | 每条命中行同时含「提交节点」与「出处：MAP3」 | Task 5 |
| TC-041 | 缺出处判 P1 | Task 5 |
| TC-042 | 交付节点 L4 且带末行或 exit 0 | Task 5 |
| TC-043 | 只写「确保通过」判 P2 | Task 5 |
| TC-044 | `scs check skills` 的 findings 为空 | Task 5 |
| TC-045 | 表格列数不齐时 ④ 段判红 | Task 5 |
| TC-046 | `npm run check:skills` 后账本含 `"tier":"L1"` | Task 4 |
| TC-047 | 域门红时 wrapper exit 与账本 exit 都非 0 | Task 4 |
| TC-048 | wrapper 不改域门 stdout 首行 | Task 4 |

## 自检

- **Spec coverage**：spec 的 R1–R9 分别落在 Task 1（R1）、Task 2（R2）、Task 3（R3/R4）、Task 4（R9）、Task 5（R5/R6/R7/R8）、Task 6（验收与 B3）。无缺口。
- **Placeholder scan**：无 TBD / TODO；正文提到的完整文件以 `demo-code.md` 对应节为底稿，属仓内可打开的具体源，不是占位。
- **Type consistency**：`startCheckRun({ tier, cmd, argv })`、`setRunMeta(patch)`、`logGateRun(gate, durMs, exit, outBytes)` 在 Task 1 定义，Task 3/4 按同一签名调用；`slowGates[]` 的 `medMs` / `totalMs` / `bad` 在 Task 2 与 spec §3.1 一致。
