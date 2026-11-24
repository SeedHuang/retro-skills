import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { acquireSlot, releaseSlot, readSlots } from './slots.mjs'

const exec = () => mkdtempSync(join(tmpdir(), 'slots-'))

test('第 5 个占槽被拒，峰值停在 4', () => {
  const dir = exec()
  try {
    for (const s of ['S1', 'S2', 'S3', 'S4']) acquireSlot(dir, { modelId: 'm1', kind: 'exec', sessionId: s })
    assert.throws(() => acquireSlot(dir, { modelId: 'm1', kind: 'exec', sessionId: 'S5' }), /SLOTS_FULL/)
    const st = readSlots(dir)
    assert.equal(st.limit, 4)
    assert.equal(st.active.length, 4)
    assert.equal(st.peak, 4)
    assert.equal(st.events.filter((e) => e.action === 'reject').length, 1)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('未 release 同 session 再占 → SESSION_ACTIVE；release 后可再占', () => {
  const dir = exec()
  try {
    acquireSlot(dir, { modelId: 'm1', kind: 'exec', sessionId: 'S1' })
    assert.throws(() => acquireSlot(dir, { modelId: 'm1', kind: 'exec', sessionId: 'S1' }), /SESSION_ACTIVE/)
    releaseSlot(dir, { modelId: 'm1', kind: 'exec', sessionId: 'S1', outcome: 'ok' })
    acquireSlot(dir, { modelId: 'm1', kind: 'exec', sessionId: 'S1' })
    assert.equal(readSlots(dir).active.length, 1)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})
