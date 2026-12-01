// 索引引擎：两次写入同字节；手改即 stale；缺文件 / 空家族各有码
import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'

const SCRIPT = 'scripts/common/tools/registry-index.mjs'
const run = (args, out) => spawnSync(process.execPath, [SCRIPT, ...args, '--out', out], { encoding: 'utf8' })

test('索引：两次写入字节相同；手改即 stale', () => {
  const dir = mkdtempSync(join(tmpdir(), 'idx-'))
  const out = join(dir, 'index.json')
  try {
    assert.equal(run(['--write'], out).status, 0)
    const a = readFileSync(out, 'utf8')
    assert.equal(run(['--write'], out).status, 0)
    assert.equal(readFileSync(out, 'utf8'), a, '两次生成必须同字节（无时间戳）')
    assert.equal(run(['--check'], out).status, 0, '刚写入应通过新鲜度检查')

    writeFileSync(out, a.replace('"id": "eq"', '"id": "neq"'))
    const stale = run(['--check'], out)
    assert.equal(stale.status, 1)
    assert.match(stale.stderr, /INDEX_STALE/)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('索引：缺文件报 INDEX_MISSING（不是静默通过）', () => {
  const dir = mkdtempSync(join(tmpdir(), 'idx-'))
  const out = join(dir, 'absent.json')
  try {
    const r = run(['--check'], out)
    assert.equal(r.status, 1)
    assert.match(r.stderr, /INDEX_MISSING/)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('索引：内容含 operator 家族且条目带登记键', () => {
  const dir = mkdtempSync(join(tmpdir(), 'idx-'))
  const out = join(dir, 'index.json')
  try {
    assert.equal(run(['--write'], out).status, 0)
    const idx = JSON.parse(readFileSync(out, 'utf8'))
    const entries = idx.families.operator.entries
    assert.ok(entries.length >= 36, `operator 条目应 ≥ 36，实得 ${entries.length}`)
    for (const e of entries) {
      for (const k of ['id', 'args', 'kind', 'domain', 'form', 'context', 'family']) assert.ok(k in e, `条目缺 ${k}：${JSON.stringify(e)}`)
    }
    assert.ok(entries.some((e) => e.id === 'eq' && e.kind === 'judge' && e.family === 'both'))
    assert.ok(entries.some((e) => e.id === 'fieldNonEmpty' && e.kind === 'judge' && e.family === 'agent'))
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('索引：三方差集 —— 用了未登记 → MISSING_IN_REGISTRY', () => {
  const dir = mkdtempSync(join(tmpdir(), 'idx-'))
  const out = join(dir, 'index.json')
  const usedFile = join(dir, 'used.json')
  try {
    assert.equal(run(['--write'], out).status, 0)
    writeFileSync(usedFile, JSON.stringify(['eq', 'notAnOp']))
    const r = run(['--check', '--used', usedFile], out)
    assert.equal(r.status, 1)
    assert.match(r.stderr, /MISSING_IN_REGISTRY:notAnOp/)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('索引：三方差集 —— 只用已登记项时不红', () => {
  const dir = mkdtempSync(join(tmpdir(), 'idx-'))
  const out = join(dir, 'index.json')
  const usedFile = join(dir, 'used.json')
  try {
    assert.equal(run(['--write'], out).status, 0)
    writeFileSync(usedFile, JSON.stringify(['eq', 'fieldNonEmpty']))
    assert.equal(run(['--check', '--used', usedFile], out).status, 0)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('索引：family 覆盖 operator / model / cli 三个家族', () => {
  const dir = mkdtempSync(join(tmpdir(), 'idx-'))
  const out = join(dir, 'index.json')
  try {
    assert.equal(run(['--write'], out).status, 0)
    const idx = JSON.parse(readFileSync(out, 'utf8'))
    assert.deepEqual(Object.keys(idx.families).sort(), ['cli', 'model', 'operator'])
    assert.ok(idx.families.model.entries.some((e) => e.id === 'RuleModel'))
    assert.ok(idx.families.cli.entries.some((e) => e.id === 'rule-exec'))
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
