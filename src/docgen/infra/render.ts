// infra/render.mjs —— 段装配 → Block[] → 文本（spec §4.3）
// 不补尾换行（D5）；段返回非数组直接 InvalidArgs，未知类型直接失败（不兜底）。
import { loadModel, loadShared, readJson, expandModel } from './load.ts'
import { detect } from './types.ts'
import { renderBlocks, blank, type Block } from '@seedhuang/retro-skills-utils/markdown'
import { walk, visit } from '../models/shared/walk.ts'
import { opText } from '../models/shared/op-text.ts'
import {
  OPERATORS,
  type Observable, type RenderCtx, type ValueBase, type ValueRecord,
} from '../models/shared/operators.ts'
import { SEATS } from '../builders/agents/policy/definitions/seats.ts'
import { TIERS } from '../builders/agents/policy/definitions/tiers.ts'

/** 段函数返回面：已迁段给 `Block[]`，未迁段给行数组；两条形态共用同一条装配路径 */
type SectionReturn = Block[] | string[]

// kind 声明的最小面（本模块只读这几项；`name` / `dir` / `dataDir` 供 load 侧定位数据根）
// 模型 / 共享层 / 辅助三面的具体形状由各领域给出：本模块只把三者原样转发给段函数，
// 故三面随 kind 一并推断（不在此处收窄成具名视图，领域视图才能与段函数签名接合）。
interface KindDecl<MV extends object, SV extends object, HV> {
  name: string
  dir: string
  dataDir: string
  layout: (type: string) => string[]
  makeHelpers?: (M: MV, shared: SV) => HV
  sections?: Record<string, (M: MV, shared: SV, helpers: HV) => SectionReturn>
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
function assemble<MV extends object, SV extends object, HV>(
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
    if (out.length === 0) continue                       // 空段静默跳过（可选节 when 不满足同此路）
    if (blocks.length > 0) blocks.push(blank())          // 节间恰好一个空行：归装配器
    blocks.push(...(out as Block[]))
  }
  const body = renderBlocks(blocks)
  const text = body.endsWith('\n') ? body : `${body}\n`  // 文末恰好一个换行：归装配器
  return { type, text, lines: text.split('\n').length }
}

export function renderModel<MV extends object, SV extends object, HV>(kind: KindDecl<MV, SV, HV>, id: string) {
  // 盘上 json / 共享层即本 kind 的两面视图：形状由领域侧的段函数与辅助声明，本模块不读其内部
  const M = loadModel(kind, id) as MV
  const shared = loadShared(kind) as SV
  return assemble(kind, M, shared)
}

/**
 * 按模型文件路径渲染（技能脚本入口）：模型可不在本 kind 的数据根下，`shared` 可覆盖共享层。
 * 与 `renderModel(kind, id)` 共用同一条装配路径，两条入口对同一模型必须同字节。
 */
export function renderModelFrom<MV extends object, SV extends object, HV>(
  kind: KindDecl<MV, SV, HV>,
  { modelPath, shared }: { modelPath: string; shared?: ValueRecord },
) {
  const own = readJson(modelPath)
  const s = (shared ?? loadShared(kind)) as SV
  // 展开走 `load.expandModel`（与 `loadModel` 同一缺省），领域侧收窄的入参在那里收口
  const M = expandModel(kind, own, s as ValueRecord) as MV
  return assemble(kind, M, s)
}

export function renderText<MV extends object, SV extends object, HV>(kind: KindDecl<MV, SV, HV>, id: string) {
  return renderModel(kind, id).text
}

// ── 席描述分流（spec §5.1）：`descriptionOf` 是唯一「以分流为目的」读 `schemaVersion` 的函数 ──

/** 模型 / 共享层的读取面：具名递归记录（`ValueRecord` 是模型值域的唯一记录类型） */
const isRecord = (v: ValueBase | null | undefined): v is ValueRecord =>
  !!v && typeof v === 'object' && !Array.isArray(v)

/** 共享层词表取表：repeat/moment 在 `shared.vocab`，scenes 在 `shared.timing.scenes`，其余为顶层表 */
export function sharedTable(shared: ValueRecord, t: string): Record<string, string> {
  if (t === 'repeat' || t === 'moment') return ((shared.vocab as Record<string, Record<string, string>> | undefined)?.[t]) ?? {}
  if (t === 'scenes') return ((shared.timing as Record<string, Record<string, string>> | undefined)?.scenes) ?? {}
  return (shared[t] ?? {}) as Record<string, string>
}

