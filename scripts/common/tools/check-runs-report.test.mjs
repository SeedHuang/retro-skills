// scripts/common/tools/check-runs-report.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const CLI = fileURLToPath(new URL('./check-runs-report.mjs', import.meta.url))
const now = Date.now()
function run(rows, args = []) {
  const dir = mkdtempSync(join(tmpdir(), 'crr-'))
  const file = join(dir, 'runs.jsonl')
  writeFileSync(file, rows.map((r) => JSON.stringify(r)).join('\n') + '\n')
  return spawnSync(process.execPath, [CLI, ...args], { encoding: 'utf8', env: { ...process.env, CHECK_RUN_LOG_FILE: file } })
}
const end = (id, tier, durMs, outBytes = 10, findings = 0, parent = null) => ({ v: 1, id, kind: 'end', tier, cmd: 'x', atMs: now, durMs, exit: 0, outBytes, errBytes: 0, findings })
const start = (id, tier, parent = null) => ({ v: 1, id, kind: 'start', tier, cmd: 'x', atMs: now, parent, branch: 'master', pid: 1 })
const gate = (id, gate, durMs) => ({ v: 1, id, kind: 'gate', gate, atMs: now, durMs, exit: 0, outBytes: 0 })

test('空账本首行 check-runs：无记录，exit 0', () => {
  const r = run([])
  assert.equal(r.status, 0)
  assert.match(r.stdout, /^check-runs：无记录/)
})

test('有样本首行 check-runs 报告，四段齐', () => {
  const r = run([start('a', 'L3'), end('a', 'L3', 20), gate('a', 'tests', 5)], ['--json'])
  assert.equal(r.status, 0)
  const j = JSON.parse(r.stdout)
  for (const k of ['byTier', 'cost', 'findings', 'slowGates']) assert.ok(k in j, k)
  assert.equal(j.runs.topLevel, 1)
})

test('medMs 是中位数而不是均值', () => {
  const r = run([
    start('a', 'L4'), end('a', 'L4', 1), gate('a', 't', 1000),
    gate('a', 't', 1000), gate('a', 't', 9000),
  ], ['--top', '50', '--json'])
  const j = JSON.parse(r.stdout)
  const g = j.slowGates.find((x) => x.gate === 't')
  assert.equal(g.n, 3)
  assert.equal(g.medMs, 1000)
  assert.equal(g.totalMs, 11000)
})

test('子运行不计入顶层墙钟', () => {
  const r = run([
    start('p', 'L3'), start('c', 'L4', 'impact'),
    end('c', 'L4', 80, 10, 0), end('p', 'L3', 100, 10, 0),
  ], ['--json'])
  const j = JSON.parse(r.stdout)
  assert.equal(j.runs.topLevel, 1)
  assert.equal(j.runs.subRuns, 1)
  assert.equal(j.cost.wallMs, 100)
})

test('升级运行的 finding 只在父行计一次', () => {
  const r = run([
    start('p', 'L3'), start('c', 'L4', 'impact'),
    end('c', 'L4', 80, 10, 1), end('p', 'L3', 100, 10, 1),
  ], ['--json'])
  const j = JSON.parse(r.stdout)
  assert.equal(j.findings.total, 1)
  assert.equal(j.findings.runsWithFindings, 1)
  assert.equal(j.findings.hitRate, 1)
  assert.equal(j.runs.subRuns, 1)
})

test('--top 非法 exit 2', () => {
  const r = run([start('a', 'L3'), end('a', 'L3', 1)], ['--top', 'abc'])
  assert.equal(r.status, 2)
  assert.match(r.stderr, /--top/)
})

test('窗口端点回落 atMs：窗口内只有 gate 行也不打 null', () => {
  const r = run([gate('a', 't', 5)], ['--json'])
  const j = JSON.parse(r.stdout)
  assert.equal(typeof j.window.from, 'string')
  assert.equal(typeof j.window.to, 'string')
})

test('--since 非法 exit 2 并给枚举', () => {
  const r = run([start('a', 'L3'), end('a', 'L3', 1)], ['--since', '7x'])
  assert.equal(r.status, 2)
  assert.match(r.stderr, /<n>d/)
})

test('坏行跳过，exit 0', () => {
  const dir = mkdtempSync(join(tmpdir(), 'crr-bad-'))
  const file = join(dir, 'runs.jsonl')
  writeFileSync(file, '{not json}\n' + JSON.stringify(end('a', 'L3', 1)) + '\n')
  const r = spawnSync(process.execPath, [CLI, '--json'], { encoding: 'utf8', env: { ...process.env, CHECK_RUN_LOG_FILE: file } })
  assert.equal(r.status, 0)
  assert.equal(JSON.parse(r.stdout).runs.total, 1)
})
