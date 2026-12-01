// spec §8.3 P1b：单一算子表 36 条（14 rule + 22 agent）字段齐备、枚举合法、判定面可判
import test from 'node:test'
import assert from 'node:assert/strict'
import { RULE_OPS, AGENT_OPS } from '../operators.ts'

const KINDS = ['judge', 'text']
const DOMAINS = ['scalar', 'array', 'record', 'command']
const CONTEXTS = ['value', 'record', 'flow']
const TEXT_REASONS = ['no-input', 'no-truth-source', 'formatting-only']

test('P1b：36 个算子（14 + 22）字段齐备且枚举合法', () => {
  const all = [...Object.values(RULE_OPS), ...Object.values(AGENT_OPS)]
  assert.equal(all.length, 36)
  for (const o of all) {
    assert.ok(KINDS.includes(o.kind), o.id)
    assert.ok(DOMAINS.includes(o.domain), o.id)
    assert.ok(CONTEXTS.includes(o.context), o.id)
    assert.equal(typeof o.form, 'string', o.id)
    assert.equal(typeof o.render, 'function', o.id)
    assert.ok(o.args && typeof o.args === 'object', o.id)
  }
})

test('P1a：每个算子要么有 judge，要么有合法 textReason', () => {
  for (const o of [...Object.values(RULE_OPS), ...Object.values(AGENT_OPS)]) {
    if (o.kind === 'judge') assert.equal(typeof o.judge, 'function', o.id)
    else assert.ok(TEXT_REASONS.includes(o.textReason!), o.id)
  }
})
