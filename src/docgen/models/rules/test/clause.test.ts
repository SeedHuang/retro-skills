import { test } from 'node:test'
import assert from 'node:assert/strict'
import { check, renderObligation, type Rule } from '../types/schema.ts'
import type { Clause } from '../../shared/clause.ts'
import type { ValueRecord } from '../../shared/operators.ts'

const ruleWith = (clause: Clause): Rule => ({
  id: 'x',
  impl: 'script',
  type: '持续适用',
  scope: { kind: 'global' },
  title: 'x',
  when: { always: true },
  assert: [{ label: '可观察检查', field: 'checkObservableExit', op: 'eq', value: 0, clause }],
})

test('rule clause：未知连接词红', () => {
  const findings: { code: string; message: string }[] = []
  check(ruleWith({ kind: 'clause', subject: '甲', connector: 'ghost' as string as Clause['connector'] }), 'x', findings)
  assert.ok(findings.some((f) => f.message?.includes('connector')))
})

test('rule clause：渲染用 clause 句子', () => {
  const node = {
    label: '可观察检查',
    clause: { kind: 'clause', subject: '检查', connector: 'and', object: '退出码为 0' },
  }
  assert.equal(renderObligation(node as never, 0), '1. 可观察检查：检查，并且退出码为 0')
})

// ── refs 迁移测试（批 4：字符串 → { kind, target } 对象） ──
import { renderBody } from '../render/body.ts'
const baseModel = (refs: (string | ValueRecord)[] = []): Rule => ({
  id: 'x',
  impl: 'script',
  type: '持续适用',
  scope: { kind: 'global' },
  title: 'x',
  when: { always: true },
  assert: [{ label: 'L', field: 'a', op: 'eq', value: 1, probe: { kind: 'manual' } }],
  residual: { who: 'tester', sample: 1, objective: { kind: 'manual', target: 'user' } },
  refs,
  landing: { kind: 'artifact', target: '答案' },
})

test('refs 对象数组 schema 校验：每个元素须有 kind=ref 和非空 target', () => {
  const findings: { code: string; message: string }[] = []
  check(baseModel([{ kind: 'ref', target: 'skills/x.md' }]), 'x', findings)
  assert.ok(!findings.some((f) => f.message?.includes('refs')), `合法 refs 应过，实得：${findings.map((f) => f.message).join('; ')}`)
})

test('refs 对象非法 kind 或空 target → Schema', () => {
  const bad1: { code: string; message: string }[] = []
  check(baseModel([{ kind: 'link', target: 'x' }]), 'x', bad1)
  assert.ok(bad1.some((f) => f.message?.includes('refs')), `非法 kind 应红，实得：${bad1.map((f) => f.message).join('; ')}`)

  const bad2: { code: string; message: string }[] = []
  check(baseModel([{ kind: 'ref', target: '' }]), 'x', bad2)
  assert.ok(bad2.some((f) => f.message?.includes('refs')), `空 target 应红，实得：${bad2.map((f) => f.message).join('; ')}`)
})

test('refs 对象数组渲染：取 target join 与旧字符串输出一致', () => {
  const objModel = baseModel([{ kind: 'ref', target: 'skills/x.md' }, { kind: 'ref', target: 'assertion-quality' }])
  const strModel = baseModel(['skills/x.md', 'assertion-quality'])
  const objBlocks = renderBody(objModel) as any[]
  const strBlocks = renderBody(strModel) as any[]
  const objLine = objBlocks.find((b) => b.text?.startsWith('另见：'))?.text
  const strLine = strBlocks.find((b) => b.text?.startsWith('另见：'))?.text
  assert.equal(objLine, strLine, `对象渲染应与字符串渲染同输出：${objLine} vs ${strLine}`)
})

// ── 未注册算子（spec §5 / TC-11）：必须报 UNKNOWN_OPERATOR，不得落成泛化 Schema ──
test('rule 未注册算子报 UNKNOWN_OPERATOR 码并点名算子', () => {
  const findings: { code: string; message: string }[] = []
  check({
    ...baseModel(),
    assert: [{ label: 'L', field: 'a', op: 'ghost', probe: { kind: 'manual' } }],
  }, 'x', findings)
  const hit = findings.find((f) => f.code === 'UNKNOWN_OPERATOR')
  assert.ok(hit, `应报 UNKNOWN_OPERATOR，实得：${findings.map((f) => `${f.code}:${f.message}`).join(' | ')}`)
  assert.ok(hit?.message.includes('ghost'), `错误文案应点名算子，实得：${hit?.message}`)
})
