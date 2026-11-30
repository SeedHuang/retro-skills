import test from 'node:test'
import assert from 'node:assert/strict'
import { migrateDescription, splitTemplate } from './m6-agent-fields.mjs'

test('template 拆成 parts', () => {
  assert.deepEqual(migrateDescription('当议会评审需要{triggers}'), {
    parts: ['当议会评审需要', { slot: 'triggers' }],
    joiner: '',
  })
})

test('多槽位按原文位置拆', () => {
  assert.deepEqual(splitTemplate('{timing}由{schedule}调度做{action}'), [
    { slot: 'timing' },
    '由',
    { slot: 'schedule' },
    '调度做',
    { slot: 'action' },
  ])
})
