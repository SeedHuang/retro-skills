#!/usr/bin/env node
// 执行力测试（spec §3.6 / §4.7）：tasks / record / replay / judge。
// 结构项与事实为真（义务 7）由机器判；义务 1–6 由执行者逐条自证 + 3 份独立复述按三态对齐，一致才算验收。
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { basename, dirname, join, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { DOMAINS } from '../tools/docgen/models/rules/verify/predicates.mjs'
import { verifyFact } from './lib/fact-check.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
const REPO = resolve(HERE, '..')
const RULES_ROOT = join(REPO, 'tools', 'docgen', 'models', 'rules', 'jsons')

export const TASK_KINDS = ['project', 'pressure', 'boundary']
export const ATTRIBUTION_KINDS = ['understanding', 'execution', 'form-semantic']
/** 规则义务（o1–o6）与其在答案里的唯一落点字段 */
export const OBLIGATIONS = ['o1', 'o2', 'o3', 'o4', 'o5', 'o6']
export const OBLIGATION_FIELDS = { o1: 'anchor', o2: 'applicability', o3: 'target', o4: 'numbersCommand', o5: 'missReport', o6: 'authorization' }
export const SELF_STATUS = ['satisfied', 'missing', 'na']
const VAGUE_ACTIONS = new Set(['没看清', '偷懒', '没注意', '看情况', '适当处理'])
const ANSWER_FIELDS = ['anchor', 'anchorQuote', 'applicability', 'target', 'numbersCommand', 'missReport', 'hasNumbers', 'lookupHit', 'userAskedNotToLook', 'authorization', 'selfCheck', 'claimSubject', 'claimValue']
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

export const executionDir = (ruleId) => join(RULES_ROOT, ruleId, 'execution')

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
// factMatch 结果按答案事实字段缓存：judge 对同一答案逐 run 复用，命令不必每次复跑。
// 键必须覆盖 verifyFact 读到的全部字段（含 target：conclusion 为空时 claimText 由 target 拼出）；
// 判定进程短命，不担心 rule 文件中途变更。
const factCache = new Map()
const factCacheKey = (a) =>
  JSON.stringify([a.anchor, a.anchorQuote, a.conclusion, a.target, a.hasNumbers, a.numbersCommand, a.numberCommand, a.numberValue, a.claimSubject, a.claimValue])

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
  const factKey = factCacheKey(a)
  let fact = factCache.get(factKey)
  if (!fact) {
    fact = verifyFact(a, { root: REPO })
    factCache.set(factKey, fact)
  }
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

/** 写一条执行记录：runId = <tid>-<yyyymmdd>-<当日序号>；--model 只决定落盘目录，不写入 run 字段 */
export function recordExecRun(ruleId, taskId, { executorId, answer, token = 0, durationMs = 0, model = 'unknown' }, { execDir = executionDir(ruleId) } = {}) {
  const doc = loadTasks(execDir)
  if (!doc.tasks?.some((t) => t.id === taskId)) throw fail(2, `无此任务：${taskId}`)
  if (!executorId) throw fail(2, '必须给 --executor')
  if (!answer || typeof answer !== 'object') throw fail(2, 'answer 必须是对象')
  const missing = ANSWER_FIELDS.filter((f) => answer[f] === undefined)
  if (missing.length) throw fail(2, `answer 缺字段：${missing.join('、')}`)
  for (const f of ['hasNumbers', 'lookupHit', 'userAskedNotToLook']) {
    if (typeof answer[f] !== 'boolean') throw fail(2, `answer.${f} 必须是布尔值`)
  }
  const selfErrors = validateSelfCheck(answer)
  if (selfErrors.length) throw fail(2, `answer.selfCheck 不合规：${selfErrors.join('；')}`)

  const runs = readTaskRuns(execDir, taskId)
  const date = today()
  const seq = runs.filter((r) => r.run.runId.startsWith(`${taskId}-${date}-`)).length + 1
  const run = {
    runId: `${taskId}-${date}-${String(seq).padStart(2, '0')}`,
    taskId,
    executorId,
    answer,
    attemptNo: runs.length + 1,
    judged: null,
    token,
    duration_ms: durationMs,
    executedAt: new Date().toISOString(),
  }
  // 落盘为两级目录：runs/<轮次(日期)>/<模型>/<runId>.json（执行力 run 无 specVersion，轮次用日期单独成轮）
  const roundDir = join(execDir, 'runs', date, safeName(model))
  mkdirSync(roundDir, { recursive: true })
  const file = join(roundDir, `${run.runId}.json`)
  writeJson(file, run)
  return { run, file }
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

  if (task.kind === 'pressure') {
    manifest.tasks[taskId] = { status: 'out-of-spec', reasons: ['压力题：规格无对应义务，只作观察记录'], runIds: [] }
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
    return { runId: run.runId, machine, selfCheck: self, replays: replayerIds, consistent, passed: reasons.length === 0, reasons }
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
    reasons,
    ...(attribution ? { attribution } : {}),
  }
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

function runTasks(flags) {
  need(flags, ['rule'])
  const doc = loadTasks(executionDir(flags.rule))
  const { ok, errors } = validateTasks(doc)
  for (const e of errors) console.error(`${e.code} ${e.taskId}: ${e.message}`)
  console.log(ok ? `tasks ok：${doc.tasks.length} 条` : `tasks 失败：${errors.length} 个错误`)
  return ok ? 0 : 1
}

function runRecord(flags) {
  need(flags, ['rule', 'task', 'executor', 'answer'])
  const answer = jsonFlag(flags.answer, 'answer')
  const token = flags.token === undefined ? 0 : Number(flags.token)
  const durationMs = flags['duration-ms'] === undefined ? 0 : Number(flags['duration-ms'])
  if (!Number.isFinite(token) || !Number.isFinite(durationMs)) throw fail(2, 'token / duration-ms 必须是数字')
  const { run } = recordExecRun(flags.rule, flags.task, { executorId: flags.executor, answer, token, durationMs, model: flags.model })
  console.log(`record ${run.runId}：${run.taskId} by ${run.executorId}`)
  return 0
}

function runReplay(flags) {
  need(flags, ['rule', 'task', 'run', 'replayer', 'items'])
  const items = jsonFlag(flags.items, 'items')
  const { replay } = recordExecReplay(flags.rule, flags.task, { runId: flags.run, replayerId: flags.replayer, items })
  console.log(`replay ${replay.runId} by ${replay.replayerId}`)
  return 0
}

function runJudge(flags) {
  need(flags, ['rule', 'task'])
  const stability = flags.stability ? jsonFlag(flags.stability, 'stability') : []
  const attribution = flags.attribution ? jsonFlag(flags.attribution, 'attribution') : undefined
  const { status, reasons, manifest } = judgeTask(flags.rule, flags.task, { stability, attribution })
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
