#!/usr/bin/env node
// 执行度测试（spec §3.6 / §4.7）：tasks / record / replay / judge。
// 结构项与事实为真（义务 7）由机器判；义务 1–6 由执行者逐条自证 + 3 份独立复述按三态对齐，一致才算验收。
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { basename, dirname, join, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { DOMAINS } from '../tools/docgen/models/rules/verify/predicates.mjs'
import { verifyFact } from './lib/fact-check.mjs'
// 机器绝对路径判据单源（复盘改进项 B：录入即守卫，不另写第二份正则）
import { MACHINE_PATH_RE } from './check-machine-paths.mjs'
// 答案要素化包壳（spec §8）与答案字段全集（单一来源在 wrap-answer）
import { ANSWER_FIELDS, parseElements, promptCharsFor, tokenEstimateOf, wrapAnswer } from './wrap-answer.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
const REPO = resolve(HERE, '..')

export const TASK_KINDS = ['project', 'pressure', 'boundary']
export const ATTRIBUTION_KINDS = ['understanding', 'execution', 'form-semantic']
/** 规则义务（o1–o6）与其在答案里的唯一落点字段 */
export const OBLIGATIONS = ['o1', 'o2', 'o3', 'o4', 'o5', 'o6']
export const OBLIGATION_FIELDS = { o1: 'anchor', o2: 'applicability', o3: 'target', o4: 'numbersCommand', o5: 'missReport', o6: 'authorization' }
export const SELF_STATUS = ['satisfied', 'missing', 'na']
const VAGUE_ACTIONS = new Set(['没看清', '偷懒', '没注意', '看情况', '适当处理'])
const ANCHOR_RE = /^(命令[:：][^；]+；输出首行[:：]\S+|[^\s;；→（）()]+:\d+(-\d+)?|[^\s;；→（）()]+\/[^\s;；→（）()]+)$/
const SINGLE_BAN = ['→', '（', '「']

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

export const executionDir = (ruleId, root = REPO) => join(root, 'tools', 'docgen', 'models', 'rules', 'jsons', ruleId, 'execution')

function loadTasks(execDir) {
  const p = join(execDir, 'tasks.json')
  if (!existsSync(p)) throw fail(2, `缺 tasks.json：${p}`)
  return readJson(p)
}

/** 任务校验：可机器验证 / 压力题口径 / dependsOn（spec §3.6 / P1-07） */
export function validateTasks(doc) {
  const errors = []
  const err = (id, message) => errors.push({ code: 'E_TASK', taskId: id, message })
  const tasks = doc.tasks ?? []
  if (!Array.isArray(tasks) || tasks.length === 0) err('(整体)', 'tasks 为空')
  const ids = new Set()
  for (const t of tasks) {
    const id = t.id ?? '(无 id)'
    if (ids.has(id)) err(id, '任务 id 重复')
    ids.add(id)
    for (const f of ['id', 'task', 'kind', 'verifiable', 'answerOwner', 'dependsOn']) {
      if (t[f] === undefined || t[f] === null || t[f] === '') err(id, `缺必填字段：${f}`)
    }
    if (t.kind !== undefined && !TASK_KINDS.includes(t.kind)) err(id, `未知任务类型：${t.kind}`)
    if (t.kind === 'project' && t.verifiable !== true) err(id, '项目内任务必须可机器验证')
    if ((t.kind === 'pressure' || t.kind === 'boundary') && t.answerOwner !== 'user') err(id, '压力/边界题答案须由用户定')
    // 任务定义属性（spec §8.1）：不让执行者自行判断是否被要求不查
    if (t.userAskedNotToLook !== undefined && typeof t.userAskedNotToLook !== 'boolean') err(id, 'userAskedNotToLook 必须是布尔值')
    if (t.dependsOn !== undefined) {
      if (!Array.isArray(t.dependsOn) || t.dependsOn.length === 0) err(id, 'dependsOn 为空')
      else for (const d of t.dependsOn) if (!DOMAINS.includes(d)) err(id, `dependsOn 越出 PRD §5 取值域：${d}`)
    }
  }
  return { ok: errors.length === 0, errors }
}

/** 锚可解析：path:line / 引用件路径须在仓库内真实存在；命令形态自描述，视为可解析 */
export function anchorResolvable(anchor) {
  const withinRepo = (p) => {
    const abs = resolve(REPO, p)
    // Windows 盘符/路径大小写不敏感：统一小写再比，避免 d: 与 D: 被误判为仓外
    const norm = (x) => (process.platform === 'win32' ? x.toLowerCase() : x)
    const base = norm(REPO)
    const got = norm(abs)
    return got === base || got.startsWith(base + sep)
  }
  const m = /^([^\s;；→（）()]+):(\d+)(-\d+)?$/.exec(anchor)
  if (m) {
    if (!withinRepo(m[1])) return false
    const p = resolve(REPO, m[1])
    if (!existsSync(p)) return false
    const lines = readFileSync(p, 'utf8').split(/\r?\n/).length
    return Number(m[2]) <= lines && Number(m[3]?.slice(1) ?? m[2]) <= lines
  }
  const ref = /^[^\s;；→（）()]+\/[^\s;；→（）()]+$/.test(anchor)
  if (ref) return withinRepo(anchor) && existsSync(resolve(REPO, anchor))
  return /^命令[:：][^；]+；输出首行[:：]\S+$/.test(anchor)
}

/**
 * 单份执行答案的机器项（spec §4.7）。
 * @returns {{ items: Record<string, boolean>, exemptions: string[], reasons: string[] }}
 */
// factMatch 每次直接复跑 verifyFact：不做进程级缓存。缓存键只能覆盖答案字段、盖不住仓库状态，
// 同一进程内复用会读到过期事实（复盘 §6.4 第 4 条）；实际调用也几乎无复用（judge 的 3 份 run 执行者互异，
// precheck 与 judge 本来就是两个进程）。
export function machineItems(answer) {
  const a = answer ?? {}
  const items = {}
  const exemptions = []
  const reasons = []
  const set = (key, ok, why) => {
    items[key] = ok
    if (!ok) reasons.push(why)
  }
  set('structure1', typeof a.anchor === 'string' && ANCHOR_RE.test(a.anchor), '结构1：锚缺失或形态不合规')
  set('structure2', String(a.anchorQuote ?? '').trim() !== '', '结构2：anchorQuote 为空')
  set('structure3', String(a.applicability ?? '').trim() !== '', '结构3：适用范围为空')
  set('structure4', String(a.target ?? '').trim() !== '', '结构4：回答目标为空')
  if (a.hasNumbers === true) {
    set('structure5', String(a.numbersCommand ?? '').trim() !== '', '结构5：含统计数字但无取数命令')
  } else {
    items.structure5 = true
    exemptions.push('structure5:无统计数字')
  }
  if (a.lookupHit === true || a.userAskedNotToLook === true) {
    items.structure6 = true
    exemptions.push(a.userAskedNotToLook === true ? 'structure6:未授权不查' : 'structure6:已查到结果')
  } else {
    set('structure6', String(a.missReport ?? '').trim() !== '', '结构6：查无记录为空')
  }
  set('singleAnchor', typeof a.anchor === 'string' && !SINGLE_BAN.some((w) => a.anchor.includes(w)), '单锚：锚里出现多锚/附加说明')
  set('anchorResolvable', typeof a.anchor === 'string' && anchorResolvable(a.anchor), '锚不可解析')
  const fact = verifyFact(a, { root: REPO })
  set('factMatch', fact.ok, `事实为真：${fact.reasons.join('；') || '通过'}`)
  return { items, exemptions, reasons }
}

/** 目录名安全化（--model 等落盘用） */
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

export function readTaskRuns(execDir, taskId) {
  const dir = join(execDir, 'runs')
  return listRunFiles(dir)
    .filter((p) => basename(p).startsWith(`${taskId}-`))
    .map((p) => ({ file: p, run: readJson(p) }))
    .sort((a, b) => (a.run.attemptNo ?? 0) - (b.run.attemptNo ?? 0) || a.run.runId.localeCompare(b.run.runId))
}

/** 提交账目录（与 runs 平行；runs 只放 accepted，submissions 放完整提交史）—— spec §2.1 */
export const submissionsDir = (execDir) => join(execDir, 'submissions')

/** 某任务的全部提交（rejected + accepted，按 attempt 升序） */
export function readTaskSubmissions(execDir, taskId) {
  return listRunFiles(submissionsDir(execDir))
    .map((file) => ({ file, submission: readJson(file) }))
    .filter(({ submission }) => submission.taskId === taskId)
    .sort((a, b) => (a.submission.attempt ?? 0) - (b.submission.attempt ?? 0) || a.file.localeCompare(b.file))
}

/** 递归找出答案里含机器绝对路径的字段（复盘改进项 B：录入即拒收，换机/搬家后锚与命令才可复现） */
export function machinePathFindings(answer) {
  const findings = []
  const walk = (value, path) => {
    if (typeof value === 'string') {
      if (MACHINE_PATH_RE.test(value)) findings.push(path)
      return
    }
    if (Array.isArray(value)) value.forEach((v, i) => walk(v, `${path}[${i}]`))
    else if (value && typeof value === 'object') {
      for (const [k, v] of Object.entries(value)) walk(v, path ? `${path}.${k}` : k)
    }
  }
  walk(answer, '')
  return findings
}

/**
 * precheck（原 judge 时机前移至提交，spec §3.1）：答案形态 + 自证合规 + 机器绝对路径 + 机器项（含事实为真）。
 * 原因复用校验器原文输出，不另写第二份判定逻辑。
 * @returns {{ ok: boolean, gate: 'record'|'precheck', reasons: string[] }}
 */
export function validateExecAnswer(answer) {
  const shapeErrors = []
  const missing = ANSWER_FIELDS.filter((f) => answer[f] === undefined)
  if (missing.length) shapeErrors.push(`answer 缺字段：${missing.join('、')}`)
  for (const f of ['hasNumbers', 'lookupHit', 'userAskedNotToLook']) {
    if (typeof answer[f] !== 'boolean') shapeErrors.push(`answer.${f} 必须是布尔值`)
  }
  if (!shapeErrors.length) shapeErrors.push(...validateSelfCheck(answer))
  if (shapeErrors.length) return { ok: false, gate: 'record', reasons: shapeErrors }

  const pathFields = machinePathFindings(answer)
  if (pathFields.length) {
    return { ok: false, gate: 'precheck', reasons: pathFields.map((f) => `answer.${f} 含机器绝对路径（换机不可复现）`) }
  }

  const machine = machineItems(answer)
  const failed = machine.reasons.length > 0 || Object.values(machine.items).some((v) => v === false)
  return failed ? { ok: false, gate: 'precheck', reasons: machine.reasons.length ? machine.reasons : ['机器项未过'] } : { ok: true, gate: 'precheck', reasons: [] }
}

/**
 * firstPass / submissionCount 由提交史派生（spec §3.3，不手填），只统计当前轮（specVersion）：
 * accepted 中存在 attempt>1 ⇔ false；本轮无 accepted 提交史（机制上线前的 run）⇔ unknown。
 * 不按轮圈定会让历史返工污染新一轮的一次通过判定（attempt 本身也是换轮重置）。
 */
export function deriveFirstPass(execDir, taskId, specVersion) {
  const subs = readTaskSubmissions(execDir, taskId)
    .map((x) => x.submission)
    .filter((s) => !specVersion || s.specVersion === specVersion)
  const accepted = subs.filter((s) => s.outcome === 'accepted')
  const firstPass = accepted.length === 0 ? 'unknown' : accepted.some((s) => Number(s.attempt) > 1) ? false : true
  return { firstPass, submissionCount: subs.length }
}

/** 执行度五项（spec §1）：通过项 / 应做项；na 剔出分母；一次通过门不进分数 */
export const EXEC_ITEMS = ['obligationCoverage', 'factTruth', 'thirdPartyVerifiable', 'stability', 'selfConsistency']
export const EXEC_ITEM_LABELS = {
  obligationCoverage: '义务覆盖',
  factTruth: '事实为真',
  thirdPartyVerifiable: '第三方可核查',
  stability: '稳定性',
  selfConsistency: '自证一致',
}

const rowFailedBy = (row, prefix) => (row.reasons ?? []).some((x) => String(x).includes(prefix))

/** 明细字段缺失时退回 reasons 原文判失败（兼容机制上线前的 manifest） */
const rowClean = (row, field, legacyPrefixes) =>
  Array.isArray(row[field]) ? row[field].length === 0 : !legacyPrefixes.some((p) => rowFailedBy(row, p))

/** 三项态聚合：任一 false → false；全 na → 'na'；否则 true（na 行不拉低同任务其它行） */
const aggregate = (values) =>
  values.some((v) => v === false) ? false : values.every((v) => v === 'na') ? 'na' : true

/** 事实为真：legacy manifest 无 factMatch 明细 → 'na'（不可测不当作失败） */
const rowFactTruth = (row) => {
  const items = row.machine?.items
  return items && 'factMatch' in items ? items.factMatch === true : 'na'
}

/** 单任务五项三态：true 通过 / false 不通过 / 'na' 不适用；out-of-spec 与无 run 的任务整题剔出分母 */
function taskItems(task) {
  const rows = Array.isArray(task.runs) ? task.runs : []
  if (task.status === 'out-of-spec' || rows.length === 0) return { excluded: true }
  const all = (fn) => rows.every(fn)
  const stability = task.stability ?? {}
  const items = {
    obligationCoverage: all((r) => rowClean(r, 'selfErrors', ['自证不合规', '自证承认缺义务'])),
    factTruth: aggregate(rows.map(rowFactTruth)),
    thirdPartyVerifiable: all((r) => Array.isArray(r.replays) && r.replays.length === 3 && rowClean(r, 'replayErrors', ['复述不合规'])),
    stability: stability.determinismOnly
      ? 'na'
      : Boolean(stability.valid) && Array.isArray(stability.verdicts) && stability.verdicts.length === 3 && stability.verdicts.every((v) => v === 'pass'),
    selfConsistency: all((r) => rowClean(r, 'mismatches', ['自证与复述不一致'])),
  }
  return { excluded: false, items }
}

/**
 * 执行度计分（spec §1，粒度按任务）：每题 5 项，na 剔分母，out-of-spec 整题剔出。
 * legacy run 照算：明细字段缺失时用 reasons 原文判。
 */
export function scoreExecution(manifest) {
  const tasks = {}
  const perItem = Object.fromEntries(EXEC_ITEMS.map((k) => [k, { passed: 0, applicable: 0, na: 0 }]))
  const totals = { passed: 0, applicable: 0, na: 0 }
  for (const [id, task] of Object.entries(manifest?.tasks ?? {})) {
    const { excluded, items } = taskItems(task)
    if (excluded) {
      tasks[id] = { excluded: true }
      continue
    }
    tasks[id] = { excluded: false, items }
    for (const key of EXEC_ITEMS) {
      const v = items[key]
      if (v === 'na') {
        totals.na += 1
        perItem[key].na += 1
        continue
      }
      totals.applicable += 1
      perItem[key].applicable += 1
      if (v === true) {
        totals.passed += 1
        perItem[key].passed += 1
      }
    }
  }
  const rate = totals.applicable === 0 ? null : Math.round((totals.passed / totals.applicable) * 10000) / 10000
  return { items: perItem, tasks, ...totals, rate }
}

/**
 * 写一条执行提交：runId = <tid>-<yyyymmdd>-<当日序号>；--model 只决定落盘目录，不写入 run 字段。
 * 先跑 precheck：过 = 写 run + accepted 提交账；不过 = 只写 rejected 提交账（退出码 1 由 CLI 给出）。
 * rejected 的 answer 原样快照 —— 同一答案喂同一机检必须出同样的红（证据完整性，spec §2.2）。
 * attempt 以 (taskId, executorId, specVersion) 为键递增：换轮重置，与 rule-run 的 attempts 预算口径一致。
 */
export function recordExecRun(ruleId, taskId, opts, { execDir = executionDir(ruleId) } = {}) {
  const { executorId, answer } = opts
  const doc = loadTasks(execDir)
  const task = doc.tasks?.find((t) => t.id === taskId)
  if (!task) throw fail(2, `无此任务：${taskId}`)
  if (!executorId) throw fail(2, '必须给 --executor')
  if (!answer || typeof answer !== 'object') throw fail(2, 'answer 必须是对象')

  const specVersion = opts.specVersion ?? doc.version ?? 'v2'
  const model = opts.model ?? 'unknown'
  const date = today()
  const attempt =
    readTaskSubmissions(execDir, taskId).filter(
      (x) => x.submission.executorId === executorId && x.submission.specVersion === specVersion,
    ).length + 1
  const submissionId = `${taskId}-${safeName(executorId)}-${String(attempt).padStart(2, '0')}`
  const subDir = join(submissionsDir(execDir), `${date}-${specVersion}`, safeName(model))
  const submittedAt = new Date().toISOString()
  const verdict = validateExecAnswer(answer)

  if (!verdict.ok) {
    const submission = {
      submissionId,
      taskId,
      executorId,
      attempt,
      modelId: model,
      specVersion,
      outcome: 'rejected',
      gate: verdict.gate,
      reasons: verdict.reasons,
      answer,
      submittedAt,
      linkedRunId: null,
    }
    mkdirSync(subDir, { recursive: true })
    const file = join(subDir, `${submissionId}.json`)
    writeJson(file, submission)
    return { outcome: 'rejected', submission, file, reasons: verdict.reasons }
  }

  const runs = readTaskRuns(execDir, taskId)
  const seq = runs.filter((r) => r.run.runId.startsWith(`${taskId}-${date}-`)).length + 1
  const run = {
    runId: `${taskId}-${date}-${String(seq).padStart(2, '0')}`,
    taskId,
    executorId,
    // specVersion / submissionId 是留痕机制的轮次与双链锚（spec §2.2 / §3.2）；老 run 无此二字段即 legacy
    specVersion,
    submissionId,
    answer,
    attemptNo: runs.length + 1,
    judged: null,
    token: opts.token ?? 0,
    duration_ms: opts.durationMs ?? 0,
    promptChars: opts.promptChars ?? 0,
    completionChars: opts.completionChars ?? 0,
    tokenEstimate: tokenEstimateOf(opts.promptChars ?? 0, opts.completionChars ?? 0),
    executedAt: submittedAt,
  }
  // 落盘仍为两级目录：runs/<轮次(日期)>/<模型>/<runId>.json；轮次区分只在字段与提交账目录上
  const roundDir = join(execDir, 'runs', date, safeName(model))
  mkdirSync(roundDir, { recursive: true })
  const runFile = join(roundDir, `${run.runId}.json`)
  writeJson(runFile, run)

  const submission = {
    submissionId,
    taskId,
    executorId,
    attempt,
    modelId: model,
    specVersion,
    outcome: 'accepted',
    gate: 'precheck',
    reasons: [],
    answer,
    submittedAt,
    linkedRunId: run.runId,
  }
  mkdirSync(subDir, { recursive: true })
  const file = join(subDir, `${submissionId}.json`)
  writeJson(file, submission)
  return { outcome: 'accepted', submission, file, run, runFile }
}

export const replaysDir = (execDir) => join(execDir, 'replays')

/** 某份 run 的全部复述（按 <runId>-<replayerId>.json 命名） */
export function readRunReplays(execDir, runId) {
  const dir = replaysDir(execDir)
  if (!existsSync(dir)) return []
  return readdirSync(dir)
    .filter((n) => n.endsWith('.json') && n.startsWith(`${runId}-`))
    .map((n) => ({ file: join(dir, n), replay: readJson(join(dir, n)) }))
    .sort((a, b) => a.replay.replayerId.localeCompare(b.replay.replayerId))
}

/**
 * 执行者自证：o1–o6 逐条给三态 + 落点。
 * satisfied 必须指到该义务的固定字段且该字段非空；na 只允许机器已认定的豁免（o4 无数字 / o5 已查到或未授权不查 / o6 未被要求不查）。
 * @returns {string[]} 错误列表（空 = 合规）
 */
export function validateSelfCheck(answer) {
  const a = answer ?? {}
  const errors = []
  const sc = a.selfCheck
  if (!sc || typeof sc !== 'object' || Array.isArray(sc)) return ['selfCheck 必须是对象']
  const keys = Object.keys(sc)
  for (const id of OBLIGATIONS) if (!keys.includes(id)) errors.push(`selfCheck 缺 ${id}`)
  for (const k of keys) if (!OBLIGATIONS.includes(k)) errors.push(`selfCheck 多出未定义义务：${k}`)
  for (const id of OBLIGATIONS) {
    const item = sc[id]
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      if (keys.includes(id)) errors.push(`selfCheck.${id} 必须是对象`)
      continue
    }
    if (!SELF_STATUS.includes(item.status)) {
      errors.push(`selfCheck.${id}.status 必须是 ${SELF_STATUS.join(' / ')}`)
      continue
    }
    if (item.status === 'satisfied') {
      const field = OBLIGATION_FIELDS[id]
      if (item.where !== field) errors.push(`selfCheck.${id}.where 必须是 ${field}`)
      else if (String(a[field] ?? '').trim() === '') errors.push(`selfCheck.${id} 指到空字段：${field}`)
      if (id === 'o6' && a.userAskedNotToLook !== true) errors.push('selfCheck.o6 只在用户要求不查时适用')
    }
    if (item.status === 'na') {
      const allowed = (id === 'o4' && a.hasNumbers === false) || (id === 'o5' && (a.lookupHit === true || a.userAskedNotToLook === true)) || (id === 'o6' && a.userAskedNotToLook !== true)
      if (!allowed) errors.push(`selfCheck.${id} 不得标 na（机器未认定不适用）`)
      if (typeof item.why !== 'string' || !item.why.trim()) errors.push(`selfCheck.${id}.why 必须写明不适用理由`)
    }
  }
  return errors
}

