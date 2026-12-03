// spec §4.3 / §4.6 / §6.1：唯一遍历——渲染与收 findings 共用一次遍历，同一次产出文本与真值。
// 子节点文本用数组传（`parts`），不用分隔符拼串：否则 0 个子节点会切出 1 个空串（幽灵项）。
// 算子文本只有一个出口：`visit` 直查 `OPERATORS[op].render`，不存在 `ctx.opRender` 注入，也不存在第二套调用路径。
import { checkArgs, MAX_DEPTH, type RefCtx, type ArgSchema } from './args.ts'
import {
  OPERATORS, guardValue, InputTypeError, GUARD_POINT_AGENT,
  type ValueBase, type ValueRecord, type InputRecord, type InputSlot, type OpArg, type RenderCtx,
} from './operators.ts'
import { LAYOUTS, CHILD_RULES, type DocNode, type LayoutNode, type LayoutSpec } from './layouts.ts'

/** 单节点遍历结果：文本 + 真值（无 judge 的叶子为 undefined）+ 归属 + 该子树 findings */
export interface VisitResult {
  text: string
  verdict?: boolean
  origin: string
  findings: string[]
}

/** 段内文本片段：`origin` 为该片段的节点路径（归属下沉用），`[start, end)` 是在整段文本中的区间 */
export interface WalkPart { text: string; origin: string; start: number; end: number }

export interface WalkCtx {
  knownOp: (id: string) => boolean
  /** 取算子 args schema（op 节点的参数校验用） */
  opSchema?: (id: string) => ArgSchema | undefined
  vocab: (table: string, key: string) => string
  refs?: RefCtx
  /** 测试注入用；生产不传，取 LAYOUTS */
  layouts?: Partial<Record<string, LayoutSpec | undefined>>
  /** 算子出句上下文（试点算子的 resolve / vocab / label / model…）；`visit` 会附加 `kids` 后传给 render */
  renderCtx?: Partial<RenderCtx>
  /** 判定输入：agent / rule 算子的 judge 取 `record.*` 这类引用值 */
  input?: InputRecord
}

const isObj = (v: InputSlot | null | undefined): v is ValueRecord => !!v && typeof v === 'object' && !Array.isArray(v)
const isOpNode = (v: ValueBase | null | undefined): v is { op: string; args?: OpArg } =>
  isObj(v) && typeof v.op === 'string' && v.op !== ''
const refsOf = (ctx: WalkCtx): RefCtx => ({ ...(ctx.refs ?? {}), knownOp: ctx.knownOp, opSchema: ctx.opSchema })

/**
 * 算子级归属采集器（spec §5.2）：渲染期间把每个 op 节点出的文本交给回调。
 * 只做观察，不改渲染路径；按同步作用域生效，渲染结束即恢复（attribution 专用）。
 */
let opTextSink: ((op: string, origin: string, text: string) => void) | null = null
export function collectOpTexts<T>(fn: () => T, sink: (op: string, origin: string, text: string) => void): T {
  const prev = opTextSink
  opTextSink = sink
  try {
    return fn()
  } finally {
    opTextSink = prev
  }
}

const kindOf = (n: DocNode): 'layout' | 'op' | 'both' | 'none' => {
  if (!n || typeof n !== 'object') return 'none'
  const hasL = 'layout' in n
  const hasO = 'op' in n
  return hasL && hasO ? 'both' : hasL ? 'layout' : hasO ? 'op' : 'none'
}

function childAllowed(
  mode: 'none' | 'inline' | 'each' | 'block' | { only: readonly string[] },
  child: DocNode,
): boolean {
  if (mode === 'none') return false
  const k = kindOf(child)
  if (mode === 'inline' || mode === 'each') {
    return k === 'op' || (k === 'layout' && CHILD_RULES.INLINE.includes((child as LayoutNode).layout))
  }
  if (mode === 'block') return k === 'layout' && CHILD_RULES.BLOCK.includes((child as LayoutNode).layout)
  return k === 'layout' && mode.only.includes((child as LayoutNode).layout)
}

