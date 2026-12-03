import { test } from 'node:test'
import assert from 'node:assert/strict'
import { renderClause, validateClause, type Clause } from '../clause.ts'

test('连接词渲染固定', () => {
  assert.equal(renderClause({ kind: 'clause', subject: '甲', connector: 'because', object: '乙' }), '甲，因为乙')
  assert.equal(renderClause({ kind: 'clause', subject: '甲', connector: 'if', object: '乙' }), '如果甲，乙')
})

test('无宾语时不带连接词', () => {
  assert.equal(renderClause({ kind: 'clause', subject: '甲', connector: 'because' }), '甲')
})

test('未知连接词与自由字符串都红', () => {
  assert.deepEqual(
    validateClause({ kind: 'clause', subject: '甲', connector: 'ghost' as string as Clause['connector'] }, '$.c'),
    ['UNKNOWN_NODE:$.c:connector:ghost'],
  )
  assert.deepEqual(
    validateClause({ kind: 'clause', subject: '这是一句完整的话。', connector: 'and' }, '$.c'),
    ['PROSE_VALUE:$.c.subject'],
  )
})

test('合法 clause 无错误', () => {
  assert.deepEqual(validateClause({ kind: 'clause', subject: '甲', connector: 'and', object: '乙' }, '$.c'), [])
})

test('节点未知键被报出', () => {
  assert.deepEqual(
    validateClause({ kind: 'clause', subject: { op: 'eq', bogus: 1 } as never, connector: 'and' }, '$.c'),
    ['UNKNOWN_NODE:$.c.subject.bogus'],
  )
})
