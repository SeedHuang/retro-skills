// B4（TC-028 / TC-033 / TC-027）：section 有身份、每项只 id/blocks、与 OPERATORS 正交。
import test from 'node:test'
import assert from 'node:assert/strict'
import { SECTION_OPS } from '../section-ops.ts'
import { OPERATORS } from '../../../shared/operators.ts'

const IDS = ['frontmatter', 'duty', 'must', 'never', 'conflict', 'checklist', 'outputFormat', 'outputs', 'permissions', 'ban', 'escalation']

test('TC-028 11 项，每项键集 ⊆ {id, blocks}', () => {
  assert.deepEqual(Object.keys(SECTION_OPS).sort(), [...IDS].sort())
  const bad = Object.entries(SECTION_OPS).filter(([, v]) => Object.keys(v).some((k) => k !== 'id' && k !== 'blocks'))
  assert.deepEqual(bad.map(([k]) => k), [])
})

test('TC-028 每项的 id 与键同名（双源判红）', () => {
  for (const [key, spec] of Object.entries(SECTION_OPS)) assert.equal(spec.id, key)
})

test('TC-033 SECTION_OPS 与 OPERATORS 交集为空', () => {
  const overlap = Object.keys(SECTION_OPS).filter((k) => k in OPERATORS)
  assert.deepEqual(overlap, [])
})

test('TC-027 OPERATORS 不出现 kind: section', () => {
  const n = Object.values(OPERATORS).filter((o) => (o as { kind?: string }).kind === 'section').length
  assert.equal(n, 0)
})
