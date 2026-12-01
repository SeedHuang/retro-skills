// 冻结输入集：每个判定算子都有案例、每例都由 judge 复算、指纹随内容变化
import test from 'node:test'
import assert from 'node:assert/strict'
import { freezeAll, fingerprintOf } from './ops-freeze.mjs'
import { AGENT_OPS, RULE_OPS } from '../../../src/docgen/models/shared/operators.ts'

test('冻结集合 = 全部 judge 算子（不写死数字）', () => {
  // `countGte` 在 rule / agent 两侧各有一份（同 id），集合去重后与冻结表键集合对齐
  const judgeIds = [...new Set([...Object.values(RULE_OPS), ...Object.values(AGENT_OPS)]
    .filter((o) => o.kind === 'judge').map((o) => o.id))].sort()
  assert.deepEqual(Object.keys(freezeAll()).sort(), judgeIds)
})

test('每例都必须 judge(case) === expect（自证即红）', () => {
  const all = freezeAll()
  // 合并顺序与 freezeAll 一致（agent 侧优先）：`countGte` 同 id 时以 agent 语义为准（Task 8 删 rule 侧）
  const specs = { ...RULE_OPS, ...AGENT_OPS }
  for (const [id, { cases }] of Object.entries(all)) {
    const spec = specs[id]
    for (const c of cases) assert.equal(Boolean(spec.judge(c.value, c.args, c.input ?? {})), c.expect, `${id}: ${JSON.stringify(c)}`)
  }
})

test('指纹随内容变化', () => {
  assert.notEqual(fingerprintOf([{ expect: true }]), fingerprintOf([{ expect: false }]))
})
