// 体系四张自检表（spec §3.1 / §9 A-3）：type-coverage / shape / orthogonal / sayable。
// 每张表输出**一行计数**；任一表扫描 0 项即判据失能（exit 1），不报绿（spec §3.1 末句、§8 F-1）。
// 落点：`output/registry/system-selfcheck.json`（逐表覆盖写）。
//
// 用法：`node scripts/common/tools/system-selfcheck.mjs --table <type-coverage|shape|orthogonal|sayable> [--root <dir>]`
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { isMainModule } from '@seedhuang/retro-skills-utils/cli/args'
import { OPERATORS } from '../../../src/docgen/models/shared/operators.ts'
import { PRIMITIVES } from './operator-audit.mjs'
import { REPO } from '../lib/repo-root.mjs'

export const SELFCHECK_OUT = 'output/registry/system-selfcheck.json'
export const WAIVERS_PATH = 'data/docgen/registry/waivers.json'
export const TABLES = ['type-coverage', 'shape', 'orthogonal', 'sayable']

const isL1 = (o) => o.kind === 'judge' && o.group === 'judge'
const required = (o) => Object.entries(o.args ?? {}).filter(([, v]) => v?.required).map(([k]) => k).sort().join(',')

function loadWaivers(root) {
  const p = join(root, WAIVERS_PATH)
  if (!existsSync(p)) return []
  const json = JSON.parse(readFileSync(p, 'utf8'))
  return Array.isArray(json) ? json : (json?.waivers ?? [])
}

/** type-coverage：八类 × 算子数 × 该类语义句数；「有语义、无算子」= 0 */
export function typeCoverage(ops = OPERATORS, rows = []) {
  const table = PRIMITIVES.map((p) => {
    const opCount = Object.values(ops).filter((o) => o.primitive === p).length
    const sentences = rows.filter((r) => Array.isArray(r.primitiveResolved) && r.primitiveResolved.includes(p)).length
    return { type: p, ops: opCount, sentences, gap: sentences > 0 && opCount === 0 }
  })
  return { table: 'type-coverage', denominator: PRIMITIVES.length, gaps: table.filter((r) => r.gap).length, rows: table }
}

/** shape：有算子的类；同类（primitive + domain + context）必填参数名集合差异数；空类按判据失能记 red */
export function shapeTable(ops = OPERATORS, waivers = []) {
  const waived = new Set(waivers.map((w) => String(w?.id ?? '')))
  const rows = []
  let drift = 0
  let empty = 0
  for (const p of PRIMITIVES) {
    const members = Object.entries(ops).filter(([, o]) => o.primitive === p)
    if (members.length === 0) {
      const ok = waived.has(`PRIMITIVE_SHAPE:${p}`)
      rows.push({ type: p, ops: 0, signature: '-', drift: ok ? 0 : 1, emptyClass: !ok })
      if (!ok) empty += 1
      continue
    }
    const buckets = new Map()
    for (const [id, o] of members) {
      const key = `${o.domain}|${o.context}`
      if (!buckets.has(key)) buckets.set(key, [])
      buckets.get(key).push({ id, sig: required(o) })
    }
    let classDrift = 0
    for (const list of buckets.values()) {
      const freq = new Map()
      for (const m of list) freq.set(m.sig, (freq.get(m.sig) ?? 0) + 1)
      let best = ''
      let bestN = -1
      for (const [s, n] of freq) if (n > bestN) { best = s; bestN = n }
      for (const m of list) if (m.sig !== best) classDrift += 1
    }
    drift += classDrift
    rows.push({ type: p, ops: members.length, signature: [...buckets.keys()].join(' / '), drift: classDrift })
  }
  return { table: 'shape', denominator: PRIMITIVES.filter((p) => Object.values(ops).some((o) => o.primitive === p)).length, drift, empty, rows }
}

