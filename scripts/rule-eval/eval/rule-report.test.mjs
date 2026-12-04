// rule-report.test.mjs —— 从 rule-report.test.mjs 拆分出的第 1/24 片（用例体逐字未改）。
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

test('BUD-B2：报告积分行分列实测/估算，entries.estimated 分别 false/true', () => {
  const root = fullFixture()
  try {
    assert.equal(runReport(root, '--model', REAL_MODEL, '--init', '--spec-version', 'v1', '--budget', '50').status, 0)
    assert.equal(runReport(root, '--model', REAL_MODEL, '--add-credits', '--session-id', 'S1', '--credits', '2').status, 0)
    assert.equal(runReport(root, '--model', REAL_MODEL, '--add-credits', '--session-id', 'S2', '--credits', '3.5', '--estimated').status, 0)
    const budget = readJsonAt(join(root, pointerOf(root).reportDir, 'budget.json'))
    assert.equal(budget.spent, 5.5)
    assert.deepEqual(budget.entries.map((e) => e.estimated), [false, true])
    ageRound(root)
    assert.equal(runReport(root, '--model', REAL_MODEL, '--finish').status, 0)
    const md = readFileSync(reportFile(root, REAL_MODEL), 'utf8')
    assert.match(md, /实测 2/)
    assert.match(md, /估算 3\.5/)
    assert.match(md, /上限 50/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('SLOW：4 并发 10 min → INCOMPLETE（SLOW）', () => {
  const { root, reportRel } = seedTimedRound({ peak: 4, roundMs: 600000 })
  try {
    const md = renderSeeded(root, reportRel)
    assert.match(md, /状态：INCOMPLETE（SLOW）/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('TC-BUD-02 首次跨 90% 只告警一次', () => {
  const root = fullFixture()
  try {
    assert.equal(runReport(root, '--model', REAL_MODEL, '--init', '--spec-version', 'v1', '--budget', '13').status, 0)
    const a = runReport(root, '--model', REAL_MODEL, '--add-credits', '--session-id', 'S1', '--credits', '11.7')
    assert.equal(a.status, 0, a.stderr)
    assert.match(a.stdout, /BUDGET_WARN/)
    const warnedAt = readJsonAt(budgetPath(root)).warnedAt
    assert.ok(warnedAt)
    const b = runReport(root, '--model', REAL_MODEL, '--add-credits', '--session-id', 'S2', '--credits', '0.3')
    assert.equal(b.status, 0)
    assert.doesNotMatch(b.stdout, /BUDGET_WARN/)
    assert.equal(readJsonAt(budgetPath(root)).warnedAt, warnedAt)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('--init：建本地戳目录，写 run.json（含严格标记）、eval-run.json 与标记（AC5 / TC-RD-01/04）', () => {
  const root = fullFixture()
  try {
    const r = runReport(root, '--model', REAL_MODEL, '--init')
    assert.equal(r.status, 0, `${r.stdout}${r.stderr}`)
    const ptr = pointerOf(root)
    const run = readJsonAt(join(root, ptr.reportDir, 'run.json'))
    assert.ok(ptr.reportDir.replace(/\\/g, '/').endsWith(`/${REAL_RULE}/${run.specVersion}/${stampOf(ptr.startedAt)}`), `三层目录不符：${ptr.reportDir}`)
    assert.deepEqual(Object.keys(run).sort(), ['model', 'rule', 'specVersion', 'stabilityComparatorVersion', 'stabilityCompareFields', 'startedAt', 'strictIndependence'])
    assert.equal(run.strictIndependence, true)
    assert.deepEqual(run.stabilityCompareFields, ['hasNumbers', 'claimSubject', 'claimValue', 'lookupHit'])
    assert.equal(run.stabilityComparatorVersion, 'stability-material-v1')
    assert.ok(existsSync(join(realRuleDir(root), 'rule-hash.json')))
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('renderReport：§6 含事实块、不残留占位、AI 段不复算毫秒数', () => {
  const root = fixture()
  try {
    putRoundMeta(root, { 'test-model': { specVersion: 'v9', durationMs: 727000, measure: 'measure-command' } })
    const md = renderModelReport(root, 'test-model')
    assert.match(md, /<!-- fact-block:start -->[\s\S]*<!-- fact-block:end -->/)
    assert.doesNotMatch(md, /\{\{factBlock\}\}/)
    assert.match(md, /端到端：12\.1 分钟（727000ms，measure=measure-command）/)
    const ai = md.split('### 6.1')[1] ?? ''
    assert.doesNotMatch(ai, /727000/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('事实门：anchorQuote 与原文不符判未过', () => {
  const root = fixture()
  try {
    const cfg = locateConfig(root, 'demo')
    const { cases, answers } = loadInputs(cfg)
    assert.equal(factGate(root, cases, answers).ok, true)
    answers.get('W1').anchorQuote = '不存在的行'
    const gate = factGate(root, cases, answers)
    assert.equal(gate.ok, false)
    assert.deepEqual(gate.bad.map((b) => b.id), ['W1'])
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('renderFactBlock：五句固定句式 + 标记；缺失/不一致走兜底', () => {
  const dims = { understanding: 'pass', execution: 'pass', token: '阈值内', perf: '已度量' }
  const submissions = [
    { outcome: 'accepted', attempt: 1 }, { outcome: 'accepted', attempt: 1 },
    { outcome: 'accepted', attempt: 1 }, { outcome: 'rejected', attempt: 1 },
  ]
  const block = renderFactBlock({ dims, submissions, specVersion: 'v9', roundMeta: { durationMs: 727000, measure: 'measure-command' }, samples: { runs: 9, replays: 27, stability: [3, 3, 3] } })
  const lines = block.split('\n').filter((l) => l.trim() && !l.startsWith('<!--'))
  assert.equal(lines.length, 5)
  assert.equal(lines[0], '四维：理解度 pass、执行度 pass、token 阈值内、性能 已度量（来源：§1–§5 与 eval/limits.json）。')
  assert.equal(lines[1], '提交：一次通过 3/4 份，拒收 1 份（来源：submissions/）。')
  assert.equal(lines[2], '版本：本轮 v9（来源：manifest.version）。')
  assert.equal(lines[3], '端到端：12.1 分钟（727000ms，measure=measure-command）（来源：round-meta.json）。')
  assert.equal(lines[4], '样本：run 9 份、复述 27 份、稳定性问法 3 个（来源：runs/、replays/、manifest 的 stability 字段）。')

  const fallback = renderFactBlock({ dims, submissions: [], specVersion: 'v9', roundMeta: null, samples: { runs: 0, replays: 0, stability: [3, 3, 2] } })
  assert.match(fallback, /端到端：未记录。/)
  assert.match(fallback, /稳定性问法 不一致（3\/3\/2）/)

  // 来源随取数位置走：run.json 的整轮时长不得再标成 round-meta.json
  const fromRun = renderFactBlock({ dims, submissions, specVersion: 'v9', roundMeta: { durationMs: 727000, measure: 'wall-clock', source: 'run.json' }, samples: { runs: 9, replays: 27, stability: [3, 3, 3] } })
  assert.match(fromRun, /端到端：12\.1 分钟（727000ms，measure=wall-clock）（来源：run\.json）。/)
})

test('stabilityCount：数组与 manifest 的 {variants} 两种形态', () => {
  assert.equal(stabilityCount([3, 3, 3]), 3)
  assert.equal(stabilityCount({ variants: ['v1', 'v2', 'v3'], verdicts: ['pass', 'pass', 'pass'] }), 3)
  assert.equal(stabilityCount(undefined), null)
})

test('extractJsonObject：字符串里的大括号不影响配对', () => {
  assert.deepEqual(extractJsonObject('{"s":"a}b{c","n":1}'), { s: 'a}b{c', n: 1 })
})
