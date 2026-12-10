import test from 'node:test'
import assert from 'node:assert/strict'
import { renderModel as renderModelById, renderModelFrom } from '../../../infra/render.ts'
import { detect } from '../../../infra/types.ts'
import { kind as agentKind } from '../kind.ts'
import { sections, makeHelpers } from '../render/sections.ts'
import { MODELS_DIR, listSeats, modelWithShared, renderSeatText } from '../source.ts'
import { join } from 'node:path'
import { readFileSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import type { ValueRecord } from '../../shared/operators.ts'

const shared = JSON.parse(readFileSync(join(MODELS_DIR, '_shared.json'), 'utf8'))
/** 类型判定：走 infra `detect(kind, M)`（与生产同一判据；kind 的 matches 入参由领域收窄，此处按 never 转交） */
const typeOfModel = (m: object) => detect(agentKind, m as ValueRecord).type
/** 按模型文件路径渲染：与技能脚本同一入口 */
const renderByPath = (p: string) => renderModelFrom(agentKind, { modelPath: p, shared })

test('两条渲染入口同一席字节相等（技能脚本入口 = 生产入口）', () => {
  const p = join(MODELS_DIR, 'reviewer-audit', 'index.json')
  assert.equal(
    renderByPath(p).text,
    renderModelById(agentKind, 'reviewer-audit').text,
    'renderModelFrom(modelPath) 与 renderModel(kind, id) 必须同字节',
  )
})

// ── 类型面：段函数按最松形态调用（测试只喂被读的段 + 空 helpers，函数内对缺失段兜底）；
//    运行期仍是同一函数、同一实参，断言与文案一字不动 ──
/** 段函数的模型入参（与 `makeHelpers` 的第一入参同形） */
type SectionModel = Parameters<typeof makeHelpers>[0]
/** 段函数的 helpers 入参（与 `makeHelpers` 的产出同形） */
type SectionHelpers = ReturnType<typeof makeHelpers>

/** 部分模型：只给被读的段，取用处按段函数入参断言 */
const viewModel = (m: object) => m as SectionModel
/** 空 helpers：被测段都不读 helpers（读的在下方按真实 helpers 调用） */
const NO_HELPERS = {} as SectionHelpers

test('infra/types：detect 优先显式 modelType；非法显式值不静默兜底', () => {
  assert.equal(typeOfModel({ modelType: 'ReviewerModel' }), 'ReviewerModel')
  assert.equal(typeOfModel({ modelType: 'Bogus' }), null)
  assert.equal(typeOfModel({ outputs: { items: [{ artifact: 'artifact.roundCheck' }] } }), 'AuditorModel')
})

test('render/index：18 席模型全出卡，无空标题，两次渲染同字节', () => {
  for (const seat of listSeats()) {
    const p = join(MODELS_DIR, seat, 'index.json')
    const a = renderByPath(p)
    const b = renderByPath(p)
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

test('render/sections：escalation 按写落点分型（无写落点 + null → []，有写落点 + null → 越界处置）', () => {
  assert.deepEqual(sections.escalation(viewModel({ escalation: null, seat: { id: 'reviewer-qa' }, permissions: { write: { allow: [] } } }), shared, NO_HELPERS), [])
  const out = sections.escalation(viewModel({
    escalation: null,
    seat: { id: 'reviewer-audit', artifacts: ['round-check.md'] },
  }), shared, NO_HELPERS)
  const first = out[0]
  assert.ok(first && 'kind' in first && first.kind === 'raw', '第一块应是 raw')
  assert.equal(first.lines[0], '## 越界处置')
})

test('render/sections：本席清单表头逐字含模型声明的三态取值', () => {
  for (const seat of listSeats()) {
    const M = modelWithShared(seat)
    const h = makeHelpers(M, shared)
    const blocks = sections.checklist(M, shared, h)
    const lines = blocks.flatMap((b) => (b.kind === 'raw' ? b.lines
      : b.kind === 'h1' || b.kind === 'h2' || b.kind === 'h3' || b.kind === 'para' || b.kind === 'notes' ? [b.text]
        : []))
    const head = lines.find((l) => l.trim().startsWith('|'))
    const enumText = M.verdicts.enum.map((x: { id: string; label: string }) => `${x.id}（${x.label}）`).join('、')
    assert.ok(head!.includes(`判定取值：${enumText}`), `${seat}: 表头缺判定取值`)
  }
})

test('render/index：显式非法 modelType → 抛 TYPE_UNKNOWN', () => {
  const seat = listSeats()[0]
  const own = JSON.parse(readFileSync(join(MODELS_DIR, seat, 'index.json'), 'utf8'))
  own.modelType = 'Bogus'
  const dir = mkdtempSync(join(tmpdir(), 'model-type-'))
  const p = join(dir, `${seat}.json`)
  writeFileSync(p, JSON.stringify(own))
  try {
    // 类型判定的唯一实现是 infra `detect`，其码为 TYPE_UNKNOWN（旧 render/index 的 MODELTYPE_UNKNOWN 已退役）
    assert.throws(() => renderByPath(p), (e: { code?: string }) => e.code === 'TYPE_UNKNOWN')
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('render/index：18 席渲染 = 盘上 agents/<seat>.md', () => {
  const REPO = join(MODELS_DIR, '..', '..', '..', '..', '..') // jsons → agents → models → docgen → data → 仓根
  for (const seat of listSeats()) {
    const onDisk = readFileSync(join(REPO, 'output', 'agents', `${seat}.md`), 'utf8')
    assert.equal(renderByPath(join(MODELS_DIR, seat, 'index.json')).text, onDisk, `DIFF ${seat}`)
  }
})
