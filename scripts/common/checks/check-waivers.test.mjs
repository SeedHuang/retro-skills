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

// R1 收口：裸码前缀的豁免既不生效，也在登记侧判红（否则一条 `UNKNOWN_NODE` 能吞掉全部同类）
test('裸码前缀豁免不生效 → WAIVER_INVALID_ID', () => {
  const bare = [{ id: 'UNKNOWN_NODE', owner: 'x', reason: 'r', expiresAt: '2999-01-01' }]
  assert.deepEqual(applyWaivers(['UNKNOWN_NODE:seat.description'], bare), ['UNKNOWN_NODE:seat.description'])
  assert.ok(scanWaivers(bare).some((e) => e.startsWith('WAIVER_INVALID_ID:UNKNOWN_NODE')), scanWaivers(bare).join(';'))
})

test('完整 finding 的豁免只吞它自己', () => {
  const w = [{ id: 'UNKNOWN_NODE:seat.description', owner: 'x', reason: 'r', expiresAt: '2999-01-01' }]
  assert.deepEqual(applyWaivers(['UNKNOWN_NODE:seat.description', 'UNKNOWN_NODE:other'], w), ['UNKNOWN_NODE:other'])
})
