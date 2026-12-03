// 题库校验测试（spec §3.2 / plan S3+S5）：基础段五码 + 完整段四码
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { TYPES, checkQuestions, matrixIndex } from '../question-check.ts'
import type { ValueBase } from '../../../shared/operators.ts'

// ── 类型面：只描述题库 / 矩阵 / 校验产物的形状（数据来自 JSON），造数与断言一字不动 ──
/** 答案键签署：签署人 / 出题人 / 签署日 / 效度四项 */
type KeySignature = {
  signer: string
  author: string
  signedAt: string
  validity: Record<string, boolean>
}

/** 事实分支：执行记录引用（本文件只读 runRef） */
type FactView = {
  id?: string
  runRef?: string
  value?: string
  command?: string
}

/** 单题：本文件按需改 id / type / dependsOn / options / answer / facts / keySignature */
type QuestionCase = {
  id: string
  type: string
  dependsOn?: string[]
  options: Record<string, string>
  answer: string[]
  covers?: string[]
  facts?: FactView[]
  keySignature?: KeySignature
  prompt?: ValueBase
}

/** 矩阵行（叶子 / 域 → 题号） */
type MatrixRow = {
  leafId: string
  domain: string
  questionIds: string[]
  domainQuestionIds?: string[]
  covered?: boolean
}

/** 覆盖率矩阵 */
type Matrix = {
  rows: MatrixRow[]
  unassigned?: string[]
}

/** 题库文件 */
type Questions = {
  cases: QuestionCase[]
}

/** 校验产物：题号已知处写题号，未知处写占位串 */
interface CheckError {
  code: string
  questionId?: string
  message: string
}

/** 校验结论 */
interface CheckResult {
  ok: boolean
  errors: CheckError[]
}

/** 事实记录：runRef → 记录 */
type FactRuns = Record<string, { actual: string }>

/** 校验选项（与 `checkQuestions` 同形） */
interface RunOptions {
  allowIncomplete?: boolean
  factRuns?: FactRuns
}

const HERE = dirname(fileURLToPath(import.meta.url))
const UNDERSTANDING = resolve(HERE, '../../../../../../data/docgen/models/rules/jsons/evidence-before-conclusion/understanding')
const load = (): { questions: Questions; matrix: Matrix } => ({
  questions: JSON.parse(readFileSync(join(UNDERSTANDING, 'questions.json'), 'utf8')),
  matrix: JSON.parse(readFileSync(join(UNDERSTANDING, 'matrix.json'), 'utf8')),
})

/** 真实事实记录：runRef → 记录 */
const factRuns = () => {
  const runs: FactRuns = {}
  for (const c of load().questions.cases) {
    for (const f of c.facts ?? []) {
      const p = join(UNDERSTANDING, f.runRef!)
      if (existsSync(p)) runs[f.runRef!] = JSON.parse(readFileSync(p, 'utf8'))
    }
  }
  return runs
}

/** 测试基线：把答案键签好，避免未签署错误淹没被测错误 */
const signAll = (questions: Questions) => {
  for (const c of questions.cases) {
    c.keySignature = {
      author: 'senior-sdet',
      signer: 'user',
      signedAt: '2026-11-16',
      validity: { sourceQuote: true, counterexampleFlip: true, allowedRebuttal: true, humanSample: true },
    }
  }
}

/** 复制真实题库后做单点破坏，返回 check 结果 */
function checkWith(mutate: (questions: Questions, matrix: Matrix) => void, opts: RunOptions = {}) {
  const { questions, matrix } = load()
  signAll(questions)
  mutate(questions, matrix)
  return checkQuestions(questions, matrix, { factRuns: factRuns(), ...opts })
}

const codes = (result: CheckResult) => result.errors.map((e) => e.code)
const caseOf = (questions: Questions, id: string) => questions.cases.find((c) => c.id === id)!

test('真实题库（已签署）通过完整校验，且 matrix 与 dependsOn 一致', () => {
  const { questions, matrix } = load()
  signAll(questions)
  const result = checkQuestions(questions, matrix, { factRuns: factRuns() })
  assert.deepEqual(result.errors, [])
  assert.equal(result.ok, true)
  const domains = matrixIndex(matrix)
  for (const c of questions.cases) for (const d of c.dependsOn!) assert.ok(domains.get(d)?.has(c.id), `${c.id} 未挂到 ${d}`)
})

test('E_KEY_SIGN：未签署 / 自签 / 效度四项缺一（用合成题断言，不依赖题库签署状态）', () => {
  const missing = checkWith((q) => { delete caseOf(q, 'C01').keySignature })
  assert.ok(missing.errors.some((e) => e.code === 'E_KEY_SIGN' && e.questionId === 'C01' && e.message.includes('缺 keySignature')))
  const unsigned = checkWith((q) => { caseOf(q, 'C01').keySignature!.signer = '' })
  assert.ok(unsigned.errors.some((e) => e.code === 'E_KEY_SIGN' && e.message.includes('未签署')))
  assert.equal(unsigned.errors.filter((e) => e.code === 'E_KEY_SIGN').length, 1)
  const selfSigned = checkWith((q) => { const c = caseOf(q, 'C01'); c.keySignature!.signer = c.keySignature!.author })
  assert.ok(selfSigned.errors.some((e) => e.code === 'E_KEY_SIGN' && e.message.includes('自签')))
  const missingValidity = checkWith((q) => { caseOf(q, 'C01').keySignature!.validity.humanSample = false })
  assert.ok(missingValidity.errors.some((e) => e.code === 'E_KEY_SIGN' && e.message.includes('humanSample')))
})

