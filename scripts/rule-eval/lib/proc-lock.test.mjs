// proc-lock 库测试：锁路径单源、锁文件三态、锁存活判定（pid / TTL）
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { TTL_MS, lockDir, lockIsLive, lockPath, readLockFile, sessionLockPath, sleepSync } from './proc-lock.mjs'

const mkRoot = () => mkdtempSync(join(tmpdir(), 'proc-lock-'))
const writeLock = (p, value) => {
  mkdirSync(dirname(p), { recursive: true })
  writeFileSync(p, typeof value === 'string' ? value : JSON.stringify(value))
}
/** 活 pid 但已超 TTL 的 startedAt */
const expiredStartedAt = () => new Date(Date.now() - TTL_MS - 60_000).toISOString()

test('锁路径单源：rule 锁与会话锁都落在 <root>/tmp/rule-eval-locks', () => {
  const root = mkRoot()
  try {
    assert.equal(lockDir(root), join(root, 'tmp', 'rule-eval-locks'))
    assert.equal(lockPath(root, 'demo'), join(root, 'tmp', 'rule-eval-locks', 'demo.lock'))
    assert.equal(sessionLockPath(root, 's1'), join(root, 'tmp', 'rule-eval-locks', 's1.session.lock'))
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('readLockFile 三态：缺文件 / 坏 JSON 与非对象为 malformed / 正常对象取 raw', () => {
  const root = mkRoot()
  try {
    assert.deepEqual(readLockFile(lockPath(root, 'none')), { exists: false, raw: null, malformed: false })

    writeLock(lockPath(root, 'bad'), '{bad json')
    assert.deepEqual(readLockFile(lockPath(root, 'bad')), { exists: true, raw: null, malformed: true })

    writeLock(lockPath(root, 'arr'), [1, 2])
    assert.deepEqual(readLockFile(lockPath(root, 'arr')), { exists: true, raw: null, malformed: true })

    const startedAt = new Date().toISOString()
    writeLock(lockPath(root, 'ok'), { lockId: 's1:ok:M1', pid: process.pid, startedAt })
    const got = readLockFile(lockPath(root, 'ok'))
    assert.equal(got.exists, true)
    assert.equal(got.malformed, false)
    assert.deepEqual(got.raw, { lockId: 's1:ok:M1', pid: process.pid, startedAt })
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('lockIsLive：活 pid 且未超 TTL 才算活；死 pid / 超 TTL / 非法 startedAt / 空值一律不活', () => {
  const live = { pid: process.pid, startedAt: new Date().toISOString() }
  assert.equal(lockIsLive(live), true)
  assert.equal(lockIsLive({ ...live, pid: 0 }), false)
  assert.equal(lockIsLive({ ...live, startedAt: expiredStartedAt() }), false)
  assert.equal(lockIsLive({ ...live, startedAt: 'not-a-date' }), false)
  assert.equal(lockIsLive(null), false)
  // ttlMs 可被调用方收窄：5 秒前起算的锁在 1 秒 TTL 下已过期
  assert.equal(lockIsLive({ ...live, startedAt: new Date(Date.now() - 5000).toISOString() }, 1000), false)
})

test('sleepSync 至少睡满请求时长', () => {
  const from = Date.now()
  sleepSync(30)
  assert.ok(Date.now() - from >= 20)
})
