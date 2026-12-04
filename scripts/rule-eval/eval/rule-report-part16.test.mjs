// rule-report-part16.test.mjs —— 从 rule-report.test.mjs 拆分出的第 16/24 片（用例体逐字未改）。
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

test('生成器文件变化 → finish exit 2 且不落 finishedAt；旧 marker 无字段不阻断', () => {
  const root = fullFixture()
  try {
    assert.equal(runReport(root, '--model', REAL_MODEL, '--init', '--spec-version', 'v1').status, 0)
    appendFileSync(join(root, 'scripts', 'rule-eval', 'eval', 'rule-questions.mjs'), '\n// drift\n')
    const fin = runReport(root, '--model', REAL_MODEL, '--finish')
    assert.equal(fin.status, 2)
    assert.match(fin.stderr, /生成逻辑已变/)
    assert.equal(pointerOf(root).finishedAt, null)
  } finally { rmSync(root, { recursive: true, force: true }) }
  const legacy = fullFixture()
  try {
    assert.equal(runReport(legacy, '--model', REAL_MODEL, '--init', '--spec-version', 'v1').status, 0)
    const mf = join(realRuleDir(legacy), 'rule-hash.json')
    const marker = readJsonAt(mf)
    delete marker.generatorSha256
    writeFileSync(mf, JSON.stringify(marker))
    ageRound(legacy)
    const fin = runReport(legacy, '--model', REAL_MODEL, '--finish')
    assert.equal(fin.status, 0, `${fin.stdout}${fin.stderr}`)
    assert.match(readFileSync(reportFile(legacy, REAL_MODEL), 'utf8'), /generator-fingerprint: legacy/)
    const dev = readJsonAt(join(realRuleDir(legacy), 'execution', 'deviations.json'))
    assert.ok(dev.items.some((d) => d.kind === 'generator-fingerprint'), 'legacy 追加偏差')
  } finally { rmSync(legacy, { recursive: true, force: true }) }
})

test('TC-RPT-01 peak=4 → 窗口化（peak 4）', () => {
  const { root, reportRel } = seedTimedRound({ peak: 4, roundMs: 600000 })
  try {
    assert.match(renderSeeded(root, reportRel), /^> 调度模式：窗口化（peak 4）$/m)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('--abandon：账本损坏时仍成功（best-effort 清理），随后 --init 不被坏账本卡住', () => {
  const root = fullFixture()
  try {
    assert.equal(runReport(root, '--model', REAL_MODEL, '--init').status, 0)
    writeFileSync(join(realRuleDir(root), 'execution', 'scheduling.json'), '{bad json')
    const ab = runReport(root, '--model', REAL_MODEL, '--abandon')
    assert.equal(ab.status, 0, `${ab.stdout}${ab.stderr}`)
    assert.match(ab.stderr, /清理遗留槽位失败/)
    assert.equal(pointerOf(root).abandoned, true)
    const init = runReport(root, '--model', REAL_MODEL, '--init')
    assert.equal(init.status, 0, `${init.stdout}${init.stderr}`)
    assert.equal(pointerOf(root).abandoned, false)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('--budget 0 → exit 2 且零落盘（无指针、无报告目录、无 budget.json）', () => {
  const root = fullFixture()
  try {
    const markerFile = join(realRuleDir(root), 'rule-hash.json')
    const markerBefore = readFileSync(markerFile, 'utf8')
    const r = runReport(root, '--model', REAL_MODEL, '--init', '--spec-version', 'v1', '--budget', '0')
    assert.equal(r.status, 2)
    assert.equal(existsSync(join(realRuleDir(root), 'execution', 'eval-run.json')), false)
    assert.equal(existsSync(join(root, 'docs', 'reports', 'evaluation', 'rule')), false)
    assert.equal(readFileSync(markerFile, 'utf8'), markerBefore, '标记不得被改写')
  } finally { rmSync(root, { recursive: true, force: true }) }
})
