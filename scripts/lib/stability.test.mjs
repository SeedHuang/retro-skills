// 稳定性比较器测试（spec 2026-11-25-rule-eval-handoff-contract TC-STAB-04/05/06/13）
import test from 'node:test'
import assert from 'node:assert/strict'
import { COMPARATOR_VERSION, MATERIAL_FIELDS, compareMaterialFields } from './stability.mjs'

const base = { hasNumbers: true, numbersCommand: 'a', claimSubject: '规则文件数', claimValue: '3', lookupHit: false }

test('TC-STAB-04：只有命令写法不同 → 无 diff', () => {
  const out = compareMaterialFields(base, { ...base, numbersCommand: 'b' })
  assert.deepEqual(out.diffs, [])
  assert.deepEqual(out.fields, MATERIAL_FIELDS)
})

test('TC-STAB-05：材料字段不同 → 命中字段', () => {
  const out = compareMaterialFields(base, { ...base, claimValue: '4' })
  assert.equal(out.diffs.length, 1)
  assert.equal(out.diffs[0].field, 'claimValue')
  assert.equal(out.diffs[0].left, '3')
  assert.equal(out.diffs[0].right, '4')
})

test('TC-STAB-06/13：口径常量稳定；两侧都缺相等、单侧缺记 diff', () => {
  assert.deepEqual(MATERIAL_FIELDS, ['hasNumbers', 'claimSubject', 'claimValue', 'lookupHit'])
  assert.equal(COMPARATOR_VERSION, 'stability-material-v1')
  assert.deepEqual(compareMaterialFields({}, {}).diffs, [])
  assert.deepEqual(compareMaterialFields({ lookupHit: true }, {}).diffs, [{ field: 'lookupHit', left: true, right: undefined }])
  assert.deepEqual(compareMaterialFields({ lookupHit: true }, {}, ['lookupHit']).diffs, [{ field: 'lookupHit', left: true, right: undefined }])
})
