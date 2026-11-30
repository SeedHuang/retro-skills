import test from 'node:test'
import assert from 'node:assert/strict'
import { migrateNode, migrateTree } from './m6-residual-objective.mjs'

test('objectivePath 换成 objective，target 取 who', () => {
  const node = { who: 'reviewer-audit', objectivePath: '整句理由' }
  assert.equal(migrateNode(node), true)
  assert.deepEqual(node, { who: 'reviewer-audit', objective: { kind: 'manual', target: 'reviewer-audit' } })
})

test('嵌套 criteria 也递归', () => {
  const data = { criteria: [{ who: 'reviewer-audit', objectivePath: 'x' }, { objectivePath: 'y' }] }
  assert.equal(migrateTree(data), 2)
  assert.deepEqual(data.criteria[0].objective, { kind: 'manual', target: 'reviewer-audit' })
  assert.deepEqual(data.criteria[1].objective, { kind: 'manual', target: 'reviewer-audit' })
})
