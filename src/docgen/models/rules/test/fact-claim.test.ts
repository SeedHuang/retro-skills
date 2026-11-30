// 作答事实字段（claimSubject）：只许落在 assert 顶层或 allOf 链上；期望值与例外必须进规则正文
// 抽取器（rule-exec 的 claimRuleLeaves）按合取语义单取该叶子交给 fact-check，位置放错会与模型判据两张皮
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { check, renderObligation } from '../types/schema.ts'

// ── 类型面：只描述条件节点 / 规则的最小面（`schema.ts` 的同域视图），造数与断言一字不动 ──
/** 条件节点视图：`op` + 各算子参数同住一型 */
interface NodeView {
  [key: string]: unknown
  name?: string
  label?: string
  field?: string
  op?: string
  value?: unknown
  allOf?: NodeView[]
  anyOf?: NodeView[]
  oneOf?: NodeView[]
  not?: NodeView
  unless?: NodeView
  probe?: { [key: string]: unknown; kind: string }
}

/** 规则视图：本文件只造一条事实字段探针规则 */
interface RuleView {
  [key: string]: unknown
  id: string
  impl: string
  type: string
  scope: { kind: 'global' } | { kind: 'project' | 'skill'; name: string }
  title: string
  when: NodeView
  assert: NodeView[]
  residual: { [key: string]: unknown; who: string; sample: number; fields: string[]; objective: { kind: 'manual' | 'command' | 'file'; target: string } }
  landing: { kind: 'artifact' | 'file' | 'ledger' | 'command' | 'section'; target: string }
}

const claim = (over: NodeView = {}): NodeView => ({ name: '拒绝类主体取条件短语', field: 'claimSubject', op: 'eq', value: '未授权不查', ...over })

const ruleOf = (assertNode: NodeView): RuleView => ({
  id: 'fact-claim',
  impl: 'script',
  type: '持续适用',
  scope: { kind: 'global' },
  title: '事实字段探针',
  when: { field: 'go', op: 'eq', value: true, label: '触发' },
  assert: [assertNode],
  residual: { who: 'reviewer-audit', sample: 1, fields: [], objective: { kind: 'manual', target: 'reviewer-audit' } },
  landing: { kind: 'artifact', target: '答案' },
})

const findings = (assertNode: NodeView) => {
  const out: { code: string; message: string }[] = []
  check(ruleOf(assertNode), 'fact-claim.json', out)
  return out
}
const codes = (assertNode: NodeView) => findings(assertNode).map((f) => f.code)

test('位置：assert 顶层与 allOf 链允许；not / anyOf / oneOf / when / unless 报 FactClaimPlacement', () => {
  assert.ok(!codes(claim()).includes('FactClaimPlacement'))
  assert.ok(!codes({ label: '事实为真', allOf: [claim()], probe: { kind: 'manual' } }).includes('FactClaimPlacement'))

  assert.ok(codes({ label: '事实为真', not: claim(), probe: { kind: 'manual' } }).includes('FactClaimPlacement'))
  assert.ok(codes({ label: '事实为真', anyOf: [claim(), { field: 'x', op: 'eq', value: true }], probe: { kind: 'manual' } }).includes('FactClaimPlacement'))
  assert.ok(codes({ label: '事实为真', oneOf: [claim(), { field: 'x', op: 'eq', value: true }], probe: { kind: 'manual' } }).includes('FactClaimPlacement'))
  assert.ok(codes({ label: '事实为真', ...claim(), probe: { kind: 'manual' }, unless: claim() }).includes('FactClaimPlacement'))

  const whenClaim = { ...ruleOf(claim()), when: claim() }
  const out: { code: string; message: string }[] = []
  check(whenClaim, 'fact-claim.json', out)
  assert.ok(out.map((f) => f.code).includes('FactClaimPlacement'))
})

test('算子与期望值：数值算子报 FactClaimOp；eq 缺 value 报 FactClaimValue', () => {
  assert.ok(codes(claim({ op: 'gt', value: 1 })).includes('FactClaimOp'))
  assert.ok(codes(claim({ op: 'countLte', value: 1 })).includes('FactClaimOp'))
  const noValue = claim()
  delete noValue.value
  assert.ok(codes(noValue).includes('FactClaimValue'))
})

test('渲染：期望值与嵌套例外都要进义务正文', () => {
  const text = renderObligation({
    label: '事实为真',
    allOf: [claim({ unless: { field: 'userAskedNotToLook', op: 'eq', value: false, label: '未被要求不查' } })],
    probe: { kind: 'manual' },
  }, 0)
  assert.match(text, /拒绝类主体取条件短语/)
  assert.match(text, /必须等于 "未授权不查"/)
  assert.match(text, /例外：未被要求不查/)
})
