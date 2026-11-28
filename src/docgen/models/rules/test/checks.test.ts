// rule kindChecks：A9 条数/总量预算 + A10 共享片段（spec §6.5）
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { join, relative } from 'node:path'
import { tmpdir } from 'node:os'
import { kindChecks } from '../verify/checks.ts'
import { kind } from '../kind.ts'

function box() {
  const dir = mkdtempSync(join(tmpdir(), 'rule-checks-'))
  mkdirSync(join(dir, 'vocab'), { recursive: true })
  writeFileSync(join(dir, 'vocab', 'observable-terms.json'), JSON.stringify({ sharedPhrases: ['不因来源豁免'] }))
  mkdirSync(join(dir, 'skills', '_probe'), { recursive: true })
  mkdirSync(join(dir, 'tools', 'docgen'), { recursive: true })
  return dir
}

// 夹具上下文：kindChecks 只读 kind / publishedIds / renderText / rel，其余键按同形补齐
interface CtxView {
  kind: typeof kind
  ids: string[]
  publishedIds: string[]
  modelOf: () => Record<string, unknown>
  renderText: () => string
  rel: (abs: string) => string
}

const ctxOf = (dir: string, over: Partial<CtxView> = {}): CtxView => ({
  // 夹具：数据根落在箱内（vocab 与 jsons 同级），不指向真实 data/docgen
  kind: { ...kind, dir, dataDir: 'jsons', repoRoot: dir },
  ids: ['a'],
  publishedIds: ['a'],
  modelOf: () => ({}),
  renderText: () => 'x'.repeat(120),
  rel: (abs: string) => relative(dir, abs).replace(/\\/g, '/'),
  ...over,
})

test('A9：份数 > 9 → RuleCountOverBudget；总量 > 26513 → RuleTotalOverBudget', () => {
  const dir = box()
  try {
    const many = Array.from({ length: 10 }, (_, i) => `r${i}`)
    let out = kindChecks(ctxOf(dir, { publishedIds: many }))
    assert.ok(out.some((f) => f.code === 'RuleCountOverBudget'))
    out = kindChecks(ctxOf(dir, { publishedIds: Array.from({ length: 9 }, (_, i) => `r${i}`), renderText: () => 'x'.repeat(3000) }))
    assert.ok(out.some((f) => f.code === 'RuleTotalOverBudget'))
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('A10：承接面命中共享短语 → SharedPhraseCopy（带路径与短语）', () => {
  const dir = box()
  try {
    writeFileSync(join(dir, 'skills', '_probe', 'x.md'), '# x\n\n不因来源豁免\n')
    const out = kindChecks(ctxOf(dir))
    const hit = out.find((f) => f.code === 'SharedPhraseCopy')
    assert.ok(hit, JSON.stringify(out))
    assert.match(hit.message, /skills\/_probe\/x\.md：不因来源豁免/)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})
