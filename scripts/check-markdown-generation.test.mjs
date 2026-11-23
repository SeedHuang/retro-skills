import { test } from 'node:test'
import assert from 'node:assert/strict'
import { scanText } from './check-markdown-generation.mjs'

test('黑名单命中', () => {
  const r = scanText("const x = '|---|'", { file: 'scripts/probe.mjs', allowlist: [] })
  assert.equal(r.ok, false)
  assert.ok(r.hits.length > 0)
})
test('allowlist 缺理由', () => {
  const r = scanText("const x = '|---|'", { file: 'scripts/x.mjs', allowlist: [{ file: 'scripts/x.mjs' }] })
  assert.equal(r.ok, false)
})
test('allowlist 带理由放行', () => {
  const r = scanText("const x = '|---|'", { file: 'scripts/x.mjs', allowlist: [{ file: 'scripts/x.mjs', reason: '测试' }] })
  assert.equal(r.ok, true)
})
test('范围跳过', () => {
  for (const f of ['docs/a.mjs', 'skills/a.mjs', 'tmp/a.mjs', 'tools/x/test/a.mjs', 'a.test.mjs']) {
    assert.equal(scanText("'|---|'", { file: f, allowlist: [] }).hits.length, 0)
  }
})
