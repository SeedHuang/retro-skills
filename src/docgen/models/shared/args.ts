// spec §4.4 参数 schema 语言：类型收敛后的 13 类算子参数 + 布局 props 的 `fields`。
// 零裸串：`args` / `props` 里不得出现字面自然语言；唯一文本节点是 `term`（词表 id）。
// 本批删掉 `raw` / `op` / `args` 三个逃逸口：它们让 schema 在组合处失能（`raw` 全放行、
// `op` 只存 id、`args` 无 schema 即放行）。`fields` 只服务布局 props 的键行（frontmatter），
// 算子参数一律用 `opNodeList`——`fields` 里原有的 `op` 子递归（第二份递归实现）已删。
// 校验面收的是模型 JSON 的原始值（值域基类 + `null`）：比 `OpArgValue` 宽一层，
// 因为门要能对「非法形状」报 BAD_ARG，而不是先被类型挡在门外。
import type { ValueBase, ValueRecord } from './operators.ts'

export type ArgType = 'string' | 'number' | 'boolean' | 'string[]' | 'number[]'
  | 'enum' | 'ref' | 'ref[]' | 'term' | 'term[]' | 'path'
  | 'literal' | 'opNode' | 'opNodeList'
  /** 布局 props 专用（`[{ key }]` 键行）；算子参数不得使用 */
  | 'fields'
export type RefNamespace = 'trigger' | 'seat' | 'duty' | 'shared' | 'record'
export interface ArgSpec {
  type: ArgType
  required?: boolean
  of?: readonly string[]
  namespace?: RefNamespace
  schema?: ArgSchema
}
export type ArgSchema = Record<string, ArgSpec>
export interface RefCtx {
  seat?: Set<string>; trigger?: Set<string>; duty?: Set<string>; record?: Set<string>
  shared?: Map<string, true>
  /** `term` / `term[]` 的合法词表 id 集（`has()` 校验用；与 `WalkCtx.vocab` 的函数不同名同物） */
  vocabSet?: Set<string>
  /** 模型内字段路径白名单（`path` 类型用），如 `trigger.timing` */
  paths?: Set<string>
  /** op 位与 fields.op 用：算子是否登记 */
  knownOp?: (id: string) => boolean
  /** fields.op 用：取算子 args schema，递归校验 */
  opSchema?: (id: string) => ArgSchema | undefined
  /** 参数模式（spec §5.1）：legacy = 旧类型只告警，strict = 旧类型即红；缺省按 legacy */
  paramMode?: 'legacy' | 'strict'
}

/** 算子嵌套深度上限（根算子 = 第 1 层，布局节点不计层）：schema 侧与运行期共用这一个常量 */
export const MAX_DEPTH = 32

/** 已废止的参数类型：schema 里再出现即报 `DEPRECATED_ARG_TYPE`（strict 下为 `BAD_ARG`） */
const DEPRECATED_TYPES: readonly string[] = ['raw', 'op', 'args']

const isObj = (v: ValueBase | null | undefined): v is ValueRecord => !!v && typeof v === 'object' && !Array.isArray(v)

function checkRef(v: ValueBase | null | undefined, a: ArgSpec, path: string, ctx: RefCtx): string[] {
  if (typeof v !== 'string') return [`BAD_ARG:${path}`]
  const parts = v.split('.')
  if (parts[0] !== a.namespace) return [`BAD_ARG:${path}`]
  if (a.namespace === 'shared') {
    if (parts.length !== 3) return [`BAD_ARG:${path}`]
    // 上下文没给 shared 表时只判形状（3 段）：实体存在性由提供该表的调用方负责
    return !ctx.shared || ctx.shared.has(`${parts[1]}.${parts[2]}`) ? [] : [`BAD_ARG:${path}`]
  }
  // `record` 允许 2 段（整条记录）或 3 段（记录 + 字段）：记录 id 必须在 `ctx.record` 里，字段名只要求非空
  if (a.namespace === 'record') {
    if (parts.length !== 2 && parts.length !== 3) return [`BAD_ARG:${path}`]
    if (!ctx.record?.has(parts[1])) return [`BAD_ARG:${path}`]
    if (parts.length === 3 && parts[2] === '') return [`BAD_ARG:${path}`]
    return []
  }
  if (parts.length !== 2) return [`BAD_ARG:${path}`]
  const table = ctx[a.namespace as 'seat' | 'trigger' | 'duty' | 'record']
  return table?.has(parts[1]) ? [] : [`BAD_ARG:${path}`]
}

function checkTerm(v: ValueBase | null | undefined, path: string, ctx: RefCtx): string[] {
  if (typeof v !== 'string') return [`BAD_ARG:${path}`]
  return ctx.vocabSet?.has(v) ? [] : [`BAD_ARG:${path}`]
}

