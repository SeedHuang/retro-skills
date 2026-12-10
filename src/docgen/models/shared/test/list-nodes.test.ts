// B1（TC-011 / TC-014 / TC-015）：列表身份写进 out；列举只作句框子节点；切片逻辑只剩 1 处。
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { OPERATORS, type OpArg, type RenderCtx } from '../operators.ts'

const fakeCtx = (phrases: string[]) => ({
  resolve: () => phrases.map((text, i) => ({ id: `p${i}`, text })),
  label: (_t: string, k: string) => k,
}) as Partial<RenderCtx> as RenderCtx

const renderOf = (id: string) => {
  const op = OPERATORS[id]
  if (!op || typeof op === 'function') throw new Error(`${id} 不是对象条目`)
  const render = op.render
  if (typeof render !== 'function') throw new Error(`${id} 无 render`)
  return render
}

test('TC-011 out 写进身份：objectList → andList、choiceList → orList', () => {
  assert.equal(OPERATORS.objectList?.out, 'andList')
  assert.equal(OPERATORS.choiceList?.out, 'orList')
})

test('objectList 出「、」列举；choiceList 出「前段顿号 + 末位或」', () => {
  assert.equal(renderOf('objectList')({ path: 'seat.triggers' } as OpArg, fakeCtx(['甲', '乙', '丙'])), '甲、乙、丙')
  assert.equal(renderOf('choiceList')({ path: 'seat.triggers' } as OpArg, fakeCtx(['甲', '乙', '丙'])), '甲、乙或丙')
  assert.equal(renderOf('choiceList')({ path: 'seat.triggers' } as OpArg, fakeCtx(['甲'])), '甲')
})

test('TC-014 occasionBrief 只作句框：整句由它承载，列举来自子节点', () => {
  const ctx = { kids: [{ text: '甲、乙或丙' }] } as Partial<RenderCtx> as RenderCtx
  assert.equal(renderOf('occasionBrief')({} as OpArg, ctx), '当议会评审需要甲、乙或丙')
})

test('TC-015 切片逻辑 1 处：只剩 triggerPhrases', () => {
  const t = readFileSync(join(import.meta.dirname, '../operators.ts'), 'utf8')
  assert.equal(t.match(/slice\(0, -1\)\.join\('、'\)/g)?.length ?? 0, 1)
})
