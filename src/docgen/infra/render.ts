// infra/render.mjs —— 段装配 → Block[] → 文本（spec §4.3）
// 不补尾换行（D5）；段返回非数组直接 InvalidArgs，未知类型直接失败（不兜底）。
import { loadModel, loadShared, readJson, expandModel } from './load.ts'
import { detect } from './types.ts'
import { renderBlocks, type Block } from '@seedhuang/retro-skills-utils/markdown'
import { walk } from '../models/shared/walk.ts'
import { OPERATORS } from '../models/shared/operators.ts'
import { SEATS } from '../builders/agents/policy/definitions/seats.ts'
import { TIERS } from '../builders/agents/policy/definitions/tiers.ts'

// kind 声明的最小面（本模块只读这几项；`name` / `dir` / `dataDir` 供 load 侧定位数据根）
// 模型 / 共享层 / 辅助三面的具体形状由各领域给出：本模块只把三者原样转发给段函数，
// 故三面随 kind 一并推断（不在此处收窄成 Record，领域视图才能与段函数签名接合）。
// 段返回值按 `unknown` 收：未迁段仍产 raw 行数组，`Block[]` 与行数组共用同一条装配路径。
interface KindDecl<MV extends Record<string, unknown>, SV extends Record<string, unknown>, HV> {
  name: string
  dir: string
  dataDir: string
  layout: (type: string) => string[]
  makeHelpers?: (M: MV, shared: SV) => HV
  sections?: Record<string, (M: MV, shared: SV, helpers: HV) => unknown>
}

// 带码错误：`code` 与退出码由调用点给定
interface RenderError extends Error { code: string; exitCode: number }

function fail(code: string, message: string | undefined, exitCode: number): RenderError {
  const e = new Error(message ?? code) as RenderError
  e.code = code
  e.exitCode = exitCode
  return e
}

/** 单条装配路径：模型 / 共享层已就位，这里只判类型、按 layout 跑段、收 Block[] */
function assemble<MV extends Record<string, unknown>, SV extends Record<string, unknown>, HV>(
  kind: KindDecl<MV, SV, HV>,
  M: MV,
  shared: SV,
) {
  const { type, findings } = detect(kind, M)
  if (type === null) throw fail(findings[0].code, findings[0].message, 1)

  const names = kind.layout(type)
  // 无 makeHelpers 的 kind 其段函数不读辅助（运行期仍原样传 `{}`，与改造前同形）
  const h = kind.makeHelpers ? kind.makeHelpers(M, shared) : ({} as HV)
  const blocks: Block[] = []
  for (const name of names) {
    const section = kind.sections?.[name]
    if (!section) throw fail('MissingComponentData', `${kind.name}: layout 指向未注册段 ${name}`, 2)
    const out = section(M, shared, h)
    if (!Array.isArray(out)) throw fail('InvalidArgs', `${kind.name}: 段 ${name} 必须返回 Block[]`, 2)
    blocks.push(...out)
  }
  const text = renderBlocks(blocks)
  return { type, text, lines: text.split('\n').length }
}

export function renderModel<MV extends Record<string, unknown>, SV extends Record<string, unknown>, HV>(kind: KindDecl<MV, SV, HV>, id: string) {
  // 盘上 json / 共享层即本 kind 的两面视图：形状由领域侧的段函数与辅助声明，本模块不读其内部
  const M = loadModel(kind, id) as MV
  const shared = loadShared(kind) as SV
  return assemble(kind, M, shared)
}

/**
 * 按模型文件路径渲染（技能脚本入口）：模型可不在本 kind 的数据根下，`shared` 可覆盖共享层。
 * 与 `renderModel(kind, id)` 共用同一条装配路径，两条入口对同一模型必须同字节。
 */
export function renderModelFrom<MV extends Record<string, unknown>, SV extends Record<string, unknown>, HV>(
  kind: KindDecl<MV, SV, HV>,
  { modelPath, shared }: { modelPath: string; shared?: Record<string, unknown> },
) {
  const own = readJson(modelPath)
  const s = (shared ?? loadShared(kind)) as SV
  // 展开走 `load.expandModel`（与 `loadModel` 同一缺省），领域侧收窄的入参在那里收口
  const M = expandModel(kind as never, own, s as Record<string, unknown>) as MV
  return assemble(kind, M, s)
}

export function renderText<MV extends Record<string, unknown>, SV extends Record<string, unknown>, HV>(kind: KindDecl<MV, SV, HV>, id: string) {
  return renderModel(kind, id).text
}

// ── 席描述分流（spec §5.1）：`descriptionOf` 是唯一「以分流为目的」读 `schemaVersion` 的函数 ──

type Json = Record<string, unknown>

/** 共享层词表取表：repeat/moment 在 `shared.vocab`，scenes 在 `shared.timing.scenes`，其余为顶层表 */
function sharedTable(shared: Json, t: string): Record<string, string> {
  if (t === 'repeat' || t === 'moment') return ((shared.vocab as Record<string, Record<string, string>> | undefined)?.[t]) ?? {}
  if (t === 'scenes') return ((shared.timing as Record<string, Record<string, string>> | undefined)?.scenes) ?? {}
  return (shared[t] ?? {}) as Record<string, string>
}

