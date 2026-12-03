// infra/baseline.mjs 单测：快照、写入与漂移（spec §4.5 / TC-48、TC-49）
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { baselinePath, snapshot, baselineWrite, baselineCheck } from '../baseline.ts'
import type { ValueRecord } from '../../models/shared/operators.ts'

// 快照钩子的入参面：本测试只读 model 段
type SnapshotFn = (ctx: { model: ValueRecord }) => ValueRecord

function fixture({ nested = false, snapshotFn = null }: { nested?: boolean; snapshotFn?: SnapshotFn | null } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'infra-base-'))
  const data = join(dir, 'jsons')
  mkdirSync(data, { recursive: true })
  const at = nested ? join(data, 'a', 'index.json') : join(data, 'a.json')
  mkdirSync(join(at, '..'), { recursive: true })
  writeFileSync(at, JSON.stringify({ id: 'a', v: 1 }))
  const kind = {
    name: 'demo',
    dir,
    dataDir: 'jsons',
    shared: null,
    types: [{ typeName: 'D', matches: () => true }],
    sections: { body: () => [] },
    layout: () => ['body'],
    baseline: snapshotFn ? { fields: ['id', 'v'], snapshot: snapshotFn } : { fields: ['id', 'v'] },
    artifacts: { dir: 'out', ext: '.md', register: null },
    entry: { prefer: 'nested', fallback: 'flat' },
  }
  return { dir, kind, done: () => rmSync(dir, { recursive: true, force: true }) }
}

test('baselinePath：flat / nested', () => {
  const f = fixture()
  const n = fixture({ nested: true })
  try {
    assert.equal(baselinePath(f.kind, 'a'), join(f.dir, 'jsons', 'a._baseline.json'))
    assert.equal(baselinePath(n.kind, 'a'), join(n.dir, 'jsons', 'a', '_baseline.json'))
  } finally { f.done(); n.done() }
})

test('baselineWrite → baselineCheck 往返一致', () => {
  const f = fixture()
  try {
    assert.deepEqual(baselineCheck(f.kind, 'a').map((x) => x.code), ['Mismatch'])
    baselineWrite(f.kind, 'a')
    assert.deepEqual(baselineCheck(f.kind, 'a'), [])
  } finally { f.done() }
})

test('字段变化 → Mismatch 点名字段', () => {
  const f = fixture()
  try {
    baselineWrite(f.kind, 'a')
    writeFileSync(join(f.dir, 'jsons', 'a.json'), JSON.stringify({ id: 'a', v: 2 }))
    const out = baselineCheck(f.kind, 'a')
    assert.equal(out.length, 1)
    assert.equal(out[0].code, 'Mismatch')
    assert.match(out[0].message, /v/)
  } finally { f.done() }
})

test('kind.baseline.snapshot 优先于整模型', () => {
  const f = fixture({ snapshotFn: ({ model }) => ({ id: model.id, v: model.v, extra: 'x' }) })
  try {
    const s = snapshot(f.kind, 'a')
    assert.deepEqual(s, { id: 'a', v: 1, extra: 'x' })
    baselineWrite(f.kind, 'a')
    assert.deepEqual(baselineCheck(f.kind, 'a'), [])
  } finally { f.done() }
})
