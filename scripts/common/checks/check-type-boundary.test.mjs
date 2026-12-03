// 类型边界门单测（spec §6.3）：四项计数、超基线两轴、--zero 五项
import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { compareBaseline, checkZero, countBoundary, readBaseline } from './check-type-boundary.mjs'

function fixtureRoot() {
  const root = mkdtempSync(join(tmpdir(), 'type-boundary-'))
  const put = (rel, text) => {
    const p = join(root, 'src/docgen', rel)
    mkdirSync(join(p, '..'), { recursive: true })
    writeFileSync(p, text)
  }
  put('shared/a.ts', 'const x: Record<string, unknown> = {}\nconst y = v as unknown as string\n')
  put('models/m.ts', 'function f(v: unknown) {}\nconst z: unknown = 1\n')
  put('infra/i.ts', 'const a: unknown = 1\n')
  put('builders/b.ts', 'const b: unknown = 2\n')
  put('models/c.ts', 'replyRecord: Record<string, Json> = {}\ntype J = unknown\n')
  return root
}

test('四项计数：record / as / models / infra 逐个 n 与 files', () => {
  const c = countBoundary(fixtureRoot(), 'baseline')
  assert.deepEqual({ n: c.record.n, f: c.record.files }, { n: 1, f: 1 })
  assert.deepEqual({ n: c.as.n, f: c.as.files }, { n: 1, f: 1 })
  assert.deepEqual({ n: c.models.n, f: c.models.files }, { n: 3, f: 2 })
  assert.deepEqual({ n: c.infra.n, f: c.infra.files }, { n: 1, f: 1 })
  assert.equal(c.scanned, 5)
})

test('超基线判据：处数 +1 与文件数 +1 各自独立红', () => {
  const base = { counts: { record: { n: 1, files: 1 }, as: { n: 1, files: 1 }, models: { n: 3, files: 2 }, infra: { n: 1, files: 1 } } }
  const same = { record: { n: 1, files: 1 }, as: { n: 1, files: 1 }, models: { n: 3, files: 2 }, infra: { n: 1, files: 1 } }
  assert.deepEqual(compareBaseline(same, base), [])
  assert.ok(compareBaseline({ ...same, record: { n: 2, files: 1 } }, base).some((f) => f.includes(':record（')))
  assert.ok(compareBaseline({ ...same, record: { n: 1, files: 2 } }, base).some((f) => f.includes(':record-files')))
})

test('基线缺项 → 红（不静默跳过）', () => {
  const f = compareBaseline({ record: { n: 0, files: 0 }, as: { n: 0, files: 0 }, models: { n: 0, files: 0 }, infra: { n: 0, files: 0 } }, { counts: {} })
  assert.equal(f.length, 4)
})

test('--zero：五项非 0 各报一条，含别名伪装与裸别名', () => {
  const c = countBoundary(fixtureRoot(), 'zero')
  assert.equal(c.zero.builders.n, 1)
  assert.equal(c.zero.disguise.n, 1)
  assert.equal(c.zero.bareAlias.n, 1)
  const f = checkZero(c)
  for (const code of ['record', 'as', 'models', 'infra', 'builders', 'disguise', 'bareAlias']) {
    assert.ok(f.some((x) => x.startsWith(`TYPE_BOUNDARY_OVER_BASELINE:${code}（`)), code)
  }
})

test('空根：scanned = 0（由 main 按判据失能 exit 1）', () => {
  const root = mkdtempSync(join(tmpdir(), 'type-boundary-empty-'))
  assert.equal(countBoundary(root).scanned, 0)
})

test('基线文件缺失 → null（不抛）', () => {
  assert.equal(readBaseline(fixtureRoot()), null)
})
