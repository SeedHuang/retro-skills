import test from 'node:test'
import assert from 'node:assert/strict'
import { assertKnownModel } from '../../../registry/model-check.ts'
import { kind as agentKind } from '../kind.ts'
import { kind as ruleKind } from '../../rules/kind.ts'

test('未知类型、节点、布局都被报出', () => {
  assert.ok(assertKnownModel(agentKind, { modelType: 'Bogus' }).some((e) => e.startsWith('UNKNOWN_TYPE:Bogus')))
  assert.ok(assertKnownModel(ruleKind, { when: { nope: [] } }).some((e) => e.startsWith('UNKNOWN_NODE:')))
})

test('已登记的类型与节点不误报', () => {
  assert.deepEqual(assertKnownModel(agentKind, { modelType: 'ReviewerModel' }), [])
  assert.deepEqual(assertKnownModel(ruleKind, { when: { field: 'x', op: 'nonEmpty' }, assert: [{ allOf: [{ field: 'y', op: 'empty' }], label: '空' }] }), [])
})

test('布局指向未注册段 → MissingComponentData', () => {
  const stub = { name: 'stub', types: [{ typeName: 'T' }], sections: { body: () => [] }, layout: () => ['body', 'ghost'] }
  assert.ok(assertKnownModel(stub, { modelType: 'T' }).some((e) => e.startsWith('MissingComponentData:ghost')))
  assert.deepEqual(assertKnownModel(stub, {}), [])
})

// 路径带下标的形态：嵌套组合里也要点名具体位置，否则修的人找不到
test('嵌套组合的未知节点给出带下标的路径', () => {
  const errs = assertKnownModel(ruleKind, { assert: [{ allOf: [{ field: 'x', op: 'empty' }, { nope: 1 }] }] })
  assert.ok(errs.some((e) => e.startsWith('UNKNOWN_NODE:assert[0].allOf[1].nope')), errs.join('; '))
})