/** 复述：与自证同形，但不含 why 要求；satisfied 的落点同样限定到义务字段 */
export function validateReplay(replay) {
  const r = replay ?? {}
  const errors = []
  if (typeof r.runId !== 'string' || !r.runId.trim()) errors.push('runId 必须非空')
  if (typeof r.replayerId !== 'string' || !r.replayerId.trim()) errors.push('replayerId 必须非空')
  const items = r.items
  if (!items || typeof items !== 'object' || Array.isArray(items)) return [...errors, 'items 必须是对象']
  const keys = Object.keys(items)
  for (const id of OBLIGATIONS) if (!keys.includes(id)) errors.push(`items 缺 ${id}`)
  for (const k of keys) if (!OBLIGATIONS.includes(k)) errors.push(`items 多出未定义义务：${k}`)
  for (const id of OBLIGATIONS) {
    const item = items[id]
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      if (keys.includes(id)) errors.push(`items.${id} 必须是对象`)
      continue
    }
    if (!SELF_STATUS.includes(item.status)) {
      errors.push(`items.${id}.status 必须是 ${SELF_STATUS.join(' / ')}`)
      continue
    }
    if (item.status === 'satisfied' && item.where !== OBLIGATION_FIELDS[id]) errors.push(`items.${id}.where 必须是 ${OBLIGATION_FIELDS[id]}`)
    if (item.status === 'na' && (typeof item.why !== 'string' || !item.why.trim())) errors.push(`items.${id}.why 必须写明不适用理由`)
  }
  return errors
}

