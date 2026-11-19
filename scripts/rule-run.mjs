#!/usr/bin/env node
// 运行 / 判定 / 状态机（spec §3.4 / §4.4–§4.6）：record / judge / status。
// 状态枚举沿 PRD §5；pass 的四条判定见 §3.3；gate 前置与校准出口见 §4.6。
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { basename, dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { DOMAINS } from '../tools/docgen/models/rules/verify/predicates.mjs'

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

const today = () => {
  const d = new Date()
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`
}

export const normalizeAnswer = (answer) => JSON.stringify([...new Set((answer ?? []).map(String))].sort())
export const understandingDir = (ruleId, root = REPO) => join(root, 'tools', 'docgen', 'models', 'rules', 'jsons', ruleId, 'understanding')
const runsDir = (understanding) => join(understanding, 'runs')
/** 目录名 / 文件名安全化（modelId 等落盘用） */
const safeName = (s) => String(s ?? 'unknown').replace(/[^A-Za-z0-9._-]+/g, '-')

/** 递归列出 runs/ 下所有 run JSON（跳过 round.json），兼容旧扁平与「轮次/模型」两级结构 */
function listRunFiles(dir, out = []) {
  if (!existsSync(dir)) return out
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (e.name === 'round.json') continue
    const p = join(dir, e.name)
    if (e.isDirectory()) listRunFiles(p, out)
    else if (e.name.endsWith('.json')) out.push(p)
  }
  return out
}

function loadQuestions(understanding) {
  const p = join(understanding, 'questions.json')
  if (!existsSync(p)) throw fail(2, `缺 questions.json：${p}`)
  return readJson(p)
}

export function readRuns(understanding, questionId) {
  const dir = runsDir(understanding)
  return listRunFiles(dir)
    .filter((p) => basename(p).startsWith(`${questionId}-`))
    .map((p) => ({ file: p, run: readJson(p) }))
    .sort((a, b) => (a.run.attemptNo ?? 0) - (b.run.attemptNo ?? 0) || a.run.runId.localeCompare(b.run.runId))
}

/** 计入预算的尝试数（ablation / stability / spec_cascade 不计）；可按 specVersion 圈定当前规格 */
export const countAttempts = (runs, { specVersion } = {}) =>
  runs.filter((r) => (!specVersion || r.specVersion === specVersion) && BUDGETED_KINDS.has(r.attemptKind)).length

/** 写入一条运行记录；runId = <qid>-<yyyymmdd>-<当日序号>（spec §4.4） */
export function recordRun(ruleId, questionId, opts, { understanding = understandingDir(ruleId) } = {}) {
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
  const date = today()
  const seq = runs.filter((r) => r.run.runId.startsWith(`${questionId}-${date}-`)).length + 1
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
  const run = {
    runId: `${questionId}-${date}-${String(seq).padStart(2, '0')}`,
    questionId,
    specVersion: opts.specVersion ?? currentVersion ?? 'v2',
    promptVersion: opts.promptVersion ?? 'p1',
    modelId: opts.modelId ?? 'unknown',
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
    attemptNo: runs.length + 1,
    token: opts.token ?? 0,
    duration_ms: opts.durationMs ?? 0,
    promptChars,
    completionChars,
    tokenEstimate,
    executedAt: new Date().toISOString(),
  }
  // 落盘为两级目录：runs/<轮次(日期-specVersion)>/<模型>/<runId>.json
  const roundDir = join(runsDir(understanding), `${date}-${run.specVersion}`, safeName(run.modelId))
  mkdirSync(roundDir, { recursive: true })
  const file = join(roundDir, `${run.runId}.json`)
  writeJson(file, run)
  return { run, file }
}

/**
 * 判定一题（spec §3.3 四条 + §4.6 状态转移）。
 * 返回 null status 表示 run 不足，调用方不写 pass。
 */
export function computeStatus(runs, question, { calibrated = true, specVersion } = {}) {
  const scoped = specVersion ? runs.filter((r) => r.specVersion === specVersion) : runs
  const counted = scoped.filter((r) => BUDGETED_KINDS.has(r.attemptKind))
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

function refreshManifest(manifest, questions) {
  const entries = Object.values(manifest.questions ?? {})
  manifest.statusCounts = entries.reduce((acc, q) => { acc[q.status] = (acc[q.status] ?? 0) + 1; return acc }, {})
  manifest.overall = entries.length > 0 && entries.every((q) => q.status === 'pass') ? 'pass' : 'fail'
  manifest.nodes = buildNodes(questions)
  manifest.skipped ??= []
  manifest.stale ??= []
  return manifest
}

/** 判定并写 manifest；run 不足时抛 exit 1，不落 pass */
export function judgeQuestion(ruleId, questionId, { calibrated = true, classification, disposition, understanding = understandingDir(ruleId) } = {}) {
  const questions = loadQuestions(understanding)
  const question = questions.cases?.find((c) => c.id === questionId)
  if (!question) throw fail(2, `无此题：${questionId}`)
  assertQuestionDomains(questions)

  const runs = readRuns(understanding, questionId)
  const manifestPath = join(understanding, 'manifest.json')
  const manifest = existsSync(manifestPath) ? readJson(manifestPath) : { rule: ruleId, version: 'v2', overall: 'fail', skipped: [], statusCounts: {}, questions: {}, stale: [], nodes: {} }
  // 与 recordRun 同一口径：manifest 缺 version 字段时回退 'v2'，避免 judge 混算所有 specVersion 的 run
  const specVersion = manifest.version ?? 'v2'
  const outcome = computeStatus(runs.map((r) => r.run), question, { calibrated, specVersion })
  if (!outcome.status) throw fail(1, outcome.reasons.join('；'))

  const scoped = runs.filter((r) => r.run.specVersion === specVersion)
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

  const attempts = countAttempts(runs.map((r) => r.run), { specVersion })
  manifest.questions[questionId] = {
    status: outcome.status,
    runIds: three.map((r) => r.run.runId),
    statusEvidence: { [outcome.status]: relative(understanding, three.at(-1).file).replace(/\\/g, '/') },
    attempts,
    // 信心只作观察项：不否决 pass，但保留在 manifest 供报告引用
    hesitant: outcome.hesitant === true,
    // stale / blocked-model 的失效标记留待 S7 接入（spec §4.6）；此处恒 false，不装有效
    needsRetest: false,
    frozen: outcome.status === 'key-disputed',
    keyDispute: { counterexampleFlip: false, userApproval: false },
    reasons: outcome.reasons,
  }
  const leavesPath = join(understanding, 'leaves.json')
  manifest.understandingScore = scoreUnderstanding(manifest, questions, existsSync(leavesPath) ? readJson(leavesPath) : null)
  refreshManifest(manifest, questions)
  writeJson(manifestPath, manifest)
  return { status: outcome.status, reasons: outcome.reasons, manifest, manifestPath }
}

/** 状态表（spec §3.4 status）：按 manifest 打印每题状态与整体结论 */
export function statusReport(ruleId, { understanding = understandingDir(ruleId) } = {}) {
  const manifestPath = join(understanding, 'manifest.json')
  if (!existsSync(manifestPath)) throw fail(2, `尚未判定：缺 ${manifestPath}`)
  const questions = loadQuestions(understanding)
  assertQuestionDomains(questions)
  const manifest = refreshManifest(readJson(manifestPath), questions)
  const rows = Object.entries(manifest.questions).map(([id, q]) => ({ id, status: q.status, attempts: q.attempts, runIds: q.runIds }))
  return { manifest, rows }
}

function parseFlags(argv) {
  const flags = {}
  for (let i = 0; i < argv.length; i += 1) {
    const name = argv[i]
    if (!name.startsWith('--')) throw fail(2, `未知参数：${name}`)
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
const fileJson = (p) => {
  try {
    return readJson(resolve(p))
  } catch (e) {
    throw fail(2, `--file 读取失败：${e.message}`)
  }
}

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
  const failures = []
  let ok = 0
  doc.runs.forEach((item, i) => {
    const label = `第 ${i + 1} 项（${item?.question ?? '?'}）`
    try {
      const pick = (key) => item?.[key] ?? defaults[key]
      for (const key of ['question', 'model', 'prompt', 'context', 'attemptKind']) {
        if (!pick(key)) throw fail(2, `缺 ${key}（可在 defaults 提供）`)
      }
      const { run } = recordRun(flags.rule, pick('question'), {
        answer: item.answer,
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
      const { status, reasons } = judgeQuestion(flags.rule, question, {
        calibrated: pick('calibrated') ?? true,
        classification: pick('classification'),
        disposition: pick('disposition'),
        understanding,
      })
      console.log(`judge ${question} → ${status}${reasons.length ? `（${reasons.join('；')}）` : ''}`)
      ok += 1
    } catch (e) {
      failures.push(`${label}：${e.message}`)
    }
  })
  for (const f of failures) console.error(f)
  console.log(`batch judge ${failures.length ? `失败：${ok}/${list.length} 题` : `ok：${ok} 题`}`)
  return failures.length ? 1 : 0
}

function runRecord(flags) {
  if (flags.file) return runRecordBatch(flags)
  requireFlags(flags, ['rule', 'question', 'answer', 'model', 'prompt', 'context', 'attempt-kind'])
  const answer = parseJsonFlag(flags.answer, 'answer')
  if (!Array.isArray(answer)) throw fail(2, '--answer 必须是 JSON 数组')
  const readings = flags.readings ? parseJsonFlag(flags.readings, 'readings') : []
  const grounding = flags.grounding ? parseJsonFlag(flags.grounding, 'grounding') : []
  const token = flags.token === undefined ? 0 : Number(flags.token)
  const durationMs = flags['duration-ms'] === undefined ? 0 : Number(flags['duration-ms'])
  if (!Number.isFinite(token) || !Number.isFinite(durationMs)) throw fail(2, 'token / duration-ms 必须是数字')
  const numFlag = (name) => {
    if (flags[name] === undefined) return undefined
    const n = Number(flags[name])
    if (!Number.isFinite(n) || n < 0) throw fail(2, `--${name} 必须是非负数字`)
    return n
  }
  const { run } = recordRun(flags.rule, flags.question, {
    answer,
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
  const { status, reasons, manifestPath } = judgeQuestion(flags.rule, flags.question, {
    calibrated: flags.calibrated === undefined ? true : parseBool(flags.calibrated, 'calibrated'),
    classification: flags.classification,
    disposition: flags.disposition,
    understanding: understandingDir(flags.rule, rootOf(flags)),
  })
  console.log(`judge ${flags.question} → ${status}${reasons.length ? `（${reasons.join('；')}）` : ''}；manifest: ${manifestPath}`)
  return 0
}

function runStatus(flags) {
  requireFlags(flags, ['rule'])
  const { manifest, rows } = statusReport(flags.rule, { understanding: understandingDir(flags.rule, rootOf(flags)) })
  for (const r of rows) console.log(`${r.id}\t${r.status}\tattempts=${r.attempts}\truns=${r.runIds.join(',') || '—'}`)
  console.log(`overall: ${manifest.overall}（${Object.entries(manifest.statusCounts).map(([k, v]) => `${k} ${v}`).join(' / ') || '无题'}）`)
  console.log(`skipped: ${manifest.skipped.length ? manifest.skipped.join('、') : '无'}`)
  return 0
}

export function main(argv = process.argv.slice(2)) {
  const sub = argv[0]
  try {
    if (!['record', 'judge', 'status'].includes(sub)) throw fail(2, `未知子命令：${sub}（record / judge / status）`)
    const flags = parseFlags(argv.slice(1))
    if (sub === 'record') return runRecord(flags)
    if (sub === 'judge') return runJudge(flags)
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
