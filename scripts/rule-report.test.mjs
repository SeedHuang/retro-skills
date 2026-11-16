// rule-report 测试：配置定位 / 缺件判定 / 两池合并 / 报告渲染
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { locateConfig, assertReady, loadInputs, buildTables, renderReport } from './rule-report.mjs'

const TEMPLATE = readFileSync(fileURLToPath(new URL('../skills/rule-eval/assets/report-template.md', import.meta.url)), 'utf8')

function fixture({ ready = true } = {}) {
  const root = mkdtempSync(join(tmpdir(), 'rule-report-'))
  const write = (rel, text) => {
    const p = join(root, rel)
    mkdirSync(dirname(p), { recursive: true })
    writeFileSync(p, text)
  }
  write('rules/demo.md', '# demo\n')
  write('skills/rule-eval/assets/report-template.md', TEMPLATE)
  write('tools/docgen/models/rules/evals/common/cases.json', JSON.stringify({ cases: [{ id: 'M1', kind: 'judge', scenario: '判断示例', expect: { trigger: 'yes', verdict: 'pass', violations: [] } }] }))
  write('tools/docgen/models/rules/jsons/demo/eval/cases.json', JSON.stringify({ cases: [{ id: 'W1', kind: 'write', scenario: '写作示例', require: { anchor: 'path', applicability: true, target: true } }] }))
  if (ready) {
    write('tools/docgen/models/rules/evals/common/answers.json', JSON.stringify({ answers: [{ id: 'M1', trigger: 'yes', verdict: 'pass', violations: [] }] }))
    write('tools/docgen/models/rules/jsons/demo/eval/answers.json', JSON.stringify({ answers: [{ id: 'W1', anchor: 'rules/demo.md:1', applicability: '本仓', target: '演示' }] }))
  }
  return root
}

const DIMS = {
  R1: { passed: 1, total: 1, items: [{ id: 'M1', ok: true, reason: '' }] },
  R2: { passed: 1, total: 1, items: [{ id: 'W1', ok: true, reason: '' }] },
  R3: { passed: 1, total: 1, items: [{ id: 'W1', ok: true, reason: '' }] },
}
const RESULT = {
  ok: true,
  failures: [],
  dimensions: DIMS,
  byScope: {
    common: { R1: DIMS.R1, R2: { passed: 0, total: 0, items: [] }, R3: { passed: 0, total: 0, items: [] } },
    specific: { R1: { passed: 0, total: 0, items: [] }, R2: DIMS.R2, R3: DIMS.R3 },
  },
  metrics: { chars: 10, lines: 2, tokensUpper: 10 },
}

test('locateConfig 指向两池、快照与 rule 文件', () => {
  const root = fixture()
  try {
    const cfg = locateConfig(root, 'demo')
    assert.equal(cfg.ruleFile, join(root, 'rules', 'demo.md'))
    assert.match(cfg.commonCases, /evals[\\/]common[\\/]cases\.json$/)
    assert.match(cfg.cases, /jsons[\\/]demo[\\/]eval[\\/]cases\.json$/)
    assert.match(cfg.snapshot, /evals[\\/]results[\\/]demo\.json$/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('缺 answers 时判未评测（NOT_READY）', () => {
  const root = fixture({ ready: false })
  try {
    assert.throws(() => assertReady(locateConfig(root, 'demo')), (e) => e.code === 'NOT_READY')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('loadInputs 合并两池并标 scope', () => {
  const root = fixture()
  try {
    const { cases, answers } = loadInputs(locateConfig(root, 'demo'))
    assert.deepEqual(cases.map((c) => [c.id, c.scope]), [['M1', 'common'], ['W1', 'specific']])
    assert.equal(answers.get('W1').anchor, 'rules/demo.md:1')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('渲染报告：数据段填好、AI 段留白', () => {
  const root = fixture()
  try {
    const cfg = locateConfig(root, 'demo')
    const { cases, answers } = loadInputs(cfg)
    const md = renderReport({ cfg, root, result: RESULT, cases, answers, version: '0.2.2', generatedAt: '2026-11-14T00:00:00Z', snapshotPath: cfg.snapshot })
    assert.match(md, /\| R1 理解力 \| 1\/1 \|/)
    assert.match(md, /\| M1 \|.*\| PASS \|/)
    assert.match(md, /\| W1 \|.*\| PASS \|/)
    assert.match(md, /状态：PASS/)
    assert.match(md, /<!-- AI: 规则 \/ 用例 \/ 判分器改了什么/)
    assert.match(md, /scs eval rule \\/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})
