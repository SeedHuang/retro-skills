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
// 输出首行固定：`check-trigger-kind: seats <N> / kinds {...} / bad <n> => ok|fail`；`bad > 0` → exit 1。
import { listSeats, expandModel, NON_PARL_SEATS } from '../../models/agents/source.ts'

const KIND_ORDER = ['dispatch', 'occasion', 'moment', 'need']
const WHEN_HEAD = 12

// ── 类型面：只描述本守卫读的模型面与输出形状（判据与文案一字不动）──
/** 带码错误：模型读取异常可能带 code */
interface CodedError extends Error { code?: string }
/** 触发条目：本守卫只读 `kind` */
type TriggerRead = { kind: string }[];
/** 描述段：本守卫只读 `template` */
type DescriptionRead = { template?: string };
/** 判红条目 */
interface BadEntry { seat: string; kind: string; why: string }
/** 模型视图：`expandModel` 的返回（`seat` 段按索引签名落在 unknown，取用处按消费侧收窄） */
type ModelView = ReturnType<typeof expandModel>

const seats = listSeats()
const counts: Record<string, number> = Object.fromEntries(KIND_ORDER.map((k) => [k, 0]))
const bad: BadEntry[] = []
const models = new Map<string, ModelView>()
for (const seat of seats) {
  let m: ModelView
  try {
    m = expandModel(seat)
  } catch (e) {
    const err = e as CodedError
    bad.push({ seat, kind: '(missing)', why: `模型读取失败 ${err.code ?? err.name}` })
    continue
  }
  models.set(seat, m)
  const kinds = ((m.seat.triggers as TriggerRead | undefined) || []).map((t) => t.kind)
  const uniq = [...new Set(kinds)]
  if (uniq.length !== 1) {
    bad.push({ seat, kind: uniq.join('+') || '(missing)', why: '同席触发 kind 不唯一' })
    continue
  }
  const kind = uniq[0]
  if (KIND_ORDER.includes(kind)) counts[kind] += 1
  if (!KIND_ORDER.includes(kind)) bad.push({ seat, kind, why: '不在四值内' })
  else if (NON_PARL_SEATS.includes(seat) && kind !== 'need') bad.push({ seat, kind, why: '非议会席只许 need' })
}

const kindsText = `{${KIND_ORDER.map((k) => `${k}:${counts[k]}`).join(',')}}`
const verdict = bad.length > 0 ? 'fail' : 'ok'
console.log(`check-trigger-kind: seats ${seats.length} / kinds ${kindsText} / bad ${bad.length} => ${verdict}`)
for (const seat of seats) {
  const m = models.get(seat)
  if (!m) {
    console.log(`  ${seat} (missing) | (模型读取失败)`)
    continue
  }
  const when = String((m.seat.description as DescriptionRead).template || '').slice(0, WHEN_HEAD)
  const kinds = [...new Set(((m.seat.triggers as TriggerRead | undefined) || []).map((t) => t.kind))].join('+')
  console.log(`  ${seat} ${kinds} | ${when}`)
}
if (bad.length > 0) {
  for (const b of bad) console.error(`  ${b.seat}: ${String(b.kind)}（${b.why}）`)
  process.exitCode = 1
}
