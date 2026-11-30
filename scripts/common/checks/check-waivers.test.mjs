import test from 'node:test'
import assert from 'node:assert/strict'
import { scanWaivers, applyWaivers } from './check-waivers.mjs'

test('豁免四负一正', () => {
  assert.ok(scanWaivers([{ id: 'w1', owner: 'x', reason: 'r', expiresAt: '2000-01-01' }]).some((e) => e.startsWith('WAIVER_EXPIRED:w1')))
  assert.ok(scanWaivers([{ id: 'w2', reason: 'r', expiresAt: '2999-01-01' }]).some((e) => e.startsWith('WAIVER_INCOMPLETE:w2')))
  assert.ok(scanWaivers([{ id: 'w3', owner: 'x', expiresAt: '2999-01-01' }]).some((e) => e.startsWith('WAIVER_INCOMPLETE:w3')))
  assert.ok(scanWaivers([{ id: 'w4', owner: 'x', reason: 'r' }]).some((e) => e.startsWith('WAIVER_INCOMPLETE:w4')))
  assert.deepEqual(applyWaivers(['UNKNOWN_KEY:a'], [{ id: 'UNKNOWN_KEY:a', owner: 'x', reason: 'r', expiresAt: '2999-01-01' }]), [])
})

// spec §5 边界：豁免过期即红，且不再享有豁免效力（不能靠过期条目把 finding 吞掉）
test('过期豁免不生效：finding 原样留下', () => {
  const expired = [{ id: 'UNKNOWN_KEY:a', owner: 'x', reason: 'r', expiresAt: '2000-01-01' }]
  assert.deepEqual(applyWaivers(['UNKNOWN_KEY:a'], expired), ['UNKNOWN_KEY:a'])
})

test('空清单不误报；未命中的 finding 不被动', () => {
  assert.deepEqual(scanWaivers([]), [])
  const live = [{ id: 'UNKNOWN_KEY:a', owner: 'x', reason: 'r', expiresAt: '2999-01-01' }]
  assert.deepEqual(applyWaivers(['UNKNOWN_KEY:b'], live), ['UNKNOWN_KEY:b'])
})