/**
 * 单个算子节点：顶层只许 `op` / `args`，`args` 按算子登记的 schema 递归。
 * `depth` 是该节点自身的层级（根 = 1）；子算子由 `checkArgs` 以 `depth + 1` 进入。
 */
export function checkOpNode(v: ValueBase | null | undefined, path: string, ctx: RefCtx, depth: number): string[] {
  if (depth > MAX_DEPTH) return [`DEPTH_EXCEEDED:${path}`]
  if (!isObj(v)) return [`BAD_OP_NODE:${path}`]
  const op = v.op
  if (typeof op !== 'string' || op === '') return [`BAD_OP_NODE:${path}`]
  const out: string[] = []
  for (const k of Object.keys(v)) if (!['op', 'args'].includes(k)) out.push(`BAD_OP_NODE:${path}.${k}`)
  if (!(ctx.knownOp ?? (() => false))(op)) {
    out.push(`UNKNOWN_OPERATOR:${path}:${op}`)
    return out
  }
  if (v.args === undefined) return out
  if (!isObj(v.args)) { out.push(`BAD_ARG:${path}.args`); return out }
  out.push(...checkArgs(ctx.opSchema?.(op) ?? {}, v.args, `${path}.args`, ctx, depth))
  return out
}

function checkOne(a: ArgSpec, v: ValueBase | null | undefined, path: string, ctx: RefCtx, depth: number): string[] {
  const t: string = a.type
  if (DEPRECATED_TYPES.includes(t)) {
    return [`${ctx.paramMode === 'strict' ? 'BAD_ARG' : 'DEPRECATED_ARG_TYPE'}:${path}`]
  }
  switch (a.type) {
    case 'path': return typeof v === 'string' && ctx.paths?.has(v) ? [] : [`BAD_ARG:${path}`]
    case 'string': return typeof v === 'string' ? [] : [`BAD_ARG:${path}`]
    case 'number': return typeof v === 'number' && Number.isFinite(v) ? [] : [`BAD_ARG:${path}`]
    case 'boolean': return typeof v === 'boolean' ? [] : [`BAD_ARG:${path}`]
    case 'literal':
      return typeof v === 'string' || typeof v === 'boolean' || (typeof v === 'number' && Number.isFinite(v))
        ? [] : [`BAD_ARG:${path}`]
    case 'string[]': return Array.isArray(v) && v.every((x) => typeof x === 'string') ? [] : [`BAD_ARG:${path}`]
    case 'number[]': return Array.isArray(v) && v.every((x) => typeof x === 'number') ? [] : [`BAD_ARG:${path}`]
    case 'enum': return a.of?.includes(v as string) ? [] : [`BAD_ARG:${path}`]
    case 'ref': return checkRef(v, a, path, ctx)
    case 'ref[]':
      if (!Array.isArray(v)) return [`BAD_ARG:${path}`]
      return v.flatMap((x, i) => checkRef(x, a, `${path}[${i}]`, ctx))
    case 'term': return checkTerm(v, path, ctx)
    case 'term[]':
      if (!Array.isArray(v)) return [`BAD_ARG:${path}`]
      return v.flatMap((x, i) => checkTerm(x, `${path}[${i}]`, ctx))
    case 'opNode': return checkOpNode(v, path, ctx, depth + 1)
    case 'opNodeList':
      if (!Array.isArray(v)) return [`BAD_ARG:${path}`]
      return v.flatMap((x, i) => checkOpNode(x, `${path}[${i}]`, ctx, depth + 1))
    case 'fields': {
      if (!Array.isArray(v)) return [`BAD_ARG:${path}`]
      const out: string[] = []
      v.forEach((item, i) => {
        if (!isObj(item)) { out.push(`BAD_ARG:${path}[${i}]`); return }
        for (const k of Object.keys(item)) if (k !== 'key') out.push(`UNKNOWN_KEY:${path}[${i}].${k}`)
        if (typeof item.key !== 'string' || item.key.trim() === '') out.push(`BAD_ARG:${path}[${i}].key:missing`)
      })
      return out
    }
  }
}

/** `depth`：当前容器所处的算子层级（根算子的父容器 = 0，故根算子在 `checkOpNode` 里是第 1 层） */
export function checkArgs(schema: ArgSchema, value: ValueBase | null | undefined, path: string, ctx: RefCtx, depth = 0): string[] {
  if (!isObj(value)) return [`BAD_ARG:${path}`]
  const out: string[] = []
  for (const k of Object.keys(value)) if (!(k in schema)) out.push(`UNKNOWN_KEY:${path}.${k}`)
  for (const [k, a] of Object.entries(schema)) {
    if (!(k in value)) { if (a.required) out.push(`BAD_ARG:${path}.${k}:missing`); continue }
    out.push(...checkOne(a, value[k], `${path}.${k}`, ctx, depth))
  }
  return out
}
