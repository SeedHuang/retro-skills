// B2 出口（V-12b 六组计数 + S-20 / S-22 / S-23 / S-24）：字段已迁、产物零 diff 由 sha256 清单另判。
import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { REPO } from '../../../../../scripts/common/lib/repo-root.mjs'

const JSONS = join(REPO, 'data/docgen/models/agents/jsons')
const seats = readdirSync(JSONS, { withFileTypes: true })
  .filter((e) => e.isDirectory() && existsSync(join(JSONS, e.name, 'index.json')))
  .map((e) => e.name)
const model = (s: string) => JSON.parse(readFileSync(join(JSONS, s, 'index.json'), 'utf8'))
const shared = () => JSON.parse(readFileSync(join(JSONS, '_shared.json'), 'utf8'))

test('V-12b-1 manner.kind=criteria 恰 14 席', () => {
  assert.equal(seats.filter((s) => model(s).duty?.action?.manner?.kind === 'criteria').length, 14)
})

test('V-12b-2 join 恰 3 席，取值只取 anyOf / list', () => {
  const got = seats.filter((s) => model(s).duty?.action?.join !== undefined)
  assert.equal(got.length, 3)
  for (const s of got) assert.ok(['anyOf', 'list'].includes(model(s).duty.action.join))
})

test('V-12b-3 seat.dimension 11 席且取值 ∈ shared.dimensions；triggers[].perspective 已不存在', () => {
  const dims = new Set(Object.keys(shared().dimensions))
  const got = seats.filter((s) => model(s).seat?.dimension !== undefined)
  assert.equal(got.length, 11)
  for (const s of got) assert.ok(dims.has(model(s).seat.dimension), `${s} ${model(s).seat.dimension}`)
  const leaked = readdirSync(JSONS, { withFileTypes: true })
    .filter((e) => e.isDirectory())
    .map((e) => readFileSync(join(JSONS, e.name, 'index.json'), 'utf8'))
    .filter((t) => t.includes('"perspective"'))
  assert.deepEqual(leaked, [])
})

test('V-12b-4 display 标记：seatPrefix 14 / category 14 / landingLabel 10（席数口径）', () => {
  const has = (k: string) => seats.filter((s) => readFileSync(join(JSONS, s, 'index.json'), 'utf8').includes(`"${k}"`)).length
  assert.equal(has('seatPrefix'), 14)
  assert.equal(has('category'), 14)
  assert.equal(has('landingLabel'), 10)
  for (const s of seats) {
    const d = model(s).display ?? []
    for (const k of ['seatPrefix', 'category', 'landingLabel']) {
      if (readFileSync(join(JSONS, s, 'index.json'), 'utf8').includes(`"${k}"`)) assert.ok(d.includes(k), `${s} 缺 display:${k}`)
    }
  }
})

// B3c 后收紧到目标态（非放宽）：V-19 要求该席 scope 归零，故非空 scope 席集必为空。
test('V-12b-5 scope 非空 0 席（B3c 目标态），空 scope 仍 0 席', () => {
  const got = seats.filter((s) => readFileSync(join(JSONS, s, 'index.json'), 'utf8').includes('"scope"'))
  assert.deepEqual(got, [])
  const empty = readdirSync(JSONS, { withFileTypes: true })
    .filter((e) => e.isDirectory())
    .map((e) => readFileSync(join(JSONS, e.name, 'index.json'), 'utf8'))
    .filter((t) => t.includes('"scope": ""'))
  assert.deepEqual(empty, [])
})

test('V-12b-6 notFor ≥1 席；shared 键名已改 dimensions', () => {
  const got = seats.filter((s) => readFileSync(join(JSONS, s, 'index.json'), 'utf8').includes('"notFor"'))
  assert.ok(got.length >= 1)
  assert.equal('dimensions' in shared(), true)
  assert.equal('perspectives' in shared(), false)
})
