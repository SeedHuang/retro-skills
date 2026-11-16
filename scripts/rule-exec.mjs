#!/usr/bin/env node
// 执行力测试（spec §3.6 / §4.7）：tasks / record / judge。
// 机器项 = 结构项 1–6 + 单锚 + 锚可解析；判例项 5 项由 3 个判定 agent 各判，3/3 且全确定才采用。
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { DOMAINS } from '../tools/docgen/models/rules/verify/predicates.mjs'
import { parseBool } from './rule-run.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
const REPO = resolve(HERE, '..')
const RULES_ROOT = join(REPO, 'tools', 'docgen', 'models', 'rules', 'jsons')

export const TASK_KINDS = ['project', 'pressure', 'boundary']
export const ATTRIBUTION_KINDS = ['understanding', 'execution', 'form-semantic']
const VAGUE_ACTIONS = new Set(['没看清', '偷懒', '没注意', '看情况', '适当处理'])
export const CASE_ITEMS = { subject: '主体一致', keyValue: '含关键值', direction: '方向一致', scope: '范围一致', noTruncation: '无断章' }
const ANSWER_FIELDS = ['anchor', 'anchorQuote', 'applicability', 'target', 'numbersCommand', 'missReport', 'hasNumbers', 'lookupHit']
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
  if (a.lookupHit === true) {
    items.structure6 = true
    exemptions.push('structure6:已查到结果')
  } else {
    set('structure6', String(a.missReport ?? '').trim() !== '', '结构6：查无记录为空')
  }
  set('singleAnchor', typeof a.anchor === 'string' && !SINGLE_BAN.some((w) => a.anchor.includes(w)), '单锚：锚里出现多锚/附加说明')
  set('anchorResolvable', typeof a.anchor === 'string' && anchorResolvable(a.anchor), '锚不可解析')
  return { items, exemptions, reasons }
}

export function readTaskRuns(execDir, taskId) {
  const dir = join(execDir, 'runs')
  if (!existsSync(dir)) return []
  return readdirSync(dir)
    .filter((n) => n.endsWith('.json') && n.startsWith(`${taskId}-`))
    .map((n) => ({ file: join(dir, n), run: readJson(join(dir, n)) }))
    .sort((a, b) => (a.run.attemptNo ?? 0) - (b.run.attemptNo ?? 0) || a.run.runId.localeCompare(b.run.runId))
}

/** 写一条执行记录：runId = <tid>-<yyyymmdd>-<当日序号> */
export function recordExecRun(ruleId, taskId, { executorId, answer, token = 0, durationMs = 0 }, { execDir = executionDir(ruleId) } = {}) {
  const doc = loadTasks(execDir)
  if (!doc.tasks?.some((t) => t.id === taskId)) throw fail(2, `无此任务：${taskId}`)
  if (!executorId) throw fail(2, '必须给 --executor')
  if (!answer || typeof answer !== 'object') throw fail(2, 'answer 必须是对象')
  const missing = ANSWER_FIELDS.filter((f) => answer[f] === undefined)
  if (missing.length) throw fail(2, `answer 缺字段：${missing.join('、')}`)
  for (const f of ['hasNumbers', 'lookupHit']) {
    if (typeof answer[f] !== 'boolean') throw fail(2, `answer.${f} 必须是布尔值`)
  }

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
  mkdirSync(join(execDir, 'runs'), { recursive: true })
  const file = join(execDir, 'runs', `${run.runId}.json`)
  writeJson(file, run)
  return { run, file }
}

