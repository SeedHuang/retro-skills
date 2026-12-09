// check 运行账本：默认开启，按日分片追加写 .session/log/check/runs-YYYY-MM-DD.jsonl（.session/ 已 gitignore）。
// 一行一个事件：start / gate / skip / end，同一 id 即同一次运行；start 无 end = 被中断或崩溃。
// 除 end 行外全部异步写；end 行在进程退出时同步写一行（异步写会随进程一起丢掉）。
// 复用判断只读 latest.json（只收真跑完的 end 行：skip 与 tier=sub 都不收），统计读扫分片；超期分片由 archive() 按月打包。
// 关闭：CHECK_RUN_LOG=0；换路径：CHECK_RUN_LOG_FILE=<相对仓根或绝对路径>（不分片、不写 latest.json）。
import {
  closeSync, existsSync, mkdirSync, openSync, readdirSync, readFileSync, renameSync, statSync, unlinkSync, write,
  writeFileSync, writeSync,
} from 'node:fs'
import { dirname, isAbsolute, join } from 'node:path'
import { gunzipSync, gzipSync } from 'node:zlib'
import { REPO } from './repo-root.mjs'
import { FINDINGS_REL } from './findings-log.mjs'

export const RUN_LOG_DIR_REL = '.session/log/check'
// 旧版单文件落点：写方已改为按日分片，此常量只为尚未迁移的读方保留
export const RUN_LOG_REL = `${RUN_LOG_DIR_REL}/runs.jsonl`

const LATEST_NAME = 'latest.json'
// 单日上限：超过就切 -01/-02…，避免单文件无限增长（报告与复用都不读全量，切碎只影响统计扫描量）
const DEFAULT_MAX_BYTES = 20 * 1024 * 1024
const DEFAULT_KEEP_DAYS = 90
const DAY_MS = 86400000
// 分片名精确到「日 + 两位序号」：archive() 只认这个形态，别让 .bak / 其它命名混进统计
const SHARD_RE = /^runs-(\d{4}-\d{2})-(\d{2})(?:-\d{2})?\.jsonl$/
// 单行上限：一行一个 JSON 对象，超限会让下游按行解析失败。
const MAX_LINE_BYTES = 1024
const ARGV_ENTRY_MAX = 200

const startedAt = new Date()
const startedMs = Date.now()
const t0 = process.hrtime.bigint()
const id = `c-${startedMs.toString(36)}-${process.pid}`
const counts = { out: 0, err: 0 }
const enabled = process.env.CHECK_RUN_LOG !== '0'

let fd = null
let fdPath = null
// 分卷会换 fd；旧 fd 上的异步写可能还没落盘，先留着，退出时统一关
const fds = new Set()
// 本进程已写给各文件的字节数：异步写尚未落盘时 stat 看不到，分卷判断要靠它补齐
const issued = new Map()
let bound = false
let closed = false
// 本轮写过 skip = 没真跑：end 行照写（中断与耗时统计仍要看得到），但不能拿它刷新 latest.json
let skipLogged = false
let meta = {}
// 账本根：默认仓根，测试与临时账本可传 root 覆盖（只影响「写到哪」，不影响 fps 计算）
let logRoot = REPO
let runTier = null
let runMode = null
let runFps = null
let runFpsDate = null
let runParent = null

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

const pad2 = (n) => String(n).padStart(2, '0')

