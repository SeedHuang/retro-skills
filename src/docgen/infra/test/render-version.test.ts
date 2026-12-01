// spec §5.1：`descriptionOf` 是唯一「以分流为目的」读 schemaVersion 的函数
import test from 'node:test'
import assert from 'node:assert/strict'
import { descriptionOf } from '../render.ts'

test('v1 走 parts，v2 走 walk，未知版本报 UNKNOWN_VERSION', () => {
  assert.equal(descriptionOf({ seat: { description: { parts: ['A'] } } } as never), 'A')
  assert.equal(descriptionOf({ schemaVersion: 2, seat: { description: { layout: 'sentence', children: [] } } } as never), '')
  assert.throws(() => descriptionOf({ schemaVersion: 3 } as never), /UNKNOWN_VERSION:3/)
})

test('双源报 DUAL_SOURCE；只有 node 字段不报', () => {
  assert.throws(() => descriptionOf({ seat: { description: { parts: [], layout: 'sentence' } } } as never), /DUAL_SOURCE/)
  assert.doesNotThrow(() => descriptionOf({ seat: { description: { node: [] } } } as never))
})

test('v2：两个 text 算子出真实文案（不含省略号占位）', () => {
  const shared = {
    vocab: { repeat: { 'per-round': '每轮' }, moment: { end: '结束' } },
    timing: { scenes: { defense: '答辩' } },
    schedules: { speaker: '议长' },
    actions: { 'behavior-check': '行为核实' },
  }
  const model = {
    schemaVersion: 2,
    seat: {
      triggers: [{ id: 'behavior-check', timing: { scene: 'defense', moment: 'end', repeat: 'per-round' }, schedule: 'speaker', action: 'behavior-check' }],
      description: {
        layout: 'sentence',
        children: [
          { op: 'timingPhrase', args: { timing: 'trigger.timing' } },
          { op: 'dispatch', args: { by: 'shared.schedules.speaker', do: 'shared.actions.behavior-check' } },
        ],
      },
    },
  }
  const text = descriptionOf(model as never, shared as never)
  assert.equal(text.includes('…'), false, text)
  assert.equal(text, '每轮答辩结束后由议长调度做行为核实', text)
})
