// rule-eval-session 库测试：rule 锁 / lockId / 僵死替换 / 跨进程竞争 / 会话账本
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { SESSION_LOCK_WAIT_MS, acquireRuleLock, beginSession, endSession, releaseRuleLock, sessionFile } from './rule-eval-session.mjs'
import { TTL_MS, lockPath, sessionLockPath } from './proc-lock.mjs'

const mkRoot = () => mkdtempSync(join(tmpdir(), 'rule-session-'))
const isExit2 = (e) => e.exitCode === 2

const LIB = fileURLToPath(new URL('./rule-eval-session.mjs', import.meta.url))

// 子进程体：抢到锁 → 打在 stdout 的 'acquired <lockId>' 后等 stdin 放行；抢不到 → 打 'held <code>' 后按 exitCode 退出。
// 顺序全靠 stdout/stdin 握手，不用 sleep 判定谁先到。
const CONTENDER = `
import { pathToFileURL } from 'node:url'
const [lib, root, rule, tag] = process.argv.slice(1)
const { acquireRuleLock, releaseRuleLock } = await import(pathToFileURL(lib).href)
try {
  const { lockId } = acquireRuleLock({ root, rule, model: 'M-' + tag, session: tag })
  process.stdout.write('acquired ' + lockId + '\\n')
  await new Promise((resolve) => process.stdin.once('data', resolve))
  releaseRuleLock({ root, rule, lockId })
  process.exit(0)
} catch (e) {
  process.stdout.write('held ' + (e.code ?? 'unknown') + '\\n')
  process.exitCode = e.exitCode ?? 1
}
`

/** 起一个竞争进程；firstLine 拿到它输出的第一行，release 写入 stdin 并等它退出 */
function contender({ root, rule, tag }) {
  const child = spawn(process.execPath, ['--input-type=module', '-e', CONTENDER, LIB, root, rule, tag], { stdio: ['pipe', 'pipe', 'inherit'] })
  child.stdout.setEncoding('utf8')
  let buf = ''
  const firstLine = new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`contender ${tag} 10s 内未给出结果`)), 10000)
    child.stdout.on('data', (chunk) => {
      buf += chunk
      if (!buf.includes('\n')) return
      clearTimeout(timer)
      resolve(buf.split('\n')[0].trim())
    })
    child.once('exit', () => {
      clearTimeout(timer)
      reject(new Error(`contender ${tag} 未输出结果就退出`))
    })
  })
  const exited = new Promise((resolve) => child.once('exit', resolve))
  const release = async () => {
    child.stdin.write('release\n')
    return exited
  }
  return { child, firstLine, exited, release }
}

// 会话账本竞争者：先打 ready 等父进程放行，保证 N 个进程同时进入临界区（不靠 sleep 对齐）
// phase=begin 调 beginSession；phase=end 调 endSession（固定 status=pass / report=docs/x，便于断言闭合结果）
const SESSION_CONTENDER = `
import { pathToFileURL } from 'node:url'
const [lib, root, session, rule, model, phase] = process.argv.slice(1)
const mod = await import(pathToFileURL(lib).href)
process.stdout.write('ready\\n')
await new Promise((resolve) => process.stdin.once('data', resolve))
try {
  if (phase === 'end') mod.endSession({ root, session, rule, model, status: 'pass', report: 'docs/x' })
  else mod.beginSession({ root, session, rule, model })
  process.stdout.write('ok\\n')
} catch (e) {
  process.stdout.write('err ' + (e.code ?? e.message) + '\\n')
  process.exitCode = e.exitCode ?? 1
}
`

/** 起一个会话账本竞争者：ready 就绪后 go 放行，result 取它的 ok / err 行 */
function sessionContender({ root, session, rule, model, phase = 'begin' }) {
  const child = spawn(process.execPath, ['--input-type=module', '-e', SESSION_CONTENDER, LIB, root, session, rule, model, phase], { stdio: ['pipe', 'pipe', 'inherit'] })
  child.stdout.setEncoding('utf8')
  let buf = ''
  const lines = []
  const waiters = []
  child.stdout.on('data', (chunk) => {
    buf += chunk
    for (let i = buf.indexOf('\n'); i >= 0; i = buf.indexOf('\n')) {
      const line = buf.slice(0, i).trim()
      buf = buf.slice(i + 1)
      const w = waiters.shift()
      if (w) w.resolve(line)
      else lines.push(line)
    }
  })
  child.once('exit', (code) => {
    for (const w of waiters.splice(0)) w.reject(new Error(`${model} 未输出结果就退出（code=${code}）`))
  })
  const nextLine = (what) => {
    if (lines.length) return Promise.resolve(lines.shift())
    return new Promise((resolve, reject) => {
      const t = setTimeout(() => reject(new Error(`${model} 等 ${what} 超时`)), 15000)
      waiters.push({ resolve: (v) => { clearTimeout(t); resolve(v) }, reject: (e) => { clearTimeout(t); reject(e) } })
    })
  }
  return {
    child,
    ready: nextLine('ready'),
    go: () => child.stdin.write('go\n'),
    result: () => nextLine('结果'),
  }
}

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

