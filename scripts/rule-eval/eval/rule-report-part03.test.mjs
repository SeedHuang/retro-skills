// rule-report-part03.test.mjs —— 从 rule-report.test.mjs 拆分出的第 3/24 片（用例体逐字未改）。
// 拆分理由：同一文件内的用例串行执行，单文件 200s 卡住整个测试段；分片后由测试运行器并行调度。
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { cpSync, copyFileSync, existsSync, appendFileSync, mkdtempSync, mkdirSync, readdirSync, renameSync, statSync, writeFileSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'
import { locateConfig, assertReady, loadInputs, buildTables, renderReport, buildExecutionSection, buildUnderstandingSection, locateReviewData, extractJsonObject, semanticGate, performanceStats, batchSuspect, renderFactBlock, stabilityCount, perfScopeText, p99Note, factGate, overallStatus, answerTokenStats, replaySlimStats, roundMetaOf, roundDurationOf, independenceSummary, statusWithGates, segmentSpans, collectIndependence, roundGates, renderPerfRows, roundPeakOf } from './rule-report.mjs'
import { migrateRule } from './rule-run.mjs'
import { singleModelManifestView, manifestModels, evaluatedModels, completeModels, reportPathFor } from './rule-report.mjs'
import { TEMPLATE, fixture, DIMS, RESULT, multiModelFixture, ROUND_META_REL, EXEC_MANIFEST_REL, putExecManifest, renderModelReport, putRoundMeta, CLI, REPO, REAL_RULE, REAL_MODEL, realRuleDir, fullFixture, seedUnproven, runReport, readJsonAt, pointerOf, ageRound, stampOf, snapshotFiles, seedFourSegments, reportFile, seedRoundSegments, EXEC_CLI, pointerFile, pickLines, seedTimedRound, renderSeeded, rptIso, writeRptSched, budgetPath } from './rule-report-support.mjs'

test('已完成轮再 --init --budget → exit 2，预算不落盘', () => {
  const root = fullFixture()
  try {
    assert.equal(runReport(root, '--model', REAL_MODEL, '--init', '--spec-version', 'v1', '--no-budget').status, 0)
    ageRound(root)
    assert.equal(runReport(root, '--model', REAL_MODEL, '--finish').status, 0)
    const dir = pointerOf(root).reportDir
    assert.equal(existsSync(join(root, dir, 'budget.json')), false)
    const again = runReport(root, '--model', REAL_MODEL, '--init', '--budget', '50')
    assert.equal(again.status, 2, `${again.stdout}${again.stderr}`)
    assert.match(again.stderr, /预算只能在 --init 时设定/)
    assert.equal(existsSync(join(root, dir, 'budget.json')), false)
    assert.equal(readdirSync(join(root, 'docs', 'reports', 'evaluation', 'rule')).length, 1)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('scheduling.json 损坏 → peak 写 —，--finish 不失败', () => {
  const root = fullFixture()
  try {
    assert.equal(runReport(root, '--model', REAL_MODEL, '--init').status, 0)
    writeFileSync(join(realRuleDir(root), 'execution', 'scheduling.json'), '{bad json')
    seedFourSegments(root)
    ageRound(root)
    const r = runReport(root, '--model', REAL_MODEL, '--finish')
    assert.equal(r.status, 0, `${r.stdout}${r.stderr}`)
    assert.match(readFileSync(reportFile(root, REAL_MODEL), 'utf8'), /peak（累计） —/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('--finish 正文 hash 与标记不一致 → exit 2 并提示重开本轮（AC11）', () => {
  const root = fullFixture()
  try {
    assert.equal(runReport(root, '--model', REAL_MODEL, '--init').status, 0)
    writeFileSync(join(root, 'output', 'rules', `${REAL_RULE}.md`), `${readFileSync(join(root, 'output', 'rules', `${REAL_RULE}.md`), 'utf8')}\n新增一行\n`)
    const r = runReport(root, '--model', REAL_MODEL, '--finish')
    assert.equal(r.status, 2, `${r.stdout}${r.stderr}`)
    assert.match(r.stderr, /重开本轮/)
    assert.equal(pointerOf(root).finishedAt, null)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('loadInputs 合并两池并标 scope', () => {
  const root = fixture()
  try {
    const { cases, answers } = loadInputs(locateConfig(root, 'demo'))
    assert.deepEqual(cases.map((c) => [c.id, c.scope]), [['M1', 'common'], ['W1', 'specific']])
    assert.equal(answers.get('W1').anchor, 'output/rules/demo.md:1')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('extractJsonObject：无 JSON 抛错', () => {
  assert.throws(() => extractJsonObject('FAIL only'), /no json/)
})

test('重复 sessionId 被点名；strict 轮 → INCOMPLETE', () => {
  const s = independenceSummary({
    under: { Q1: ['S1', 'S1', 'S2'], Q2: ['S4', 'S5', 'S6'] },
    exec: { T01: ['E1', 'E2', 'E3'] },
    replay: { R1: ['R1', 'R2', 'R3'] },
    stability: { T01: ['v1', 'v2', 'v3'] },
  })
  assert.deepEqual(s.unproven, ['under:Q1'])
  assert.equal(s.proven, 4)
  const s2 = independenceSummary({ under: {}, exec: {}, replay: { R1: ['R1', 'R1', 'R3'] }, stability: {} })
  assert.deepEqual(s2.unproven, ['replay:R1'])
  assert.equal(statusWithGates({ strict: true, independence: s, incomplete: false, overall: 'pass' }).status, 'INCOMPLETE')
  assert.equal(statusWithGates({ strict: false, independence: s, incomplete: false, overall: 'pass' }).status, 'pass')
})

test('perfScopeText / p99Note：文案单源', () => {
  assert.equal(perfScopeText('v5', 2), '本轮 specVersion=v5，n=2')
  assert.equal(perfScopeText(undefined, 3), '含 legacy 样本，n=3')
  assert.equal(p99Note({ measured: true, n: 2 }), '（p99 仅供参考）')
  assert.equal(p99Note({ measured: true, n: 3 }), '')
})
