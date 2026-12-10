// B0 出口（TC-007 / TC-008）：契约卡一行指向单源 + 总门禁已接入语义类型器。
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { REPO } from '../lib/repo-root.mjs'

test('TC-007 契约卡：语义类型行在，且指向 sem.ts / operators.ts', () => {
  const t = readFileSync(join(REPO, 'data/docgen/models/contracts/agent/duty.md'), 'utf8')
  const lines = t.split(/\r?\n/).filter((l) => l.startsWith('| 渲染算子语义类型'))
  assert.equal(lines.length, 1, '该行必须仍是一行（不新增第 7 栏）')
  assert.match(lines[0], /sem\.ts/)
  assert.match(lines[0], /operators\.ts/)
})

test('TC-008 总门禁接入：check-all.mjs 的 ⑫ 段含 check-semantic-types', () => {
  const t = readFileSync(join(REPO, 'scripts/check-all.mjs'), 'utf8')
  assert.match(t, /runCheck\('check-semantic-types', 'common\/checks\/check-semantic-types\.mjs', null\)/)
})
