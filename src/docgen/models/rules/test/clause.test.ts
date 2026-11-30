import { test } from 'node:test'
import assert from 'node:assert/strict'
import { check, renderObligation } from '../types/schema.ts'

const ruleWith = (clause: unknown) => ({
  id: 'x',
  impl: 'script',
  type: '持续适用',
  scope: 'global',
  title: 'x',
  when: { always: true },
  assert: [{ label: '可观察检查', field: 'checkObservableExit', op: 'eq', value: 0, clause }],
})

test('rule clause：未知连接词红', () => {
  const findings: { code: string; message: string }[] = []
  check(ruleWith({ kind: 'clause', subject: '甲', connector: 'ghost' }) as never, 'x', findings)
  assert.ok(findings.some((f) => f.message?.includes('connector')))
})

test('rule clause：渲染用 clause 句子', () => {
  const node = {
    label: '可观察检查',
    clause: { kind: 'clause', subject: '检查', connector: 'and', object: '退出码为 0' },
  }
  assert.equal(renderObligation(node as never, 0), '1. 可观察检查：检查，并且退出码为 0')
})
