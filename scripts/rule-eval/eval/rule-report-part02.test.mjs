// rule-report-part02.test.mjs —— 从 rule-report.test.mjs 拆分出的第 2/24 片（用例体逐字未改）。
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

test('已完成轮再次 --init → 幂等：目录与 startedAt 不变（TC-RD-07）', () => {
  const root = fullFixture()
  try {
    assert.equal(runReport(root, '--model', REAL_MODEL, '--init').status, 0)
    ageRound(root)
    const fin = runReport(root, '--model', REAL_MODEL, '--finish')
    assert.equal(fin.status, 0, `${fin.stdout}${fin.stderr}`)
    const before = pointerOf(root)
    const dirs = readdirSync(join(root, 'docs', 'reports', 'evaluation', 'rule')).sort()
    const again = runReport(root, '--model', REAL_MODEL, '--init')
    assert.equal(again.status, 0, `${again.stdout}${again.stderr}`)
    const after = pointerOf(root)
    assert.deepEqual(readdirSync(join(root, 'docs', 'reports', 'evaluation', 'rule')).sort(), dirs)
    assert.equal(after.startedAt, before.startedAt)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('放弃轮普通重生成：不复用已放弃的旧目录，另建戳目录', () => {
  const root = fullFixture()
  try {
    assert.equal(runReport(root, '--model', REAL_MODEL, '--init').status, 0)
    const created = pointerOf(root).reportDir
    const oldName = `19990101000000-${REAL_RULE}-four-dim`
    const oldRel = `docs/reports/evaluation/rule/${oldName}`
    renameSync(join(root, created), join(root, oldRel))
    // 新三层布局迁出后，清掉残留的 <rule>/<version> 空壳，避免 readdir 断言被容器目录干扰
    rmSync(join(root, 'docs', 'reports', 'evaluation', 'rule', REAL_RULE), { recursive: true, force: true })
    writeFileSync(pointerFile(root), JSON.stringify({ ...readJsonAt(pointerFile(root)), reportDir: oldRel }, null, 2))
    assert.equal(runReport(root, '--model', REAL_MODEL, '--abandon').status, 0)
    runReport(root, '--model', REAL_MODEL)
    const dirs = readdirSync(join(root, 'docs', 'reports', 'evaluation', 'rule')).sort()
    assert.equal(dirs.length, 2, `应新建本次戳目录，实际：${dirs.join('、')}`)
    assert.ok(dirs.includes(oldName), '旧（放弃轮）目录仍在')
    assert.equal(existsSync(join(root, oldRel, `rule-four-dim-report-${REAL_MODEL}.md`)), false, '放弃轮目录不得被重生成写回')
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('--add-credits 缺 --credits → exit 2 并提示必填', () => {
  const root = fullFixture()
  try {
    assert.equal(runReport(root, '--model', REAL_MODEL, '--init', '--spec-version', 'v1', '--budget', '50').status, 0)
    const r = runReport(root, '--model', REAL_MODEL, '--add-credits', '--session-id', 'S1')
    assert.equal(r.status, 2)
    assert.match(r.stderr, /--credits 必填/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})
