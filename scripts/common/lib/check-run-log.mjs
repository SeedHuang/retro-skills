// check 运行账本：默认开启，追加写 .session/log/check/runs.jsonl（.session/ 已 gitignore）。
// 一行一个事件：start / gate / end，同一 id 即同一次运行；start 无 end = 被中断或崩溃。
// 除 end 行外全部异步写；end 行在进程退出时同步写一行（异步写会随进程一起丢掉）。
// 关闭：CHECK_RUN_LOG=0；换路径：CHECK_RUN_LOG_FILE=<相对仓根或绝对路径>。
import { closeSync, mkdirSync, openSync, readFileSync, statSync, write, writeSync } from 'node:fs'
import { dirname, isAbsolute, join } from 'node:path'
import { REPO } from './repo-root.mjs'
import { FINDINGS_REL } from './findings-log.mjs'

export const RUN_LOG_DIR_REL = '.session/log/check'
export const RUN_LOG_REL = `${RUN_LOG_DIR_REL}/runs.jsonl`

// 单行上限：一行一个 JSON 对象，超限会让下游按行解析失败。
const MAX_LINE_BYTES = 1024
const ARGV_ENTRY_MAX = 200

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