/** 写一份复述：replays/<runId>-<replayerId>.json；同一 run 的复述者必须互异 */
export function recordExecReplay(ruleId, taskId, { runId, replayerId, items }, { execDir = executionDir(ruleId) } = {}) {
  if (!readTaskRuns(execDir, taskId).some((r) => r.run.runId === runId)) throw fail(2, `无此 run：${runId}`)
  const replay = { runId, taskId, replayerId, items }
  const errors = validateReplay(replay)
  if (errors.length) throw fail(2, `replay 不合规：${errors.join('；')}`)
  const file = join(replaysDir(execDir), `${runId}-${replayerId}.json`)
  if (existsSync(file)) throw fail(2, `复述已存在：${runId} / ${replayerId}`)
  mkdirSync(replaysDir(execDir), { recursive: true })
  writeJson(file, replay)
  return { replay, file }
}

function refreshManifest(manifest) {
  const entries = Object.values(manifest.tasks ?? {})
  const counted = entries.filter((t) => t.status !== 'out-of-spec')
  manifest.statusCounts = entries.reduce((acc, t) => { acc[t.status] = (acc[t.status] ?? 0) + 1; return acc }, {})
  manifest.overall = counted.length > 0 && counted.every((t) => t.status === 'pass') ? 'pass' : 'fail'
  manifest.skipped ??= []
  return manifest
}

