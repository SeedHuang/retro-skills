// infra/artifacts.mjs 单测：清单、逐字节、未登记、原子写（spec §4.6 / TC-56）
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { inventory, publishedIds, compare, unregistered, writeArtifact } from '../artifacts.ts'
import { renderModel } from '../render.ts'

// 带码错误（`artifacts.ts` 的 fail 产物）：`code` 决定退出码归属
interface CodedError { code?: string; exitCode?: number }

function fixture({ register }: { register?: string[] } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'infra-art-'))
  mkdirSync(join(dir, 'jsons'), { recursive: true })
  mkdirSync(join(dir, 'out'), { recursive: true })
  writeFileSync(join(dir, 'jsons', 'a.json'), JSON.stringify({ id: 'a' }))
  writeFileSync(join(dir, 'jsons', 'b.json'), JSON.stringify({ id: 'b' }))
  if (register) writeFileSync(join(dir, 'jsons', 'register.json'), JSON.stringify({ ids: register }))
  const kind = {
    name: 'demo',
    dir,
    repoRoot: dir,
    dataDir: 'jsons',
    shared: null,
    types: [{ typeName: 'D', matches: () => true }],
    sections: { body: (M: { id: string }) => [{ kind: 'para', text: M.id }] },
    layout: () => ['body'],
    baseline: { fields: ['id'] },
    artifacts: { dir: 'out', ext: '.md', register: { file: 'register.json', key: 'ids', mode: 'read' } },
    entry: { prefer: 'nested', fallback: 'flat' },
  }
  return { dir, kind, done: () => rmSync(dir, { recursive: true, force: true }) }
}

test('register 缺失 → InvalidInputPath（2）；publishedIds 按清单', () => {
  const f = fixture()
  try {
    let err!: CodedError
    try { publishedIds(f.kind) } catch (e) { err = e as CodedError }
    assert.equal(err?.code, 'InvalidInputPath')
    assert.equal(err.exitCode, 2)
  } finally { f.done() }
  const g = fixture({ register: ['b'] })
  try {
    assert.deepEqual(publishedIds(g.kind), ['b'])
    assert.deepEqual(inventory(g.kind).map((x) => x.path), ['out/b.md'])
  } finally { g.done() }
})

test('compare：字节不等 Mismatch / 缺件 DanglingBaselineEntry', () => {
  const f = fixture({ register: ['a', 'b'] })
  try {
    writeFileSync(join(f.dir, 'out', 'a.md'), 'wrong')
    assert.deepEqual(compare(f.kind).map((x) => x.code), ['Mismatch', 'DanglingBaselineEntry'])
  } finally { f.done() }
})

test('unregistered：清单外手写件', () => {
  const f = fixture({ register: ['a'] })
  try {
    writeFileSync(join(f.dir, 'out', 'a.md'), 'a')
    writeFileSync(join(f.dir, 'out', 'extra.md'), 'x')
    assert.deepEqual(unregistered(f.kind).map((x) => x.path), ['out/extra.md'])
  } finally { f.done() }
})

test('writeArtifact：写盘后 compare 通过', () => {
  const f = fixture({ register: ['a'] })
  try {
    writeArtifact(f.kind, 'a', renderModel(f.kind as never, 'a').text)
    assert.deepEqual(compare(f.kind), [])
  } finally { f.done() }
})
