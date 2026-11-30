// rule 未知算子：check 报码、judge 在判定期硬失败（不静默 return false）
import test from 'node:test'
import assert from 'node:assert/strict'
import { check, judge } from '../types/schema.ts'

const bad = {
  id: 'x',
  impl: 'script',
  type: '持续适用',
  scope: { kind: 'global' },
  title: 'x',
  when: { field: 'a', op: 'notAnOp' },
  assert: [],
} as never

test('rule 未知算子：check 报未注册，judge 抛 UNKNOWN_OPERATOR', () => {
  const findings: { code: string; message: string }[] = []
  check(bad, 'x', findings)
  assert.ok(findings.some((f) => f.message.includes('未注册')), `check 应报未注册：${findings.map((f) => f.message).join('; ')}`)
  assert.throws(() => judge(bad, { a: 1 }), /UNKNOWN_OPERATOR/)
})

test('rule 未知算子：判定期抛的错带 UNKNOWN_OPERATOR 码（可映射 exit 1）', () => {
  try {
    judge(bad, { a: 1 })
    assert.fail('应抛错')
  } catch (e) {
    assert.equal((e as { code?: string }).code, 'UNKNOWN_OPERATOR')
  }
})
