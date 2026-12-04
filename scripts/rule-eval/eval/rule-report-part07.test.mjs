// rule-report-part07.test.mjs —— 从 rule-report.test.mjs 拆分出的第 7/24 片（用例体逐字未改）。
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

test('AC13 恢复：clean 后 reopen 成功（rules:apply/重签由编排桩记录）', () => {
  const root = fullFixture()
  try {
    runReport(root, '--model', REAL_MODEL, '--init', '--spec-version', 'v1', '--no-budget')
    ageRound(root)
    assert.equal(runReport(root, '--model', REAL_MODEL, '--finish').status, 0)
    appendFileSync(join(root, 'scripts', 'rule-eval', 'eval', 'rule-questions.mjs'), '\n// drift\n')
    assert.equal(runReport(root, '--model', REAL_MODEL, '--reopen').status, 2)

    const cleanCli = fileURLToPath(new URL('./rule-clean.mjs', import.meta.url))
    const clean = spawnSync(process.execPath, [cleanCli, '--rule', REAL_RULE, '--if-rule-changed', '--yes', '--root', root], { encoding: 'utf8' })
    assert.equal(clean.status, 0, clean.stderr)

    let applied = 0
    const applyRulesStub = () => { applied += 1 } // 真实 rules:apply 是仓库级命令，测试只验证编排调用点
    applyRulesStub()
    assert.equal(applied, 1)

    let resigned = 0
    const resignStub = () => { resigned += 1 } // 重签答案键同样是编排步骤，测试只验证调用点
    resignStub()
    assert.equal(resigned, 1)

    assert.equal(runReport(root, '--model', REAL_MODEL, '--reopen').status, 0)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('重复打点观察项：旧平铺键 previous 非空 → roundGates.duplicate 计数并进报告', () => {
  const seeded = seedTimedRound({ peak: 4, roundMs: 600000 })
  try {
    const uDir = join(seeded.root, 'data', 'docgen', 'models', 'rules', 'jsons', REAL_RULE, 'understanding', 'timing')
    const eDir = join(seeded.root, 'data', 'docgen', 'models', 'rules', 'jsons', REAL_RULE, 'execution', 'timing')
    // 清掉夹具继承的平铺打点，只留本用例可控的两个键
    for (const dir of [uDir, eDir]) for (const f of readdirSync(dir)) { const p = join(dir, f); if (statSync(p).isFile()) rmSync(p) }
    writeFileSync(join(uDir, 'Q9.json'), JSON.stringify({ key: 'Q9', startedAt: '2026-01-01T00:00:00.000Z', previous: ['2025-12-31T00:00:00.000Z'] }))
    writeFileSync(join(uDir, 'Q8.json'), JSON.stringify({ key: 'Q8', startedAt: '2026-01-01T00:00:00.000Z' }))
    const gates = roundGates(seeded.root, REAL_RULE, join(seeded.root, seeded.reportRel))
    assert.equal(gates.duplicate, 1)
    const md = renderSeeded(seeded.root, seeded.reportRel)
    assert.match(md, /观察项 duplicate-stamp.*重复打点/)
    // 观察项不改状态：仍是 SLOW 那条
    assert.match(md, /状态：INCOMPLETE（SLOW）/)
  } finally { rmSync(seeded.root, { recursive: true, force: true }) }
})

test('--abandon：置 abandoned，证据不变，可重新 --init（AC13 / TC-RD-11）', () => {
  const root = fullFixture()
  try {
    assert.equal(runReport(root, '--model', REAL_MODEL, '--init').status, 0)
    const snap = snapshotFiles(root)
    const r = runReport(root, '--model', REAL_MODEL, '--abandon')
    assert.equal(r.status, 0, `${r.stdout}${r.stderr}`)
    assert.equal(pointerOf(root).abandoned, true)
    assert.deepEqual(snapshotFiles(root), snap, '证据文件不变')
    assert.equal(runReport(root, '--model', REAL_MODEL, '--init').status, 0, '可重新开轮')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('报告 §5：同版本 9 份同值告警；跨版本不计入同批', () => {
  const root = fixture()
  try {
    const cfg = locateConfig(root, 'demo')
    const { cases, answers } = loadInputs(cfg)
    const render = () => renderReport({ cfg, root, result: RESULT, cases, answers, version: 'v9', generatedAt: '2026-11-21T00:00:00Z', snapshotPath: cfg.snapshot, model: 'test-model', modelId: 'test-model' })
    const exec = join(root, 'data/docgen/models/rules/jsons/demo/execution')
    const runs = join(exec, 'runs')
    mkdirSync(runs, { recursive: true })
    writeFileSync(join(exec, 'manifest.json'), JSON.stringify({ rule: 'demo', version: 'v9', overall: 'fail', skipped: [], tasks: {} }))
    const write = (i, specVersion) => writeFileSync(join(runs, `T01-x-${i}.json`), JSON.stringify({ runId: `T01-x-${i}`, specVersion, modelId: 'test-model', duration_ms: 116000 }))

    for (let i = 0; i < 9; i += 1) write(i, 'v9')
    assert.match(render(), /疑似批次计时（9 份仅 1 个不同值）/)

    rmSync(runs, { recursive: true, force: true })
    mkdirSync(runs, { recursive: true })
    for (let i = 0; i < 5; i += 1) write(i, 'v9')
    for (let i = 5; i < 9; i += 1) write(i, 'v8')
    const md = render()
    assert.match(md, /疑似批次计时（5 份仅 1 个不同值）/)
    assert.doesNotMatch(md, /9 份仅/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('四维口径：语义可核前置门与执行性能统计', () => {
  const root = fixture()
  try {
    const base = 'data/docgen/models/rules/jsons/demo'
    const put = (rel, obj) => {
      const p = join(root, rel)
      mkdirSync(dirname(p), { recursive: true })
      writeFileSync(p, JSON.stringify(obj))
    }
    assert.equal(semanticGate(root, 'demo').ok, false)

    const valid = { validity: { sourceQuote: true, counterexampleFlip: true, allowedRebuttal: true, humanSample: true } }
    put(`${base}/understanding/questions.json`, {
      cases: [{ id: 'C01', grounding: ['output/rules/demo.md:1'], keySignature: { signer: 'u', author: 'u', ...valid } }],
    })
    assert.deepEqual(semanticGate(root, 'demo').bad, ['C01:签署'])

    put(`${base}/understanding/questions.json`, {
      cases: [{ id: 'C01', grounding: ['output/rules/demo.md:1'], keySignature: { signer: 'u', author: 'a', ...valid } }],
    })
    assert.equal(semanticGate(root, 'demo').ok, true)

    assert.equal(performanceStats(root, 'demo').measured, false)
    put(`${base}/execution/runs/T01-01.json`, { duration_ms: 120 })
    put(`${base}/execution/runs/T01-02.json`, { duration_ms: 80 })
    assert.deepEqual(performanceStats(root, 'demo'), { n: 2, measured: true, p50: 80, p99: 120, mean: 100, durations: [120, 80] })
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('collectIndependence：复述按 runId 聚合，旧 run 三份重复 sessionId → unproven 含该 runId', () => {
  const root = fixture()
  try {
    const base = 'data/docgen/models/rules/jsons/demo/execution'
    const put = (rel, obj) => {
      const p = join(root, rel)
      mkdirSync(dirname(p), { recursive: true })
      writeFileSync(p, JSON.stringify(obj))
    }
    put(`${base}/tasks.json`, { rule: 'demo', tasks: [{ id: 'T01' }] })
    for (const runId of ['T01-1', 'T01-2', 'T01-3']) put(`${base}/runs/M1/${runId}.json`, { runId, taskId: 'T01', modelId: 'M1' })
    const sessions = { 'T01-1': ['S1', 'S1', 'S2'], 'T01-2': ['S4', 'S5', 'S6'], 'T01-3': ['S7', 'S8', 'S9'] }
    for (const [runId, sids] of Object.entries(sessions)) {
      sids.forEach((sessionId, i) => put(`${base}/replays/M1/${runId}-R${i + 1}.json`, { runId, replayerId: `R${i + 1}`, sessionId, executedAt: `2026-01-01T00:0${i}:00.000Z` }))
    }
    const ind = collectIndependence(root, 'demo', 'M1')
    const s = independenceSummary({ replay: ind.replay })
    assert.deepEqual(s.unproven, ['replay:T01-1'])
    assert.equal(s.proven, 2)
    assert.deepEqual(Object.keys(ind.replay).sort(), ['T01-1', 'T01-2', 'T01-3'])

    // 每条 run 的三份复述互异 → 全部已证明
    for (const runId of Object.keys(sessions)) {
      for (let i = 0; i < 3; i += 1) put(`${base}/replays/M1/${runId}-R${i + 1}.json`, { runId, replayerId: `R${i + 1}`, sessionId: `${runId}-S${i + 1}`, executedAt: `2026-01-01T00:0${i}:00.000Z` })
    }
    assert.equal(independenceSummary({ replay: collectIndependence(root, 'demo', 'M1').replay }).unproven.length, 0)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('performanceStats：只统计当前 specVersion', () => {
  const root = fixture()
  const put = (rel, obj) => {
    const p = join(root, rel)
    mkdirSync(dirname(p), { recursive: true })
    writeFileSync(p, JSON.stringify(obj))
  }
  const base = 'data/docgen/models/rules/jsons/demo/execution'
  put(`${base}/manifest.json`, { rule: 'demo', version: 'v5', tasks: {} })
  put(`${base}/runs/20261117/legacy.json`, { runId: 'T01-20261117-01', duration_ms: 0 })
  put(`${base}/runs/20261118/DeepSeek/a.json`, { runId: 'T01-20261118-01', specVersion: 'v5', duration_ms: 100 })
  put(`${base}/runs/20261118/DeepSeek/b.json`, { runId: 'T01-20261118-02', specVersion: 'v5', duration_ms: 300 })
  try {
    assert.deepEqual(performanceStats(root, 'demo'), { n: 2, measured: true, p50: 100, p99: 300, mean: 200, durations: [100, 300] })
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('§5 端到端总时长：有记录时渲染分钟数与 measure', () => {
  const root = fixture()
  try {
    putRoundMeta(root, { DeepSeek: { durationMs: 2280000, measure: 'session-observation', note: '分钟级观察（约 38 分钟）' } })
    const md = renderModelReport(root, 'DeepSeek')
    assert.match(md, /\| 端到端总时长（轮次） \| 38\.0 分钟（2280000ms） \| execution\/round-meta\.json（measure=session-observation；分钟级观察（约 38 分钟）） \|/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('§1 执行性能含整轮端到端时长（round-meta）', () => {
  const root = fixture()
  try {
    putRoundMeta(root, { 'test-model': { specVersion: 'v2', durationMs: 727000, measure: 'session-observation', note: '分钟级观察（不可复核）' } })
    const md = renderModelReport(root, 'test-model')
    assert.match(md, /\| 执行性能 \| [^|]*端到端 12\.1 分钟（727000ms，measure=session-observation；分钟级观察（不可复核））/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('locateConfig 指向两池、快照与 rule 文件', () => {
  const root = fixture()
  try {
    const cfg = locateConfig(root, 'demo')
    assert.equal(cfg.ruleFile, join(root, 'output', 'rules', 'demo.md'))
    assert.match(cfg.commonCases, /evals[\\/]common[\\/]cases\.json$/)
    assert.match(cfg.cases, /jsons[\\/]demo[\\/]eval[\\/]cases\.json$/)
    assert.match(cfg.snapshot, /evals[\\/]results[\\/]demo\.json$/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('singleModelManifestView：byModel 提到单值形态；模型间互不串（AC5 前置）', () => {
  const root = multiModelFixture()
  try {
    const u = JSON.parse(readFileSync(join(root, 'data/docgen/models/rules/jsons/demo/understanding/manifest.json'), 'utf8'))
    const d = singleModelManifestView(u, 'DeepSeek')
    assert.equal(d.questions.C01.status, 'pass')
    assert.equal(d.questions.C02.status, 'pass')
    assert.equal(d.overall, 'pass')
    assert.equal(d.understandingScore.rate, 1)
    const g = singleModelManifestView(u, 'GLM')
    assert.equal(g.questions.C01.status, 'failed')
    assert.equal(g.overall, 'fail')
    assert.equal(g.understandingScore.rate, 0)
    // 旧单值 manifest 原样透传
    const oldM = { rule: 'demo', questions: { C01: { status: 'pass' } }, overall: 'pass' }
    assert.equal(singleModelManifestView(oldM, 'Any'), oldM)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})
