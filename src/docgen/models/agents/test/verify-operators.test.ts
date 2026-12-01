// 算子扫描面（spec §5.2）：位置白名单已删，凡节点形态的算子都按 schema 递归校验
import test from 'node:test'
import assert from 'node:assert/strict'
import { assertKnownOps } from '../verify/operators.ts'

test('records[*].shape[*].when 也被扫', () => {
  const f = assertKnownOps({ records: { a: { shape: [{ when: { op: 'ghostOp' } }] } } })
  assert.ok(f.some((x) => x.startsWith('UNKNOWN_OPERATOR:') && x.includes('shape') && x.endsWith(':ghostOp')), f.join(';'))
})

test('records[*].verify 也被扫', () => {
  const f = assertKnownOps({ records: { a: { verify: { op: 'ghostOp' } } } })
  assert.ok(f.some((x) => x.endsWith('records.a.verify:ghostOp')), f.join(';'))
})

test('白名单删除后：任意新位置出现未登记算子即报（无需改代码）', () => {
  assert.match(assertKnownOps({ someNewPath: { op: 'ghostOp' } })[0], /^UNKNOWN_OPERATOR:someNewPath:ghostOp$/)
  assert.match(assertKnownOps({ sections: { x: [{ op: 'ghostOp' }] } })[0], /^UNKNOWN_OPERATOR:sections\.x\[0\]:ghostOp$/)
})

test('rule 侧顶层 when / assert 不重复判（由 rules/types/schema.ts 管）', () => {
  assert.deepEqual(assertKnownOps({ when: { op: 'ghostOp' }, assert: [{ op: 'ghostOp' }] }), [])
})

test('节点形态的 args 按 schema 校验；旧平铺形态只判登记', () => {
  const node = assertKnownOps({ sections: { s: [{ op: 'allOf', args: { of: [] }, extra: 1 }] } })
  assert.ok(node.some((x) => x.startsWith('BAD_OP_NODE:')), node.join(';'))
  assert.deepEqual(assertKnownOps({ checkCriteria: { c: { observable: [{ op: 'countGte', of: 'record.r', value: 1 }] } } }), [])
})
