// 算子注册表：id 稳定、rule 侧判定与渲染可复算、agent 侧渲染吃 ctx
import test from 'node:test'
import assert from 'node:assert/strict'
import { RULE_OPS, AGENT_OPS } from '../operators.ts'

test('算子注册表导出稳定 id', () => {
  assert.ok(Object.keys(RULE_OPS).includes('eq'))
  assert.ok(Object.keys(AGENT_OPS).includes('fieldNonEmpty'))
})

test('rule 算子：P1b 删后 14 个全部在位，judge 语义可直取', () => {
  assert.equal(Object.keys(RULE_OPS).length, 14)
  assert.equal(RULE_OPS.eq.fn(0, { value: 0 }), true)
  assert.equal(RULE_OPS.eq.fn('0', { value: 0 }), false)
  assert.equal(RULE_OPS.gte.fn(3, { value: 3 }), true)
  assert.equal(RULE_OPS.notContains.fn('abc', { values: ['z'] }), true)
})

test('agent 算子：22 个全部在位，渲染吃 ctx 的 recLabel / fieldLabel', () => {
  assert.equal(Object.keys(AGENT_OPS).length, 22)
  const ctx = {
    fieldLabel: (_rec: string, f?: string) => f ?? '',
    recLabel: (id: string) => id,
    renderObs: () => 'X',
    vocab: (_t: string, k: string) => k,
  }
  assert.equal(AGENT_OPS.fieldEmpty({ op: 'fieldEmpty', ofRef: 'r', field: 'suggestion' }, ctx), 'suggestion为空')
  assert.equal(AGENT_OPS.lineExists({ op: 'lineExists', ofRef: 'allPass' }, ctx), '该行必须存在')
})
