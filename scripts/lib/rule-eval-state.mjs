// rule-eval 状态判定库（只读）：配置 / 标记 / 证据 / 报告 / 锁 → 14 态之一 + next
// spec：docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { basename, join } from 'node:path'
import { checkQuestions } from '../../tools/docgen/models/rules/verify/question-check.mjs'
import { reportRoundDirs } from './report-dirs.mjs'

const readJson = (p) => JSON.parse(readFileSync(p, 'utf8').replace(/^\uFEFF/, ''))
const isFile = (p) => existsSync(p) && statSync(p).isFile()
const isDir = (p) => existsSync(p) && statSync(p).isDirectory()
const listNames = (p) => (isDir(p) ? readdirSync(p) : [])
const listModelDirs = (p) => (isDir(p) ? readdirSync(p, { withFileTypes: true }).filter((e) => e.isDirectory() && e.name !== 'superseded').map((e) => join(p, e.name)) : [])
const readJsonIf = (p) => {
  if (!isFile(p)) return null
  try { return readJson(p) } catch { return null }
}
const sha256 = (buf) => createHash('sha256').update(buf).digest('hex')
const walkFiles = (p) => (isDir(p) ? readdirSync(p, { recursive: true }).map((n) => join(p, String(n))).filter(isFile) : [])
const safeName = (s) => String(s ?? 'unknown').replace(/[^A-Za-z0-9._-]+/g, '-')

export const DATA_ROOT = (root, rule) => join(root, 'tools', 'docgen', 'models', 'rules', 'jsons', rule)
export const RULE_FILE = (root, rule) => join(root, 'rules', `${rule}.md`)

/** 四个产物目录（证据只认这些目录下的模型子目录） */
const MODEL_BASES = (base) => [
  join(base, 'understanding', 'runs'),
  join(base, 'execution', 'runs'),
  join(base, 'execution', 'submissions'),
  join(base, 'execution', 'replays'),
]

export function loadRuleState(root, rule, { reportStaleness = 'mtime', currentModel = null } = {}) {
  const base = DATA_ROOT(root, rule)
  const ruleFile = RULE_FILE(root, rule)
  const markerFile = join(base, 'rule-hash.json')
  const m = readMarkerSafe(markerFile)
  const ruleSha = isFile(ruleFile) ? sha256(readFileSync(ruleFile)) : null
  const authored = authoredState(root, rule)
  const evidence = evidenceState(base)
  const report = reportState(root, rule, evidence, reportStaleness, currentModel)
  const lock = readLock(root, rule)
  return {
    root, rule, authored, ruleSha, evidence, report, lock,
    marker: {
      present: m.present,
      sha256: m.marker?.sha256 ?? null,
      matches: Boolean(m.marker && ruleSha && m.marker.sha256 === ruleSha),
      malformed: m.malformed,
      path: markerFile,
    },
  }
}

/** 坏 JSON 不抛，返回 malformed */
function readMarkerSafe(p) {
  if (!isFile(p)) return { present: false, marker: null, malformed: false }
  try {
    const j = JSON.parse(readFileSync(p, 'utf8').replace(/^\uFEFF/, ''))
    if (!j || typeof j !== 'object' || Array.isArray(j)) return { present: true, marker: null, malformed: true }
    return { present: true, marker: j, malformed: false }
  } catch {
    return { present: true, marker: null, malformed: true }
  }
}

function authoredState(root, rule) {
  const paths = [
    `rules/${rule}.md`,
    `tools/docgen/models/rules/jsons/${rule}/understanding/questions.json`,
    `tools/docgen/models/rules/jsons/${rule}/understanding/leaves.json`,
    `tools/docgen/models/rules/jsons/${rule}/understanding/matrix.json`,
    `tools/docgen/models/rules/jsons/${rule}/execution/tasks.json`,
    `tools/docgen/models/rules/jsons/${rule}/eval/cases.json`,
    `tools/docgen/models/rules/jsons/${rule}/eval/answers.json`,
  ]
  const missing = paths.filter((p) => !isFile(join(root, p)))
  if (missing.length) return { ok: false, missing, invalid: false }
  try {
    const base = DATA_ROOT(root, rule)
    const q = readJson(join(base, 'understanding', 'questions.json'))
    const mat = readJson(join(base, 'understanding', 'matrix.json'))
    const index = readJsonIf(join(base, 'index.json'))
    const obligationCount = Array.isArray(index?.assert) ? index.assert.length : 6
    const factRuns = {}
    for (const c of q.cases ?? []) {
      for (const fact of c.facts ?? []) {
        if (!fact.runRef) continue
        const p = join(base, 'understanding', fact.runRef)
        if (isFile(p)) factRuns[fact.runRef] = readJson(p)
      }
    }
    const check = checkQuestions(q, mat, { factRuns, obligationCount })
    return { ok: check.ok, missing: [], invalid: !check.ok, findings: check.errors ?? [] }
  } catch {
    return { ok: false, missing: [], invalid: true }
  }
}

