// spec §8.2 J1 夹具：每个 agent 判定算子一正一反（judge 恒 false / 恒 true 都过不了）
import test from 'node:test'
import assert from 'node:assert/strict'
import { AGENT_OPS, type InputRecord, type OpArg, type ValueBase } from '../operators.ts'

interface Case { v: ValueBase | undefined; args: OpArg; input?: InputRecord }

const CASES: Record<string, { bad: Case; good: Case }> = {
  fieldNonEmpty: { bad: { v: '', args: {} }, good: { v: 'x', args: {} } },
  fieldEmpty: { bad: { v: 'x', args: {} }, good: { v: '', args: {} } },
  fieldEnumIn: { bad: { v: 'z', args: { values: ['a'] } }, good: { v: 'a', args: { values: ['a'] } } },
  fieldsEq: {
    bad: { v: undefined, args: { of: 'record.r', left: 'a', right: 'b' }, input: { r: { a: 1, b: 2 } } },
    good: { v: undefined, args: { of: 'record.r', left: 'a', right: 'b' }, input: { r: { a: 1, b: 1 } } },
  },
  eachCarries: { bad: { v: [{}], args: { values: ['x'] } }, good: { v: [{ x: 1 }], args: { values: ['x'] } } },
  allExist: { bad: { v: ['ghost'], args: {} }, good: { v: ['a'], args: {}, input: { a: 1 } } },
  coversAll: { bad: { v: ['a'], args: { values: ['a', 'b'] } }, good: { v: ['a', 'b'], args: { values: ['a'] } } },
  setSubset: { bad: { v: ['z'], args: { values: ['a'] } }, good: { v: ['a'], args: { values: ['a'] } } },
  lineExists: { bad: { v: '', args: {} }, good: { v: 'line', args: {} } },
  lineAbsent: { bad: { v: 'line', args: {} }, good: { v: '', args: {} } },
  quoteInLine: { bad: { v: { quote: 'q', line: 0 }, args: {} }, good: { v: { quote: 'q', line: 3 }, args: {} } },
  countGte: { bad: { v: [1], args: { value: 2 } }, good: { v: [1, 2], args: { value: 2 } } },
  distinctGte: { bad: { v: [{ x: 1 }, { x: 1 }], args: { value: 2, by: 'x' } }, good: { v: [{ x: 1 }, { x: 2 }], args: { value: 2, by: 'x' } } },
  whenEq: { bad: { v: 'other', args: { value: 'want' } }, good: { v: 'want', args: { value: 'want' } } },
  whenEmpty: { bad: { v: 'x', args: {} }, good: { v: '', args: {} } },
  eachHas: { bad: { v: ['nope'], args: { pattern: '^ok$' } }, good: { v: ['ok'], args: { pattern: '^ok$' } } },
  fieldMissing: { bad: { v: 'present', args: {} }, good: { v: undefined, args: {} } },
  fieldNeq: {
    bad: { v: undefined, args: { of: 'record.r', left: 'a', right: 'b' }, input: { r: { a: 1, b: 1 } } },
    good: { v: undefined, args: { of: 'record.r', left: 'a', right: 'b' }, input: { r: { a: 1, b: 2 } } },
  },
  fieldTrue: { bad: { v: false, args: {} }, good: { v: true, args: {} } },
  fieldNotIn: { bad: { v: 'a', args: { values: ['a'] } }, good: { v: 'b', args: { values: ['a'] } } },
  textMatches: { bad: { v: '没有结论词', args: {} }, good: { v: '结论：通过', args: {} } },
  refExists: { bad: { v: '', args: {} }, good: { v: 'a', args: {} } },
}

test('22 个 agent 算子都有判定或合法 textReason（数量与 Task 4 一致）', () => {
  assert.equal(Object.keys(AGENT_OPS).length, 22)
  for (const [id, o] of Object.entries(AGENT_OPS)) {
    if (o.kind === 'judge') assert.equal(typeof o.judge, 'function', id)
    else assert.ok(o.textReason, id)
  }
})

test('每个判定算子：负例 false、正例 true', () => {
  for (const [id, { bad, good }] of Object.entries(CASES)) {
    const o = AGENT_OPS[id]
    assert.equal(o.kind, 'judge', id)
    assert.equal(o.judge!(bad.v as ValueBase, bad.args, bad.input ?? {}), false, `${id} 负例`)
    assert.equal(o.judge!(good.v as ValueBase, good.args, good.input ?? {}), true, `${id} 正例`)
  }
})