/** 记录数组的字段投影：`record.items.field` 逐项取字段（模型里 `signature[*]` 这类形态） */
const project = (arr: ValueBase[], k: string): ValueBase[] =>
  arr.flatMap((x) => (isObj(x) ? [x[k]].filter((y): y is ValueBase => y !== null && y !== undefined) : []))

/** 引用取值：`record.a` / `record.a.b` 这类引用按段解析到 `input`；命名空间前缀不是输入对象的键 */
function resolveValue(args: OpArg, input: InputRecord): ValueBase | null | undefined {
  const ref = typeof args.of === 'string' ? args.of : undefined
  if (!ref) return undefined
  const [ns, ...rest] = ref.split('.')
  const seat = input.seat
  const root = (ns === 'seat' && isObj(seat) ? seat : input) as ValueRecord
  return rest.reduce<ValueBase | null | undefined>(
    // 中间段落在记录数组上时逐项投影（与旧 `report` 的取法一致，否则 `record.xs.field` 会取成 undefined）
    (o, k) => (Array.isArray(o) ? project(o, k) as ValueBase : isObj(o) ? o[k] : undefined),
    root,
  )
}

/**
 * finding 里的 `<field>`（spec §6.1）：`of` 第 3 段是字段名；两段时取第 2 段（记录 id）。
 * 只用于错误定位，不参与取值。
 */
function ofField(args: OpArg): string {
  const ref = typeof args.of === 'string' ? args.of : ''
  const parts = ref.split('.')
  return parts.length >= 3 ? parts[2] : (parts[1] ?? ref)
}

