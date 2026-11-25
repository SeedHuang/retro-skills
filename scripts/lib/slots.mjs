// 4 槽调度账本（会话级编排）：<execDir>/scheduling.json 互斥读写 + 计时区间开合
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'
import { closeInterval, stampInterval } from './timing.mjs'
import { appendDeviation } from './deviations.mjs'
import { formatSpecSha } from '../wrap-answer.mjs'

export const SLOT_LIMIT = 4
export const DEFAULT_STALE_AFTER_SEC = 600
/** FR-08 单会话超时线（ms）：作业清单估计上限 ×1.5 → U 5.25 / E 2.25 / P 1.125 / T 2.25 min */
export const SESSION_EXPECTED_MS = { understanding: 315000, exec: 135000, replay: 67500, stability: 135000 }
/** 锁冲突重试间隔；全部失败按前置错误 exit 2 */
const LOCK_RETRY_MS = [10, 20, 40]
/** 锁目录 mtime 超过该阈值视为残留锁（进程崩溃未清理），清掉后重试一次 */
const LOCK_STALE_MS = 30_000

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

/** 计时基址：understanding 与 execution 同级，落在 <rule>/understanding/timing；其余落 <execDir>/timing */
const timingBaseOf = (execDir, kind) => (kind === 'understanding' ? join(dirname(execDir), 'understanding') : execDir)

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
  let doc
  try {
    doc = readJson(file)
  } catch {
    throw fail(2, `调度账本损坏：${file} 不是合法 JSON`)
  }
  const shapeOk =
    doc !== null &&
    typeof doc === 'object' &&
    typeof doc.limit === 'number' &&
    Array.isArray(doc.active) &&
    typeof doc.peak === 'number' &&
    Array.isArray(doc.events)
  if (!shapeOk) throw fail(2, `调度账本损坏：${file} 结构不合规（需 limit/active/peak/events）`)
  return { limit: doc.limit, active: doc.active, peak: doc.peak, events: doc.events }
}

