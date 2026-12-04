// 正交门（spec §8.3）：单一算子表 + 8 条判据 + 观测位只许 judge
import test from 'node:test'
import assert from 'node:assert/strict'
import { OPERATORS, RULE_OPS, AGENT_OPS, assertOrthogonal, assertObsOnlyJudge, type OpEntry, type OpSpec, type TextOpSpec } from '../operators.ts'
import { fingerprintOf } from '../operator-cases.ts'

// 证据表：为每个声明 equivalentTo 的算子造一条「指纹自洽」的空案例集
// （真实案例由 operator-cases.json 提供；本单测只验门逻辑）
const CASES = Object.fromEntries(
  Object.values(OPERATORS)
    .filter((o) => o.equivalentTo)
    .map((o) => [o.equivalentTo!.cases, { fingerprint: fingerprintOf([]), cases: [] }]),
)

test('合并后 101 条（36 + 试点 5 + 段级 13 + 席描述 5 + 组合 4 + 段级 1 + 权限 3 + 禁止 1 + 一定会 3 + 越界/规则 3 + 时序 1 + 职责 1 + 出句 8 + 政策句 6 + 段句式 2 + 职责/冲突 5 + 一定会 4），派生视图是同引用子集', () => {
  assert.equal(Object.keys(OPERATORS).length, 101)
  assert.equal(Object.keys(RULE_OPS).length, 14)
  // agent 视图只含可渲染的 22 条；`eq`（family: 'both'）留在 rule 视图，agent 校验走 `OPERATORS`
  assert.equal(Object.keys(AGENT_OPS).length, 22)
  for (const k of Object.keys(RULE_OPS)) assert.equal(RULE_OPS[k], OPERATORS[k], k)
  for (const k of Object.keys(AGENT_OPS)) assert.equal(AGENT_OPS[k], OPERATORS[k], k)
})

test('无重复：三维、实现指纹、等价证据', () => {
  assert.deepEqual(assertOrthogonal(OPERATORS, CASES), [])
})

test('注入同三维算子 → OP_DUPLICATE', () => {
  const bad = { ...OPERATORS, gte2: { ...OPERATORS.gte, id: 'gte2' } } as Record<string, OpEntry>
  assert.ok(assertOrthogonal(bad, CASES).some((x) => x.startsWith('OP_DUPLICATE:')))
})

test('注入同实现指纹算子 → OP_DUPLICATE', () => {
  const clone = { ...OPERATORS, gteDup: { ...OPERATORS.gte, id: 'gteDup', form: 'other' } } as Record<string, OpEntry>
  assert.ok(assertOrthogonal(clone, CASES).some((x) => x.startsWith('OP_DUPLICATE:')))
})

test('text 必须有枚举理由；form→render 一对一（判据 7）', () => {
  const textOp: TextOpSpec = { id: 't2', kind: 'text', domain: 'scalar', form: 't2', context: 'value', args: {}, family: 'rule', group: 'render', render: () => 'x' }
  const badText: Record<string, OpEntry> = { ...OPERATORS, t2: textOp }
  assert.ok(assertOrthogonal(badText, CASES).some((x) => x.startsWith('BAD_ARG:t2.textReason')))
  // 同 form 同 render → 重复
  const dup = { ...OPERATORS, eq2: { ...OPERATORS.eq, id: 'eq2' } } as Record<string, OpEntry>
  assert.ok(assertOrthogonal(dup, CASES).some((x) => x.startsWith('OP_DUPLICATE:')))
  // 同 form 但 render 不同 → 登记错误（不是重复）
  const eqSpec = OPERATORS.eq as OpSpec
  const badForm: Record<string, OpEntry> = {
    ...OPERATORS,
    eq3: { ...eqSpec, id: 'eq3', domain: 'record', render: () => 'x' },
  }
  assert.ok(assertOrthogonal(badForm, CASES).some((x) => x.startsWith('BAD_ARG:eq3.form')))
})

test('observable 位置只许 judge（判据 8）', () => {
  const textOp: TextOpSpec = { id: 'timingPhrase', kind: 'text', domain: 'scalar', form: 'timingPhrase', context: 'value', args: {}, family: 'rule', group: 'render', render: () => 'x' }
  const ops: Record<string, OpEntry> = { ...OPERATORS, timingPhrase: textOp }
  const model = { checkCriteria: { a: { observable: [{ op: 'timingPhrase' }] } } }
  assert.match(assertObsOnlyJudge(model, ops)[0], /^BAD_ARG:checkCriteria\.a\.observable\[0\]:text-op/)
})

