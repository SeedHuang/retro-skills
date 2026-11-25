#!/usr/bin/env node
// 运行 / 判定 / 状态机（spec §3.4 / §4.4–§4.6）：record / judge / status。
// 状态枚举沿 PRD §5；pass 的四条判定见 §3.3；gate 前置与校准出口见 §4.6。
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, unlinkSync, writeFileSync } from 'node:fs'
import { basename, dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { DOMAINS } from '../tools/docgen/models/rules/verify/predicates.mjs'
import { listJsonFiles } from './lib/scan.mjs'
import { readJsonDoc } from './lib/intake.mjs'
import { loadExecManifestByModel, computeExecPerModelStats } from './rule-exec.mjs'
import { durationMsOf, readStart } from './lib/timing.mjs'
import { appendDeviation, appendDeviationOnce } from './lib/deviations.mjs'
import { formatRunId, isLegacyRunId, nextRunSeq, parseRunId } from './lib/run-id.mjs'
import { isStrictRound, safeCurrentRoundId, sessionIdError, sessionStartedAt } from './lib/session.mjs'
// 交接件预检：answers.json 骨架与 --check 判定都走 handoff 单源
import { checkSkeleton } from './lib/handoff.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
const REPO = resolve(HERE, '..')

export const ATTEMPT_KINDS = ['normal', 'prompt_edit', 'ablation', 'stability', 'spec_cascade']
/** 计入 3 次预算的尝试种类（spec §3.4：只有 prompt_edit 计入；normal 是常规运行，也占一次运行） */
const BUDGETED_KINDS = new Set(['normal', 'prompt_edit'])
export const STATES = ['pass', 'stale', 'blocked-model', 'blocked-gate', 'key-disputed', 'out-of-spec', '未校准', 'failed']
export const CLASSIFICATIONS = ['none', 'ambiguity', 'key-disputed', 'model-failure', 'over-read', 'missing-domain']
export const DISPOSITIONS = ['none', 'fix_question', 'minimal_fix_with_approval', 'user_arbitrate', 'go_3_5']

const readJson = (p) => JSON.parse(readFileSync(p, 'utf8').replace(/^\uFEFF/, ''))
const writeJson = (p, v) => writeFileSync(p, JSON.stringify(v, null, 2) + '\n')

function fail(exitCode, message) {
  const e = new Error(message)
  e.exitCode = exitCode
  return e
}

/** understanding 目录反推仓库根（<root>/tools/docgen/models/rules/jsons/<rule>/understanding） */
const rootOfUnderstanding = (understanding) => resolve(understanding, '..', '..', '..', '..', '..', '..', '..')

export const normalizeAnswer = (answer) => JSON.stringify([...new Set((answer ?? []).map(String))].sort())
export const understandingDir = (ruleId, root = REPO) => join(root, 'tools', 'docgen', 'models', 'rules', 'jsons', ruleId, 'understanding')
const runsDir = (understanding) => join(understanding, 'runs')
/** 目录名 / 文件名安全化（modelId 等落盘用） */
const safeName = (s) => String(s ?? 'unknown').replace(/[^A-Za-z0-9._-]+/g, '-')

function loadQuestions(understanding) {
  const p = join(understanding, 'questions.json')
  if (!existsSync(p)) throw fail(2, `缺 questions.json：${p}`)
  return readJson(p)
}

export function readRuns(understanding, questionId) {
  const dir = runsDir(understanding)
  return listJsonFiles(dir)
    .filter((p) => basename(p).startsWith(`${questionId}-`))
    .map((p) => ({ file: p, run: readJson(p) }))
    // 哨兵 / 非 run 文件不得混入：只收 runId 可解析且 id 匹配的条目
    .filter(({ run }) => parseRunId(run?.runId)?.id === questionId)
    .sort((a, b) => (a.run.attemptNo ?? 0) - (b.run.attemptNo ?? 0) || String(a.run.runId ?? '').localeCompare(String(b.run.runId ?? '')))
}

/** 计入预算的尝试数（ablation / stability / spec_cascade 不计）；按 (specVersion, modelId) 圈定当前规格与模型（spec 多模型 §4.1-1） */
export const countAttempts = (runs, { specVersion, modelId } = {}) =>
  runs.filter((r) => (!specVersion || r.specVersion === specVersion) && (!modelId || r.modelId === modelId) && BUDGETED_KINDS.has(r.attemptKind)).length

/** 写入一条运行记录；runId = <qid>-<yyyymmdd>-<当日序号>（spec §4.4） */
export function recordRun(ruleId, questionId, opts, { understanding = understandingDir(ruleId) } = {}) {
  const sidError = sessionIdError(opts.sessionId)
  if (sidError) throw fail(2, sidError)
  const questions = loadQuestions(understanding)
  if (!questions.cases?.some((c) => c.id === questionId)) throw fail(2, `无此题：${questionId}`)
  if (!ATTEMPT_KINDS.includes(opts.attemptKind)) throw fail(2, `attempt-kind 非法：${opts.attemptKind}`)
  if (!Array.isArray(opts.answer)) throw fail(2, 'answer 必须是数组')
  const confidence = opts.confidence ?? '确定'
  if (!['确定', '犹豫'].includes(confidence)) throw fail(2, `confidence 非法：${confidence}`)
  const changed = opts.changed === true
  const readings = opts.readings ?? []
  if (!Array.isArray(readings)) throw fail(2, 'readings 必须是数组')
  if ((confidence === '犹豫' || changed) && (readings.length !== 2 || !opts.originalSentence || !opts.suggestion)) {
    throw fail(2, '犹豫或改判时须给 originalSentence + 两条 readings + suggestion')
  }

  const runs = readRuns(understanding, questionId)
  const manifestPath = join(understanding, 'manifest.json')
  const currentVersion = existsSync(manifestPath) ? readJson(manifestPath).version : null
  const roundDir = join(runsDir(understanding), safeName(opts.modelId ?? 'unknown'))
  let seq = nextRunSeq(questionId, runs.map((r) => r.run.runId))
  let runId = formatRunId(questionId, seq)
  // 占位文件不参与 max，但会占位：新 run 跳到下一个空位，绝不覆盖
  while (existsSync(join(roundDir, `${runId}.json`))) {
    seq += 1
    runId = formatRunId(questionId, seq)
  }
  // 不可解析的现存文件名记偏差（spec FR-01 规则 3）
  for (const p of listJsonFiles(roundDir)) {
    const rid = basename(p, '.json')
    if (!parseRunId(rid)) appendDeviationOnce(understanding, { kind: 'run-id-unparseable', file: rid })
  }
  // token 折算（token spec §5.2）：promptChars = 规则正文 + 题面；completionChars = 作答原文；
  // script 派生部分不计（token spec §3.3）。系数 chars/4 与 exec 侧同口径。
  // 题面只取答题者可见字段（question + options）：questions.json 的 answer / grounding / rationale /
  // wrong_marks / keySignature 是答案键与判据，若整条 JSON 计入会把答案键算进输入并高估 token 成本。
  const question = questions.cases.find((c) => c.id === questionId)
  const ruleFile = join(REPO, 'rules', `${ruleId}.md`)
  const questionText = [question?.question, Array.isArray(question?.options) ? JSON.stringify(question.options) : '']
    .filter(Boolean)
    .join('\n')
  const promptChars = opts.promptChars ?? (existsSync(ruleFile) ? readFileSync(ruleFile, 'utf8').length : 0) + questionText.length
  const completionChars =
    opts.completionChars ??
    JSON.stringify({ answer: opts.answer.map(String), confidence, changed, readings, suggestion: opts.suggestion ?? '' }).length
  const tokenEstimate = Math.ceil((Number(promptChars) + Number(completionChars)) / 4)
  const modelId = opts.modelId ?? 'unknown'
  const specVersionValue = opts.specVersion ?? currentVersion ?? 'v2'
  const roundId = safeCurrentRoundId(rootOfUnderstanding(understanding), ruleId)
  const run = {
    runId,
    questionId,
    specVersion: specVersionValue,
    promptVersion: opts.promptVersion ?? 'p1',
    modelId,
    sessionId: opts.sessionId,
    roundId,
    contextId: opts.contextId ?? 'ctx',
    answererId: opts.answererId ?? 'answerer',
    judgeId: opts.judgeId ?? 'rule-run.judge',
    answer: opts.answer.map(String),
    confidence,
    changed,
    originalSentence: opts.originalSentence ?? '',
    readings,
    suggestion: opts.suggestion ?? '',
    grounding: opts.grounding ?? [],
    judged: null,
    classification: 'none',
    disposition: 'none',
    frozen: false,
    attemptKind: opts.attemptKind,
    // attemptNo 按 (questionId, specVersion, modelId) 内递增（spec 多模型 §4.1-2）；runId 当日序号 seq 仍按全量计数，规则不变
    attemptNo: runs.filter((r) => r.run.specVersion === specVersionValue && r.run.modelId === modelId).length + 1,
    token: opts.token ?? 0,
    duration_ms: opts.durationMs ?? 0,
    promptChars,
    completionChars,
    tokenEstimate,
    executedAt: new Date().toISOString(),
  }
  // 落盘为模型单层：runs/<模型>/<runId>.json
  mkdirSync(roundDir, { recursive: true })
  const file = join(roundDir, `${run.runId}.json`)
  writeJson(file, run)
  return { run, file }
}

/**
 * 判定一题（spec §3.3 四条 + §4.6 状态转移），按 (specVersion, modelId) 圈定（spec 多模型 §4.1-1）。
 * 返回 null status 表示 run 不足，调用方不写 pass。
 */
export function computeStatus(runs, question, { calibrated = true, specVersion, modelId } = {}) {
  const scoped = specVersion ? runs.filter((r) => r.specVersion === specVersion) : runs
  const counted = scoped.filter((r) => (!modelId || r.modelId === modelId) && BUDGETED_KINDS.has(r.attemptKind))
  if (counted.length < 3) return { status: null, reasons: [`run 不足 3 份（${counted.length}）`] }
  if (counted.length > 3) return { status: 'failed', reasons: [`attempts 超 3（${counted.length}），升级给用户`] }
  const three = counted.slice(-3)
  if (new Set(three.map((r) => r.contextId)).size !== 3) {
    return { status: null, reasons: ['3 份 run 的 contextId 必须互异（跑无效）'] }
  }
  const key = normalizeAnswer(question.answer)
  const norm = three.map((r) => normalizeAnswer(r.answer))
  const same = norm.every((a) => a === norm[0])
  const equalsKey = same && norm[0] === key
  const confident = three.every((r) => r.confidence === '确定')
  const unchanged = three.every((r) => r.changed === false)

  if (question.outOfSpec) return { status: 'out-of-spec', reasons: ['压力题/规格无对应义务'] }
  if (question.gate?.status !== 'pass') {
    return { status: 'blocked-gate', reasons: [question.gate ? '零追问门未过' : '题缺 gate 字段（零追问门未过）'] }
  }
  if (!calibrated) return { status: '未校准', reasons: ['判定方未校准'] }
  // 信心不否决：3 份一致且等于键即 pass；犹豫只作观察项（hesitant）
  if (same && equalsKey && unchanged) return { status: 'pass', reasons: [], hesitant: !confident }

  const groundings = three.map((r) => JSON.stringify(r.grounding ?? []))
  const sameGrounding = groundings[0] !== '[]' && groundings.every((g) => g === groundings[0])
  if (same && !equalsKey && sameGrounding) {
    return { status: 'key-disputed', classification: 'key-disputed', disposition: 'go_3_5', reasons: ['3 份答案同句同读法且与键冲突'], hesitant: !confident }
  }

  const reasons = []
  if (!same) reasons.push('3 份答案不一致')
  if (same && !equalsKey) reasons.push('答案偏离键')
  if (!unchanged) reasons.push('有人改判')
  return { status: 'failed', reasons, hesitant: !confident }
}

/** 理解度叶子状态（spec §1）：过 / 不过 / 不适用 / 未判定 */
export const UNDERSTANDING_LEAF_STATES = ['pass', 'fail', 'na', 'unknown']
/** 机制侧 / 无规格状态：题不参与叶子判定（前置门不进分数） */
export const MECHANISM_QUESTION_STATES = new Set(['blocked-gate', 'blocked-model', '未校准', 'stale', 'out-of-spec'])
/** 考生侧失败状态：题所在叶判不过 */
const FAILED_QUESTION_STATES = new Set(['failed', 'key-disputed'])

/**
 * 理解度 = 过叶数 / 适用叶数（spec §1）。
 * 叶过 ⇔ 覆盖该叶的每道适用题都 pass；一叶多题需全过。
 * na（out-of-spec / skipped / 机制阻塞）与 unknown（从未判定）不稀释分母，但单独计数。
 */
export function scoreUnderstanding(manifest, questions, leaves) {
  const statusOf = (id) => manifest?.questions?.[id]?.status
  const skipped = new Set(manifest?.skipped ?? [])
  // 叶→题映射与 buildMatrix（rule-questions）同口径：显式 covers 优先，缺省退回按 domain 挂题
  const explicitByLeaf = new Map()
  const byDomain = new Map()
  for (const c of questions?.cases ?? []) {
    for (const leafId of c.covers ?? []) {
      if (!explicitByLeaf.has(leafId)) explicitByLeaf.set(leafId, [])
      explicitByLeaf.get(leafId).push(c.id)
    }
    for (const domain of c.dependsOn ?? []) {
      if (!byDomain.has(domain)) byDomain.set(domain, [])
      byDomain.get(domain).push(c.id)
    }
  }
  const coversByLeaf = new Map()
  for (const leaf of leaves?.leaves ?? []) {
    const explicit = explicitByLeaf.get(leaf.leafId) ?? []
    coversByLeaf.set(leaf.leafId, explicit.length ? explicit : (byDomain.get(leaf.domain) ?? []))
  }
  // 缺 leaves.json（或题引用了未声明的叶）时退回按 covers 建叶，保持老行为
  for (const [leafId, ids] of explicitByLeaf) if (!coversByLeaf.has(leafId)) coversByLeaf.set(leafId, ids)
  const result = {}
  const totals = { passed: 0, failed: 0, na: 0, unknown: 0 }
  for (const [leafId, questionIds] of coversByLeaf) {
    const failingIds = []
    const pendingIds = []
    let hasPass = false
    for (const id of questionIds) {
      if (skipped.has(id)) continue
      const st = statusOf(id)
      if (st === 'pass') hasPass = true
      else if (FAILED_QUESTION_STATES.has(st)) failingIds.push(id)
      else if (MECHANISM_QUESTION_STATES.has(st)) continue
      else pendingIds.push(id)
    }
    const state = failingIds.length ? 'fail' : pendingIds.length ? 'unknown' : hasPass ? 'pass' : 'na'
    result[leafId] = { state, questionIds, failingIds, pendingIds }
    if (state === 'pass') totals.passed += 1
    else if (state === 'fail') totals.failed += 1
    else totals[state] += 1
  }
  const applicable = totals.passed + totals.failed
  const rate = applicable === 0 ? null : Math.round((totals.passed / applicable) * 10000) / 10000
  return { leaves: result, ...totals, applicable, rate }
}

/** nodes → questions 反查表（P0-29）：域 → 依赖它的题号（同题同域只列一次） */
export function buildNodes(questions) {
  const nodes = {}
  for (const c of questions.cases ?? []) {
    for (const d of new Set(c.dependsOn ?? [])) (nodes[d] ??= []).push(c.id)
  }
  return nodes
}

/** P0-29：dependsOn 只许 PRD §5 现值域；旧名（如 D-锚支撑）或拼写错误一律断链 */
function assertQuestionDomains(questions) {
  for (const c of questions.cases ?? []) {
    const unknown = (c.dependsOn ?? []).filter((d) => !DOMAINS.includes(d))
    if (unknown.length) {
      throw fail(2, `dependsOn 不在 PRD §5 现值域：${unknown.join('、')}（${c.id}；旧名 D-锚支撑 已废弃）`)
    }
  }
}

/** 按 runId 在 runs/（模型单层或迁移前旧布局）里递归找 run 文件 */
export function findRunFileByRunId(base, runId) {
  if (!existsSync(base)) return null
  for (const f of listJsonFiles(base)) {
    if (basename(f) === `${runId}.json`) return f
  }
  return null
}

/**
 * 读 manifest 并把旧单值结构原地升级为 byModel（spec 多模型 §3 兼容读取 + §4.1-4）。
 * 旧结构 questions.<qid> 的判定字段搬入 questions.<qid>.models.<modelId>；模型从 runIds 对应 run 的 modelId 反推。
 */
export function loadManifestByModel(ruleId, manifestPath, understanding) {
  const manifest = existsSync(manifestPath)
    ? readJson(manifestPath)
    : { rule: ruleId, version: 'v2', overall: 'fail', skipped: [], questions: {}, stale: [], nodes: {} }
  let upgraded = false
  for (const q of Object.values(manifest.questions ?? {})) {
    if (!q || q.models) continue
    const modelCounts = new Map()
    for (const rid of q.runIds ?? []) {
      const f = findRunFileByRunId(runsDir(understanding), rid)
      const m = f ? readJson(f)?.modelId : null
      if (m) modelCounts.set(m, (modelCounts.get(m) ?? 0) + 1)
    }
    const modelId = [...modelCounts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'unknown'
    const entry = {}
    for (const k of ['status', 'runIds', 'statusEvidence', 'attempts', 'hesitant', 'needsRetest', 'frozen', 'keyDispute', 'reasons']) {
      if (q[k] !== undefined) entry[k] = q[k]
      delete q[k]
    }
    q.models = { [modelId]: entry }
    upgraded = true
  }
  if (upgraded) {
    // 旧顶层混算计数 / 混算理解度分让位给按模型派生（spec 多模型 §3）
    delete manifest.statusCounts
    delete manifest.understandingScore
  }
  return manifest
}

/** 单模型视图：把该模型在每题的状态提到题目级，供 scoreUnderstanding 等单模型口径复用 */
export function singleModelView(manifest, modelId) {
  const questions = {}
  for (const [qid, q] of Object.entries(manifest.questions ?? {})) {
    questions[qid] = q?.models?.[modelId] ?? null
  }
  return { skipped: manifest.skipped ?? [], questions }
}

/** 按模型派生 statusCounts 与 understandingScore，挂 manifest 顶层 models.<modelId> 下（spec 多模型 §3）；migrate 复用 */
export function computePerModelStats(manifest, questions, leavesPath) {
  const models = new Set()
  for (const q of Object.values(manifest.questions ?? {})) {
    if (!q) continue
    for (const m of Object.keys(q.models ?? {})) models.add(m)
  }
  manifest.models = manifest.models ?? {}
  for (const k of Object.keys(manifest.models)) if (!models.has(k)) delete manifest.models[k]
  const leaves = existsSync(leavesPath) ? readJson(leavesPath) : null
  for (const modelId of models) {
    const counts = {}
    for (const q of Object.values(manifest.questions ?? {})) {
      const entry = q?.models?.[modelId]
      if (entry) counts[entry.status] = (counts[entry.status] ?? 0) + 1
    }
    manifest.models[modelId] = {
      statusCounts: counts,
      understandingScore: scoreUnderstanding(singleModelView(manifest, modelId), questions, leaves),
    }
  }
}

function refreshManifest(manifest, questions) {
  // overall（spec 多模型 §3）：所有「有数据的 (题, 模型)」都 pass 才 pass；questions.<qid> = null 视为未判定，不参与 fail 判定
  const entries = []
  for (const q of Object.values(manifest.questions ?? {})) {
    if (!q) continue
    for (const m of Object.values(q.models ?? {})) entries.push(m)
  }
  manifest.overall = entries.length > 0 && entries.every((q) => q.status === 'pass') ? 'pass' : 'fail'
  manifest.nodes = buildNodes(questions)
  manifest.skipped ??= []
  manifest.stale ??= []
  return manifest
}

/**
 * 判定一题并写 manifest（spec §3.3 / §4.6 + 多模型 §4.1-1～4）。
 * 模型来源（§4.1-5）：opts.modelId 给了只判该模型；不给则对该题下所有有 run 的模型循环判定。
 * 单模型目标（给了 --model 或只存在一个模型）失败时抛 exit 1；多模型循环时单模型失败记入 failures 不中断其他模型（§4.2-8 同规）。
 * 返回 { status, reasons, results, failures, manifest, manifestPath }；status / reasons 为单结果时的兼容别名。
 */
export function judgeQuestion(ruleId, questionId, { calibrated = true, classification, disposition, modelId, understanding = understandingDir(ruleId) } = {}) {
  const questions = loadQuestions(understanding)
  const question = questions.cases?.find((c) => c.id === questionId)
  if (!question) throw fail(2, `无此题：${questionId}`)
  assertQuestionDomains(questions)

  const runs = readRuns(understanding, questionId)
  const manifestPath = join(understanding, 'manifest.json')
  const manifest = loadManifestByModel(ruleId, manifestPath, understanding)
  // 与 recordRun 同一口径：manifest 缺 version 字段时回退 'v2'，避免 judge 混算所有 specVersion 的 run
  const specVersion = manifest.version ?? 'v2'
  const allRuns = runs.map((r) => r.run)

  const presentModels = [...new Set(allRuns.map((r) => r.modelId).filter(Boolean))]
  const modelIds = modelId ? [modelId] : presentModels

  const results = []
  const failures = []
  for (const m of modelIds) {
    const outcome = computeStatus(allRuns, question, { calibrated, specVersion, modelId: m })
    if (!outcome.status) {
      failures.push({ modelId: m, reasons: outcome.reasons })
      continue
    }
    const scoped = runs.filter((r) => r.run.specVersion === specVersion && r.run.modelId === m)
    const three = scoped.filter((r) => BUDGETED_KINDS.has(r.run.attemptKind)).slice(-3)
    const classificationValue = outcome.classification ?? classification ?? 'none'
    const dispositionValue = outcome.disposition ?? disposition ?? 'none'
    if (!CLASSIFICATIONS.includes(classificationValue)) throw fail(2, `classification 非法：${classificationValue}`)
    if (!DISPOSITIONS.includes(dispositionValue)) throw fail(2, `disposition 非法：${dispositionValue}`)
    for (const { run, file } of three) {
      writeJson(file, {
        ...run,
        judged: outcome.status === 'pass' ? 'pass' : 'fail',
        classification: classificationValue,
        disposition: dispositionValue,
        frozen: outcome.status === 'key-disputed' ? true : run.frozen,
      })
    }
    manifest.questions[questionId] ??= {}
    manifest.questions[questionId].models ??= {}
    manifest.questions[questionId].models[m] = {
      status: outcome.status,
      runIds: three.map((r) => r.run.runId),
      statusEvidence: { [outcome.status]: relative(understanding, three.at(-1).file).replace(/\\/g, '/') },
      attempts: countAttempts(allRuns, { specVersion, modelId: m }),
      // 信心只作观察项：不否决 pass，但保留在 manifest 供报告引用
      hesitant: outcome.hesitant === true,
      // stale / blocked-model 的失效标记留待 S7 接入（spec §4.6）；此处恒 false，不装有效
      needsRetest: false,
      frozen: outcome.status === 'key-disputed',
      keyDispute: { counterexampleFlip: false, userApproval: false },
      reasons: outcome.reasons,
    }
    results.push({ modelId: m, status: outcome.status, reasons: outcome.reasons })
  }
  if (!modelIds.length) {
    // 无任何 run（且未给 --model）：与旧口径一致抛 exit 1
    const outcome = computeStatus(allRuns, question, { calibrated, specVersion })
    throw fail(1, outcome.reasons.join('；'))
  }
  if (modelIds.length === 1 && failures.length) {
    // 单模型目标（显式 --model 或只存在一个模型）失败：与旧口径一致抛 exit 1（真多模型循环才走「不中断」处置，§4.2-8）
    throw fail(1, failures.map((f) => `${f.modelId}：${f.reasons.join('；')}`).join('；'))
  }

  const leavesPath = join(understanding, 'leaves.json')
  computePerModelStats(manifest, questions, leavesPath)
  refreshManifest(manifest, questions)
  writeJson(manifestPath, manifest)

  // 兼容别名：单结果（单模型目标）时 status / reasons 即该结果；循环时取聚合
  let status, reasons
  if (results.length === 1 && failures.length === 0) {
    ;({ status, reasons } = results[0])
  } else if (results.length > 0 && failures.length === 0) {
    status = results.every((r) => r.status === 'pass') ? 'pass' : 'fail'
    reasons = results.filter((r) => r.status !== 'pass').flatMap((r) => `${r.modelId}：${r.reasons.join('；')}`)
  } else {
    status = 'fail'
    reasons = failures.flatMap((f) => `${f.modelId ?? '—'}：${f.reasons.join('；')}`)
  }
  return { status, reasons, results, failures, manifest, manifestPath }
}

/** 状态表（spec §3.4 status + 多模型 §4.1-6）：按 manifest 打印每题×每模型状态与整体结论 */
export function statusReport(ruleId, { understanding = understandingDir(ruleId) } = {}) {
  const manifestPath = join(understanding, 'manifest.json')
  if (!existsSync(manifestPath)) throw fail(2, `尚未判定：缺 ${manifestPath}`)
  const questions = loadQuestions(understanding)
  assertQuestionDomains(questions)
  const manifest = refreshManifest(loadManifestByModel(ruleId, manifestPath, understanding), questions)
  const rows = []
  for (const [id, q] of Object.entries(manifest.questions ?? {})) {
    if (!q) {
      rows.push({ id, modelId: '—', status: null, attempts: 0, runIds: [] })
      continue
    }
    for (const [m, entry] of Object.entries(q.models ?? {})) {
      rows.push({ id, modelId: m, status: entry.status, attempts: entry.attempts, runIds: entry.runIds ?? [] })
    }
  }
  return { manifest, rows }
}

const ROUND_RE = /^\d{8}(-v\d+)?$/
const immediateDirs = (dir) => (existsSync(dir) ? readdirSync(dir, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name) : [])
const immediateFiles = (dir) => (existsSync(dir) ? readdirSync(dir, { withFileTypes: true }).filter((e) => e.isFile()).map((e) => e.name) : [])
const readJsonIfExists = (p) => (existsSync(p) ? readJson(p) : null)
const roundVersionOf = (name) => /^\d{8}-(v\d+)$/.exec(name)?.[1] ?? null

/** 形状优先：有子目录 → 轮次目录；只有 round.json → 轮次元数据空壳；只有文件 → 模型目录；空目录按日期正则 */
function classifyDir(dir) {
  const entries = readdirSync(dir, { withFileTypes: true })
  if (entries.some((e) => e.isDirectory())) return 'round'
  if (!entries.length) return ROUND_RE.test(basename(dir)) ? 'empty-round' : 'unknown-empty'
  const names = entries.map((e) => e.name)
  if (names.every((n) => n === 'round.json')) return 'round-meta-only'
  return 'model'
}

/** 提交账目标名：字段优先；specVersion 缺失才用轮次目录名；禁止从文件名回填 */
function submissionTargetName(fileName, json, roundVersion) {
  const version = json?.specVersion ?? roundVersion
  const sid = json?.submissionId
  if (!version || !sid) throw fail(2, `提交账缺 specVersion/submissionId，不允许从文件名回填：${fileName}`)
  return `${version}--${sid}.json`
}

function planFlatten(understanding, execDir) {
  const moves = []
  const shells = []
  const warnings = []
  const conflicts = []
  const runIndex = new Map()
  for (const f of listJsonFiles(join(execDir, 'runs'))) {
    const j = readJsonIfExists(f)
    if (j?.runId) runIndex.set(j.runId, { modelId: j.modelId ?? basename(dirname(f)), specVersion: j.specVersion })
  }
  const baseSpecs = [
    { base: join(understanding, 'runs'), kind: 'runs' },
    { base: join(execDir, 'runs'), kind: 'runs' },
    { base: join(execDir, 'submissions'), kind: 'subs' },
    { base: join(execDir, 'replays'), kind: 'replays' },
  ]
  for (const { base, kind } of baseSpecs) {
    for (const name of immediateDirs(base)) {
      if (kind === 'replays' && name === 'superseded') continue
      const dir = join(base, name)
      const cls = classifyDir(dir)
      if (cls === 'unknown-empty') throw fail(2, `无法分类的空目录：${dir}`)
      if (cls === 'empty-round' || cls === 'round-meta-only') {
        shells.push(dir)
        continue
      }
      if (cls === 'model') continue
      const roundVersion = roundVersionOf(name)
      for (const f of immediateFiles(dir)) {
        if (f === 'round.json') shells.push(join(dir, f))
        else throw fail(2, `轮次目录内出现无法归类的文件：${join(dir, f)}（不猜归属，请先人工处置）`)
      }
      for (const modelName of immediateDirs(dir)) {
        const files = immediateFiles(join(dir, modelName))
        if (!files.length) {
          shells.push(join(dir, modelName))
          continue
        }
        const models = new Set()
        for (const f of files) {
          const j = readJsonIfExists(join(dir, modelName, f))
          if (j?.modelId) models.add(j.modelId)
        }
        if (models.size > 1) throw fail(2, `同目录内 modelId 不一致：${join(dir, modelName)}`)
        const fieldModel = [...models][0]
        const targetModel = fieldModel ? safeName(fieldModel) : modelName
        if (fieldModel && targetModel !== modelName) {
          warnings.push(`目录名 ${modelName} 与字段 modelId ${fieldModel} 不一致，已按字段迁入`)
          warnings.push(`  → 目标：${targetModel}`)
        }
        for (const f of files) {
          const from = join(dir, modelName, f)
          const json = readJsonIfExists(from)
          const targetName = kind === 'subs' ? submissionTargetName(f, json, roundVersion) : f
          moves.push({ from, to: join(base, targetModel, targetName) })
        }
      }
      shells.push(dir)
    }
    for (const f of immediateFiles(base)) {
      const p = join(base, f)
      if (kind === 'runs' && base === join(understanding, 'runs') && (f === 'contexts.json' || /^fact-.*\.json$/.test(f))) continue
      if (kind === 'replays' && f.endsWith('.md')) continue
      const json = readJsonIfExists(p)
      if (kind === 'replays') {
        const runId = [...runIndex.keys()].sort((a, b) => b.length - a.length).find((id) => f.startsWith(`${id}-`))
        const hit = runId ? runIndex.get(runId) : null
        if (!hit) throw fail(2, `replay 反查不到 run：${f}`)
        moves.push({ from: p, to: join(base, safeName(hit.modelId ?? 'unknown'), f) })
      } else {
        if (!json?.modelId) throw fail(2, `反查不到 modelId：${p}`)
        const targetName = kind === 'subs' ? submissionTargetName(f, json, null) : f
        moves.push({ from: p, to: join(base, safeName(json.modelId), targetName) })
      }
    }
  }
  const byTarget = new Map()
  for (const mv of moves) {
    const bytes = readFileSync(mv.from)
    const before = byTarget.get(mv.to)
    if (before && !bytes.equals(readFileSync(before.from))) conflicts.push(mv.to)
    byTarget.set(mv.to, mv)
    if (existsSync(mv.to)) {
      if (bytes.equals(readFileSync(mv.to))) mv.same = true
      else conflicts.push(mv.to)
    }
  }
  return { moves, shells, warnings, conflicts }
}

function validateFlatten(plan) {
  const sources = new Set(plan.moves.map((m) => m.from))
  if (sources.size !== plan.moves.length) throw fail(2, '同一源文件被计划了多次')
  for (const mv of plan.moves) {
    if (!existsSync(mv.from)) throw fail(2, `迁移源不存在：${mv.from}`)
    const norm = mv.to.replace(/\\/g, '/')
    if (norm.includes('/superseded/')) throw fail(2, `目标不得落在 superseded：${mv.to}`)
    if (norm.endsWith('/contexts.json') || /\/fact-[^/]+\.json$/.test(norm)) throw fail(2, `目标不得覆盖受保护文件：${mv.to}`)
  }
}

const runFileBases = (understanding, execDir) => [join(understanding, 'runs'), join(execDir, 'runs')]
const runFilesIn = (understanding, execDir) => runFileBases(understanding, execDir).flatMap((b) => listJsonFiles(b))
const isRunJson = (j) => Boolean(j?.runId && (j.questionId || j.taskId))
const collectRunIds = (files) => files.map((p) => readJsonIfExists(p)).filter(isRunJson).map((j) => j.runId).sort()

const flattenEvidence = (v) => (typeof v === 'string' ? v.replace(/^runs\/\d{8}(?:-v\d+)?\//, 'runs/') : v)

/** statusEvidence 的旧相对路径 → 迁移后相对路径（只收 understanding 下的移动项；exec 侧路径跳过） */
function evidenceMoveMap(understanding, moves) {
  const map = new Map()
  for (const mv of moves) {
    const from = relative(understanding, mv.from).replace(/\\/g, '/')
    if (from.startsWith('..')) continue
    map.set(from, relative(understanding, mv.to).replace(/\\/g, '/'))
  }
  return map
}

/** 迁移后把 manifest 的 statusEvidence 改写到下沉后的路径，并校验目标文件存在（此时副本已落盘） */
function flattenManifestEvidence(manifest, understanding, moveMap) {
  const missing = []
  for (const q of Object.values(manifest?.questions ?? {})) {
    for (const entry of Object.values(q?.models ?? {})) {
      for (const [k, v] of Object.entries(entry.statusEvidence ?? {})) {
        // 定向映射优先（覆盖根层平铺 run 迁入模型目录）；未命中的旧轮次段再按前缀剥离
        const next = typeof v === 'string' ? moveMap.get(v) ?? flattenEvidence(v) : v
        entry.statusEvidence[k] = next
        if (typeof next === 'string' && !existsSync(join(understanding, next))) missing.push(next)
      }
    }
  }
  if (missing.length) throw fail(1, `statusEvidence 指向不存在的文件：${missing.join('、')}`)
}

/**
 * migrate-run-ids：把 legacy `<id>-<yyyymmdd>-<NN>` 文件名与字段改为 `<id>-<NN>`（FR-01）。
 * 两阶段：先构造改名计划并校验冲突（重复 runId / 目标已存在），再统一改名与重写字段；幂等、可 --dry-run。
 */
export function migrateRunIds(ruleId, { root = REPO, yes = false, dryRun = false } = {}) {
  const understanding = understandingDir(ruleId, root)
  const execDir = join(root, 'tools', 'docgen', 'models', 'rules', 'jsons', ruleId, 'execution')
  const runFiles = [...listJsonFiles(join(understanding, 'runs')), ...listJsonFiles(join(execDir, 'runs'))]
  const replayFiles = listJsonFiles(join(execDir, 'replays'))
  const rel = (p) => relative(root, p).replace(/\\/g, '/')

  const conflicts = []
  const legacyRe = /^(.+)-(\d{8})-(\d+)$/
  const legacy = []
  for (const f of runFiles) {
    const base = basename(f, '.json')
    if (!isLegacyRunId(base)) continue
    const m = legacyRe.exec(base)
    const parsed = parseRunId(base)
    legacy.push({ file: f, base, id: parsed.id, date: m[2], seq: parsed.seq })
  }
  // 同一 runId 出现在多个文件 = 历史重复，迁移中止
  const seenBase = new Map()
  for (const x of legacy) {
    if (seenBase.has(x.base)) conflicts.push(`${x.base}（runId 重复：多个文件共用同一 runId）`)
    else seenBase.set(x.base, x.file)
  }
  // 按 id 分组，按 (日期, 旧当日序号, 路径) 全局重排 1..N：
  // 旧序号是「当日内」计数，跨日会撞（C01-20261124-04 与 C01-20261125-04 都变 C01-04），不能只去日期。
  const map = new Map() // legacyRunId -> 新的全局 runId
  const byId = new Map()
  for (const x of legacy) {
    if (!byId.has(x.id)) byId.set(x.id, [])
    byId.get(x.id).push(x)
  }
  for (const [id, list] of byId) {
    list.sort((a, b) => a.date.localeCompare(b.date) || a.seq - b.seq || a.file.localeCompare(b.file))
    list.forEach((x, i) => map.set(x.base, formatRunId(id, i + 1)))
  }
  const renames = []
  const targets = new Set()
  for (const x of legacy) {
    const to = join(dirname(x.file), `${map.get(x.base)}.json`)
    if (targets.has(to)) conflicts.push(`${rel(x.file)} → ${rel(to)}（目标重复）`)
    else targets.add(to)
    if (existsSync(to) && resolve(to) !== resolve(x.file)) conflicts.push(`${rel(x.file)} → ${rel(to)}（目标已存在）`)
    renames.push({ from: x.file, to })
  }
  const legacyIds = [...map.keys()].sort((a, b) => b.length - a.length)
  for (const f of replayFiles) {
    const name = basename(f)
    const hit = legacyIds.find((id) => name.startsWith(`${id}-`))
    if (!hit) continue
    const to = join(dirname(f), `${map.get(hit)}${name.slice(hit.length)}`)
    if (existsSync(to)) conflicts.push(`${rel(f)} → ${rel(to)}（目标已存在）`)
    renames.push({ from: f, to })
  }
  if (conflicts.length) throw fail(2, `migrate-run-ids：冲突 ${conflicts.length} 处：${conflicts.join('、')}`)

  const rewriteValue = (value) => {
    if (typeof value !== 'string') return value
    let s = value
    for (const [from, to] of map) {
      if (s === from) return to
      if (s.includes(`${from}.json`)) s = s.split(`${from}.json`).join(`${to}.json`)
      if (s.includes(`${from}-`)) s = s.split(`${from}-`).join(`${to}-`)
    }
    return s
  }
  const deepRewrite = (v) =>
    Array.isArray(v) ? v.map(deepRewrite) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, deepRewrite(x)])) : rewriteValue(v)

  const plan = () => {
    for (const r of renames) console.log(`rename ${rel(r.from)} -> ${rel(r.to)}`)
    console.log(`migrate-run-ids ${ruleId}：${renames.length} 个文件待改名、${map.size} 个 runId 待重写`)
  }
  if (dryRun) {
    plan()
    console.log('dry-run：未写盘')
    return { renamed: 0, noop: renames.length === 0 && map.size === 0 }
  }
  if (!yes) {
    plan()
    console.log('预演完成（未写盘）；加 --yes 执行迁移')
    return { renamed: 0, noop: renames.length === 0 && map.size === 0 }
  }
  if (renames.length === 0 && map.size === 0) {
    console.log(`migrate-run-ids ${ruleId}：no-op`)
    return { renamed: 0, noop: true }
  }

  // 提交：先改名，再重写 run / replay 的 runId、submission 的 linkedRunId、manifest 的指针
  for (const r of renames) renameSync(r.from, r.to)
  const finalOf = (f) => renames.find((r) => r.from === f)?.to ?? f
  for (const f of runFiles.map(finalOf)) {
    const doc = readJson(f)
    if (doc.runId !== undefined) doc.runId = rewriteValue(doc.runId)
    writeJson(f, doc)
  }
  for (const f of replayFiles.map(finalOf)) {
    const doc = readJson(f)
    if (doc.runId !== undefined) doc.runId = rewriteValue(doc.runId)
    writeJson(f, doc)
  }
  for (const f of listJsonFiles(join(execDir, 'submissions'))) {
    const doc = readJson(f)
    if (doc.linkedRunId !== undefined) doc.linkedRunId = rewriteValue(doc.linkedRunId)
    writeJson(f, doc)
  }
  for (const f of [join(understanding, 'manifest.json'), join(execDir, 'manifest.json')]) {
    if (existsSync(f)) writeJson(f, deepRewrite(readJson(f)))
  }
  console.log(`migrate-run-ids ${ruleId}：改名 ${renames.length} 份、重写 runId ${map.size} 个`)
  return { renamed: renames.length, noop: false }
}

/**
 * migrate：把四个产物目录的轮次层/平铺文件下沉为模型单层，重写 statusEvidence，并保留 manifest byModel 升级。
 * 两阶段提交：计划（不落盘）→ 校验（判定字段 / runId 集合 / 受保护路径）→ 提交（复制 → 校验副本 → 写 manifest → 删源 → 删空壳）。
 * --yes 缺省只预演；幂等：已是单层且 manifest 已升级 → no-op。
 */
export function migrateRule(ruleId, { root = REPO, yes = false } = {}) {
  const understanding = understandingDir(ruleId, root)
  const execDir = join(root, 'tools', 'docgen', 'models', 'rules', 'jsons', ruleId, 'execution')
  const uManifestPath = join(understanding, 'manifest.json')
  const eManifestPath = join(execDir, 'manifest.json')

  const uBefore = existsSync(uManifestPath) ? readJson(uManifestPath) : null
  const eBefore = existsSync(eManifestPath) ? readJson(eManifestPath) : null
  const uManifest = uBefore ? loadManifestByModel(ruleId, uManifestPath, understanding) : null
  const eManifest = eBefore ? loadExecManifestByModel(ruleId, eManifestPath, execDir) : null
  if (uManifest) {
    const questions = loadQuestions(understanding)
    computePerModelStats(uManifest, questions, join(understanding, 'leaves.json'))
  }
  if (eManifest) computeExecPerModelStats(eManifest)

  const upgraded = (m) => Object.values(m?.questions ?? m?.tasks ?? {}).some((x) => x?.models)
  const plan = planFlatten(understanding, execDir)
  if (plan.conflicts.length) throw fail(2, `migrate：目标冲突 ${plan.conflicts.length} 处：${plan.conflicts.join('、')}`)
  for (const w of plan.warnings) console.log(w)
  validateFlatten(plan)
  const beforeRunIds = collectRunIds(runFilesIn(understanding, execDir))
  const moves = plan.moves.filter((m) => !m.same)
  const sameMoves = plan.moves.filter((m) => m.same)
  const shells = plan.shells
  const alreadyDone = moves.length === 0 && sameMoves.length === 0 && shells.length === 0 && (!uBefore || upgraded(uBefore)) && (!eBefore || upgraded(eBefore))
  if (alreadyDone) {
    console.log(`migrate ${ruleId}：已是目标布局，no-op`)
    return { changed: false, moves: 0 }
  }

  // ── 校验阶段：迁移后的每 (题|任务, 模型) 条目，判定字段必须与迁移前逐字段一致 ──
  const verify = (before, after, key) => {
    for (const [id, prev] of Object.entries(before?.[key] ?? {})) {
      if (!prev) continue
      const afterModels = after?.[key]?.[id]?.models ?? {}
      for (const [m, now] of Object.entries(afterModels)) {
        const entry = prev.models ? prev.models[m] : prev
        if (!entry) throw fail(1, `migrate 校验失败：${key}.${id}.${m} 在迁移前不存在`)
        for (const k of ['status', 'runIds', 'attempts', 'reasons', 'firstPass', 'submissionCount']) {
          if (k in entry && JSON.stringify(entry[k]) !== JSON.stringify(now?.[k])) {
            throw fail(1, `migrate 校验失败：${key}.${id}.${m}.${k} 与迁移前不一致（${JSON.stringify(entry[k])} → ${JSON.stringify(now?.[k])}）`)
          }
        }
      }
    }
  }
  if (uBefore) verify(uBefore, uManifest, 'questions')
  if (eBefore) verify(eBefore, eManifest, 'tasks')

  console.log(`migrate ${ruleId}：移动 ${moves.length} 份、同名跳过 ${sameMoves.length} 份、空壳 ${shells.length} 个、manifest 重写 ${[uManifest, eManifest].filter(Boolean).length} 份`)
  if (!yes) {
    for (const mv of moves) console.log(`  ${relative(root, mv.from)} → ${relative(root, mv.to)}`)
    for (const p of shells) console.log(`  删除空壳：${relative(root, p)}`)
    console.log('预演完成（未写盘）；加 --yes 执行迁移')
    return { changed: false, moves: moves.length }
  }

  const created = []
  try {
    for (const mv of moves) {
      mkdirSync(dirname(mv.to), { recursive: true })
      copyFileSync(mv.from, mv.to)
      if (!readFileSync(mv.to).equals(readFileSync(mv.from))) throw fail(1, `migrate：副本与源不一致：${mv.from}`)
      created.push(mv.to)
    }
    const moving = new Set(plan.moves.map((m) => m.from))
    const afterRunIds = collectRunIds(runFilesIn(understanding, execDir).filter((p) => !moving.has(p)))
    if (JSON.stringify(afterRunIds) !== JSON.stringify(beforeRunIds)) throw fail(1, `迁移后 runId 集合不一致（${beforeRunIds.length} → ${afterRunIds.length}）`)
    if (uManifest) {
      flattenManifestEvidence(uManifest, understanding, evidenceMoveMap(understanding, plan.moves))
      writeJson(uManifestPath, uManifest)
    }
    if (eManifest) writeJson(eManifestPath, eManifest)
    for (const mv of [...moves, ...sameMoves]) unlinkSync(mv.from)
    for (const p of shells) rmSync(p, { recursive: true, force: true })
  } catch (e) {
    for (const p of created) {
      try {
        unlinkSync(p)
      } catch {
        /* 回滚尽力而为 */
      }
    }
    throw e
  }
  if (sameMoves.length) console.log(`migrate ${ruleId}：跳过 ${sameMoves.length} 份同名同内容文件`)
  console.log(`migrate ${ruleId}：完成（移动 ${moves.length} 份、空壳 ${shells.length} 个）`)
  return { changed: true, moves: moves.length }
}

function parseFlags(argv) {
  const flags = {}
  const booleanFlags = new Set(['yes', 'dry-run', 'check'])
  for (let i = 0; i < argv.length; i += 1) {
    const name = argv[i]
    if (!name.startsWith('--')) throw fail(2, `未知参数：${name}`)
    if (booleanFlags.has(name.slice(2))) {
      flags[name.slice(2)] = true
      continue
    }
    const value = argv[i + 1]
    if (value === undefined || value.startsWith('--')) throw fail(2, `${name} 缺值`)
    flags[name.slice(2)] = value
    i += 1
  }
  return flags
}

const requireFlags = (flags, names) => {
  for (const n of names) if (!flags[n]) throw fail(2, `必须给 --${n}`)
}

const parseJsonFlag = (value, name) => {
  try {
    return JSON.parse(value)
  } catch {
    throw fail(2, `--${name} 不是合法 JSON`)
  }
}

/** 布尔旗标：接受 true/false（大小写不敏感）与 1/0，其余直接报错 */
export function parseBool(value, name) {
  const v = String(value).toLowerCase()
  if (v === 'true' || v === '1') return true
  if (v === 'false' || v === '0') return false
  throw fail(2, `--${name} 必须是布尔值（true / false / 1 / 0）`)
}

/** --root 只给测试与迁移用：默认落本仓（与 rule-exec / rule-report 同口径） */
const rootOf = (flags) => (flags.root ? resolve(flags.root) : REPO)

/** --file 读取：BOM 剥离与全仓 readJson 同口径；读不到 / 非 JSON 直接判输入错误 */
const fileJson = (p) => readJsonDoc(resolve(p), '--file')

/**
 * 批量 record（复盘序 2）：`{ defaults?: {...}, runs: [{ question, answer, context, ... }] }`。
 * defaults 复用 model / prompt / attemptKind 等逐条重复字段；单条失败只记该项，不中断整批。
 */
function runRecordBatch(flags) {
  requireFlags(flags, ['rule'])
  const doc = fileJson(flags.file)
  if (!doc || !Array.isArray(doc.runs) || doc.runs.length === 0) throw fail(2, '--file 须是 { runs: [...] } 且非空')
  const defaults = doc.defaults ?? {}
  const understanding = understandingDir(flags.rule, rootOf(flags))
  const cliOf = (key) => flags[key === 'attemptKind' ? 'attempt-kind' : key]
  const sessionOf = (item) => item?.sessionId ?? defaults.sessionId ?? flags['session-id']
  // 批量 sessionId 属整批前置缺失：在任何写盘前全量扫描，任一条缺失/非法 → 整批 exit 2、零新增
  const badIndex = doc.runs.findIndex((item) => sessionIdError(sessionOf(item)))
  if (badIndex >= 0) {
    const bad = doc.runs[badIndex]
    throw fail(2, `第 ${badIndex + 1} 项（${bad?.question ?? '?'}）：${sessionIdError(sessionOf(bad))}；每条须给 sessionId（或 defaults.sessionId / 命令行 --session-id）`)
  }
  // 缺必需字段属整批前置缺失（spec FR-03 规则 3）：先全量扫，任一缺 → exit 2、零新增
  const pickOf = (item, key) => item?.[key] ?? defaults[key] ?? cliOf(key)
  for (const [i, item] of doc.runs.entries()) {
    for (const key of ['question', 'model', 'prompt', 'context', 'attemptKind']) {
      if (!pickOf(item, key)) throw fail(2, `第 ${i + 1} 项：缺 ${key}（可在 defaults 或命令行旗标提供）`)
    }
  }
  const failures = []
  let ok = 0
  doc.runs.forEach((item, i) => {
    const label = `第 ${i + 1} 项（${item?.question ?? '?'}）`
    try {
      const pick = (key) => item?.[key] ?? defaults[key] ?? cliOf(key)
      for (const key of ['question', 'model', 'prompt', 'context', 'attemptKind']) {
        if (!pick(key)) throw fail(2, `缺 ${key}（可在 defaults 或命令行旗标提供）`)
      }
      const { run } = recordRun(flags.rule, pick('question'), {
        answer: item.answer,
        sessionId: sessionOf(item),
        modelId: pick('model'),
        promptVersion: pick('prompt'),
        contextId: pick('context'),
        attemptKind: pick('attemptKind'),
        specVersion: item.specVersion,
        confidence: item.confidence,
        changed: item.changed === true,
        originalSentence: item.originalSentence,
        readings: item.readings ?? [],
        suggestion: item.suggestion,
        grounding: item.grounding ?? [],
        token: item.token ?? 0,
        durationMs: item.durationMs ?? 0,
        promptChars: item.promptChars,
        completionChars: item.completionChars,
        answererId: item.answererId,
      }, { understanding })
      console.log(`record ${run.runId}：${run.questionId} ${run.answer.join(',')}（${run.attemptKind}；tokenEstimate ${run.tokenEstimate}）`)
      ok += 1
    } catch (e) {
      failures.push(`${label}：${e.message}`)
    }
  })
  for (const f of failures) console.error(f)
  console.log(`batch record ${failures.length ? `失败：${ok}/${doc.runs.length} 项` : `ok：${ok} 项`}`)
  return failures.length ? 1 : 0
}

/**
 * 批量 judge（复盘序 2）：`{ defaults?: {...}, questions: ['C01', ...] }`（也接受纯题号数组）。
 * 单题失败（如 run 不足）只记该题，不中断整批。
 */
function runJudgeBatch(flags) {
  requireFlags(flags, ['rule'])
  const doc = fileJson(flags.file)
  const list = Array.isArray(doc) ? doc : doc?.questions
  if (!Array.isArray(list) || list.length === 0) throw fail(2, '--file 须是 { questions: [...] }（或题号数组）且非空')
  const defaults = Array.isArray(doc) ? {} : doc.defaults ?? {}
  const understanding = understandingDir(flags.rule, rootOf(flags))
  const failures = []
  let ok = 0
  list.forEach((item, i) => {
    const question = typeof item === 'string' ? item : item?.question
    const label = `第 ${i + 1} 项（${question ?? '?'}）`
    try {
      if (!question) throw fail(2, '缺 question')
      const pick = (key) => (item && typeof item === 'object' ? item[key] ?? defaults[key] : defaults[key])
      const { results, failures: modelFailures } = judgeQuestion(flags.rule, question, {
        calibrated: pick('calibrated') ?? true,
        classification: pick('classification'),
        disposition: pick('disposition'),
        modelId: pick('model'),
        understanding,
      })
      for (const r of results) console.log(`judge ${question}（${r.modelId}）→ ${r.status}${r.reasons.length ? `（${r.reasons.join('；')}）` : ''}`)
      for (const f of modelFailures) failures.push(`${label}（${f.modelId ?? '—'}）：${f.reasons.join('；')}`)
      if (modelFailures.length === 0) ok += 1
    } catch (e) {
      failures.push(`${label}：${e.message}`)
    }
  })
  for (const f of failures) console.error(f)
  console.log(`batch judge ${failures.length ? `失败：${ok}/${list.length} 题` : `ok：${ok} 题`}`)
  return failures.length ? 1 : 0
}

/** `record --file <answers.json> --check`：只校验形态，不落账（spec FR-02） */
function runAnswersCheck(flags) {
  if (!flags.file) throw fail(2, '--check 必须配合 --file')
  if (flags.question) throw fail(2, '--check 与 --question 互斥')
  let doc
  try {
    doc = JSON.parse(readFileSync(resolve(flags.file), 'utf8').replace(/^\uFEFF/, ''))
  } catch (e) {
    throw fail(2, `骨架不是合法 JSON：${e.message}`)
  }
  const errors = checkSkeleton('understanding', doc)
  if (errors.length) throw fail(2, `骨架不合规：${errors.join('；')}`)
  console.log(`check ok：${flags.file}`)
  return 0
}

function runRecord(flags) {
  if (flags.check) return runAnswersCheck(flags)
  if (flags.file) return runRecordBatch(flags)
  requireFlags(flags, ['rule', 'question', 'answer', 'model', 'prompt', 'context', 'attempt-kind', 'session-id'])
  const sidError = sessionIdError(flags['session-id'])
  if (sidError) throw fail(2, sidError)
  const answer = parseJsonFlag(flags.answer, 'answer')
  if (!Array.isArray(answer)) throw fail(2, '--answer 必须是 JSON 数组')
  const readings = flags.readings ? parseJsonFlag(flags.readings, 'readings') : []
  const grounding = flags.grounding ? parseJsonFlag(flags.grounding, 'grounding') : []
  const token = flags.token === undefined ? 0 : Number(flags.token)
  // 时间优先级（spec §4.1）：显式 pair > --duration-ms > 槽位区间 > 旧批次平铺打点；都没有 exit 2
  const understanding = understandingDir(flags.rule, rootOf(flags))
  const sessionId = flags['session-id']
  const nextStart = `rule-questions prompt --rule ${flags.rule} 或 slot-acquire --rule ${flags.rule} --model ${flags.model} --session-id ${sessionId} --kind understanding`
  let durationMs
  if (flags['started-at'] !== undefined || flags['finished-at'] !== undefined) {
    if (flags['started-at'] === undefined || flags['finished-at'] === undefined) {
      appendDeviation(understanding, { kind: 'invalid-time', question: flags.question, next: nextStart })
      throw fail(2, '--started-at 与 --finished-at 必须同时给')
    }
    try {
      durationMs = durationMsOf(flags['started-at'], flags['finished-at'])
    } catch {
      appendDeviation(understanding, { kind: 'invalid-time', question: flags.question, next: nextStart })
      throw fail(2, '起止时间非法：请给合法的 --started-at / --finished-at，或重新 slot-acquire --kind understanding')
    }
  } else if (flags['duration-ms'] !== undefined) {
    durationMs = Number(flags['duration-ms'])
  } else {
    const roundId = safeCurrentRoundId(rootOf(flags), flags.rule)
    const startedAt = sessionStartedAt(understanding, { modelId: flags.model, roundId, kind: 'understanding', sessionId })
    if (startedAt) {
      try {
        durationMs = durationMsOf(startedAt)
      } catch {
        appendDeviation(understanding, { kind: 'invalid-time', question: flags.question, next: nextStart })
        throw fail(2, '开始时间非法（在未来或差值不为正）：重新 slot-acquire --kind understanding')
      }
    } else {
      const strictRound = isStrictRound(rootOf(flags), flags.rule)
      let start = null
      if (!strictRound) {
        try {
          start = readStart(understanding, 'batch-1')
        } catch {
          appendDeviation(understanding, { kind: 'invalid-time', question: flags.question, next: nextStart })
          throw fail(2, '批次打点文件解析失败：回到 rule-questions prompt 重新派发')
        }
      }
      if (!start) {
        appendDeviation(understanding, { kind: 'missing-start', question: flags.question, next: nextStart })
        throw fail(2, '缺开始时间：先 rule-questions prompt 或 slot-acquire --kind understanding')
      }
      try {
        durationMs = durationMsOf(start.startedAt)
      } catch {
        appendDeviation(understanding, { kind: 'invalid-time', question: flags.question, next: nextStart })
        throw fail(2, '开始时间非法（在未来或差值不为正）：回到 rule-questions prompt 重新派发')
      }
    }
  }
  if (!Number.isFinite(token) || !Number.isFinite(durationMs)) throw fail(2, 'token / duration-ms 必须是数字')
  const numFlag = (name) => {
    if (flags[name] === undefined) return undefined
    const n = Number(flags[name])
    if (!Number.isFinite(n) || n < 0) throw fail(2, `--${name} 必须是非负数字`)
    return n
  }
  const { run } = recordRun(flags.rule, flags.question, {
    answer,
    sessionId,
    modelId: flags.model,
    promptVersion: flags.prompt,
    contextId: flags.context,
    attemptKind: flags['attempt-kind'],
    confidence: flags.confidence,
    changed: flags.changed === undefined ? false : parseBool(flags.changed, 'changed'),
    originalSentence: flags['original-sentence'],
    readings,
    suggestion: flags.suggestion,
    grounding,
    token,
    durationMs,
    promptChars: numFlag('prompt-chars'),
    completionChars: numFlag('completion-chars'),
    answererId: flags.answerer,
  }, { understanding: understandingDir(flags.rule, rootOf(flags)) })
  console.log(`record ${run.runId}：${run.questionId} ${run.answer.join(',')}（${run.attemptKind}；tokenEstimate ${run.tokenEstimate}）`)
  return 0
}

function runJudge(flags) {
  if (flags.file) return runJudgeBatch(flags)
  requireFlags(flags, ['rule', 'question'])
  // --model 可选（spec 多模型 §4.1-5）：给了只判该模型；不给则对该题下所有有 run 的模型循环判定
  const { results, failures, manifestPath } = judgeQuestion(flags.rule, flags.question, {
    calibrated: flags.calibrated === undefined ? true : parseBool(flags.calibrated, 'calibrated'),
    classification: flags.classification,
    disposition: flags.disposition,
    modelId: flags.model,
    understanding: understandingDir(flags.rule, rootOf(flags)),
  })
  for (const r of results) {
    console.log(`judge ${flags.question}（${r.modelId}）→ ${r.status}${r.reasons.length ? `（${r.reasons.join('；')}）` : ''}`)
  }
  for (const f of failures) {
    console.error(`judge ${flags.question}（${f.modelId ?? '—'}）失败：${f.reasons.join('；')}`)
  }
  if (failures.length) return 1
  console.log(`manifest: ${manifestPath}`)
  return 0
}

function runStatus(flags) {
  requireFlags(flags, ['rule'])
  const { manifest, rows } = statusReport(flags.rule, { understanding: understandingDir(flags.rule, rootOf(flags)) })
  for (const r of rows) console.log(`${r.id}\t${r.modelId}\t${r.status ?? '未判定'}\tattempts=${r.attempts ?? 0}\truns=${r.runIds.join(',') || '—'}`)
  const perModel = Object.entries(manifest.models ?? {})
    .map(([m, s]) => `${m}(${Object.entries(s.statusCounts ?? {}).map(([k, v]) => `${k} ${v}`).join(' / ') || '无数据'})`)
    .join('；')
  console.log(`overall: ${manifest.overall}${perModel ? `｜按模型：${perModel}` : '（无数据）'}`)
  console.log(`skipped: ${manifest.skipped.length ? manifest.skipped.join('、') : '无'}`)
  return 0
}

function runMigrate(flags) {
  requireFlags(flags, ['rule'])
  migrateRule(flags.rule, { root: rootOf(flags), yes: flags.yes === true })
  return 0
}

function runMigrateRunIds(flags) {
  requireFlags(flags, ['rule'])
  migrateRunIds(flags.rule, { root: rootOf(flags), yes: flags.yes === true, dryRun: flags['dry-run'] === true })
  return 0
}

export function main(argv = process.argv.slice(2)) {
  const sub = argv[0]
  try {
    if (!['record', 'judge', 'status', 'migrate', 'migrate-run-ids'].includes(sub)) throw fail(2, `未知子命令：${sub}（record / judge / status / migrate / migrate-run-ids）`)
    const flags = parseFlags(argv.slice(1))
    if (sub === 'record') return runRecord(flags)
    if (sub === 'judge') return runJudge(flags)
    if (sub === 'migrate') return runMigrate(flags)
    if (sub === 'migrate-run-ids') return runMigrateRunIds(flags)
    return runStatus(flags)
  } catch (e) {
    console.error(`${e.exitCode === 2 ? 'InvalidInput' : 'Error'}: ${e.message}`)
    return e.exitCode ?? 1
  }
}

const isMain = (() => {
  try {
    return resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url))
  } catch {
    return false
  }
})()
if (isMain) process.exit(main())
