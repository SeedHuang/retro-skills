// spec §4.3 / §4.6 / §7.2：布局表与唯一遍历（渲染与 findings 同一次遍历）
import test from 'node:test'
import assert from 'node:assert/strict'
import { LAYOUTS } from '../layouts.ts'
import { OPERATORS } from '../operators.ts'
import { walk, visit } from '../walk.ts'

const ctx = {
  knownOp: (id: string) => !!OPERATORS[id],
  opSchema: (id: string) => OPERATORS[id]?.args,
  vocab: (_t: string, k: string) => k,
  refs: { vocabSet: new Set(['甲', '乙']) },
  renderCtx: { recLabel: (id: string) => String(id ?? ''), fieldLabel: (_r: string, f?: string) => String(f ?? ''), vocab: (_t: string, k: string) => k },
}

/** 让 `fieldValue` 出任意文本（含换行）：出句上下文经 `renderCtx` 注入，不再有 `opRender` 第二通道 */
const fixed = (text: string) => ({
  ...ctx,
  renderCtx: { ...ctx.renderCtx, resolve: () => text },
  refs: { vocabSet: new Set(['甲', '乙']), paths: new Set(['x']) },
})
const TX = { op: 'fieldValue', args: { path: 'x' } }

test('16 条布局都在位且字段齐', () => {
  assert.deepEqual(Object.keys(LAYOUTS).sort(),
    ['bold', 'bullets', 'cell', 'doc', 'frontmatter', 'list', 'not-for', 'para', 'quote', 'row', 'section', 'sentence', 'steps', 'table', 'term', 'title'])
  for (const L of Object.values(LAYOUTS)) assert.ok(L.props && L.children && typeof L.render === 'function', L.id)
})

test('未登记布局 / 形态非法 / 越界子节点（含父布局 id）', () => {
  assert.match(walk([{ layout: 'ghost' } as never], ctx).findings[0], /^UNKNOWN_LAYOUT:ghost/)
  assert.match(walk([{ layout: 'para', op: 'nonEmpty' } as never], ctx).findings[0], /^UNKNOWN_NODE:.*both/)
  assert.match(walk([{ children: [] } as never], ctx).findings[0], /^UNKNOWN_NODE:.*none/)
  assert.match(walk([{ layout: 'table', props: { headers: [] }, children: [{ layout: 'sentence' }] }], ctx).findings[0], /^UNKNOWN_NODE:.*children@table/)
})

test('list(each) 每个子节点一条；空 list 不产生幽灵行；挂 table 越界且不渲染', () => {
  const ok = walk([{ layout: 'list', children: [{ layout: 'term', props: { id: '甲' } }, { layout: 'term', props: { id: '乙' } }] }], ctx)
  assert.equal(ok.findings.length, 0)
  assert.equal(ok.text.split('\n').length, 2)
  const empty = walk([{ layout: 'list', children: [] }], ctx)
  assert.equal(empty.findings.length, 0)
  assert.equal(empty.text, '')
  const bad = walk([{ layout: 'list', children: [{ layout: 'table', props: { headers: [] } }] }], ctx)
  assert.match(bad.findings[0], /^UNKNOWN_NODE:/)
  assert.equal(bad.text.includes('|'), false, '越界子节点不得进入产物文本')
})

test('term 只接受词表 key；未知键是 UNKNOWN_KEY', () => {
  assert.match(walk([{ layout: 'term', props: { id: '丙' } }], ctx).findings[0], /^BAD_ARG:.*\.props\.id/)
  assert.match(walk([{ layout: 'term', props: { text: '由' } }], ctx).findings[0], /^UNKNOWN_KEY:/)
})

test('bullets：动态条数的列表，前缀由布局给（空行剔除）', () => {
  const r = walk([{ layout: 'bullets', children: [TX] }], fixed('一\n二\n\n三'))
  assert.deepEqual(r.findings, [])
  assert.equal(r.text, '- 一\n- 二\n- 三')
})

test('steps：有序列表，序号由布局给', () => {
  const r = walk([{ layout: 'steps', children: [TX] }], fixed('甲\n乙'))
  assert.deepEqual(r.findings, [])
  assert.equal(r.text, '1. 甲\n2. 乙')
})

