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
