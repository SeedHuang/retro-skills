// 注册表单向核对（spec §5）：未知类型 / 未知节点 / 未知布局。
// 只读 kind 声明与模型的结构键，不判算子语义与值形态（那是各校验体的活）。
// 三个码（UNKNOWN_TYPE / UNKNOWN_NODE / UNKNOWN_SECTION）都是业务失败（exit 1，见 cli/exitCodes.ts）；扫描顺序固定，输出可复现。
import type { ValueBase, ValueRecord } from '../models/shared/operators.ts'

/** kind 声明的最小面：本模块只读类型表、段表与布局 */
interface KindType { typeName: string }
interface KindLike {
  name?: string
  types?: KindType[]
  /** 段表：只判「段名是否登记」，段函数体不看 */
  sections?: object
  layout?: (type: string) => string[]
}

/** 条件节点的已登记键（与 rules/types/schema.ts 的 CondNode 同源）：封闭集，键不在其中即未知节点 */
export const COND_NODE_KEYS = new Set([
  'anyOf', 'allOf', 'oneOf', 'not', 'always', 'unless',
  'field', 'op', 'name', 'label', 'value', 'values', 'pattern',
  'allow', 'forbid', 'mode', 'conflict', 'default', 'precedence',
  'probe', 'gloss', 'clause',
])

/** 组合键：值仍是条件节点（数组），要递归；not / unless 单独处理 */
const COMBO_NODE_KEYS = ['anyOf', 'allOf', 'oneOf']

function walkCond(node: ValueBase | null | undefined, path: string, out: string[]): void {
  if (Array.isArray(node)) {
    node.forEach((x, i) => walkCond(x, `${path}[${i}]`, out))
    return
  }
  if (!node || typeof node !== 'object') return
  const rec = node as ValueRecord
  for (const k of Object.keys(rec)) {
    if (!COND_NODE_KEYS.has(k)) out.push(`UNKNOWN_NODE:${path}.${k}:${k}`)
  }
  for (const k of COMBO_NODE_KEYS) if (rec[k] !== undefined) walkCond(rec[k], `${path}.${k}`, out)
  if (rec.not !== undefined) walkCond(rec.not, `${path}.not`, out)
  if (rec.unless !== undefined) walkCond(rec.unless, `${path}.unless`, out)
}

function checkLayout(kind: KindLike, type: string, out: string[]): void {
  if (!kind.layout) return
  let sections: string[]
  // 类型本身未注册时由 UNKNOWN_TYPE 报，这里不重复报一遍布局
  try { sections = kind.layout(type) } catch { return }
  for (const s of sections) {
    if (!kind.sections || !(s in kind.sections)) out.push(`UNKNOWN_SECTION:${s}`)
  }
}

/**
 * 未知项核对：显式 `modelType` 不在类型表 → `UNKNOWN_TYPE:<type>`；
 * rule 条件节点出现未登记键 → `UNKNOWN_NODE:<path>:<key>`；布局指向未注册段 → `UNKNOWN_SECTION:<section>`。
 * agent 的顶层键由 `UNKNOWN_KEY` 管（verify/checks.ts 的 fields 白名单），这里不重复判。
 */
export function assertKnownModel(kind: KindLike, model: ValueRecord): string[] {
  const out: string[] = []
  const explicit = model?.modelType
  const types = kind.types ?? []
  const isExplicit = typeof explicit === 'string' && explicit !== ''
  if (isExplicit && !types.some((t) => t.typeName === explicit)) out.push(`UNKNOWN_TYPE:${String(explicit)}`)
  if (kind.name === 'rule') {
    if (model?.when !== undefined) walkCond(model.when, 'when', out)
    if (Array.isArray(model?.assert)) walkCond(model.assert, 'assert', out)
  }
  if (isExplicit) checkLayout(kind, String(explicit), out)
  return out
}
