// M6 句式节点：主语 + 连接词 + 宾语。
// 连接词是受控枚举，模型只存 id；中文文案由本模块常量表给出，模型不存中文连接词。
// 未知连接词沿用 UNKNOWN_NODE，未知/整句主语沿用 PROSE_VALUE，均不新增错误码。

import { isProseValue } from './prose.ts'
import type { OpArgValue, ValueBase } from './operators.ts'

export const CONNECTORS = ['because', 'therefore', 'unless', 'if', 'and', 'or'] as const
export type ConnectorId = (typeof CONNECTORS)[number]

/** 节点公共面：组合键与叶子键同住一型；未登记键由 validateNode 比对 */
export interface ClauseNodeBase {
  op?: string
  field?: string
  value?: OpArgValue
  values?: string[]
  pattern?: string
  name?: string
  label?: string
  unless?: Node
  clause?: Clause
  anyOf?: Node[]
  allOf?: Node[]
  not?: Node
}

export type Node =
  | (ClauseNodeBase & { op: string })
  | (ClauseNodeBase & { anyOf: Node[] })
  | (ClauseNodeBase & { allOf: Node[] })
  | (ClauseNodeBase & { not: Node })

export type ClauseSubject = Node | { ref: string } | string

export interface Clause {
  kind: 'clause'
  subject: ClauseSubject
  connector: ConnectorId
  object?: ClauseSubject
}

export interface ClauseRenderOptions {
  /** 定义引用渲染：默认直接用 id；接入定义库后传术语文案 */
  renderRef?: (id: string) => string
  /** 节点渲染：由调用方给现有渲染函数；未传时抛错，不静默兜底 */
  renderNode?: (node: Node) => string
}

const CONNECTOR_TEXT: Record<ConnectorId, { position: 'prefix' | 'infix'; text: string }> = {
  because: { position: 'infix', text: '，因为' },
  therefore: { position: 'infix', text: '，所以' },
  unless: { position: 'infix', text: '，除非' },
  if: { position: 'prefix', text: '如果' },
  and: { position: 'infix', text: '，并且' },
  or: { position: 'infix', text: '，或者' },
}

const NODE_KEYS = ['op', 'field', 'value', 'values', 'pattern', 'name', 'label', 'unless', 'clause', 'anyOf', 'allOf', 'not'] as const

function isRef(v: ClauseSubject): v is { ref: string } {
  if (typeof v !== 'object' || v === null) return false
  const o = v as { ref?: ValueBase }
  return typeof o.ref === 'string' && !('op' in o) && !('anyOf' in o) && !('allOf' in o) && !('not' in o)
}

function renderSubject(v: ClauseSubject, opts: ClauseRenderOptions): string {
  if (typeof v === 'string') return v
  if (isRef(v)) return opts.renderRef ? opts.renderRef(v.ref) : v.ref
  if (opts.renderNode) return opts.renderNode(v)
  throw new Error('ClauseNodeRenderNotImplemented')
}

export function renderClause(c: Clause, opts: ClauseRenderOptions = {}): string {
  const t = CONNECTOR_TEXT[c.connector]
  const s = renderSubject(c.subject, opts)
  if (c.object === undefined) return s
  const o = renderSubject(c.object, opts)
  return t.position === 'prefix' ? `${t.text}${s}，${o}` : `${s}${t.text}${o}`
}

function validateNode(node: Node, path: string): string[] {
  const out: string[] = []
  const record = node as ClauseNodeBase
  for (const k of Object.keys(record)) {
    if (!(NODE_KEYS as readonly string[]).includes(k)) out.push(`UNKNOWN_NODE:${path}.${k}`)
  }
  for (const combo of ['anyOf', 'allOf'] as const) {
    const arr = record[combo]
    if (arr === undefined) continue
    if (!Array.isArray(arr) || arr.length === 0) {
      out.push(`UNKNOWN_NODE:${path}.${combo}`)
      continue
    }
    arr.forEach((child, i) => out.push(...validateNode(child, `${path}.${combo}[${i}]`)))
  }
  if (record.not !== undefined) out.push(...validateNode(record.not, `${path}.not`))
  const hasLeaf = typeof record.op === 'string'
  const hasCombo = record.anyOf !== undefined || record.allOf !== undefined || record.not !== undefined
  if (!hasLeaf && !hasCombo) out.push(`UNKNOWN_NODE:${path}`)
  return out
}

function validateSubject(v: ClauseSubject, path: string): string[] {
  if (typeof v === 'string') return isProseValue(v) ? [`PROSE_VALUE:${path}`] : []
  if (isRef(v)) return v.ref.trim() === '' ? [`UNKNOWN_NODE:${path}:ref`] : []
  return validateNode(v, path)
}

export function validateClause(c: Clause, path: string): string[] {
  const out: string[] = []
  if (c.kind !== 'clause') out.push(`UNKNOWN_NODE:${path}:kind`)
  if (!CONNECTORS.includes(c.connector)) out.push(`UNKNOWN_NODE:${path}:connector:${String(c.connector)}`)
  if (c.subject === undefined) out.push(`UNKNOWN_NODE:${path}.subject`)
  else out.push(...validateSubject(c.subject, `${path}.subject`))
  if (c.object !== undefined) out.push(...validateSubject(c.object, `${path}.object`))
  return out
}
