// 术语解释预算：单个名词解释不得超 100 字（rule 正文 500 字上限见 checks.mjs）
// 术语挂在义务上（assert[].gloss），文案由结构派生（renderGloss）；不另建同领域模型。
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { check, renderGloss, type CondNode, type Gloss, type Rule } from '../types/schema.ts'

// ── 类型面：直接用 `schema.ts` 的生产接口造夹具（同域一份类型） ──
type GlossInput = Gloss
type NodeView = CondNode
type RuleView = Rule

const model = (gloss?: GlossInput[]): RuleView => ({
  id: 'x',
  impl: 'script',
  title: 't',
  when: { field: 'a', op: 'eq', value: true, label: '触发' },
  assert: [{
    label: '数字取数命令',
    field: 'numbersCommand',
    op: 'nonEmpty',
    probe: { kind: 'manual' },
    unless: { field: 'hasNumbers', op: 'eq', value: false, label: '不含统计数字' },
    ...(gloss === undefined ? {} : { gloss }),
  }],
  residual: {},
  landing: { kind: 'artifact', target: '答案' },
})

const exempt = (examples: string[]): GlossInput[] => [{ term: '长义', kind: 'exempt', examples }]

const codes = (m: RuleView) => {
  const out: { code: string; message: string }[] = []
  check(m, 'x.json', out)
  return out.map((f) => f.code)
}

test('术语派生文案超 100 字 → DefinitionOverBudget', () => {
  assert.ok(codes(model(exempt(['字'.repeat(120)]))).includes('DefinitionOverBudget'))
})

test('术语派生文案恰好 100 字 → 不出预算错误', () => {
  assert.ok(!codes(model(exempt(['字'.repeat(97)]))).includes('DefinitionOverBudget'))
})

test('术语缺 kind / 未登记字段 → Schema', () => {
  assert.ok(codes(model([{ term: '空义' } as GlossInput])).includes('Schema'))
  assert.ok(codes(model([{ term: '空义', kind: 'exempt', examples: ['x'], field: 'nope' } as GlossInput])).includes('Schema'))
})

test('术语字段按 kind 收窄：exempt 带 accepts → Schema', () => {
  assert.ok(codes(model([{ term: '空义', kind: 'exempt', examples: ['x'], accepts: ['y'] } as GlossInput])).includes('Schema'))
})

test('exemptState 只能挂在查无记录义务上', () => {
  assert.ok(codes(model([{ term: '空义', kind: 'exemptState', state: '不适用', wrongClaim: '已满足' }])).includes('Schema'))
})

test('顶层 definitions 不再允许（不重复建同领域模型）', () => {
  assert.ok(codes({ ...model(), definitions: [] } as Rule).includes('UNKNOWN_KEY'))
})

test('inputSchema 是已登记键（入参类型声明）', () => {
  assert.ok(!codes({ ...model(), inputSchema: { a: 'string' } }).includes('UNKNOWN_KEY'))
})

test('术语文案由结构派生（scope 形态）', () => {
  const g = { term: '适用范围', kind: 'scope', accepts: ['仓库', '分支', '目录'], rejects: ['文件对象名', '命令或锚里的路径'] }
  assert.equal(renderGloss(g, 2), '写明仓库、分支或目录；文件对象名不算，命令或锚里的路径不算。')
})
