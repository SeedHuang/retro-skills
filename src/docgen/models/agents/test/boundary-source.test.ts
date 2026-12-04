import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { modelWithShared } from '../source.ts'
import { renderAftermath } from '../../../builders/agents/components/renderBoundary.ts'
import { TIERS } from '../../../builders/agents/policy/definitions/tiers.ts'
import { splitSections } from '../../../../../src/execution-matrix/check-agent.ts'
import type { ValueBase, ValueRecord } from '../../shared/operators.ts'

// 模型 json 的最小读取面（本测试只读这几段；未声明键不参与判据）
interface SeatModelJson {
  seat: { id: string; tier: string; artifacts?: string[] }
  permissions?: { write?: { allow?: string[] } }
  defaultLanding?: string | null
  duty?: { action?: { landingMode?: string } }
  boundary: { kind: string; text?: string }
  escalation?: { steps?: ValueBase[] }
}
const HERE = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(HERE, '..', '..', '..', '..', '..')
const MODELS = join(ROOT, 'data', 'docgen', 'models', 'agents', 'jsons')
const shared = JSON.parse(readFileSync(join(MODELS, '_shared.json'), 'utf8')) as ValueRecord
const seats = readdirSync(MODELS, { withFileTypes: true }).filter((e) => e.isDirectory() && !e.name.startsWith('_')).map((e) => e.name)

function cardSections(seat: string) {
  const p = join(ROOT, 'output', 'agents', `${seat}.md`)
  assert.ok(existsSync(p), `缺卡：agents/${seat}.md（先落卡再建模）`)
  return splitSections(readFileSync(p, 'utf8'))
}
function headingSection(secs: ReturnType<typeof splitSections>, name: string) {
  const hit = secs.filter((s) => s.level === 2 && s.heading.trim() === name)
  assert.equal(hit.length, 1, `「${name}」节必须恰好 1 个`)
  return hit[0]
}
const bodyText = (s: { lines: string[] }) => s.lines.join('\n').trim()

// 写落点 = 模型自己声明要写盘（artifact / 写白名单 / 默认落点 / 真写盘模式），与 SEAT_POLICY 的 capability 无关
const writes = (m: SeatModelJson) =>
  (m.seat.artifacts || []).length > 0 ||
  (m.permissions?.write?.allow || []).length > 0 ||
  Boolean(m.defaultLanding) ||
  m.duty?.action?.landingMode === 'file'
// 档位表的索引视图：键在数据侧是档位字符串
const TIERS_TABLE: Record<string, string[]> = TIERS

const models = seats.map((f: string) => ({ f, m: JSON.parse(readFileSync(join(MODELS, f, 'index.json'), 'utf8')) as SeatModelJson }))

test('边界来源（policy）：卡面「禁止事项」来自节点树四组，「越界处置」== 模型步骤 + renderAftermath，且无「边界」节', () => {
  for (const { m } of models) {
    if (m.boundary.kind !== 'policy') continue
    const seat = m.seat.id
    const secs = cardSections(seat)
    assert.equal(secs.filter((s) => s.level === 2 && s.heading.trim() === '边界').length, 0, `${seat}: policy 卡不得保留「边界」节`)
    // T2：禁止事项由 `sections.ban` 树出句（renderBan 退场）——四组标题与写规则行必须在位
    const ban = bodyText(headingSection(secs, '禁止事项'))
    for (const head of ['**禁止写**', '**禁止命令**', '**命令默认拒绝**']) assert.ok(ban.includes(head), `${seat}: 缺 ${head}`)
    assert.ok(ban.startsWith('不裁决他人分歧；无中断评审的权力。'), `${seat}: 固定禁令句缺失`)
    const esc = headingSection(secs, '越界处置')
    const steps = m.escalation?.steps?.length ?? 0
    for (let i = 0; i < steps; i += 1) assert.match(esc.lines[i], /^\d+\. /, `${seat}: 第 ${i + 1} 步缺失`)
    assert.equal(esc.lines.slice(steps).join('\n').trim(), renderAftermath(seat, modelWithShared(seat)), seat)
  }
})

test('有写落点的席必须 policy 派生，且档位必须含 Write', () => {
  for (const { m } of models) {
    if (!writes(m)) continue
    assert.equal(m.boundary.kind, 'policy', `${m.seat.id} 声明写落点，边界必须 policy，不得 literal/default`)
    assert.ok((TIERS_TABLE[m.seat.tier] || []).includes('Write'), `${m.seat.id} 声明写落点但档位 ${m.seat.tier} 不含 Write`)
  }
})

test('无写落点的席必须 default，且卡面无「边界」节（Q1 删段）', () => {
  for (const { m } of models) {
    if (writes(m)) continue
    assert.equal(m.boundary.kind, 'default', `${m.seat.id} 无写落点，边界必须 default（只能由常量派生）`)
    assert.equal(cardSections(m.seat.id).filter((s) => s.level === 2 && s.heading.trim() === '边界').length, 0, m.seat.id)
  }
})

test('模型不得声明 literal：手抄卡面散文不可核，等于用「不可测的散文」换「字节一致」', () => {
  for (const { m } of models) {
    assert.notEqual(m.boundary.kind, 'literal', `${m.seat.id} 用 literal 手抄卡面：请改为 policy（有写落点）或 default`)
  }
})
