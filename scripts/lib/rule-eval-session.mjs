// rule-eval 锁与会话账本库（会写盘）：rule 锁、lockId、僵死检测、会话账本原子写
// spec：docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md §2.2 / §6 / §7
import { closeSync, existsSync, mkdirSync, openSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { TTL_MS, lockIsLive, lockPath, readLockFile, sessionLockPath, sleepSync } from './proc-lock.mjs'

export const sessionDir = (root, session) => join(root, 'docs', 'reports', 'evaluation', 'rule', `${session}-batch`)
export const sessionFile = (root, session) => join(sessionDir(root, session), 'session.json')

function fail(exitCode, message, code = 'session_invalid') {
  const e = new Error(message)
  e.exitCode = exitCode
  e.code = code
  return e
}

const isDir = (p) => existsSync(p) && statSync(p).isDirectory()
const readJson = (p) => JSON.parse(readFileSync(p, 'utf8').replace(/^\uFEFF/, ''))

function writeJsonAtomic(file, obj) {
  mkdirSync(dirname(file), { recursive: true })
  const tmp = `${file}.${process.pid}.${Date.now()}.tmp`
  writeFileSync(tmp, `${JSON.stringify(obj, null, 2)}\n`)
  renameSync(tmp, file)
}

/** 会话 ID 缺省 YYYYMMDDHHmmss（本地时区，与 doc-name 的 fmt14 同口径） */
export function defaultSessionId(d = new Date()) {
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`
}

function describeStale(raw, malformed) {
  if (malformed) return '锁不可解析'
  return `pid=${raw?.pid ?? '-'}, startedAt=${raw?.startedAt ?? '-'}`
}

/** 读锁：另一个进程刚 'wx' 创建、还没来得及写入时短暂重试，避免把活锁误判为坏锁 */
function readLockWithGrace(p) {
  let got = readLockFile(p)
  for (let i = 0; i < 3 && got.exists && got.malformed; i += 1) {
    sleepSync(20)
    got = readLockFile(p)
  }
  return got
}

/** 获取 rule 锁；同 rule 已有活锁 → exit 2；僵死锁/坏锁 → 警告后替换 */
export function acquireRuleLock({ root, rule, model, session, ttlMs = TTL_MS }) {
  const p = lockPath(root, rule)
  mkdirSync(dirname(p), { recursive: true })
  const lockId = `${session}:${rule}:${model}`
  const payload = `${JSON.stringify({ lockId, pid: process.pid, startedAt: new Date().toISOString(), model, session }, null, 2)}\n`
  for (;;) {
    try {
      const fd = openSync(p, 'wx')
      writeFileSync(fd, payload)
      closeSync(fd)
      return { lockId }
    } catch (e) {
      if (e.code !== 'EEXIST') throw fail(2, `无法创建 rule ${rule} 的锁：${e.message}`, 'lock_error')
    }
    const got = readLockWithGrace(p)
    if (!got.exists) continue
    if (got.malformed || !lockIsLive(got.raw, ttlMs)) {
      console.error(`警告：${rule} 的锁僵死（${describeStale(got.raw, got.malformed)}），已替换`)
      rmSync(p, { force: true })
      continue
    }
    throw fail(2, `rule ${rule} 已被锁：lockId=${got.raw.lockId}，pid=${got.raw.pid}，startedAt=${got.raw.startedAt}`, 'lock_held')
  }
}

/** 释放 rule 锁；缺锁或 lockId 不匹配 → exit 2，不删锁 */
export function releaseRuleLock({ root, rule, lockId }) {
  const p = lockPath(root, rule)
  const got = readLockFile(p)
  if (!got.exists) throw fail(2, `找不到 rule ${rule} 的锁（期望 lockId=${lockId}）`, 'lock_missing')
  if (got.malformed) throw fail(2, `rule ${rule} 的锁不可解析，拒绝删除`, 'lock_invalid')
  if (got.raw.lockId !== lockId) throw fail(2, `lockId 不匹配：锁=${got.raw.lockId}，期望=${lockId}`, 'lock_mismatch')
  rmSync(p, { force: true })
}

/** 会话锁等待上限（ms）：默认值单源在此；可经 begin/end 的 lockWaitMs 注入，测试据此缩短等待 */
export const SESSION_LOCK_WAIT_MS = 5000

/** 会话账本单写者锁：EEXIST 时短轮询；僵死则警告后替换；超过 waitMs 仍被活锁占用 → exit 2 */
function acquireSessionLock(root, session, { ttlMs = TTL_MS, waitMs = SESSION_LOCK_WAIT_MS } = {}) {
  if (!Number.isFinite(waitMs) || waitMs < 0) throw fail(2, `会话锁等待上限非法：${waitMs}（需 >= 0 的毫秒数）`, 'bad_lock_wait')
  const p = sessionLockPath(root, session)
  mkdirSync(dirname(p), { recursive: true })
  const deadline = Date.now() + waitMs
  for (;;) {
    try {
      const fd = openSync(p, 'wx')
      writeFileSync(fd, `${JSON.stringify({ pid: process.pid, startedAt: new Date().toISOString() })}\n`)
      closeSync(fd)
      return p
    } catch (e) {
      if (e.code !== 'EEXIST') throw fail(2, `无法创建会话锁：${e.message}`, 'session_lock')
    }
    const got = readLockWithGrace(p)
    if (!got.exists) continue
    if (got.malformed || !lockIsLive(got.raw, ttlMs)) {
      console.error(`警告：会话 ${session} 的锁僵死（${describeStale(got.raw, got.malformed)}），已替换`)
      rmSync(p, { force: true })
      continue
    }
    if (Date.now() > deadline) throw fail(2, `等待会话 ${session} 的锁超时`, 'session_lock_timeout')
    sleepSync(20)
  }
}

function readLedger(file) {
  try {
    const j = readJson(file)
    if (!j || typeof j !== 'object' || Array.isArray(j) || !Array.isArray(j.rules)) throw new Error('bad shape')
    return j
  } catch {
    throw fail(2, `session-invalid：${file} 无法解析`, 'session-invalid')
  }
}

function specVersionOf(root, rule) {
  try {
    const j = readJson(join(root, 'tools', 'docgen', 'models', 'rules', 'jsons', rule, 'execution', 'tasks.json'))
    return j.version ?? null
  } catch {
    return null
  }
}

/** 开始一次 rule × model 评测：先获取 rule 锁，再写会话账本 start 条目（lockWaitMs 只影响会话锁等待上限） */
export function beginSession({ root, session, rule, model, specVersion, lockWaitMs }) {
  const sid = session ?? defaultSessionId()
  const sv = specVersion ?? specVersionOf(root, rule)
  const { lockId } = acquireRuleLock({ root, rule, model, session: sid })
  let lock
  try {
    lock = acquireSessionLock(root, sid, { waitMs: lockWaitMs })
    const file = sessionFile(root, sid)
    const ledger = existsSync(file)
      ? readLedger(file)
      : { sessionId: sid, startedAt: new Date().toISOString(), rules: [] }
    if (ledger.rules.some((r) => r.rule === rule && r.model === model && !r.finishedAt)) {
      throw fail(2, `会话 ${sid} 中 ${rule}/${model} 已有未结束记录`, 'session_duplicate')
    }
    ledger.rules.push({ rule, model, specVersion: sv, startedAt: new Date().toISOString() })
    writeJsonAtomic(file, ledger)
    return { lockId, session: sid }
  } catch (e) {
    try { releaseRuleLock({ root, rule, lockId }) } catch { /* 回滚失败不掩盖原始错误 */ }
    throw e
  } finally {
    if (lock) rmSync(lock, { force: true })
  }
}

/** 结束一次评测：校验 status / 匹配未结束记录与 lockId，写 end 后释放 rule 锁（lockWaitMs 只影响会话锁等待上限） */
export function endSession({ root, session, rule, model, status, report, lockId, lockWaitMs }) {
  const STATUSES = new Set(['pass', 'fail', 'partial', 'aborted'])
  if (!STATUSES.has(status)) throw fail(2, `--status 非法：${status}（只认 pass|fail|partial|aborted）`, 'bad_status')
  const sid = session ?? (lockId ? String(lockId).split(':')[0] : null)
  if (!sid) throw fail(2, 'end 需要 --session 或 --lock-id', 'missing_session')
  const lock = acquireSessionLock(root, sid, { waitMs: lockWaitMs })
  try {
    const file = sessionFile(root, sid)
    if (!existsSync(file)) throw fail(2, `会话账本不存在：${sid}`, 'session_missing')
    const ledger = readLedger(file)
    const entry = ledger.rules.find((r) => r.rule === rule && r.model === model && !r.finishedAt)
    if (!entry) throw fail(2, `会话 ${sid} 中找不到未结束的 ${rule}/${model}`, 'no_open_entry')
    releaseRuleLock({ root, rule, lockId: lockId ?? `${sid}:${rule}:${model}` })
    entry.finishedAt = new Date().toISOString()
    entry.status = status
    if (report !== undefined) entry.report = report
    writeJsonAtomic(file, ledger)
    return { session: sid, entry }
  } finally {
    rmSync(lock, { force: true })
  }
}

/** 列会话账本摘要；坏账本 → session-invalid / exit 2 */
export function listSessions({ root, session }) {
  const dirRoot = join(root, 'docs', 'reports', 'evaluation', 'rule')
  const names = isDir(dirRoot)
    ? readdirSync(dirRoot, { withFileTypes: true }).filter((e) => e.isDirectory() && e.name.endsWith('-batch')).map((e) => e.name.slice(0, -'-batch'.length)).sort()
    : []
  const targets = session ? [session] : names
  return targets.map((sid) => {
    const file = sessionFile(root, sid)
    if (!existsSync(file)) return { sessionId: sid, startedAt: null, rules: [] }
    const ledger = readLedger(file)
    return { sessionId: ledger.sessionId ?? sid, startedAt: ledger.startedAt ?? null, rules: ledger.rules }
  })
}
