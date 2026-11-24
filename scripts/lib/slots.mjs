// 4 槽调度账本（会话级编排）：<execDir>/scheduling.json 互斥读写 + 计时区间开合
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { basename, join } from 'node:path'
import { closeInterval, stampInterval } from './timing.mjs'

const SLOT_LIMIT = 4
export const DEFAULT_STALE_AFTER_SEC = 600
/** 锁冲突重试间隔；全部失败按前置错误 exit 2 */
const LOCK_RETRY_MS = [10, 20, 40]

const ledgerFile = (execDir) => join(execDir, 'scheduling.json')
const lockDir = (execDir) => join(execDir, 'scheduling.lock')

const fail = (exitCode, message) => {
  const e = new Error(message)
  e.exitCode = exitCode
  return e
}

const readJson = (file) => JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/, ''))
const emptyState = () => ({ limit: SLOT_LIMIT, active: [], peak: 0, events: [] })
const toDate = (now) => (now === undefined ? new Date() : now instanceof Date ? now : new Date(now))
const sleep = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms)

/** 活动轮的 roundId：eval-run.json 的 reportDir basename（Task 3 抽出 currentRoundId 后替换） */
function roundIdOf(execDir) {
  const ptr = join(execDir, 'eval-run.json')
  if (!existsSync(ptr)) return 'no-active-round'
  try {
    const dir = readJson(ptr)?.reportDir
    return dir ? basename(String(dir)) : 'no-active-round'
  } catch {
    return 'no-active-round'
  }
}

export function readSlots(execDir) {
  const file = ledgerFile(execDir)
  if (!existsSync(file)) return emptyState()
  return { ...emptyState(), ...readJson(file) }
}

/** mkdirSync 建目录是原子的：持锁执行，退出时释放 */
function withLock(execDir, fn) {
  mkdirSync(execDir, { recursive: true })
  const lock = lockDir(execDir)
  for (let i = 0; ; i += 1) {
    try {
      mkdirSync(lock)
      break
    } catch (e) {
      if (e.code !== 'EEXIST') throw e
      if (i >= LOCK_RETRY_MS.length) throw fail(2, `调度账本被占用：${lock}`)
      sleep(LOCK_RETRY_MS[i])
    }
  }
  try {
    return fn()
  } finally {
    rmSync(lock, { recursive: true, force: true })
  }
}

/** 写临时文件再 rename 原子替换，进程中断不留下半截 JSON */
function writeState(execDir, state) {
  const file = ledgerFile(execDir)
  const tmp = `${file}.${process.pid}.tmp`
  writeFileSync(tmp, `${JSON.stringify(state, null, 2)}\n`)
  renameSync(tmp, file)
}

const eventOf = (entry, action, at, extra = {}) => ({
  sessionId: entry.sessionId,
  modelId: entry.modelId,
  kind: entry.kind,
  action,
  at: at.toISOString(),
  ...extra,
})

/** 就地剔除超时占槽：写 stale-release 事件，并以检测时刻闭合区间；返回是否有变更 */
function pruneInPlace(execDir, state, staleAfterSec, at) {
  const cutoff = at.getTime() - staleAfterSec * 1000
  const stale = state.active.filter((a) => Date.parse(a.startedAt) <= cutoff)
  if (stale.length === 0) return false
  state.active = state.active.filter((a) => Date.parse(a.startedAt) > cutoff)
  const roundId = roundIdOf(execDir)
  for (const a of stale) {
    state.events.push(eventOf(a, 'stale-release', at))
    closeInterval(execDir, { modelId: a.modelId, roundId, kind: a.kind, sessionId: a.sessionId }, at)
  }
  return true
}

/** 剔除超时占槽并落账；无变更时不写盘 */
export function pruneStale(execDir, { staleAfterSec = DEFAULT_STALE_AFTER_SEC, now } = {}) {
  const at = toDate(now)
  return withLock(execDir, () => {
    const state = readSlots(execDir)
    if (pruneInPlace(execDir, state, staleAfterSec, at)) writeState(execDir, state)
    return state
  })
}

/** 占槽：满 4 写 reject 事件并抛 SLOTS_FULL（exit 3）；同会话同类已占抛 SESSION_ACTIVE（exit 2） */
export function acquireSlot(execDir, { modelId, kind, sessionId, staleAfterSec = DEFAULT_STALE_AFTER_SEC, now } = {}) {
  const at = toDate(now)
  return withLock(execDir, () => {
    const state = readSlots(execDir)
    if (pruneInPlace(execDir, state, staleAfterSec, at)) writeState(execDir, state)
    const entry = { sessionId, modelId, kind }
    // 重入判定先于满槽判定：满槽时重复占位仍应报 SESSION_ACTIVE，而不是 SLOTS_FULL
    if (state.active.some((a) => a.sessionId === sessionId && a.kind === kind)) throw fail(2, `SESSION_ACTIVE: ${sessionId}/${kind} 已在槽位中`)
    if (state.active.length >= SLOT_LIMIT) {
      state.events.push(eventOf(entry, 'reject', at))
      writeState(execDir, state)
      throw fail(3, 'SLOTS_FULL: 4 个槽位已满')
    }
    stampInterval(execDir, { modelId, roundId: roundIdOf(execDir), kind, sessionId }, at)
    state.active.push({ ...entry, startedAt: at.toISOString() })
    state.peak = Math.max(Number(state.peak) || 0, state.active.length)
    state.events.push(eventOf(entry, 'acquire', at))
    writeState(execDir, state)
    return { active: state.active, peak: state.peak }
  })
}

/** 释放：按 modelId + sessionId（+ kind，给了才比对）找活跃占位；找不到 exit 2 */
export function releaseSlot(execDir, { modelId, kind, sessionId, outcome, now } = {}) {
  const at = toDate(now)
  return withLock(execDir, () => {
    const state = readSlots(execDir)
    const idx = state.active.findIndex(
      (a) => a.modelId === modelId && a.sessionId === sessionId && (kind === undefined || a.kind === kind),
    )
    if (idx < 0) throw fail(2, `未找到活跃槽位：${sessionId}${kind === undefined ? '' : `/${kind}`}`)
    const [entry] = state.active.splice(idx, 1)
    closeInterval(execDir, { modelId: entry.modelId, roundId: roundIdOf(execDir), kind: entry.kind, sessionId: entry.sessionId }, at)
    state.events.push(eventOf(entry, 'release', at, outcome === undefined ? {} : { outcome }))
    writeState(execDir, state)
    return state
  })
}
