// 体系自检表（spec §3.1 / §9 A-3）：type-coverage / shape / orthogonal / sayable / statement-passthrough。
// 每张表输出**一行计数**；任一表扫描 0 项即判据失能（exit 1），不报绿（spec §3.1 末句、§8 F-1）。
// `statement-passthrough` 是**报告项**（不阻断）：计「judge 却整句直通 args.text」的算子数与产物里
// 被 layout 兜底掩盖的散文句数 —— 这两类缺口按 PRD 属待拆，先做到计数可见。
// 落点：`output/registry/system-selfcheck.json`（逐表覆盖写）。
//
// 用法：`node scripts/common/tools/system-selfcheck.mjs --table <type-coverage|shape|orthogonal|sayable|statement-passthrough> [--root <dir>]`
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { isMainModule } from '@seedhuang/retro-skills-utils/cli/args'
import { OPERATORS } from '../../../src/docgen/models/shared/operators.ts'
import { loadWaivers } from '../checks/check-waivers.mjs'
import { scanStatement } from '../checks/check-statement.mjs'
import { appendFindings, parseRun } from '../lib/findings-log.mjs'
import { PRIMITIVES } from './operator-audit.mjs'
import { REPO } from '../lib/repo-root.mjs'

export const SELFCHECK_OUT = 'output/registry/system-selfcheck.json'
export const TABLES = ['type-coverage', 'shape', 'orthogonal', 'sayable', 'statement-passthrough']

const isL1 = (o) => o.kind === 'judge' && o.group === 'judge'
const required = (o) => Object.entries(o.args ?? {}).filter(([, v]) => v?.required).map(([k]) => k).sort().join(',')

/** type-coverage：八类 × 算子数 × 该类语义句数；「有语义、无算子」= 0 */
export function typeCoverage(ops = OPERATORS, rows = []) {
  const table = PRIMITIVES.map((p) => {
    const opCount = Object.values(ops).filter((o) => o.primitive === p).length
    const sentences = rows.filter((r) => Array.isArray(r.primitiveResolved) && r.primitiveResolved.includes(p)).length
    return { type: p, ops: opCount, sentences, gap: sentences > 0 && opCount === 0 }
  })
  const scanned = table.reduce((a, r) => a + r.sentences, 0)
  return { table: 'type-coverage', denominator: PRIMITIVES.length, gaps: table.filter((r) => r.gap).length, scanned, rows: table }
}

/**
 * shape：有算子的类；同类（primitive + domain + context）必填参数名集合差异数；空类按判据失能记 red。
 * S4 起不再排除任何算子：`statement` 字段已删，整句直通由 `statement-passthrough` 单列读数。
 */
