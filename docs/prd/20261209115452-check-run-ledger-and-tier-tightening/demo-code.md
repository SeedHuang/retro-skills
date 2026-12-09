# 预设计代码（参考件，不是实现）

> 参考件，不是实现。设计阶段不落盘：`src/`、`scripts/` 下不建同名文件；开工批次（B1）再按此实现。
> 与 `index.md` §3.1 一一对应；字段增减以 §7 遗留 Q-2 的裁定为准。

## 0 技术决定（testcase 编写后收敛）

| 编号 | 议题 | 决定 | 理由 | 影响 |
|---|---|---|---|---|
| D-1 | 升级全量的子运行被算进顶层墙钟 | `top` 判定改为 `!r.parent`；`byTier` 仍按 `tier` 统计全部 end 行；报告新增 `runs.subRuns` | 子进程写 `tier:"L4"` 加 `parent:"impact"`，只剔 `tier==='sub'` 会把它算进去，与 PRD §6「不把子运行计入顶层墙钟」冲突；新增字段会破坏 Q-2 的十二字段裁定 | 报告 `top`、`runs` 与文本行；账本 schema 不变；TC-020 预期不变 |
| D-2 | 聚合耗时字段名 | 事件行保留 `durMs`；`slowGates[]` 固定 `{gate, n, medMs, totalMs, bad}`，不出现 `durMs`；报告文本用 `medMs` | 聚合对象没有「单次时长」语义，与事件行同名会误读 | 只影响报告 JSON 字段名；PRD V-4 断言 `medMs`；TC-011 同时断言 `medMs` 与 `totalMs` |


## 1 `scripts/common/lib/check-run-log.mjs`（账本写方）

落点：`.session/log/check/runs.jsonl`；start 行与 gate 行异步写，end 行同步写。

```javascript
// check 运行账本：默认开启，追加写 .session/log/check/runs.jsonl（.session/ 已 gitignore）。
// 一行一个事件：start / gate / end，同一 id 即同一次运行；start 无 end = 被中断或崩溃。
// 除 end 行外全部异步写；end 行在进程退出时同步写一行（异步写会随进程一起丢掉）。
// 关闭：CHECK_RUN_LOG=0；换路径：CHECK_RUN_LOG_FILE=<相对仓根或绝对路径>。
import { closeSync, mkdirSync, openSync, readFileSync, statSync, write, writeSync } from 'node:fs'
import { dirname, isAbsolute, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')
export const RUN_LOG_DIR_REL = '.session/log/check'
export const RUN_LOG_REL = `${RUN_LOG_DIR_REL}/runs.jsonl`

const startedAt = new Date()
const startedMs = Date.now()
const t0 = process.hrtime.bigint()
const id = `c-${startedMs.toString(36)}-${process.pid}`
const counts = { out: 0, err: 0 }
const enabled = process.env.CHECK_RUN_LOG !== '0'
const file = process.env.CHECK_RUN_LOG_FILE
  ? (isAbsolute(process.env.CHECK_RUN_LOG_FILE) ? process.env.CHECK_RUN_LOG_FILE : join(REPO, process.env.CHECK_RUN_LOG_FILE))
  : join(REPO, RUN_LOG_REL)
let fd = null
let bound = false
let closed = false
let meta = {}

function readBranch() {
  try {
    const head = readFileSync(join(REPO, '.git', 'HEAD'), 'utf8').trim()
    const m = /^ref:\s*refs\/heads\/(.+)$/.exec(head)
    return m ? m[1] : null
  } catch {
    return null
  }
}

function bytesOf(chunk, encoding) {
  if (typeof chunk === 'string') return Buffer.byteLength(chunk, typeof encoding === 'string' ? encoding : 'utf8')
  return chunk && typeof chunk.length === 'number' ? chunk.length : 0
}

function tap(stream, key) {
  const orig = stream.write.bind(stream)
  stream.write = (chunk, encoding, cb) => {
    counts[key] += bytesOf(chunk, encoding)
    return orig(chunk, encoding, cb)
  }
}

function ensureFd() {
  if (fd !== null) return fd
  try {
    mkdirSync(dirname(file), { recursive: true })
    fd = openSync(file, 'a')
  } catch {
    fd = null
  }
  return fd
}

function encode(row) {
  return JSON.stringify({ v: 1, id, ...row }) + '\n'
}

function appendAsync(row) {
  const f = ensureFd()
  if (f === null) return
  try {
    write(f, encode(row), () => {})
  } catch {}
}

function appendSync(row) {
  const f = ensureFd()
  if (f === null) return
  try {
    writeSync(f, encode(row))
  } catch {}
}

// findings 只在「本轮确实重写过」时计数：check-all 开跑前会删该文件，mtime 早于开跑即上一轮残留。
function findingsCount() {
  const p = join(REPO, 'output/registry/findings.jsonl')
  try {
    if (statSync(p).mtimeMs < startedMs) return null
    let n = 0
    for (const line of readFileSync(p, 'utf8').split('\n')) {
      if (!line.trim()) continue
      try {
        const row = JSON.parse(line)
        if (row && row.code != null) n += 1
      } catch {}
    }
    return n
  } catch {
    return null
  }
}

/** 开始计时并写 start 行；同一进程只绑一次。 */
export function startCheckRun({ tier, cmd, argv = [] }) {
  if (!enabled || bound) return
  bound = true
  tap(process.stdout, 'out')
  tap(process.stderr, 'err')
  appendAsync({
    kind: 'start',
    tier,
    cmd,
    argv,
    at: startedAt.toISOString(),
    atMs: startedMs,
    branch: readBranch(),
    pid: process.pid,
    parent: process.env.CHECK_LOG_PARENT ?? null,
    root: REPO,
  })
  process.on('exit', (code) => {
    if (closed) return
    closed = true
    appendSync({
      kind: 'end',
      tier,
      cmd,
      at: new Date().toISOString(),
      atMs: Date.now(),
      durMs: Math.round(Number(process.hrtime.bigint() - t0) / 1e6),
      exit: typeof code === 'number' ? code : (process.exitCode ?? 0),
      outBytes: counts.out,
      errBytes: counts.err,
      findings: findingsCount(),
      ...meta,
    })
    try {
      if (fd !== null) closeSync(fd)
    } catch {}
  })
}

/** 运行中补充字段（改动文件数 / 受影响测试数等），并入 end 行。 */
export function setRunMeta(patch) {
  meta = { ...meta, ...patch }
}

/** 单门耗时；同一进程内多次调用各写一行。 */
export function logGateRun(gate, durMs, exit, outBytes = 0) {
  if (!enabled) return
  appendAsync({ kind: 'gate', atMs: Date.now(), gate, durMs: Math.round(durMs), exit, outBytes })
}
```

