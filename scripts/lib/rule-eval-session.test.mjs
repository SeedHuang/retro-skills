// rule-eval-session 库测试：rule 锁 / lockId / 僵死替换 / 会话账本
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { acquireRuleLock, beginSession, endSession, releaseRuleLock, sessionFile, lockPath } from './rule-eval-session.mjs'

const mkRoot = () => mkdtempSync(join(tmpdir(), 'rule-session-'))
const isExit2 = (e) => e.exitCode === 2

test('同 rule 二次 acquire → exit 2；不同 rule 同时成功', () => {
  const root = mkRoot()
  try {
    const a = acquireRuleLock({ root, rule: 'a', model: 'M1', session: 's1' })
    assert.match(a.lockId, /^s1:a:M1$/)
    assert.throws(() => acquireRuleLock({ root, rule: 'a', model: 'M2', session: 's2' }), isExit2)
    assert.doesNotThrow(() => acquireRuleLock({ root, rule: 'b', model: 'M1', session: 's1' }))
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('死 pid 锁 → 替换并告警', () => {
  const root = mkRoot()
  try {
    mkdirSync(join(root, 'tmp', 'rule-eval-locks'), { recursive: true })
    writeFileSync(join(root, 'tmp', 'rule-eval-locks', 'a.lock'), JSON.stringify({ lockId: 'old:a:M1', pid: 0, startedAt: '2026-01-01T00:00:00Z', model: 'M1', session: 'old' }))
    const got = acquireRuleLock({ root, rule: 'a', model: 'M1', session: 'new' })
    assert.equal(got.lockId, 'new:a:M1')
    const lock = JSON.parse(readFileSync(lockPath(root, 'a'), 'utf8'))
    assert.equal(lock.lockId, 'new:a:M1')
    assert.equal(lock.pid, process.pid)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('release：lockId 不匹配 / 缺锁 → exit 2 且不删锁', () => {
  const root = mkRoot()
  try {
    acquireRuleLock({ root, rule: 'a', model: 'M1', session: 's1' })
    assert.throws(() => releaseRuleLock({ root, rule: 'a', lockId: 'nope:a:M1' }), isExit2)
    assert.equal(existsSync(lockPath(root, 'a')), true)
    assert.throws(() => releaseRuleLock({ root, rule: 'zzz', lockId: 's1:zzz:M1' }), isExit2)
    releaseRuleLock({ root, rule: 'a', lockId: 's1:a:M1' })
    assert.equal(existsSync(lockPath(root, 'a')), false)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('end 无 begin → exit 2；不创建账本', () => {
  const root = mkRoot()
  try {
    assert.throws(() => endSession({ root, session: 's1', rule: 'a', model: 'M1', status: 'pass' }), isExit2)
    assert.equal(existsSync(sessionFile(root, 's1')), false)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('begin → end 写 start/finishedAt/status/report', () => {
  const root = mkRoot()
  try {
    const b = beginSession({ root, session: 's1', rule: 'a', model: 'M1' })
    assert.equal(b.lockId, 's1:a:M1')
    endSession({ root, session: 's1', rule: 'a', model: 'M1', status: 'pass', report: 'docs/x' })
    const ledger = JSON.parse(readFileSync(sessionFile(root, 's1'), 'utf8'))
    assert.equal(ledger.sessionId, 's1')
    assert.equal(ledger.rules.length, 1)
    assert.equal(ledger.rules[0].status, 'pass')
    assert.equal(ledger.rules[0].report, 'docs/x')
    assert.ok(Number.isFinite(Date.parse(ledger.rules[0].startedAt)))
    assert.ok(Number.isFinite(Date.parse(ledger.rules[0].finishedAt)))
    assert.equal(existsSync(lockPath(root, 'a')), false)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('同会话重复 begin → exit 2；账本仍 1 条', () => {
  const root = mkRoot()
  try {
    beginSession({ root, session: 's1', rule: 'a', model: 'M1' })
    assert.throws(() => beginSession({ root, session: 's1', rule: 'a', model: 'M1' }), isExit2)
    const ledger = JSON.parse(readFileSync(sessionFile(root, 's1'), 'utf8'))
    assert.equal(ledger.rules.length, 1)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('坏账本 begin / end → exit 2，不覆盖坏文件', () => {
  const root = mkRoot()
  try {
    const p = sessionFile(root, 's1')
    mkdirSync(dirname(p), { recursive: true })
    writeFileSync(p, '{bad json')
    assert.throws(() => beginSession({ root, session: 's1', rule: 'a', model: 'M1' }), isExit2)
    assert.equal(readFileSync(p, 'utf8'), '{bad json')
    assert.throws(() => endSession({ root, session: 's1', rule: 'a', model: 'M1', status: 'pass' }), isExit2)
    assert.equal(readFileSync(p, 'utf8'), '{bad json')
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('会话锁死 pid → 警告后替换，begin 成功', () => {
  const root = mkRoot()
  try {
    mkdirSync(join(root, 'tmp', 'rule-eval-locks'), { recursive: true })
    writeFileSync(join(root, 'tmp', 'rule-eval-locks', 's1.session.lock'), JSON.stringify({ pid: 0, startedAt: '2026-01-01T00:00:00Z' }))
    assert.doesNotThrow(() => beginSession({ root, session: 's1', rule: 'a', model: 'M1' }))
    assert.equal(existsSync(join(root, 'tmp', 'rule-eval-locks', 's1.session.lock')), false)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('end 非法 status / 重复 end → exit 2，账本与锁不变', () => {
  const root = mkRoot()
  try {
    beginSession({ root, session: 's1', rule: 'a', model: 'M1' })
    const before = readFileSync(sessionFile(root, 's1'), 'utf8')
    assert.throws(() => endSession({ root, session: 's1', rule: 'a', model: 'M1', status: 'oops' }), isExit2)
    assert.equal(readFileSync(sessionFile(root, 's1'), 'utf8'), before)
    assert.equal(existsSync(lockPath(root, 'a')), true)
    endSession({ root, session: 's1', rule: 'a', model: 'M1', status: 'partial' })
    assert.throws(() => endSession({ root, session: 's1', rule: 'a', model: 'M1', status: 'pass' }), isExit2)
  } finally { rmSync(root, { recursive: true, force: true }) }
})