export function shapeTable(ops = OPERATORS, waivers = []) {
  const waived = new Set(waivers.map((w) => String(w?.id ?? '')))
  const rows = []
  let drift = 0
  let empty = 0
  for (const p of PRIMITIVES) {
    const all = Object.entries(ops).filter(([, o]) => o.primitive === p)
    if (all.length === 0) {
      const ok = waived.has(`PRIMITIVE_SHAPE:${p}`)
      rows.push({ type: p, ops: 0, signature: '-', drift: ok ? 0 : 1, emptyClass: !ok })
      if (!ok) empty += 1
      continue
    }
    const members = all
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
    rows.push({ type: p, ops: all.length, signature: [...buckets.keys()].join(' / ') || '-', drift: classDrift })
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

/**
 * statement-passthrough（报告项）：两处「逻辑仍由文字承载」的缺口计数。
 * - `passthrough`：AST 轴（PRD S-5「分子不用 `statement` 字段」）——`judge` 源码仍读 `a.text` / `o.text` 的算子数；
 * - `layoutFallback`：产物里被归属表的 layout 兜底掩盖的散文句（`--check` 看不到的缺口）。
 */
export function statementPassthroughTable(ops = OPERATORS, audit = {}) {
  const l1 = Object.entries(ops).filter(([, o]) => isL1(o))
  const passthrough = scanStatement(ops).passthrough
  return {
    table: 'statement-passthrough',
    denominator: l1.length,
    passthrough: passthrough.length,
    layoutFallback: Number(audit?.layoutFallback ?? 0),
    rows: passthrough.map((id) => ({ op: id, passthrough: true })),
  }
}

function loadAudit(root) {
  const p = join(root, 'output/registry/sentence-audit.json')
  if (!existsSync(p)) return {}
  return JSON.parse(readFileSync(p, 'utf8'))
}

/** 单表执行：返回 `{ table, line, result }`；扫描 0 项抛判据失能 */
export function runTable(table, root = REPO) {
  const ops = OPERATORS
  const waivers = loadWaivers(root) ?? []
  const hasOps = Object.keys(ops).length > 0
  const hasProducts = existsSync(join(root, 'output/agents')) || existsSync(join(root, 'output/rules'))
  if (!hasOps || !hasProducts) {
    throw new Error(`${table} 判据失能：root=${root} 无算子或产物（spec §3.1 末句）`)
  }
  if (table === 'type-coverage') {
    const r = typeCoverage(ops, loadAudit(root).rows ?? [])
    // 分母是「八类」，分子却来自审计行：审计行缺失/为空时该表什么都没核，必须报失能而不是 0 缺口
    if (r.scanned === 0) throw new Error('type-coverage 判据失能：语义句为 0（sentence-audit 未跑或产物为空）')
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
  if (table === 'statement-passthrough') {
    const r = statementPassthroughTable(ops, loadAudit(root))
    if (r.denominator === 0) throw new Error('statement-passthrough 判据失能：L1 算子为 0')
    return { table, result: r, line: `${table} L1 ${r.denominator} / 整句直通 ${r.passthrough} / 排版兜底 ${r.layoutFallback}` }
  }
  throw new Error(`UnsupportedTable：${table}（可用：${TABLES.join(' / ')}）`)
}

/** 参数解析（M0）：`--table <name>` 必填，`--root <dir>` 缺省仓库根；产物判据（`output/agents|rules`）与豁免都按 `root` 解析 */
export function parseArgs(argv = []) {
  const out = { table: null, root: REPO }
  for (let i = 0; i < argv.length; i += 1) {
    const name = argv[i]
    if (name !== '--table' && name !== '--root') continue
    const value = argv[i + 1]
    if (value === undefined || value.startsWith('--')) {
      const e = new Error(`${name} 缺值`)
      e.exitCode = 2
      throw e
    }
    out[name.slice(2)] = value
    i += 1
  }
  return out
}

/** 单表 finding（spec §9.1）：把本表的红项翻成 `(code,file)`，供 findings.jsonl 对账 */
export function tableFindings(table, result) {
  if (table === 'shape') {
    return (result.rows ?? []).filter((r) => r.drift > 0 || r.emptyClass).map((r) => ({ code: `PRIMITIVE_SHAPE:${r.type}`, file: 'src/docgen/models/shared/operators.ts' }))
  }
  if (table === 'sayable') {
    return (result.rows ?? []).map((r) => ({ code: `PRIMITIVE_SAYABLE:${r.op}`, file: 'src/docgen/models/shared/operators.ts' }))
  }
  if (table === 'type-coverage') {
    return (result.rows ?? []).filter((r) => r.gap).map((r) => ({ code: `TYPE_COVERAGE_GAP:${r.type}`, file: null }))
  }
  if (table === 'orthogonal') {
    return result.dup > 0 ? [{ code: 'PRIMITIVE_ORTHOGONAL:all', file: 'src/docgen/models/shared/operators.ts' }] : []
  }
  // statement-passthrough 是报告项：只写存活行，不产 finding
  return []
}

function main(argv = process.argv.slice(2)) {
  const { table, root } = parseArgs(argv)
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
  // 门判用「生效豁免后」的结果；findings.jsonl 记「过滤前」原始行（WAIVER_ORPHAN 对账需要，spec §6.4）
  const gateFindings = tableFindings(table, out.result)
  const logFindings = table === 'shape' ? tableFindings('shape', shapeTable()) : gateFindings
  appendFindings(root, { gate: `system-selfcheck:${table}`, run: parseRun(argv), findings: logFindings })
  console.log(out.line)
  // P4：退出码由判据决定（原先恒 0 是报告项口径）
  return gateFindings.length === 0 ? 0 : 1
}

if (isMainModule(import.meta.url)) {
  try {
    process.exitCode = main()
  } catch (e) {
    console.error(String(e.message ?? e))
    process.exitCode = e.exitCode ?? 1
  }
}