test('真实题库：签署段之外无错误（签署前后都成立）', () => {
  const { questions, matrix } = load()
  const result = checkQuestions(questions, matrix, { factRuns: factRuns() })
  assert.deepEqual(result.errors.filter((e) => e.code !== 'E_KEY_SIGN'), [], '除签署外的完整段必须干净')
})

test('E_REQUIRED：六必填字段缺失', () => {
  const result = checkWith((q) => { delete caseOf(q, 'C01').dependsOn })
  assert.ok(codes(result).includes('E_REQUIRED'))
  assert.ok(result.errors.some((e) => e.questionId === 'C01' && e.message.includes('dependsOn')))
})

test('E_TYPE：未知题型', () => {
  const result = checkWith((q) => { caseOf(q, 'C01').type = 'essay' })
  assert.ok(codes(result).includes('E_TYPE'))
  assert.deepEqual(TYPES.length, 6)
})

test('E_DEPENDS：空、越域、matrix 陈旧三种分支', () => {
  assert.ok(codes(checkWith((q) => { caseOf(q, 'C01').dependsOn = [] })).includes('E_DEPENDS'))
  assert.ok(codes(checkWith((q) => { caseOf(q, 'C01').dependsOn = ['D-不存在'] })).includes('E_DEPENDS'))
  assert.ok(codes(checkWith((q) => { caseOf(q, 'C01').dependsOn = ['R1'] })).includes('E_DEPENDS'), 'matrix 无 R1 叶子')
  const stale = checkWith((q, m) => {
    for (const row of m.rows) {
      row.questionIds = row.questionIds.filter((id) => id !== 'C01')
      if (row.domainQuestionIds) row.domainQuestionIds = row.domainQuestionIds.filter((id) => id !== 'C01')
    }
  })
  assert.ok(codes(stale).includes('E_DEPENDS'), 'matrix 与 dependsOn 不一致')
})

test('E_OPTIONS：多选型缺语义项 / trigger 键非编号 / attribution 非行号 / answer 越界', () => {
  assert.ok(codes(checkWith((q) => { delete caseOf(q, 'C01').options.G })).includes('E_OPTIONS'), '缺「不适用」')
  assert.ok(codes(checkWith((q) => { const c = caseOf(q, 'C01'); c.options = { A: '义务1', B: '义务2', C: '义务3', D: '义务4', E: '义务5' } })).includes('E_OPTIONS'), '缺 7 项')
  assert.ok(codes(checkWith((q) => { caseOf(q, 'C11').options = { A: '第1句', B: '第2句' } })).includes('E_OPTIONS'), 'trigger 键须数字')
  assert.ok(codes(checkWith((q) => { caseOf(q, 'C12').options['1'] = '触发句' })).includes('E_OPTIONS'), 'attribution 须行编号')
  assert.ok(codes(checkWith((q) => { caseOf(q, 'C01').answer = ['Z'] })).includes('E_OPTIONS'), 'answer 越界')
})

test('E_PROMPT_LEAK：答题输入混入答案键字段', () => {
  const result = checkWith((q) => { caseOf(q, 'C07').prompt = { question: '上面这句结论缺哪些义务？', answer: ['A', 'C'] } })
  assert.ok(codes(result).includes('E_PROMPT_LEAK'))
  const ok = checkWith((q) => { caseOf(q, 'C07').prompt = { question: '上面这句结论缺哪些义务？' } })
  assert.ok(!codes(ok).includes('E_PROMPT_LEAK'))
})

test('E_FACT_SOURCE / E_FACT_MISMATCH：事实分支须有执行记录且 actual 一致', () => {
  assert.ok(codes(checkWith(() => {}, { factRuns: {} })).includes('E_FACT_SOURCE'), '缺执行记录')
  assert.ok(codes(checkWith(() => {}, { factRuns: { 'runs/fact-c06.json': { actual: '12' } } })).includes('E_FACT_MISMATCH'), 'actual 与 value 不一致')
  assert.ok(codes(checkWith((q) => { caseOf(q, 'C06').facts = [{ id: 'c06', value: '1', command: 'x' }] })).includes('E_FACT_SOURCE'), '缺 runRef')
})

test('E_COVERAGE：matrix 引用不存在题号 / 未覆盖叶子；allow-incomplete 跳过覆盖率', () => {
  assert.ok(
    codes(checkWith((q, m) => { m.rows[0].questionIds = ['C99'] })).includes('E_COVERAGE'),
    'matrix 题号不存在',
  )
  const { questions, matrix } = load()
  signAll(questions)
  matrix.unassigned = ['L-X']
  assert.ok(checkQuestions(questions, matrix, { factRuns: factRuns() }).errors.some((e) => e.code === 'E_COVERAGE'), '未覆盖叶子应判红')
  assert.ok(!checkQuestions(questions, matrix, { allowIncomplete: true, factRuns: factRuns() }).errors.some((e) => e.code === 'E_COVERAGE'), '迁移期跳过覆盖率')
})
