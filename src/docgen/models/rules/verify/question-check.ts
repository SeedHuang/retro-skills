// 题库基础校验（spec §3.2 / plan S3）：E_REQUIRED / E_TYPE / E_DEPENDS / E_OPTIONS / E_PROMPT_LEAK
// 完整段（签署 / 事实 / 覆盖）在 S5 接入；本模块只读数据，不写盘。
import { DOMAINS } from './predicates.ts'
import type { ValueBase } from '../../shared/operators.ts'

export const TYPES = ['missing-multi', 'assertion', 'repair-multi', 'exemption', 'trigger', 'attribution']
export const REQUIRED_FIELDS = ['type', 'dependsOn', 'interpretation', 'question', 'options', 'answer'] as const

/** 多选型需要覆盖 7 个语义项：义务1–5 + 都不缺/断言完全正确 + 不适用 */
const MULTI_TYPES = new Set(['missing-multi', 'repair-multi', 'exemption'])
const NOTHING_MISSING: Record<string, string> = { assertion: '断言完全正确', default: '都不缺' }

/** 答题输入只允许这些字段；答案键类字段出现即泄漏 */
const PROMPT_PARTS = ['prompt', 'question', 'conclusion', 'sentences', 'claim', 'options', 'options_override'] as const
const ANSWER_ONLY = ['answer', 'rationale', 'criterion', 'wrong_marks', 'verdict']

// ── 类型面：只描述题库 / 矩阵的形状（数据来自 JSON），判据与文案一字不动 ──
/** 校验产物：题号已知处写题号，未知处写占位串 */
interface QuestionError { code: string; questionId: string | undefined; message: string }
/** 事实分支：command + 执行记录引用 + 期望值 */
interface FactBranch { command?: string; runRef?: string; value?: string | number | boolean | null }
/** 答案键签署：签署人 / 出题人 / 效度四项 */
interface KeySignature { signer?: string; author?: string; validity?: Record<string, boolean> }
/**
 * 单题的最小面：本模块只读这些键。
 * 答题输入面按 `PROMPT_PARTS` 逐键具名（泄漏检查只按名单取用）；值形态不限，只做序列化比对。
 */
interface QuestionCase {
  id?: string
  type?: string
  dependsOn?: string[]
  options?: Record<string, string>
  answer?: string[]
  covers?: string[]
  facts?: FactBranch[]
  keySignature?: KeySignature
  interpretation?: ValueBase
  prompt?: ValueBase
  question?: ValueBase
  conclusion?: ValueBase
  sentences?: ValueBase
  claim?: ValueBase
  options_override?: ValueBase
}
/** 覆盖率矩阵：行（叶子 → 题号、域 → 题号）与未覆盖叶子 */
interface MatrixRow { leafId: string; domain: string; questionIds?: string[]; domainQuestionIds?: string[]; covered?: boolean }
interface Matrix { rows?: MatrixRow[]; unassigned?: string[] }
/** 题库文件 */
interface Questions { cases?: QuestionCase[] }
/** 校验选项：迁移期跳过覆盖率硬门 + 事实记录（runRef → 记录）+ 义务数 */
interface CheckOptions {
  allowIncomplete?: boolean
  factRuns?: Record<string, { actual: string }>
  obligationCount?: number
}

const error = (code: string, questionId: string | undefined, message?: string): QuestionError => ({ code, questionId, message: message === undefined ? code : message })

/** 选项值里出现的义务编号（标签不参与判定，只看语义文本；上限由规则模型义务数给出） */
function obligationsOf(options: Record<string, string>, obligationCount: number): Set<number> {
  const found = new Set<number>()
  for (const value of Object.values(options)) {
    for (const m of String(value).matchAll(/义务\s*(\d+)/g)) {
      const n = Number(m[1])
      if (n >= 1 && n <= obligationCount) found.add(n)
    }
  }
  return found
}

const hasLabel = (options: Record<string, string>, text: string): boolean => Object.values(options).some((v) => String(v).includes(text))
const keysAreNumeric = (options: Record<string, string>): boolean => Object.keys(options).length > 0 && Object.keys(options).every((k) => /^\d+$/.test(k))
const answerInOptions = (c: QuestionCase): boolean => Array.isArray(c.answer) && c.answer.every((a) => Object.prototype.hasOwnProperty.call(c.options ?? {}, a))

const VALIDITY = ['sourceQuote', 'counterexampleFlip', 'allowedRebuttal', 'humanSample']

/** 答案键与题分离：签署人非空且不等于出题人，效度四项全 true（spec §4.3） */
function checkKeySignature(c: QuestionCase, errors: QuestionError[]): void {
  const id = c.id
  const ks = c.keySignature
  if (!ks) {
    errors.push(error('E_KEY_SIGN', id, '缺 keySignature'))
    return
  }
  if (!ks.signer) errors.push(error('E_KEY_SIGN', id, '未签署（signer 为空）'))
  else if (ks.signer === ks.author) errors.push(error('E_KEY_SIGN', id, '自签（signer == author）'))
  const missing = VALIDITY.filter((k) => ks.validity?.[k] !== true)
  if (missing.length) errors.push(error('E_KEY_SIGN', id, `效度四项缺：${missing.join('、')}`))
}