/** 单节点遍历。`depth` 是该算子节点自身层级（根 = 1，布局节点不计层） */
export function visit(node: DocNode, ctx: WalkCtx, path = '$', depth = 1): VisitResult {
  const findings: string[] = []
  const k = kindOf(node)
  if (k === 'both') return { text: '', origin: path, findings: [`UNKNOWN_NODE:${path}:both`] }
  if (k === 'none') return { text: '', origin: path, findings: [`UNKNOWN_NODE:${path}:none`] }

  if (k === 'layout') {
    const L = (ctx.layouts ?? LAYOUTS)[(node as LayoutNode).layout]
    if (!L) return { text: '', origin: path, findings: [`UNKNOWN_LAYOUT:${(node as LayoutNode).layout}`] }
    if (typeof L.render !== 'function') return { text: '', origin: `layout:${L.id}`, findings: [`MissingComponentData:${L.id}`] }
    findings.push(...checkArgs(L.props, (node as LayoutNode).props ?? {}, `${path}.props`, refsOf(ctx)))
    const kids = (node as LayoutNode).children ?? []
    const rendered: string[] = []
    kids.forEach((kid, i) => {
      if (typeof kid === 'string') { findings.push(`PROSE_VALUE:${path}.children[${i}]`); return }
      if (!childAllowed(L.children, kid)) {
        findings.push(`UNKNOWN_NODE:${path}.children@${L.id}`)
        return
      }
      const r = visit(kid, ctx, `${path}.children[${i}]`, depth)
      findings.push(...r.findings)
      rendered.push(r.text)
    })
    let text: string
    try { text = L.render(rendered, (node as LayoutNode).props ?? {}, ctx) } catch (e) {
      if ((e as { code?: string }).code === 'BAD_ARG') findings.push((e as Error).message)
      else throw e
      text = ''
    }
    return { text, origin: `layout:${L.id}`, findings }
  }

  const opNode = node as { op: string; args?: OpArg; children?: DocNode[] }
  const op = opNode.op
  if (depth > MAX_DEPTH) return { text: '', origin: path, findings: [`DEPTH_EXCEEDED:${path}`] }
  if (!ctx.knownOp(op)) return { text: '', origin: path, findings: [`UNKNOWN_OPERATOR:${op}`] }
  const args = opNode.args ?? {}
  // 参数校验（spec §4.3 判据 4「参数同上」）：schema 取自算子登记，缺 schema 视为无参数
  findings.push(...checkArgs(ctx.opSchema?.(op) ?? {}, args, `${path}.args`, refsOf(ctx), depth))

  // 子节点：`args` 里的 opNode / opNodeList 与旧式 `children` 走同一条递归，各带自己的 origin
  const kids: VisitResult[] = []
  for (const [key, v] of Object.entries(args)) {
    if (isOpNode(v)) kids.push(visit(v as DocNode, ctx, `${path}.args.${key}`, depth + 1))
    else if (Array.isArray(v)) {
      v.forEach((x, i) => { if (isOpNode(x)) kids.push(visit(x as DocNode, ctx, `${path}.args.${key}[${i}]`, depth + 1)) })
    }
  }
  ;(opNode.children ?? []).forEach((kid, i) => {
    if (typeof kid === 'string') { findings.push(`PROSE_VALUE:${path}.children[${i}]`); return }
    if (kindOf(kid) !== 'op') { findings.push(`UNKNOWN_NODE:${path}.children@${op}`); return }
    kids.push(visit(kid, ctx, `${path}.children[${i}]`, depth + 1))
  })
  for (const kid of kids) findings.push(...kid.findings)

  const spec = OPERATORS[op]
  // 登记表是算子文本的唯一来源：`knownOp` 只是上下文缓存，二者不一致时以登记表为准
  if (!spec) return { text: '', origin: path, findings: [...findings, `UNKNOWN_OPERATOR:${op}`] }
  let text = ''
  try {
    // 无 `render` = 该算子只判不出句（句面已交 `sayBy` 指向的出句算子）
    const out = typeof spec.render === 'function' ? spec.render(args as never, { ...(ctx.renderCtx ?? {}), kids } as never) : ''
    text = typeof out === 'string' ? out : ''
  } catch (e) {
    if ((e as { code?: string }).code === 'BAD_ARG') findings.push((e as Error).message)
    else throw e
  }
  // `not` 的文本来自子算子的 `renderNeg`；缺失或纯空白 = 不会说这句话（B-11），不渲染半句
  if (spec.compose === 'not' && text.trim() === '') {
    findings.push(`NEG_UNSUPPORTED:${path}`)
    text = ''
  }

  let verdict: boolean | undefined
  if (spec.compose) {
    const vs = kids.map((x) => x.verdict)
    if (vs.some((x) => x === undefined)) findings.push(`JUDGE_MISSING:${path}`)
    else verdict = spec.judge!(vs as boolean[], args)
  } else if (typeof spec.judge === 'function' && ctx.input) {
    // 运行时守卫（spec §8.1）：入参类型不符 → 该观测点 false + finding，不中断其余节点
    const value = resolveValue(args, ctx.input)
    try {
      guardValue(value, spec.accepts, GUARD_POINT_AGENT, ofField(args))
      verdict = spec.judge(value as ValueBase, args, ctx.input)
    } catch (e) {
      if (!(e instanceof InputTypeError)) throw e
      findings.push(`INPUT_TYPE_MISMATCH:${e.point}:${e.field}`)
      verdict = false
    }
  }
  opTextSink?.(op, path, text)
  return { text, verdict, origin: path, findings }
}

export function walk(
  nodes: DocNode[],
  ctx: WalkCtx,
  path = '$',
): { text: string; parts: WalkPart[]; findings: string[] } {
  const findings: string[] = []
  const parts: WalkPart[] = []
  let text = ''
  nodes.forEach((n, i) => {
    const r = visit(n, ctx, `${path}[${i}]`)
    findings.push(...r.findings)
    if (r.text !== '') {
      parts.push({ text: r.text, origin: r.origin, start: text.length, end: text.length + r.text.length })
      text += r.text
    }
  })
  return { text, parts, findings }
}
