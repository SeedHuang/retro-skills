// 冻结输入集：每个判定算子都有案例、每例都由 judge 复算、指纹随内容变化
import test from 'node:test'
import assert from 'node:assert/strict'
import { freezeAll, fingerprintOf } from './ops-freeze.mjs'
import { OPERATORS } from '../../../src/docgen/models/shared/operators.ts'

test('冻结集合 = 全部 judge 算子（不写死数字）', () => {
  const judgeIds = Object.values(OPERATORS).filter((o) => o.kind === 'judge').map((o) => o.id).sort()
  assert.deepEqual(Object.keys(freezeAll()).sort(), judgeIds)
})

test('每例都必须 judge(case) === expect（自证即红）', () => {
  const all = freezeAll()
  for (const [id, { cases }] of Object.entries(all)) {
    const spec = OPERATORS[id]
    for (const c of cases) assert.equal(Boolean(spec.judge(c.value, c.args, c.input ?? {})), c.expect, `${id}: ${JSON.stringify(c)}`)
  }
})

test('指纹随内容变化', () => {
  assert.notEqual(fingerprintOf([{ expect: true }]), fingerprintOf([{ expect: false }]))
})