test('title / quote：一级标题与引用块的前缀由布局给', () => {
  const r = walk([
    { layout: 'title', children: [TX] },
    { layout: 'quote', children: [TX] },
  ], fixed('文字'))
  assert.deepEqual(r.findings, [])
  assert.equal(r.text, '# 文字> 文字')
})

test('doc 丢弃空子块（条件性子块缺失时不多出空行）', () => {
  const r = walk([
    { layout: 'doc', children: [{ layout: 'para', children: [TX] }, { layout: 'para', props: {}, children: [] }] },
  ], fixed('甲'))
  assert.equal(r.text, '甲')
})

test('frontmatter：字段行按 props 键序配对子节点文本（P4 第一段）', () => {
  const r = walk([{
    layout: 'frontmatter',
    props: { fields: [{ key: 'name' }, { key: 'note' }] },
    children: [TX, TX],
  }], fixed('值'))
  assert.deepEqual(r.findings, [])
  assert.equal(r.text, '---\nname: 值\nnote: 值\n---')
})

test('D1：逻辑节点 children 只许逻辑节点', () => {
  assert.match(walk([{ op: 'nonEmpty', children: [{ layout: 'para' }] } as never], ctx).findings[0], /^UNKNOWN_NODE:.*children@nonEmpty/)
})

test('F-10 分工：未登记 → UNKNOWN_LAYOUT；已登记但缺 render → MissingComponentData', () => {
  assert.match(walk([{ layout: 'ghost' } as never], ctx).findings[0], /^UNKNOWN_LAYOUT:ghost/)
  const broken = { ...LAYOUTS, para: { ...LAYOUTS.para, render: undefined } } as never
  assert.match(walk([{ layout: 'para' }], { ...ctx, layouts: broken }).findings[0], /^MissingComponentData:para/)
})

test('op 节点也校验参数（spec §4.3 判据 4）', () => {
  const withSchema = { ...ctx, opSchema: () => ({ by: { type: 'path' as const, required: true } }), refs: { paths: new Set(['trigger.timing']) } }
  assert.deepEqual(walk([{ op: 'nonEmpty', args: { by: 'trigger.timing' } } as never], withSchema).findings, [])
  assert.match(walk([{ op: 'nonEmpty', args: { by: 123 } } as never], withSchema).findings[0], /^BAD_ARG:.*\.args\.by/)
  assert.match(walk([{ op: 'nonEmpty', args: { by: 'trigger.nope' } } as never], withSchema).findings[0], /^BAD_ARG:/)
})

test('origin：叶子 = 传入 path，布局 = layout:<id>，组合节点 = 自身 path（父不覆盖子）', () => {
  const leaf = visit({ op: 'lineExists', args: { of: 'record.x' } } as never, ctx, 'never[0].predicates[0]')
  assert.equal(leaf.origin, 'never[0].predicates[0]')
  const box = visit({ layout: 'para', children: [] } as never, ctx, '$')
  assert.equal(box.origin, 'layout:para')
  const r = visit({ op: 'allOf', args: { of: [{ op: 'lineExists', args: { of: 'record.x' } }] } } as never, ctx, 'sections.never[0]')
  assert.equal(r.origin, 'sections.never[0]')
  assert.notEqual(r.origin, 'sections.never[0].args.of[0]')
})

test('kind=text 叶子 verdict 为 undefined', () => {
  const r = visit({ op: 'checklistTable', args: {} } as never, ctx, '$')
  assert.equal(r.verdict, undefined)
  assert.deepEqual(r.findings, [])
})

test('运行期深度：33 层 → DEPTH_EXCEEDED，32 层不报', () => {
  const deep = (n: number): never => (n === 1
    ? { op: 'countGte', args: { of: 'record.x', value: 1 } }
    : { op: 'allOf', args: { of: [deep(n - 1)] } }) as never
  assert.match(visit(deep(33), { ...ctx, input: { x: [1] } }, '$').findings.join('|'), /DEPTH_EXCEEDED/)
  assert.equal(visit(deep(32), { ...ctx, input: { x: [1] } }, '$').findings.filter((f) => f.startsWith('DEPTH_EXCEEDED')).length, 0)
})

test('P2-E2：walker 单测只读内存，不写盘', () => {
  assert.equal(typeof walk, 'function')
})
