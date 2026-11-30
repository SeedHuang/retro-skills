// agent 算子登记检查：判据结构里出现的每个观测点 `op` 都必须在 `AGENT_OPS` 里。
// 判定与渲染各有一份时会漂移——这里把「登记」做成一次遍历，调用方只消费结果。
import { AGENT_OPS } from '../../shared/operators.ts'

/** 单个观测点：路径不带下标（guard / outputFormat.checks 的 observable 是单对象） */
function checkOne(o: unknown, path: string, out: string[]): void {
  if (!o || typeof o !== 'object') return
  const rec = o as Record<string, unknown>
  const op = rec.op
  if (typeof op === 'string' && !Object.hasOwn(AGENT_OPS, op)) out.push(`UNKNOWN_OPERATOR:${path}:${op}`)
  if (rec.then !== undefined) checkOne(rec.then, `${path}.then`, out)
}

/** 遍历观测点数组：`[i]` 下标 + `then` 嵌套都要看 */
function walkObs(list: unknown, path: string, out: string[]): void {
  if (!Array.isArray(list)) return
  list.forEach((o, i) => checkOne(o, `${path}[${i}]`, out))
}

/**
 * 返回全部未登记算子的错误串（`UNKNOWN_OPERATOR:<path>:<op>`）。
 * 覆盖：`checkCriteria[*].observable`、`predicates[*].slots`、`predicates[*].guard`、`outputFormat.checks[*].observable`。
 */
export function assertKnownOps(model: Record<string, unknown>): string[] {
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
  return out
}
