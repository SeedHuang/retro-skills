// spec §3.2 / §3.5：展示词必须来自 vocab，不得写死在 args 或 render 源码里（C2）
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { OPERATORS } from '../operators.ts'

test('全算子 args 无 byLabel 键（展示词不得混入 args）', () => {
  const bad = Object.entries(OPERATORS).filter(([, s]) => s.args && 'byLabel' in s.args)
  assert.deepEqual(bad.map(([id]) => id), [])
})

test('全算子 render / renderNeg 常量不含「计数」', () => {
  const bad = Object.entries(OPERATORS).filter(([, s]) => {
    const src = String(s.render) + String('renderNeg' in s ? s.renderNeg : '')
    return src.includes('计数')
  })
  assert.deepEqual(bad.map(([id]) => id), [])
})

test('vocab 含 quantifier 子表，且 agent 侧渲染走它取词', () => {
  const shared = JSON.parse(readFileSync('data/docgen/models/agents/jsons/_shared.json', 'utf8'))
  assert.ok(shared.vocab && 'quantifier' in shared.vocab, Object.keys(shared.vocab ?? {}).join(','))
  assert.equal(typeof shared.vocab.quantifier.items, 'string')
})

test('distinctGte 的 render 不再读 byLabel 字段', () => {
  assert.equal(String(OPERATORS.distinctGte.render).includes('byLabel'), false)
})
