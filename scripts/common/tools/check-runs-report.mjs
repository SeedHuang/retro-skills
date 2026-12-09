// check-runs-report.mjs —— 读 .session/log/check/ 下的日分片，汇总「跑了几次 / 每次多久 / 输出多大 / 有没有命中」。
// 用法：node scripts/common/tools/check-runs-report.mjs [--since 7d|24h|30m|YYYY-MM-DD|all] [--top 5] [--json] [--root <dir>]
// 账本落点：CHECK_RUN_LOG_FILE（绝对路径，或相对仓根）优先，此时只读该文件（与写方一致，不分片）；
//           否则读 <root>/.session/log/check/ 下所有日分片（精确正则）+ 迁移期遗留的旧 runs.jsonl（存在才读）。
// 窗口：默认最近 3 天（按分片文件名日期，含今天）；--since all 读全部；--since YYYY-MM-DD 读该日及之后；
//       --since <n>d|<n>h|<n>m 保留原语义（按行 atMs 取窗）。
// 口径：先把**所有分片**的行合并，再按 id 配对 start 与 end——跨零点运行时两端落在不同日分片，
//       只按单文件配对会把每次跨零点运行都误判成「中断」。
//       byTier 只统计 L1–L4（sub 是运行种类标记，子运行只计入 runs.subRuns）；
//       slowGates 固定 {gate, n, medMs, totalMs, bad}，medMs 取中位数不是均值。
import { readdirSync, readFileSync } from 'node:fs'
import { isAbsolute, join, resolve } from 'node:path'
import { REPO } from '../lib/repo-root.mjs'
import { RUN_LOG_DIR_REL, RUN_LOG_REL } from '../lib/check-run-log.mjs'

/** byTier 的档位全集；`sub` 不在其中 */
const TIERS = ['L1', 'L2', 'L3', 'L4']
// 分片名精确正则：latest.json / *.bak / 归档 gz 一律不匹配——同一份内容被读两次就会把同一条运行计两遍
const SHARD_RE = /^runs-\d{4}-\d{2}-\d{2}(-\d{2})?\.jsonl$/
const LEGACY_NAME = 'runs.jsonl'
// 默认窗口 = 最近 3 天（含今天）：只读 3 个分片，报告耗时不随账本天数增长
const DEFAULT_WINDOW_DAYS = 3
const DAY_MS = 86400000

const argv = process.argv.slice(2)
const argOf = (flag, fallback) => {
  const i = argv.indexOf(flag)
  return i >= 0 ? argv[i + 1] : fallback
}
// --root：把「读哪本账」指到临时目录（测试用）；显式传入时压过 CHECK_RUN_LOG_FILE
const rootIdx = argv.indexOf('--root')
const root = rootIdx >= 0 && argv[rootIdx + 1] ? resolve(argv[rootIdx + 1]) : REPO
const topRaw = argOf('--top', '5')
const topN = Number(topRaw)
if (!Number.isInteger(topN) || topN <= 0) {
  console.error(`--top 只接受正整数，收到：${topRaw}`)
  process.exit(2)
}
const asJson = argv.includes('--json')