## 2 `scripts/common/tools/check-runs-report.mjs`（汇总报告）

读同一份 jsonl，按 `id` 配对 start 与 end，输出按档位统计与最慢子门。

```javascript
// check-runs-report.mjs —— 读 .session/log/check/runs.jsonl，汇总「跑了几次 / 每次多久 / 输出多大 / 有没有命中」。
// 用法：node scripts/common/tools/check-runs-report.mjs [--since 7d|24h|30m|all] [--top 5] [--json]
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { REPO } from '../lib/repo-root.mjs'
import { RUN_LOG_REL } from '../lib/check-run-log.mjs'

const argv = process.argv.slice(2)
const argOf = (flag, fallback) => {
  const i = argv.indexOf(flag)
  return i >= 0 ? argv[i + 1] : fallback
}
const sinceArg = argOf('--since', 'all')
const topN = Number(argOf('--top', '5'))
const asJson = argv.includes('--json')

function sinceMs() {
  if (sinceArg === 'all') return 0
  const m = /^(\d+)([dhm])$/.exec(sinceArg)
  if (!m) {
    console.error(`--since 只接受 <n>d / <n>h / <n>m / all，收到：${sinceArg}`)
    process.exit(2)
  }
  const mult = { d: 86400000, h: 3600000, m: 60000 }[m[2]]
  return Date.now() - Number(m[1]) * mult
}

const file = join(REPO, RUN_LOG_REL)
const since = sinceMs()
const rows = existsSync(file)
  ? readFileSync(file, 'utf8').split('\n').filter(Boolean).flatMap((line) => {
    try { return [JSON.parse(line)] } catch { return [] }
  })
  : []
const picked = rows.filter((r) => (r.atMs ?? 0) >= since)
const starts = new Map()
for (const r of picked) if (r.kind === 'start') starts.set(r.id, r)
const ends = picked.filter((r) => r.kind === 'end')
const endIds = new Set(ends.map((e) => e.id))
const runs = ends.map((e) => ({ ...(starts.get(e.id) ?? {}), ...e }))
const gates = picked.filter((r) => r.kind === 'gate')
const interrupted = [...starts.values()].filter((s) => !endIds.has(s.id))

const pct = (arr, p) => {
  if (!arr.length) return 0
  const s = [...arr].sort((a, b) => a - b)
  return s[Math.min(s.length - 1, Math.floor((s.length - 1) * p))]
}
const sum = (arr, f) => arr.reduce((n, r) => n + (Number(f(r)) || 0), 0)
const fmtMs = (ms) => (ms >= 60000 ? `${(ms / 60000).toFixed(1)}m` : `${(ms / 1000).toFixed(1)}s`)
const fmtBytes = (b) => (b >= 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${(b / 1024).toFixed(0)} KB`)