/** 算子出句上下文：`visit` 会把 `kids` 附加到这个对象上再交给 `render`（不再做 `(args, children) => string` 的二次包装） */
export function pilotCtxOf(model: ValueRecord, shared: ValueRecord, extra: Partial<RenderCtx> = {}): RenderCtx {
  const resolve = (p: string): ValueBase | undefined => {
    const [ns, ...rest] = p.split('.')
    const seat = model.seat
    const root: ValueBase | null | undefined = ns === 'trigger'
      ? (isRecord(seat) && Array.isArray(seat.triggers) ? seat.triggers[0] : undefined)
      : ns === 'seat' ? seat : model
    return rest.reduce<ValueBase | undefined>((o, k) => (isRecord(o) ? o[k] ?? undefined : undefined), root as ValueBase | undefined)
  }
  const vocab = (t: string, k: string) => sharedTable(shared, t)[k] ?? k
  const label = (kind: string, ref: string) => {
    const segs = String(ref).split('.')
    const key = segs[segs.length - 1]
    if (kind === 'seat' || segs[0] === 'seat') return (SEATS as Record<string, { display?: string }>)[key]?.display ?? key
    return sharedTable(shared, kind)[key] ?? key
  }
  const tier = isRecord(model.seat) ? model.seat.tier : undefined
  const records = (isRecord(model.records) ? model.records : {}) as Record<string, { label?: string; shape?: { id: string; label?: string }[] }>
  // 嵌套观测点（`whenEq.then` / `whenEmpty.then`）仍走同一个 `visit`：不自建第二条渲染路径
  const renderObs = (o: Observable): string => {
    const { op, ...args } = o
    return visit({ op, args } as never, {
      knownOp: (id: string) => !!OPERATORS[id],
      opSchema: (id: string) => OPERATORS[id]?.args,
      vocab,
      renderCtx: ctx,
      refs: { paths: pathsOf(model) },
    }).text
  }
  const core: RenderCtx = {
    resolve, vocab, label, renderObs,
    // 观测点算子的字段/记录标签：与 sections.ts 的 helpers 同口径（同一份模型），供 visit 里 agent 算子出句
    fieldLabel: (rec: string, f?: string) => records[rec]?.shape?.find((x) => x.id === f)?.label ?? f,
    recLabel: (id: string) => records[id]?.label ?? id,
    model: () => model,
    seatDescription: () => opText('statementTextSeatRole', {
      text: descriptionOf(model, shared),
      markers: ['当', '不用于'],
    }),
    tools: () => (TIERS as Record<string, string[]>)[String(tier)] ?? [],
  }
  const ctx: RenderCtx = Object.assign(core, extra)
  return ctx
}

/** 模型字段路径白名单：`seat.*` + 首个触发的键（`path` 类型参数用） */
export function pathsOf(model: ValueRecord): Set<string> {
  const out = new Set<string>()
  const seat = model.seat
  if (isRecord(seat)) for (const k of Object.keys(seat)) out.add(`seat.${k}`)
  const triggers = isRecord(seat) && Array.isArray(seat.triggers) ? seat.triggers : []
  const first = triggers[0]
  if (isRecord(first)) for (const k of Object.keys(first)) out.add(`trigger.${k}`)
  return out
}

/**
 * 席描述（`seat.description`）的唯一入口：
 * 只走 `walk`（节点树 → 文本）；v1 的 `parts` 模板已随 P4 收口退场（TC-88），
 * 缺省版本按 1 报 `UNKNOWN_VERSION`；双源同样按码抛错（exit 1）。
 */
export function descriptionOf(model: ValueRecord, shared: ValueRecord = {}): string {
  const v = (model.schemaVersion ?? 1) as number
  if (v !== 2) throw fail('UNKNOWN_VERSION', `UNKNOWN_VERSION:${String(v)}`, 1)
  const d: ValueRecord = isRecord(model.seat) && isRecord(model.seat.description) ? model.seat.description : {}
  if (Array.isArray(d.parts) && ('layout' in d || 'children' in d)) throw fail('DUAL_SOURCE', 'DUAL_SOURCE:seat.description', 1)
  return walk([d as never], {
    knownOp: (id) => !!OPERATORS[id],
    opSchema: (id) => OPERATORS[id]?.args,
    renderCtx: pilotCtxOf(model, shared),
    vocab: (t, k) => sharedTable(shared, t)[k] ?? k,
    refs: { paths: pathsOf(model) },
  }).text
}

/** 段节点树 → 文本（P4 按段迁移用）：与席描述共用同一个 walk 与算子出句适配 */
export function sectionOf(model: ValueRecord, shared: ValueRecord, tree: ValueRecord, extra: Partial<RenderCtx> = {}): string {
  return walk([tree as never], {
    knownOp: (id) => !!OPERATORS[id],
    opSchema: (id) => OPERATORS[id]?.args,
    renderCtx: pilotCtxOf(model, shared, extra),
    vocab: (t, k) => sharedTable(shared, t)[k] ?? k,
    refs: { paths: pathsOf(model) },
  }).text
}
