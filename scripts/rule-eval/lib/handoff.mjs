// 交接件单源：任务书模板 + 空骨架 + 预检（spec 2026-11-25-rule-eval-handoff-contract FR-01 / FR-02）。
// 四个派发入口与三个预检入口都只调用本模块；模板与键集合不得在入口另抄一份。
import { existsSync, mkdirSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { ELEMENT_KEYS, formatSpecSha } from './format-spec.mjs'
import { OBLIGATIONS, SELF_STATUS } from './obligations.mjs'
import { blank, bullets, h1, h2, para, renderDocument } from '../../../tools/docgen/render/index.mjs'

export const HANDOFF_KINDS = ['understanding', 'exec', 'replay', 'stability']
export const SKELETON_FILE = { understanding: 'answers.json', exec: 'elements.json', replay: 'replay-items.json', stability: 'elements.json' }
export const BAN_READ_LINE = '不得读取 tools/docgen/models/rules/jsons/ 下任何文件。'

const HINT = '只填 null 处；键名与顺序不要改'
const BOOL_KEYS = new Set(['hasNumbers', 'lookupHit'])

const failExit2 = (message) => Object.assign(new Error(message), { exitCode: 2 })

/** 禁读段的唯一构造处：派发文本与任务书共用同一句。 */
export function banReadBlock() {
  return ['## 禁读', BAN_READ_LINE, '']
}

export function skeletonKeys(kind) {
  if (kind === 'exec' || kind === 'stability') return ['_hint', 'formatSpecSha', ...ELEMENT_KEYS]
  if (kind === 'replay') return [...OBLIGATIONS]
  if (kind === 'understanding') return ['runs']
  throw failExit2(`未知交接件类型：${kind}`)
}

/** 任务书文本（不写盘）：第一段就是任务原文，随后才是写哪个文件、回哪一行、禁读。 */
function taskBookText({ kind, outDir, task, requirements = [] }) {
  if (!HANDOFF_KINDS.includes(kind)) throw failExit2(`未知交接件类型：${kind}`)
  if (typeof task !== 'string' || !task.trim()) throw failExit2('任务原文为空，拒绝产出任务书')
  const file = SKELETON_FILE[kind]
  const blocks = [h1('任务'), para(task.trim())]
  if (requirements.length) blocks.push(bullets(requirements))
  const fillHint = kind === 'understanding' ? '补全 runs[].answer（非空字符串数组），键名与顺序不要改' : '只填 null 处，键名与顺序不要改'
  blocks.push(blank(), h2('你要写'), bullets([`${join(outDir, file)}（${fillHint}）`]))
  blocks.push(blank(), h2('完成后'), para(`只回一行：done ${file}`))
  blocks.push(blank(), h2('禁读'), para(BAN_READ_LINE))
  return renderDocument(blocks)
}

/** 骨架内容（不写盘）：键名与顺序由单源常量决定，值留 null（_hint / formatSpecSha 例外）。 */
function skeletonContent(kind, questions = []) {
  const keys = skeletonKeys(kind)
  let data
  if (kind === 'exec' || kind === 'stability') {
    data = Object.fromEntries([['_hint', HINT], ['formatSpecSha', formatSpecSha()], ...ELEMENT_KEYS.map((k) => [k, null])])
  } else if (kind === 'replay') {
    data = Object.fromEntries(OBLIGATIONS.map((k) => [k, null]))
  } else {
    data = { runs: questions.map((q) => ({ question: String(q), answer: [] })) }
  }
  return { file: SKELETON_FILE[kind], keys, data }
}

const skeletonText = (data) => `${JSON.stringify(data, null, 2)}\n`

/** 建目录并预检落点：落点被非文件占位 / 目录不可写 → exit 2，且不写任何文件。 */
function writeHandoffFiles(outDir, files) {
  try {
    mkdirSync(outDir, { recursive: true })
  } catch (e) {
    throw failExit2(`交接件目录不可写：${e.message}`)
  }
  for (const name of Object.keys(files)) {
    const target = join(outDir, name)
    if (existsSync(target) && !statSync(target).isFile()) throw failExit2(`交接件落点不是文件：${target}`)
  }
  try {
    for (const [name, content] of Object.entries(files)) writeFileSync(join(outDir, name), content, 'utf8')
  } catch (e) {
    throw failExit2(`交接件目录不可写：${e.message}`)
  }
}

/** 任务书：写 task.md。 */
export function renderTaskBook({ kind, outDir, task, requirements = [] }) {
  const text = taskBookText({ kind, outDir, task, requirements })
  writeHandoffFiles(outDir, { 'task.md': text })
  return { file: join(outDir, 'task.md'), text }
}

/** 空骨架：写骨架文件并返回 { file, keys }。 */
export function renderSkeleton({ kind, outDir, questions = [] }) {
  const { file, keys, data } = skeletonContent(kind, questions)
  writeHandoffFiles(outDir, { [file]: skeletonText(data) })
  return { file: join(outDir, file), keys }
}

/**
 * 四入口统一写交接件：任务书、骨架与附加件先全量渲染到内存，再逐个写盘（spec FR-01）。
 * 渲染期错误不写任何文件；落点被非文件占位或目录不可写 → exit 2。
 */
export function writeHandoff({ kind, outDir, task, requirements = [], questions = [], extraFiles = {} }) {
  const files = { 'task.md': taskBookText({ kind, outDir, task, requirements }) }
  const { file, data } = skeletonContent(kind, questions)
  files[file] = skeletonText(data)
  Object.assign(files, extraFiles)
  writeHandoffFiles(outDir, files)
  return { dir: outDir, files: Object.keys(files) }
}

/** 骨架里不属于该类型的键（单一判据：--check 与 record --elements 共用，禁止各写一份） */
export function unknownSkeletonKeys(data, kind) {
  const want = new Set(skeletonKeys(kind))
  return Object.keys(data ?? {}).filter((k) => !want.has(k))
}

/** 要素值类型判据（单一来源）：hasNumbers / lookupHit 是布尔，其余可写要素是字符串；null 视为未填 */
export function elementTypeErrors(data) {
  const errors = []
  for (const k of ELEMENT_KEYS) {
    if (data?.[k] === undefined || data[k] === null) continue
    if (BOOL_KEYS.has(k) ? typeof data[k] !== 'boolean' : typeof data[k] !== 'string') {
      errors.push(`${k} 类型必须是${BOOL_KEYS.has(k) ? '布尔' : '字符串'}`)
    }
  }
  return errors
}

/** 预检：返回错误列表，空数组即通过。入口负责把错误转成 exit 2。 */
export function checkSkeleton(kind, data) {
  const errors = []
  if (kind === 'understanding') {
    const extra = Object.keys(data ?? {}).filter((k) => k !== 'runs')
    if (extra.length) errors.push(`未知键：${extra.join('、')}`)
    if (!Array.isArray(data?.runs) || data.runs.length === 0) errors.push('runs 必须是非空数组')
    for (const [i, r] of (data?.runs ?? []).entries()) {
      const bad = Object.keys(r ?? {}).filter((k) => !['question', 'answer', 'confidence'].includes(k))
      if (bad.length) errors.push(`runs[${i}] 未知键：${bad.join('、')}`)
      if (typeof r?.question !== 'string' || !r.question) errors.push(`runs[${i}].question 必填`)
      if (!Array.isArray(r?.answer) || r.answer.length === 0 || r.answer.some((x) => typeof x !== 'string' || !x.trim())) {
        errors.push(`runs[${i}].answer 必须是非空字符串数组`)
      }
    }
    return errors
  }
  const want = new Set(skeletonKeys(kind))
  const extra = unknownSkeletonKeys(data, kind)
  if (extra.length) errors.push(`未知键：${extra.join('、')}`)
  const missing = [...want].filter((k) => k !== '_hint' && !(k in (data ?? {})))
  if (missing.length) errors.push(`缺键：${missing.join('、')}`)
  const nulls = Object.entries(data ?? {}).filter(([k, v]) => v === null && k !== '_hint').map(([k]) => k)
  if (nulls.length) errors.push(`未填：${nulls.join('、')}`)
  if (kind === 'replay') {
    for (const id of OBLIGATIONS) {
      const it = data?.[id]
      if (it && !SELF_STATUS.includes(it.status)) errors.push(`${id}.status 只能是 ${SELF_STATUS.join(' / ')}`)
      if (it && it.status === 'satisfied' && (typeof it.where !== 'string' || !it.where.trim())) errors.push(`${id}.where 必填`)
      if (it && it.status === 'na' && (typeof it.why !== 'string' || !it.why.trim())) errors.push(`${id}.why 必填`)
    }
  } else if (kind === 'exec' || kind === 'stability') {
    if (data?.formatSpecSha !== formatSpecSha()) errors.push('format-spec-sha 与当前格式规范不一致（字段名 formatSpecSha）')
    errors.push(...elementTypeErrors(data))
  }
  return errors
}
