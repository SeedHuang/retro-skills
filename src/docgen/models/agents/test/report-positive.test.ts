// J1 夹具（spec §8.2）：每条 criterion 的每个 observable 都要被 positive 实算覆盖
import test from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync } from 'node:fs'
import { join } from 'node:path'
import { report } from '../verify/checks.ts'

const MODELS = 'data/docgen/models/agents/jsons'

test('15 席的每条 criterion 正例都能被对应算子判 pass', () => {
  const seats = readdirSync(MODELS, { withFileTypes: true })
    .filter((e) => e.isDirectory() && !e.name.startsWith('_')).map((e) => e.name)
  assert.equal(seats.length, 15)
  for (const seat of seats) {
    const r = report(seat)
    assert.deepEqual(r.noCase, [], `${seat}: ${r.noCase.join(';')}`)
  }
})

test('ReportView 一定有 noCase 位', () => {
  assert.ok(Array.isArray(report('reviewer-qa').noCase))
})
