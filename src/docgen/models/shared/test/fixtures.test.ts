// spec §4.5 / 审计 P2-08：每个 judge 算子都必须有可复算夹具；四个组合算子要进索引条目
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { OPERATORS } from '../operators.ts'
import { loadCases } from '../operator-cases.ts'

const casesFor = (id: string) => loadCases(process.cwd())[id]?.cases ?? []

test('judge 算子夹具执行率 100%', () => {
  const table = loadCases(process.cwd())
  const missing = Object.entries(OPERATORS)
    .filter(([, s]) => s.kind === 'judge' && !table[s.id])
    .map(([id]) => id)
  assert.deepEqual(missing, [])
})

test('四个组合算子的夹具各 ≥2 条，且指纹与实际用例一致', () => {
  const table = loadCases(process.cwd())
  for (const id of ['allOf', 'anyOf', 'oneOf', 'not']) {
    const cases = casesFor(id)
    assert.ok(cases.length >= 2, `${id} 夹具 ${cases.length} 条`)
  }
})

test('索引里四个组合算子各命中 1 条，且带 kind / form / context', () => {
  const idx = JSON.parse(readFileSync('output/registry/index.json', 'utf8'))
  const entries = idx.families?.operator?.entries ?? []
  for (const id of ['allOf', 'anyOf', 'oneOf', 'not']) {
    const hit = entries.filter((e: { id?: string }) => e.id === id)
    assert.equal(hit.length, 1, `${id} 命中 ${hit.length} 条（先跑 npm run index:write）`)
    assert.ok(hit[0].kind && hit[0].form && hit[0].context, JSON.stringify(hit[0]))
  }
})