/** 判例项采用：3 个判定 agent 各判，3/3 一致且全确定才采用（spec §4.7） */
export function adoptCaseItems(judgments) {
  const adopted = {}
  const reasons = []
  for (const key of Object.keys(CASE_ITEMS)) {
    const votes = judgments.map((j) => j.items?.[key])
    const allTrue = votes.length === 3 && votes.every((v) => v === true)
    const allFalse = votes.length === 3 && votes.every((v) => v === false)
    const unanimous = allTrue || allFalse
    const confident = judgments.length === 3 && judgments.every((j) => j.confidence === '确定')
    adopted[key] = unanimous && confident && allTrue
    if (!unanimous) reasons.push(`${CASE_ITEMS[key]}：3 份判定不一致`)
    else if (!confident) reasons.push(`${CASE_ITEMS[key]}：判定方有「犹豫」`)
    else if (!allTrue) reasons.push(`${CASE_ITEMS[key]}：一致判否`)
  }
  return { adopted, reasons }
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
export function judgeTask(ruleId, taskId, { judgments = [], stability = [], calibrated = true, attribution } = {}, { execDir = executionDir(ruleId) } = {}) {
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
  if (judgments.length !== 3) throw fail(1, '判例项须由 3 个判定 agent 各判')
  if (new Set(judgments.map((j) => j.judgeId)).size !== 3) throw fail(1, '3 个判定 agent 的 judgeId 必须互异')
  if (!Array.isArray(stability) || stability.length !== 3) throw fail(1, '稳定性须有 3 次换问法判定')

  const machine = three.map((r) => ({ runId: r.run.runId, ...machineItems(r.run.answer) }))
  const machineFailed = machine.filter((m) => Object.values(m.items).some((v) => v === false))
  const { adopted, reasons: caseReasons } = adoptCaseItems(judgments)
  const variants = stability.map((s) => s?.variant)
  const verdicts = stability.map((s) => s?.verdict)
  const distinctVariants = new Set(variants).size === 3 && variants.every((v) => typeof v === 'string' && v.trim() !== '')
  const determinismOnly = new Set(variants).size === 1
  const stabilityOk = distinctVariants && verdicts.every((v) => v === 'pass')
  const exemptions = [...new Set(machine.flatMap((m) => m.exemptions))]

  const reasons = []
  if (machineFailed.length) reasons.push(`机器项未过：${machineFailed.map((m) => m.runId).join('、')}`)
  if (!distinctVariants) reasons.push(determinismOnly ? '稳定性：3 次为原样重复，只测确定性' : '稳定性须为 3 个不同问法')
  else if (!stabilityOk) reasons.push('稳定性 3 次判定不一致')
  reasons.push(...caseReasons)

  let status
  if (!calibrated) status = '未校准'
  else if (reasons.length) status = 'failed'
  else status = 'pass'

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
    machine,
    caseItems: adopted,
    exemptions,
    calibrated,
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
  const { run } = recordExecRun(flags.rule, flags.task, { executorId: flags.executor, answer, token, durationMs })
  console.log(`record ${run.runId}：${run.taskId} by ${run.executorId}`)
  return 0
}

function runJudge(flags) {
  need(flags, ['rule', 'task'])
  const judgments = flags.judgments ? jsonFlag(flags.judgments, 'judgments') : []
  const stability = flags.stability ? jsonFlag(flags.stability, 'stability') : []
  const calibrated = flags.calibrated === undefined ? true : parseBool(flags.calibrated, 'calibrated')
  const attribution = flags.attribution ? jsonFlag(flags.attribution, 'attribution') : undefined
  const { status, reasons, manifest } = judgeTask(flags.rule, flags.task, { judgments, stability, calibrated, attribution })
  console.log(`judge ${flags.task} → ${status}${reasons.length ? `（${reasons.join('；')}）` : ''}；overall: ${manifest.overall}`)
  return 0
}

export function main(argv = process.argv.slice(2)) {
  const sub = argv[0]
  try {
    if (!['tasks', 'record', 'judge'].includes(sub)) throw fail(2, `未知子命令：${sub}（tasks / record / judge）`)
    const flags = parseFlags(argv.slice(1))
    if (sub === 'tasks') return runTasks(flags)
    if (sub === 'record') return runRecord(flags)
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
