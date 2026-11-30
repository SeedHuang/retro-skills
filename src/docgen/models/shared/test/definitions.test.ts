// 定义四条门：悬空 / 孤儿 / 重复 / 过期
import test from 'node:test'
import assert from 'node:assert/strict'
import { validateDefinitions, fingerprint } from '../definitions.ts'

test('定义四条门：悬空 / 孤儿 / 重复', () => {
  const defs = [{ id: 'common.a', term: '甲', body: [] }]
  assert.ok(validateDefinitions(defs, ['common.b']).some((e) => e.startsWith('DEF_DANGLING:common.b')))
  assert.ok(validateDefinitions(defs, []).some((e) => e.startsWith('DEF_ORPHAN:common.a')))
  assert.ok(validateDefinitions([...defs, defs[0]], []).some((e) => e.startsWith('DEF_DUPLICATE:common.a')))
})

test('定义四条门：指纹不符 → DEF_INDEX_STALE；相符 → 过', () => {
  const defs = [{ id: 'common.a', term: '甲', body: [{ kind: 'para', text: 'x' }] }]
  const fp = fingerprint(defs[0].body)
  assert.deepEqual(validateDefinitions(defs, ['common.a'], { 'common.a': fp }), [])
  assert.ok(
    validateDefinitions(defs, ['common.a'], { 'common.a': 'deadbeef' }).some((e) => e.startsWith('DEF_INDEX_STALE:common.a')),
  )
})

test('定义四条门：全过时返回空数组', () => {
  const defs = [{ id: 'rule.x', term: '乙', body: [] }]
  assert.deepEqual(validateDefinitions(defs, ['rule.x']), [])
})
