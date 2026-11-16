// 定义段预算：单个名词解释不得超 100 字（rule 正文 500 字上限见 checks.mjs）
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { check } from '../types/schema.mjs'

const model = (meaning) => ({
  id: 'x',
  impl: 'script',
  title: 't',
  when: { field: 'a', op: 'eq', value: true, label: '触发' },
  assert: [],
  residual: {},
  landing: '答案',
  definitions: [{ term: '长义', meaning }],
})

const codes = (m) => {
  const out = []
  check(m, 'x.json', out)
  return out.map((f) => f.code)
}

test('定义单项 > 100 字 → DefinitionOverBudget', () => {
  assert.ok(codes(model('字'.repeat(120))).includes('DefinitionOverBudget'))
})

test('定义单项 ≤ 100 字 → 不出预算错误', () => {
  assert.ok(!codes(model('字'.repeat(100))).includes('DefinitionOverBudget'))
})

test('定义缺 meaning → Schema', () => {
  assert.ok(codes({ ...model('x'), definitions: [{ term: '空义' }] }).includes('Schema'))
})
