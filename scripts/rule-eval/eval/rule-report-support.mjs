// 由 rule-report.test.mjs 拆分出的共享声明（拆分目的：让顶层 test 块分到多个测试进程并行执行）。
// 语义与原文件逐字一致——本文件只把非 test 的顶层声明集中到这里，供各分片 import。
// rule-report 测试：配置定位 / 缺件判定 / 两池合并 / 报告渲染
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { cpSync, copyFileSync, existsSync, appendFileSync, mkdtempSync, mkdirSync, readdirSync, renameSync, statSync, writeFileSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'
import { locateConfig, assertReady, loadInputs, buildTables, renderReport, buildExecutionSection, buildUnderstandingSection, locateReviewData, extractJsonObject, semanticGate, performanceStats, batchSuspect, renderFactBlock, stabilityCount, perfScopeText, p99Note, factGate, overallStatus, answerTokenStats, replaySlimStats, roundMetaOf, roundDurationOf, independenceSummary, statusWithGates, segmentSpans, collectIndependence, roundGates, renderPerfRows, roundPeakOf } from './rule-report.mjs'
import { migrateRule } from './rule-run.mjs'

// 中断兜底清扫：本组夹具用 mkdtempSync(tmpdir(), 'rule-report-*' / 'rule-slim-*')，
// 进程被中断（Ctrl+C / 超时）时走不到 finally，实测残留累积到 406 个目录 / 8 MB。
// 这些目录名不带 pid、无法判活，故只按年龄清（两小时前的）：活跃夹具都是秒级，不会误删。
const TMP_STALE_MS = 2 * 60 * 60 * 1000
for (const ent of readdirSync(tmpdir(), { withFileTypes: true })) {
  if (!/^rule-(report|slim)-/.test(ent.name)) continue
  const p = join(tmpdir(), ent.name)
  try {
    if (Date.now() - statSync(p).mtimeMs > TMP_STALE_MS) rmSync(p, { recursive: true, force: true })
  } catch { /* 并发用例可能刚删掉，忽略 */ }
}

export const TEMPLATE = readFileSync(fileURLToPath(new URL('../../../skills/rule-eval/assets/report-template.md', import.meta.url)), 'utf8')




export function fixture({ ready = true } = {}) {
  const root = mkdtempSync(join(tmpdir(), 'rule-report-'))
  const write = (rel, text) => {
    const p = join(root, rel)
    mkdirSync(dirname(p), { recursive: true })
    writeFileSync(p, text)
  }
  write('output/rules/demo.md', '# demo\n')
  write('skills/rule-eval/assets/report-template.md', TEMPLATE)
  write('data/docgen/models/rules/evals/common/cases.json', JSON.stringify({ cases: [{ id: 'M1', kind: 'judge', scenario: '判断示例', expect: { trigger: 'yes', verdict: 'pass', violations: [] } }] }))
  write('data/docgen/models/rules/jsons/demo/eval/cases.json', JSON.stringify({ cases: [{ id: 'W1', kind: 'write', scenario: '写作示例', require: { anchor: 'path', applicability: true, target: true } }] }))
  if (ready) {
    write('data/docgen/models/rules/evals/common/answers.json', JSON.stringify({ answers: [{ id: 'M1', trigger: 'yes', verdict: 'pass', violations: [] }] }))
    write('data/docgen/models/rules/jsons/demo/eval/answers.json', JSON.stringify({ answers: [{ id: 'W1', anchor: 'output/rules/demo.md:1', anchorQuote: '# demo', conclusion: 'demo 文件第 1 行是 # demo', claimSubject: 'demo', claimValue: '# demo', applicability: '本仓', target: '演示' }] }))
  }
  return root
}

export const DIMS = {
  R1: { passed: 1, total: 1, items: [{ id: 'M1', ok: true, reason: '' }] },
  R2: { passed: 1, total: 1, items: [{ id: 'W1', ok: true, reason: '' }] },
  R3: { passed: 1, total: 1, items: [{ id: 'W1', ok: true, reason: '' }] },
}
export const RESULT = {
  ok: true,
  failures: [],
  dimensions: DIMS,
  byScope: {
    common: { R1: DIMS.R1, R2: { passed: 0, total: 0, items: [] }, R3: { passed: 0, total: 0, items: [] } },
    specific: { R1: { passed: 0, total: 0, items: [] }, R2: DIMS.R2, R3: DIMS.R3 },
  },
  metrics: { chars: 10, lines: 2, bytes: 10, tokensBy4: 3, tokensUpper: 10 },
}























// ── 多模型支持（spec 多模型 §4.3 / §6 AC5）──
import { singleModelManifestView, manifestModels, evaluatedModels, completeModels, reportPathFor } from './rule-report.mjs'

/** byModel 双模型夹具：两份 manifest（理解度 2 题 × 2 模型、执行度 1 任务 × 2 模型）+ 各模型 runs */
export function multiModelFixture() {
  const root = mkdtempSync(join(tmpdir(), 'rule-report-mm-'))
  const write = (rel, obj) => {
    const p = join(root, rel)
    mkdirSync(dirname(p), { recursive: true })
    writeFileSync(p, JSON.stringify(obj, null, 2))
  }
  const uEntry = (status) => ({ status, runIds: [], attempts: 3, reasons: [] })
  const models = { DeepSeek: { statusCounts: { pass: 2 }, understandingScore: { passed: 2, failed: 0, applicable: 2, rate: 1 } }, GLM: { statusCounts: { failed: 2 }, understandingScore: { passed: 0, failed: 2, applicable: 2, rate: 0 } } }
  write('data/docgen/models/rules/jsons/demo/understanding/manifest.json', {
    rule: 'demo', version: 'v2', overall: 'fail', skipped: [], nodes: {},
    questions: { C01: { models: { DeepSeek: uEntry('pass'), GLM: uEntry('failed') } }, C02: { models: { DeepSeek: uEntry('pass'), GLM: uEntry('failed') } } },
    models,
  })
  write('data/docgen/models/rules/jsons/demo/execution/manifest.json', {
    rule: 'demo', version: 'v8', overall: 'fail', skipped: [],
    tasks: { T01: { models: { DeepSeek: { status: 'pass', runIds: [], runs: [], firstPass: true, submissionCount: 3 }, GLM: { status: 'failed', runIds: [], runs: [], firstPass: true, submissionCount: 3 } } } },
    models: { DeepSeek: { statusCounts: { pass: 1 }, executionScore: { passed: 5, applicable: 5, na: 0, rate: 1 } }, GLM: { statusCounts: { failed: 1 }, executionScore: { passed: 0, applicable: 5, na: 0, rate: 0 } } },
  })
  write('data/docgen/models/rules/jsons/demo/understanding/questions.json', { rule: 'demo', cases: [{ id: 'C01' }, { id: 'C02' }] })
  write('data/docgen/models/rules/jsons/demo/execution/tasks.json', { rule: 'demo', version: 'v8', tasks: [{ id: 'T01' }] })
  // 各模型一份带 token 的 run（防串账断言用）
  write('data/docgen/models/rules/jsons/demo/understanding/runs/20261120-v2/DeepSeek/C01-20261120-01.json', { runId: 'C01-20261120-01', modelId: 'DeepSeek', specVersion: 'v2', contextId: 'd1', tokenEstimate: 100, promptChars: 300, completionChars: 100 })
  write('data/docgen/models/rules/jsons/demo/understanding/runs/20261120-v2/GLM/C01-20261120-01.json', { runId: 'C01-20261120-01b', modelId: 'GLM', specVersion: 'v2', contextId: 'g1', tokenEstimate: 40, promptChars: 120, completionChars: 40 })
  return root
}








// ── 端到端总时长（§5 渲染）：round-meta.json 单模型圈定 ──

export const ROUND_META_REL = 'data/docgen/models/rules/jsons/demo/execution/round-meta.json'
export const EXEC_MANIFEST_REL = 'data/docgen/models/rules/jsons/demo/execution/manifest.json'

export function putExecManifest(root, version) {
  const p = join(root, EXEC_MANIFEST_REL)
  mkdirSync(dirname(p), { recursive: true })
  writeFileSync(p, JSON.stringify({ rule: 'demo', version, overall: 'fail', skipped: [], tasks: {} }, null, 2) + '\n')
}

export function renderModelReport(root, modelId) {
  const cfg = locateConfig(root, 'demo')
  const { cases, answers } = loadInputs(cfg)
  return renderReport({ cfg, root, result: RESULT, cases, answers, version: '0.2.2', generatedAt: '2026-11-14T00:00:00Z', snapshotPath: cfg.snapshot, model: modelId, modelId })
}

export function putRoundMeta(root, models) {
  const p = join(root, ROUND_META_REL)
  mkdirSync(dirname(p), { recursive: true })
  writeFileSync(p, JSON.stringify({ rule: 'demo', models }, null, 2) + '\n')
}

// ── 整轮 init / finish / abandon 与分段实测时长（spec §5 / §7 AC5、AC6、AC11–AC13）──
export const CLI = fileURLToPath(new URL('./rule-report.mjs', import.meta.url))
export const REPO = fileURLToPath(new URL('../../..', import.meta.url))
export const REAL_RULE = 'evidence-before-conclusion'
export const REAL_MODEL = 'DeepSeek-V4.1-Flash'
export const realRuleDir = (root) => join(root, 'data', 'docgen', 'models', 'rules', 'jsons', REAL_RULE)

/** 整仓最小子集：规则正文 + 该 rule 全部数据（含既有证据与标记）+ 公共题库 + 报告模板 */
export function fullFixture() {
  const root = mkdtempSync(join(tmpdir(), 'rule-report-full-'))
  mkdirSync(join(root, 'output', 'rules'), { recursive: true })
  copyFileSync(join(REPO, 'output', 'rules', `${REAL_RULE}.md`), join(root, 'output', 'rules', `${REAL_RULE}.md`))
  cpSync(join(REPO, 'output', 'agents'), join(root, 'output', 'agents'), { recursive: true })
  cpSync(join(REPO, 'data', 'docgen', 'models', 'rules', 'jsons', REAL_RULE), realRuleDir(root), { recursive: true })
  cpSync(join(REPO, 'data', 'docgen', 'models', 'rules', 'evals', 'common'), join(root, 'data', 'docgen', 'models', 'rules', 'evals', 'common'), { recursive: true })
  mkdirSync(join(root, 'skills', 'rule-eval', 'assets'), { recursive: true })
  copyFileSync(join(REPO, 'skills', 'rule-eval', 'assets', 'report-template.md'), join(root, 'skills', 'rule-eval', 'assets', 'report-template.md'))
  // 只保留 authored 配置与既有证据；去掉“运行期状态”（活动轮指针 / 计时），否则夹具会继承真实仓库的已收尾轮
  const base = realRuleDir(root)
  for (const rel of ['execution/eval-run.json', 'understanding/timing', 'execution/timing']) rmSync(join(base, ...rel.split('/')), { recursive: true, force: true })
  // 生成器指纹输入三文件（spec §4.3）
  for (const rel of ['src/docgen/builders/cli.ts', 'scripts/rule-eval/eval/rule-questions.mjs', 'scripts/rule-eval/eval/rule-baseline.mjs']) {
    const p = join(root, rel)
    mkdirSync(dirname(p), { recursive: true })
    writeFileSync(p, readFileSync(join(REPO, rel)))
  }
  return root
}

/**
 * 数据无关地合成「未证明」：给某题写 3 份同一 sessionId 的最新理解度 run。
 * 真实夹具的数据随评测轮次变化（可能已全部互异），不能拿它当断言前提。
 */
export function seedUnproven(root) {
  const base = join(realRuleDir(root), 'understanding')
  const ver = readJsonAt(join(base, 'manifest.json')).version
  const dir = join(base, 'runs', REAL_MODEL)
  const sample = readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .map((f) => readJsonAt(join(dir, f)))
    .find((r) => r?.questionId)
  assert.ok(sample, '夹具缺理解度 run，无法合成未证明样本')
  const at = new Date(Date.now() + 60000).toISOString()
  for (let i = 1; i <= 3; i += 1) {
    const runId = `${sample.questionId}-20990101-0${i}`
    writeFileSync(
      join(dir, `${runId}.json`),
      JSON.stringify({ ...sample, runId, sessionId: 'S-DUP', modelId: REAL_MODEL, specVersion: ver, executedAt: at }, null, 2),
    )
  }
  return sample.questionId
}

export const runReport = (root, ...extra) => spawnSync(process.execPath, [CLI, '--rule', REAL_RULE, '--root', root, ...extra], { encoding: 'utf8' })
export const readJsonAt = (p) => JSON.parse(readFileSync(p, 'utf8').replace(/^\uFEFF/, ''))
export const pointerOf = (root) => readJsonAt(join(realRuleDir(root), 'execution', 'eval-run.json'))
/** 把本轮开始时间前移，保证 durationMs 为正（同一毫秒内 init→finish 会触发差值 ≤ 0） */
export function ageRound(root, ms = 60000) {
  const p = join(realRuleDir(root), 'execution', 'eval-run.json')
  const ptr = readJsonAt(p)
  ptr.startedAt = new Date(Date.now() - ms).toISOString()
  writeFileSync(p, JSON.stringify(ptr, null, 2))
  // 真实流程里 run.json 与指针的 startedAt 同值（--init 一次写入）：模拟轮龄须同步改旧
  const runFile = join(root, ptr.reportDir, 'run.json')
  if (existsSync(runFile)) {
    const run = readJsonAt(runFile)
    if (run.startedAt) {
      run.startedAt = ptr.startedAt
      writeFileSync(runFile, JSON.stringify(run, null, 2))
    }
  }
}


export function stampOf(iso) {
  const d = new Date(iso)
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`
}



/** 证据目录（runs/submissions/replays/manifest 等）的文件相对路径 + mtime 快照，用于证明 abandon 不动证据 */
export function snapshotFiles(root) {
  const out = []
  const walk = (dir) => {
    if (!existsSync(dir)) return
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      const p = join(dir, e.name)
      if (e.isDirectory()) walk(p)
      else out.push([p.slice(root.length), readFileSync(p, 'utf8').length])
    }
  }
  for (const d of ['understanding/runs', 'execution/runs', 'execution/submissions', 'execution/replays']) walk(join(realRuleDir(root), d))
  return out.sort()
}




/** 四段各写一条打点；key 与 meta.kind 对应 segmentSpans */
export function seedFourSegments(root) {
  const base = realRuleDir(root)
  const at = new Date(Date.now() - 30000).toISOString()
  const put = (rel, key, kind) => {
    const p = join(base, rel)
    mkdirSync(dirname(p), { recursive: true })
    writeFileSync(p, JSON.stringify({ key, startedAt: at, meta: { kind } }, null, 2))
  }
  put('understanding/timing/batch-1.json', 'batch-1', 'understanding')
  put('execution/timing/T01-E1.json', 'T01-E1', 'exec')
  put('execution/timing/T01-20261123-01-R1.json', 'T01-20261123-01-R1', 'replay')
  put('execution/timing/stability-T01-v1.json', 'stability-T01-v1', 'stability')
}












// ── 积分预算门（spec §6 / --budget / --add-credits）──
export const reportFile = (root, model) => join(root, pointerOf(root).reportDir, `rule-four-dim-report-${model}.md`)









// ── Task 4：--reopen ──




// ── 预算门修复项：告警边界 / 幂等 init / 严格十进制 / 门返回值 / 必填与落盘 ──







// ── Task 5：报告独立性 / 调度行与分段并集 ──




// ── Task 5 修复轮：未完成段 / 独立性文本 / 损坏调度 / 应检对象播种 ──
/** 新路径四段各写一条已闭合区间（严格轮不带 legacy 回退，用于单独验证独立性门） */
export function seedRoundSegments(root, roundId) {
  const base = realRuleDir(root)
  const startedAt = new Date(Date.now() - 30000).toISOString()
  const endedAt = new Date(Date.now() - 20000).toISOString()
  for (const [sub, kind, sid] of [['understanding', 'understanding', 'S-under'], ['execution', 'exec', 'S-exec'], ['execution', 'replay', 'S-replay'], ['execution', 'stability', 'S-stability']]) {
    const dir = join(base, sub, 'timing', REAL_MODEL, roundId, kind)
    mkdirSync(dir, { recursive: true })
    writeFileSync(join(dir, `${sid}.json`), JSON.stringify({ modelId: REAL_MODEL, roundId, kind, sessionId: sid, intervals: [{ startedAt, endedAt }] }))
  }
}








// ── 收尾后单独重生成 / 独立性按 runId / abandon 清槽 / BUDGET_WARN ──
export const EXEC_CLI = fileURLToPath(new URL('./rule-exec.mjs', import.meta.url))
export const pointerFile = (root) => join(realRuleDir(root), 'execution', 'eval-run.json')
export const pickLines = (md, re) => md.split('\n').filter((l) => re.test(l))










// ── Task 6：SLOW 与「段 ≤ 轮」 ──
export function seedTimedRound({ peak = 4, roundMs = 600000, offsetStartMs = 0, intervalMs = null }) {
  const root = fullFixture()
  const base = new Date('2026-01-01T00:00:00.000Z').getTime()
  const iso = (ms) => new Date(base + ms).toISOString()
  const reportRel = `docs/reports/evaluation/rule/20260101000000-${REAL_RULE}-four-dim`
  const roundId = basename(reportRel)
  const ruleBase = `data/docgen/models/rules/jsons/${REAL_RULE}`
  // 真实布局（lib/timing.mjs timingFileFor）：<sub>/timing/<modelId>/<roundId>/<kind>/<sessionId>.json，记录含 intervals 数组
  const entries = []
  const add = (sub, kind, sessionId) => entries.push({ sub, kind, sessionId, startedAt: iso(offsetStartMs), endedAt: iso(offsetStartMs + 1000) })
  for (const k of ['Q1', 'Q2', 'Q3', 'Q4', 'batch1', 'batch2', 'batch3', 'T-01', 'T-02', 'T-03', 'T-04', 'T-05', 'T-06']) add('understanding', 'understanding', k)
  for (const t of ['T01', 'T02', 'T03', 'T04']) {
    for (const i of ['1', '2', '3']) add('execution', 'exec', `${t}-${i}`)
    for (const i of ['1', '2', '3']) for (const r of ['R1', 'R2', 'R3']) add('execution', 'replay', `${t}-${i}-${r}`)
  }
  for (const k of ['ST-01', 'ST-02', 'ST-03', 'ST-04']) add('execution', 'stability', k)
  if (intervalMs != null) for (const e of entries) e.endedAt = new Date(Date.parse(e.startedAt) + intervalMs).toISOString()
  const write = (rel, obj) => { const p = join(root, rel); mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, JSON.stringify(obj)) }
  for (const e of entries) write(`${ruleBase}/${e.sub}/timing/${REAL_MODEL}/${roundId}/${e.kind}/${e.sessionId}.json`, { modelId: REAL_MODEL, roundId, kind: e.kind, sessionId: e.sessionId, intervals: [{ startedAt: e.startedAt, endedAt: e.endedAt }] })
  write(join(reportRel, 'run.json'), { rule: REAL_RULE, model: REAL_MODEL, startedAt: iso(0), finishedAt: iso(roundMs), durationMs: roundMs, strictIndependence: true })
  write(`data/docgen/models/rules/jsons/${REAL_RULE}/execution/scheduling.json`, {
    rule: REAL_RULE, model: REAL_MODEL, limit: 4, active: [], peak,
    events: [
      { action: 'acquire', sessionId: 'S1', at: iso(1000) },
      { action: 'acquire', sessionId: 'S2', at: iso(1100) },
      { action: 'acquire', sessionId: 'S3', at: iso(1200) },
      { action: 'acquire', sessionId: 'S4', at: iso(1300) },
      { action: 'release', sessionId: 'S1', at: iso(roundMs - 1000) },
      { action: 'release', sessionId: 'S2', at: iso(roundMs - 1000) },
      { action: 'release', sessionId: 'S3', at: iso(roundMs - 1000) },
      { action: 'release', sessionId: 'S4', at: iso(roundMs - 1000) },
    ].filter((e) => (peak >= 4 ? true : !['S4'].includes(e.sessionId))),
  })
  return { root, reportRel, base }
}

// 与 generateReports 渲染路径一致：分段按轮窗口钳制后渲染 perf 行
export const renderSeeded = (root, reportRel) => {
  const cfg = locateConfig(root, REAL_RULE)
  const { cases, answers } = loadInputs(cfg)
  const reportDir = join(root, reportRel)
  const run = JSON.parse(readFileSync(join(reportDir, 'run.json'), 'utf8'))
  const seg = segmentSpans({ root, rule: REAL_RULE, modelId: REAL_MODEL, roundId: basename(reportRel), now: new Date(run.finishedAt), legacy: false, window: { start: Date.parse(run.startedAt), end: Date.parse(run.finishedAt) } })
  return renderReport({ cfg, root, result: RESULT, cases, answers, version: 'v9', generatedAt: '2026-01-01T00:00:00Z', snapshotPath: cfg.snapshot, model: REAL_MODEL, modelId: REAL_MODEL, reportDir, perfRows: renderPerfRows(run, seg.spans), incomplete: seg.incomplete, roundGates: roundGates(root, REAL_RULE, reportDir) })
}







// ── TC-RPT：调度模式 / 性能归因 / SLOW（D-04）──
export const rptIso = (ms) => new Date(Date.parse('2026-01-01T00:00:00.000Z') + ms).toISOString()
export const writeRptSched = (root, { peak, sessions }) =>
  writeFileSync(join(realRuleDir(root), 'execution', 'scheduling.json'), JSON.stringify({
    limit: 4,
    active: [],
    peak,
    events: sessions.flatMap((s, i) => [
      { action: 'acquire', sessionId: s, at: rptIso(1000 + i) },
      { action: 'release', sessionId: s, at: rptIso(2000 + i) },
    ]),
  }))









// ── TC-BUD：预算与积分（FR-03 / FR-07）──
export const budgetPath = (root) => join(root, pointerOf(root).reportDir, 'budget.json')








