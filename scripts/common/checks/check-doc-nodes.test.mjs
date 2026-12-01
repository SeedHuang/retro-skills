// 结构化门（spec §7.4 / §8.1）：形态 / 登记 / 参数 / 裸串 / 覆盖 / 双源 / 正交，一次遍历收 findings
import test from 'node:test'
import assert from 'node:assert/strict'
import { scanDocNodes, summarize, refsOf } from './check-doc-nodes.mjs'
import { walk } from '../../../src/docgen/models/shared/walk.ts'

test('ok 行含全部计数键且逐项为 0（干净模型）', () => {
  const out = summarize([{ name: 'probe', findings: [] }])
  assert.match(out, /^check-doc-nodes ok（1 个模型 \/ NODE_TEXT_LEAK=0 UNKNOWN_LAYOUT=0 UNKNOWN_NODE=0 UNKNOWN_OPERATOR=0 BAD_ARG=0 DUAL_SOURCE=0 OP_DUPLICATE=0）$/)
})

test('裸字符串 → PROSE_VALUE，且计数键随之变 1', () => {
  const f = scanDocNodes({ seat: { description: { layout: 'sentence', children: ['由'] } }, schemaVersion: 2 })
  assert.ok(f.some((x) => x.startsWith('PROSE_VALUE:')), f.join(';'))
  assert.match(summarize([{ name: 'p', findings: f }]), /NODE_TEXT_LEAK=1/)
})

test('双源 / 未知版本 / coverage', () => {
  assert.ok(scanDocNodes({ seat: { description: { parts: [], layout: 'sentence', children: [] } } }).some((x) => x.startsWith('DUAL_SOURCE:')))
  assert.ok(scanDocNodes({ schemaVersion: 3 }).some((x) => x.startsWith('UNKNOWN_VERSION:3')))
})

test('ref 上下文齐全：合法 ref 不报 BAD_ARG，越界 ref 报', () => {
  const shared = { actions: { verify: '行为核实' } }
  const model = { seat: { triggers: [{ id: 't1', timing: {}, objects: ['spec'], perspective: 'qa' }] } }
  const ctx = {
    knownOp: () => true,
    opSchema: () => ({ by: { type: 'ref', namespace: 'seat', required: true } }),
    vocab: (t, k) => (shared[t] ?? {})[k] ?? k,
    refs: refsOf(model, shared),
  }
  const okNode = [{ op: 'probe', args: { by: 'seat.speaker' } }]
  assert.deepEqual(walk(okNode, ctx).findings.filter((f) => f.startsWith('BAD_ARG')), [])
  const badNode = [{ op: 'probe', args: { by: 'seat.ghost' } }]
  assert.ok(walk(badNode, ctx).findings.some((f) => f.startsWith('BAD_ARG')))
})

test('逐席子集行带 model=<id>', () => {
  assert.match(summarize([{ name: 'detective-observer', findings: [] }], 'detective-observer'),
    /^check-doc-nodes ok（1 个模型 \/ model=detective-observer NODE_TEXT_LEAK=0 /)
})

test('扫描 0 个模型 → 抛错（CLI 判 exit 1）', () => {
  assert.throws(() => summarize([]), /扫描 0 个模型/)
})

test('sections 段节点树也走同一套校验（P4 按段迁移）', () => {
  const layout = scanDocNodes({ sections: { frontmatter: { layout: 'ghost' } } })
  assert.ok(layout.some((x) => x.startsWith('UNKNOWN_LAYOUT:ghost')), layout.join(';'))
  const prose = scanDocNodes({ sections: { frontmatter: { layout: 'sentence', children: ['由'] } } })
  assert.ok(prose.some((x) => x.startsWith('PROSE_VALUE:')), prose.join(';'))
})
