// spec §8.3 P1b + Task 11A：单一算子表 41 条（36 + 试点 5）字段齐备、枚举合法、判定面可判
import test from 'node:test'
import assert from 'node:assert/strict'
import { OPERATORS } from '../operators.ts'

const KINDS = ['judge', 'text']
const DOMAINS = ['scalar', 'array', 'record', 'command']
const CONTEXTS = ['value', 'record', 'flow']
const TEXT_REASONS = ['no-input', 'no-truth-source', 'noun-only', 'logic-carrier']

test('P1b：103 个算子字段齐备且枚举合法', () => {
  const all = Object.values(OPERATORS)
  assert.equal(all.length, 103)
  for (const o of all) {
    assert.ok(KINDS.includes(o.kind), o.id)
    assert.ok(DOMAINS.includes(o.domain), o.id)
    assert.ok(CONTEXTS.includes(o.context), o.id)
    assert.equal(typeof o.form, 'string', o.id)
    // S2：B 类降级后 judge 不再自带 render，句面由 `sayBy` 指向的出句算子承担（门 5 认两者之一）
    assert.ok(typeof o.render === 'function' || typeof o.sayBy === 'string', o.id)
    assert.ok(o.args && typeof o.args === 'object', o.id)
  }
})

test('P1a：每个算子要么有 judge，要么有合法 textReason', () => {
  for (const o of Object.values(OPERATORS)) {
    if (o.kind === 'judge') assert.equal(typeof o.judge, 'function', o.id)
    else assert.ok(TEXT_REASONS.includes(o.textReason!), o.id)
  }
})