/** 模型来源 = 四个产物目录的模型子目录 ∪ 两份 manifest 模型键 ∪ round-meta.models */
function modelNames(base, uMan, eMan, roundMeta) {
  const names = new Set()
  for (const dir of MODEL_BASES(base)) for (const p of listModelDirs(dir)) names.add(basename(p))
  for (const j of [uMan, eMan]) {
    for (const t of Object.values(j?.questions ?? j?.tasks ?? {})) {
      for (const m of Object.keys(t?.models ?? {})) names.add(m)
    }
  }
  for (const m of Object.keys(roundMeta?.models ?? {})) names.add(m)
  return [...names].sort()
}

function findRunAny(base, runId) {
  for (const dir of [join(base, 'understanding', 'runs'), join(base, 'execution', 'runs')]) {
    if (!isDir(dir)) continue
    for (const n of readdirSync(dir, { recursive: true })) {
      if (String(n).endsWith(`${runId}.json`)) return join(dir, String(n))
    }
  }
  return null
}

const specVersionOfRun = (f) => {
  try { return readJson(f).specVersion ?? null } catch { return null }
}

export function completenessKind({ uEntries, eEntries, questionCount, skippedCount, taskCount, uVersion, eVersion, runLookup }) {
  const findings = []
  const check = (entry, isExec) => {
    if (!entry.status) findings.push('status 空')
    if (entry.status && entry.status !== 'out-of-spec') {
      if (!Array.isArray(entry.runIds) || entry.runIds.length !== 3) findings.push('runIds 不足 3')
      if (isExec) {
        if (!Array.isArray(entry.runs) || entry.runs.length !== 3) findings.push('runs 不足 3')
        if (!Array.isArray(entry.runs) || !entry.runs.every((r) => Array.isArray(r.replays) && r.replays.length === 3)) findings.push('复述不足 3')
        // stability 双读：judgeTask 新格式是数组 [{variant,verdict,sessionId}]，旧 manifest 是 {verdicts,...}
        const verdicts = Array.isArray(entry.stability)
          ? entry.stability.map((s) => s?.verdict)
          : entry.stability?.verdicts
        if (!(Array.isArray(verdicts) && verdicts.length === 3 && verdicts.every((v) => typeof v === 'string' && v.trim()))) findings.push('verdict 不足 3')
        if (entry.firstPass === undefined || entry.submissionCount === undefined) findings.push('派生字段缺')
      }
    }
  }
  uEntries.forEach((e) => check(e, false))
  eEntries.forEach((e) => check(e, true))
  const runSpecs = []
  const missingRefs = []
  for (const entry of [...uEntries, ...eEntries]) {
    for (const rid of entry.runIds ?? []) {
      const v = runLookup(rid)
      if (v === false) missingRefs.push(rid)
      else {
        runSpecs.push(v)
        if (v === null) findings.push('specVersion 缺')
      }
    }
  }
  const expected = [uVersion, eVersion].filter(Boolean)
  const stale = runSpecs.length > 0 && runSpecs.every((v) => v !== null && !expected.includes(v))
  const mixed = runSpecs.some((v) => v !== null && expected.includes(v)) && runSpecs.some((v) => v === null || !expected.includes(v))
  const complete = uEntries.length === questionCount - skippedCount && eEntries.length === taskCount && findings.length === 0 && !stale && !mixed && Boolean(uEntries.length || eEntries.length)
  const allPass = [...uEntries, ...eEntries].every((x) => x.status === 'pass' || x.status === 'out-of-spec')
  return { kind: missingRefs.length ? 'unknown' : stale ? 'stale' : complete ? 'complete' : (uEntries.length || eEntries.length) ? 'partial' : 'none', complete, allPass, findings }
}

