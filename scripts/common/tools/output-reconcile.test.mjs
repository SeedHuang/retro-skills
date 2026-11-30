import test from 'node:test'
import assert from 'node:assert/strict'
import { reconcile } from './output-reconcile.mjs'

test('产物多一个或少一个都报 OUTPUT_MISMATCH', () => {
  assert.deepEqual(reconcile(['a'], ['a', 'b']), ['OUTPUT_MISMATCH:b'])
  assert.deepEqual(reconcile(['a', 'b'], ['a']), ['OUTPUT_MISMATCH:b'])
})

test('两侧一致 → 无 finding；两侧都空 → 无 finding（空集不算不一致）', () => {
  assert.deepEqual(reconcile(['a', 'b'], ['b', 'a']), [])
  assert.deepEqual(reconcile([], []), [])
})

test('多、少同时出现 → 每个不一致 id 各报一条，按 id 排序', () => {
  assert.deepEqual(reconcile(['a', 'b'], ['a', 'c']), ['OUTPUT_MISMATCH:b', 'OUTPUT_MISMATCH:c'])
})
