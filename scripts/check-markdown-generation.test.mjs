import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { scanText } from './check-markdown-generation.mjs'

const CLI = fileURLToPath(new URL('./check-markdown-generation.mjs', import.meta.url))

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
test('跳过只认顶层目录：tools/x/docs/a.mjs 仍要扫', () => {
  assert.equal(scanText("'|---|'", { file: 'tools/x/docs/a.mjs', allowlist: [] }).hits.length, 1)
})
test('--root 不存在 → exit 2', () => {
  const r = spawnSync(process.execPath, [CLI, '--root', 'tmp/definitely-not-exist-xyz'], { encoding: 'utf8' })
  assert.equal(r.status, 2)
})
