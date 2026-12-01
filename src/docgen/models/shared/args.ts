// spec §4.4 参数 schema 语言：14 种类型 + 递归校验。
// 零裸串：`args` / `props` 里不得出现字面自然语言；唯一文本节点是 `term`（词表 id）。
export type ArgType = 'string' | 'number' | 'boolean' | 'string[]' | 'number[]'
  | 'enum' | 'ref' | 'args' | 'op' | 'fields' | 'raw' | 'term' | 'term[]' | 'path'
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
  shared?: Map<string, true>; vocab?: Set<string>
  /** 模型内字段路径白名单（`path` 类型用），如 `trigger.timing` */
  paths?: Set<string>
  /** op 位与 fields.op 用：算子是否登记 */
  knownOp?: (id: string) => boolean
  /** fields.op 用：取算子 args schema，递归校验 */
  opSchema?: (id: string) => ArgSchema | undefined
}

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)

function checkRef(v: unknown, a: ArgSpec, path: string, ctx: RefCtx): string[] {
  if (typeof v !== 'string') return [`BAD_ARG:${path}`]
  const parts = v.split('.')
  if (parts[0] !== a.namespace) return [`BAD_ARG:${path}`]
  if (a.namespace === 'shared') {
    if (parts.length !== 3) return [`BAD_ARG:${path}`]
    return ctx.shared?.has(`${parts[1]}.${parts[2]}`) ? [] : [`BAD_ARG:${path}`]
  }
  if (parts.length !== 2) return [`BAD_ARG:${path}`]
  const table = ctx[a.namespace as 'seat' | 'trigger' | 'duty' | 'record']
  return table?.has(parts[1]) ? [] : [`BAD_ARG:${path}`]
}

function checkTerm(v: unknown, path: string, ctx: RefCtx): string[] {
  if (typeof v !== 'string') return [`BAD_ARG:${path}`]
  return ctx.vocab?.has(v) ? [] : [`BAD_ARG:${path}`]
}

function checkOne(a: ArgSpec, v: unknown, path: string, ctx: RefCtx): string[] {
  const knownOp = ctx.knownOp ?? (() => false)
  switch (a.type) {
    case 'raw': return []
    case 'path': return typeof v === 'string' && ctx.paths?.has(v) ? [] : [`BAD_ARG:${path}`]
    case 'string': return typeof v === 'string' ? [] : [`BAD_ARG:${path}`]
    case 'number': return typeof v === 'number' && Number.isFinite(v) ? [] : [`BAD_ARG:${path}`]
    case 'boolean': return typeof v === 'boolean' ? [] : [`BAD_ARG:${path}`]
    case 'string[]': return Array.isArray(v) && v.every((x) => typeof x === 'string') ? [] : [`BAD_ARG:${path}`]
    case 'number[]': return Array.isArray(v) && v.every((x) => typeof x === 'number') ? [] : [`BAD_ARG:${path}`]
    case 'enum': return a.of?.includes(v as string) ? [] : [`BAD_ARG:${path}`]
    case 'ref': return checkRef(v, a, path, ctx)
    case 'term': return checkTerm(v, path, ctx)
    case 'term[]':
      if (!Array.isArray(v)) return [`BAD_ARG:${path}`]
      return v.flatMap((x, i) => checkTerm(x, `${path}[${i}]`, ctx))
    case 'op': return typeof v === 'string' && knownOp(v) ? [] : [`UNKNOWN_OPERATOR:${path}:${String(v)}`]
    case 'args':
      if (!isObj(v)) return [`BAD_ARG:${path}`]
      return a.schema ? checkArgs(a.schema, v, path, ctx) : []
    case 'fields': {
      if (!Array.isArray(v)) return [`BAD_ARG:${path}`]
      const out: string[] = []
      v.forEach((item, i) => {
        if (!isObj(item)) { out.push(`BAD_ARG:${path}[${i}]`); return }
        for (const k of Object.keys(item)) if (!['key', 'op'].includes(k)) out.push(`UNKNOWN_KEY:${path}[${i}].${k}`)
        if (typeof item.key !== 'string' || item.key.trim() === '') out.push(`BAD_ARG:${path}[${i}].key:missing`)
        if (item.op !== undefined) {
          const p2 = `${path}[${i}].op`
          if (!isObj(item.op)) { out.push(`BAD_ARG:${p2}`); return }
          for (const k of Object.keys(item.op)) if (!['op', 'args'].includes(k)) out.push(`UNKNOWN_KEY:${p2}.${k}`)
          const opId = item.op.op
          if (typeof opId !== 'string' || !knownOp(opId)) { out.push(`UNKNOWN_OPERATOR:${p2}:${String(opId)}`); return }
          const sub = ctx.opSchema?.(opId)
          if (item.op.args !== undefined && sub) out.push(...checkArgs(sub, item.op.args, `${p2}.args`, ctx))
          else if (item.op.args !== undefined && !isObj(item.op.args)) out.push(`BAD_ARG:${p2}.args`)
        }
      })
      return out
    }
  }
}

export function checkArgs(schema: ArgSchema, value: unknown, path: string, ctx: RefCtx): string[] {
  if (!isObj(value)) return [`BAD_ARG:${path}`]
  const out: string[] = []
  for (const k of Object.keys(value)) if (!(k in schema)) out.push(`UNKNOWN_KEY:${path}.${k}`)
  for (const [k, a] of Object.entries(schema)) {
    if (!(k in value)) { if (a.required) out.push(`BAD_ARG:${path}.${k}:missing`); continue }
    out.push(...checkOne(a, value[k], `${path}.${k}`, ctx))
  }
  return out
}
