// rule-eval-session CLI 测试：begin / end / list 契约
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { spawn, spawnSync } from 'node:child_process'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { beginSession } from '../lib/rule-eval-session.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
const CLI = join(HERE, 'rule-eval-session.mjs')
const mkRoot = () => mkdtempSync(join(tmpdir(), 'rule-session-cli-'))
const ledgerPath = (root, sid) => join(root, 'docs', 'reports', 'evaluation', 'rule', `${sid}-batch`, 'session.json')
const runCli = (args) => spawnSync(process.execPath, [CLI, ...args], { encoding: 'utf8' })

function runAsync(args) {
  return new Promise((resolveRun) => {
    const child = spawn(process.execPath, [CLI, ...args], { encoding: 'utf8' })
    let stderr = ''
    let stdout = ''
    child.stdout.on('data', (d) => { stdout += d })
    child.stderr.on('data', (d) => { stderr += d })
    child.on('close', (code) => resolveRun({ status: code, stdout, stderr }))
  })
}

test('begin 末行 lockId；end 写 finishedAt/status/report', () => {
  const root = mkRoot()
  try {
    const b = runCli(['begin', '--rule', 'a', '--model', 'M1', '--session', 's1', '--root', root])
    assert.equal(b.status, 0, b.stderr)
    assert.equal(b.stdout.trim().split(/\r?\n/).at(-1), 'lockId: s1:a:M1')
    const e = runCli(['end', '--rule', 'a', '--model', 'M1', '--session', 's1', '--status', 'pass', '--report', 'docs/x', '--root', root])
    assert.equal(e.status, 0, e.stderr)
    const j = JSON.parse(readFileSync(ledgerPath(root, 's1'), 'utf8'))
    assert.equal(j.rules[0].status, 'pass')
    assert.ok(j.rules[0].finishedAt)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('非法 --status → exit 2，账本/锁不变', () => {
  const root = mkRoot()
  try {
    assert.equal(runCli(['begin', '--rule', 'a', '--model', 'M1', '--session', 's1', '--root', root]).status, 0)
    const before = readFileSync(ledgerPath(root, 's1'), 'utf8')
    const e = runCli(['end', '--rule', 'a', '--model', 'M1', '--session', 's1', '--status', 'oops', '--root', root])
    assert.equal(e.status, 2)
    assert.equal(readFileSync(ledgerPath(root, 's1'), 'utf8'), before)
    assert.equal(existsSync(join(root, 'tmp', 'rule-eval-locks', 'a.lock')), true)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('坏账本 list → session-invalid + exit 2', () => {
  const root = mkRoot()
  try {
    const p = ledgerPath(root, 's1')
    mkdirSync(dirname(p), { recursive: true })
    writeFileSync(p, '{bad json')
    const r = runCli(['list', '--session', 's1', '--root', root])
    assert.equal(r.status, 2)
    assert.match(r.stdout + r.stderr, /session-invalid/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('begin/end 不改 round-meta', () => {
  const root = mkRoot()
  try {
    const p = join(root, 'data', 'docgen', 'models', 'rules', 'jsons', 'a', 'execution', 'round-meta.json')
    mkdirSync(dirname(p), { recursive: true })
    writeFileSync(p, JSON.stringify({ rule: 'a', models: { M1: { specVersion: 'v9', durationMs: 1234, measure: 'measure-command' } } }))
    const before = readFileSync(p, 'utf8')
    runCli(['begin', '--rule', 'a', '--model', 'M1', '--session', 's1', '--root', root])
    runCli(['end', '--rule', 'a', '--model', 'M1', '--session', 's1', '--status', 'pass', '--root', root])
    assert.equal(readFileSync(p, 'utf8'), before)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('会话 ID 缺省 14 位本地时区；账本原子写无 .tmp 残留', () => {
  const root = mkRoot()
  try {
    const b = runCli(['begin', '--rule', 'a', '--model', 'M1', '--root', root])
    assert.equal(b.status, 0, b.stderr)
    const dirRoot = join(root, 'docs', 'reports', 'evaluation', 'rule')
    const dirs = readdirSync(dirRoot)
    assert.equal(dirs.length, 1)
    assert.match(dirs[0], /^\d{14}-batch$/)
    const j = JSON.parse(readFileSync(join(dirRoot, dirs[0], 'session.json'), 'utf8'))
    assert.equal(j.sessionId, dirs[0].replace('-batch', ''))
    assert.ok(readdirSync(join(dirRoot, dirs[0])).every((n) => !n.endsWith('.tmp')))
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('并发 end 走会话锁：两条记录都保留（AC23）', async () => {
  const root = mkRoot()
  try {
    beginSession({ root, session: 's1', rule: 'a', model: 'M1' })
    beginSession({ root, session: 's1', rule: 'b', model: 'M2' })
    const [ra, rb] = await Promise.all([
      runAsync(['end', '--rule', 'a', '--model', 'M1', '--session', 's1', '--status', 'pass', '--root', root]),
      runAsync(['end', '--rule', 'b', '--model', 'M2', '--session', 's1', '--status', 'fail', '--root', root]),
    ])
    assert.equal(ra.status, 0, ra.stderr)
    assert.equal(rb.status, 0, rb.stderr)
    const j = JSON.parse(readFileSync(ledgerPath(root, 's1'), 'utf8'))
    assert.equal(j.rules.length, 2)
    assert.ok(j.rules.every((r) => r.finishedAt))
    assert.equal(existsSync(join(root, 'tmp', 'rule-eval-locks', 's1.session.lock')), false)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('非法 rule/session id → exit 2，不写锁', () => {
  const root = mkRoot()
  try {
    assert.equal(runCli(['begin', '--rule', '../x', '--model', 'M1', '--root', root]).status, 2)
    assert.equal(runCli(['begin', '--rule', 'a', '--model', 'M1', '--session', '../s', '--root', root]).status, 2)
    assert.equal(existsSync(join(root, 'tmp', 'rule-eval-locks')), false)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('参数缺值 → exit 2', () => {
  assert.equal(runCli(['begin', '--rule', 'a', '--model', 'M1', '--root']).status, 2)
  assert.equal(runCli(['begin', '--rule', 'a', '--model', 'M1', '--session']).status, 2)
  assert.equal(runCli(['list', '--session']).status, 2)
})

test('--status partial / aborted 合法', () => {
  const root = mkRoot()
  try {
    for (const [rule, model, sid, status] of [['p', 'M1', 's1', 'partial'], ['q', 'M2', 's2', 'aborted']]) {
      assert.equal(runCli(['begin', '--rule', rule, '--model', model, '--session', sid, '--root', root]).status, 0)
      assert.equal(runCli(['end', '--rule', rule, '--model', model, '--session', sid, '--status', status, '--root', root]).status, 0)
      assert.equal(JSON.parse(readFileSync(ledgerPath(root, sid), 'utf8')).rules[0].status, status)
    }
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('未知参数 → exit 2 且文案逐字保留', () => {
  const r = runCli(['list', '--bogus'])
  assert.equal(r.status, 2)
  assert.match(r.stderr, /未知参数：--bogus/)
})
