// rule-report-part19.test.mjs —— 从 rule-report.test.mjs 拆分出的第 19/24 片（用例体逐字未改）。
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

test('SLOW：3 并发 9/12 min 都不 SLOW，且耗时段写 3 并发，10–13 min', () => {
  for (const roundMs of [540000, 720000]) {
    const { root, reportRel } = seedTimedRound({ peak: 3, roundMs })
    try {
      const md = renderSeeded(root, reportRel)
      assert.doesNotMatch(md, /SLOW/)
      assert.match(md, /3 并发，10[–-]13 min/)
    } finally { rmSync(root, { recursive: true, force: true }) }
  }
})

test('session-timeout 观察项：deviations 有 session-timeout → roundGates.timeouts 计数并进报告', () => {
  const seeded = seedTimedRound({ peak: 4, roundMs: 600000 })
  try {
    const execDir = join(seeded.root, 'data', 'docgen', 'models', 'rules', 'jsons', REAL_RULE, 'execution')
    writeFileSync(join(execDir, 'deviations.json'), JSON.stringify({ rule: REAL_RULE, items: [
      { kind: 'session-timeout', sessionId: 'S1', slotKind: 'exec', elapsedMs: 130000, expectedMs: 120000 },
      { kind: 'other', note: '不参与计数' },
    ] }))
    const gates = roundGates(seeded.root, REAL_RULE, join(seeded.root, seeded.reportRel))
    assert.equal(gates.timeouts, 1)
    const md = renderSeeded(seeded.root, seeded.reportRel)
    assert.match(md, /观察项 session-timeout/)
  } finally { rmSync(seeded.root, { recursive: true, force: true }) }
})
