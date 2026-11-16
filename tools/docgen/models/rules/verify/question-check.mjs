// 题库基础校验（spec §3.2 / plan S3）：E_REQUIRED / E_TYPE / E_DEPENDS / E_OPTIONS / E_PROMPT_LEAK
// 完整段（签署 / 事实 / 覆盖）在 S5 接入；本模块只读数据，不写盘。
import { DOMAINS } from './predicates.mjs'

export const TYPES = ['missing-multi', 'assertion', 'repair-multi', 'exemption', 'trigger', 'attribution']
export const REQUIRED_FIELDS = ['type', 'dependsOn', 'interpretation', 'question', 'options', 'answer']

/** 多选型需要覆盖 7 个语义项：义务1–5 + 都不缺/断言完全正确 + 不适用 */
const MULTI_TYPES = new Set(['missing-multi', 'repair-multi', 'exemption'])
const NOTHING_MISSING = { assertion: '断言完全正确', default: '都不缺' }

/** 答题输入只允许这些字段；答案键类字段出现即泄漏 */
const PROMPT_PARTS = ['prompt', 'question', 'conclusion', 'sentences', 'claim', 'options', 'options_override']
const ANSWER_ONLY = ['answer', 'rationale', 'criterion', 'wrong_marks', 'verdict']

const error = (code, questionId, message) => ({ code, questionId, message: message === undefined ? code : message })

/** 选项值里出现的义务编号（标签不参与判定，只看语义文本） */
function obligationsOf(options) {
  const found = new Set()
  for (const value of Object.values(options)) {
    for (const m of String(value).matchAll(/义务\s*([1-5])/g)) found.add(Number(m[1]))
  }
  return found
}

const hasLabel = (options, text) => Object.values(options).some((v) => String(v).includes(text))
const keysAreNumeric = (options) => Object.keys(options).length > 0 && Object.keys(options).every((k) => /^\d+$/.test(k))
const answerInOptions = (c) => Array.isArray(c.answer) && c.answer.every((a) => Object.prototype.hasOwnProperty.call(c.options ?? {}, a))

function checkOptions(c, errors) {
  const id = c.id
  if (!c.options || typeof c.options !== 'object' || Object.keys(c.options).length === 0) {
    errors.push(error('E_OPTIONS', id, 'options 为空'))
    return
  }
  if (c.type === 'trigger') {
    if (!keysAreNumeric(c.options)) errors.push(error('E_OPTIONS', id, 'trigger 选项键须为句子编号'))
  } else if (c.type === 'attribution') {
    if (!keysAreNumeric(c.options)) errors.push(error('E_OPTIONS', id, 'attribution 选项键须为行编号'))
    for (const value of Object.values(c.options)) {
      if (!/第\s*\d+(\s*[–-]\s*\d+)?\s*行|:\d+/.test(String(value))) {
        errors.push(error('E_OPTIONS', id, `attribution 选项不是行编号：${value}`))
        break
      }
    }
  } else if (MULTI_TYPES.has(c.type) || c.type === 'assertion') {
    const got = obligationsOf(c.options)
    const missing = [1, 2, 3, 4, 5].filter((n) => !got.has(n))
    if (missing.length) errors.push(error('E_OPTIONS', id, `选项缺义务语义：${missing.join('、')}`))
    const nothing = NOTHING_MISSING[c.type] ?? NOTHING_MISSING.default
    if (!hasLabel(c.options, nothing)) errors.push(error('E_OPTIONS', id, `选项缺「${nothing}」`))
    if (!hasLabel(c.options, '不适用')) errors.push(error('E_OPTIONS', id, '选项缺「不适用」'))
  }
  if (!answerInOptions(c)) errors.push(error('E_OPTIONS', id, 'answer 引用了不存在的选项'))
}

function checkDepends(c, domains, matrixDomains, errors) {
  const id = c.id
  const deps = c.dependsOn
  if (!Array.isArray(deps) || deps.length === 0) {
    errors.push(error('E_DEPENDS', id, 'dependsOn 为空'))
    return
  }
  for (const d of deps) {
    if (!DOMAINS.includes(d)) {
      errors.push(error('E_DEPENDS', id, `dependsOn 越出 PRD §5 取值域：${d}`))
      continue
    }
    if (!matrixDomains.has(d)) {
      errors.push(error('E_DEPENDS', id, `matrix 无该域的叶子：${d}`))
      continue
    }
    if (!domains.get(d)?.has(id)) {
      errors.push(error('E_DEPENDS', id, `matrix 与 dependsOn 不一致（需重跑 matrix）：${d}`))
    }
  }
}

function checkPromptLeak(c, errors) {
  const parts = {}
  for (const key of PROMPT_PARTS) if (c[key] !== undefined) parts[key] = c[key]
  const text = JSON.stringify(parts)
  const leaked = ANSWER_ONLY.filter((k) => new RegExp(`"${k}"\\s*:`).test(text))
  if (leaked.length) errors.push(error('E_PROMPT_LEAK', c.id, `答题输入含答案键字段：${leaked.join('、')}`))
}

/** 汇总 matrix 的域 → 题号索引 */
export function matrixIndex(matrix) {
  const domains = new Map()
  for (const row of matrix?.rows ?? []) {
    if (!domains.has(row.domain)) domains.set(row.domain, new Set())
    for (const qid of row.questionIds ?? []) domains.get(row.domain).add(qid)
  }
  return domains
}

/**
 * 校验题库基础段。
 * @param {{ cases: object[] }} questions
 * @param {{ rows: object[] }} matrix
 * @returns {{ ok: boolean, errors: {code: string, questionId: string, message: string}[] }}
 */
export function checkQuestions(questions, matrix) {
  const errors = []
  const domains = matrixIndex(matrix)
  const matrixDomains = new Set(domains.keys())
  for (const c of questions.cases ?? []) {
    const id = c.id ?? '(无 id)'
    for (const field of REQUIRED_FIELDS) {
      if (c[field] === undefined || c[field] === null || c[field] === '') {
        errors.push(error('E_REQUIRED', id, `缺必填字段：${field}`))
      }
    }
    if (c.type !== undefined && !TYPES.includes(c.type)) errors.push(error('E_TYPE', id, `未知题型：${c.type}`))
    if (c.options !== undefined) checkOptions(c, errors)
    if (c.dependsOn !== undefined) checkDepends(c, domains, matrixDomains, errors)
    checkPromptLeak(c, errors)
  }
  return { ok: errors.length === 0, errors }
}
