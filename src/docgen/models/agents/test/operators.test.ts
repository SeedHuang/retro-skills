// agent 未知算子：判据结构里的每个 observable / slot / guard 都要在注册表里
import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { assertKnownOps } from '../verify/operators.ts'

test('agent 未知算子被报出（码 + 路径 + 算子）', () => {
  const errs = assertKnownOps({ checkCriteria: { c: { observable: [{ op: 'notAnOp', of: 'record.r' }] } } })
  assert.deepEqual(errs, ['UNKNOWN_OPERATOR:checkCriteria.c.observable[0]:notAnOp'])
})

test('agent 已注册算子不报；predicates.slots 与 guard 同样覆盖', () => {
  assert.deepEqual(assertKnownOps({ checkCriteria: { c: { observable: [{ op: 'fieldNonEmpty', of: 'record.r' }] } } }), [])
  assert.deepEqual(
    assertKnownOps({ predicates: { p: { slots: [{ op: 'ghostSlot', of: 'record.r' }], guard: { op: 'ghostGuard', of: 'record.r' } } } }),
    ['UNKNOWN_OPERATOR:predicates.p.slots[0]:ghostSlot', 'UNKNOWN_OPERATOR:predicates.p.guard:ghostGuard'],
  )
})

test('outputFormat.checks 的 observable 也纳入登记检查', () => {
  assert.deepEqual(
    assertKnownOps({ outputFormat: { checks: [{ observable: { op: 'ghostOut', of: 'record.r' } }] } }),
    ['UNKNOWN_OPERATOR:outputFormat.checks[0].observable:ghostOut'],
  )
})

test('checkCriteria 内的 opNode 被递归校验', () => {
  const m = { checkCriteria: { k: { observable: [{ op: 'allOf', args: { of: [{ op: 'ghost' }] } }] } } }
  assert.ok(assertKnownOps(m).some((f) => f.startsWith('UNKNOWN_OPERATOR')), assertKnownOps(m).join('|'))
})

test('新增一处可放算子的位置无需改代码即被扫到', () => {
  const m = { sections: { never: [{ op: 'allOf', args: { of: [{ op: 'ghost' }] } }] } }
  assert.ok(assertKnownOps(m).some((f) => f.startsWith('UNKNOWN_OPERATOR')), assertKnownOps(m).join('|'))
})

test('现行 18 席数据 findings 为空（适配器与递归校验同口径）', () => {
  for (const id of readdirSync('data/docgen/models/agents/jsons')) {
    const p = join('data/docgen/models/agents/jsons', id, 'index.json')
    if (!existsSync(p)) continue
    const m = JSON.parse(readFileSync(p, 'utf8'))
    assert.deepEqual(assertKnownOps(m), [], id)
  }
})
