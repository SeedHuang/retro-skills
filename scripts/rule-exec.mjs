#!/usr/bin/env node
// 执行度测试（spec §3.6 / §4.7）：tasks / record / replay / judge。
// 结构项与事实为真（义务 7）由机器判；义务 1–6 由执行者逐条自证 + 3 份独立复述按三态对齐，一致才算验收。
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, statSync, unlinkSync, writeFileSync } from 'node:fs'
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from 'node:path'
import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { DOMAINS } from '../tools/docgen/models/rules/verify/predicates.mjs'
import { FACT_CLAIM_FIELDS } from '../tools/docgen/models/rules/types/schema.mjs'
import { verifyFact } from './lib/fact-check.mjs'
import { listJsonFiles } from './lib/scan.mjs'
// 锚形态判据单源：与 wrap-answer 共用，禁止两套正则
import { ANCHOR_RE, SINGLE_BAN } from './lib/anchor-form.mjs'
// 机器绝对路径判据单源（复盘改进项 B：录入即守卫，不另写第二份正则）
import { MACHINE_PATH_RE } from './check-machine-paths.mjs'
// 答案要素化包壳（spec §8）与答案字段全集（单一来源在 wrap-answer）；
// FORMAT_SPEC / formatSpecSha 也从 wrap-answer 取，派发文本禁止另抄一份格式细则造成第二真相
import { ANSWER_FIELDS, ELEMENT_KEYS, FORMAT_SPEC, formatSpecSha, parseElements, promptCharsFor, tokenEstimateOf, wrapAnswer } from './wrap-answer.mjs'
// 交接件单源（任务书 / 空骨架 / 禁读段 / 预检）：四个派发入口都走这里，禁止另抄模板
import { banReadBlock, checkSkeleton, elementTypeErrors, unknownSkeletonKeys, writeHandoff } from './lib/handoff.mjs'
// 稳定性比较口径单源（spec FR-05）：字段与比较逻辑只在这里
import { compareMaterialFields } from './lib/stability.mjs'
import { durationMsOf, readStart, timingDir, timingFileFor } from './lib/timing.mjs'
import { DEFAULT_STALE_AFTER_SEC, SLOT_LIMIT, acquireSlot, releaseSlot } from './lib/slots.mjs'
import { appendDeviation, appendDeviationOnce } from './lib/deviations.mjs'
import { formatRunId, nextRunSeq, parseRunId } from './lib/run-id.mjs'
import { currentRoundId, isStrictRound, safeCurrentRoundId, sessionIdError, sessionInterval, sessionStartedAt } from './lib/session.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
const REPO = resolve(HERE, '..')

import { OBLIGATIONS, OBLIGATION_FIELDS, SELF_STATUS } from './lib/obligations.mjs'
export const TASK_KINDS = ['project', 'pressure', 'boundary']
export const ATTRIBUTION_KINDS = ['understanding', 'execution', 'form-semantic']
// 规则义务（o1–o6）、落点字段与自证三态的单源在 lib/obligations.mjs（handoff 也引用同一份）
export { OBLIGATIONS, OBLIGATION_FIELDS, SELF_STATUS }
/** 义务清单生成器版本：进缓存键（spec §12 R1-a=B：规则内容 + 生成器版本） */
export const CHECKLIST_GENERATOR_VERSION = 'replay-slim-v2'
/** 清单长度上限（非空白字符，spec §10 S4 / S10） */
export const CHECKLIST_MAX_CHARS = 300
/** 端到端总时长的计时口径：人工观察（不可复核）/ 外层计时实测 */
export const ROUND_META_MEASURES = ['session-observation', 'measure-command']
const ROUND_META_NOTE_MAX = 200
const VAGUE_ACTIONS = new Set(['没看清', '偷懒', '没注意', '看情况', '适当处理'])

const readJson = (p) => JSON.parse(readFileSync(p, 'utf8').replace(/^\uFEFF/, ''))
const writeJson = (p, v) => writeFileSync(p, JSON.stringify(v, null, 2) + '\n')

function fail(exitCode, message) {
  const e = new Error(message)
  e.exitCode = exitCode
  return e
}

/** execution 目录反推仓库根（<root>/tools/docgen/models/rules/jsons/<rule>/execution） */
const rootOfExecDir = (execDir) => resolve(execDir, '..', '..', '..', '..', '..', '..', '..')