/** mkdirSync 建目录是原子的：持锁执行，退出时释放；重试耗尽后若锁目录已陈旧则清理并重试一次 */
function withLock(execDir, fn) {
  mkdirSync(execDir, { recursive: true })
  const lock = lockDir(execDir)
  let cleaned = false
  for (let i = 0; ; i += 1) {
    try {
      mkdirSync(lock)
      break
    } catch (e) {
      if (e.code !== 'EEXIST') throw fail(2, `调度锁创建失败：${e.message}`)
      if (i >= LOCK_RETRY_MS.length) {
        if (!cleaned) {
          cleaned = true
          let stale = false
          try {
            stale = Date.now() - statSync(lock).mtimeMs > LOCK_STALE_MS
          } catch {
            stale = false
          }
          if (stale) {
            rmSync(lock, { recursive: true, force: true })
            i = -1 // 清理后从头重试一次
            continue
          }
        }
        throw fail(2, `调度账本被占用：${lock}`)
      }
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

/** 按占槽条目自身记录的 roundId 闭合区间；失败只记偏差，不阻断账本更新（否则槽位永久卡死并 exit 1） */
function closeSlotInterval(execDir, entry, at, action) {
  try {
    closeInterval(timingBaseOf(execDir, entry.kind), { modelId: entry.modelId, roundId: entry.roundId, kind: entry.kind, sessionId: entry.sessionId }, at)
  } catch (e) {
    appendDeviation(execDir, {
      kind: 'slot-close-failed',
      action,
      modelId: entry.modelId,
      sessionId: entry.sessionId,
      slotKind: entry.kind,
      roundId: entry.roundId,
      reason: e.message,
    })
  }
}

/** 就地剔除超时占槽：写 stale-release 事件，并以检测时刻闭合区间；返回是否有变更 */
function pruneInPlace(execDir, state, staleAfterSec, at) {
  const cutoff = at.getTime() - staleAfterSec * 1000
  const stale = state.active.filter((a) => Date.parse(a.startedAt) <= cutoff)
  if (stale.length === 0) return false
  state.active = state.active.filter((a) => Date.parse(a.startedAt) > cutoff)
  for (const a of stale) {
    state.events.push(eventOf(a, 'stale-release', at))
    closeSlotInterval(execDir, a, at, 'stale-release')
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

/** 占槽：满 4 写 reject 事件并抛 SLOTS_FULL（exit 3）；同会话同类已占抛 SESSION_ACTIVE（exit 2）；queued=派发时队列剩余（AC11 机检用） */
export function acquireSlot(execDir, { modelId, kind, sessionId, staleAfterSec = DEFAULT_STALE_AFTER_SEC, now, queued } = {}) {
  const at = toDate(now)
  return withLock(execDir, () => {
    const state = readSlots(execDir)
    if (pruneInPlace(execDir, state, staleAfterSec, at)) writeState(execDir, state)
    const entry = { sessionId, modelId, kind }
    const roundId = roundIdOf(execDir)
    // 重入判定先于满槽判定：满槽时重复占位仍应报 SESSION_ACTIVE，而不是 SLOTS_FULL
    if (state.active.some((a) => a.sessionId === sessionId && a.kind === kind)) throw fail(2, `SESSION_ACTIVE: ${sessionId}/${kind} 已在槽位中`)
    // PRD 5.4.4 重试上限：同一对象最多重派 1 次（本轮第 3 次占槽 → exit 2）
    const prior = state.events.filter((ev) => ev.action === 'acquire' && ev.sessionId === sessionId && ev.kind === kind && ev.roundId === roundId).length
    if (prior >= 2) throw fail(2, `REDISPATCH_LIMIT: ${sessionId}/${kind} 本轮已派发 ${prior} 次，最多重派 1 次（PRD 5.4.4）`)
    if (state.active.length >= SLOT_LIMIT) {
      state.events.push(eventOf(entry, 'reject', at, queued === undefined ? {} : { queued }))
      writeState(execDir, state)
      throw fail(3, 'SLOTS_FULL: 4 个槽位已满')
    }
    // exec 的区间带当前格式指纹，record 据此守卫「轮中格式规范变化」
    stampInterval(timingBaseOf(execDir, kind), { modelId, roundId, kind, sessionId, ...(kind === 'exec' ? { formatSpecSha: formatSpecSha() } : {}) }, at)
    state.active.push({ ...entry, roundId, startedAt: at.toISOString() })
    state.peak = Math.max(Number(state.peak) || 0, state.active.length)
    state.events.push(eventOf(entry, 'acquire', at, queued === undefined ? { roundId } : { roundId, queued }))
    writeState(execDir, state)
    return { active: state.active, peak: state.peak }
  })
}

/** 释放：按 modelId + sessionId（+ kind，给了才比对）找活跃占位；找不到或多条未消歧 exit 2；queued=释放时队列剩余（AC11 机检用） */
export function releaseSlot(execDir, { modelId, kind, sessionId, outcome, now, queued } = {}) {
  const at = toDate(now)
  return withLock(execDir, () => {
    const state = readSlots(execDir)
    const matches = state.active.filter(
      (a) => a.modelId === modelId && a.sessionId === sessionId && (kind === undefined || a.kind === kind),
    )
    if (matches.length === 0) throw fail(2, `未找到活跃槽位：${sessionId}${kind === undefined ? '' : `/${kind}`}`)
    if (matches.length > 1) throw fail(2, `同会话存在多个槽位：请给 --kind 消歧（${sessionId}）`)
    const [entry] = state.active.splice(state.active.indexOf(matches[0]), 1)
    // PRD 5.4.4 单会话超时：超该 kind 预期时长记偏差（报告列观察项）
    const expectedMs = SESSION_EXPECTED_MS[entry.kind]
    const elapsedMs = at.getTime() - Date.parse(entry.startedAt)
    if (expectedMs && Number.isFinite(elapsedMs) && elapsedMs > expectedMs) {
      appendDeviation(execDir, { kind: 'session-timeout', sessionId: entry.sessionId, slotKind: entry.kind, elapsedMs, expectedMs })
    }
    closeSlotInterval(execDir, entry, at, 'release')
    state.events.push(eventOf(entry, 'release', at, { ...(outcome === undefined ? {} : { outcome }), ...(queued === undefined ? {} : { queued }) }))
    writeState(execDir, state)
    return state
  })
}

/**
 * 清空所有遗留 active 槽（放弃轮 / 开新轮前）：按条目自身 roundId 闭合计时，闭合失败只留偏差；
 * outcome=abandon 时事件记为 stale-release（非正常释放），否则记 release。
 */
export function releaseAllActive(execDir, { outcome, now } = {}) {
  const at = toDate(now)
  const action = outcome === 'abandon' ? 'stale-release' : 'release'
  return withLock(execDir, () => {
    const state = readSlots(execDir)
    if (state.active.length === 0) return state
    const entries = [...state.active]
    state.active = []
    for (const entry of entries) {
      state.events.push(eventOf(entry, action, at, outcome === undefined ? {} : { outcome }))
      closeSlotInterval(execDir, entry, at, action)
    }
    writeState(execDir, state)
    return state
  })
}
