// agent 算子登记检查：判据结构里出现的每个观测点 `op` 都必须在 `AGENT_OPS` 里。
// 判定与渲染各有一份时会漂移——这里把「登记」做成一次遍历，调用方只消费结果。
import { OPERATORS } from '../../shared/operators.ts'

/** 覆盖表（spec §7.4 + `records.*.verify`）：`scanned` = 本模块真的会扫到这条路径 */
export interface CoveredPath { path: string; scanned: boolean }
export const COVERED_PATHS: readonly CoveredPath[] = [
  { path: 'checkCriteria.*.observable', scanned: true },
  { path: 'predicates.*.{slots,guard}', scanned: true },
  { path: 'outputFormat.checks.*.observable', scanned: true },
  { path: 'records.*.shape.*.when', scanned: true },
  // spec §7.4 未列：4 席的记录级校验（`records.evidenceTriple.verify` 等）也是算子容器
  { path: 'records.*.verify', scanned: true },
  // v2 席描述的节点树由 `walk` 扫（`check-doc-nodes` 的 seat.description 分支），v1 `parts` 不含算子
  { path: 'seat.description.{parts|children}', scanned: true },
  // P4 段节点树（`sections.<段名>`）：同样由 `walk` 扫
  { path: 'sections.*', scanned: true },
  { path: 'must/never/outputs/forms', scanned: false },    // 否：这些段本来就不含算子
] as const

/** 已扫 op 路径的匹配式：判「模型里出现的 op 路径是否被覆盖」；键名可含点（如 `qa.verifiable`），故用 .* */
const SCANNED_RES: readonly RegExp[] = [
  /^checkCriteria\..*\.observable(\[\d+\])?$/,
  /^predicates\..*\.(slots\[\d+\]|guard)$/,
  /^outputFormat\.checks\[\d+\]\.observable$/,
  /^records\..*\.shape\[\d+\]\.when$/,
  /^records\..*\.verify$/,
  /^seat\.description\./,
  /^sections\./,
  // rule 侧不在本表（由 rules/types/schema.ts 的 check 管），但不得报 coverage 误红
  /^when(\.|$)/,
  /^assert\[\d+\]/,
]

/** 收集模型里所有含 op 的路径（对象键路径） */
function collectOpPaths(node: unknown, path: string, out: string[]): void {
  if (Array.isArray(node)) { node.forEach((x, i) => collectOpPaths(x, `${path}[${i}]`, out)); return }
  if (!node || typeof node !== 'object') return
  const rec = node as Record<string, unknown>
  if (typeof rec.op === 'string') { out.push(path); return }
  for (const [k, v] of Object.entries(rec)) collectOpPaths(v, path ? `${path}.${k}` : k, out)
}

/** 单个观测点：路径不带下标（guard / outputFormat.checks 的 observable 是单对象） */
function checkOne(o: unknown, path: string, out: string[]): void {
  if (!o || typeof o !== 'object') return
  const rec = o as Record<string, unknown>
  const op = rec.op
  if (typeof op === 'string' && !Object.hasOwn(OPERATORS, op)) out.push(`UNKNOWN_OPERATOR:${path}:${op}`)
  if (rec.then !== undefined) checkOne(rec.then, `${path}.then`, out)
}

/** 遍历观测点数组：`[i]` 下标 + `then` 嵌套都要看 */
function walkObs(list: unknown, path: string, out: string[]): void {
  if (!Array.isArray(list)) return
  list.forEach((o, i) => checkOne(o, `${path}[${i}]`, out))
}

/**
 * 返回全部未登记算子的错误串（`UNKNOWN_OPERATOR:<path>:<op>`）。
 * 覆盖：`checkCriteria[*].observable`、`predicates[*].slots`、`predicates[*].guard`、`outputFormat.checks[*].observable`、
 * `records[*].shape[*].when`（spec §7.4 四条已扫路径）。
 * `strictCoverage`：模型里出现含 `op` 的路径若不被覆盖表认领 → `UNKNOWN_NODE:coverage:<path>`。
 */
export function assertKnownOps(model: Record<string, unknown>, opts: { strictCoverage?: boolean } = {}): string[] {
  const out: string[] = []
  const cc = model.checkCriteria as Record<string, { observable?: unknown }> | undefined
  for (const [k, c] of Object.entries(cc ?? {})) walkObs(c?.observable, `checkCriteria.${k}.observable`, out)

  const pr = model.predicates as Record<string, { slots?: unknown; guard?: unknown }> | undefined
  for (const [k, p] of Object.entries(pr ?? {})) {
    walkObs(p?.slots, `predicates.${k}.slots`, out)
    if (p?.guard !== undefined) checkOne(p.guard, `predicates.${k}.guard`, out)
  }

  const of = model.outputFormat as { checks?: { observable?: unknown }[] } | undefined
  ;(of?.checks ?? []).forEach((c, i) => checkOne(c?.observable, `outputFormat.checks[${i}].observable`, out))

  const rc = model.records as Record<string, { verify?: unknown; shape?: { when?: unknown }[] }> | undefined
  for (const [k, r] of Object.entries(rc ?? {})) {
    if (r.verify !== undefined) checkOne(r.verify, `records.${k}.verify`, out)
    ;(r.shape ?? []).forEach((s, i) => { if (s.when !== undefined) checkOne(s.when, `records.${k}.shape[${i}].when`, out) })
  }

  if (opts.strictCoverage) {
    const paths: string[] = []
    collectOpPaths(model, '', paths)
    for (const p of paths) if (!SCANNED_RES.some((re) => re.test(p))) out.push(`UNKNOWN_NODE:coverage:${p}`)
  }
  return out
}