const byTier = new Map()
for (const r of runs) {
  const k = r.tier ?? '?'
  const a = byTier.get(k) ?? []
  a.push(r)
  byTier.set(k, a)
}
const top = runs.filter((r) => !r.parent)
const hits = runs.filter((r) => (r.findings ?? 0) > 0)

const gateAgg = new Map()
for (const g of gates) {
  const a = gateAgg.get(g.gate) ?? []
  a.push(g)
  gateAgg.set(g.gate, a)
}
// D-2 / V-13：聚合耗时报中位数，不是均值；样本 [1000,1000,9000] 的 medMs 必须是 1000。
const median = (arr) => {
  const s = [...arr].sort((x, y) => x - y)
  return s[Math.floor((s.length - 1) / 2)]
}
const slowGates = [...gateAgg.entries()]
  .map(([gate, arr]) => ({
    gate,
    n: arr.length,
    medMs: median(arr.map((g) => g.durMs)),
    totalMs: arr.reduce((sum, g) => sum + g.durMs, 0),
    bad: arr.filter((g) => g.exit !== 0).length,
  }))
  .sort((a, b) => b.totalMs - a.totalMs)
  .slice(0, topN)

const report = {
  file,
  window: { from: picked[0]?.at ?? null, to: picked.at(-1)?.at ?? null },
  runs: { total: runs.length, topLevel: top.length, subRuns: runs.length - top.length, interrupted: interrupted.length },
  byTier: [...byTier.entries()].map(([tier, arr]) => ({
    tier,
    n: arr.length,
    medMs: pct(arr.map((r) => r.durMs), 0.5),
    p90Ms: pct(arr.map((r) => r.durMs), 0.9),
    maxMs: Math.max(...arr.map((r) => r.durMs)),
    totalMs: sum(arr, (r) => r.durMs),
    outBytes: sum(arr, (r) => r.outBytes),
  })).sort((a, b) => b.n - a.n),
  cost: {
    wallMs: sum(top, (r) => r.durMs),
    outBytes: sum(runs, (r) => r.outBytes),
    medOutBytes: pct(runs.map((r) => r.outBytes), 0.5),
  },
  findings: {
    runsWithFindings: hits.length,
    hitRate: runs.length ? Number((hits.length / runs.length).toFixed(2)) : 0,
    total: sum(runs, (r) => r.findings),
  },
  slowGates,
}

