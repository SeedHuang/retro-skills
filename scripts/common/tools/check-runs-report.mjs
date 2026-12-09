// check-runs-report.mjs —— 读 .session/log/check/runs.jsonl，汇总「跑了几次 / 每次多久 / 输出多大 / 有没有命中」。
// 用法：node scripts/common/tools/check-runs-report.mjs [--since 7d|24h|30m|all] [--top 5] [--json]
// 账本落点：CHECK_RUN_LOG_FILE（绝对路径，或相对仓根）优先，缺省 RUN_LOG_REL。
// 口径：按 id 配对 start 与 end；byTier 只统计 L1–L4（sub 是运行种类标记，子运行只计入 runs.subRuns）；
//       slowGates 固定 {gate, n, medMs, totalMs, bad}，medMs 取中位数不是均值。
import { existsSync, readFileSync } from 'node:fs'
import { isAbsolute, join } from 'node:path'
import { REPO } from '../lib/repo-root.mjs'
import { RUN_LOG_REL } from '../lib/check-run-log.mjs'

/** byTier 的档位全集；`sub` 不在其中 */
const TIERS = ['L1', 'L2', 'L3', 'L4']

const argv = process.argv.slice(2)
const argOf = (flag, fallback) => {
  const i = argv.indexOf(flag)
  return i >= 0 ? argv[i + 1] : fallback
}
const sinceArg = argOf('--since', 'all')
const topRaw = argOf('--top', '5')
const topN = Number(topRaw)
if (!Number.isInteger(topN) || topN <= 0) {
  console.error(`--top 只接受正整数，收到：${topRaw}`)
  process.exit(2)
}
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

const file = process.env.CHECK_RUN_LOG_FILE
  ? (isAbsolute(process.env.CHECK_RUN_LOG_FILE) ? process.env.CHECK_RUN_LOG_FILE : join(REPO, process.env.CHECK_RUN_LOG_FILE))
  : join(REPO, RUN_LOG_REL)
const since = sinceMs()
// 账本缺失与账本目录缺失走同一分支：坏行同样逐行跳过，不让一行脏数据废掉整份报告。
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

// D-1：顶层只算父运行；子进程会写同档 tier 加 parent，只剔 tier==='sub' 会把它算进墙钟
const top = runs.filter((r) => !r.parent)
// 「命中」的分子分母都取顶层：findings.total 也只加顶层，同一行里不能两种口径混用
const hits = top.filter((r) => (r.findings ?? 0) > 0)

const byTier = new Map(TIERS.map((t) => [t, []]))
for (const r of runs) {
  if (!byTier.has(r.tier)) continue
  byTier.get(r.tier).push(r)
}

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
    totalMs: arr.reduce((acc, g) => acc + g.durMs, 0),
    bad: arr.filter((g) => g.exit !== 0).length,
  }))
  .sort((a, b) => b.totalMs - a.totalMs)
  .slice(0, topN)

// gate 行只有 atMs 没有 at：窗口端点统一回落 atMs，否则首行会打出「窗口 null ..」
const atOf = (r) => r?.at ?? (typeof r?.atMs === 'number' ? new Date(r.atMs).toISOString() : null)
const report = {
  file,
  window: { from: atOf(picked[0]), to: atOf(picked.at(-1)) },
  runs: { total: runs.length, topLevel: top.length, subRuns: runs.length - top.length, interrupted: interrupted.length },
  byTier: [...byTier.entries()]
    .filter(([, arr]) => arr.length > 0)
    .map(([tier, arr]) => ({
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
    hitRate: top.length ? Number((hits.length / top.length).toFixed(2)) : 0,
    // 升级运行的父 L3 与子 L4 写同一份 findings.jsonl 计数，只加顶层行才不会同一条 finding 记两次
    total: sum(top, (r) => r.findings),
  },
  slowGates,
}

// 不用 process.exit()：stdout 是管道时会在写完前退出，JSON 被截断（仓内 check-all.mjs 同款约定）
if (asJson) {
  console.log(JSON.stringify(report, null, 2))
} else if (runs.length === 0) {
  console.log(`check-runs：无记录（${file}）；先跑一次 npm run check 或 npm run check:impact`)
} else {
  console.log(`check-runs 报告｜窗口 ${report.window.from} .. ${report.window.to}｜样本 ${report.runs.total} 次（顶层 ${report.runs.topLevel}，子运行 ${report.runs.subRuns}，中断 ${report.runs.interrupted}）`)
  console.log('档位            次数  中位    p90    最大   合计')
  for (const t of report.byTier) {
    console.log(`${t.tier.padEnd(16)}${String(t.n).padStart(4)}  ${fmtMs(t.medMs).padStart(6)}  ${fmtMs(t.p90Ms).padStart(6)}  ${fmtMs(t.maxMs).padStart(6)}  ${fmtMs(t.totalMs).padStart(6)}`)
  }
  console.log(`输出：合计 ${fmtBytes(report.cost.outBytes)}｜单次中位 ${fmtBytes(report.cost.medOutBytes)}｜顶层墙钟 ${fmtMs(report.cost.wallMs)}`)
  console.log(`命中：${report.findings.runsWithFindings}/${report.runs.topLevel} 次有 finding（${Math.round(report.findings.hitRate * 100)}%），合计 ${report.findings.total} 条`)
  if (slowGates.length > 0) {
    console.log(`最慢门 Top${slowGates.length}：` + slowGates.map((g) => `${g.gate} ${fmtMs(g.medMs)}×${g.n}${g.bad ? `(红${g.bad})` : ''}`).join('｜'))
  }
}
