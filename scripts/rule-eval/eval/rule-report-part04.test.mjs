// rule-report-part04.test.mjs —— 从 rule-report.test.mjs 拆分出的第 4/24 片（用例体逐字未改）。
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

test('strict 轮独立性未证明 → 报告标未证明；legacy 不因独立性改状态', () => {
  const strictRoot = fullFixture()
  try {
    assert.equal(runReport(strictRoot, '--model', REAL_MODEL, '--init', '--budget', '50').status, 0)
    assert.equal(runReport(strictRoot, '--model', REAL_MODEL, '--add-credits', '--session-id', 'S1', '--credits', '10').status, 0)
    seedUnproven(strictRoot)
    seedRoundSegments(strictRoot, basename(pointerOf(strictRoot).reportDir))
    ageRound(strictRoot)
    assert.equal(runReport(strictRoot, '--model', REAL_MODEL, '--finish').status, 0)
    const md = readFileSync(reportFile(strictRoot, REAL_MODEL), 'utf8')
    assert.match(md, /未证明：/)
    assert.match(md, /under:/)
  } finally { rmSync(strictRoot, { recursive: true, force: true }) }

  // 「strict 才因未证明降 INCOMPLETE、legacy 不改状态」用单测固定，不依赖真实夹具的用例/事实数据
  const unproven = { proven: 0, total: 1, unproven: ['under:C01'] }
  assert.equal(statusWithGates({ strict: true, independence: unproven, incomplete: false, overall: 'PASS' }).status, 'INCOMPLETE')
  assert.equal(statusWithGates({ strict: false, independence: unproven, incomplete: false, overall: 'PASS' }).status, 'PASS')
})

test('--finish：写入 finishedAt/durationMs/measure，§5 有整轮 + 四段时长（AC5/AC6）', () => {
  const root = fullFixture()
  try {
    assert.equal(runReport(root, '--model', REAL_MODEL, '--init').status, 0)
    seedFourSegments(root)
    ageRound(root)
    const r = runReport(root, '--model', REAL_MODEL, '--finish')
    assert.equal(r.status, 0, `${r.stdout}${r.stderr}`)
    const ptr = pointerOf(root)
    const run = readJsonAt(join(root, ptr.reportDir, 'run.json'))
    assert.ok(Number.isFinite(Date.parse(run.finishedAt)))
    assert.ok(run.durationMs > 0)
    assert.equal(run.measure, 'wall-clock')
    const md = readFileSync(join(root, ptr.reportDir, `rule-four-dim-report-${REAL_MODEL}.md`), 'utf8')
    for (const label of ['整轮', '理解度', '执行度', '复述', '稳定性']) assert.match(md, new RegExp(`\\| ${label} \\|`))
    assert.match(md, /wall-clock/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('--init --no-budget 不写 budget.json；--no-budget 与 --budget 同给 exit 2', () => {
  const root = fullFixture()
  try {
    const r = runReport(root, '--model', REAL_MODEL, '--init', '--no-budget')
    assert.equal(r.status, 0, `${r.stdout}${r.stderr}`)
    const ptr = pointerOf(root)
    assert.equal(existsSync(join(root, ptr.reportDir, 'budget.json')), false)
    const bad = runReport(root, '--model', REAL_MODEL, '--init', '--no-budget', '--budget', '50')
    assert.equal(bad.status, 2)
    assert.equal(existsSync(join(root, 'docs', 'reports', 'evaluation', 'rule', 'eval-run.json')), false)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('roundPeakOf：stale-release 计释放、同时刻先释放后占、窗口外不计、at 非法整体 null（spec §5.3）', () => {
  const iso = (ms) => new Date(Date.parse('2026-01-01T00:00:00Z') + ms).toISOString()
  const [s, e] = [Date.parse(iso(0)), Date.parse(iso(10000))]
  assert.equal(roundPeakOf([
    { action: 'acquire', at: iso(1000) }, { action: 'acquire', at: iso(2000) }, { action: 'acquire', at: iso(3000) },
    { action: 'stale-release', at: iso(4000) }, { action: 'acquire', at: iso(5000) },
  ], s, e), 3)
  // 同一时刻 release 先于 acquire：峰值 2 而非 3
  assert.equal(roundPeakOf([
    { action: 'acquire', at: iso(1000) }, { action: 'acquire', at: iso(2000) },
    { action: 'release', at: iso(2000) }, { action: 'acquire', at: iso(2000) },
  ], s, e), 2)
  // 窗口外事件不计入
  assert.equal(roundPeakOf([
    { action: 'acquire', at: iso(-5000) }, { action: 'release', at: iso(-1000) },
  ], s, e), 0)
  // 未配对 release 忽略
  assert.equal(roundPeakOf([{ action: 'release', at: iso(1000) }, { action: 'acquire', at: iso(2000) }], s, e), 1)
  // 任一 at 缺失/非法 → null（调用方回退累计 peak）
  assert.equal(roundPeakOf([{ action: 'acquire', at: 'nope' }], s, e), null)
  assert.equal(roundPeakOf([{ action: 'acquire' }], s, e), null)
  assert.equal(roundPeakOf(undefined, s, e), null)
})

test('batchSuspect：阈值两侧与空数组', () => {
  assert.deepEqual(batchSuspect([116000, 116000, 116000, 116000, 116000, 116000, 116000, 116000, 116000]), { n: 9, k: 1, suspect: true })
  assert.equal(batchSuspect([1, 2, 3, 1, 2, 3, 1, 2, 3]).suspect, true)   // k=3，等于阈值 3
  assert.equal(batchSuspect([1, 2, 3, 4, 1, 2, 3, 4, 1]).suspect, false)  // k=4，高于阈值
  assert.equal(batchSuspect([1, 2, 3, 4, 5, 6, 7, 8, 8]).suspect, false)  // k=8
  assert.equal(batchSuspect([]).suspect, false)
  // n<3 无分布可言：去重值再少也不告警
  assert.equal(batchSuspect([5]).suspect, false)
  assert.equal(batchSuspect([1, 2]).suspect, false)
  assert.equal(batchSuspect([1, 1]).suspect, false)
})