if (asJson) {
  console.log(JSON.stringify(report, null, 2))
  process.exit(0)
}
if (runs.length === 0) {
  console.log(`check-runs：无记录（${file}）；先跑一次 npm run check 或 npm run check:impact`)
  process.exit(0)
}
console.log(`check-runs 报告｜窗口 ${report.window.from} .. ${report.window.to}｜样本 ${report.runs.total} 次（顶层 ${report.runs.topLevel}，子运行 ${report.runs.subRuns}，中断 ${report.runs.interrupted}）`)
console.log('档位            次数  中位    p90    最大   合计')
for (const t of report.byTier) {
  console.log(`${t.tier.padEnd(16)}${String(t.n).padStart(4)}  ${fmtMs(t.medMs).padStart(6)}  ${fmtMs(t.p90Ms).padStart(6)}  ${fmtMs(t.maxMs).padStart(6)}  ${fmtMs(t.totalMs).padStart(6)}`)
}
console.log(`输出：合计 ${fmtBytes(report.cost.outBytes)}｜单次中位 ${fmtBytes(report.cost.medOutBytes)}｜顶层墙钟 ${fmtMs(report.cost.wallMs)}`)
console.log(`命中：${report.findings.runsWithFindings}/${report.runs.total} 次有 finding（${Math.round(report.findings.hitRate * 100)}%），合计 ${report.findings.total} 条`)
if (slowGates.length > 0) {
  console.log(`最慢门 Top${slowGates.length}：` + slowGates.map((g) => `${g.gate} ${fmtMs(g.medMs)}×${g.n}${g.bad ? `(红${g.bad})` : ''}`).join('｜'))
}
```

## 3 接线（三处，与 §3.1 改动面一致）

| 文件 | 接法 |
|---|---|
| `scripts/check-all.mjs` | 入口调 `startCheckRun({ tier: skipTests ? 'sub' : 'L4', cmd: 'check', argv })`；② 测试段与 `runCheck` 各包一段计时调 `logGateRun`；`SESSION_ALLOWED` 加 `log` |
| `scripts/common/tools/check-impact.mjs` | 入口调 `startCheckRun({ tier: quick ? 'L2' : 'L3', cmd, argv })`；算出影响面后调 `setRunMeta({ changed, affected, tests })`；升级全量的子进程用 `env` 带 `CHECK_LOG_PARENT=impact` |
| `package.json` | `scripts` 加 `check:runs`，指向报告脚本 |

## 4 待替换行（5 处降档 + 2 处补证据）

降档行同时补齐三件：替代命令、节点词、出处具体值。

| 文件 | 原行 | 替换为 |
|---|---|---|
| `skills/modeling-conventions/SKILL.md:26` | `6. **改完必跑三件**：生成 / 一致性检查、门禁、`npm run check`；三者 exit 0 才算完。` | `6. **改完必跑三件**：生成 / 一致性检查、门禁、`npm run check:impact`（提交节点）；三者 exit 0 才算完（出处：MAP3 §3 映射表）。` |
| `skills/modeling-conventions/references/modeling.md:20` | `6. **改完必跑三件**：生成 / 一致性检查、门禁、`npm run check`；三者 exit 0 才算完。核对：三条命令的输出留在本轮记录里。` | `6. **改完必跑三件**：生成 / 一致性检查、门禁、`npm run check:impact`（提交节点）；三者 exit 0 才算完（出处：MAP3 §3 映射表）。核对：三条命令的输出留在本轮记录里。` |
| `skills/rule-modeling/SKILL.md:30` | `6. **过门**：正文有意变更时 `npm run rules:baseline:update` → `npm run rules:gate` → `npm run check`。` | `6. **过门**：正文有意变更时 `npm run rules:baseline:update` → `npm run rules:gate` → `npm run check:impact`，末步 exit 0（提交节点；出处：MAP3 §3 映射表）。` |
| `skills/rule-modeling/SKILL.md:43` | `3. `npm run check` 通过。` | `3. `npm run check:impact` 退出 0（提交节点；出处：MAP3 §3 映射表）。` |
| `skills/carrier-conventions/references/skill-structure.md:20` | `移动 / 改名 references 后，跑 `npm run check`，末行 `check 全部通过` 且 exit 0；技能自查段须以 `0 findings` 开头。` | `移动 / 改名 references 后，跑 `npm run check:impact`，exit 0；技能自查段须以 `0 findings` 开头（提交节点；出处：MAP3 §3 映射表）。` |
| `skills/agent-modeling/SKILL.md:60` | `` `verify` + `gate` + `npm run check` 全绿后合并。 `` | `` `verify` + `gate` + `npm run check`（交付节点）末行 `check 全部通过` 后合并（出处：MAP3 §3 映射表）。 `` |
| `skills/agent-modeling/references/tpl-model-interpreter.md:51` | `4. `npm run check` 末行 `check 全部通过`。` | `4. `npm run check`（交付节点）末行 `check 全部通过`，exit 0（出处：MAP3 §3 映射表）。` |

## 5 技能正文新增段（C2c）

```markdown
### C2c 全量闸

L4（`npm run check`）只在送审 / 交付节点允许；提交 / 批出口出现 L4 判 P1。
送审 / 交付的 L4 行须同段写 `全量理由：<可核事实>`（跨三域改动 / 改了门禁自身 / 发布前），缺判 P1。
同一 diff 内 L4 使用点 ≤1 条；超出判 P1，合并到节点最强的一条。
```
