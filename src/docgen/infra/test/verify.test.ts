// infra/verify.mjs 单测：类型 + baseline + checks 聚合与短路（spec §4.4 / TC-55、TC-74）
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { verifyModel, validateModel } from '../verify.ts'
import type { ValueRecord } from '../../models/shared/operators.ts'

// ── 类型面：只描述夹具入参（形态与 infra 各模块的 kind 声明一致）──
/** 夹具里的 finding：字符串或 {code,message}（两种形态都要能接住） */
type FixtureFinding = string | { code: string; message: string }

interface FixtureOptions {
  raw?: string
  types?: { typeName: string; matches: () => boolean; validate?: () => FixtureFinding[] | null | undefined }[]
  checks?: (() => FixtureFinding[])[]
  baseline?: ValueRecord | null
}

function fixture({ raw, types, checks, baseline = null }: FixtureOptions = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'infra-verify-'))
  mkdirSync(join(dir, 'jsons'), { recursive: true })
  if (raw !== undefined) writeFileSync(join(dir, 'jsons', 'bad.json'), raw)
  writeFileSync(join(dir, 'jsons', 'a.json'), JSON.stringify({ id: 'a', v: 1 }))
  if (baseline) writeFileSync(join(dir, 'jsons', 'a._baseline.json'), JSON.stringify(baseline))
  const kind = {
    name: 'demo',
    dir,
    repoRoot: dir,
    dataDir: 'jsons',
    shared: null,
    types: types ?? [{ typeName: 'D', matches: () => true, validate: () => ['x'] }],
    checks,
    sections: { body: () => [] },
    layout: () => ['body'],
    baseline: { fields: ['id'] },
    artifacts: { dir: 'out', ext: '.md', register: null },
    entry: { prefer: 'nested', fallback: 'flat' },
  }
  return { dir, kind, done: () => rmSync(dir, { recursive: true, force: true }) }
}

test('坏 JSON → ModelVerify@卡路径，不抛栈', () => {
  const f = fixture({ raw: '{bad' })
  try {
    const r = verifyModel(f.kind, 'bad')
    assert.equal(r.type, null)
    assert.equal(r.findings.length, 1)
    assert.equal(r.findings[0].code, 'ModelVerify')
    assert.equal(r.findings[0].file, 'out/bad.md')
  } finally { f.done() }
})

test('码序 = 类型 → baseline → checks；baseline 自带路径不被覆盖', () => {
  const f = fixture({ checks: [() => [{ code: 'ModelChanged', message: 'y' }]] })
  try {
    const r = verifyModel(f.kind, 'a')
    assert.equal(r.type, 'D')
    assert.deepEqual(r.findings.map((x) => x.code), ['ModelInvalid', 'Mismatch', 'ModelChanged'])
    assert.equal(r.findings[0].file, 'out/a.md')
    assert.match(r.findings[1].file!, /jsons[\\/]a\._baseline\.json$/)
    assert.equal(r.findings[2].file, 'out/a.md')
    assert.deepEqual(validateModel(f.kind, 'a'), r.findings)
  } finally { f.done() }
})

test('type === null → 短路：不跑 baseline / checks', () => {
  let calls = 0
  const f = fixture({ types: [{ typeName: 'D', matches: () => false }], baseline: { id: 'a' }, checks: [() => { calls += 1; return [] }] })
  try {
    const r = verifyModel(f.kind, 'a')
    assert.equal(r.type, null)
    assert.deepEqual(r.findings.map((x) => x.code), ['MODEL_TYPE_UNKNOWN'])
    assert.equal(r.findings[0].file, 'out/a.md')
    assert.equal(calls, 0)
  } finally { f.done() }
})
