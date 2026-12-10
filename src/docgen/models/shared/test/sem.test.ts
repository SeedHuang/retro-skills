// B0（TC-001 / TC-005）：语义类型面三档匹配 + 「成句」定义（C10）。
// TC-011（objectList / choiceList 的 out）随 B1 落地，断言在 operators-list 用例里。
import test from 'node:test'
import assert from 'node:assert/strict'
import { accepts, isSentenceLiteral, semOf } from '../sem.ts'

test('semOf 只读 OPERATORS：集合内算子给 { out }，未声明给 undefined', () => {
  assert.equal(semOf('allOf')?.out, 'judge')
  assert.equal(semOf('not')?.out, 'judge')
  assert.equal(semOf('readingBrief')?.out, 'text')
  assert.equal(semOf('nope-not-an-op'), undefined)
})

test('TC-005 两向：text 收列表、列表位不收 text、未声明不判', () => {
  assert.equal(accepts('text', 'andList'), true)
  assert.equal(accepts('text', 'orList'), true)
  assert.equal(accepts('text', 'refList'), true)
  assert.equal(accepts('text', 'text'), true)
  assert.equal(accepts('andList', 'text'), false)
  assert.equal(accepts('orList', 'andList'), false)
  assert.equal(accepts(undefined, 'judge'), true)
  assert.equal(accepts('judge', 'judge'), true)
})

test('C10 成句定义：含句读或 CJK 字数 > 12 才算整句', () => {
  assert.equal(isSentenceLiteral('本席清单'), false)
  assert.equal(isSentenceLiteral('禁止事项'), false)
  assert.equal(isSentenceLiteral('对 spec 做评审'), false)
  assert.equal(isSentenceLiteral('本轮结论作废，报议会。'), true)
  assert.equal(isSentenceLiteral('一二三四五六七八九十一二三'), true)
})
