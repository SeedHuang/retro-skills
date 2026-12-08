// check-trigger-kind 的判据单测：只测纯函数（18 席真数据由总门禁的 spawn 覆盖）
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { uniqKinds, judgeKinds, formatKinds } from '../check-trigger-kind.ts'

test('uniqKinds：同席去重保序；无触发 → 空数组', () => {
  assert.deepEqual(uniqKinds([{ kind: 'need' }, { kind: 'need' }, { kind: 'moment' }]), ['need', 'moment'])
  assert.deepEqual(uniqKinds(undefined), [])
  assert.deepEqual(uniqKinds([]), [])
})

test('judgeKinds：四值内且议会席 → 合法（null）', () => {
  for (const k of ['dispatch', 'occasion', 'moment', 'need']) assert.equal(judgeKinds('reviewer-qa', [k], false), null)
})

test('judgeKinds：kind 不唯一 → 判红，kind 用 + 连起来', () => {
  assert.deepEqual(judgeKinds('reviewer-ai', ['need', 'moment'], false), { kind: 'need+moment', why: '同席触发 kind 不唯一' })
})

test('judgeKinds：无触发（空数组）→ 判红，kind 记 (missing)', () => {
  assert.deepEqual(judgeKinds('reviewer-ai', [], false), { kind: '(missing)', why: '同席触发 kind 不唯一' })
})

test('judgeKinds：不在四值内 → 判红', () => {
  assert.deepEqual(judgeKinds('reviewer-ai', ['bogus'], false), { kind: 'bogus', why: '不在四值内' })
})

test('judgeKinds：非议会席只许 need（负例：dispatch 判红）', () => {
  assert.equal(judgeKinds('evidence-reader', ['need'], true), null)
  assert.deepEqual(judgeKinds('evidence-reader', ['dispatch'], true), { kind: 'dispatch', why: '非议会席只许 need' })
})

test('formatKinds：固定四值顺序，零值也列出', () => {
  assert.equal(formatKinds({ dispatch: 12, occasion: 1, moment: 1, need: 4 }), '{dispatch:12,occasion:1,moment:1,need:4}')
  assert.equal(formatKinds({ dispatch: 0, occasion: 0, moment: 0, need: 0 }), '{dispatch:0,occasion:0,moment:0,need:0}')
})
