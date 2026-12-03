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

test('主干读数：passthrough 0 / holds 0 / incomplete 0（S4 后三轴归零）', () => {
  const r = scanStatement()
  assert.deepEqual(r.passthrough, [])
  // 结构轴：A 类 3 条（S4）、B 类 4 条（S2）、C 类 1 条（S3）的 `text` 均已删
  assert.deepEqual(r.holds, [])
  assert.equal(r.incomplete.length, 0)
  assert.deepEqual(r.astVsRegex, [])
  // S-2 到期 / S-3 门 3 排除两条读数随 `statement` 字段在 S4 删除，已退役（不再由本门产出）
  assert.equal('noExpiry' in r, false)
  assert.equal('gate3Excluded' in r, false)
  // 两轴同归零：任一非 0 都说明拆除没做净
  assert.equal(r.passthrough.length, 0)
  assert.equal(r.holds.length, 0)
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
