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

type Objects = string | { text: string; examples: string[] }
type ModelLike = { duty?: { action?: { objects?: Objects[] | { op?: string; args?: { of?: Objects[] } } } } }
/** B1 后 `objects` 有两种合法形态：裸数组 / `objectList` 节点 */
const objsOf = (m: ModelLike): Objects[] => {
  const o = m.duty?.action?.objects
  if (Array.isArray(o)) return o
  const n = o as { args?: { of?: Objects[] } } | undefined
  return Array.isArray(n?.args?.of) ? n!.args!.of! : []
}

test('D-1 数据无连接符字段：14 席均无 join / joiner / lastJoiner', () => {
  const offenders: string[] = []
  for (const s of seats) {
    const m = model(s)
    if (m.duty?.action?.join !== undefined) offenders.push(`${s}: join`)
    for (const child of m.seat?.description?.children ?? []) {
      if (child?.args?.joiner !== undefined) offenders.push(`${s}: joiner`)
      if (child?.args?.lastJoiner !== undefined) offenders.push(`${s}: lastJoiner`)
    }
  }
  assert.deepEqual(offenders, [])
})

test('D-2 objects 与 examples 内无顿号', () => {
  const offenders: string[] = []
  for (const s of seats) {
    for (const o of objsOf(model(s))) {
      if (typeof o === 'string' && o.includes('、')) offenders.push(`${s}: ${o}`)
      if (typeof o === 'object' && (o.examples ?? []).some((e: string) => e.includes('、'))) offenders.push(`${s}: examples`)
    }
  }
  assert.deepEqual(offenders, [])
})

test('D-3 短语算子的 args 只剩句框子节点（无可切换语义的参数）', () => {
  const m = model('reviewer-audit')
  const node = (m.seat?.description?.children ?? []).find((c: { op?: string }) => c.op === 'occasionBrief')
  assert.ok(node, 'reviewer-audit 应有 occasionBrief 节点')
  // B1：列举语义搬进子节点身份（`choiceList`），句框参数只剩 `of`，仍无连接符可切换
  assert.deepEqual(Object.keys(node.args ?? {}), ['of'])
  assert.equal(node.args.of.op, 'choiceList')
})

test('D-4 DutyActionView 无 join / lastJoin 声明', () => {
  const src = readFileSync(join(REPO, 'src/docgen/models/agents/render/sections.ts'), 'utf8')
  const block = /interface DutyActionView \{[\s\S]*?\n\}/.exec(src)?.[0] ?? ''
  assert.ok(block.includes('objects'), 'DutyActionView 应被找到')
  assert.ok(!/\b(join|lastJoin)\??:/.test(block))
})

test('D-5 语义不可由入参改变：算子 args 无连接符 / 样式开关', () => {
  const src = readFileSync(join(REPO, 'src/docgen/models/shared/operators.ts'), 'utf8')
  // 只禁「连接符」类参数：它们让同一算子输出不同语义（AND 列表 / OR 列表）。
  // `mode` / `style` 等业务枚举属既有算子的业务分支，不在本批判据内，已登记为遗留债务。
  const banned = ['join', 'joiner', 'lastJoiner', 'sep', 'separator', 'glue']
  const offenders: string[] = []
  for (const line of src.split('\n')) {
    for (const k of banned) {
      if (new RegExp(`^\\s+(?:args:\\s*\\{[^}]*\\b${k}\\b|${k}:\\s*\\{ type:)`).test(line)) {
        offenders.push(`${k}: ${line.trim()}`)
      }
    }
  }
  assert.deepEqual(offenders, [])
})
