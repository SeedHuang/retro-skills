import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, utimesSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { acquireSlot, pruneStale, releaseAllActive, releaseSlot, readSlots } from './slots.mjs'

const exec = () => mkdtempSync(join(tmpdir(), 'slots-'))
const setRound = (dir, name) =>
  writeFileSync(
    join(dir, 'eval-run.json'),
    JSON.stringify({ reportDir: `docs/reports/evaluation/rule/${name}`, startedAt: '2026-01-01T00:00:00.000Z', specVersion: 'v1', finishedAt: null, abandoned: false }),
  )
const timingOf = (dir, roundName, kind, sessionId) => join(dir, 'timing', 'm1', roundName, kind, `${sessionId}.json`)
const readJson = (file) => JSON.parse(readFileSync(file, 'utf8'))

test('指针缺失 / 坏 JSON / 缺 reportDir → roundId 记 no-active-round，账本照常落盘', () => {
  const dir = exec()
  try {
    const at = new Date('2026-01-01T00:00:00.000Z')
    assert.equal(acquireSlot(dir, { modelId: 'm1', kind: 'exec', sessionId: 'S1', now: at }).active[0].roundId, 'no-active-round')
    writeFileSync(join(dir, 'eval-run.json'), '{bad json')
    assert.equal(acquireSlot(dir, { modelId: 'm1', kind: 'exec', sessionId: 'S2', now: at }).active[1].roundId, 'no-active-round')
    writeFileSync(join(dir, 'eval-run.json'), JSON.stringify({ startedAt: '2026-01-01T00:00:00.000Z' }))
    assert.equal(acquireSlot(dir, { modelId: 'm1', kind: 'exec', sessionId: 'S3', now: at }).active[2].roundId, 'no-active-round')
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('第 5 个占槽被拒，峰值停在 4', () => {
  const dir = exec()
  try {
    for (const s of ['S1', 'S2', 'S3', 'S4']) acquireSlot(dir, { modelId: 'm1', kind: 'exec', sessionId: s })
    assert.throws(() => acquireSlot(dir, { modelId: 'm1', kind: 'exec', sessionId: 'S5' }), /SLOTS_FULL/)
    const st = readSlots(dir)
    assert.equal(st.limit, 4)
    assert.equal(st.active.length, 4)
    assert.equal(st.peak, 4)
    assert.equal(st.events.filter((e) => e.action === 'reject').length, 1)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('未 release 同 session 再占 → SESSION_ACTIVE；release 后可再占', () => {
  const dir = exec()
  try {
    acquireSlot(dir, { modelId: 'm1', kind: 'exec', sessionId: 'S1' })
    assert.throws(() => acquireSlot(dir, { modelId: 'm1', kind: 'exec', sessionId: 'S1' }), /SESSION_ACTIVE/)
    releaseSlot(dir, { modelId: 'm1', kind: 'exec', sessionId: 'S1', outcome: 'ok' })
    acquireSlot(dir, { modelId: 'm1', kind: 'exec', sessionId: 'S1' })
    assert.equal(readSlots(dir).active.length, 1)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('pruneStale：阈值外占槽被清，以检测时刻闭合区间并写 stale-release', () => {
  const dir = exec()
  try {
    setRound(dir, '20260101000000-r1-four-dim')
    acquireSlot(dir, { modelId: 'm1', kind: 'exec', sessionId: 'S1', now: new Date('2026-01-01T00:00:00.000Z') })
    const st = pruneStale(dir, { staleAfterSec: 60, now: new Date('2026-01-01T00:05:00.000Z') })
    assert.equal(st.active.length, 0)
    assert.equal(st.events.filter((e) => e.action === 'stale-release').length, 1)
    const rec = readJson(timingOf(dir, '20260101000000-r1-four-dim', 'exec', 'S1'))
    assert.equal(rec.intervals[0].endedAt, '2026-01-01T00:05:00.000Z')
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('轮转：R1 占槽、切到 R2 后 prune 仍闭合 R1 的计时，且槽位可复用', () => {
  const dir = exec()
  try {
    setRound(dir, '20260101000000-r1-four-dim')
    acquireSlot(dir, { modelId: 'm1', kind: 'exec', sessionId: 'S1', now: new Date('2026-01-01T00:00:00.000Z') })
    setRound(dir, '20260101000100-r2-four-dim')
    const st = pruneStale(dir, { staleAfterSec: 60, now: new Date('2026-01-01T00:05:00.000Z') })
    assert.equal(st.active.length, 0)
    assert.equal(st.events.filter((e) => e.action === 'stale-release').length, 1)
    const rec = readJson(timingOf(dir, '20260101000000-r1-four-dim', 'exec', 'S1'))
    assert.equal(rec.intervals[0].endedAt, '2026-01-01T00:05:00.000Z')
    const after = acquireSlot(dir, { modelId: 'm1', kind: 'exec', sessionId: 'S2', now: new Date('2026-01-01T00:05:00.000Z') })
    assert.equal(after.active.length, 1)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('闭合失败不阻断账本：release 仍释放并落盘，偏差留痕', () => {
  const dir = exec()
  try {
    setRound(dir, '20260101000000-r1-four-dim')
    acquireSlot(dir, { modelId: 'm1', kind: 'exec', sessionId: 'S1', now: new Date('2026-01-01T00:00:00.000Z') })
    rmSync(timingOf(dir, '20260101000000-r1-four-dim', 'exec', 'S1'))
    const st = releaseSlot(dir, { modelId: 'm1', kind: 'exec', sessionId: 'S1', outcome: 'ok', now: new Date('2026-01-01T00:01:00.000Z') })
    assert.equal(st.active.length, 0)
    assert.equal(st.events.at(-1).action, 'release')
    assert.equal(readJson(join(dir, 'deviations.json')).items.at(-1).kind, 'slot-close-failed')
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('releaseSlot 找不到槽位 → exit 2', () => {
  const dir = exec()
  try {
    assert.throws(
      () => releaseSlot(dir, { modelId: 'm1', kind: 'exec', sessionId: 'S9', outcome: 'ok' }),
      (e) => e.exitCode === 2,
    )
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('releaseSlot 的 modelId 不匹配 → exit 2，槽位不动', () => {
  const dir = exec()
  try {
    acquireSlot(dir, { modelId: 'm1', kind: 'exec', sessionId: 'S1' })
    assert.throws(
      () => releaseSlot(dir, { modelId: 'm2', kind: 'exec', sessionId: 'S1', outcome: 'ok' }),
      (e) => e.exitCode === 2,
    )
    assert.equal(readSlots(dir).active.length, 1)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('--outcome timeout 仍在 release 时刻闭合区间，事件带 outcome', () => {
  const dir = exec()
  try {
    setRound(dir, '20260101000000-r1-four-dim')
    acquireSlot(dir, { modelId: 'm1', kind: 'exec', sessionId: 'S1', now: new Date('2026-01-01T00:00:00.000Z') })
    const st = releaseSlot(dir, { modelId: 'm1', kind: 'exec', sessionId: 'S1', outcome: 'timeout', now: new Date('2026-01-01T00:02:00.000Z') })
    const rec = readJson(timingOf(dir, '20260101000000-r1-four-dim', 'exec', 'S1'))
    assert.equal(rec.intervals.length, 1)
    assert.equal(rec.intervals[0].startedAt, '2026-01-01T00:00:00.000Z')
    assert.equal(rec.intervals[0].endedAt, '2026-01-01T00:02:00.000Z')
    const last = st.events.at(-1)
    assert.equal(last.action, 'release')
    assert.equal(last.outcome, 'timeout')
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('同会话多槽未给 kind → exit 2；给 kind 只释放对应槽', () => {
  const dir = exec()
  try {
    acquireSlot(dir, { modelId: 'm1', kind: 'exec', sessionId: 'S1' })
    acquireSlot(dir, { modelId: 'm1', kind: 'stability', sessionId: 'S1' })
    assert.throws(
      () => releaseSlot(dir, { modelId: 'm1', sessionId: 'S1', outcome: 'ok' }),
      (e) => e.exitCode === 2 && /消歧/.test(e.message),
    )
    const st = releaseSlot(dir, { modelId: 'm1', kind: 'exec', sessionId: 'S1', outcome: 'ok' })
    assert.deepEqual(st.active.map((a) => a.kind), ['stability'])
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('kind=understanding 的区间落在同级 understanding/timing，release 闭合同一文件', () => {
  const parent = mkdtempSync(join(tmpdir(), 'slots-understanding-'))
  const dir = join(parent, 'execution')
  try {
    mkdirSync(dir, { recursive: true })
    setRound(dir, '20260101000000-r1-four-dim')
    acquireSlot(dir, { modelId: 'm1', kind: 'understanding', sessionId: 'S1', now: new Date('2026-01-01T00:00:00.000Z') })
    const file = join(parent, 'understanding', 'timing', 'm1', '20260101000000-r1-four-dim', 'understanding', 'S1.json')
    assert.equal(readJson(file).intervals[0].startedAt, '2026-01-01T00:00:00.000Z')
    assert.equal(existsSync(join(dir, 'timing')), false, 'exec 侧不得写 understanding 区间')
    releaseSlot(dir, { modelId: 'm1', kind: 'understanding', sessionId: 'S1', outcome: 'ok', now: new Date('2026-01-01T00:01:00.000Z') })
    assert.equal(readJson(file).intervals[0].endedAt, '2026-01-01T00:01:00.000Z')
  } finally {
    rmSync(parent, { recursive: true, force: true })
  }
})

test('账本结构损坏 → exit 2', () => {
  const dir = exec()
  try {
    writeFileSync(join(dir, 'scheduling.json'), '{"limit":"4","active":[],"peak":0,"events":[]}')
    assert.throws(() => readSlots(dir), (e) => e.exitCode === 2 && /调度账本损坏/.test(e.message))
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('陈旧 scheduling.lock（mtime 超 30s）清理后重试成功', () => {
  const dir = exec()
  try {
    setRound(dir, '20260101000000-r1-four-dim')
    const lock = join(dir, 'scheduling.lock')
    mkdirSync(lock)
    const old = new Date(Date.now() - 60000)
    utimesSync(lock, old, old)
    const st = acquireSlot(dir, { modelId: 'm1', kind: 'exec', sessionId: 'S1', now: new Date('2026-01-01T00:00:00.000Z') })
    assert.equal(st.active.length, 1)
    assert.equal(existsSync(lock), false, '锁目录应在释放后移除')
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('新建 scheduling.lock（未过期）仍 exit 2', () => {
  const dir = exec()
  try {
    setRound(dir, '20260101000000-r1-four-dim')
    mkdirSync(join(dir, 'scheduling.lock'))
    assert.throws(
      () => acquireSlot(dir, { modelId: 'm1', kind: 'exec', sessionId: 'S1' }),
      (e) => e.exitCode === 2 && /调度账本被占用/.test(e.message),
    )
    assert.equal(readSlots(dir).active.length, 0)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('releaseAllActive：清空 active、写 stale-release 事件并闭合各自区间', () => {
  const dir = exec()
  try {
    setRound(dir, '20260101000000-r1-four-dim')
    acquireSlot(dir, { modelId: 'm1', kind: 'exec', sessionId: 'S1', now: new Date('2026-01-01T00:00:00.000Z') })
    acquireSlot(dir, { modelId: 'm1', kind: 'replay', sessionId: 'R1', now: new Date('2026-01-01T00:00:00.000Z') })
    const st = releaseAllActive(dir, { outcome: 'abandon', now: new Date('2026-01-01T00:03:00.000Z') })
    assert.equal(st.active.length, 0)
    const released = st.events.filter((e) => e.action === 'stale-release')
    assert.deepEqual(released.map((e) => e.sessionId).sort(), ['R1', 'S1'])
    assert.ok(released.every((e) => e.outcome === 'abandon'))
    assert.equal(readJson(timingOf(dir, '20260101000000-r1-four-dim', 'exec', 'S1')).intervals[0].endedAt, '2026-01-01T00:03:00.000Z')
    assert.equal(readJson(timingOf(dir, '20260101000000-r1-four-dim', 'replay', 'R1')).intervals[0].endedAt, '2026-01-01T00:03:00.000Z')
    // 再占槽可立即成功（无遗留）
    assert.equal(acquireSlot(dir, { modelId: 'm1', kind: 'exec', sessionId: 'S2' }).active.length, 1)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('releaseAllActive：区间闭合失败只留偏差，不阻断清槽', () => {
  const dir = exec()
  try {
    setRound(dir, '20260101000000-r1-four-dim')
    acquireSlot(dir, { modelId: 'm1', kind: 'exec', sessionId: 'S1', now: new Date('2026-01-01T00:00:00.000Z') })
    rmSync(timingOf(dir, '20260101000000-r1-four-dim', 'exec', 'S1'))
    const st = releaseAllActive(dir, { outcome: 'abandon', now: new Date('2026-01-01T00:03:00.000Z') })
    assert.equal(st.active.length, 0)
    assert.equal(readJson(join(dir, 'deviations.json')).items.at(-1).kind, 'slot-close-failed')
  } finally { rmSync(dir, { recursive: true, force: true }) }
})