const pad2 = (n) => String(n).padStart(2, '0')
// 窗口按本地日期划：at 是 ISO（UTC），但「哪一天」的语义与写方一致用本地时区
const ymd = (d) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`

// 返回 { fromDate: string|null, fromMs: number }：fromDate 决定读哪几个分片，fromMs 决定丢哪些行
function dateWindow() {
  const arg = argOf('--since', null)
  if (arg === 'all') return { fromDate: null, fromMs: 0 } // null = 不按文件名日期筛
  if (arg !== null) {
    const rel = /^(\d+)([dhm])$/.exec(arg)
    if (rel) {
      const ms = Date.now() - Number(rel[1]) * { d: DAY_MS, h: 3600000, m: 60000 }[rel[2]]
      return { fromDate: ymd(new Date(ms)), fromMs: ms }
    }
    const d = new Date(`${arg}T00:00:00`) // 无 Z = 本地时区零点，与分片名同日界
    if (!/^\d{4}-\d{2}-\d{2}$/.test(arg) || Number.isNaN(d.getTime()) || ymd(d) !== arg) {
      console.error(`--since 只接受 <n>d / <n>h / <n>m / <YYYY-MM-DD> / all，收到：${arg}`)
      process.exit(2)
    }
    return { fromDate: arg, fromMs: d.getTime() }
  }
  const d = new Date()
  d.setHours(0, 0, 0, 0)
  d.setDate(d.getDate() - (DEFAULT_WINDOW_DAYS - 1))
  return { fromDate: ymd(d), fromMs: d.getTime() }
}

const { fromDate, fromMs } = dateWindow()
const dirPath = join(root, RUN_LOG_DIR_REL)
const override = rootIdx >= 0 ? null : process.env.CHECK_RUN_LOG_FILE

// 要读哪些文件 + 窗口外被丢掉的分片数
let files = []
let excludedShards = 0
if (override) {
  files = [{ path: isAbsolute(override) ? override : join(root, override), date: null }]
} else {
  let names = []
  try {
    names = readdirSync(dirPath)
  } catch {} // 账本目录还没建过：与「账本不存在」同一分支（后面 rows 为空）
  const shards = []
  let legacy = null
  for (const name of names.sort()) {
    if (SHARD_RE.test(name)) shards.push({ path: join(dirPath, name), date: name.slice(5, 15) })
    else if (name === LEGACY_NAME) legacy = { path: join(dirPath, name), date: null }
  }
  const inWindow = shards.filter((f) => fromDate === null || f.date >= fromDate)
  excludedShards = shards.length - inWindow.length
  // 旧单文件没有「文件名日期」，是否计入由行内 atMs 决定（迁移期兼容；迁移完成后它是 .bak，不再被读）
  files = legacy ? [...inWindow, legacy] : inWindow
  // 旧账本还在 = 写方已分片但没人迁移过：不点名的话它会一直躺在统计里，且不进 archive() 打包。
  // JSON 模式的提示走 stderr，混进 stdout 会让下游 JSON.parse 直接失败。
  if (legacy) {
    const hint = `检测到未迁移的 runs.jsonl，跑 npm run check:runs:migrate（${legacy.path}）`
    if (asJson) console.error(hint)
    else console.log(hint)
  }
}
const fileLabel = override ? files[0].path : dirPath

// 账本缺失与账本目录缺失走同一分支：坏行同样逐行跳过，不让一行脏数据废掉整份报告。
// 跨文件去重：迁移期同一行可能同时躺在旧 runs.jsonl 与日分片里，重复计会让「跑了几次」凭空变大；
// 只去「前一个文件里已有」的行——单文件内两条字面相同的 gate 行是合法样本，不能被吞掉。
const rows = []
const seenLines = new Set()
for (const f of files) {
  let text
  try {
    text = readFileSync(f.path, 'utf8')
  } catch {
    continue // 单个分片读不了（权限/并发删除）不废掉整份报告
  }
  const inThisFile = new Set()
  for (const raw of text.split('\n')) {
    const line = raw.trim()
    if (!line) continue
    inThisFile.add(line)
    if (seenLines.has(line)) continue
    try { rows.push(JSON.parse(line)) } catch { /* 坏行跳过 */ }
  }
  for (const line of inThisFile) seenLines.add(line)
}
// 时间未知的行（账本兜底的最小行只有 kind/tier/id）按「时间未知」保留：它们没有时间可比，
// 但按 epoch 丢弃会让这些行在默认窗口下永久不可见（旧实现默认 --since all 时是能读到的）。
const tsOf = (r) => {
  if (typeof r.atMs === 'number' && Number.isFinite(r.atMs)) return r.atMs
  const at = typeof r.at === 'string' ? Date.parse(r.at) : NaN
  return Number.isFinite(at) ? at : null
}
// 按时间排序：多文件拼接后不能再靠文件顺序推窗口端点；时间未知的排最前（不参与端点计算，见下方 timed）
const picked = rows
  .filter((r) => { const ts = tsOf(r); return ts === null || ts >= fromMs })
  .sort((a, b) => (tsOf(a) ?? 0) - (tsOf(b) ?? 0))
const starts = new Map()
for (const r of picked) if (r.kind === 'start') starts.set(r.id, r)
const ends = picked.filter((r) => r.kind === 'end')
const endIds = new Set(ends.map((e) => e.id))
const runs = ends.map((e) => ({ ...(starts.get(e.id) ?? {}), ...e }))
const gates = picked.filter((r) => r.kind === 'gate')
// skip 行 = 跳过不跑的那一轮（它同样会写 end 行，故不参与 runs；分母用 runs.total）
const skips = picked.filter((r) => r.kind === 'skip')
// A 类字段校验：skip 行是「这次复用命中」的唯一凭据，字段缺了就无法判断这次复用可不可信，报告会变成假绿。
// fps / reusedFrom 缺 = 不知道复用了哪次的哪份输入；绿复用（没有 failedGate）还必须带 reusedTests，
// 否则下游拿不到「复用了多少用例」，只能按 null 放过去（阶段 B 的 G-5 就是被这条打穿的）。
const skipFieldFindings = []
for (const row of skips) {
  const missing = []
  if (typeof row.fps !== 'string' || row.fps === '') missing.push('fps')
  if (typeof row.reusedFrom !== 'string' || row.reusedFrom === '') missing.push('reusedFrom')
  // 红复用（failedGate 有值）本来就没跑测试，reusedTests 允许缺；绿复用必须有
  if (!row.failedGate && !Number.isInteger(row.reusedTests)) missing.push('reusedTests')
  if (missing.length > 0) skipFieldFindings.push({ id: row.id ?? '(无 id)', missing })
}
const interrupted = [...starts.values()].filter((s) => !endIds.has(s.id))
// 孤儿 end：有 end 没 start——窗口把 start 切在窗外（或 start 行丢了）。它与 interrupted 是同一现象的两端，
// 不点出来就会被读成「这次运行很干净」，而它的 durMs/档位样本其实缺了配对的那一半。
const orphanEnds = ends.filter((e) => !starts.has(e.id))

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
// 端点只取「时间可解析」的行：时间未知的行（最小兜底行）排在前面，拿它当端点会让首行打出 null
const timed = picked.filter((r) => tsOf(r) !== null)
const report = {
  file: fileLabel,
  files: files.map((f) => f.path),
  window: {
    from: atOf(timed[0]),
    to: atOf(timed.at(-1)),
    // 窗口外还有分片时由这两项自证「统计不完整」，防止把截断读成「那几天没跑过」
    fromDate,
    excludedShards,
  },
  runs: {
    total: runs.length,
    topLevel: top.length,
    subRuns: runs.length - top.length,
    interrupted: interrupted.length,
    // 有 end 没 start：窗口把 start 切在窗外（或 start 行丢了），与 interrupted 是同一现象的另一端
    orphanEnds: orphanEnds.length,
  },
  skip: { rows: skips.length, rate: runs.length ? Number((skips.length / runs.length).toFixed(2)) : 0 },
  // 复用命中：一条 skip 行 = 这一轮没真跑、直接拿了上一次的结论；分母与跳过率同口径（runs.total）
  reuseHits: { rows: skips.length, rate: runs.length ? Number((skips.length / runs.length).toFixed(2)) : 0 },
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

// 窗口截断提示：只在真丢了分片时出现，且给出重读全部的办法
const truncNote = excludedShards > 0
  ? `窗口起点 ${fromDate}，早于此的 ${excludedShards} 个分片未计入（--since all 读全部）`
  : null

// 不用 process.exit()：stdout 是管道时会在写完前退出，JSON 被截断（仓内 check-all.mjs 同款约定）
if (asJson) {
  // JSON 模式提示走 stderr：混进 stdout 会让下游 JSON.parse 直接失败
  if (truncNote) console.error(truncNote)
  console.log(JSON.stringify(report, null, 2))
} else if (runs.length === 0) {
  console.log(`check-runs：无记录（${fileLabel}）；先跑一次 npm run check 或 npm run check:impact`)
  if (truncNote) console.log(truncNote)
} else {
  console.log(`check-runs 报告｜窗口 ${report.window.from} .. ${report.window.to}｜样本 ${report.runs.total} 次（顶层 ${report.runs.topLevel}，子运行 ${report.runs.subRuns}，中断 ${report.runs.interrupted}）`)
  if (truncNote) console.log(truncNote)
  console.log('档位            次数  中位    p90    最大   合计')
  for (const t of report.byTier) {
    console.log(`${t.tier.padEnd(16)}${String(t.n).padStart(4)}  ${fmtMs(t.medMs).padStart(6)}  ${fmtMs(t.p90Ms).padStart(6)}  ${fmtMs(t.maxMs).padStart(6)}  ${fmtMs(t.totalMs).padStart(6)}`)
  }
  console.log(`输出：合计 ${fmtBytes(report.cost.outBytes)}｜单次中位 ${fmtBytes(report.cost.medOutBytes)}｜顶层墙钟 ${fmtMs(report.cost.wallMs)}`)
  console.log(`命中：${report.findings.runsWithFindings}/${report.runs.topLevel} 次有 finding（${Math.round(report.findings.hitRate * 100)}%），合计 ${report.findings.total} 条`)
  console.log(`跳过：${report.skip.rows} 个 skip 行 / ${report.runs.total} 次运行（${Math.round(report.skip.rate * 100)}%）`)
  console.log(`复用命中：${report.reuseHits.rows} 次 / ${report.runs.total} 次运行（${Math.round(report.reuseHits.rate * 100)}%）`)
  // 有点出才有得查：孤儿 end 的档位样本缺了 start 那一半（parent / 起跑时刻），不写明就会被当成完整样本
  if (report.runs.orphanEnds > 0) {
    console.log(`孤儿 end：${report.runs.orphanEnds} 条（窗口切断了它们的 start）`)
  }
  if (slowGates.length > 0) {
    console.log(`最慢门 Top${slowGates.length}：` + slowGates.map((g) => `${g.gate} ${fmtMs(g.medMs)}×${g.n}${g.bad ? `(红${g.bad})` : ''}`).join('｜'))
  }
}

// A 类字段缺失判红（在报告照常打印之后）：账本字段不全时报告仍是 0 报错，等于把「复用不可信」读成绿。
// 逐行点出 id 与缺的字段名——只有计数的话，还得自己在一堆行里找出是哪一条。
if (skipFieldFindings.length > 0) {
  for (const { id, missing } of skipFieldFindings) console.error(`[skip] 行 ${id} 缺 A 类字段：${missing.join(', ')}`)
  console.error(`[skip] ${skipFieldFindings.length} 行 skip 缺 A 类字段（复用凭据不完整）`)
  process.exitCode = 1
}