/** 算子出句适配：把登记的 render 包成 walk 需要的 `(args, children) => string` */
function opRenderOf(model: Json, shared: Json, extra: Record<string, unknown> = {}) {
  const resolve = (p: string): unknown => {
    const [ns, ...rest] = p.split('.')
    const root = ns === 'trigger' ? ((model.seat as { triggers?: unknown[] } | undefined)?.triggers ?? [])[0] : ns === 'seat' ? model.seat : model
    return rest.reduce<unknown>((o, k) => (o as Json | undefined)?.[k], root)
  }
  const vocab = (t: string, k: string) => sharedTable(shared, t)[k] ?? k
  const label = (kind: string, ref: string) => {
    const segs = String(ref).split('.')
    const key = segs[segs.length - 1]
    if (kind === 'seat' || segs[0] === 'seat') return (SEATS as Record<string, { display?: string }>)[key]?.display ?? key
    return sharedTable(shared, kind)[key] ?? key
  }
  const tier = (model.seat as { tier?: string } | undefined)?.tier
  const ctx = {
    resolve, vocab, label,
    seatDescription: () => descriptionOf(model, shared),
    tools: () => (TIERS as Record<string, string[]>)[String(tier)] ?? [],
    ...extra,
  }
  const out: Record<string, (args: Record<string, unknown>, children: string[]) => string> = {}
  for (const [id, o] of Object.entries(OPERATORS)) out[id] = (args) => o.render(args as never, ctx as never)
  return out
}

/** 模型字段路径白名单：`seat.*` + 首个触发的键（`path` 类型参数用） */
function pathsOf(model: Json): Set<string> {
  const out = new Set<string>()
  for (const k of Object.keys((model.seat as Json | undefined) ?? {})) out.add(`seat.${k}`)
  for (const k of Object.keys((((model.seat as { triggers?: Json[] } | undefined)?.triggers ?? [])[0]) ?? {})) out.add(`trigger.${k}`)
  return out
}

/** v1 席描述（原 `sections.ts` 的 seatDesc 逻辑，逐字搬入：元素式触发填槽，具名式拼触发短语） */
function v1Description(model: Json, shared: Json): string {
  const seat = (model.seat ?? {}) as { triggers?: Json[]; description?: Json }
  const d = seat.description ?? {}
  const ts = seat.triggers ?? []
  const one = ts[0] ?? {}
  const parts = (d.parts ?? []) as (string | { slot: string })[]
  const renderParts = (fill: Record<string, string>) =>
    parts.map((p) => (typeof p === 'string' ? p : (fill[String(p.slot)] ?? ''))).join('')
  const isElement = ts.length === 1 && (one.objects || one.perspective || one.action || one.timing || one.schedule)
  if (isElement) {
    const pre = (s: string) => (/^[A-Za-z0-9]/.test(s) ? ' ' : '') + s
    const timing = one.timing as { repeat: string; scene: string; moment: string } | undefined
    return renderParts({
      objects: pre(((one.objects as string[] | undefined) ?? []).map((o) => sharedTable(shared, 'objectKinds')[o] || o).join(String(d.joiner ?? '、'))),
      perspective: pre(sharedTable(shared, 'perspectives')[String(one.perspective)] || String(one.perspective ?? '')),
      scope: String(one.scope ?? ''),
      action: sharedTable(shared, 'actions')[String(one.action)] || String(one.action ?? ''),
      timing: timing
        ? sharedTable(shared, 'repeat')[timing.repeat] + sharedTable(shared, 'scenes')[timing.scene] + sharedTable(shared, 'moment')[timing.moment] + '后'
        : '',
      schedule: sharedTable(shared, 'schedules')[String(one.schedule)] || String(one.schedule ?? ''),
    })
  }
  const phrase = ts.map((x) => String(x.text || sharedTable(shared, 'triggerPhrases')[String(x.id)] || x.id))
  const joined = phrase.length > 1
    ? phrase.slice(0, -1).join(d.joiner as string) + String(d.lastJoiner) + phrase.at(-1)
    : phrase[0]
  return renderParts({ triggers: joined as string })
}

/**
 * 席描述（`seat.description`）的唯一入口：
 * v1 读 `parts` 模板；v2 走 `walk`（节点树 → 文本）；未知版本与双源都按码抛错（exit 1）。
 */
export function descriptionOf(model: Json, shared: Json = {}): string {
  const v = (model.schemaVersion ?? 1) as number
  if (v !== 1 && v !== 2) {
    const e = fail('UNKNOWN_VERSION', `UNKNOWN_VERSION:${String(v)}`, 1)
    throw e
  }
  const d = ((model.seat as { description?: Json } | undefined)?.description ?? {}) as Json
  if (Array.isArray(d.parts) && ('layout' in d || 'children' in d)) throw fail('DUAL_SOURCE', 'DUAL_SOURCE:seat.description', 1)
  if (v === 1) return v1Description(model, shared)
  return walk([d as never], {
    knownOp: (id) => !!OPERATORS[id],
    opSchema: (id) => OPERATORS[id]?.args,
    opRender: opRenderOf(model, shared),
    vocab: (t, k) => sharedTable(shared, t)[k] ?? k,
    refs: { paths: pathsOf(model) },
  }).text
}

/** 段节点树 → 文本（P4 按段迁移用）：与席描述共用同一个 walk 与算子出句适配 */
export function sectionOf(model: Json, shared: Json, tree: Json, extra: Record<string, unknown> = {}): string {
  return walk([tree as never], {
    knownOp: (id) => !!OPERATORS[id],
    opSchema: (id) => OPERATORS[id]?.args,
    opRender: opRenderOf(model, shared, extra),
    vocab: (t, k) => sharedTable(shared, t)[k] ?? k,
    refs: { paths: pathsOf(model) },
  }).text
}
