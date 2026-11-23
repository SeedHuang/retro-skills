// intake 内核：单条/批量归一、白名单拆分、渲染
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { IntakeError, coerceScalar, normalizeEnvelope, pickKnown, renderKeyValue } from './intake.mjs'

test('normalizeEnvelope：单条包成一项；items 数组原样；空 items 报错', () => {
  assert.deepEqual(normalizeEnvelope({ a: 1 }), [{ a: 1 }])
  assert.deepEqual(normalizeEnvelope({ items: [{ a: 1 }, { a: 2 }] }), [{ a: 1 }, { a: 2 }])
  assert.throws(() => normalizeEnvelope({ items: [] }), (e) => e instanceof IntakeError && e.exitCode === 2)
})

test('pickKnown：按白名单拆 known / unknown', () => {
  const { known, unknown } = pickKnown({ a: 1, b: 2, c: 3 }, ['a', 'c'])
  assert.deepEqual(known, { a: 1, c: 3 })
  assert.deepEqual(unknown, ['b'])
  assert.throws(() => pickKnown([], ['a']), IntakeError)
})

test('coerceScalar / renderKeyValue：标量归一与固定排版', () => {
  assert.equal(coerceScalar(null, 'x'), '')
  assert.equal(coerceScalar(false, 'x'), 'false')
  assert.throws(() => coerceScalar('a\nb', 'x'), IntakeError)
  assert.equal(renderKeyValue(['header'], { a: true, b: 'v' }), 'header\na: true\nb: v\n')
})
