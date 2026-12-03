// infra/load.mjs 单测：入口探测、id 列表、shared 展开、辅助文件（spec §4.1 / TC-53）
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { tmpdir } from 'node:os'
import { dataRoot, resolveEntry, listIds, loadShared, loadModel, readAux } from '../load.ts'
import type { ValueRecord } from '../../models/shared/operators.ts'

// kind 声明的最小面（`load.ts` 的 `KindDecl` 未导出，测试按同形构造）
interface KindShape {
  name: string
  dir: string
  dataDir: string
  shared?: string | null
  artifacts?: { dir?: string; ext?: string; register?: { file?: string; mode?: string } | null }
  entry?: { prefer?: string; fallback?: string }
  expand?: (own: ValueRecord, shared: ValueRecord) => ValueRecord
}

// 带码错误的最小面（`load.ts` 抛的 `KindError` 未导出，测试只读这几项）
interface CodedError { code?: string; exitCode?: number; message: string }

const box = () => {
  const dir = mkdtempSync(join(tmpdir(), 'infra-load-'))
  mkdirSync(join(dir, 'jsons'), { recursive: true })
  return dir
}

const kindOf = (dir: string, over: Partial<KindShape> = {}): KindShape => ({
  name: 'demo',
  dir,
  dataDir: 'jsons',
  shared: null,
  artifacts: { dir: 'out', ext: '.md', register: { file: 'register.json', mode: 'read' } },
  entry: { prefer: 'nested', fallback: 'flat' },
  ...over,
})

const write = (p: string, v: string | ValueRecord = {}) => {
  mkdirSync(dirname(p), { recursive: true })
  writeFileSync(p, typeof v === 'string' ? v : JSON.stringify(v))
}

test('dataRoot = resolve(kind.dir, kind.dataDir)', () => {
  const dir = box()
  try { assert.equal(dataRoot(kindOf(dir)), join(dir, 'jsons')) } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('nested：只认含 index.json 且非 _ 开头的目录', () => {
  const dir = box()
  try {
    write(join(dir, 'jsons', 'a', 'index.json'), { id: 'a' })
    write(join(dir, 'jsons', 'no-index', 'x.json'), {})
    write(join(dir, 'jsons', '_skip', 'index.json'), {})
    const kind = kindOf(dir)
    assert.deepEqual(listIds(kind), ['a'])
    assert.equal(resolveEntry(kind, 'a').mode, 'nested')
    assert.equal(resolveEntry(kind, 'a').modelPath, join(dir, 'jsons', 'a', 'index.json'))
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('flat：排除 _ 前缀 / register.file / testcase / 模型基线', () => {
  const dir = box()
  try {
    for (const n of ['a.json', 'b.json', '_x.json', 'register.json', 'a.testcase.json', 'a._baseline.json']) write(join(dir, 'jsons', n), {})
    assert.deepEqual(listIds(kindOf(dir)), ['a', 'b'])
    assert.equal(resolveEntry(kindOf(dir), 'b').mode, 'flat')
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('nested + flat 并存 → InvalidInputPath（message 含两侧样本路径）', () => {
  const dir = box()
  try {
    write(join(dir, 'jsons', 'a', 'index.json'), { id: 'a' })
    write(join(dir, 'jsons', 'a.json'), { id: 'a' })
    let err: CodedError | undefined
    try { loadModel(kindOf(dir), 'a') } catch (e) { err = e as CodedError }
    assert.equal(err?.code, 'InvalidInputPath')
    assert.equal(err.exitCode, 2)
    assert.match(err!.message, /a[\\/]index\.json/)
    assert.match(err!.message, /a\.json/)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('缺 id → MissingComponentData（exit 2）', () => {
  const dir = box()
  try {
    let err: CodedError | undefined
    try { loadModel(kindOf(dir), 'nope') } catch (e) { err = e as CodedError }
    assert.equal(err?.code, 'MissingComponentData')
    assert.equal(err.exitCode, 2)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('shared:null → 不合并；shared 缺文件 → MissingComponentData', () => {
  const dir = box()
  try {
    write(join(dir, 'jsons', 'a.json'), { id: 'a' })
    const kind = kindOf(dir)
    assert.deepEqual(loadShared(kind), {})
    assert.deepEqual(loadModel(kind, 'a'), { id: 'a' })

    let err: CodedError | undefined
    try { loadShared(kindOf(dir, { shared: '_shared.json' })) } catch (e) { err = e as CodedError }
    assert.equal(err?.code, 'MissingComponentData')
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('shared 合并：缺省浅合并 / kind.expand 优先', () => {
  const dir = box()
  try {
    write(join(dir, 'jsons', '_shared.json'), { x: 1, keep: 's' })
    write(join(dir, 'jsons', 'a.json'), { y: 2 })
    assert.deepEqual(loadModel(kindOf(dir, { shared: '_shared.json' }), 'a'), { x: 1, keep: 's', y: 2 })
    const expanded = loadModel(kindOf(dir, { shared: '_shared.json', expand: (own) => ({ via: 'expand', ...own }) }), 'a')
    assert.deepEqual(expanded, { via: 'expand', y: 2 })
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('readAux：flat / nested 同名同目录；缺件返回 null', () => {
  const dir = box()
  try {
    write(join(dir, 'jsons', 'a.json'), { id: 'a' })
    write(join(dir, 'jsons', 'a.testcase.json'), { cases: [] })
    const kind = kindOf(dir)
    assert.deepEqual(readAux(kind, 'a', 'testcase'), { cases: [] })
    assert.equal(readAux(kind, 'a', 'missing'), null)

    const ndir = box()
    try {
      write(join(ndir, 'jsons', 'a', 'index.json'), { id: 'a' })
      write(join(ndir, 'jsons', 'a', 'testcase.json'), { cases: [1] })
      assert.deepEqual(readAux(kindOf(ndir), 'a', 'testcase'), { cases: [1] })
      assert.equal(readAux(kindOf(ndir), 'a', '_baseline'), null)
    } finally { rmSync(ndir, { recursive: true, force: true }) }
  } finally { rmSync(dir, { recursive: true, force: true }) }
})