test('活 pid 但超 TTL 的锁 → 视为僵死并替换', () => {
  const root = mkRoot()
  try {
    mkdirSync(join(root, 'tmp', 'rule-eval-locks'), { recursive: true })
    writeFileSync(lockPath(root, 'a'), JSON.stringify({ lockId: 'old:a:M1', pid: process.pid, startedAt: new Date(Date.now() - TTL_MS - 60000).toISOString(), model: 'M1', session: 'old' }))
    const got = acquireRuleLock({ root, rule: 'a', model: 'M1', session: 'new' })
    assert.equal(got.lockId, 'new:a:M1')
    assert.equal(JSON.parse(readFileSync(lockPath(root, 'a'), 'utf8')).session, 'new')
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('坏锁 JSON → 警告后替换，acquire 成功', () => {
  const root = mkRoot()
  try {
    mkdirSync(join(root, 'tmp', 'rule-eval-locks'), { recursive: true })
    writeFileSync(lockPath(root, 'a'), '{bad json')
    const got = acquireRuleLock({ root, rule: 'a', model: 'M1', session: 'new' })
    assert.equal(got.lockId, 'new:a:M1')
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('跨进程：子进程持锁时父进程抢 → exit 2 lock_held；子进程释放后父进程可抢到', { timeout: 20000 }, async () => {
  const root = mkRoot()
  const holder = contender({ root, rule: 'a', tag: 'child' })
  try {
    const line = await holder.firstLine
    assert.match(line, /^acquired child:a:M-child$/)
    // 锁文件由另一个 pid 写入：证明读到的是跨进程的锁，pid 存活判定也跨进程生效
    const held = JSON.parse(readFileSync(lockPath(root, 'a'), 'utf8'))
    assert.notEqual(held.pid, process.pid)

    assert.throws(
      () => acquireRuleLock({ root, rule: 'a', model: 'M-parent', session: 'parent' }),
      (e) => e.exitCode === 2 && e.code === 'lock_held' && e.message.includes('child:a:M-child'),
    )
    assert.equal(JSON.parse(readFileSync(lockPath(root, 'a'), 'utf8')).lockId, 'child:a:M-child')

    await holder.release()
    assert.equal(existsSync(lockPath(root, 'a')), false)
    assert.equal(acquireRuleLock({ root, rule: 'a', model: 'M-parent', session: 'parent' }).lockId, 'parent:a:M-parent')
  } finally {
    holder.child.kill()
    rmSync(root, { recursive: true, force: true })
  }
})

test('跨进程：两进程同时抢同一 rule，恰一个成功、另一个 lock_held', { timeout: 20000 }, async () => {
  const root = mkRoot()
  const c1 = contender({ root, rule: 'b', tag: 'C1' })
  const c2 = contender({ root, rule: 'b', tag: 'C2' })
  try {
    const [r1, r2] = await Promise.all([c1.firstLine, c2.firstLine])
    const lines = [r1, r2]
    assert.equal(lines.filter((l) => l.startsWith('acquired ')).length, 1, `期望恰一个成功，实际：${lines.join(' / ')}`)
    assert.equal(lines.filter((l) => l === 'held lock_held').length, 1, `期望另一个 lock_held，实际：${lines.join(' / ')}`)

    const winner = r1.startsWith('acquired ') ? c1 : c2
    const loser = winner === c1 ? c2 : c1
    await winner.release()
    assert.equal(await loser.exited, 2)
    assert.equal(existsSync(lockPath(root, 'b')), false)
    assert.equal(acquireRuleLock({ root, rule: 'b', model: 'M-parent', session: 'parent' }).lockId, 'parent:b:M-parent')
  } finally {
    c1.child.kill()
    c2.child.kill()
    rmSync(root, { recursive: true, force: true })
  }
})

test('会话锁等待上限默认 5s（常量单源）', () => {
  assert.equal(SESSION_LOCK_WAIT_MS, 5000)
})

test('不注入 lockWaitMs → 走默认 5s 截止线，等满约 5s 才 session_lock_timeout', { timeout: 30000 }, () => {
  const root = mkRoot()
  try {
    const held = sessionLockPath(root, 's1')
    mkdirSync(dirname(held), { recursive: true })
    writeFileSync(held, JSON.stringify({ pid: process.pid, startedAt: new Date().toISOString() }))

    const from = Date.now()
    assert.throws(
      () => beginSession({ root, session: 's1', rule: 'a', model: 'M1' }),
      (e) => e.exitCode === 2 && e.code === 'session_lock_timeout',
    )
    const elapsed = Date.now() - from
    assert.ok(elapsed >= SESSION_LOCK_WAIT_MS - 100, `默认应等满约 ${SESSION_LOCK_WAIT_MS}ms，实际 ${elapsed}ms`)
    assert.ok(elapsed <= SESSION_LOCK_WAIT_MS + 1000, `不该远超 ${SESSION_LOCK_WAIT_MS}ms，实际 ${elapsed}ms`)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('lockWaitMs 非法（NaN / 负数）→ exit 2 bad_lock_wait，且回滚 rule 锁、不建账本', () => {
  const root = mkRoot()
  try {
    for (const bad of [NaN, -1]) {
      assert.throws(
        () => beginSession({ root, session: 's1', rule: 'a', model: 'M1', lockWaitMs: bad }),
        (e) => e.exitCode === 2 && e.code === 'bad_lock_wait',
      )
      assert.equal(existsSync(lockPath(root, 'a')), false, 'rule 锁必须回滚')
      assert.equal(existsSync(sessionFile(root, 's1')), false, '不应创建账本')
    }
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('会话锁被活锁占用 → 等满等待上限后 exit 2 session_lock_timeout，且回滚 rule 锁、不建账本', { timeout: 20000 }, () => {
  const root = mkRoot()
  try {
    // 活 pid + 新鲜 startedAt = 别人正持锁；waitMs 注入只为缩短测试，走的仍是同一条超时分支
    const held = sessionLockPath(root, 's1')
    mkdirSync(dirname(held), { recursive: true })
    writeFileSync(held, JSON.stringify({ pid: process.pid, startedAt: new Date().toISOString() }))

    const from = Date.now()
    assert.throws(
      () => beginSession({ root, session: 's1', rule: 'a', model: 'M1', lockWaitMs: 200 }),
      (e) => e.exitCode === 2 && e.code === 'session_lock_timeout' && /等待会话 s1 的锁超时/.test(e.message),
    )
    const elapsed = Date.now() - from
    assert.ok(elapsed >= 150, `应等满约 200ms 才放弃，实际 ${elapsed}ms`)
    assert.ok(elapsed <= 5000, `不该远超注入的等待上限，实际 ${elapsed}ms`)
    assert.equal(existsSync(sessionFile(root, 's1')), false, '超时后不应创建账本')
    assert.equal(existsSync(lockPath(root, 'a')), false, 'rule 锁必须回滚')
    assert.equal(existsSync(held), true, '别人的会话锁不得删除')
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('并发竞争：6 个进程同时 beginSession 同一 session → 全部成功且账本恰 6 条（无丢失更新）', { timeout: 60000 }, async () => {
  const root = mkRoot()
  const rules = ['r1', 'r2', 'r3', 'r4', 'r5', 'r6']
  const cs = rules.map((rule, i) => sessionContender({ root, session: 'S0', rule, model: `M${i + 1}` }))
  try {
    await Promise.all(cs.map((c) => c.ready))
    for (const c of cs) c.go()
    const results = await Promise.all(cs.map((c) => c.result()))

    assert.equal(results.filter((l) => l === 'ok').length, rules.length, `期望 6 个都拿到会话锁，实际：${results.join(' / ')}`)
    const ledger = JSON.parse(readFileSync(sessionFile(root, 'S0'), 'utf8'))
    assert.equal(ledger.sessionId, 'S0')
    assert.equal(ledger.rules.length, rules.length, `账本应 6 条（丢一条即丢失更新），实际 ${ledger.rules.length} 条`)
    assert.deepEqual(ledger.rules.map((r) => r.rule).sort(), [...rules].sort())
    assert.ok(ledger.rules.every((r) => Number.isFinite(Date.parse(r.startedAt)) && r.finishedAt === undefined))
  } finally {
    for (const c of cs) c.child.kill()
    rmSync(root, { recursive: true, force: true })
  }
})

test('并发竞争：6 个进程同时 endSession 同一 session → 全部成功，6 条都闭合且 rule 锁全释放', { timeout: 60000 }, async () => {
  const root = mkRoot()
  const pairs = ['r1', 'r2', 'r3', 'r4', 'r5', 'r6'].map((rule, i) => ({ rule, model: `M${i + 1}` }))
  const cs = []
  try {
    // 前置：6 条未结束记录 + 6 把 rule 锁（beginSession 会把 rule 锁留在盘上，等 end 释放）
    for (const { rule, model } of pairs) beginSession({ root, session: 'S0', rule, model })

    for (const { rule, model } of pairs) cs.push(sessionContender({ root, session: 'S0', rule, model, phase: 'end' }))
    await Promise.all(cs.map((c) => c.ready))
    for (const c of cs) c.go()
    const results = await Promise.all(cs.map((c) => c.result()))

    assert.equal(results.filter((l) => l === 'ok').length, pairs.length, `期望 6 个都完成 end，实际：${results.join(' / ')}`)
    const ledger = JSON.parse(readFileSync(sessionFile(root, 'S0'), 'utf8'))
    assert.equal(ledger.rules.length, pairs.length)
    const closed = ledger.rules.filter((r) => r.status === 'pass' && Number.isFinite(Date.parse(r.finishedAt)) && r.report === 'docs/x')
    assert.equal(closed.length, pairs.length, `6 条都必须被闭合（少一条即丢失更新），实际闭合 ${closed.length} 条`)
    for (const { rule } of pairs) assert.equal(existsSync(lockPath(root, rule)), false, `${rule} 的 rule 锁应已释放`)
  } finally {
    for (const c of cs) c.child.kill()
    rmSync(root, { recursive: true, force: true })
  }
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
