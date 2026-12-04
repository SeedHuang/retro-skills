// P3 试点算子（spec §7.3 / Task 11A）：3 条 text + 2 条 judge，登记后正交门仍绿
import test from 'node:test'
import assert from 'node:assert/strict'
import { OPERATORS, assertOrthogonal } from '../operators.ts'
import { fingerprintOf } from '../operator-cases.ts'

const CASES = Object.fromEntries(
  Object.values(OPERATORS).filter((o) => o.equivalentTo)
    .map((o) => [o.equivalentTo!.cases, { fingerprint: fingerprintOf([]), cases: [] }]),
)

test('试点算子 5 条已登记且不破坏正交', () => {
  for (const id of ['timingPhrase', 'dispatch', 'dispatchReview', 'workKind', 'reviewKind']) {
    assert.ok(OPERATORS[id], id)
  }
  assert.equal(Object.keys(OPERATORS).length, 102)
  assert.deepEqual(assertOrthogonal(OPERATORS, CASES), [])
})

test('席描述段算子已登记（P4 收尾段）', () => {
  for (const id of ['triggerPhrases', 'respondentBrief', 'readingBrief', 'occasionBrief', 'sdetBrief']) {
    assert.ok(OPERATORS[id], id)
    assert.equal(OPERATORS[id].kind, 'text')
    assert.ok(OPERATORS[id].textReason, id)
  }
})

test('frontmatter 段取值算子已登记（P4 第一段）', () => {
  for (const id of ['fieldValue', 'seatDescription', 'toolsList']) {
    assert.ok(OPERATORS[id], id)
    assert.equal(OPERATORS[id].kind, 'text')
  }
})

test('表格段算子已登记（P4 第二段）', () => {
  assert.ok(OPERATORS.checklistTable)
  assert.equal(OPERATORS.checklistTable.kind, 'text')
})

test('列表类段算子已登记（P4 第三段）', () => {
  for (const id of ['neverItems', 'outputsItems', 'outputFormatBody']) {
    assert.ok(OPERATORS[id], id)
    assert.equal(OPERATORS[id].kind, 'text')
  }
})

test('escalation 段算子已登记（P4 第四段）', () => {
  for (const id of ['escalationSteps', 'escalationAftermath']) {
    assert.ok(OPERATORS[id], id)
    assert.equal(OPERATORS[id].kind, 'text')
  }
})

test('rule 卡面算子已登记（P4 rule 段）', () => {
  for (const id of ['ruleTitle', 'ruleTriggerLine', 'ruleObligationsBlock', 'ruleGlossBlock', 'ruleMetaBlock']) {
    assert.ok(OPERATORS[id], id)
    assert.equal(OPERATORS[id].kind, 'text')
  }
})

test('text 三条有枚举理由；judge 两条可判且判定体不同', () => {
  for (const id of ['timingPhrase', 'dispatch', 'dispatchReview']) {
    assert.equal(OPERATORS[id].kind, 'text')
    assert.ok(OPERATORS[id].textReason, id)
  }
  assert.equal(OPERATORS.workKind.judge!('code-edit', { value: 'code-edit' }), true)
  assert.equal(OPERATORS.reviewKind.judge!('readonly', {}), true)
  assert.equal(OPERATORS.reviewKind.judge!('executable', {}), false)
})