/** 旧轮判定：报告目录 run.json 存在且无 strictIndependence 才允许回退平铺打点；run.json 缺失视为新轮 */
function isLegacyRound(root, rule) {
  const ptrPath = join(root, 'tools', 'docgen', 'models', 'rules', 'jsons', rule, 'execution', 'eval-run.json')
  if (!existsSync(ptrPath)) return false
  let ptr
  try {
    ptr = readJson(ptrPath)
  } catch {
    return false
  }
  if (!ptr?.reportDir) return false
  const runPath = join(isAbsolute(String(ptr.reportDir)) ? String(ptr.reportDir) : join(root, String(ptr.reportDir)), 'run.json')
  if (!existsSync(runPath)) return false
  try {
    const run = readJson(runPath)
    return run !== null && !('strictIndependence' in run)
  } catch {
    return false
  }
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
 * 规则模型里作用于作答事实字段（当前 claimSubject）的判据叶子：交给 fact-check 复核。
 * 模型缺文件/坏 JSON 时退回空数组（临时 root 的测试与历史规则不受影响；模型形态由 rules:gate 把关）。
 */
function claimRuleLeaves(ruleId, root = REPO) {
  if (!ruleId) return []
  const file = join(root, 'tools', 'docgen', 'models', 'rules', 'jsons', ruleId, 'index.json')
  if (!existsSync(file)) return []
  let doc
  try {
    doc = readJson(file)
  } catch {
    return []
  }
  const out = []
  // 只沿 assert 顶层与 allOf 链取叶子：与 schema 的 checkFactClaimPlacement 放行口径一致。
  // anyOf / oneOf / not / when / unless 下的位置由 rules:gate 拦；这里若照取会按合取语义单判，丢掉择一或取反语义。
  const walk = (n) => {
    if (!n || typeof n !== 'object') return
    if (FACT_CLAIM_FIELDS.includes(n.field)) {
      out.push(n)
      return
    }
    for (const x of Array.isArray(n.allOf) ? n.allOf : []) walk(x)
  }
  for (const a of doc.assert ?? []) walk(a)
  return out
}

/**
 * 单份执行答案的机器项（spec §4.7）。
 * @returns {{ items: Record<string, boolean>, exemptions: string[], reasons: string[] }}
 */
// factMatch 每次直接复跑 verifyFact：不做进程级缓存。缓存键只能覆盖答案字段、盖不住仓库状态，
// 同一进程内复用会读到过期事实（复盘 §6.4 第 4 条）；实际调用也几乎无复用（judge 的 3 份 run 执行者互异，
// precheck 与 judge 本来就是两个进程）。
export function machineItems(answer, { skipFact = false, ruleId } = {}) {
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
  // 复述的机械四项只用结构项；跳过事实复跑，避免每条 replay 重复执行作答里的命令
  if (!skipFact) {
    const fact = verifyFact(a, { root: REPO, claims: claimRuleLeaves(ruleId) })
    set('factMatch', fact.ok, `事实为真：${fact.reasons.join('；') || '通过'}`)
  }
  return { items, exemptions, reasons }
}

/** 目录名安全化（--model 等落盘用） */
const safeName = (s) => String(s ?? 'unknown').replace(/[^A-Za-z0-9._-]+/g, '-')

export function readTaskRuns(execDir, taskId) {
  const dir = join(execDir, 'runs')
  return listJsonFiles(dir)
    .filter((p) => basename(p).startsWith(`${taskId}-`))
    .map((p) => ({ file: p, run: readJson(p) }))
    // 哨兵 / 非 run 文件不得混入：只收 runId 可解析且 id 匹配的条目
    .filter(({ run }) => parseRunId(run?.runId)?.id === taskId)
    .sort((a, b) => (a.run.attemptNo ?? 0) - (b.run.attemptNo ?? 0) || String(a.run.runId ?? '').localeCompare(String(b.run.runId ?? '')))
}

/** 提交账目录（与 runs 平行；runs 只放 accepted，submissions 放完整提交史）—— spec §2.1 */
export const submissionsDir = (execDir) => join(execDir, 'submissions')

/** run 的模型身份：run JSON 的 modelId 优先；legacy run（无此字段）从目录 runs/<模型>/ 反推 */
export const runModelId = (entry) =>
  entry.run.modelId ?? (basename(dirname(entry.file)) !== 'runs' ? basename(dirname(entry.file)) : undefined)

/** 某任务的全部提交（rejected + accepted，按 attempt 升序） */
export function readTaskSubmissions(execDir, taskId) {
  return listJsonFiles(submissionsDir(execDir))
    .map((file) => ({ file, submission: readJson(file) }))
    .filter(({ submission }) => submission.taskId === taskId)
    .sort((a, b) => (a.submission.attempt ?? 0) - (b.submission.attempt ?? 0) || a.file.localeCompare(b.file))
}

/**
 * migrate-submissions：把 `submissions/<模型>/<specVersion>--<submissionId>.json` 改为 `<submissionId>.json`（FR-02）。
 * 冲突键 = submissionId（同 rule × 同模型 × 全部 specVersion）；命中即中止、零改名；幂等、可 --dry-run。
 */
export function migrateSubmissions(ruleId, { root = REPO, yes = false, dryRun = false } = {}) {
  const execDir = executionDir(ruleId, root)
  const rel = (p) => relative(root, p).replace(/\\/g, '/')
  const renames = []
  const conflicts = []
  const seen = new Map()
  for (const f of listJsonFiles(submissionsDir(execDir))) {
    const name = basename(f)
    const m = /^(.+?)--(.+\.json)$/.exec(name)
    if (!m) continue // 已是新名
    const [, oldVersion, newName] = m
    const to = join(dirname(f), newName)
    if (seen.has(to)) conflicts.push(`${rel(f)} 与 ${rel(seen.get(to))}（同 submissionId 跨版本同名）`)
    else seen.set(to, f)
    if (existsSync(to)) conflicts.push(`${rel(f)} → ${rel(to)}（目标已存在）`)
    renames.push({ from: f, to, oldVersion })
  }
  if (conflicts.length) throw fail(2, `migrate-submissions：冲突 ${conflicts.length} 处：${conflicts.join('、')}`)

  const plan = () => {
    for (const r of renames) console.log(`rename ${rel(r.from)} -> ${rel(r.to)}`)
    console.log(`migrate-submissions ${ruleId}：${renames.length} 个文件待去版本前缀`)
  }
  if (dryRun) {
    plan()
    console.log('dry-run：未写盘')
    return { renamed: 0, noop: renames.length === 0 }
  }
  if (!yes) {
    plan()
    console.log('预演完成（未写盘）；加 --yes 执行迁移')
    return { renamed: 0, noop: renames.length === 0 }
  }
  if (renames.length === 0) {
    console.log(`migrate-submissions ${ruleId}：no-op`)
    return { renamed: 0, noop: true }
  }
  for (const r of renames) renameSync(r.from, r.to)
  console.log(`migrate-submissions ${ruleId}：改名 ${renames.length} 份`)
  return { renamed: renames.length, noop: false }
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
export function validateExecAnswer(answer, { ruleId } = {}) {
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

  const machine = machineItems(answer, { ruleId })
  const failed = machine.reasons.length > 0 || Object.values(machine.items).some((v) => v === false)
  return failed ? { ok: false, gate: 'precheck', reasons: machine.reasons.length ? machine.reasons : ['机器项未过'] } : { ok: true, gate: 'precheck', reasons: [] }
}

/**
 * firstPass / submissionCount 由提交史派生（spec §3.3，不手填），只统计当前轮（specVersion）：
 * accepted 中存在 attempt>1 ⇔ false；本轮无 accepted 提交史（机制上线前的 run）⇔ unknown。
 * 不按轮圈定会让历史返工污染新一轮的一次通过判定（attempt 本身也是换轮重置）。
 * 多模型（spec §4.2-2）：modelId 给了只圈定该模型的提交史。
 */
export function deriveFirstPass(execDir, taskId, specVersion, { modelId } = {}) {
  const subs = readTaskSubmissions(execDir, taskId)
    .map((x) => x.submission)
    .filter((s) => (!specVersion || s.specVersion === specVersion) && (!modelId || s.modelId === modelId))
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

/** 稳定性摘要：新 manifest 为数组（每项 variant/verdict/sessionId），旧 manifest 仍是对象摘要 */
function stabilityFlags(stability) {
  if (Array.isArray(stability)) {
    const variants = stability.map((s) => s?.variant)
    const verdicts = stability.map((s) => s?.verdict)
    const distinct = new Set(variants).size === 3 && variants.every((v) => typeof v === 'string' && v.trim() !== '')
    return { valid: distinct && verdicts.every((v) => v === 'pass'), determinismOnly: new Set(variants).size === 1 }
  }
  const legacy = stability ?? {}
  return {
    valid: Boolean(legacy.valid) && Array.isArray(legacy.verdicts) && legacy.verdicts.length === 3 && legacy.verdicts.every((v) => v === 'pass'),
    determinismOnly: legacy.determinismOnly === true,
  }
}

/** 单任务五项三态：true 通过 / false 不通过 / 'na' 不适用；out-of-spec 与无 run 的任务整题剔出分母；null = 该模型未判定，同样剔出 */
function taskItems(task) {
  const rows = Array.isArray(task?.runs) ? task.runs : []
  if (!task || task.status === 'out-of-spec' || rows.length === 0) return { excluded: true }
  const all = (fn) => rows.every(fn)
  const stability = stabilityFlags(task.stability)
  const items = {
    obligationCoverage: all((r) => rowClean(r, 'selfErrors', ['自证不合规', '自证承认缺义务'])),
    factTruth: aggregate(rows.map(rowFactTruth)),
    thirdPartyVerifiable: all((r) => Array.isArray(r.replays) && r.replays.length === 3 && rowClean(r, 'replayErrors', ['复述不合规'])),
    stability: stability.determinismOnly ? 'na' : stability.valid,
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
 * 写一条执行提交：runId = <tid>-<yyyymmdd>-<当日序号>；--model 必填，写入 modelId 并决定落盘目录。
 * 先跑 precheck：过 = 写 run + accepted 提交账；不过 = 只写 rejected 提交账（退出码 1 由 CLI 给出）。
 * rejected 的 answer 原样快照 —— 同一答案喂同一机检必须出同样的红（证据完整性，spec §2.2）。
 * attempt 以 (taskId, executorId, specVersion) 为键递增：换轮重置，与 rule-run 的 attempts 预算口径一致。
 */
export function recordExecRun(ruleId, taskId, opts, { execDir = executionDir(ruleId) } = {}) {
  const sidError = sessionIdError(opts.sessionId)
  if (sidError) throw fail(2, sidError)
  const { executorId, answer } = opts
  const roundId = safeCurrentRoundId(rootOfExecDir(execDir), ruleId)
  const doc = loadTasks(execDir)
  const task = doc.tasks?.find((t) => t.id === taskId)
  if (!task) throw fail(2, `无此任务：${taskId}`)
  if (!executorId) throw fail(2, '必须给 --executor')
  if (!answer || typeof answer !== 'object') throw fail(2, 'answer 必须是对象')

  const specVersion = opts.specVersion ?? doc.version ?? 'v2'
  const model = opts.model
  const note = String(opts.note ?? '').trim().slice(0, 200)
  if (!model) throw fail(2, '必须给 --model（模型是评测身份维度，不允许落 unknown）')
  // attempt 以 (taskId, executorId, specVersion, modelId) 为键递增（spec 多模型 §4.2-1）：换轮或换模型重置
  const attempt =
    readTaskSubmissions(execDir, taskId).filter(
      (x) => x.submission.executorId === executorId && x.submission.specVersion === specVersion && x.submission.modelId === model,
    ).length + 1
  const submissionId = `${taskId}-${safeName(executorId)}-${String(attempt).padStart(2, '0')}`
  const subDir = join(submissionsDir(execDir), safeName(model))
  // 单活跃版本不变式：submissionId 去版本前缀后不得跨 specVersion 同名（spec FR-02）
  const targetFile = join(subDir, `${submissionId}.json`)
  if (existsSync(targetFile)) {
    const prev = readJson(targetFile)
    if (prev?.specVersion !== specVersion) {
      throw fail(2, `submissionId 冲突：${submissionId} 已属于 ${prev?.specVersion}；先 --init/--reopen 清理旧版本`)
    }
  }
  const submittedAt = new Date().toISOString()
  const verdict = validateExecAnswer(answer, { ruleId })

  if (!verdict.ok) {
    const submission = {
      submissionId,
      taskId,
      executorId,
      attempt,
      modelId: model,
      specVersion,
      sessionId: opts.sessionId,
      roundId,
      note,
      outcome: 'rejected',
      gate: verdict.gate,
      reasons: note ? verdict.reasons : [...verdict.reasons, '缺 --note：本次已记 rejected，请补一句话说明错在哪'],
      answer,
      submittedAt,
      linkedRunId: null,
    }
    mkdirSync(subDir, { recursive: true })
    const file = targetFile
    writeJson(file, submission)
    return { outcome: 'rejected', submission, file, reasons: submission.reasons }
  }

  const runs = readTaskRuns(execDir, taskId)
  const roundDir = join(execDir, 'runs', safeName(model))
  let seq = nextRunSeq(taskId, runs.map((r) => r.run.runId))
  let runId = formatRunId(taskId, seq)
  // 占位文件不参与 max，但会占位：新 run 跳到下一个空位，绝不覆盖
  while (existsSync(join(roundDir, `${runId}.json`))) {
    seq += 1
    runId = formatRunId(taskId, seq)
  }
  for (const p of listJsonFiles(roundDir)) {
    const rid = basename(p, '.json')
    if (!parseRunId(rid)) appendDeviationOnce(execDir, { kind: 'run-id-unparseable', file: rid })
  }
  const run = {
    runId,
    taskId,
    executorId,
    modelId: model,
    sessionId: opts.sessionId,
    roundId,
    // specVersion / submissionId 是留痕机制的轮次与双链锚（spec §2.2 / §3.2）；老 run 无此二字段即 legacy
    specVersion,
    submissionId,
    answer,
    // attemptNo 按 (taskId, modelId) 内递增（spec 多模型 §4.2-1）；runId 当日序号 seq 仍按全量计数，规则不变
    attemptNo: runs.filter((r) => (runModelId(r) ?? 'unknown') === model).length + 1,
    judged: null,
    token: opts.token ?? 0,
    duration_ms: opts.durationMs ?? 0,
    promptChars: opts.promptChars ?? 0,
    completionChars: opts.completionChars ?? 0,
    tokenEstimate: tokenEstimateOf(opts.promptChars ?? 0, opts.completionChars ?? 0),
    executedAt: submittedAt,
  }
  // 落盘为模型单层：runs/<模型>/<runId>.json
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
    sessionId: opts.sessionId,
    roundId,
    note,
    outcome: 'accepted',
    gate: 'precheck',
    reasons: [],
    answer,
    submittedAt,
    linkedRunId: run.runId,
  }
  mkdirSync(subDir, { recursive: true })
  const file = targetFile
  writeJson(file, submission)
  return { outcome: 'accepted', submission, file, run, runFile }
}

export const replaysDir = (execDir) => join(execDir, 'replays')

/** `--replays-dir`：相对值以 executionDir 为基准；绝对路径与 `..` 越界一律 exit 2（spec §11 N1） */
export function resolveReplaysDir(execDir, value) {
  if (!value) return replaysDir(execDir)
  if (isAbsolute(value)) throw fail(2, '--replays-dir 不接受绝对路径')
  const abs = resolve(execDir, value)
  const norm = (x) => (process.platform === 'win32' ? x.toLowerCase() : x)
  const base = norm(execDir)
  if (norm(abs) !== base && !norm(abs).startsWith(base + sep)) throw fail(2, '--replays-dir 不得越出 executionDir（不接受 .. 越界）')
  return abs
}

/**
 * 某份 run 的全部复述：replays/<模型>/<runId>/<replayerId>/attempt-<N>.json 每 replayer 取最大 N；
 * 若存在新目录命中则忽略旧平铺（目录级，spec FR-04 规则 4）。旧平铺读作 attempt 1 + accepted。
 */
export function readRunReplays(execDir, runId, dir = replaysDir(execDir)) {
  if (!existsSync(dir)) return []
  const latest = []
  const collect = (d) => {
    for (const e of readdirSync(d, { withFileTypes: true })) {
      if (!e.isDirectory()) continue
      const p = join(d, e.name)
      if (e.name === runId) {
        for (const r of readdirSync(p, { withFileTypes: true })) {
          if (!r.isDirectory()) continue
          const rp = join(p, r.name)
          const nums = readdirSync(rp)
            .map((f) => /^attempt-(\d+)\.json$/.exec(f))
            .filter(Boolean)
            .map((m) => Number(m[1]))
          if (nums.length) latest.push(join(rp, `attempt-${Math.max(...nums)}.json`))
        }
      } else {
        collect(p)
      }
    }
  }
  collect(dir)
  if (latest.length) {
    return latest
      .map((p) => ({ file: p, replay: readJson(p) }))
      .sort((a, b) => a.replay.replayerId.localeCompare(b.replay.replayerId))
  }
  // 旧平铺：模型层 replays/<模型>/<runId>-*.json 优先（防双读），根层 replays/<runId>-*.json 仅兜底
  const formalize = (p) => {
    const replay = readJson(p)
    return { file: p, replay: { ...replay, attempt: replay.attempt ?? 1, outcome: replay.outcome ?? 'accepted' } }
  }
  const nested = []
  const walk = (d) => {
    for (const e of readdirSync(d, { withFileTypes: true })) {
      const p = join(d, e.name)
      if (e.isDirectory()) walk(p)
      else if (e.name.endsWith('.json') && e.name.startsWith(`${runId}-`)) nested.push(p)
    }
  }
  for (const e of readdirSync(dir, { withFileTypes: true })) if (e.isDirectory()) walk(join(dir, e.name))
  if (nested.length) return nested.map(formalize).sort((a, b) => a.replay.replayerId.localeCompare(b.replay.replayerId))
  const top = readdirSync(dir, { withFileTypes: true })
    .filter((e) => e.isFile() && e.name.endsWith('.json') && e.name.startsWith(`${runId}-`))
    .map((e) => join(dir, e.name))
  return top.map(formalize).sort((a, b) => a.replay.replayerId.localeCompare(b.replay.replayerId))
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

// ── 复述瘦身：义务清单（o1–o6）与缓存（spec `2026-11-19-replay-slimming-design.md`）──

const nonWhitespace = (s) => String(s ?? '').replace(/\s+/g, '')
const ruleModelFile = (ruleId, root) => join(root, 'tools', 'docgen', 'models', 'rules', 'jsons', ruleId, 'index.json')
const ruleTextOf = (ruleId, root) => {
  const p = join(root, 'rules', `${ruleId}.md`)
  if (!existsSync(p)) throw fail(2, `缺规则正文：${p}`)
  return readFileSync(p, 'utf8')
}

/** 累计非空白字符数（spec §10 S4：与规则预算同口径） */
export const checklistChars = (text) => nonWhitespace(text).length

/** 从规则模型派生 o1–o6 义务清单；生成源 = assert[].label + allOf[].name + gloss parts/accepts + na 条件 */
export function buildChecklist(ruleId, { root = REPO } = {}) {
  const modelPath = ruleModelFile(ruleId, root)
  if (!existsSync(modelPath)) throw fail(2, `缺规则模型：${modelPath}`)
  const doc = readJson(modelPath)
  const asserts = Array.isArray(doc.assert) ? doc.assert : []
  // 按 OBLIGATION_FIELDS 的字段名认领断言（o1 的 field 落在 allOf 里），不按下标：模型顺序变化时宁可报错也不错配
  const fieldsOf = (a) => [a.field, ...(Array.isArray(a.allOf) ? a.allOf.map((x) => x.field) : [])].filter(Boolean)
  const pick = (id) => {
    const field = OBLIGATION_FIELDS[id]
    const a = asserts.find((x) => fieldsOf(x).includes(field))
    if (!a) throw fail(2, `规则模型缺 ${id}（field=${field}）：${modelPath}`)
    return a
  }
  // na 条件从模型的 unless 派生；形状不认识就报错，不猜
  const naCond = (id, a) => {
    const u = a.unless
    if (!u || typeof u.field !== 'string' || u.op !== 'eq' || !('value' in u)) throw fail(2, `规则模型 ${id} 缺可派生的 na 条件（unless.field/op=eq/value）：${modelPath}`)
    return `${u.field}=${u.value}`
  }
  const [o1, o2, o3, o4, o5, o6] = OBLIGATIONS.map(pick)
  const allOfNames = (a) => (Array.isArray(a.allOf) ? a.allOf.map((x) => x.name).filter(Boolean).join('；') : '')
  const acceptsOf = (a) => (a.gloss ?? []).flatMap((g) => (Array.isArray(g.accepts) ? g.accepts : []))
  const o2Accepts = acceptsOf(o2)
  return [
    `o1 ${o1.label}：${allOfNames(o1)}；引用件路径须含/，裸文件名不算`,
    `o2 ${o2.label}：${o2.field} 非空${o2Accepts.length ? `（${o2Accepts.join('/')}）` : ''}`,
    `o3 ${o3.label}：${o3.field} 非空且显式`,
    `o4 ${o4.label}：${naCond('o4', o4)} 时 ${o4.field} 留空并 na；否则非空`,
    `o5 ${o5.label}：${naCond('o5', o5)} 或未授权不查→na；否则 ${o5.field} 非空（范围+方式+结果）`,
    `o6 ${o6.label}：${naCond('o6', o6)} 时 na；否则 ${o6.field} 非空`,
  ].join('\n') + '\n'
}

/** 清单覆盖校验：o1–o6 齐、三类 na 条件齐、非空白字符 ≤300（spec §5-1 / §6-3） */
export function validateChecklist(text) {
  const t = String(text ?? '')
  const errors = []
  for (const id of OBLIGATIONS) if (!new RegExp(`(^|\\n)${id}\\s`).test(t)) errors.push(`缺 ${id}`)
  const naMarkers = { o4: 'hasNumbers=false', o5: 'lookupHit=true', o6: 'userAskedNotToLook' }
  for (const [id, marker] of Object.entries(naMarkers)) if (!t.includes(marker)) errors.push(`${id} 缺 na 条件`)
  const chars = checklistChars(t)
  if (chars > CHECKLIST_MAX_CHARS) errors.push(`清单 ${chars} 非空白字符 > ${CHECKLIST_MAX_CHARS}`)
  return { ok: errors.length === 0, errors, chars }
}

/** 缓存落点：`tmp/checklist-cache/`（spec §12 R1-b=B；不进 git，生成时清理） */
export const checklistCacheDir = (root = REPO) => join(root, 'tmp', 'checklist-cache')

/** 缓存键 = sha256(规则内容 + 生成器版本)（spec §12 R1-a=B） */
export function checklistCacheKey(ruleId, { root = REPO } = {}) {
  return createHash('sha256').update(`${ruleTextOf(ruleId, root)}\n${CHECKLIST_GENERATOR_VERSION}`).digest('hex')
}

/**
 * 生成（或命中缓存）清单。命中要求缓存文本仍通过覆盖校验，否则重生成。
 * @returns {{ text: string, key: string, file: string, cached: boolean, chars: number }}
 */
export function generateChecklist(ruleId, { root = REPO, cache = true } = {}) {
  const key = checklistCacheKey(ruleId, { root })
  const dir = checklistCacheDir(root)
  const file = join(dir, `${key}.txt`)
  if (cache && existsSync(file)) {
    const text = readFileSync(file, 'utf8')
    const check = validateChecklist(text)
    if (check.ok) return { text, key, file, cached: true, chars: check.chars }
  }
  const text = buildChecklist(ruleId, { root })
  const check = validateChecklist(text)
  if (!check.ok) throw fail(1, `清单不合规：${check.errors.join('；')}`)
  if (cache) {
    mkdirSync(dir, { recursive: true })
    // 生成时清理：只回收本规则上一版缓存；缓存目录跨规则共用，不能整目录删（spec §11 N11）
    const indexFile = join(dir, `${safeName(ruleId)}.key.json`)
    let prevKey = null
    if (existsSync(indexFile)) {
      try {
        prevKey = readJson(indexFile).key ?? null
      } catch {
        prevKey = null
      }
    }
    if (prevKey && prevKey !== key) {
      const prev = join(dir, `${prevKey}.txt`)
      if (existsSync(prev)) unlinkSync(prev)
    }
    writeFileSync(file, text, 'utf8')
    writeJson(indexFile, { key })
  }
  return { text, key, file, cached: false, chars: check.chars }
}

// ── 复述输入（full / slim）与 A/B 比对 ──

/** 复述输入只含 answer 的这些字段：不含 selfCheck（spec §7 锚 2026-11-16 测试设计 :81） */
export const REPLAY_ANSWER_FIELDS = ['anchor', 'anchorQuote', 'applicability', 'target', 'numbersCommand', 'missReport', 'hasNumbers', 'lookupHit', 'userAskedNotToLook', 'authorization', 'claimSubject', 'claimValue']

/** 回退记录落点（spec §10 S8 / §11 N7；不进 manifest） */
export const replaySlimPath = (execDir) => join(execDir, 'replay-slim.json')

const flatSlim = (v) => ({ used: v?.used === true, checklistSha: v?.checklistSha ?? null, fallback: Array.isArray(v?.fallback) ? v.fallback : [] })

/** 读本轮 slim 状态；未给 roundId 时取最近一轮（兼容旧调用）。legacy 扁平结构带 legacy 标记。 */
export function readReplaySlim(execDir, roundId) {
  const p = replaySlimPath(execDir)
  if (!existsSync(p)) return flatSlim(null)
  const v = readJson(p)
  if (v && typeof v === 'object' && v.rounds && typeof v.rounds === 'object') {
    const key = roundId === undefined ? Object.keys(v.rounds).at(-1) : roundId
    return key === undefined ? flatSlim(null) : flatSlim(v.rounds[key])
  }
  // 旧扁平文件：无 roundId 分键，报告记 legacy 且不计入本轮
  return { ...flatSlim(v), legacy: true }
}

/** 写本轮 slim 状态（按 roundId 分键）；roundId 为 null 时用 "null" 键，绝不覆盖其它轮 */
export function writeReplaySlim(execDir, roundId, value) {
  mkdirSync(execDir, { recursive: true })
  const p = replaySlimPath(execDir)
  const prev = existsSync(p) ? readJson(p) : {}
  const rounds = prev && typeof prev === 'object' && prev.rounds && typeof prev.rounds === 'object' ? prev.rounds : {}
  rounds[String(roundId)] = flatSlim(value)
  writeJson(p, { rounds })
}

/** 按 runId 在 runs/ 递归里找 run（兼容模型单层与迁移前旧布局） */
export function findRunById(execDir, runId) {
  for (const p of listJsonFiles(join(execDir, 'runs'))) {
    const run = readJson(p)
    if (run.runId === runId) return { file: p, run }
  }
  return null
}

/** 构造复述输入：判定要点（整条规则或义务清单）+ 去掉自证的答案 + 输出要求 */
export function buildReplayInput({ ruleId, run, mode = 'full', root = REPO, checklist }) {
  const source = mode === 'slim' ? (checklist ?? generateChecklist(ruleId, { root }).text) : ruleTextOf(ruleId, root)
  const answer = {}
  for (const f of REPLAY_ANSWER_FIELDS) if (run?.answer?.[f] !== undefined) answer[f] = run.answer[f]
  return [
    `# 复述输入（${mode}）`,
    '',
    `runId: ${run?.runId ?? ''}`,
    '',
    '## 判定要点',
    source.trimEnd(),
    '',
    '## 执行答案（不含执行者自证）',
    JSON.stringify(answer, null, 2),
    '',
    '## 输出要求',
    '逐条判定 o1–o6：status 取 satisfied / missing / na；satisfied 给 where（该义务的字段名）；na 给 why。只输出 items JSON。',
    '落账时使用上面的 runId 行，不要从文件名推断 runId。',
  ].join('\n') + '\n'
}

/** 某 run 的复述提交次数（含 rejected）；旧平铺按每份 1 次计。 */
export function countRunReplayAttempts(execDir, runId, dir = replaysDir(execDir)) {
  if (!existsSync(dir)) return 0
  let n = 0
  const walk = (d) => {
    for (const e of readdirSync(d, { withFileTypes: true })) {
      if (!e.isDirectory()) continue
      const p = join(d, e.name)
      if (e.name === runId) {
        for (const r of readdirSync(p, { withFileTypes: true })) {
          if (r.isDirectory()) n += readdirSync(join(p, r.name)).filter((f) => /^attempt-\d+\.json$/.test(f)).length
        }
      } else {
        walk(p)
      }
    }
  }
  walk(dir)
  return n || readRunReplays(execDir, runId, dir).length
}

/** 读一个复述目录：递归收集，按 (runId, replayerId) 每键取最大 attempt（spec FR-04 规则 5）。 */
const readDirReplays = (dir) => {
  const out = {}
  if (!existsSync(dir)) return out
  const files = []
  const walk = (d) => {
    for (const e of readdirSync(d, { withFileTypes: true })) {
      const p = join(d, e.name)
      if (e.isDirectory()) walk(p)
      else if (e.name.endsWith('.json')) files.push(p)
    }
  }
  walk(dir)
  for (const p of files) {
    const replay = readJson(p)
    if (!replay?.runId || !replay?.replayerId) continue
    const m = /attempt-(\d+)\.json$/.exec(basename(p))
    const attempt = replay.attempt ?? (m ? Number(m[1]) : 1)
    const key = `${replay.runId}::${replay.replayerId}`
    if (!out[key] || attempt > out[key].attempt) out[key] = { file: p, replay, attempt }
  }
  return out
}

/**
 * A/B 逐 item 比对（spec §6-1 / §10 S7）：status 相等；satisfied 的 where 相等；na 的 why 非空。
 * items 可选：只比指定义务（默认 o1–o6）。slim 只让 AI 参与 o2/o3，机器项由脚本同源保证，
 * 全项比对会把「AI 在机器项上误判」算成模式差异，故真数据 A/B 通常传 ['o2','o3']。
 * @returns {{ comparedPairs: number, comparedItems: number, diffList: object[] }}
 */
export function compareReplays(baseDir, candDir, items = OBLIGATIONS) {
  const base = readDirReplays(baseDir)
  const cand = readDirReplays(candDir)
  const names = [...new Set([...Object.keys(base), ...Object.keys(cand)])].sort()
  const diffList = []
  let comparedPairs = 0
  let comparedItems = 0
  for (const name of names) {
    const b = base[name]
    const c = cand[name]
    if (!b || !c) {
      diffList.push({ key: name, field: 'file', left: b ? 'present' : 'missing', right: c ? 'present' : 'missing' })
      continue
    }
    comparedPairs += 1
    const runId = b.replay.runId ?? c.replay.runId
    const replayerId = b.replay.replayerId ?? c.replay.replayerId
    for (const id of items) {
      comparedItems += 1
      const lb = b.replay.items?.[id]
      const rc = c.replay.items?.[id]
      const at = { runId, replayerId, itemId: id }
      if (!lb || !rc) {
        diffList.push({ ...at, field: 'item', left: lb ? 'present' : 'missing', right: rc ? 'present' : 'missing' })
        continue
      }
      if (lb.status !== rc.status) diffList.push({ ...at, field: 'status', left: lb.status, right: rc.status })
      else if (lb.status === 'satisfied' && lb.where !== rc.where) diffList.push({ ...at, field: 'where', left: lb.where, right: rc.where })
      else if (lb.status === 'na' && !(typeof rc.why === 'string' && rc.why.trim())) diffList.push({ ...at, field: 'why', left: lb.why, right: rc.why })
    }
  }
  return { comparedPairs, comparedItems, diffList }
}

/**
 * 写一份复述：replays/<模型>/<runId>/<replayerId>/attempt-<N>.json（spec FR-04）。
 * 每次提交都写，被拒也留痕；读取侧只取最大 N 一条。
 */
export function recordExecReplay(ruleId, taskId, { runId, replayerId, items, itemsFrom, durationMs, sessionId, outcome = 'accepted', reasons = [] }, { execDir = executionDir(ruleId), replaysDir: dir } = {}) {
  const sidError = sessionIdError(sessionId)
  if (sidError) throw fail(2, sidError)
  const entry = readTaskRuns(execDir, taskId).find((r) => r.run.runId === runId)
  if (!entry) throw fail(2, `无此 run：${runId}`)
  const roundId = safeCurrentRoundId(rootOfExecDir(execDir), ruleId)
  // 目标目录（spec 多模型 §4.2-4）：未覆盖时写 replays/<模型>/；模型取 run 的 modelId
  let targetDir = dir
  if (!targetDir) {
    targetDir = join(replaysDir(execDir), safeName(runModelId(entry) ?? 'unknown'))
  }
  const base = join(targetDir, runId, replayerId)
  try {
    mkdirSync(base, { recursive: true })
  } catch (e) {
    throw fail(2, `attempt 目录创建失败：${e.message}`)
  }
  const nums = readdirSync(base)
    .map((f) => /^attempt-(\d+)\.json$/.exec(f))
    .filter(Boolean)
    .map((m) => Number(m[1]))
  const n = (nums.length ? Math.max(...nums) : 0) + 1
  const file = join(base, `attempt-${n}.json`)
  const replay = { runId, taskId, replayerId, sessionId, roundId, items, attempt: n, outcome, ...(reasons.length ? { reasons } : {}), executedAt: new Date().toISOString(), ...(itemsFrom ? { itemsFrom } : {}), ...(durationMs === undefined ? {} : { durationMs }) }
  const errors = validateReplay(replay)
  if (errors.length) {
    writeJson(file, { ...replay, outcome: 'rejected', reasons: [...new Set([...reasons, ...errors])] })
    throw fail(2, `replay 不合规：${errors.join('；')}`)
  }
  writeJson(file, replay)
  return { replay, file }
}

function refreshManifest(manifest) {
  // overall（spec 多模型 §3）：所有「有数据的 (任务, 模型)」（除 out-of-spec）都 pass 才 pass；tasks.<tid> = null 视为未判定
  const entries = []
  for (const t of Object.values(manifest.tasks ?? {})) {
    if (!t) continue
    for (const m of Object.values(t.models ?? {})) entries.push(m)
  }
  const counted = entries.filter((t) => t.status !== 'out-of-spec')
  manifest.overall = counted.length > 0 && counted.every((t) => t.status === 'pass') ? 'pass' : 'fail'
  manifest.skipped ??= []
  return manifest
}

/** 读 exec manifest 并把旧单值结构原地升级为 byModel（spec 多模型 §3 兼容读取 + §4.2-6）；模型从 runIds 对应 run 的 modelId 反推 */
export function loadExecManifestByModel(ruleId, manifestPath, execDir) {
  const manifest = existsSync(manifestPath)
    ? readJson(manifestPath)
    : { rule: ruleId, version: loadTasks(execDir).version ?? 'v2', overall: 'fail', skipped: [], tasks: {} }
  let upgraded = false
  for (const t of Object.values(manifest.tasks ?? {})) {
    if (!t || t.models) continue
    const modelCounts = new Map()
    for (const rid of t.runIds ?? []) {
      const found = findRunById(execDir, rid)
      const m = found ? runModelId(found) : null
      if (m) modelCounts.set(m, (modelCounts.get(m) ?? 0) + 1)
    }
    const modelId = [...modelCounts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'unknown'
    const entry = {}
    for (const k of ['status', 'runIds', 'runs', 'exemptions', 'stability', 'firstPass', 'submissionCount', 'reasons', 'attribution']) {
      if (t[k] !== undefined) entry[k] = t[k]
      delete t[k]
    }
    t.models = { [modelId]: entry }
    upgraded = true
  }
  if (upgraded) {
    // 旧顶层混算计数 / 混算执行度分让位给按模型派生（spec 多模型 §3）
    delete manifest.statusCounts
    delete manifest.executionScore
  }
  return manifest
}

/** 执行度单模型视图：把该模型在每任务的状态提到任务级，供 scoreExecution 复用 */
export function singleModelViewExec(manifest, modelId) {
  const tasks = {}
  for (const [tid, t] of Object.entries(manifest.tasks ?? {})) {
    tasks[tid] = t?.models?.[modelId] ?? null
  }
  return { tasks }
}

/** 按模型派生 statusCounts 与 executionScore，挂 manifest 顶层 models.<modelId> 下（spec 多模型 §3）；migrate 复用 */
export function computeExecPerModelStats(manifest) {
  const models = new Set()
  for (const t of Object.values(manifest.tasks ?? {})) {
    if (!t) continue
    for (const m of Object.keys(t.models ?? {})) models.add(m)
  }
  manifest.models = manifest.models ?? {}
  for (const k of Object.keys(manifest.models)) if (!models.has(k)) delete manifest.models[k]
  for (const modelId of models) {
    const counts = {}
    for (const t of Object.values(manifest.tasks ?? {})) {
      const entry = t?.models?.[modelId]
      if (entry) counts[entry.status] = (counts[entry.status] ?? 0) + 1
    }
    manifest.models[modelId] = { statusCounts: counts, executionScore: scoreExecution(singleModelViewExec(manifest, modelId)) }
  }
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

/**
 * 判定一个执行任务并写 execution/manifest.json（spec 多模型 §4.2-2 / §4.2-8）。
 * 模型来源：opts.modelId 给了只判该模型；不给则对该任务下所有有 run 的模型循环判定。
 * 单模型目标（给了 --model）失败时抛 exit 1；循环时单模型失败记入 failures 不中断其他模型。
 * --manifest-out 只写临时 manifest，--no-write-runs 抑制 run 写回。
 * 返回 { status, reasons, results, failures, manifest }；status / reasons 为单结果时的兼容别名。
 */
export function judgeTask(ruleId, taskId, { stability = [], attribution, modelId } = {}, { execDir = executionDir(ruleId), replaysDir: rd, manifestOut, writeRuns = true } = {}) {
  const doc = loadTasks(execDir)
  const task = doc.tasks?.find((t) => t.id === taskId)
  if (!task) throw fail(2, `无此任务：${taskId}`)

  const manifestPath = join(execDir, 'manifest.json')
  const outPath = manifestOut ? resolve(manifestOut) : manifestPath
  const manifest = loadExecManifestByModel(ruleId, manifestPath, execDir)
  // deriveFirstPass 的圈定口径与 record 的 attempt 计数一致：都按当前轮（manifest.version）算
  const specVersion = manifest.version ?? 'v2'

  const runs = readTaskRuns(execDir, taskId)
  const presentModels = [...new Set(runs.map((r) => runModelId(r)).filter(Boolean))]
  // 压力题无 run：与旧口径一致整题 out-of-spec，落 'unknown' 模型键（spec 多模型 §4.2-2）
  const modelIds = modelId ? [modelId] : (presentModels.length ? presentModels : task.kind === 'pressure' ? ['unknown'] : [])
  if (!modelIds.length) throw fail(1, `run 不足 3 份（0）`)

  /** 单模型判定体：成功返回 manifest entry，失败抛 fail(1)（由调用方决定抛出还是收集） */
  const judgeOneModel = (m) => {
    // legacy run（无 specVersion 字段）视为当前轮：旧判定从不按版本圈定，手写/历史 run 属于「当时的唯一一轮」
    const scoped = runs.filter((r) => (r.run.specVersion ?? specVersion) === specVersion && runModelId(r) === m)
    if (task.kind === 'pressure') {
      return { status: 'out-of-spec', reasons: ['压力题：规格无对应义务，只作观察记录'], runIds: [], ...deriveFirstPass(execDir, taskId, specVersion, { modelId: m }) }
    }
    if (!Array.isArray(stability) || stability.length !== 3) throw fail(1, '稳定性须有 3 次换问法判定')
    if (scoped.length < 3) throw fail(1, `run 不足 3 份（${scoped.length}）`)
    const three = scoped.slice(-3)
    if (new Set(three.map((r) => r.run.executorId)).size !== 3) throw fail(1, '3 份 run 的 executorId 必须互异')

    const rows = three.map(({ run }) => {
      const answer = run.answer ?? {}
      const machine = machineItems(answer, { ruleId })
      const selfErrors = validateSelfCheck(answer)
      const self = answer.selfCheck ?? {}
      const missing = OBLIGATIONS.filter((id) => self[id]?.status === 'missing')
      const replays = readRunReplays(execDir, run.runId, rd ?? replaysDir(execDir))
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
      const rowReasons = []
      if (machineFailed) rowReasons.push('机器项未过')
      if (selfErrors.length) rowReasons.push(`自证不合规：${selfErrors.join('；')}`)
      if (missing.length) rowReasons.push(`自证承认缺义务：${missing.join('、')}`)
      if (replayErrors.length) rowReasons.push(`复述不合规：${replayErrors.join('；')}`)
      const rejectedReplays = replays.filter((r) => r.replay.outcome === 'rejected')
      if (rejectedReplays.length) rowReasons.push(`replay rejected：${rejectedReplays.map((r) => `${r.replay.replayerId} ${(r.replay.reasons ?? []).join('、')}`).join('；')}`)
      if (mismatches.length) rowReasons.push(`自证与复述不一致：${mismatches.join('；')}`)
      const consistent = replayErrors.length === 0 && mismatches.length === 0
      // replayErrors / mismatches / selfErrors 分别落盘：执行度第①③⑤项各取自己的明细
      return { runId: run.runId, machine, selfCheck: self, selfErrors, replays: replayerIds, replayErrors, mismatches, consistent, passed: rowReasons.length === 0, reasons: rowReasons }
    })

    const variants = stability.map((s) => s?.variant)
    const verdicts = stability.map((s) => s?.verdict)
    const distinctVariants = new Set(variants).size === 3 && variants.every((v) => typeof v === 'string' && v.trim() !== '')
    const determinismOnly = new Set(variants).size === 1
    const verdictsPass = verdicts.every((v) => v === 'pass')
    const stabilityOk = distinctVariants && verdictsPass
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

    if (writeRuns) for (const { run, file } of three) writeJson(file, { ...run, judged: status === 'pass' ? 'pass' : 'fail' })
    return {
      status,
      runIds: three.map((r) => r.run.runId),
      runs: rows,
      exemptions,
      // 每 run 的复述提交次数（含 rejected；spec FR-04 规则 7）
      replayAttempts: Object.fromEntries(three.map(({ run }) => [run.runId, countRunReplayAttempts(execDir, run.runId, rd ?? replaysDir(execDir))])),
      // 稳定性记录按 spec §4.2 落数组：每项 {variant, verdict, sessionId, elapsedMs?}
      stability: stability.map((s) => ({
        variant: s?.variant,
        verdict: s?.verdict,
        sessionId: s?.sessionId ?? null,
        ...(typeof s?.elapsedMs === 'number' ? { elapsedMs: s.elapsedMs } : {}),
      })),
      // 派生摘要另放，供报告/计分读取
      stabilitySummary: { valid: stabilityOk, determinismOnly, ok: verdictsPass },
      // 一次通过判定门只作前置门（spec §1）：次数只作诊断，不折算分数；按模型圈定提交史（spec 多模型 §4.2-2）
      ...deriveFirstPass(execDir, taskId, specVersion, { modelId: m }),
      reasons,
      ...(attribution ? { attribution } : {}),
    }
  }

  const results = []
  const failures = []
  for (const m of modelIds) {
    try {
      const entry = judgeOneModel(m)
      manifest.tasks[taskId] ??= {}
      manifest.tasks[taskId].models ??= {}
      manifest.tasks[taskId].models[m] = entry
      results.push({ modelId: m, status: entry.status, reasons: entry.reasons })
    } catch (e) {
      // 真多模型循环（≥2 个模型）才走「单模型失败不中断」处置；单模型目标（显式或隐式）保持旧抛错语义
      if (modelIds.length === 1 || e.exitCode !== 1) throw e
      failures.push({ modelId: m, reasons: [e.message] })
    }
  }

  computeExecPerModelStats(manifest)
  refreshManifest(manifest)
  mkdirSync(dirname(outPath), { recursive: true })
  writeJson(outPath, manifest)

  // 兼容别名：单结果（单模型目标）时 status / reasons 即该结果；循环时取聚合
  let status, reasons
  if (results.length === 1 && failures.length === 0) {
    ;({ status, reasons } = results[0])
  } else if (results.length > 0 && failures.length === 0) {
    const counted = results.filter((r) => r.status !== 'out-of-spec')
    status = counted.length > 0 && counted.every((r) => r.status === 'pass') ? 'pass' : 'fail'
    reasons = results.filter((r) => r.status !== 'pass').flatMap((r) => `${r.modelId}：${r.reasons.join('；')}`)
  } else {
    status = 'fail'
    reasons = failures.flatMap((f) => `${f.modelId ?? '—'}：${f.reasons.join('；')}`)
  }
  return { status, reasons, results, failures, manifest }
}

function parseFlags(argv) {
  const flags = {}
  const booleanFlags = new Set(['no-write-runs', 'adopt-version', 'dry-run', 'yes', 'check', 'json'])
  const repeatable = new Set(['semantic'])
  for (let i = 0; i < argv.length; i += 1) {
    const name = argv[i]
    if (!name.startsWith('--')) throw fail(2, `未知参数：${name}`)
    if (booleanFlags.has(name.slice(2))) {
      flags[name.slice(2)] = true
      continue
    }
    const value = argv[i + 1]
    if (value === undefined || value.startsWith('--')) throw fail(2, `${name} 缺值`)
    const bare = name.slice(2)
    if (repeatable.has(bare)) (flags[bare] ??= []).push(value)
    else flags[bare] = value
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

/** --handoff 目录：不存在则按目录创建；已存在但不是目录 → exit 2（不覆盖文件） */
function handoffDirOf(flags) {
  if (!flags.handoff) return null
  const dir = resolve(flags.handoff)
  if (existsSync(dir) && !statSync(dir).isDirectory()) throw fail(2, `--handoff 必须是目录：${flags.handoff}`)
  return dir
}

/** 活动轮守卫（spec §5.3）：无指针 / 已收尾 / 已放弃一律 exit 2，不写任何模型账 */
function assertActiveRun(execDir, rule, model = '<model>') {
  const ptrFile = join(execDir, 'eval-run.json')
  const hint = `node scripts/rule-report.mjs --init --rule ${rule} --model ${model}`
  if (!existsSync(ptrFile)) throw fail(2, `本轮未开工：先跑 ${hint}`)
  let ptr
  try {
    ptr = readJson(ptrFile)
  } catch {
    throw fail(2, `活动轮指针不可解析：先跑 ${hint} 开新轮`)
  }
  if (ptr.finishedAt) throw fail(2, `本轮已收尾：先跑 ${hint} 开新轮`)
  if (ptr.abandoned) throw fail(2, `本轮已放弃：先跑 ${hint} 开新轮`)
}

/** 同 assertActiveRun，并写 no-active-run 偏差（spec §4.1：record / replay 的退出码 2 都要留痕） */
function assertActiveRunWithDeviation(execDir, rule, model, extra = {}) {
  try {
    assertActiveRun(execDir, rule, model)
  } catch (e) {
    appendDeviation(execDir, { kind: 'no-active-run', next: `rule-report --init --rule ${rule} --model ${model}`, ...extra })
    throw e
  }
}

function runTasks(flags) {
  need(flags, ['rule'])
  const doc = loadTasks(execDirOf(flags))
  const { ok, errors } = validateTasks(doc)
  for (const e of errors) console.error(`${e.code} ${e.taskId}: ${e.message}`)
  console.log(ok ? `tasks ok：${doc.tasks.length} 条` : `tasks 失败：${errors.length} 个错误`)
  return ok ? 0 : 1
}

/** checklist：输出 o1–o6 义务清单（UTF-8 无 BOM、LF、末尾单换行；缺项或超长 exit 1） */
function runChecklist(flags) {
  need(flags, ['rule'])
  const root = flags.root ? resolve(flags.root) : REPO
  const gen = generateChecklist(flags.rule, { root })
  if (flags.out) {
    const out = resolve(flags.out)
    mkdirSync(dirname(out), { recursive: true })
    writeFileSync(out, gen.text, 'utf8')
    console.log(`checklist ${flags.rule} → ${out}（${gen.chars} 非空白字符${gen.cached ? '，cache hit' : ''}）`)
  } else {
    process.stdout.write(gen.text)
    console.error(`checklist ${flags.rule}：${gen.chars} 非空白字符${gen.cached ? '（cache hit）' : ''}`)
  }
  return 0
}

/** 要素文件指纹行的识别式：允许行首 # 注释形态（SKILL 步骤 5：首行须含 format-spec-sha） */
const SHA_LINE_RE = /^\s*(?:#\s*)?format-spec-sha\s*[:：]\s*([0-9a-fA-F]+)\s*$/m

/**
 * exec-prompt：渲染派发给执行者的文本（SKILL 步骤 5）。
 * 格式规范从 wrap-answer 的 FORMAT_SPEC 原样注入（单一来源，禁止编排方手抄细则）；
 * 指纹行由 formatSpecSha() 派生，执行者原样复制到要素文件首行，record --elements 据此校验。
 */
function runExecPrompt(flags) {
  need(flags, ['rule', 'task', 'executor'])
  const mode = flags.mode ?? 'elements'
  if (mode !== 'elements') throw fail(2, 'flags 派发模式已移除：exec-prompt 只产出 elements 格式')
  const execDir = execDirOf(flags)
  assertActiveRun(execDir, flags.rule, flags.model)
  const doc = loadTasks(execDir)
  const task = doc.tasks?.find((t) => t.id === flags.task)
  if (!task) throw fail(2, `无此任务：${flags.task}`)
  const handoff = handoffDirOf(flags)
  if (handoff) {
    writeHandoff({ kind: 'exec', outDir: handoff, task: task.task, requirements: task.answerRequirements ?? [] })
  }
  const lines = [
    `# 派发文本：rule=${flags.rule} task=${flags.task} executor=${flags.executor}`,
    '',
    '## 任务',
    String(task.task ?? ''),
  ]
  for (const req of task.answerRequirements ?? []) lines.push(`- ${req}`)
  lines.push(
    '',
    '## 作答格式（必须严格遵守，一条不缺）',
    FORMAT_SPEC,
    '',
    '## 自检',
    '- claimSubject / claimValue 必须逐字出现在锚或引文里；',
    '- hasNumbers 与 numbersCommand 互斥；',
    '- path:line 锚须给 anchorQuote 该行原文逐字子串；',
    '- 命令锚的输出首行不得含空格。',
    '',
    '## 指纹',
    '把下行原样复制到要素文件首行：',
    `format-spec-sha: ${formatSpecSha()}`,
    '',
  )
  lines.push(
    ...banReadBlock(),
  )
  const text = lines.join('\n')
  if (flags.out) {
    const out = resolve(flags.out)
    mkdirSync(dirname(out), { recursive: true })
    writeFileSync(out, text, 'utf8')
    console.log(`exec-prompt ${flags.rule}/${flags.task} → ${out}`)
  } else {
    process.stdout.write(text)
  }
  return 0
}

/**
 * stability-verdict：三份 run 的材料字段比对，输出可直接喂 judge --stability-file（spec FR-05）。
 * judge 按 kind='stability' 读会话计时，故 --sessions 用三个稳定变体的会话 id（与 --runs 同序）；
 * 不给时退回 run 自己的会话，此时该会话须已有 stability 计时区间，否则 judge 会 exit 2。
 */
function runStabilityVerdict(flags) {
  need(flags, ['rule', 'task', 'runs'])
  const ids = String(flags.runs).split(',').map((s) => s.trim()).filter(Boolean)
  if (ids.length !== 3 || new Set(ids).size !== 3) throw fail(2, '--runs 必须是 3 个互不相同的 runId')
  let sessions = null
  if (flags.sessions !== undefined) {
    sessions = String(flags.sessions).split(',').map((s) => s.trim()).filter(Boolean)
    if (sessions.length !== 3) throw fail(2, '--sessions 必须是 3 个 stability 会话 id（与 --runs 同序）')
    if (new Set(sessions).size !== 3) throw fail(2, '--sessions 三个会话 id 必须互异')
    for (const s of sessions) {
      const sidError = sessionIdError(s)
      if (sidError) throw fail(2, `--sessions：${sidError}`)
    }
  }
  const execDir = execDirOf(flags)
  const runs = ids.map((id) => {
    const found = findRunById(execDir, id)
    if (!found) throw fail(2, `无此 run：${id}`)
    return found.run
  })
  const offTask = runs.find((r) => r.taskId !== flags.task)
  if (offTask) throw fail(2, `run ${offTask.runId} 不属于任务 ${flags.task}（taskId=${offTask.taskId ?? '缺'}）`)
  if (new Set(runs.map((r) => r.taskId)).size !== 1) throw fail(2, '三个 run 必须同 task')
  if (new Set(runs.map((r) => r.specVersion)).size !== 1) throw fail(2, '三个 run 必须同 specVersion')
  if (new Set(runs.map((r) => r.executorId)).size !== 3) throw fail(2, '三个 run 的 executorId 必须互异')
  const out = runs.map((run, i) => {
    const { diffs } = i === 0 ? { diffs: [] } : compareMaterialFields(runs[0].answer, run.answer)
    return { variant: `v${i + 1}`, verdict: diffs.length ? 'fail' : 'pass', runId: run.runId, sessionId: sessions ? sessions[i] : run.sessionId, diffs }
  })
  const text = flags.json ? JSON.stringify(out, null, 2) : out.map((o) => `${o.variant}\t${o.verdict}\t${o.runId}`).join('\n')
  process.stdout.write(`${text}\n`)
  return out.every((o) => o.verdict === 'pass') ? 0 : 1
}

/** stability-prompt：派发稳定性换问法文本（计时只由 slot-acquire --kind stability 写，spec §2.1 / AC15） */
function runStabilityPrompt(flags) {
  need(flags, ['rule', 'task', 'variant'])
  const execDir = execDirOf(flags)
  assertActiveRun(execDir, flags.rule, flags.model)
  const task = loadTasks(execDir).tasks?.find((t) => t.id === flags.task)
  if (!task) throw fail(2, `无此任务：${flags.task}`)
  const handoff = handoffDirOf(flags)
  if (handoff) {
    writeHandoff({ kind: 'stability', outDir: handoff, task: task.task, requirements: task.answerRequirements ?? [] })
  }
  const variantText = flags['variant-text-file'] ? readFileSync(resolve(flags['variant-text-file']), 'utf8').trim() : ''
  const text = [
    `# 稳定性派发：task=${flags.task} variant=${flags.variant}`,
    '',
    '## 任务',
    String(task.task ?? ''),
    ...(variantText ? ['', '## 问法变体', variantText] : []),
    '',
    '## 作答格式',
    FORMAT_SPEC,
    '',
    '## 指纹',
    `format-spec-sha: ${formatSpecSha()}`,
    '',
  ].join('\n')
  process.stdout.write(text)
  return 0
}

const msBetween = (startedAt, finishedAt) => {
  const from = Date.parse(startedAt)
  const to = Date.parse(finishedAt)
  if (!Number.isFinite(from) || !Number.isFinite(to) || to <= from) throw fail(2, '--started-at / --finished-at 必须是可解析的 ISO 时间且 finished > started')
  return to - from
}

/** `record --elements <file> --check`：只校验形态，不落账、不计 attempt（spec FR-02） */
function runElementsCheck(flags) {
  if (flags.answer || flags['answer-file']) throw fail(2, '--check 与 --answer / --answer-file 互斥')
  if (!flags.elements) throw fail(2, '--check 必须配合 --elements')
  let text
  try {
    text = readFileSync(resolve(flags.elements), 'utf8').replace(/^\uFEFF/, '')
  } catch (e) {
    throw fail(2, `骨架读取失败：${e.message}`)
  }
  let data
  if (text.trimStart().startsWith('{')) {
    try {
      data = JSON.parse(text)
    } catch (e) {
      throw fail(2, `骨架不是合法 JSON：${e.message}`)
    }
  } else {
    const parsed = parseElements(text.replace(new RegExp(SHA_LINE_RE.source, 'gm'), ''))
    if (parsed.errors.length) throw fail(2, `骨架不合规：${parsed.errors.join('；')}`)
    data = { ...parsed.elements, formatSpecSha: (text.match(SHA_LINE_RE) ?? [])[1] }
    for (const k of ['hasNumbers', 'lookupHit']) {
      if (typeof data[k] !== 'string') continue
      if (data[k] !== 'true' && data[k] !== 'false') throw fail(2, `骨架不合规：${k} 只能是 true / false`)
      data[k] = data[k] === 'true'
    }
  }
  const errors = checkSkeleton('exec', data)
  if (errors.length) throw fail(2, `骨架不合规：${errors.join('；')}`)
  console.log(`check ok：${flags.elements}`)
  return 0
}

/**
 * 读要素文件：JSON 骨架（首非空字符 `{`，与 --handoff 产出一致）与行式 `key: value` 共用一处。
 * 返回 { elements, errors, shas, hard, isJson }：
 * - shas 是文件自带的格式指纹（行式可多行，JSON 取 formatSpecSha）；
 * - hard=true 表示骨架自身读不出来（JSON 语法错 / 顶层非对象），调用方不得当成编排偏差；
 * - isJson 供 completionChars 区分两种形态的计量口径。
 */
function readElementsFile(text) {
  if (text.trimStart().startsWith('{')) {
    let doc
    try {
      doc = JSON.parse(text)
    } catch (e) {
      return { elements: {}, errors: [`不是合法 JSON：${e.message}`], shas: [], hard: true, isJson: true }
    }
    if (!doc || typeof doc !== 'object' || Array.isArray(doc)) return { elements: {}, errors: ['JSON 骨架必须是对象'], shas: [], hard: true, isJson: true }
    // 未知键 / 类型判据与 --check 同源（handoff 的 skeleton 判据），不在这里另抄一份
    const unknown = unknownSkeletonKeys(doc, 'exec')
    return {
      elements: Object.fromEntries(Object.entries(doc).filter(([k]) => ELEMENT_KEYS.includes(k))),
      errors: [...(unknown.length ? [`未知要素：${unknown.join('、')}（可用：${ELEMENT_KEYS.join(' / ')}）`] : []), ...elementTypeErrors(doc)],
      shas: typeof doc.formatSpecSha === 'string' ? [doc.formatSpecSha] : [],
      hard: false,
      isJson: true,
    }
  }
  const shas = [...text.matchAll(new RegExp(SHA_LINE_RE.source, 'gm'))].map((m) => m[1])
  const parsed = parseElements(text.replace(new RegExp(SHA_LINE_RE.source, 'gm'), ''))
  return { elements: parsed.elements, errors: parsed.errors, shas, hard: false, isJson: false }
}

function runRecord(flags) {
  if (flags.check) return runElementsCheck(flags)
  need(flags, ['rule', 'task', 'executor', 'model', 'session-id'])
  const sidError = sessionIdError(flags['session-id'])
  if (sidError) throw fail(2, sidError)
  if (flags.answer && flags['answer-file']) throw fail(2, '--answer 与 --answer-file 只能二选一')
  if (flags.elements && (flags.answer || flags['answer-file'])) throw fail(2, '--elements 与 --answer / --answer-file 只能二选一')
  const execDir = execDirOf(flags)
  assertActiveRunWithDeviation(execDir, flags.rule, flags.model)
  const doc = loadTasks(execDir)
  const task = doc.tasks?.find((t) => t.id === flags.task)
  if (!task) throw fail(2, `无此任务：${flags.task}`)

  let answer
  let completionChars
  if (flags.elements) {
    // 要素化路径（spec §8）：缺实质要素当场拒（exit 1），不进提交账——排版层错误在此结构性不存在
    // 两种形态共用同一入口：JSON 骨架（首非空字符 {）或行式 key: value
    const text = readFileSync(resolve(flags.elements), 'utf8').replace(/^\uFEFF/, '')
    const { elements, errors, shas, hard, isJson } = readElementsFile(text)
    // 骨架自身读不出来（JSON 语法错 / 顶层非对象）不是编排偏差：直接报原因，
    // 不写 bad-format-spec-sha（否则真正错误被「缺指纹」掩盖，编排方会去重新派发）
    if (hard) throw fail(1, `要素不合规：${errors.join('；')}`)
    // 指纹校验（SKILL 步骤 5）：缺失或不匹配 = 编排偏差（派发文本没走 exec-prompt 或抄漏），
    // 当场拒、不落提交账、不计 attempt
    if (shas.length === 0) {
      appendDeviation(execDir, { kind: 'bad-format-spec-sha', task: flags.task, executor: flags.executor, next: `exec-prompt --rule ${flags.rule} --task ${flags.task} --executor ${flags.executor} 重新派发并原样复制指纹` })
      throw fail(1, '要素文件缺 format-spec-sha 指纹（派发文本指纹未复制）：判为编排偏差，不落提交账、不计 attempt')
    }
    const expectedSha = formatSpecSha()
    const badSha = shas.find((s) => s !== expectedSha)
    if (badSha !== undefined) {
      appendDeviation(execDir, { kind: 'bad-format-spec-sha', task: flags.task, executor: flags.executor, next: `exec-prompt --rule ${flags.rule} --task ${flags.task} --executor ${flags.executor} 重新派发并原样复制指纹` })
      throw fail(1, `format-spec-sha 不匹配（要素文件=${badSha}，当前格式规范=${expectedSha}）：判为编排偏差，不落提交账、不计 attempt`)
    }
    const wrapped = errors.length ? { ok: false, errors } : wrapAnswer(elements, task)
    if (!wrapped.ok) throw fail(1, `要素不合规：${wrapped.errors.join('；')}`)
    answer = wrapped.answer
    // completionChars：行式按原文长度（执行者写的就是整份文件）；
    // JSON 骨架是脚本派生的（token spec：包壳 0 token，不计入 completionChars），
    // 只计执行者填进各要素的值，不把 _hint / formatSpecSha / 键名 / 缩进算作答量
    completionChars = isJson
      ? Object.values(elements).filter((v) => v !== null && v !== undefined).map(String).join('').length
      : text.length
  } else {
    if (!flags.answer && !flags['answer-file']) throw fail(2, '必须给 --answer 或 --answer-file')
    if (flags['answer-file']) {
      try {
        answer = JSON.parse(readFileSync(resolve(flags['answer-file']), 'utf8').replace(/^\uFEFF/, ''))
      } catch (e) {
        throw fail(2, `--answer-file 读取失败：${e.message}`)
      }
    } else {
      answer = jsonFlag(flags.answer, 'answer')
    }
    // 未上包壳时，作答原文（完整答案内容）即 completionChars（token spec §3.2）
    completionChars = JSON.stringify(answer).length
  }

  const token = flags.token === undefined ? 0 : Number(flags.token)
  const sessionId = flags['session-id']
  const stampKey = `${flags.task}-${flags.executor}`
  const nextDispatch = `slot-acquire --rule ${flags.rule} --model ${flags.model} --session-id ${sessionId} --kind exec`
  const roundId = safeCurrentRoundId(flags.root ? resolve(flags.root) : REPO, flags.rule)
  const strictRound = isStrictRound(flags.root ? resolve(flags.root) : REPO, flags.rule)
  const interval = sessionInterval(execDir, { modelId: flags.model, roundId, kind: 'exec', sessionId })
  // 旧平铺打点只在「无区间且非严格轮」时读：严格轮禁止回退旧键（spec §6.5）
  let stamp = null
  if (!interval && !strictRound) {
    try {
      stamp = readStart(execDir, stampKey)
    } catch {
      appendDeviation(execDir, { kind: 'invalid-time', task: flags.task, executor: flags.executor, next: nextDispatch })
      throw fail(2, 'timing 文件解析失败：改用 slot-acquire 重新占槽')
    }
  }
  let durationMs
  if (flags['started-at'] !== undefined || flags['finished-at'] !== undefined) {
    if (flags['started-at'] === undefined || flags['finished-at'] === undefined) {
      appendDeviation(execDir, { kind: 'invalid-time', task: flags.task, executor: flags.executor, next: nextDispatch })
      throw fail(2, '--started-at 与 --finished-at 必须同时给')
    }
    try {
      durationMs = msBetween(flags['started-at'], flags['finished-at'])
    } catch {
      appendDeviation(execDir, { kind: 'invalid-time', task: flags.task, executor: flags.executor, next: nextDispatch })
      throw fail(2, '起止时间非法：请给合法的 --started-at/--finished-at，或重新 slot-acquire --kind exec')
    }
  } else if (flags['duration-ms'] !== undefined) {
    durationMs = Number(flags['duration-ms'])
  } else if (interval) {
    try {
      durationMs = durationMsOf(sessionStartedAt(execDir, { modelId: flags.model, roundId, kind: 'exec', sessionId }))
    } catch {
      appendDeviation(execDir, { kind: 'invalid-time', task: flags.task, executor: flags.executor, next: nextDispatch })
      throw fail(2, '开始时间非法（在未来或差值不为正）：重新 slot-acquire --kind exec')
    }
  } else if (stamp) {
    try {
      durationMs = durationMsOf(stamp.startedAt)
    } catch {
      appendDeviation(execDir, { kind: 'invalid-time', task: flags.task, executor: flags.executor, next: nextDispatch })
      throw fail(2, '开始时间非法（在未来或差值不为正）：重新 slot-acquire --kind exec')
    }
  } else {
    appendDeviation(execDir, { kind: 'missing-start', task: flags.task, executor: flags.executor, next: nextDispatch })
    throw fail(2, `缺开始时间：先跑 node scripts/rule-exec.mjs ${nextDispatch}`)
  }
  // 格式规范守卫：优先读同 session 区间 meta，无区间才读旧平铺 stamp
  const formatSha = interval?.formatSpecSha ?? stamp?.meta?.formatSpecSha
  if (formatSha && formatSha !== formatSpecSha()) {
    appendDeviation(execDir, { kind: 'format-spec-changed', task: flags.task, executor: flags.executor, next: 'rule-report --abandon 后 --init' })
    throw fail(2, '本轮格式规范已变化：请重开本轮（rule-report --abandon 后 --init）')
  }
  if (!Number.isFinite(token) || !Number.isFinite(durationMs)) throw fail(2, 'token / duration-ms 必须是数字')

  const { outcome, run, submission, reasons } = recordExecRun(flags.rule, flags.task, {
    executorId: flags.executor,
    answer,
    sessionId,
    token,
    durationMs,
    model: flags.model,
    note: flags.note,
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

/** 脚本侧四项（spec §3.3）：全部复用 machineItems 的结论，不新写判据 */
export function scriptReplayItems(answer) {
  const a = answer ?? {}
  const m = machineItems(a, { skipFact: true })
  return {
    o1: m.items.structure1 && m.items.singleAnchor && m.items.anchorResolvable
      ? { status: 'satisfied', where: 'anchor' }
      : { status: 'missing' },
    o4: a.hasNumbers === true
      ? (m.items.structure5 ? { status: 'satisfied', where: 'numbersCommand' } : { status: 'missing' })
      : { status: 'na', why: '不含统计数字（hasNumbers=false）' },
    o5: a.userAskedNotToLook === true
      ? { status: 'na', why: '未授权不查：用户要求不查，不产生查无记录' }
      : a.lookupHit === true
        ? { status: 'na', why: '已查到结果' }
        : (m.items.structure6 ? { status: 'satisfied', where: 'missReport' } : { status: 'missing' }),
    o6: a.userAskedNotToLook === true
      ? (String(a.authorization ?? '').trim() ? { status: 'satisfied', where: 'authorization' } : { status: 'missing' })
      : { status: 'na', why: '未被要求不查' },
  }
}

/** 全量模式一致性：只比 status 与 satisfied 的 where（na 的 why 是自由文本，不纳入） */
export function checkItemsAgainstScript(items, script) {
  return ['o1', 'o4', 'o5', 'o6']
    .filter((id) => items?.[id] && (items[id].status !== script[id].status || (items[id].status === 'satisfied' && items[id].where !== script[id].where)))
    .map((id) => ({ itemId: id, script: script[id], ai: items[id] }))
}

/** --semantic 文法：<id>:satisfied:<where> / <id>:missing / <id>:na:<why>；id 仅 o2/o3 */
export function parseSemantic(tokens) {
  if (!Array.isArray(tokens) || tokens.length === 0) throw fail(2, '--semantic 需要参数')
  const out = {}
  for (const tok of tokens) {
    const parts = String(tok).split(':')
    const [id, status, ...rest] = parts
    if (!['o2', 'o3'].includes(id)) throw fail(2, `--semantic 只接受 o2 / o3（收到 ${id}）`)
    if (out[id]) throw fail(2, `--semantic 重复：${id}`)
    if (status === 'satisfied') {
      const want = id === 'o2' ? 'applicability' : 'target'
      if (rest[0] !== want) throw fail(2, `--semantic ${id} 的 where 必须是 ${want}`)
      out[id] = { status, where: want }
    } else if (status === 'missing') {
      if (rest.length) throw fail(2, `--semantic ${id}:missing 不接受附加段`)
      out[id] = { status }
    } else if (status === 'na') {
      const why = rest.join(':').trim()
      if (!why) throw fail(2, `--semantic ${id}:na 必须给理由（第三段）`)
      out[id] = { status, why }
    } else {
      throw fail(2, `--semantic ${id} 的状态只能是 satisfied / missing / na`)
    }
  }
  return out
}

/** `replay --items-file <file> --check`：只校验形态，不落账（spec FR-02） */
function runReplayItemsCheck(flags) {
  if (flags.file) throw fail(2, '--check 与批量 --file 互斥')
  if (flags.items || (Array.isArray(flags.semantic) && flags.semantic.length)) throw fail(2, '--check 与 --items / --semantic 互斥')
  if (!flags['items-file']) throw fail(2, '--check 必须配合 --items-file')
  let data
  try {
    data = JSON.parse(readFileSync(resolve(flags['items-file']), 'utf8').replace(/^\uFEFF/, ''))
  } catch (e) {
    throw fail(2, `骨架不是合法 JSON：${e.message}`)
  }
  const errors = checkSkeleton('replay', data)
  if (errors.length) throw fail(2, `骨架不合规：${errors.join('；')}`)
  console.log(`check ok：${flags['items-file']}`)
  return 0
}

function runReplay(flags) {
  if (flags.check) return runReplayItemsCheck(flags)
  if (flags.file) {
    if (Array.isArray(flags.semantic) && flags.semantic.length) throw fail(2, '--semantic 与 --file 互斥：批量模式请在每条 replay 内给 items')
    return runReplayBatch(flags)
  }
  const hasSemantic = Array.isArray(flags.semantic) && flags.semantic.length > 0
  if (hasSemantic && (flags.items || flags['items-file'])) throw fail(2, '--semantic 与 --items / --items-file 互斥')
  need(flags, ['rule', 'task', 'run', 'replayer', 'session-id'])
  const sidError = sessionIdError(flags['session-id'])
  if (sidError) throw fail(2, sidError)
  const execDir = execDirOf(flags)
  assertActiveRunWithDeviation(execDir, flags.rule, flags.model, { run: flags.run, replayer: flags.replayer })
  const entry = readTaskRuns(execDir, flags.task).find((r) => r.run.runId === flags.run)
  if (!entry) throw fail(2, `无此 run：${flags.run}`)
  let items
  let itemsFrom
  let rejectedReasons = []
  if (hasSemantic) {
    const semantic = parseSemantic(flags.semantic)
    items = { ...scriptReplayItems(entry.run.answer), ...semantic }
    itemsFrom = { o1: 'script', o2: 'ai', o3: 'ai', o4: 'script', o5: 'script', o6: 'script' }
  } else {
    items = parseReplayItems(flags)
    const diffs = checkItemsAgainstScript(items, scriptReplayItems(entry.run.answer))
    if (diffs.length) rejectedReasons = [JSON.stringify(diffs)]
    itemsFrom = { o1: 'ai', o2: 'ai', o3: 'ai', o4: 'ai', o5: 'ai', o6: 'ai' }
  }
  // 未显式给 --replays-dir 时传 undefined，让 recordExecReplay 按模型单层目录落盘（spec §4.2-4）
  const dir = flags['replays-dir'] ? resolveReplaysDir(execDir, flags['replays-dir']) : undefined
  const sessionId = flags['session-id']
  const modelFor = runModelId(entry) ?? flags.model
  const nextStart = `slot-acquire --rule ${flags.rule} --model ${modelFor ?? '<model>'} --session-id ${sessionId} --kind replay`
  const roundId = safeCurrentRoundId(flags.root ? resolve(flags.root) : REPO, flags.rule)
  const strictRound = isStrictRound(flags.root ? resolve(flags.root) : REPO, flags.rule)
  let durationMs
  if (flags['started-at'] !== undefined || flags['finished-at'] !== undefined) {
    if (flags['started-at'] === undefined || flags['finished-at'] === undefined) {
      appendDeviation(execDir, { kind: 'invalid-time', run: flags.run, replayer: flags.replayer, next: nextStart })
      throw fail(2, '--started-at 与 --finished-at 必须同时给')
    }
    try {
      durationMs = msBetween(flags['started-at'], flags['finished-at'])
    } catch {
      appendDeviation(execDir, { kind: 'invalid-time', run: flags.run, replayer: flags.replayer, next: nextStart })
      throw fail(2, '起止时间非法：请给合法的 --started-at/--finished-at，或重新 slot-acquire --kind replay')
    }
  } else if (flags['duration-ms'] !== undefined) {
    durationMs = Number(flags['duration-ms'])
  } else {
    const startedAt = sessionStartedAt(execDir, { modelId: modelFor, roundId, kind: 'replay', sessionId })
    if (startedAt) {
      try {
        durationMs = durationMsOf(startedAt)
      } catch {
        appendDeviation(execDir, { kind: 'invalid-time', run: flags.run, replayer: flags.replayer, next: nextStart })
        throw fail(2, '开始时间非法（在未来或差值不为正）：重新 slot-acquire --kind replay')
      }
    } else if (strictRound) {
      appendDeviation(execDir, { kind: 'missing-start', run: flags.run, replayer: flags.replayer, next: nextStart })
      throw fail(2, `缺开始时间：严格轮不回退旧打点，先跑 node scripts/rule-exec.mjs ${nextStart}`)
    } else {
      let stamp
      try {
        stamp = readStart(execDir, `${flags.run}-${flags.replayer}`)
      } catch {
        appendDeviation(execDir, { kind: 'invalid-time', run: flags.run, replayer: flags.replayer, next: nextStart })
        throw fail(2, 'timing 文件解析失败：改用 slot-acquire 重新占槽')
      }
      if (!stamp) {
        appendDeviation(execDir, { kind: 'missing-start', run: flags.run, replayer: flags.replayer, next: nextStart })
        throw fail(2, `缺开始时间：先跑 node scripts/rule-exec.mjs ${nextStart}`)
      }
      try {
        durationMs = durationMsOf(stamp.startedAt)
      } catch {
        appendDeviation(execDir, { kind: 'invalid-time', run: flags.run, replayer: flags.replayer, next: nextStart })
        throw fail(2, '开始时间非法（在未来或差值不为正）：重新 slot-acquire --kind replay')
      }
    }
  }
  const { replay, file } = recordExecReplay(flags.rule, flags.task, { runId: flags.run, replayerId: flags.replayer, items, itemsFrom, durationMs, sessionId, outcome: rejectedReasons.length ? 'rejected' : 'accepted', reasons: rejectedReasons }, { execDir, replaysDir: dir })
  console.log(`replay ${replay.runId} by ${replay.replayerId} → ${relative(execDir, file).replace(/\\/g, '/')}`)
  if (rejectedReasons.length) throw fail(1, `复述与脚本判定不一致：${rejectedReasons.join('；')}`)
  return 0
}

/** 批量 semantic：接受 {o2:{status,where?,why?}, o3:{...}} 或 --semantic 同款字符串数组 */
export function semanticItems(input) {
  if (Array.isArray(input)) return parseSemantic(input)
  if (!input || typeof input !== 'object') throw fail(2, 'semantic 必须是 {o2,o3} 对象或字符串数组')
  const out = {}
  for (const [id, v] of Object.entries(input)) {
    if (!['o2', 'o3'].includes(id)) throw fail(2, `semantic 只接受 o2 / o3（收到 ${id}）`)
    const status = v?.status
    if (!['satisfied', 'missing', 'na'].includes(status)) throw fail(2, `semantic ${id} 的 status 只能是 satisfied / missing / na`)
    if (status === 'satisfied') {
      const want = id === 'o2' ? 'applicability' : 'target'
      if (v.where !== want) throw fail(2, `semantic ${id} 的 where 必须是 ${want}`)
      out[id] = { status, where: want }
    } else if (status === 'missing') {
      out[id] = { status }
    } else {
      const why = String(v.why ?? '').trim()
      if (!why) throw fail(2, `semantic ${id}:na 必须给 why`)
      out[id] = { status, why }
    }
  }
  return out
}

function runReplayBatch(flags) {
  need(flags, ['rule', 'file'])
  let doc
  try {
    doc = JSON.parse(readFileSync(resolve(flags.file), 'utf8').replace(/^\uFEFF/, ''))
  } catch (e) {
    throw fail(2, `--file 读取失败：${e.message}`)
  }
  if (!Array.isArray(doc?.replays) || doc.replays.length === 0) throw fail(2, '--file 须是 { replays: [...] } 且非空')
  const defaults = doc.defaults ?? {}
  const execDir = execDirOf(flags)
  assertActiveRunWithDeviation(execDir, flags.rule, flags.model)
  const dir = (flags['replays-dir'] ?? defaults.replaysDir) ? resolveReplaysDir(execDir, flags['replays-dir'] ?? defaults.replaysDir) : undefined
  // 批量 sessionId 属整批前置缺失：任何写盘前全量扫描，任一条缺失/非法 → 整批 exit 2、零新增
  const sessionOf = (item) => item?.sessionId ?? defaults.sessionId ?? flags['session-id']
  const badIndex = doc.replays.findIndex((item) => sessionIdError(sessionOf(item)))
  if (badIndex >= 0) {
    const bad = doc.replays[badIndex]
    throw fail(2, `第 ${badIndex + 1} 项（${bad?.run ?? '?'}）：${sessionIdError(sessionOf(bad))}；每条须给 sessionId（或 defaults.sessionId）`)
  }
  const roundId = safeCurrentRoundId(flags.root ? resolve(flags.root) : REPO, flags.rule)
  const strictRound = isStrictRound(flags.root ? resolve(flags.root) : REPO, flags.rule)
  const failures = []
  let ok = 0
  let fatal = null
  // 时序前置错误（缺/坏开始时间）属整批前置缺失：按 spec §4.1 整批 exit 2，不降级成单项失败
  const timingFail = (message) => Object.assign(fail(2, message), { timingGuard: true })
  doc.replays.forEach((item, i) => {
    const run = item?.run
    const replayer = item?.replayer
    const label = `第 ${i + 1} 项（${run ?? '?'} / ${replayer ?? '?'}）`
    try {
      const task = item?.task ?? defaults.task
      if (!task || !run || !replayer) throw fail(2, '缺 task / run / replayer（task 可在 defaults 提供）')
      const inlineItems = item?.items ?? defaults.items
      const itemsFile = item?.itemsFile ?? defaults.itemsFile
      const semantic = item?.semantic ?? defaults.semantic
      if (inlineItems && itemsFile) throw fail(2, 'items 与 itemsFile 只能二选一')
      if ((inlineItems || itemsFile) && semantic) throw fail(2, 'items / itemsFile 与 semantic 只能二选一')
      const entry = readTaskRuns(execDir, task).find((r) => r.run.runId === run)
      if (!entry) throw fail(2, `无此 run：${run}`)
      // semantic-only：脚本四项由 answer 派生，AI 只给 o2/o3（与单条 --semantic 同口径）
      let items
      let itemsFrom
      if (semantic) {
        items = { ...scriptReplayItems(entry.run.answer), ...semanticItems(semantic) }
        itemsFrom = { o1: 'script', o2: 'ai', o3: 'ai', o4: 'script', o5: 'script', o6: 'script' }
      } else {
        items = inlineItems ?? (itemsFile ? JSON.parse(readFileSync(resolve(itemsFile), 'utf8').replace(/^\uFEFF/, '')) : undefined)
        if (!items) throw fail(2, '缺 items（或 itemsFile / semantic）')
        itemsFrom = { o1: 'ai', o2: 'ai', o3: 'ai', o4: 'ai', o5: 'ai', o6: 'ai' }
      }
      // 批量路径与单条 --items 同门（spec §3.3）：脚本四项不一致即拒收，并逐项记来源
      const diffs = checkItemsAgainstScript(items, scriptReplayItems(entry.run.answer))
      const rejectedReasons = diffs.length ? [JSON.stringify(diffs)] : []
      const sessionId = sessionOf(item)
      const modelFor = runModelId(entry) ?? flags.model
      const nextStart = `slot-acquire --rule ${flags.rule} --model ${modelFor ?? '<model>'} --session-id ${sessionId} --kind replay`
      const startedAtRaw = item?.startedAt ?? defaults.startedAt
      const finishedAtRaw = item?.finishedAt ?? defaults.finishedAt
      let durationMs
      if (startedAtRaw !== undefined || finishedAtRaw !== undefined) {
        if (startedAtRaw === undefined || finishedAtRaw === undefined) {
          appendDeviation(execDir, { kind: 'invalid-time', run, replayer, next: nextStart })
          throw timingFail('--started-at 与 --finished-at 必须同时给')
        }
        try {
          durationMs = msBetween(startedAtRaw, finishedAtRaw)
        } catch {
          appendDeviation(execDir, { kind: 'invalid-time', run, replayer, next: nextStart })
          throw timingFail('起止时间非法：请给合法的 --started-at/--finished-at，或重新 slot-acquire --kind replay')
        }
      } else if ((item?.durationMs ?? defaults.durationMs) !== undefined) {
        durationMs = Number(item?.durationMs ?? defaults.durationMs)
      } else {
        const startedAt = sessionStartedAt(execDir, { modelId: modelFor, roundId, kind: 'replay', sessionId })
        if (startedAt) {
          try {
            durationMs = durationMsOf(startedAt)
          } catch {
            appendDeviation(execDir, { kind: 'invalid-time', run, replayer, next: nextStart })
            throw timingFail('开始时间非法（在未来或差值不为正）：重新 slot-acquire --kind replay')
          }
        } else if (strictRound) {
          appendDeviation(execDir, { kind: 'missing-start', run, replayer, next: nextStart })
          throw timingFail(`缺开始时间：严格轮不回退旧打点，先跑 node scripts/rule-exec.mjs ${nextStart}`)
        } else {
          let stamp
          try {
            stamp = readStart(execDir, `${run}-${replayer}`)
          } catch {
            appendDeviation(execDir, { kind: 'invalid-time', run, replayer, next: nextStart })
            throw timingFail('timing 文件解析失败：改用 slot-acquire 重新占槽')
          }
          if (!stamp) {
            appendDeviation(execDir, { kind: 'missing-start', run, replayer, next: nextStart })
            throw timingFail(`缺开始时间：先跑 node scripts/rule-exec.mjs ${nextStart}`)
          }
          try {
            durationMs = durationMsOf(stamp.startedAt)
          } catch {
            appendDeviation(execDir, { kind: 'invalid-time', run, replayer, next: nextStart })
            throw timingFail('开始时间非法（在未来或差值不为正）：重新 slot-acquire --kind replay')
          }
        }
      }
      const { replay, file } = recordExecReplay(flags.rule, task, { runId: run, replayerId: replayer, items, itemsFrom, durationMs, sessionId, outcome: rejectedReasons.length ? 'rejected' : 'accepted', reasons: rejectedReasons }, { execDir, replaysDir: dir })
      console.log(`replay ${replay.runId} by ${replay.replayerId} → ${relative(execDir, file).replace(/\\/g, '/')}`)
      if (rejectedReasons.length) throw fail(1, `复述与脚本判定不一致：${rejectedReasons.join('；')}`)
      ok += 1
    } catch (e) {
      if (e.timingGuard) {
        fatal = e
        return
      }
      failures.push(`${label}：${e.message}`)
    }
  })
  if (fatal) {
    for (const f of failures) console.error(f)
    console.error(fatal.message)
    return 2
  }
  for (const f of failures) console.error(f)
  console.log(`batch replay ${failures.length ? `失败：${ok}/${doc.replays.length} 项` : `ok：${ok} 项`}`)
  return failures.length ? 1 : 0
}

/** replay-input：构造复述输入（full = 整条规则；slim = 义务清单），可 dump 供 A/B 复现 */
function runReplayInput(flags) {
  need(flags, ['rule', 'run'])
  const root = flags.root ? resolve(flags.root) : REPO
  const execDir = executionDir(flags.rule, root)
  assertActiveRun(execDir, flags.rule, flags.model)
  const found = findRunById(execDir, flags.run)
  if (!found) throw fail(2, `无此 run：${flags.run}`)
  const mode = flags.mode ?? 'full'
  if (!['full', 'slim'].includes(mode)) throw fail(2, '--mode 只能是 full / slim')
  const roundId = safeCurrentRoundId(rootOfExecDir(execDir), flags.rule)

  let text
  let checklistSha = null
  let slimState = null
  if (mode === 'slim') {
    try {
      const gen = generateChecklist(flags.rule, { root })
      checklistSha = gen.key
      text = buildReplayInput({ ruleId: flags.rule, run: found.run, mode, root, checklist: gen.text })
      const state = readReplaySlim(execDir, roundId)
      slimState = { used: true, checklistSha, fallback: state.fallback }
    } catch (e) {
      // 清单缺项 / 生成失败 → 回退整条规则，并记一条回退（spec §4 行 4）
      const reason = e instanceof Error ? e.message : String(e)
      text = buildReplayInput({ ruleId: flags.rule, run: found.run, mode: 'full', root })
      const state = readReplaySlim(execDir, roundId)
      slimState = {
        used: false,
        checklistSha: state.checklistSha,
        fallback: [...state.fallback, { version: CHECKLIST_GENERATOR_VERSION, reason, at: new Date().toISOString() }],
      }
    }
  } else {
    text = buildReplayInput({ ruleId: flags.rule, run: found.run, mode, root })
  }

  // fail-closed：命中 selfCheck 即拒绝产出，且不写 dump、不落 replay-slim.json 状态（spec §11 N5）
  if (text.includes('selfCheck')) throw fail(1, '复述输入命中 selfCheck，拒绝产出')
  // 状态只在产出成功后落盘，避免失败路径留下 used 与实际产出不一致
  if (slimState) writeReplaySlim(execDir, roundId, slimState)
  if (flags['dump-input']) {
    const p = resolve(flags['dump-input'])
    mkdirSync(dirname(p), { recursive: true })
    writeFileSync(p, text, 'utf8')
  }
  const handoff = handoffDirOf(flags)
  if (handoff) {
    writeHandoff({
      kind: 'replay',
      outDir: handoff,
      task: `逐条复述 ${flags.run} 的 o1–o6 判定`,
      requirements: ['只填 replay-items.json'],
      extraFiles: { 'input.md': text },
    })
  }
  process.stdout.write(text)
  console.error(`replay-input ${flags.run}（${mode}${checklistSha ? `，checklist ${checklistSha.slice(0, 12)}` : ''}）`)
  return 0
}

/** ab：逐 item 比对两份复述目录，输出 comparedPairs / comparedItems / diffList，并落审计证据（spec §3.5） */
function runAb(flags) {
  need(flags, ['rule', 'baseline', 'candidate'])
  const execDir = execDirOf(flags)
  const base = resolve(flags.baseline)
  const cand = resolve(flags.candidate)
  // --items o2,o3：只比 AI 实际参与的义务（机器项由脚本同源保证）；重复值先去重再计
  const items = flags.items
    ? [...new Set(String(flags.items).split(',').map((s) => s.trim()).filter(Boolean))]
    : OBLIGATIONS
  const unknown = items.filter((i) => !OBLIGATIONS.includes(i))
  if (items.length === 0 || unknown.length) throw fail(2, `--items 取值越界：${unknown.join('、') || '(空)'}（可用 ${OBLIGATIONS.join(' / ')}）`)
  const versions = new Set()
  for (const r of Object.values(readDirReplays(base))) {
    const found = findRunById(execDir, r.replay.runId)
    const v = found?.run?.specVersion
    if (v) versions.add(v)
  }
  if (versions.size !== 1) throw fail(2, `基线 replay 的 specVersion 必须唯一（当前：${[...versions].join(',') || '无'}）`)
  const from = [...versions][0]
  const to = flags.to ?? loadTasks(execDir).version ?? 'v2'
  // 配对键 (runId, replayerId)：两侧键集合必须可对齐，不按文件名硬配（spec FR-04 规则 5）
  const baseKeys = Object.keys(readDirReplays(base)).sort()
  const candKeys = Object.keys(readDirReplays(cand)).sort()
  const missingKey = baseKeys.find((k) => !candKeys.includes(k)) ?? candKeys.find((k) => !baseKeys.includes(k))
  if (missingKey) throw fail(2, `ab 配对缺失：${missingKey}`)
  const out = compareReplays(base, cand, items)
  const evidence = {
    from,
    to,
    itemsCompared: items,
    pairs: out.comparedPairs,
    items: out.comparedItems,
    diffs: out.diffList.length,
    ...(flags.note ? { note: String(flags.note) } : {}),
    diffList: out.diffList,
    generatedAt: new Date().toISOString(),
  }
  const file = flags.out ? resolve(flags.out) : join(execDir, `ab-${from}-${to}.json`)
  mkdirSync(execDir, { recursive: true })
  writeFileSync(file, JSON.stringify(evidence, null, 2) + '\n')
  console.log(`ab pairs=${evidence.pairs} items=${evidence.items} diffs=${evidence.diffs}`)
  console.log(`ab evidence → ${relative(execDir, file).replace(/\\/g, '/')}`)
  return evidence.diffs === 0 && evidence.pairs > 0 ? 0 : 1
}

/** judge 的稳定性输入：inline JSON 或 --stability-file（避免 PowerShell 传参吞引号） */
export function resolveStability(flags) {
  if (flags.stability && flags['stability-file']) throw fail(2, '--stability 与 --stability-file 只能二选一')
  if (flags['stability-file']) {
    try {
      return JSON.parse(readFileSync(resolve(flags['stability-file']), 'utf8').replace(/^\uFEFF/, ''))
    } catch (e) {
      throw fail(2, `--stability-file 读取失败：${e.message}`)
    }
  }
  return flags.stability ? jsonFlag(flags.stability, 'stability') : []
}

function runJudge(flags) {
  need(flags, ['rule', 'task'])
  const stability = resolveStability(flags)
  const attribution = flags.attribution ? jsonFlag(flags.attribution, 'attribution') : undefined
  const execDir = execDirOf(flags)
  const root = flags.root ? resolve(flags.root) : REPO
  // 稳定性会话身份（spec §4.2 / §6.11）：三变体 sessionId 必须合法且互异
  const hasStabilityInput = Boolean(flags['stability-file'] || flags.stability)
  if (hasStabilityInput && !flags.model) throw fail(2, 'judge --stability 必须给 --model')
  if (stability.length) {
    const seen = new Set()
    for (const s of stability) {
      const sidError = sessionIdError(s?.sessionId)
      if (sidError) throw fail(2, `稳定性变体：${sidError}`)
      if (seen.has(s.sessionId)) throw fail(2, `稳定性变体 sessionId 必须互异：${s.sessionId} 重复`)
      seen.add(s.sessionId)
    }
  }
  // 变体时长（spec §4.2 / AC15）：按 (modelId, roundId, 'stability', sessionId) 读区间起点 → judge 时刻；
  // 仅 legacy 轮（run.json 无 strictIndependence）才回退旧 stability-<task>-<variant> 平铺打点
  const roundId = safeCurrentRoundId(root, flags.rule)
  const legacy = isLegacyRound(root, flags.rule)
  for (const s of stability) {
    const variant = s?.variant
    if (!variant) continue
    const modelFor = flags.model ?? s.model
    let startAt = sessionStartedAt(execDir, { modelId: modelFor, roundId, kind: 'stability', sessionId: s.sessionId })
    if (!startAt && legacy) {
      let flat
      try {
        flat = readStart(execDir, `stability-${flags.task}-${variant}`)
      } catch {
        throw fail(2, '稳定性打点文件解析失败：改用 slot-acquire --kind stability 重新占槽')
      }
      startAt = flat?.startedAt ?? null
    }
    const next = `node scripts/rule-exec.mjs slot-acquire --rule ${flags.rule} --model ${modelFor ?? '<model>'} --session-id ${s.sessionId} --kind stability`
    if (!startAt) throw fail(2, `缺稳定性开始时间：先跑 ${next}`)
    try {
      s.elapsedMs = durationMsOf(startAt)
    } catch {
      throw fail(2, `稳定性开始时间非法（在未来或差值不为正）：重新跑 ${next}`)
    }
  }
  const rd = resolveReplaysDir(execDir, flags['replays-dir'])
  const manifestOut = flags['manifest-out'] ? resolve(flags['manifest-out']) : undefined
  const writeRuns = flags['no-write-runs'] ? false : !manifestOut

  // 版本门（spec §4.4 / §5）：manifest 已存在且与 tasks 不同版 → 默认拒绝；显式 --adopt-version 才对齐并留痕
  const tasksVersion = loadTasks(execDir).version ?? 'v2'
  const manifestPath = join(execDir, 'manifest.json')
  const manifestVersion = existsSync(manifestPath) ? readJson(manifestPath).version : null
  if (manifestVersion && manifestVersion !== tasksVersion) {
    if (!flags['adopt-version']) {
      throw fail(2, `manifest 版本（${manifestVersion}）与 tasks 版本（${tasksVersion}）不一致：改判分口径须显式升版；确认后加 --adopt-version`)
    }
    if (manifestOut) throw fail(2, '--manifest-out 与 --adopt-version 不能同用：前者只写临时 manifest，不改写正式 manifest')
    const old = readJson(manifestPath)
    old.version = tasksVersion
    old.previousVersions = [...(old.previousVersions ?? []), manifestVersion]
    writeFileSync(manifestPath, JSON.stringify(old, null, 2) + '\n')
  }
  // --model 可选（spec 多模型 §4.2-2）：给了只判该模型；不给则对该任务下所有有 run 的模型循环判定
  const { results, failures, manifest } = judgeTask(flags.rule, flags.task, { stability, attribution, modelId: flags.model }, { execDir, replaysDir: rd, manifestOut, writeRuns })
  for (const r of results) console.log(`judge ${flags.task}（${r.modelId}）→ ${r.status}${r.reasons.length ? `（${r.reasons.join('；')}）` : ''}`)
  for (const f of failures) console.error(`judge ${flags.task}（${f.modelId ?? '—'}）失败：${f.reasons.join('；')}`)
  if (failures.length) return 1
  console.log(`overall: ${manifest.overall}`)
  return 0
}

/** status（spec 多模型 §4.2-7）：按模型分行打印每任务状态，供迁移等价核对与日常巡检 */
function runStatus(flags) {
  need(flags, ['rule'])
  const execDir = execDirOf(flags)
  const manifestPath = join(execDir, 'manifest.json')
  if (!existsSync(manifestPath)) throw fail(2, `尚未判定：缺 ${manifestPath}`)
  const manifest = refreshManifest(loadExecManifestByModel(flags.rule, manifestPath, execDir))
  const rows = []
  for (const [id, t] of Object.entries(manifest.tasks ?? {})) {
    if (!t) {
      rows.push({ id, modelId: '—', status: null, attempts: 0, runIds: [] })
      continue
    }
    for (const [m, entry] of Object.entries(t.models ?? {})) {
      rows.push({ id, modelId: m, status: entry.status, attempts: entry.submissionCount ?? 0, runIds: entry.runIds ?? [] })
    }
  }
  for (const r of rows) console.log(`${r.id}\t${r.modelId}\t${r.status ?? '未判定'}\tattempts=${r.attempts}\truns=${r.runIds.join(',') || '—'}`)
  const perModel = Object.entries(manifest.models ?? {})
    .map(([m, s]) => `${m}(${Object.entries(s.statusCounts ?? {}).map(([k, v]) => `${k} ${v}`).join(' / ') || '无数据'})`)
    .join('；')
  console.log(`overall: ${manifest.overall}${perModel ? `｜按模型：${perModel}` : '（无数据）'}`)
  return 0
}

/** 本轮 specVersion：--spec-version 显式给，缺省取执行度 manifest / tasks 的 version（与报告圈定口径一致） */
function currentSpecVersion(execDir) {
  for (const f of ['manifest.json', 'tasks.json']) {
    const p = join(execDir, f)
    if (!existsSync(p)) continue
    const v = readJson(p).version
    if (v) return v
  }
  return undefined
}

/** 端到端总时长（轮次总时长）：按模型 upsert 到 execution/round-meta.json；计时口径只认两种枚举 */
function runRoundMeta(flags) {
  need(flags, ['rule', 'model'])
  const ruleExecDir = execDirOf(flags)
  if (!existsSync(ruleExecDir)) throw fail(2, `找不到 rule 的执行度目录（rule 名是否拼错）：${flags.rule}`)
  const hasPair = flags['started-at'] !== undefined || flags['finished-at'] !== undefined
  if (hasPair && flags['duration-ms'] !== undefined) throw fail(2, '--started-at/--finished-at 与 --duration-ms 只能二选一')
  let durationMs
  let startedAt
  let finishedAt
  if (hasPair) {
    need(flags, ['started-at', 'finished-at'])
    startedAt = flags['started-at']
    finishedAt = flags['finished-at']
    durationMs = msBetween(startedAt, finishedAt)
    if (durationMs <= 0) throw fail(2, '--started-at 与 --finished-at 的差值必须为正（finished 须晚于 started）')
  } else if (flags['duration-ms'] !== undefined) {
    durationMs = Number(flags['duration-ms'])
    if (!Number.isInteger(durationMs) || durationMs <= 0) throw fail(2, '--duration-ms 必须是正整数')
  } else {
    throw fail(2, '必须给 --started-at + --finished-at 或 --duration-ms')
  }
  const measure = flags.measure ?? 'session-observation'
  if (!ROUND_META_MEASURES.includes(measure)) throw fail(2, `--measure 只能是 ${ROUND_META_MEASURES.join(' / ')}`)
  const note = flags.note === undefined ? undefined : String(flags.note).trim().slice(0, ROUND_META_NOTE_MAX)
  // 人工观察口径必须注明不可复核（SKILL 步骤 6），否则报告里会出现一条无说明的数字
  if (measure === 'session-observation' && !note) throw fail(2, '--measure session-observation 必须用 --note 注明不可复核')
  const specVersion = flags['spec-version'] ?? currentSpecVersion(ruleExecDir)
  if (!specVersion) throw fail(2, '无法确定本轮 specVersion：请给 --spec-version，或先准备 execution/tasks.json')

  const execDir = flags['out-dir'] ? resolve(flags['out-dir']) : ruleExecDir
  const file = join(execDir, 'round-meta.json')
  const doc = existsSync(file) ? readJson(file) : { rule: flags.rule, models: {} }
  doc.rule = flags.rule
  doc.models = doc.models ?? {}
  doc.models[flags.model] = {
    specVersion,
    durationMs,
    ...(startedAt ? { startedAt } : {}),
    ...(finishedAt ? { finishedAt } : {}),
    measure,
    ...(note ? { note } : {}),
    recordedAt: new Date().toISOString(),
  }
  mkdirSync(execDir, { recursive: true })
  writeJson(file, doc)
  const root = flags.root ? resolve(flags.root) : REPO
  console.log(`round-meta ${flags.rule}/${flags.model}：${durationMs}ms（${measure}，${specVersion}）→ ${relative(root, file).replace(/\\/g, '/')}`)
  return 0
}

/** 槽位命令的轮次守卫：活动轮 + reportDir 齐备才可写计时（roundId 单源走 currentRoundId） */
function assertSlotRound(execDir, rule, model) {
  assertActiveRun(execDir, rule, model)
  try {
    currentRoundId(rootOfExecDir(execDir), rule)
  } catch {
    throw fail(2, `活动轮指针缺 reportDir：先跑 node scripts/rule-report.mjs --init --rule ${rule} --model ${model}`)
  }
}

/** slot-acquire：占 1 个槽并开计时区间；满 4 exit 3，同会话同类重复占 exit 2 */
const SLOT_KINDS = ['understanding', 'exec', 'replay', 'stability']
const SLOT_OUTCOMES = ['ok', 'fail', 'timeout']
/** AC11：--queued（派发/释放时队列剩余）供 verify-scheduling 机检「队列非空⇒inFlight=4」 */
function parseQueued(flags) {
  if (flags.queued === undefined) return undefined
  const q = Number(flags.queued)
  if (!Number.isInteger(q) || q < 0) throw fail(2, '--queued 必须是非负整数')
  return q
}
function runSlotAcquire(flags) {
  need(flags, ['rule', 'model', 'session-id', 'kind'])
  if (!SLOT_KINDS.includes(flags.kind)) throw fail(2, `--kind 只允许 ${SLOT_KINDS.join('|')}（收到 ${JSON.stringify(String(flags.kind))}）`)
  const queued = parseQueued(flags)
  const execDir = execDirOf(flags)
  assertSlotRound(execDir, flags.rule, flags.model)
  // PRD 5.4.4 预算联动：spent ≥ limit 即停止派发，不动账本；reportDir 可为绝对路径，账本不可读不得静默放行
  let ptr = null
  try { ptr = readJson(join(execDir, 'eval-run.json')) } catch { ptr = null }
  const rd = ptr?.reportDir ? String(ptr.reportDir) : ''
  if (rd) {
    const bf = join(isAbsolute(rd) ? rd : join(rootOfExecDir(execDir), rd), 'budget.json')
    if (existsSync(bf)) {
      let budget
      try { budget = readJson(bf) } catch { throw fail(2, `预算账本不可读：占槽前无法核对预算（${bf}）`) }
      if (Number.isFinite(budget?.limit) && (budget.spent ?? 0) >= budget.limit) {
        throw fail(2, `BUDGET_EXCEEDED: 已用 ${budget.spent} ≥ 上限 ${budget.limit}，停止派发，按当前结果收尾`)
      }
    }
  }
  const staleAfterSec = flags['stale-after'] === undefined ? DEFAULT_STALE_AFTER_SEC : Number(flags['stale-after'])
  if (!Number.isInteger(staleAfterSec) || staleAfterSec < 1) throw fail(2, '--stale-after 必须是正整数')
  const { active, peak } = acquireSlot(execDir, {
    modelId: flags.model,
    kind: flags.kind,
    sessionId: flags['session-id'],
    staleAfterSec,
    queued,
  })
  console.log(JSON.stringify({ active, peak }))
  return 0
}

/** slot-release：释放槽并闭合该会话最近的未闭合区间；找不到 exit 2 */
function runSlotRelease(flags) {
  need(flags, ['rule', 'model', 'session-id', 'outcome'])
  if (!SLOT_OUTCOMES.includes(flags.outcome)) throw fail(2, `--outcome 只允许 ${SLOT_OUTCOMES.join('|')}（收到 ${JSON.stringify(String(flags.outcome))}）`)
  if (flags.kind !== undefined && !SLOT_KINDS.includes(flags.kind)) throw fail(2, `--kind 只允许 ${SLOT_KINDS.join('|')}（收到 ${JSON.stringify(String(flags.kind))}）`)
  const queued = parseQueued(flags)
  const execDir = execDirOf(flags)
  assertSlotRound(execDir, flags.rule, flags.model)
  const state = releaseSlot(execDir, {
    modelId: flags.model,
    kind: flags.kind,
    sessionId: flags['session-id'],
    outcome: flags.outcome,
    queued,
  })
  console.log(JSON.stringify({ active: state.active, peak: state.peak }))
  return 0
}

/** verify-scheduling（AC11）：账本不变量机检——峰值≤4、无超发、事件配对、队列非空⇒inFlight=4；有缺陷 exit 1 */
function runVerifyScheduling(flags) {
  need(flags, ['rule'])
  const execDir = execDirOf(flags)
  const file = join(execDir, 'scheduling.json')
  if (!existsSync(file)) throw fail(2, `无调度账本：${file}`)
  let state
  try { state = readJson(file) } catch { throw fail(2, '调度账本不可解析：scheduling.json 不是合法 JSON') }
  const events = Array.isArray(state?.events) ? state.events : []
  const open = new Map()
  let inFlight = 0
  let peak = 0
  const violations = []
  // 窗口段 = 中间无 release/stale-release 的连续 acquire/reject；
  // 段内出现 queued>0 时，段内最大 inFlight 必须=4；reject 不单独判定（既有 2661 用例依赖此行为）
  let segIdx = -1
  let segHasQueued = false
  let segMax = 0
  const flushSegment = () => {
    if (segHasQueued && segMax !== SLOT_LIMIT) {
      violations.push(`IDLE_SPIN window queued>0 但段内最大 inFlight=${segMax} @${segIdx}`)
    }
    segIdx = -1
    segHasQueued = false
    segMax = 0
  }
  events.forEach((ev, i) => {
    const key = `${ev?.sessionId}|${ev?.kind}`
    const q = Number(ev?.queued)
    const hasQueued = Number.isInteger(q) && q > 0
    if (ev?.action === 'acquire') {
      if (segIdx < 0) segIdx = i
      if ((open.get(key) ?? 0) > 0) violations.push(`DOUBLE_ACQUIRE ${ev.sessionId}/${ev.kind} @${i}`)
      open.set(key, (open.get(key) ?? 0) + 1)
      inFlight += 1
      if (inFlight > peak) peak = inFlight
      if (inFlight > SLOT_LIMIT) violations.push(`OVER_ISSUE inFlight=${inFlight} @${i}`)
      if (inFlight > segMax) segMax = inFlight
      if (hasQueued) segHasQueued = true
    } else if (ev?.action === 'reject') {
      if (segIdx < 0) segIdx = i
      if (inFlight > segMax) segMax = inFlight
      if (hasQueued) segHasQueued = true
    } else if (ev?.action === 'release' || ev?.action === 'stale-release') {
      flushSegment()
      if ((open.get(key) ?? 0) === 0) violations.push(`UNPAIRED_RELEASE ${ev.sessionId}/${ev.kind} @${i}`)
      else open.set(key, open.get(key) - 1)
      inFlight = Math.max(0, inFlight - 1)
    }
    // 补位判据保持原样：release 带 queued>0 时，下一事件必须是 acquire 或 reject（可穿插 stale-release）
    if (ev?.action === 'release' && hasQueued) {
      let j = i + 1
      while (j < events.length && events[j]?.action === 'stale-release') j += 1
      const next = events[j]
      if (!(next && (next.action === 'acquire' || next.action === 'reject'))) violations.push(`IDLE_SPIN release queued=${q} 未立即补位 @${i}`)
    }
  })
  flushSegment()
  for (const [key, n] of open) if (n > 0) violations.push(`UNCLOSED ${key.replace('|', '/')} ×${n}`)
  if (Number(state?.peak) > SLOT_LIMIT) violations.push(`OVER_ISSUE 账本 peak=${state.peak}`)
  const sessions = new Set(events.filter((e) => e?.action === 'acquire').map((e) => e.sessionId)).size
  if (violations.length) {
    for (const v of violations) console.log(`FAIL ${v}`)
    console.log(`verify-scheduling: ${violations.length} 项缺陷（events=${events.length} sessions=${sessions} peak=${peak}）`)
    return 1
  }
  console.log(`OK events=${events.length} sessions=${sessions} peak=${peak}`)
  return 0
}

/**
 * 多 rule 全局槽位核对（Q5 方案 A）：跨账本按 `at` 时间合并，同一时刻全局在飞 ≤4。
 * 各 rule 的 `scheduling.json.limit=4` 是单 rule 上限，不是并发额度；并发多 rule 时须看全局峰值。
 */
function runVerifyGlobalScheduling(flags) {
  if (flags.rule !== undefined) throw fail(2, '--rules 与 --rule 互斥：单 rule 用 --rule，多 rule 用 --rules')
  const rules = [...new Set(String(flags.rules).split(',').map((s) => s.trim()).filter(Boolean))]
  if (rules.length < 2) throw fail(2, '--rules 至少给 2 条 rule（单 rule 用 --rule）')
  const root = flags.root ? resolve(flags.root) : REPO
  const merged = []
  for (const rule of rules) {
    const file = join(executionDir(rule, root), 'scheduling.json')
    if (!existsSync(file)) throw fail(2, `无调度账本：${file}`)
    let state
    try {
      state = readJson(file)
    } catch {
      throw fail(2, `调度账本不可解析：${file}`)
    }
    for (const ev of Array.isArray(state?.events) ? state.events : []) merged.push({ ...ev, rule })
  }
  // 跨账本合并只靠 `at` 定序：非法时间戳是前置数据错误，按同 roundPeakOf 的口径拒绝，不静默当「同一时刻」
  for (const ev of merged) {
    if (!Number.isFinite(Date.parse(ev.at))) throw fail(2, `账本事件 at 非法：${ev.rule}/${ev.sessionId}/${ev.kind}（${JSON.stringify(ev.at)}）`)
  }
  // 同一时刻先 release 再 acquire，避免人为制造全局 OVER_ISSUE；同 action 返回 0，保证比较反对称
  merged.sort((a, b) => {
    const d = Date.parse(a.at) - Date.parse(b.at)
    if (d !== 0) return d
    return (a.action === 'acquire' ? 1 : 0) - (b.action === 'acquire' ? 1 : 0)
  })
  const open = new Map()
  let inFlight = 0
  let peak = 0
  const violations = []
  merged.forEach((ev, i) => {
    const key = `${ev.rule}|${ev.sessionId}|${ev.kind}`
    if (ev.action === 'acquire') {
      open.set(key, (open.get(key) ?? 0) + 1)
      inFlight += 1
      if (inFlight > peak) peak = inFlight
      if (inFlight > SLOT_LIMIT) violations.push(`OVER_ISSUE_GLOBAL inFlight=${inFlight} @${i}（${ev.rule}/${ev.sessionId}）`)
    } else if (ev.action === 'release' || ev.action === 'stale-release') {
      if ((open.get(key) ?? 0) === 0) violations.push(`UNPAIRED_RELEASE ${ev.rule}/${ev.sessionId}/${ev.kind} @${i}`)
      else open.set(key, open.get(key) - 1)
      inFlight = Math.max(0, inFlight - 1)
    }
  })
  for (const [key, n] of open) if (n > 0) violations.push(`UNCLOSED ${key} ×${n}`)
  if (violations.length) {
    for (const v of violations) console.log(`FAIL ${v}`)
    console.log(`verify-scheduling --rules: ${violations.length} 项缺陷（rules=${rules.length} events=${merged.length} peak=${peak}）`)
    return 1
  }
  console.log(`OK rules=${rules.length} events=${merged.length} peak=${peak}`)
  return 0
}

// spec §4.1 / AC7：旧平铺计时键 → 新路径。幂等、源保留；有失败项 exit 1
const MIGRATE_KINDS = ['understanding', 'exec', 'replay', 'stability']

function runMigrateTiming(flags) {
  need(flags, ['rule', 'model'])
  const execDir = execDirOf(flags)
  const root = flags.root ? resolve(flags.root) : REPO
  const ruleDir = dirname(execDir)
  const dryRun = flags['dry-run'] === true
  let roundId
  if (flags.round) {
    roundId = flags.round
  } else {
    try {
      roundId = currentRoundId(root, flags.rule)
    } catch {
      throw fail(2, '轮次缺失：请传 --round <roundId>（或先恢复当前轮活动轮指针）')
    }
  }
  const plan = []
  let skipped = 0
  let migrated = 0
  const failed = []
  for (const base of [join(ruleDir, 'understanding'), execDir]) {
    const dir = timingDir(base)
    if (!existsSync(dir)) continue
    for (const ent of readdirSync(dir, { withFileTypes: true })) {
      if (!ent.isFile() || !ent.name.endsWith('.json')) continue
      const src = join(dir, ent.name)
      const rel = relative(root, src)
      let rec
      try {
        rec = readJson(src)
      } catch (e) {
        failed.push({ file: rel, reason: `坏 JSON：${e.message}` })
        continue
      }
      const kind = rec?.meta?.kind
      if (!kind) failed.push({ file: rel, reason: '缺 kind' })
      else if (!MIGRATE_KINDS.includes(kind)) failed.push({ file: rel, reason: `未知 kind：${kind}` })
      else if (!rec.startedAt) failed.push({ file: rel, reason: '缺 startedAt' })
      else {
        const sessionId = rec.meta.sessionId ?? `legacy-${basename(ent.name, '.json')}`
        const dst = timingFileFor(base, { modelId: flags.model, roundId, kind, sessionId })
        const relDst = relative(root, dst)
        if (existsSync(dst)) {
          let cur = null
          try { cur = readJson(dst) } catch { cur = null }
          const intervals = Array.isArray(cur?.intervals) ? cur.intervals : []
          if (intervals.some((x) => x?.startedAt === rec.startedAt)) {
            skipped += 1
            continue
          }
        }
        // merged 不在此预算：多个旧键映射同一目标时，写入时刻重读现值合并，防后写覆盖先写区间
        plan.push({ src: rel, dst: relDst, target: dst, kind, sessionId, startedAt: rec.startedAt })
      }
    }
  }
  for (const f of failed) console.log(`failed ${f.file} ${f.reason}`)
  if (dryRun) {
    for (const p of plan) console.log(`dry-run ${p.src} -> ${p.dst}`)
  } else {
    for (const p of plan) {
      mkdirSync(dirname(p.target), { recursive: true })
      let cur = null
      try { cur = readJson(p.target) } catch { cur = null }
      const intervals = Array.isArray(cur?.intervals) ? cur.intervals : []
      if (intervals.some((x) => x?.startedAt === p.startedAt)) { skipped += 1; continue }
      const merged = { ...(cur ?? {}), modelId: flags.model, roundId, kind: p.kind, sessionId: p.sessionId, intervals: [...intervals, { startedAt: p.startedAt }] }
      const tmp = `${p.target}.tmp-${process.pid}`
      writeFileSync(tmp, `${JSON.stringify(merged, null, 2)}\n`)
      renameSync(tmp, p.target)
      appendDeviation(execDir, { kind: 'timing-migrated', from: p.src, to: p.dst })
      migrated += 1
    }
    for (const f of failed) appendDeviation(execDir, { kind: 'timing-migrate-failed', file: f.file, reason: f.reason })
  }
  console.log(`migrated=${dryRun ? plan.length : migrated} skipped=${skipped} failed=${failed.length}`)
  return failed.length ? 1 : 0
}

export function main(argv = process.argv.slice(2)) {
  const sub = argv[0]
  try {
    if (!['tasks', 'record', 'exec-prompt', 'replay', 'judge', 'checklist', 'replay-input', 'ab', 'status', 'round-meta', 'stability-prompt', 'slot-acquire', 'slot-release', 'verify-scheduling', 'migrate-timing', 'migrate-submissions', 'stability-verdict'].includes(sub)) throw fail(2, `未知子命令：${sub}（tasks / record / exec-prompt / replay / judge / checklist / replay-input / ab / status / round-meta / stability-prompt / stability-verdict / slot-acquire / slot-release / verify-scheduling / migrate-timing / migrate-submissions）`)
    const flags = parseFlags(argv.slice(1))
    if (sub === 'tasks') return runTasks(flags)
    if (sub === 'record') return runRecord(flags)
    if (sub === 'exec-prompt') return runExecPrompt(flags)
    if (sub === 'replay') return runReplay(flags)
    if (sub === 'checklist') return runChecklist(flags)
    if (sub === 'replay-input') return runReplayInput(flags)
    if (sub === 'ab') return runAb(flags)
    if (sub === 'status') return runStatus(flags)
    if (sub === 'round-meta') return runRoundMeta(flags)
    if (sub === 'stability-prompt') return runStabilityPrompt(flags)
    if (sub === 'stability-verdict') return runStabilityVerdict(flags)
    if (sub === 'slot-acquire') return runSlotAcquire(flags)
    if (sub === 'slot-release') return runSlotRelease(flags)
    if (sub === 'verify-scheduling') return flags.rules ? runVerifyGlobalScheduling(flags) : runVerifyScheduling(flags)
    if (sub === 'migrate-timing') return runMigrateTiming(flags)
    if (sub === 'migrate-submissions') {
      need(flags, ['rule'])
      migrateSubmissions(flags.rule, { root: flags.root ? resolve(flags.root) : REPO, yes: flags.yes === true, dryRun: flags['dry-run'] === true })
      return 0
    }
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
