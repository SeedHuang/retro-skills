// trigger.kind 四型守卫（P5 新基线）：逐席读模型 `seat.triggers[].kind`。
//
// 四值的中文判据（本文件是**唯一写死处**，spec §11.5 表只引用不复制）：
//   dispatch  —— 由议长点名派活：说清对象 + 视角 + 动作
//   occasion  —— 某个评审场合需要才起：场合 + 该场合要核的东西
//   moment    —— 某个时机之后必做：时机 + 动作
//   need      —— 当需要某项专门产出时才起：需要 + 产出
// 判 kind 只看模型声明，不由描述句式推断（spec §11.1 R9）；输出附每席 description 前 12 字，供人工抽核贴切度。
// 非议会席名单 = `src/docgen/models/agents/source.ts` 的 `NON_PARL_SEATS`（唯一源）。
//
// 本文件既是入口脚本也是可导入模块：判据在导出的函数里（供单测），打印与退出码只在直接执行时发生
// （`process.argv[1]` 守卫，与 `ledger.ts` 同一写法）。
//
// 输出首行固定：`check-trigger-kind: seats <N> / kinds {...} / bad <n> => ok|fail`；`bad > 0` → exit 1。
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'
import { listSeats, expandModel, NON_PARL_SEATS } from '../../models/agents/source.ts'

export const KIND_ORDER = ['dispatch', 'occasion', 'moment', 'need'] as const
const WHEN_HEAD = 12

// ── 类型面：只描述本守卫读的模型面与输出形状（判据与文案一字不动）──
/** 带码错误：模型读取异常可能带 code */
export interface CodedError extends Error { code?: string }
/** 触发条目：本守卫只读 `kind` */
export type TriggerRead = { kind: string }[]
/** 描述段：本守卫只读 `template` */
export type DescriptionRead = { template?: string }
/** 判红条目 */
export interface BadEntry { seat: string; kind: string; why: string }
/** 模型视图：`expandModel` 的返回（`seat` 段按索引签名落在 unknown，取用处按消费侧收窄） */
export type ModelView = ReturnType<typeof expandModel>
/** 逐席输出行 */
export interface TriggerRow { seat: string; kinds: string; when: string }
/** 一次全席检查的结果 */
export interface TriggerResult { seats: string[]; counts: Record<string, number>; bad: BadEntry[]; rows: TriggerRow[] }

/** 同席触发 kind 去重（保持声明顺序）；无触发 → [] */
export function uniqKinds(triggers: TriggerRead | undefined): string[] {
  return [...new Set((triggers || []).map((t) => t.kind))]
}

/** 单席判定：返回判红原因，合法 → null（不含计数，计数由调用方按四值累加） */
export function judgeKinds(seat: string, uniq: string[], isNonParl: boolean): { kind: string; why: string } | null {
  if (uniq.length !== 1) return { kind: uniq.join('+') || '(missing)', why: '同席触发 kind 不唯一' }
  const kind = uniq[0]
  if (!KIND_ORDER.includes(kind as (typeof KIND_ORDER)[number])) return { kind, why: '不在四值内' }
  if (isNonParl && kind !== 'need') return { kind, why: '非议会席只许 need' }
  return null
}

/** `kinds {dispatch:12,...}` 的正文（不含前缀） */
export function formatKinds(counts: Record<string, number>): string {
  return `{${KIND_ORDER.map((k) => `${k}:${counts[k]}`).join(',')}}`
}

/** 全席检查（不打印、不改退出码） */
export function checkTriggerKind(): TriggerResult {
  const seats = listSeats()
  const counts: Record<string, number> = Object.fromEntries(KIND_ORDER.map((k) => [k, 0]))
  const bad: BadEntry[] = []
  const rows: TriggerRow[] = []
  for (const seat of seats) {
    let m: ModelView
    try {
      m = expandModel(seat)
    } catch (e) {
      const err = e as CodedError
      bad.push({ seat, kind: '(missing)', why: `模型读取失败 ${err.code ?? err.name}` })
      rows.push({ seat, kinds: '(missing)', when: '(模型读取失败)' })
      continue
    }
    const uniq = uniqKinds(m.seat.triggers as TriggerRead | undefined)
    if (uniq.length === 1 && KIND_ORDER.includes(uniq[0] as (typeof KIND_ORDER)[number])) counts[uniq[0]] += 1
    const verdict = judgeKinds(seat, uniq, NON_PARL_SEATS.includes(seat))
    if (verdict) bad.push({ seat, ...verdict })
    const when = String((m.seat.description as DescriptionRead).template || '').slice(0, WHEN_HEAD)
    rows.push({ seat, kinds: uniq.join('+'), when })
  }
  return { seats, counts, bad, rows }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  const r = checkTriggerKind()
  const verdict = r.bad.length > 0 ? 'fail' : 'ok'
  console.log(`check-trigger-kind: seats ${r.seats.length} / kinds ${formatKinds(r.counts)} / bad ${r.bad.length} => ${verdict}`)
  for (const row of r.rows) console.log(`  ${row.seat} ${row.kinds} | ${row.when}`)
  if (r.bad.length > 0) {
    for (const b of r.bad) console.error(`  ${b.seat}: ${String(b.kind)}（${b.why}）`)
    process.exitCode = 1
  }
}
