// 算子扫描面（spec §7.4）：四条路径都要扫，且「出现 op 的路径」必须被覆盖表认领
import test from 'node:test'
import assert from 'node:assert/strict'
import { assertKnownOps, COVERED_PATHS } from '../verify/operators.ts'

test('records[*].shape[*].when 也被扫', () => {
  const f = assertKnownOps({ records: { a: { shape: [{ when: { op: 'ghostOp' } }] } } })
  assert.ok(f.some((x) => x.startsWith('UNKNOWN_OPERATOR:') && x.includes('shape') && x.endsWith(':ghostOp')), f.join(';'))
})

test('覆盖表八行（7 条已扫 + 1 条不要求）：spec §7.4 六项 + records.*.verify + seat.description + sections', () => {
  assert.equal(COVERED_PATHS.length, 8)
  assert.equal(COVERED_PATHS.filter((p) => p.scanned).length, 7)
  assert.deepEqual([...COVERED_PATHS].map((p) => p.path), [
    'checkCriteria.*.observable', 'predicates.*.{slots,guard}', 'outputFormat.checks.*.observable',
    'records.*.shape.*.when', 'records.*.verify', 'seat.description.{parts|children}', 'sections.*',
    'must/never/outputs/forms',
  ])
})

test('records[*].verify 也被扫', () => {
  const f = assertKnownOps({ records: { a: { verify: { op: 'ghostOp' } } } })
  assert.ok(f.some((x) => x.endsWith('records.a.verify:ghostOp')), f.join(';'))
})

test('strictCoverage：出现未登记的 op 路径才报 coverage；rule 侧 when/assert 不误报', () => {
  const clean = assertKnownOps({ checkCriteria: { a: { observable: [{ op: 'eq' }] } } }, { strictCoverage: true })
  assert.equal(clean.some((x) => x.startsWith('UNKNOWN_NODE:coverage:')), false, clean.join(';'))
  const rule = assertKnownOps({ when: { field: 'x', op: 'nonEmpty' }, assert: [{ field: 'y', op: 'eq' }] }, { strictCoverage: true })
  assert.equal(rule.some((x) => x.startsWith('UNKNOWN_NODE:coverage:')), false, rule.join(';'))
  const weird = assertKnownOps({ someNewPath: { op: 'eq' } }, { strictCoverage: true })
  assert.ok(weird.some((x) => x.startsWith('UNKNOWN_NODE:coverage:someNewPath')), weird.join(';'))
})