/** orthogonal：同类两两；三维指纹（domain / form / context）重复数 */
export function orthogonalTable(ops = OPERATORS) {
  let pairs = 0
  let dup = 0
  for (const p of PRIMITIVES) {
    const list = Object.entries(ops).filter(([, o]) => o.primitive === p)
    for (let i = 0; i < list.length; i += 1) {
      for (let j = i + 1; j < list.length; j += 1) {
        pairs += 1
        const a = list[i][1]
        const b = list[j][1]
        if (a.domain === b.domain && a.context === b.context && a.form === b.form) dup += 1
      }
    }
  }
  return { table: 'orthogonal', denominator: pairs, dup, rows: [] }
}

/** sayable：L1 算子；`render` 与 `sayBy` 都为空 = 无陈述路径 */
export function sayableTable(ops = OPERATORS) {
  const l1 = Object.entries(ops).filter(([, o]) => isL1(o))
  const silent = l1.filter(([, o]) => typeof o.render !== 'function' && !o.sayBy).map(([id]) => id)
  return { table: 'sayable', denominator: l1.length, silent: silent.length, rows: silent.map((id) => ({ op: id, render: false, sayBy: null })) }
}

function loadAuditRows(root) {
  const p = join(root, 'output/registry/sentence-audit.json')
  if (!existsSync(p)) return []
  return JSON.parse(readFileSync(p, 'utf8')).rows ?? []
}

/** 单表执行：返回 `{ table, line, result }`；扫描 0 项抛判据失能 */
export function runTable(table, root = REPO) {
  const ops = OPERATORS
  const waivers = loadWaivers(root)
  const hasOps = Object.keys(ops).length > 0
  const hasProducts = existsSync(join(root, 'output/agents')) || existsSync(join(root, 'output/rules'))
  if (!hasOps || !hasProducts) {
    throw new Error(`${table} 判据失能：root=${root} 无算子或产物（spec §3.1 末句）`)
  }
  if (table === 'type-coverage') {
    const r = typeCoverage(ops, loadAuditRows(root))
    return { table, result: r, line: `${table} 类 ${r.denominator} / 有语义无算子 ${r.gaps}` }
  }
  if (table === 'shape') {
    const r = shapeTable(ops, waivers)
    if (r.denominator === 0) throw new Error('shape 判据失能：有算子的类为 0')
    return { table, result: r, line: `${table} 有算子的类 ${r.denominator} / 同类差异 ${r.drift} / 空类未豁免 ${r.empty}` }
  }
  if (table === 'orthogonal') {
    const r = orthogonalTable(ops)
    if (r.denominator === 0) throw new Error('orthogonal 判据失能：同类两两为 0')
    return { table, result: r, line: `${table} 同类两两 ${r.denominator} / 三维重复 ${r.dup}` }
  }
  if (table === 'sayable') {
    const r = sayableTable(ops)
    if (r.denominator === 0) throw new Error('sayable 判据失能：L1 算子为 0')
    return { table, result: r, line: `${table} L1 ${r.denominator} / 无陈述路径 ${r.silent}` }
  }
  throw new Error(`UnsupportedTable：${table}（可用：${TABLES.join(' / ')}）`)
}

function main() {
  const argv = process.argv.slice(2)
  const ti = argv.indexOf('--table')
  const table = ti >= 0 ? argv[ti + 1] : null
  const ri = argv.indexOf('--root')
  const root = ri >= 0 ? argv[ri + 1] : REPO
  if (!table) {
    console.error(`缺 --table（可用：${TABLES.join(' / ')}）`)
    return 2
  }
  let out
  try {
    out = runTable(table, root)
  } catch (e) {
    console.error(String(e.message ?? e))
    return 1
  }
  const p = join(root, SELFCHECK_OUT)
  mkdirSync(dirname(p), { recursive: true })
  const prev = existsSync(p) ? JSON.parse(readFileSync(p, 'utf8')) : {}
  prev[table] = out.result
  writeFileSync(p, `${JSON.stringify(prev, null, 2)}\n`)
  console.log(out.line)
  return 0
}

if (isMainModule(import.meta.url)) {
  process.exitCode = main()
}
