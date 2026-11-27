// ⑪ 段判定测试：软门只豁免 E_KEY_SIGN，其它错误照常判红；硬门全量判红
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { judgeRuleQuestionsGate } from './rule-questions-gate.mjs'

const SIGN = 'E_KEY_SIGN C01: 未签署（signer 为空）\nE_KEY_SIGN C01: 效度四项缺：sourceQuote'
const gate = (over = {}) => judgeRuleQuestionsGate({ status: 1, summary: 'check 失败：2 个错误', ...over })

test('exit 0：不判红', () => {
  const v = judgeRuleQuestionsGate({ status: 0, summary: 'check ok：12 题' })
  assert.equal(v.failed, false)
  assert.match(v.line, /check ok：12 题/)
})

test('仅 E_KEY_SIGN：软门放过，输出提示切换开关', () => {
  const v = gate({ stderr: SIGN })
  assert.equal(v.failed, false)
  assert.match(v.line, /软门/)
  assert.match(v.line, /RULE_QUESTIONS_HARD_GATE=1/)
})

test('E_COVERAGE / E_GATE 等非签署错误：即使软门也判红', () => {
  assert.equal(gate({ stderr: 'E_COVERAGE (覆盖率): 未覆盖叶子：L-WHEN' }).failed, true)
  assert.equal(gate({ stderr: `${SIGN}\nE_GATE C02: 引用未决词却标 pass：支撑` }).failed, true, '混合错误不得整体豁免')
  assert.equal(gate({ stderr: 'InvalidInput: 缺 questions.json' }).failed, true, '无法校验按失败处理')
})

test('硬门开关：仅 E_KEY_SIGN 也判红', () => {
  const v = gate({ stderr: SIGN, hard: true })
  assert.equal(v.failed, true)
  assert.match(v.line, /E_KEY_SIGN/)
})

test('进程启动失败：判红', () => {
  assert.equal(judgeRuleQuestionsGate({ status: null, spawnError: new Error('ENOENT') }).failed, true)
})