function evidenceState(base) {
  const uMan = readJsonIf(join(base, 'understanding', 'manifest.json'))
  const eMan = readJsonIf(join(base, 'execution', 'manifest.json'))
  const questions = readJsonIf(join(base, 'understanding', 'questions.json'))
  const tasks = readJsonIf(join(base, 'execution', 'tasks.json'))
  const roundMeta = readJsonIf(join(base, 'execution', 'round-meta.json'))
  const qCases = questions?.cases ?? []
  const tTasks = tasks?.tasks ?? []

  const modelDirs = MODEL_BASES(base).flatMap(listModelDirs)
  const manifestFiles = [join(base, 'understanding', 'manifest.json'), join(base, 'execution', 'manifest.json')].filter(isFile)
  const any = modelDirs.length > 0 || manifestFiles.length > 0
  const mtimeSources = [...modelDirs.flatMap(walkFiles), ...manifestFiles]
  if (isFile(join(base, 'execution', 'round-meta.json'))) mtimeSources.push(join(base, 'execution', 'round-meta.json'))
  const mtimeMax = mtimeSources.reduce((max, p) => Math.max(max, statSync(p).mtimeMs), 0)

  const runLookup = (rid) => {
    const f = findRunAny(base, rid)
    if (!f) return false
    return specVersionOfRun(f)
  }

  const models = modelNames(base, uMan, eMan, roundMeta).map((model) => {
    const uEntries = qCases.map((c) => uMan?.questions?.[c.id]?.models?.[model]).filter(Boolean)
    const eEntries = tTasks.map((x) => eMan?.tasks?.[x.id]?.models?.[model]).filter(Boolean)
    const combined = completenessKind({
      uEntries, eEntries,
      questionCount: qCases.length,
      skippedCount: uMan?.skipped?.length ?? 0,
      taskCount: tTasks.length,
      uVersion: uMan?.version, eVersion: eMan?.version,
      runLookup,
    })
    const uOnly = completenessKind({
      uEntries, eEntries: [],
      questionCount: qCases.length,
      skippedCount: uMan?.skipped?.length ?? 0,
      taskCount: 0,
      uVersion: uMan?.version, eVersion: undefined,
      runLookup,
    })
    const eOnly = completenessKind({
      uEntries: [], eEntries,
      questionCount: 0,
      skippedCount: 0,
      taskCount: tTasks.length,
      uVersion: undefined, eVersion: eMan?.version,
      runLookup,
    })
    const section = (entries, r) => (entries.length === 0 ? 'none' : r.complete ? 'complete' : r.kind === 'stale' ? 'stale' : 'partial')
    return {
      model,
      kind: combined.kind,
      understanding: section(uEntries, uOnly),
      execution: section(eEntries, eOnly),
      verdict: combined.kind === 'complete' ? (combined.allPass ? 'pass' : 'fail') : 'unknown',
      specVersion: roundMeta?.models?.[model]?.specVersion ?? uMan?.version ?? tasks?.version ?? null,
      findings: combined.findings,
      evidence: {
        understandingRuns: uEntries.reduce((n, x) => n + (x.runIds?.length ?? 0), 0),
        executionRuns: eEntries.reduce((n, x) => n + (x.runIds?.length ?? 0), 0),
        submissions: walkFiles(join(base, 'execution', 'submissions', safeName(model))).length,
        replays: walkFiles(join(base, 'execution', 'replays', safeName(model))).length,
      },
    }
  })
  return { any, models, mtimeMax }
}

/** 单模型报告文件名：rule-four-dim-report-<safe>.md（撞名时追加 -<hash>） */
const reportFilePattern = (model) => new RegExp(`(^|/)rule-four-dim-report-${safeName(model).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(-[0-9a-z]+)?\\.md$`)