/** 事实分支须有 command + 可读的执行记录，且 actual 与 value 一致（spec §3.2） */
function checkFacts(c: QuestionCase, factRuns: Record<string, { actual: string }>, errors: QuestionError[]): void {
  const id = c.id
  for (const fact of c.facts ?? []) {
    if (!fact.command || !fact.runRef) {
      errors.push(error('E_FACT_SOURCE', id, '事实分支缺 command 或 runRef'))
      continue
    }
    const run = factRuns[fact.runRef]
    if (!run) {
      errors.push(error('E_FACT_SOURCE', id, `执行记录不存在：${fact.runRef}`))
      continue
    }
    if (String(fact.value) !== String(run.actual)) {
      errors.push(error('E_FACT_MISMATCH', id, `期望 ${fact.value}，记录实际 ${run.actual}（${fact.runRef}）`))
    }
  }
}

/** 覆盖率硬门（S8 才启用；--allow-incomplete 时跳过） */
function checkCoverage(questions: Questions, matrix: Matrix, errors: QuestionError[]): void {
  const ids = new Set((questions.cases ?? []).map((c) => c.id))
  for (const row of matrix.rows ?? []) {
    for (const qid of row.questionIds ?? []) {
      if (!ids.has(qid)) errors.push(error('E_COVERAGE', qid, `matrix 引用了不存在的题号（叶子 ${row.leafId}）`))
    }
  }
  const unassigned = matrix.unassigned ?? (matrix.rows ?? []).filter((r) => !r.covered).map((r) => r.leafId)
  if (unassigned.length) errors.push(error('E_COVERAGE', '(覆盖率)', `未覆盖叶子：${unassigned.join('、')}`))
}

function checkOptions(c: QuestionCase, errors: QuestionError[], obligationCount: number): void {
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
  } else if (MULTI_TYPES.has(c.type as string) || c.type === 'assertion') {
    const got = obligationsOf(c.options, obligationCount)
    const missing = Array.from({ length: obligationCount }, (_, i) => i + 1).filter((n) => !got.has(n))
    if (missing.length) errors.push(error('E_OPTIONS', id, `选项缺义务语义：${missing.join('、')}`))
    const nothing = NOTHING_MISSING[c.type as string] ?? NOTHING_MISSING.default
    if (!hasLabel(c.options, nothing)) errors.push(error('E_OPTIONS', id, `选项缺「${nothing}」`))
    if (!hasLabel(c.options, '不适用')) errors.push(error('E_OPTIONS', id, '选项缺「不适用」'))
  }
  if (!answerInOptions(c)) errors.push(error('E_OPTIONS', id, 'answer 引用了不存在的选项'))
}

function checkDepends(c: QuestionCase, domains: Map<string, Set<string>>, matrixDomains: Set<string>, errors: QuestionError[]): void {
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
    if (!domains.get(d)?.has(id as string)) {
      errors.push(error('E_DEPENDS', id, `matrix 与 dependsOn 不一致（需重跑 matrix）：${d}`))
    }
  }
}

function checkCovers(c: QuestionCase, matrix: Matrix, errors: QuestionError[]): void {
  if (c.covers === undefined) return
  if (!Array.isArray(c.covers)) {
    errors.push(error('E_COVERAGE', c.id, 'covers 必须是数组'))
    return
  }
  const leafIds = new Set((matrix?.rows ?? []).map((r) => r.leafId))
  for (const lid of c.covers) {
    if (typeof lid !== 'string' || !leafIds.has(lid)) errors.push(error('E_COVERAGE', c.id, `covers 引用不存在的叶子：${lid}`))
  }
}

function checkPromptLeak(c: QuestionCase, errors: QuestionError[]): void {
  const parts: Record<string, ValueBase | undefined> = {}
  for (const key of PROMPT_PARTS) if (c[key] !== undefined) parts[key] = c[key]
  const text = JSON.stringify(parts)
  const leaked = ANSWER_ONLY.filter((k) => new RegExp(`"${k}"\\s*:`).test(text))
  if (leaked.length) errors.push(error('E_PROMPT_LEAK', c.id, `答题输入含答案键字段：${leaked.join('、')}`))
}

/** 汇总 matrix 的域 → 题号索引 */
export function matrixIndex(matrix: Matrix): Map<string, Set<string>> {
  const domains = new Map<string, Set<string>>()
  for (const row of matrix?.rows ?? []) {
    if (!domains.has(row.domain)) domains.set(row.domain, new Set<string>())
    for (const qid of row.domainQuestionIds ?? row.questionIds ?? []) domains.get(row.domain)!.add(qid)
  }
  return domains
}

/**
 * 校验题库（基础段 + 完整段）。
 * @param {{ cases: object[] }} questions
 * @param {{ rows: object[], unassigned?: string[] }} matrix
 * @param {{ allowIncomplete?: boolean, factRuns?: Record<string, {actual: string}>, obligationCount?: number }} [opts]
 *   allowIncomplete：迁移期跳过覆盖率硬门（S8 收口后去掉）
 *   factRuns：runRef → 事实记录（由 CLI 读盘注入）
 *   obligationCount：规则模型的义务数（由 CLI 从 index.json 的 assert 数注入）
 * @returns {{ ok: boolean, errors: {code: string, questionId: string, message: string}[] }}
 */
export function checkQuestions(questions: Questions, matrix: Matrix, { allowIncomplete = false, factRuns = {}, obligationCount = 6 }: CheckOptions = {}): { ok: boolean; errors: QuestionError[] } {
  const errors: QuestionError[] = []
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
    if (c.options !== undefined) checkOptions(c, errors, obligationCount)
    if (c.dependsOn !== undefined) checkDepends(c, domains, matrixDomains, errors)
    checkCovers(c, matrix, errors)
    checkPromptLeak(c, errors)
    checkKeySignature(c, errors)
    checkFacts(c, factRuns, errors)
  }
  if (!allowIncomplete) checkCoverage(questions, matrix, errors)
  return { ok: errors.length === 0, errors }
}
