// scripts/common/tools/migrate-run-log.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const CLI = fileURLToPath(new URL('./migrate-run-log.mjs', import.meta.url))

const pad2 = (n) => String(n).padStart(2, '0')
const ymd = (y, m, d) => `${y}-${pad2(m + 1)}-${pad2(d)}`
// 三天数据：用本地时间构造，保证「哪一天」不受时区影响
const day = (offset) => new Date(2026, 11, 1 + offset, 10, 0, 0)
const row = (date, id) => ({ v: 1, id, kind: 'end', tier: 'L3', cmd: 'check', at: date.toISOString(), atMs: date.getTime(), durMs: 1, exit: 0 })

function setup(lines) {
  const root = mkdtempSync(join(tmpdir(), 'mrl-'))
  const dir = join(root, '.session', 'log', 'check')
  mkdirSync(dir, { recursive: true })
  writeFileSync(join(dir, 'runs.jsonl'), `${lines.join('\n')}\n`)
  return { root, dir }
}
const run = (root, args = []) => spawnSync(process.execPath, [CLI, '--root', root, ...args], { encoding: 'utf8' })
const shardOf = (dir, date) => {
  const p = join(dir, `runs-${ymd(2026, 11, date)}.jsonl`)
  return { path: p, lines: existsSync(p) ? readFileSync(p, 'utf8').split('\n').filter(Boolean) : [] }
}

const RAW = [
  JSON.stringify(row(day(0), 'a')),
  JSON.stringify(row(day(0), 'b')),
  JSON.stringify(row(day(1), 'c')),
  // 旧 gate 行只有 atMs 没有 at（Task 2 之前写的行），必须按 atMs 落到同一天
  JSON.stringify({ v: 1, id: 'g', kind: 'gate', atMs: day(2).getTime(), gate: 'tests', durMs: 5, exit: 0 }),
]

test('--root 缺值 → exit 2（不静默回落真账本）', () => {
  const { root, dir } = setup(RAW)
  const r = spawnSync(process.execPath, [CLI, '--root'], { encoding: 'utf8', cwd: root })
  assert.equal(r.status, 2)
  assert.match(r.stderr, /--root 缺值/)
  assert.ok(existsSync(join(dir, 'runs.jsonl')), '不得对任何账本动手')
})

test('--dry-run 只打印计划，不落盘也不改名', () => {  const { root, dir } = setup(RAW)
  const r = run(root, ['--dry-run'])
  assert.equal(r.status, 0)
  assert.match(r.stdout, /\[dry-run\]/)
  assert.match(r.stdout, /共 4 行 \/ 3 个日分片/)
  assert.ok(existsSync(join(dir, 'runs.jsonl')))
  assert.equal(readdirSync(dir).filter((n) => /^runs-\d{4}-\d{2}-\d{2}\.jsonl$/.test(n)).length, 0)
})

test('实际迁移：三片行数之和等于原行数，原文件变 .bak', () => {
  const { root, dir } = setup(RAW)
  const r = run(root)
  assert.equal(r.status, 0)
  const total = [1, 2, 3].reduce((n, d) => n + shardOf(dir, d).lines.length, 0)
  assert.equal(total, 4)
  assert.equal(shardOf(dir, 1).lines.length, 2)
  // 行内容原样搬运
  assert.equal(shardOf(dir, 1).lines[0], RAW[0])
  assert.equal(shardOf(dir, 3).lines[0], RAW[3])
  assert.ok(!existsSync(join(dir, 'runs.jsonl')))
  assert.equal(readFileSync(join(dir, 'runs-legacy.jsonl.bak'), 'utf8'), `${RAW.join('\n')}\n`)
})

test('原文件不存在：无旧账本，跳过，exit 0', () => {
  const root = mkdtempSync(join(tmpdir(), 'mrl-empty-'))
  mkdirSync(join(root, '.session', 'log', 'check'), { recursive: true })
  const r = run(root)
  assert.equal(r.status, 0)
  assert.match(r.stdout, /无旧账本，跳过/)
})

test('.bak 已存在时再跑：报错退出，不覆盖备份也不新增行', () => {
  const { root, dir } = setup(RAW)
  assert.equal(run(root).status, 0)
  const bakBefore = readFileSync(join(dir, 'runs-legacy.jsonl.bak'), 'utf8')
  const before = shardOf(dir, 1).lines.length
  // 模拟「旧文件又出现」（旧版脚本仍在写、或被拷回）
  cpSync(join(dir, 'runs-legacy.jsonl.bak'), join(dir, 'runs.jsonl'))
  const r = run(root)
  assert.equal(r.status, 1)
  assert.match(r.stderr, /不覆盖历史备份/)
  assert.equal(readFileSync(join(dir, 'runs-legacy.jsonl.bak'), 'utf8'), bakBefore)
  assert.equal(shardOf(dir, 1).lines.length, before)
})

test('目标分片已有同内容行时不重复追加（重跑幂等）', () => {
  const { root, dir } = setup(RAW)
  // 预先写一条与源文件首行完全相同的内容：迁移后它只应出现一次
  writeFileSync(join(dir, 'runs-2026-12-01.jsonl'), `${RAW[0]}\n`)
  const r = run(root)
  assert.equal(r.status, 0)
  assert.equal(shardOf(dir, 1).lines.filter((l) => l === RAW[0]).length, 1)
  assert.equal(shardOf(dir, 1).lines.length, 2)
})

test('坏行（无法定位日期）中止迁移且不改动任何文件', () => {
  const { root, dir } = setup([...RAW, JSON.stringify({ v: 1, id: 'x', kind: 'end' })])
  const r = run(root)
  assert.equal(r.status, 1)
  assert.match(r.stderr, /无法定位日分片/)
  assert.ok(existsSync(join(dir, 'runs.jsonl')))
  assert.equal(readdirSync(dir).filter((n) => /^runs-\d{4}-\d{2}-\d{2}\.jsonl$/.test(n)).length, 0)
})