// 用本地日期：记录里的 at 是 ISO（UTC），但「哪一天」按本地时区划，跨零点才不会把东八区的晚上算到前一天
function ymd(date) {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`
}

/** 当日分片文件名，如 runs-2026-12-10.jsonl */
export function dayFileName(date) {
  return `runs-${ymd(date)}.jsonl`
}

function shardFileName(date, index) {
  return `runs-${ymd(date)}-${pad2(index)}.jsonl`
}

function maxBytes() {
  const n = Number(process.env.CHECK_RUN_LOG_MAX_BYTES)
  return Number.isFinite(n) && n > 0 ? n : DEFAULT_MAX_BYTES
}

// CHECK_RUN_LOG_FILE 是「整本账换落点」（测试与临时账本用）：不分片、不写 latest.json
function overrideFile() {
  const p = process.env.CHECK_RUN_LOG_FILE
  if (!p) return null
  return isAbsolute(p) ? p : join(REPO, p)
}

function sizeOf(path) {
  let size = 0
  try {
    size = statSync(path).size
  } catch {} // 不存在按 0：写入时 append 会建出来
  return Math.max(size, issued.get(path) ?? 0)
}

// 当日的写入分片：当日文件未超上限就是它本身，超了就找第一个「不存在或未超」的 -NN。
// 上限是近似值：两个进程同时判断「未超」再各自 O_APPEND 时，单卷最终可能略超 20 MB
// （行不会坏：O_APPEND 保证整行追加，单行又 ≤1024 字节）；99 卷也是软上限，全满后继续写末卷。
function pickShard(dir, date) {
  const max = maxBytes()
  const over = (name) => sizeOf(join(dir, name)) > max
  const base = dayFileName(date)
  if (!over(base)) return join(dir, base)
  for (let i = 1; i <= 99; i += 1) {
    const name = shardFileName(date, i)
    if (!over(name)) return join(dir, name)
  }
  return join(dir, shardFileName(date, 99)) // 99 卷仍满：继续往最后一卷追加，不无限堆序号
}

/**
 * 当前写入落点的绝对路径。
 * `date` 缺省取当前时间；`root` 缺省仓根。CHECK_RUN_LOG_FILE 生效时直接返回它。
 * @param {Date} [date]
 * @param {{root?: string}} [opts]
 */
export function currentLogFile(date = new Date(), { root = REPO } = {}) {
  const override = overrideFile()
  if (override) return override
  return pickShard(join(root, RUN_LOG_DIR_REL), date)
}

function targetOf(row) {
  return currentLogFile(row.at ? new Date(row.at) : new Date(), { root: logRoot })
}

function openFd(path) {
  if (fd !== null && fdPath === path) return fd
  try {
    mkdirSync(dirname(path), { recursive: true })
    fd = openSync(path, 'a')
    fdPath = path
    fds.add(fd)
    return fd
  } catch {
    fd = null
    fdPath = null
    return null
  }
}

// 超 1024 字节时逐级收缩 argv，保证每行一定合法且落在上限内：
// ① 每个 argv 项截到前 200 字符 → ② 仍超限则从尾部丢弃 argv 项 → ③ 仍超限则整段 argv 去掉 →
// ④ 无 argv 或去 argv 后仍超限，收缩 cmd；再不行落最小合法行（宁可丢字段，也不写出超限行）。
function encode(row) {
  const { argv, ...rest } = row
  const build = (a, r = rest) => JSON.stringify(a === undefined ? { v: 1, id, ...r } : { v: 1, id, ...r, argv: a })
  const fits = (line) => Buffer.byteLength(line) + 1 <= MAX_LINE_BYTES
  let line = Array.isArray(argv) ? build(argv) : build(undefined)
  if (fits(line)) return line + '\n'
  if (Array.isArray(argv) && argv.length > 0) {
    let clipped = argv.map((a) => (typeof a === 'string' ? a.slice(0, ARGV_ENTRY_MAX) : a))
    line = build(clipped)
    while (!fits(line) && clipped.length > 0) {
      clipped = clipped.slice(0, -1)
      line = build(clipped)
    }
    if (fits(line)) return line + '\n'
    line = build(undefined)
    if (fits(line)) return line + '\n'
  }
  const short = typeof rest.cmd === 'string' ? rest.cmd.slice(0, ARGV_ENTRY_MAX) : rest.cmd
  line = build(undefined, { ...rest, cmd: short })
  if (fits(line)) return line + '\n'
  return JSON.stringify({ v: 1, id, kind: rest.kind, tier: rest.tier }) + '\n'
}

function writeLine(row, sync) {
  const path = targetOf(row)
  const line = encode(row)
  const bytes = Buffer.byteLength(line)
  const f = openFd(path)
  if (f === null) return
  // 先记字节再写：反过来会让异步写已落盘时被重复计数
  issued.set(path, sizeOf(path) + bytes)
  try {
    if (sync) writeSync(f, line)
    else write(f, line, () => {})
  } catch {}
}

function appendAsync(row) {
  writeLine(row, false)
}

function appendSync(row) {
  writeLine(row, true)
}

function writeLatest(row) {
  const p = join(logRoot, RUN_LOG_DIR_REL, LATEST_NAME)
  try {
    mkdirSync(dirname(p), { recursive: true })
    writeFileSync(p, JSON.stringify(row))
  } catch {} // 写不了只是丢掉复用机会，不能影响 check 本身
}

// findings 只在「本轮确实重写过」时计数：check-all 开跑前会删该文件，mtime 早于开跑即上一轮残留。
function findingsCount() {
  const p = join(REPO, FINDINGS_REL)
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

/**
 * 开始计时并写 start 行；同一进程只绑一次。
 * `mode` 缺省取 `cmd`；`fps` / `fpsDate` 由入口算好传入（本模块不碰 git），未传写 null。
 * @param {{tier?: string, cmd?: string, argv?: string[], mode?: string, fps?: string|null, fpsDate?: string|null, root?: string}} opts
 */
export function startCheckRun({ tier, cmd, argv = [], mode, fps = null, fpsDate = null, root = REPO }) {
  if (!enabled || bound) return
  bound = true
  logRoot = root
  runTier = tier ?? null
  runMode = mode ?? cmd ?? null
  runFps = fps
  runFpsDate = fpsDate
  runParent = process.env.CHECK_LOG_PARENT ?? null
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
    parent: runParent,
  })
  process.on('exit', (code) => {
    if (closed) return
    closed = true
    const row = {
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
      fps: runFps,
      fpsDate: runFpsDate,
      mode: runMode,
      parent: runParent,
      testsN: null,
      ...meta,
    }
    appendSync(row)
    // 只有真跑完、且本轮确实算出了输入指纹的 end 才进 latest.json：
    // 没有 fps 就无从判断能否复用，让它覆盖会把上一次可用的复用记录冲掉（不算指纹的运行就是这种）。
    // tier='sub' 是 --skip-tests 的运行（没跑测试段，testsN 为 null）：它 exit 0 且带 fps，
    // 但拿它当复用源会让阶段 B 跳过测试段、reusedTests 又是 null，等于假绿——一律不收。
    if (overrideFile() === null && !skipLogged && runTier !== 'sub' && typeof runFps === 'string' && runFps !== '') writeLatest(row)
    for (const f of fds) {
      try {
        closeSync(f)
      } catch {}
    }
  })
}

/** 运行中补充字段（改动文件数 / 受影响测试数等），并入 end 行。 */
export function setRunMeta(patch) {
  meta = { ...meta, ...patch }
}

/** 单门耗时；同一进程内多次调用各写一行。 */
export function logGateRun(gate, durMs, exit, outBytes = 0) {
  if (!enabled) return
  appendAsync({ kind: 'gate', at: new Date().toISOString(), atMs: Date.now(), gate, tier: runTier, durMs: Math.round(durMs), exit, outBytes })
}

/**
 * 记一次「跳过不跑」：绿复用带 reusedFrom / reusedTests，红复用带 failedGate。
 * skip 行不进 latest.json，否则下一次运行会把「跳过」当成「真跑绿」继续复用。
 * @param {{fps?: string|null, fpsDate?: string|null, mode?: string|null, durMs?: number, reusedFrom?: string|null, reusedTests?: number|null, failedGate?: string|null}} opts
 */
export function logSkip({ fps = null, fpsDate = null, mode = null, durMs = 0, reusedFrom = null, reusedTests = null, failedGate = null } = {}) {
  if (!enabled) return
  skipLogged = true
  appendAsync({
    kind: 'skip',
    at: new Date().toISOString(),
    atMs: Date.now(),
    fps,
    fpsDate,
    mode,
    durMs: Math.round(durMs),
    reusedFrom,
    reusedTests,
    failedGate,
  })
}

/**
 * 读 latest.json 找「同输入同档同一天」的上一次真跑记录。
 * fps / mode / fpsDate 不同、记录不是真跑完的（testsN 非整数）、文件缺失或损坏都返回 null。
 * @param {string} fps
 * @param {string} mode
 * @param {{root?: string, fpsDate?: string}} [opts] `fpsDate` 缺省取今天（本地日），传 null 表示不校验日期
 */
export function findRun(fps, mode, { root = REPO, fpsDate = ymd(new Date()) } = {}) {
  // fps 为 null 表示「这轮没算出输入指纹」：拿它跟 null 相等会让所有未算指纹的运行互相复用
  if (typeof fps !== 'string' || fps === '') return null
  try {
    const row = JSON.parse(readFileSync(join(root, RUN_LOG_DIR_REL, LATEST_NAME), 'utf8'))
    if (!row || row.fps !== fps || row.mode !== mode) return null
    // 指纹里有「当天」分量，跨日复用必须失效：日期不同就是不同输入，不能拿昨天的结论当今天的
    if (fpsDate !== null && row.fpsDate !== fpsDate) return null
    // 兜底第二道：testsN 只有真跑完测试段才是整数。sub 行与「解析不出用例数」的运行在这一步被挡下，
    // 不会作为「全绿源」让下游跳过测试段（写入侧已拦 sub，这条防的是历史/外部写入的脏记录）。
    if (!Number.isInteger(row.testsN)) return null
    return row
  } catch {
    return null
  }
}

/**
 * 把超过保留期的日分片按月打包成 archive/runs-YYYY-MM.jsonl.gz 并删除原分片。
 * @param {{root?: string, keepDays?: number, now?: Date, dryRun?: boolean}} [opts]
 * @returns {{archived: string[], skipped: string[]}} archived 为已打包（dryRun 时为将打包）的分片绝对路径，skipped 为留在原地的
 */
export function archive({ root = REPO, keepDays, now = new Date(), dryRun = false } = {}) {
  const raw = keepDays ?? process.env.CHECK_RUN_LOG_KEEP_DAYS
  const parsed = raw === undefined || raw === '' ? DEFAULT_KEEP_DAYS : Number(raw)
  const days = Number.isFinite(parsed) && parsed >= 0 ? parsed : DEFAULT_KEEP_DAYS
  const dir = join(root, RUN_LOG_DIR_REL)
  // 早于这一天（按日历日比，不比时刻）的分片才算超期
  const cutoff = ymd(new Date(now.getTime() - days * DAY_MS))
  const skipped = []
  const plan = []

  let names = []
  try {
    names = readdirSync(dir)
  } catch {
    return { archived: [], skipped: [] } // 账本目录还没建过：没什么可归档
  }

  for (const name of names.sort()) {
    const m = SHARD_RE.exec(name)
    if (!m) continue
    const month = m[1]
    const date = `${m[1]}-${m[2]}`
    if (date >= cutoff) {
      skipped.push(join(dir, name))
      continue
    }
    const last = plan[plan.length - 1]
    if (last && last.month === month) last.files.push(join(dir, name))
    else plan.push({ month, files: [join(dir, name)] })
  }

  if (dryRun) return { archived: plan.flatMap((p) => p.files), skipped }

  const archived = []
  if (plan.length > 0) {
    const adir = join(dir, 'archive')
    try {
      mkdirSync(adir, { recursive: true })
    } catch {
      return { archived: [], skipped } // 归档目录建不出来就整批不删，宁可留大也不能丢账
    }
    for (const { month, files } of plan) {
      const out = join(adir, `runs-${month}.jsonl.gz`)
      try {
        // 同月可能已有归档（多次跑 archive）：先解出旧内容再接上，避免覆盖丢历史
        let prev = ''
        if (existsSync(out)) {
          // 旧归档解不开（损坏）直接抛到外层 catch 跳过该月：拿空 prev 覆盖写等于把旧历史彻底抹掉
          prev = gunzipSync(readFileSync(out)).toString('utf8')
          if (prev && !prev.endsWith('\n')) prev += '\n'
        }
        // 先写 .tmp 再 rename：直接写 out 会先截断，写到一半失败就把旧归档毁了；rename 是原子的
        const tmp = `${out}.tmp`
        writeFileSync(tmp, gzipSync(prev + files.map((f) => readFileSync(f, 'utf8')).join('')))
        renameSync(tmp, out)
      } catch {
        continue // 打包失败（含旧归档损坏）的分片留在原地，下次再试
      }
      for (const f of files) {
        try {
          unlinkSync(f)
        } catch {}
      }
      archived.push(...files)
    }
  }
  return { archived, skipped }
}
