// B1（TC-010 / TC-012 / TC-013 / TC-014）：迁移面逐席点名，产物零 diff 由哈希门兜。
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

// 取根写法照抄 `src/docgen/models/agents/test/render-sections.test.ts`（本仓既有口径，不新造工具函数）
const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '../../../../..')
const JSONS = join(REPO, 'data/docgen/models/agents/jsons')
const OBJECT_LIST_SEATS = [
  'reviewer-ai', 'reviewer-audit', 'reviewer-backend', 'reviewer-frontend', 'reviewer-interaction',
  'reviewer-ops', 'reviewer-product', 'reviewer-qa', 'reviewer-reader', 'reviewer-ui', 'senior-sdet',
]
const KEEP_ARRAY_SEATS = ['evidence-reader', 'reviewer-actuary', 'reviewer-security']
const readModel = (seat: string) => JSON.parse(readFileSync(join(JSONS, seat, 'index.json'), 'utf8'))
const SEATS = readdirSync(JSONS, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name)

test('TC-012 11 席 objects 迁 objectList，逐席点名（不许「漏迁一席 + 多迁一席」抵消）', () => {
  for (const seat of OBJECT_LIST_SEATS) {
    assert.equal(readModel(seat).duty.action.objects.op, 'objectList', `${seat} 未迁`)
  }
  const hits = readdirSync(JSONS).filter((s) => {
    const p = join(JSONS, s, 'index.json')
    try { return readFileSync(p, 'utf8').includes('"op": "objectList"') } catch { return false }
  })
  assert.equal(hits.length, 11)
})

test('TC-013 3 席单元素保持数组（不多迁）', () => {
  for (const seat of KEEP_ARRAY_SEATS) {
    const o = readModel(seat).duty.action.objects
    assert.ok(Array.isArray(o), `${seat} 不该迁`)
    assert.equal(o.length, 1)
  }
})

test('TC-010 reviewer-audit 的 seat.triggers 由 choiceList 承载，读法为 orList', () => {
  const node = readModel('reviewer-audit').seat.description.children[0]
  assert.equal(node.op, 'occasionBrief')
  assert.equal(node.args.of.op, 'choiceList')
  assert.equal(node.args.of.args.path, 'seat.triggers')
  const n = readdirSync(JSONS).filter((s) => {
    const p = join(JSONS, s, 'index.json')
    try { return readFileSync(p, 'utf8').includes('"op": "choiceList"') } catch { return false }
  })
  assert.deepEqual(n, ['reviewer-audit'])
})

test('TC-014 14 席根算子全是句框算子，不出现列举算子', () => {
  const FRAMES = new Set(['dispatchReview', 'occasionBrief', 'sdetBrief', 'readingBrief'])
  for (const seat of SEATS) {
    const root = readModel(seat).seat.description.children[0].op
    assert.ok(FRAMES.has(root), `${seat} 根算子 ${root}`)
  }
})
