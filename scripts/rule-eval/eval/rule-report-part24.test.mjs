// rule-report-part24.test.mjs —— 从 rule-report.test.mjs 拆分出的第 24/24 片（用例体逐字未改）。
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

test('--finish 后单独重生成：复用原报告目录，状态 / 四段时长 / 积分行与原轮一致', () => {
  const root = fullFixture()
  try {
    assert.equal(runReport(root, '--model', REAL_MODEL, '--init', '--budget', '50').status, 0)
    // 目录戳改成远古时间，确保收尾时的“新建戳目录”逻辑一定落在不同名字上
    const created = pointerOf(root).reportDir
    const oldName = `19990101000000-${REAL_RULE}-four-dim`
    const oldRel = `docs/reports/evaluation/rule/${oldName}`
    renameSync(join(root, created), join(root, oldRel))
    // 新三层布局迁出后，清掉残留的 <rule>/<version> 空壳，避免 readdir 断言被容器目录干扰
    rmSync(join(root, 'docs', 'reports', 'evaluation', 'rule', REAL_RULE), { recursive: true, force: true })
    writeFileSync(pointerFile(root), JSON.stringify({ ...readJsonAt(pointerFile(root)), reportDir: oldRel }, null, 2))
    assert.equal(runReport(root, '--model', REAL_MODEL, '--add-credits', '--session-id', 'S1', '--credits', '10').status, 0)
    seedRoundSegments(root, oldName)
    ageRound(root)
    assert.equal(runReport(root, '--model', REAL_MODEL, '--finish').status, 0, '带区间与预算的 strict 轮可以收尾')

    const file = join(root, oldRel, `rule-four-dim-report-${REAL_MODEL}.md`)
    const md1 = readFileSync(file, 'utf8')
    assert.match(md1, /实测 10 \/ 估算 0 \/ 上限 50/)
    const fourSeg = (md) => pickLines(md, /^\| (整轮|理解度|执行度|复述|稳定性) \|/)
    assert.ok(fourSeg(md1).every((l) => !l.includes('未完成')), '原轮四段应已实测')

    // 无 --init / --finish 的普通重生成：必须落回原目录，不新建戳目录
    runReport(root, '--model', REAL_MODEL)
    assert.equal(pointerOf(root).reportDir, oldRel)
    assert.deepEqual(readdirSync(join(root, 'docs', 'reports', 'evaluation', 'rule')), [oldName], '不得新建报告目录')
    const md2 = readFileSync(file, 'utf8')
    assert.deepEqual(pickLines(md2, /^> 状态：/), pickLines(md1, /^> 状态：/), '整体状态不得因重生成漂移')
    assert.deepEqual(fourSeg(md2), fourSeg(md1), '四段时长不得因重生成漂移')
    assert.deepEqual(pickLines(md2, /\| 积分 \|/), pickLines(md1, /\| 积分 \|/), '积分行不得因重生成漂移')

    // --out 指自定义目录：只改输出位置，roundId / 预算 / 四段仍取自活动轮
    const customFile = join(root, 'custom-out', 'one-model.md')
    const custom = runReport(root, '--model', REAL_MODEL, '--out', customFile)
    assert.ok(existsSync(customFile), `${custom.stdout}${custom.stderr}`)
    const md3 = readFileSync(customFile, 'utf8')
    assert.deepEqual(fourSeg(md3), fourSeg(md1), '--out 不得改变分段计时')
    assert.deepEqual(pickLines(md3, /\| 积分 \|/), pickLines(md1, /\| 积分 \|/), '--out 不得改变积分行')
  } finally { rmSync(root, { recursive: true, force: true }) }
})
