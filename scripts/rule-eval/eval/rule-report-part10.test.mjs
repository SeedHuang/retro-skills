// rule-report-part10.test.mjs —— 从 rule-report.test.mjs 拆分出的第 10/24 片（用例体逐字未改）。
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

test('TC-BUD-03 超预算收尾 exit 0，报告 INCOMPLETE + BUDGET_EXCEEDED', () => {
  const root = fullFixture()
  try {
    assert.equal(runReport(root, '--model', REAL_MODEL, '--init', '--spec-version', 'v1', '--budget', '50').status, 0)
    assert.equal(runReport(root, '--model', REAL_MODEL, '--add-credits', '--session-id', 'S1', '--credits', '45').status, 0)
    assert.equal(runReport(root, '--model', REAL_MODEL, '--add-credits', '--session-id', 'S2', '--credits', '5').status, 0)
    ageRound(root)
    const fin = runReport(root, '--model', REAL_MODEL, '--finish')
    assert.equal(fin.status, 0, `${fin.stdout}${fin.stderr}`)
    assert.match(fin.stdout, /BUDGET_EXCEEDED/)
    const md = readFileSync(reportFile(root, REAL_MODEL), 'utf8')
    assert.match(md, /状态：INCOMPLETE/)
    assert.match(md, /BUDGET_EXCEEDED/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('TC-RPT-03 peak=1 → 串行（peak 1）', () => {
  const { root, reportRel } = seedTimedRound({ peak: 4, roundMs: 600000 })
  try {
    writeRptSched(root, { peak: 1, sessions: ['S1'] })
    assert.match(renderSeeded(root, reportRel), /^> 调度模式：串行（peak 1）$/m)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('--abandon 释放遗留激活槽：active 清空、事件含 session、下一轮可立刻占槽', () => {
  const root = fullFixture()
  const acquire = (sid) => spawnSync(process.execPath, [EXEC_CLI, 'slot-acquire', '--rule', REAL_RULE, '--model', REAL_MODEL, '--session-id', sid, '--kind', 'exec', '--root', root], { encoding: 'utf8' })
  try {
    assert.equal(runReport(root, '--model', REAL_MODEL, '--init').status, 0)
    assert.equal(acquire('AB1').status, 0)
    assert.equal(runReport(root, '--model', REAL_MODEL, '--abandon').status, 0)
    const sched = readJsonAt(join(realRuleDir(root), 'execution', 'scheduling.json'))
    assert.deepEqual(sched.active, [])
    assert.ok(sched.events.some((e) => e.sessionId === 'AB1' && ['stale-release', 'release'].includes(e.action)), '事件里要有该 session 的释放记录')
    assert.equal(pointerOf(root).abandoned, true)

    assert.equal(runReport(root, '--model', REAL_MODEL, '--init').status, 0)
    assert.equal(acquire('AB2').status, 0, '新轮可立刻占槽，不被遗留 active 顶掉')
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('BUDGET_WARN 由 budget.warnedAt 决定（重生成不漂移）', () => {
  const root = fixture()
  try {
    const cfg = locateConfig(root, 'demo')
    const { cases, answers } = loadInputs(cfg)
    const dir = join(root, 'docs', 'reports', 'evaluation', 'rule', '20260101000000-demo-four-dim')
    mkdirSync(dir, { recursive: true })
    const render = () => renderReport({ cfg, root, result: RESULT, cases, answers, version: 'v9', generatedAt: '2026-01-01T00:00:00Z', snapshotPath: cfg.snapshot, model: 'test-model', modelId: 'test-model', reportDir: dir })
    const entries = [{ credits: 5, estimated: false }]
    writeFileSync(join(dir, 'budget.json'), JSON.stringify({ limit: 50, spent: 5, warnedAt: '2026-01-01T00:00:00.000Z', entries }))
    assert.match(render(), /BUDGET_WARN/, '已告警轮重生成仍要保留告警')
    writeFileSync(join(dir, 'budget.json'), JSON.stringify({ limit: 50, spent: 5, warnedAt: null, entries }))
    assert.doesNotMatch(render(), /BUDGET_WARN/, '未到 90% 且未告警 → 不漂移出告警')
    writeFileSync(join(dir, 'budget.json'), JSON.stringify({ limit: 50, spent: 46, warnedAt: null, entries: [{ credits: 46, estimated: false }] }))
    assert.match(render(), /BUDGET_WARN/, '缺失 warnedAt 时回退 90% 计算')
    // 坏 budget.json 不阻断渲染：降级为「未设预算」，不得抛裸错让 CLI exit 1
    writeFileSync(join(dir, 'budget.json'), '{bad json')
    assert.match(render(), /未设预算/, '损坏 budget.json 应降级，不抛错')
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('AC13：迁移前后 §3/§4 数据行一致（§3 忽略最后一列证据）', () => {
  const root = mkdtempSync(join(tmpdir(), 'rule-report-migrate-'))
  const base = join(root, 'data', 'docgen', 'models', 'rules', 'jsons', 'demo')
  const put = (rel, obj) => {
    const p = join(base, rel)
    mkdirSync(dirname(p), { recursive: true })
    writeFileSync(p, JSON.stringify(obj, null, 2))
  }
  try {
    put('understanding/runs/20261121-v2/M1/C01-20261121-01.json', { runId: 'C01-20261121-01', questionId: 'C01', modelId: 'M1', specVersion: 'v2', contextId: 'c1' })
    put('understanding/questions.json', { rule: 'demo', cases: [{ id: 'C01' }] })
    put('understanding/leaves.json', { rule: 'demo', leaves: [{ leafId: 'L1', domain: 'D-锚' }] })
    put('understanding/matrix.json', { rule: 'demo', coverage: { covered: 1, leaves: 1, rate: 1 } })
    put('understanding/manifest.json', {
      rule: 'demo', version: 'v2', overall: 'pass', skipped: [],
      questions: { C01: { models: { M1: { status: 'pass', runIds: ['C01-20261121-01'], statusEvidence: { pass: 'runs/20261121-v2/M1/C01-20261121-01.json' }, attempts: 1, reasons: [] } } } },
    })
    put('execution/runs/20261121/M1/T01-20261121-01.json', { runId: 'T01-20261121-01', taskId: 'T01', modelId: 'M1', specVersion: 'v9', answer: {} })
    put('execution/tasks.json', { rule: 'demo', version: 'v9', tasks: [{ id: 'T01' }] })
    put('execution/manifest.json', {
      rule: 'demo', version: 'v9', overall: 'pass', skipped: [],
      tasks: { T01: { models: { M1: { status: 'pass', runIds: ['T01-20261121-01'], runs: [], firstPass: true, submissionCount: 0, reasons: [] } } } },
    })
    const before = { u: buildUnderstandingSection(root, 'demo', { modelId: 'M1' }), e: buildExecutionSection(root, 'demo', { modelId: 'M1' }) }
    migrateRule('demo', { root, yes: true })
    const after = { u: buildUnderstandingSection(root, 'demo', { modelId: 'M1' }), e: buildExecutionSection(root, 'demo', { modelId: 'M1' }) }
    const stripLastColumn = (text) => text.split(/\r?\n/).map((line) => {
      if (!line.startsWith('| ') || /^\|\s*-/.test(line)) return line
      const cells = line.split('|')
      return cells.slice(0, -2).join('|') + '|'
    }).join('\n')
    assert.equal(after.e, before.e)
    assert.equal(stripLastColumn(after.u), stripLastColumn(before.u))
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('总状态接线：一次通过门与两维 100% 放行线', () => {
  const root = fixture()
  try {
    const base = 'data/docgen/models/rules/jsons/demo'
    const put = (rel, obj) => {
      const p = join(root, rel)
      mkdirSync(dirname(p), { recursive: true })
      writeFileSync(p, JSON.stringify(obj))
    }
    const valid = { validity: { sourceQuote: true, counterexampleFlip: true, allowedRebuttal: true, humanSample: true } }
    put(`${base}/understanding/questions.json`, {
      cases: [
        { id: 'C01', covers: ['L-A'], grounding: ['output/rules/demo.md:1'], keySignature: { signer: 'u', author: 'a', ...valid } },
        { id: 'C02', covers: ['L-B'], grounding: ['output/rules/demo.md:1'], keySignature: { signer: 'u', author: 'a', ...valid } },
      ],
    })
    put(`${base}/understanding/leaves.json`, { rule: 'demo', leaves: [{ leafId: 'L-A' }, { leafId: 'L-B' }] })
    put(`${base}/understanding/manifest.json`, { rule: 'demo', overall: 'pass', skipped: [], questions: { C01: { status: 'pass' }, C02: { status: 'pass' } } })

    const row = { machine: { items: { factMatch: true } }, replays: ['R1', 'R2', 'R3'], selfErrors: [], replayErrors: [], mismatches: [], reasons: [] }
    const execManifest = (firstPass) => ({
      rule: 'demo',
      overall: 'pass',
      tasks: {
        T01: { status: 'pass', runs: [row, row, row], stability: { valid: true, verdicts: ['pass', 'pass', 'pass'], determinismOnly: false }, firstPass, submissionCount: 3, reasons: [] },
      },
    })

    put(`${base}/execution/manifest.json`, execManifest(true))
    assert.equal(overallStatus(root, 'demo', RESULT).status, 'PASS')

    // 一次通过门是前置门：第 2 次才通过 = 不合格，最终答案质量不影响判定
    put(`${base}/execution/manifest.json`, execManifest(false))
    assert.match(overallStatus(root, 'demo', RESULT).status, /一次通过未过（T01）/)

    // out-of-spec 只作观察记录：整题剔出，不进一次通过门（与 scoreExecution / refreshManifest 同口径）
    const withOutOfSpec = execManifest(true)
    withOutOfSpec.tasks.T09 = { status: 'out-of-spec', runs: [], firstPass: false, reasons: [] }
    put(`${base}/execution/manifest.json`, withOutOfSpec)
    assert.equal(overallStatus(root, 'demo', RESULT).status, 'PASS')

    // 理解度留一叶未判定（题不在 manifest）→ 不放行
    put(`${base}/understanding/manifest.json`, { rule: 'demo', overall: 'pass', skipped: [], questions: { C01: { status: 'pass' } } })
    assert.match(overallStatus(root, 'demo', RESULT).status, /理解度未判定 1 叶/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('§5 端到端总时长：按本轮 specVersion 圈定，旧轮记录不算本轮', () => {
  const root = fixture()
  try {
    putExecManifest(root, 'v9')
    putRoundMeta(root, { DeepSeek: { specVersion: 'v8', durationMs: 2280000, measure: 'session-observation', note: '旧轮' } })
    assert.match(renderModelReport(root, 'DeepSeek'), /\| 端到端总时长（轮次） \| 未度量 \|/)
    assert.equal(roundMetaOf(root, 'demo', 'DeepSeek', 'v9'), null)
    putRoundMeta(root, { DeepSeek: { specVersion: 'v9', durationMs: 2280000, measure: 'session-observation', note: '本轮' } })
    assert.match(renderModelReport(root, 'DeepSeek'), /38\.0 分钟（2280000ms）/)
    assert.equal(roundMetaOf(root, 'demo', 'DeepSeek', 'v9').specVersion, 'v9')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('§6 事实块稳定性样本：按 manifest 实际任务键取，不硬编码 T01–T03', () => {
  const root = fixture()
  try {
    const base = 'data/docgen/models/rules/jsons/demo/execution'
    const put = (rel, obj) => {
      const p = join(root, rel)
      mkdirSync(dirname(p), { recursive: true })
      writeFileSync(p, JSON.stringify(obj))
    }
    const entry = { status: 'pass', stability: { variants: ['a', 'b', 'c'], verdicts: ['pass', 'pass', 'pass'], valid: true, determinismOnly: false } }
    put(`${base}/manifest.json`, {
      rule: 'demo',
      version: 'v9',
      overall: 'pass',
      skipped: [],
      tasks: { X1: { models: { 'test-model': entry } }, X2: { models: { 'test-model': entry } }, X3: { models: { 'test-model': entry } } },
    })
    const md = renderModelReport(root, 'test-model')
    assert.match(md, /稳定性问法 3 个/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('manifestModels / evaluatedModels：byModel 枚举两模型（TC-REP-01 前置）', () => {
  const root = multiModelFixture()
  try {
    assert.deepEqual(evaluatedModels(root, 'demo'), ['DeepSeek', 'GLM'])
    assert.deepEqual(completeModels(root, 'demo'), ['DeepSeek', 'GLM'], '两模型题+任务都齐 → 都完整')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('§5 端到端总时长：无记录时显示未度量', () => {
  const root = fixture()
  try {
    const md = renderModelReport(root, 'DeepSeek')
    assert.match(md, /\| 端到端总时长（轮次） \| 未度量 \| run\.json（rule-report --finish 写入）或 execution\/round-meta\.json（legacy） \|/)
    assert.equal(roundMetaOf(root, 'demo', 'DeepSeek'), null)
    assert.equal(roundMetaOf(root, 'demo', undefined), null)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('completeModels：缺任务判定的模型被剔出（TC-REP-03）', () => {
  const root = multiModelFixture()
  try {
    const p = join(root, 'data/docgen/models/rules/jsons/demo/execution/manifest.json')
    const e = JSON.parse(readFileSync(p, 'utf8'))
    delete e.tasks.T01.models.GLM
    writeFileSync(p, JSON.stringify(e, null, 2))
    assert.deepEqual(completeModels(root, 'demo'), ['DeepSeek'])
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})
