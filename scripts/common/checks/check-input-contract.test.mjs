// 入参契约门单测（spec §6.2）：三类点枚举、解析、失败面、分母口径
import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { scanInputContract } from './check-input-contract.mjs'
import { appendFindings, parseRun } from '../lib/findings-log.mjs'

/** 最小副本根：1 rule（inputSchema 两字段）+ 1 testcase（2 case）+ 1 agent（共享记录） */
function fixtureRoot({ testcaseSchema = false, badField = false, badOf = false } = {}) {
  const root = mkdtempSync(join(tmpdir(), 'input-contract-'))
  const ruleDir = join(root, 'data/docgen/models/rules/jsons/demo')
  mkdirSync(ruleDir, { recursive: true })
  writeFileSync(join(ruleDir, 'index.json'), JSON.stringify({
    id: 'demo',
    inputSchema: { alpha: 'string', beta: 'number' },
    when: { field: 'alpha' },
    assert: [{ field: badField ? 'ghost' : 'beta' }],
  }))
  writeFileSync(join(ruleDir, 'testcase.json'), JSON.stringify({
    rule: 'demo',
    ...(testcaseSchema ? { inputSchema: { alpha: 'string' } } : {}),
    cases: [{ input: { alpha: 'x' } }, { input: { alpha: 'y', beta: 1 } }],
  }))
  const agentsDir = join(root, 'data/docgen/models/agents/jsons')
  mkdirSync(join(agentsDir, 'seat'), { recursive: true })
  writeFileSync(join(agentsDir, '_shared.json'), JSON.stringify({ records: { rec: { shape: [{ id: 'f' }] } } }))
  writeFileSync(join(agentsDir, 'seat/index.json'), JSON.stringify({
    id: 'seat',
    extends: '_shared.json',
    outputs: { items: [{ of: badOf ? 'record.rec.ghost' : 'record.rec.f' }, { of: 'record.rec' }] },
  }))
  return root
}

test('分母与三类点：29 / 254 / 39 / 322（当前主干）', () => {
  const r = scanInputContract()
  assert.equal(r.nums.rule, 29)
  assert.equal(r.nums.agent, 254)
  assert.equal(r.nums.testcase, 39)
  assert.equal(r.points, 322)
})

test('正例：inputSchema 覆盖 rule 字段与 testcase 输入 → 0 未解析', () => {
  const r = scanInputContract(fixtureRoot())
  assert.equal(r.nums.rule, 2)
  assert.equal(r.nums.agent, 2)
  assert.equal(r.nums.testcase, 2)
  assert.equal(r.unresolved, 0, r.findings.join('; '))
  assert.deepEqual(Object.keys(r.rows[0]).sort(), ['declaredType', 'point', 'source'])
})

test('负例：rule 字段不在 inputSchema → 1 条未解析，declaredType=null', () => {
  const r = scanInputContract(fixtureRoot({ badField: true }))
  assert.equal(r.unresolved, 1)
  assert.ok(r.findings.some((f) => f.startsWith('INPUT_CONTRACT_UNRESOLVED:rule:')))
  assert.ok(r.rows.some((x) => x.point === 'rule' && x.declaredType === null))
})

test('负例：agent of 指向不存在的字段 → 1 条未解析', () => {
  const r = scanInputContract(fixtureRoot({ badOf: true }))
  assert.equal(r.unresolved, 1)
  assert.ok(r.findings.some((f) => f.startsWith('INPUT_CONTRACT_UNRESOLVED:agent:')))
})

test('负例：testcase 自带 inputSchema → duplicate-schema（不读它当声明源）', () => {
  const r = scanInputContract(fixtureRoot({ testcaseSchema: true }))
  assert.ok(r.findings.some((f) => f.includes('duplicate-schema')))
})

test('空根：points=0（门在 main 里按判据失能 exit 1）', () => {
  const root = mkdtempSync(join(tmpdir(), 'input-contract-empty-'))
  assert.equal(scanInputContract(root).points, 0)
})

test('findings.jsonl 写方：有 run 才写；无 finding 写存活行', () => {
  const root = mkdtempSync(join(tmpdir(), 'findings-log-'))
  assert.equal(appendFindings(root, { gate: 'g', run: null, findings: [] }), 0)
  assert.equal(appendFindings(root, { gate: 'g', run: 'r-1', findings: [] }), 1)
  assert.equal(appendFindings(root, { gate: 'g', run: 'r-1', findings: [{ code: 'X:y', file: 'f.ts' }] }), 1)
  const lines = readFileSync(join(root, 'output/registry/findings.jsonl'), 'utf8').trim().split('\n').map(JSON.parse)
  assert.deepEqual(lines[0], { gate: 'g', code: null, file: null, run: 'r-1' })
  assert.deepEqual(lines[1], { gate: 'g', code: 'X:y', file: 'f.ts', run: 'r-1' })
  assert.equal(parseRun(['--run', 'r-9']), 'r-9')
  assert.equal(parseRun([]), null)
  assert.throws(() => parseRun(['--run']), (e) => e.exitCode === 2)
})
