// 题库基础校验测试（spec §3.2 / plan S3）：五个错误码 + matrix 一致性
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { TYPES, checkQuestions, matrixIndex } from './question-check.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
const UNDERSTANDING = resolve(HERE, '..', 'jsons', 'evidence-before-conclusion', 'understanding')
const load = () => ({
  questions: JSON.parse(readFileSync(join(UNDERSTANDING, 'questions.json'), 'utf8')),
  matrix: JSON.parse(readFileSync(join(UNDERSTANDING, 'matrix.json'), 'utf8')),
})

/** 复制真实题库后做单点破坏，返回 check 结果 */
function checkWith(mutate) {
  const { questions, matrix } = load()
  mutate(questions, matrix)
  return checkQuestions(questions, matrix)
}

const codes = (result) => result.errors.map((e) => e.code)
const caseOf = (questions, id) => questions.cases.find((c) => c.id === id)

test('真实题库通过基础段，且 matrix 与 dependsOn 一致', () => {
  const { questions, matrix } = load()
  const result = checkQuestions(questions, matrix)
  assert.deepEqual(result.errors, [])
  assert.equal(result.ok, true)
  const domains = matrixIndex(matrix)
  for (const c of questions.cases) for (const d of c.dependsOn) assert.ok(domains.get(d)?.has(c.id), `${c.id} 未挂到 ${d}`)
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
    for (const row of m.rows) row.questionIds = row.questionIds.filter((id) => id !== 'C01')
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
