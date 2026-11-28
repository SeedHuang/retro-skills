import test from 'node:test'
import assert from 'node:assert/strict'
import { renderModel, typeOf } from '../render/index.ts'
import { sections, makeHelpers } from '../render/sections.ts'
import { MODELS_DIR, listSeats, modelWithShared, renderSeatText } from '../source.ts'
import { join } from 'node:path'
import { readFileSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'

const shared = JSON.parse(readFileSync(join(MODELS_DIR, '_shared.json'), 'utf8'))

// ── 类型面：段函数按最松形态调用（测试只喂被读的段 + 空 helpers，函数内对缺失段兜底）；
//    运行期仍是同一函数、同一实参，断言与文案一字不动 ──
/** 类型判定入参视图（与 `typeOf` 的第一入参同形） */
type TypedModel = Parameters<typeof typeOf>[0]
/** 段函数的模型入参（与 `makeHelpers` 的第一入参同形） */
type SectionModel = Parameters<typeof makeHelpers>[0]
/** 段函数的 helpers 入参（与 `makeHelpers` 的产出同形） */
type SectionHelpers = ReturnType<typeof makeHelpers>

/** 部分模型：只给被读的段，取用处按段函数入参断言 */
const viewModel = (m: Record<string, unknown>) => m as SectionModel
/** 空 helpers：被测段都不读 helpers（读的在下方按真实 helpers 调用） */
const NO_HELPERS = {} as SectionHelpers

test('render/index：typeOf 优先显式 modelType；非法显式值不静默兜底', () => {
  assert.equal(typeOf({ modelType: 'ReviewerModel' } as TypedModel), 'ReviewerModel')
  assert.equal(typeOf({ modelType: 'Bogus' } as TypedModel), null)
  assert.equal(typeOf({ outputs: { items: [{ artifact: 'artifact.roundCheck' }] } } as TypedModel), 'AuditorModel')
})

test('render/index：18 席模型全出卡，无空标题，两次渲染同字节', () => {
  for (const seat of listSeats()) {
    const p = join(MODELS_DIR, seat, 'index.json')
    const a = renderModel(p, shared)
    const b = renderModel(p, shared)
    assert.equal(a.text, b.text, `${seat}: 两次渲染必须同字节`)
    assert.ok(a.lines > 0, `${seat}: 不得空卡`)
    assert.ok(!/^##\s*$/m.test(a.text), `${seat}: 不得出现空标题`)
  }
})

test('render/sections：空段一律返回 []（不留空标题）', () => {
  assert.deepEqual(sections.must(viewModel({ must: [] }), shared, NO_HELPERS), [])
  assert.deepEqual(sections.never(viewModel({ never: [] }), shared, NO_HELPERS), [])
  assert.deepEqual(sections.outputs(viewModel({ outputs: { items: [] } }), shared, NO_HELPERS), [])
  assert.deepEqual(sections.outputFormat(viewModel({ outputFormat: null }), shared, NO_HELPERS), [])
  assert.deepEqual(sections.escalation(viewModel({ escalation: null }), shared, NO_HELPERS), [])
})

test('render/sections：escalation 按 boundary.kind 分型（default + null → []，policy + null → 越界处置）', () => {
  assert.deepEqual(sections.escalation(viewModel({ escalation: null, boundary: { kind: 'default' } }), shared, NO_HELPERS), [])
  const out = sections.escalation(viewModel({
    escalation: null,
    boundary: { kind: 'policy' },
    seat: { id: 'reviewer-audit' },
  }), shared, NO_HELPERS)
  assert.equal(out[0], '## 越界处置')
})

test('render/sections：本席清单表头逐字含模型声明的三态取值', () => {
  for (const seat of listSeats()) {
    const M = modelWithShared(seat)
    const h = makeHelpers(M, shared)
    const lines = sections.checklist(M, shared, h)
    const head = lines.find((l) => l.trim().startsWith('|'))
    const enumText = M.verdicts.enum.map((x: { id: string; label: string }) => `${x.id}（${x.label}）`).join('、')
    assert.ok(head!.includes(`判定取值：${enumText}`), `${seat}: 表头缺判定取值`)
  }
})

test('render/index：显式非法 modelType → 抛 MODELTYPE_UNKNOWN', () => {
  const seat = listSeats()[0]
  const own = JSON.parse(readFileSync(join(MODELS_DIR, seat, 'index.json'), 'utf8'))
  own.modelType = 'Bogus'
  const dir = mkdtempSync(join(tmpdir(), 'model-type-'))
  const p = join(dir, `${seat}.json`)
  writeFileSync(p, JSON.stringify(own))
  try {
    assert.throws(() => renderModel(p, shared), /MODELTYPE_UNKNOWN:Bogus/)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('render/index：18 席渲染 = 盘上 agents/<seat>.md', () => {
  const REPO = join(MODELS_DIR, '..', '..', '..', '..', '..') // jsons → agents → models → docgen → data → 仓根
  for (const seat of listSeats()) {
    const onDisk = readFileSync(join(REPO, 'output', 'agents', `${seat}.md`), 'utf8')
    assert.equal(renderModel(join(MODELS_DIR, seat, 'index.json'), shared).text, onDisk, `DIFF ${seat}`)
  }
})