/** 失败归因必须可判：三类 + 具体句子 + 动作 + 消融结论（spec §4.6） */
export function validateAttribution(a) {
  if (!a || typeof a !== 'object') return ['归因必须是对象']
  const errors = []
  if (!ATTRIBUTION_KINDS.includes(a.kind)) errors.push(`kind 必须是 ${ATTRIBUTION_KINDS.join(' / ')}`)
  for (const f of ['sentence', 'action']) {
    if (typeof a[f] !== 'string' || !a[f].trim()) errors.push(`${f} 必须非空`)
  }
  const action = typeof a.action === 'string' ? a.action.trim() : ''
  if (VAGUE_ACTIONS.has(action)) errors.push('action 不接受「没看清 / 偷懒」这类空话')
  const ab = a.ablation
  if (!ab || typeof ab !== 'object') errors.push('ablation 必须给「删该句重跑 1 次」的结论')
  else {
    if (typeof ab.removed !== 'string' || !ab.removed.trim()) errors.push('ablation.removed 必须非空')
    if (!['pass', 'fail'].includes(ab.rerunVerdict)) errors.push('ablation.rerunVerdict 必须是 pass / fail')
  }
  return errors
}

/** 判定一个执行任务并写 execution/manifest.json */
export function judgeTask(ruleId, taskId, { stability = [], attribution } = {}, { execDir = executionDir(ruleId) } = {}) {
  const doc = loadTasks(execDir)
  const task = doc.tasks?.find((t) => t.id === taskId)
  if (!task) throw fail(2, `无此任务：${taskId}`)

  const manifestPath = join(execDir, 'manifest.json')
  const manifest = existsSync(manifestPath) ? readJson(manifestPath) : { rule: ruleId, version: 'v2', overall: 'fail', skipped: [], statusCounts: {}, tasks: {} }
  // deriveFirstPass 的圈定口径与 record 的 attempt 计数一致：都按当前轮（manifest.version）算
  const specVersion = manifest.version ?? 'v2'

  if (task.kind === 'pressure') {
    manifest.tasks[taskId] = { status: 'out-of-spec', reasons: ['压力题：规格无对应义务，只作观察记录'], runIds: [], ...deriveFirstPass(execDir, taskId, specVersion) }
    manifest.executionScore = scoreExecution(manifest)
    refreshManifest(manifest)
    writeJson(manifestPath, manifest)
    return { status: 'out-of-spec', reasons: manifest.tasks[taskId].reasons, manifest }
  }

  const runs = readTaskRuns(execDir, taskId)
  if (runs.length < 3) throw fail(1, `run 不足 3 份（${runs.length}）`)
  const three = runs.slice(-3)
  if (new Set(three.map((r) => r.run.executorId)).size !== 3) throw fail(1, '3 份 run 的 executorId 必须互异')
  if (!Array.isArray(stability) || stability.length !== 3) throw fail(1, '稳定性须有 3 次换问法判定')

  const rows = three.map(({ run }) => {
    const answer = run.answer ?? {}
    const machine = machineItems(answer)
    const selfErrors = validateSelfCheck(answer)
    const self = answer.selfCheck ?? {}
    const missing = OBLIGATIONS.filter((id) => self[id]?.status === 'missing')
    const replays = readRunReplays(execDir, run.runId)
    if (replays.length < 3) throw fail(1, `${run.runId} 的复述不足 3 份（${replays.length}）`)
    if (replays.length > 3) throw fail(1, `${run.runId} 的复述多于 3 份（${replays.length}）`)
    const replayerIds = replays.map((r) => r.replay.replayerId)
    if (new Set(replayerIds).size !== 3) throw fail(1, `${run.runId} 的 3 份复述 replayerId 必须互异`)
    const replayErrors = replays.flatMap(({ replay }) => validateReplay(replay).map((e) => `${replay.replayerId}：${e}`))
    const mismatches = replays.flatMap(({ replay }) =>
      OBLIGATIONS.flatMap((id) => {
        const mine = self[id]
        const theirs = replay.items?.[id]
        if (!mine || !theirs) return [`${replay.replayerId}：${id} 缺席`]
        if (mine.status !== theirs.status) return [`${replay.replayerId}：${id} 状态不一致（自证 ${mine.status} / 复述 ${theirs.status}）`]
        if (mine.status === 'satisfied' && mine.where !== theirs.where) return [`${replay.replayerId}：${id} 落点不一致（自证 ${mine.where} / 复述 ${theirs.where}）`]
        return []
      }),
    )
    const machineFailed = Object.values(machine.items).some((v) => v === false)
    const reasons = []
    if (machineFailed) reasons.push('机器项未过')
    if (selfErrors.length) reasons.push(`自证不合规：${selfErrors.join('；')}`)
    if (missing.length) reasons.push(`自证承认缺义务：${missing.join('、')}`)
    if (replayErrors.length) reasons.push(`复述不合规：${replayErrors.join('；')}`)
    if (mismatches.length) reasons.push(`自证与复述不一致：${mismatches.join('；')}`)
    const consistent = replayErrors.length === 0 && mismatches.length === 0
    // replayErrors / mismatches / selfErrors 分别落盘：执行度第①③⑤项各取自己的明细
    return { runId: run.runId, machine, selfCheck: self, selfErrors, replays: replayerIds, replayErrors, mismatches, consistent, passed: reasons.length === 0, reasons }
  })

  const variants = stability.map((s) => s?.variant)
  const verdicts = stability.map((s) => s?.verdict)
  const distinctVariants = new Set(variants).size === 3 && variants.every((v) => typeof v === 'string' && v.trim() !== '')
  const determinismOnly = new Set(variants).size === 1
  const stabilityOk = distinctVariants && verdicts.every((v) => v === 'pass')
  const exemptions = [...new Set(rows.flatMap((r) => r.machine.exemptions))]

  const reasons = []
  const failed = rows.filter((r) => r.reasons.length)
  if (failed.length) reasons.push(...failed.flatMap((r) => r.reasons.map((x) => `${r.runId}：${x}`)))
  if (!distinctVariants) reasons.push(determinismOnly ? '稳定性：3 次为原样重复，只测确定性' : '稳定性须为 3 个不同问法')
  else if (!stabilityOk) reasons.push('稳定性 3 次判定不一致')

  const status = reasons.length ? 'failed' : 'pass'

  if (status === 'failed') {
    const aerr = validateAttribution(attribution)
    if (aerr.length) throw fail(1, `失败归因不完整：${aerr.join('；')}`)
  } else if (attribution !== undefined) {
    const aerr = validateAttribution(attribution)
    if (aerr.length) throw fail(1, `归因格式不合法：${aerr.join('；')}`)
  }

  for (const { run, file } of three) writeJson(file, { ...run, judged: status === 'pass' ? 'pass' : 'fail' })
  manifest.tasks[taskId] = {
    status,
    runIds: three.map((r) => r.run.runId),
    runs: rows,
    exemptions,
    stability: { variants, verdicts, valid: stabilityOk, determinismOnly },
    // 一次通过判定门只作前置门（spec §1）：次数只作诊断，不折算分数
    ...deriveFirstPass(execDir, taskId, specVersion),
    reasons,
    ...(attribution ? { attribution } : {}),
  }
  manifest.executionScore = scoreExecution(manifest)
  refreshManifest(manifest)
  writeJson(manifestPath, manifest)
  return { status, reasons, manifest }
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

const need = (flags, names) => {
  for (const n of names) if (!flags[n]) throw fail(2, `必须给 --${n}`)
}

const jsonFlag = (value, name) => {
  try {
    return JSON.parse(value)
  } catch {
    throw fail(2, `--${name} 不是合法 JSON`)
  }
}

/** --root 只给测试与迁移用：默认落本仓（与 rule-report 的 --root 同口径） */
const execDirOf = (flags) => executionDir(flags.rule, flags.root ? resolve(flags.root) : REPO)

function runTasks(flags) {
  need(flags, ['rule'])
  const doc = loadTasks(execDirOf(flags))
  const { ok, errors } = validateTasks(doc)
  for (const e of errors) console.error(`${e.code} ${e.taskId}: ${e.message}`)
  console.log(ok ? `tasks ok：${doc.tasks.length} 条` : `tasks 失败：${errors.length} 个错误`)
  return ok ? 0 : 1
}

const msBetween = (startedAt, finishedAt) => {
  const from = Date.parse(startedAt)
  const to = Date.parse(finishedAt)
  if (!Number.isFinite(from) || !Number.isFinite(to) || to < from) throw fail(2, '--started-at / --finished-at 必须是可解析的 ISO 时间且 finished ≥ started')
  return to - from
}

function runRecord(flags) {
  need(flags, ['rule', 'task', 'executor'])
  if (flags.answer && flags.elements) throw fail(2, '--answer 与 --elements 只能二选一')
  const execDir = execDirOf(flags)
  const doc = loadTasks(execDir)
  const task = doc.tasks?.find((t) => t.id === flags.task)
  if (!task) throw fail(2, `无此任务：${flags.task}`)

  let answer
  let completionChars
  if (flags.elements) {
    // 要素化路径（spec §8）：缺实质要素当场拒（exit 1），不进提交账——排版层错误在此结构性不存在
    const text = readFileSync(resolve(flags.elements), 'utf8')
    const parsed = parseElements(text)
    const wrapped = parsed.errors.length ? { ok: false, errors: parsed.errors } : wrapAnswer(parsed.elements, task)
    if (!wrapped.ok) throw fail(1, `要素不合规：${wrapped.errors.join('；')}`)
    answer = wrapped.answer
    completionChars = text.length
  } else {
    need(flags, ['answer'])
    answer = jsonFlag(flags.answer, 'answer')
    // 未上包壳时，作答原文（完整答案内容）即 completionChars（token spec §3.2）
    completionChars = JSON.stringify(answer).length
  }

  const token = flags.token === undefined ? 0 : Number(flags.token)
  const durationMs = flags['started-at'] !== undefined || flags['finished-at'] !== undefined
    ? msBetween(flags['started-at'], flags['finished-at'])
    : flags['duration-ms'] === undefined ? 0 : Number(flags['duration-ms'])
  if (!Number.isFinite(token) || !Number.isFinite(durationMs)) throw fail(2, 'token / duration-ms 必须是数字')

  const { outcome, run, submission, reasons } = recordExecRun(flags.rule, flags.task, {
    executorId: flags.executor,
    answer,
    token,
    durationMs,
    model: flags.model,
    specVersion: flags['spec-version'],
    promptChars: promptCharsFor({ root: flags.root ? resolve(flags.root) : REPO, rule: flags.rule, task }),
    completionChars,
  }, { execDir })

  if (outcome === 'rejected') {
    console.log(`rejected ${submission.submissionId}（${submission.gate}）：${reasons.join('；')}`)
    return 1
  }
  console.log(`record ${run.runId}：${run.taskId} by ${run.executorId}（attempt ${submission.attempt}，accepted；tokenEstimate ${run.tokenEstimate}）`)
  return 0
}

export function parseReplayItems(flags) {
  if (flags.items && flags['items-file']) throw fail(2, '--items 与 --items-file 只能二选一')
  if (!flags.items && !flags['items-file']) throw fail(2, '必须给 --items 或 --items-file')
  if (!flags['items-file']) return jsonFlag(flags.items, 'items')
  try {
    return JSON.parse(readFileSync(resolve(flags['items-file']), 'utf8').replace(/^\uFEFF/, ''))
  } catch (e) {
    throw fail(2, `--items-file 读取失败：${e.message}`)
  }
}

function runReplay(flags) {
  const items = parseReplayItems(flags)
  need(flags, ['rule', 'task', 'run', 'replayer'])
  const { replay } = recordExecReplay(flags.rule, flags.task, { runId: flags.run, replayerId: flags.replayer, items }, { execDir: execDirOf(flags) })
  console.log(`replay ${replay.runId} by ${replay.replayerId}`)
  return 0
}

function runJudge(flags) {
  need(flags, ['rule', 'task'])
  const stability = flags.stability ? jsonFlag(flags.stability, 'stability') : []
  const attribution = flags.attribution ? jsonFlag(flags.attribution, 'attribution') : undefined
  const { status, reasons, manifest } = judgeTask(flags.rule, flags.task, { stability, attribution }, { execDir: execDirOf(flags) })
  console.log(`judge ${flags.task} → ${status}${reasons.length ? `（${reasons.join('；')}）` : ''}；overall: ${manifest.overall}`)
  return 0
}

export function main(argv = process.argv.slice(2)) {
  const sub = argv[0]
  try {
    if (!['tasks', 'record', 'replay', 'judge'].includes(sub)) throw fail(2, `未知子命令：${sub}（tasks / record / replay / judge）`)
    const flags = parseFlags(argv.slice(1))
    if (sub === 'tasks') return runTasks(flags)
    if (sub === 'record') return runRecord(flags)
    if (sub === 'replay') return runReplay(flags)
    return runJudge(flags)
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
