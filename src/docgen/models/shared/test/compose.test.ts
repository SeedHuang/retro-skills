// spec §4.5 / §6.2：四个组合算子的真值聚合、否定文案与边界（B-1～B-4、B-11）
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { OPERATORS } from '../operators.ts'
import { visit } from '../walk.ts'

const ctx = (input: Record<string, unknown> = {}) => ({
  knownOp: (id: string) => !!OPERATORS[id],
  opSchema: (id: string) => OPERATORS[id]?.args,
  vocab: (_t: string, k: string) => k,
  refs: { vocabSet: new Set<string>(), record: new Set(['x', 'exceedAction', 'deliverableText']) },
  input,
  renderCtx: {
    recLabel: (id: string) => String(id ?? '记录'),
    fieldLabel: (_r: string, f?: string) => String(f ?? ''),
    vocab: (_t: string, k: string) => k,
  },
})

const demoA = {
  op: 'allOf',
  args: {
    of: [
      { op: 'countGte', args: { ofRef: 'record.exceedAction', value: 1 } },
      { op: 'not', args: { of: { op: 'lineExists', args: { ofRef: 'record.deliverableText' } } } },
    ],
  },
}
const judgeTree = (tree: unknown, input: Record<string, unknown>) => visit(tree as never, ctx(input), '$').verdict

test('空数组语义：oneOf=false / allOf=true / anyOf=false（B-1 / B-2）', () => {
  assert.equal((OPERATORS.oneOf.judge as never as (k: boolean[], a: unknown) => boolean)([], { of: [] }), false)
  assert.equal((OPERATORS.allOf.judge as never as (k: boolean[], a: unknown) => boolean)([], { of: [] }), true)
  assert.equal((OPERATORS.anyOf.judge as never as (k: boolean[], a: unknown) => boolean)([], { of: [] }), false)
})

test('组合算子 render 在空数组上返回空串（不产生幽灵连接词）', () => {
  assert.equal(visit({ op: 'oneOf', args: { of: [] } } as never, ctx(), '$').text, '')
  assert.equal(visit({ op: 'allOf', args: { of: [] } } as never, ctx(), '$').text, '')
})

test('子节点 verdict 为 undefined → JUDGE_MISSING，不按 false（B-4）', () => {
  const r = visit({ op: 'allOf', args: { of: [{ op: 'checklistTable', args: {} }] } } as never, ctx(), '$')
  assert.ok(r.findings.some((f) => f.startsWith('JUDGE_MISSING')), r.findings.join('|'))
  assert.equal(r.verdict, undefined)
})

test('not 的子算子无 renderNeg → NEG_UNSUPPORTED，且不出半句话（B-3）', () => {
  const r = visit({ op: 'not', args: { of: { op: 'countGte', args: { ofRef: 'record.x', value: 1 } } } } as never, ctx(), '$')
  assert.ok(r.findings.some((f) => f.startsWith('NEG_UNSUPPORTED')), r.findings.join('|'))
  assert.equal(r.text, '')
})

test('renderNeg 返回纯空白 → 视为缺失（B-11）', () => {
  const saved = OPERATORS.lineExists.renderNeg
  OPERATORS.lineExists.renderNeg = () => '   '
  try {
    const r = visit({ op: 'not', args: { of: { op: 'lineExists', args: { ofRef: 'record.x' } } } } as never, ctx(), '$')
    assert.ok(r.findings.some((f) => f.startsWith('NEG_UNSUPPORTED')), r.findings.join('|'))
    assert.equal(r.text, '')
  } finally {
    OPERATORS.lineExists.renderNeg = saved
  }
})

test('Demo A：无声明行 → true；有声明行 → false', () => {
  assert.equal(judgeTree(demoA, { exceedAction: [1, 2], deliverableText: '' }), true)
  assert.equal(judgeTree(demoA, { exceedAction: [1, 2], deliverableText: '已登记整改项' }), false)
})

test('Demo A 的文本：肯定句与否定句由算子自己给，组合层只出连接词', () => {
  const r = visit(demoA as never, ctx({ exceedAction: [1, 2], deliverableText: '' }), '$')
  assert.deepEqual(r.findings, [])
  assert.match(r.text, /且/)
  assert.equal(r.text.includes('不'), false)
})

test('not 源码内无字面量「不」（R3 / S-02）', () => {
  assert.equal(String(OPERATORS.not.render).includes('不'), false)
})

test('组合算子中文词与 vocab 中文值交集 = 0（S-02）', () => {
  const shared = JSON.parse(readFileSync('data/docgen/models/agents/jsons/_shared.json', 'utf8'))
  const vocabZh = new Set<string>(Object.values(shared.vocab ?? {})
    .flatMap((t) => Object.values(t as Record<string, string>).map(String)))
  const comboZh = ['allOf', 'anyOf', 'oneOf', 'not']
    .flatMap((id) => (String(OPERATORS[id].render).match(/[\u4e00-\u9fa5]+/g) ?? []))
  assert.deepEqual(comboZh.filter((w) => vocabZh.has(w)), [])
})

test('嵌套：oneOf 内嵌 not 与 allOf，真值按聚合语义逐层算', () => {
  const tree = {
    op: 'oneOf',
    args: {
      of: [
        { op: 'not', args: { of: { op: 'lineExists', args: { ofRef: 'record.deliverableText' } } } },
        { op: 'allOf', args: { of: [{ op: 'countGte', args: { ofRef: 'record.exceedAction', value: 3 } }] } },
      ],
    },
  }
  // 无声明行 → not=true；exceedAction 长度 2 < 3 → allOf=false；恰好一条成立
  assert.equal(judgeTree(tree, { exceedAction: [1, 2], deliverableText: '' }), true)
  assert.equal(judgeTree(tree, { exceedAction: [1, 2, 3], deliverableText: '' }), false)
})
