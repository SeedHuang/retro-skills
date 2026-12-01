// spec §4.3 / §6.1：唯一遍历——渲染与收 findings 共用一次遍历。
// 子节点文本用数组传（`parts`），不用分隔符拼串：否则 0 个子节点会切出 1 个空串（幽灵项）。
import { checkArgs, type RefCtx, type ArgSchema } from './args.ts'
import { LAYOUTS, CHILD_RULES, type DocNode, type LayoutNode, type LayoutSpec } from './layouts.ts'

export interface WalkCtx {
  knownOp: (id: string) => boolean
  /** 取算子 args schema（op 节点的参数校验用） */
  opSchema?: (id: string) => ArgSchema | undefined
  opRender?: Record<string, (args: Record<string, unknown>, children: string[]) => string>
  vocab: (table: string, key: string) => string
  refs?: RefCtx
  /** 测试注入用；生产不传，取 LAYOUTS */
  layouts?: Partial<Record<string, LayoutSpec | undefined>>
}

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)
const refsOf = (ctx: WalkCtx): RefCtx => ({ ...(ctx.refs ?? {}), knownOp: ctx.knownOp, opSchema: ctx.opSchema })
const kindOf = (n: DocNode): 'layout' | 'op' | 'both' | 'none' => {
  const hasL = isObj(n) && 'layout' in n
  const hasO = isObj(n) && 'op' in n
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

/** 单节点：返回 { text, findings }；越界/未登记节点不产出文本 */
function visit(node: DocNode, ctx: WalkCtx, path: string): { text: string; findings: string[] } {
  const findings: string[] = []
  const k = kindOf(node)
  if (k === 'both') return { text: '', findings: [`UNKNOWN_NODE:${path}:both`] }
  if (k === 'none') return { text: '', findings: [`UNKNOWN_NODE:${path}:none`] }

  if (k === 'layout') {
    const L = (ctx.layouts ?? LAYOUTS)[(node as LayoutNode).layout]
    if (!L) return { text: '', findings: [`UNKNOWN_LAYOUT:${(node as LayoutNode).layout}`] }
    if (typeof L.render !== 'function') return { text: '', findings: [`MissingComponentData:${L.id}`] }
    findings.push(...checkArgs(L.props, (node as LayoutNode).props ?? {}, `${path}.props`, refsOf(ctx)))
    const kids = (node as LayoutNode).children ?? []
    const rendered: string[] = []
    kids.forEach((kid, i) => {
      if (typeof kid === 'string') { findings.push(`PROSE_VALUE:${path}.children[${i}]`); return }
      if (!childAllowed(L.children, kid)) {
        findings.push(`UNKNOWN_NODE:${path}.children@${L.id}`)
        return
      }
      const r = visit(kid, ctx, `${path}.children[${i}]`)
      findings.push(...r.findings)
      rendered.push(r.text)
    })
    let text: string
    try { text = L.render(rendered, (node as LayoutNode).props ?? {}, ctx) } catch (e) {
      if ((e as { code?: string }).code === 'BAD_ARG') findings.push((e as Error).message)
      else throw e
      text = ''
    }
    return { text, findings }
  }

  const op = (node as { op: string }).op
  if (!ctx.knownOp(op)) return { text: '', findings: [`UNKNOWN_OPERATOR:${op}`] }
  // 参数校验（spec §4.3 判据 4「参数同上」）：schema 取自算子登记，缺 schema 视为无参数
  findings.push(...checkArgs(ctx.opSchema?.(op) ?? {}, (node as { args?: Record<string, unknown> }).args ?? {}, `${path}.args`, refsOf(ctx)))
  const kids = (node as { children?: DocNode[] }).children ?? []
  const rendered: string[] = []
  kids.forEach((kid, i) => {
    if (typeof kid === 'string') { findings.push(`PROSE_VALUE:${path}.children[${i}]`); return }
    if (kindOf(kid) !== 'op') { findings.push(`UNKNOWN_NODE:${path}.children@${op}`); return }
    const r = visit(kid, ctx, `${path}.children[${i}]`)
    findings.push(...r.findings)
    rendered.push(r.text)
  })
  return { text: ctx.opRender?.[op]?.((node as { args?: Record<string, unknown> }).args ?? {}, rendered) ?? '', findings }
}

export function walk(
  nodes: DocNode[],
  ctx: WalkCtx,
  path = '$',
): { text: string; parts: string[]; findings: string[] } {
  const findings: string[] = []
  const parts: string[] = []
  nodes.forEach((n, i) => {
    const r = visit(n, ctx, `${path}[${i}]`)
    findings.push(...r.findings)
    if (r.text !== '') parts.push(r.text)
  })
  return { text: parts.join(''), parts, findings }
}