function reportState(root, rule, evidence, mode, currentModel = null) {
  if (!evidence.any) return { state: 'n/a', path: null, basis: mode, infer: currentModel ? 'model' : 'legacy' }
  const rounds = reportRoundDirs(root, rule)
  if (!rounds.length) return { state: 'missing', path: null, basis: mode, infer: currentModel ? 'model' : 'legacy' }
  const p = rounds.at(-1).path
  const files = walkFiles(p)
  const normalized = files.map((f) => f.replace(/\\/g, '/'))
  const completeModels = evidence.models.filter((m) => m.kind === 'complete').map((m) => m.model)

  // 本轮模型：显式 --current-model 优先；否则从最新轮 run.json.modelId 推断；都拿不到才退回旧判据
  let infer = 'model'
  let modelsToCheck
  if (currentModel) {
    if (!evidence.models.some((m) => m.model === currentModel)) {
      return { state: 'missing', path: p, basis: mode, infer: 'model' }
    }
    modelsToCheck = [currentModel]
  } else {
    const inferred = readJsonSafe(join(p, 'run.json'))?.modelId
    if (inferred) modelsToCheck = [inferred]
    else {
      infer = 'legacy'
      modelsToCheck = completeModels
    }
  }
  if (!files.length) return { state: 'stale', path: p, basis: mode, infer }
  // 只校验本轮模型：他轮 / 他模型的报告不算凑数
  if (modelsToCheck.some((model) => !normalized.some((f) => reportFilePattern(model).test(f)))) {
    return { state: 'stale', path: p, basis: mode, infer }
  }
  if (mode === 'existence') return { state: 'current', path: p, basis: 'existence', infer }
  const reportMtime = files.reduce((max, f) => Math.max(max, statSync(f).mtimeMs), 0)
  return { state: reportMtime >= evidence.mtimeMax ? 'current' : 'stale', path: p, basis: 'mtime', infer }
}

/** 容错读 JSON：坏文件 / 缺失返回 null */
function readJsonSafe(p) {
  try {
    return JSON.parse(readFileSync(p, 'utf8').replace(/^\uFEFF/, ''))
  } catch {
    return null
  }
}

function readLock(root, rule) {
  const p = join(root, 'tmp', 'rule-eval-locks', `${rule}.lock`)
  if (!isFile(p)) return { state: 'free', lockId: null, pid: null }
  try {
    const j = readJson(p)
    const alive = pidAlive(j.pid)
    const started = Date.parse(j.startedAt)
    const expired = !Number.isFinite(started) || Date.now() - started > 120 * 60 * 1000
    return { state: alive && !expired ? 'live' : 'stale', lockId: j.lockId ?? null, pid: j.pid ?? null }
  } catch {
    return { state: 'stale', lockId: null, pid: null, malformed: true }
  }
}

function pidAlive(pid) {
  if (!Number.isInteger(pid) || pid <= 0) return false
  try { process.kill(pid, 0); return true } catch (e) { return e.code === 'EPERM' }
}

export function classifyRule(s) {
  const rule = s.rule
  const clean = `node scripts/rule-clean.mjs --rule ${rule} --if-rule-changed`
  const runStatus = `node scripts/rule-run.mjs status --rule ${rule}`
  if (s.lock?.state === 'live') return { state: 'locked-live', next: [`# 锁：${s.lock.lockId ?? '未知'}；等待或清理`] }
  if (s.authored && !s.authored.ok) {
    if (s.authored.missing?.length) return { state: 'authored-missing', next: [`# 先补配置：${s.authored.missing.join('、')}`] }
    return { state: 'authored-invalid', next: ['# 先补配置：checkQuestions 未过'] }
  }
  if (s.lock?.state === 'stale') return { state: 'locked-stale', next: [`# 锁：${s.lock.lockId ?? '未知'}；等待或清理`] }
  if (s.marker?.malformed) return { state: 'marker-malformed', next: [`# 修/删 rule-hash.json：${s.marker.path}`] }
  if (s.marker?.present && !s.marker.matches) return { state: 'rule-changed', next: [clean] }
  if (!s.marker?.present) return { state: s.evidence?.any ? 'legacy-no-marker' : 'fresh', next: [clean] }
  if (!s.evidence?.any) return { state: 'ready', next: [`node scripts/rule-questions.mjs leaves --rule ${rule}`] }
  const models = s.evidence.models ?? []
  const kinds = models.map((m) => m.kind)
  if (kinds.includes('unknown')) return { state: 'unknown', next: ['# 人工排查：manifest 引用缺失 run'] }
  if (kinds.length && kinds.every((k) => k === 'none')) return { state: 'partial', next: [runStatus] }
  if (kinds.length && kinds.every((k) => k === 'stale')) return { state: 'stale-version', next: [runStatus] }
  const verdicts = models.map((m) => m.verdict)
  if (!verdicts.length) return { state: 'unknown', next: ['# 人工排查：证据存在但没有可识别的模型条目'] }
  if (verdicts.includes('fail')) return { state: 'evaluated-fail', next: [runStatus, `# 定点重跑：node scripts/rule-exec.mjs record / replay / judge --rule ${rule}`] }
  if (verdicts.some((v) => v !== 'pass')) return { state: 'partial', next: [runStatus] }
  return { state: 'evaluated-pass', next: [`node scripts/rule-report.mjs --rule ${rule}`] }
}
