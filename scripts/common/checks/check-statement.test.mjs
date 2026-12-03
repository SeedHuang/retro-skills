// 陈述通道门单测（spec §6.5）：两轴分离、AST 与正则退路口径一致、incomplete 三种缺法
import test from 'node:test'
import assert from 'node:assert/strict'
import { judgeReadsText, judgeReadsTextRegex, scanStatement, stripNonCode } from './check-statement.mjs'

test('读 text 的四种写法都能抓到；字符串与注释里的不算', () => {
  assert.equal(judgeReadsText('(v, a) => String(a.text ?? "")'), true)
  assert.equal(judgeReadsText("(v, o) => String(o.text ?? '')"), true)
  assert.equal(judgeReadsText("(v, a) => String(a['text'] ?? '')"), true)
  assert.equal(judgeReadsText('(v, a) => { const { text } = a; return text }'), true)
  assert.equal(judgeReadsText('(v, a) => "a.text"'), false)
  assert.equal(judgeReadsText('(v, a) => { /* a.text */ return true }'), false)
})

test('正则退路只抓 a.text；与词法扫描做差集（TC-039 口径）', () => {
  assert.equal(judgeReadsTextRegex('(v, a) => String(a.text ?? "")'), true)
  assert.equal(judgeReadsTextRegex('(v, o) => String(o.text ?? "")'), false)
  assert.equal(stripNonCode('"a.text" + a.text'), '  + a.text')
})

test('主干读数：passthrough 0 / holds 4 / incomplete 0（两轴不互相代入）', () => {
  const r = scanStatement()
  assert.deepEqual(r.passthrough, [])
  // 结构轴只剩余 A 类 3 条 + C 类 1 条；B 类 4 条的 `text` 已在 S2 删除
  assert.deepEqual(r.holds.sort(), ['banStatement', 'globalRuleStatement', 'permissionTier', 'ruleTriggerStatement'])
  assert.equal(r.incomplete.length, 0)
  assert.deepEqual(r.astVsRegex, [])
  assert.equal(r.noExpiry.length, 4)
  assert.equal(r.gate3Excluded.length, 4)
  // 两轴分离：AST 0 与结构 4 不得相等，否则说明判据串了
  assert.notEqual(r.passthrough.length, r.holds.length)
})

test('incomplete 三种缺法（注入夹具）', () => {
  const ops = {
    judgeOne: { kind: 'judge', judge: (v) => true, args: {} },
    textMissing: { kind: 'text', carries: 'logic', judgedBy: [] },
    textTypo: { kind: 'text', carries: 'logic', judgedBy: ['judgeTypo'] },
    textNotJudge: { kind: 'text', carries: 'logic', judgedBy: ['textMissing'] },
    textPaths: { kind: 'text', carries: 'logic', judgedBy: ['trigger:timing', 'never'] },
    textOk: { kind: 'text', carries: 'logic', judgedBy: ['judgeOne'] },
  }
  const r = scanStatement(ops)
  assert.deepEqual(r.incomplete.map((x) => `${x.id}:${x.mode}`).sort(),
    ['textMissing:missing-judgedBy', 'textNotJudge:not-judge', 'textTypo:unknown-judge'])
})
