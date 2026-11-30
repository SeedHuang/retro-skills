import test from 'node:test'
import assert from 'node:assert/strict'
import { toScope } from './m6-scope.mjs'

test('scope 机械归类', () => {
  assert.deepEqual(toScope('global'), { kind: 'global' })
  assert.deepEqual(toScope('project:demo'), { kind: 'project', name: 'demo' })
  assert.deepEqual(toScope('skill:docs-placement'), { kind: 'skill', name: 'docs-placement' })
})

test('非法 scope 抛错', () => {
  assert.throws(() => toScope('skill:Bad_Name'), /非法 scope/)
})
