// B3b 出口（V-18 / S-30）：doGap 在 index 与 _baseline 两处都清零。
// 产物 delta 每席 2 处（L3 `description:` 行与 L10 `触发：` 行各 −1 空格）= 同一模板位 dispatchReview 渲染两次；
// 产物字面不在此断言（逐字判据由 sha256 清单 + 词级报告承担，避免 T8 去「视角」后缀后变脆）。
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { REPO } from '../../../../../scripts/common/lib/repo-root.mjs'

const JSONS = join(REPO, 'data/docgen/models/agents/jsons')
const seats = readdirSync(JSONS, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name)
const read = (s: string, f: string) => readFileSync(join(JSONS, s, f), 'utf8')

test('V-18-1 index 与 _baseline 两处 doGap 均为 0', () => {
  const hits = seats.flatMap((s) => ['index.json', '_baseline.json']
    .filter((f) => existsSync(join(JSONS, s, f)))
    .filter((f) => read(s, f).includes('"doGap"'))
    .map((f) => `${s}/${f}`))
  assert.deepEqual(hits, [])
})

// 基线是含 must/never 的独立快照，与 index 并非逐字节相等；同源判据落在被改动的 seat.description 上。
test('V-18-2 三席基线仍与 index 同源（seat.description 深相等）', () => {
  for (const s of ['reviewer-ui', 'reviewer-product', 'reviewer-interaction']) {
    assert.deepEqual(
      JSON.parse(read(s, '_baseline.json')).seat.description,
      JSON.parse(read(s, 'index.json')).seat.description,
      s,
    )
  }
})
