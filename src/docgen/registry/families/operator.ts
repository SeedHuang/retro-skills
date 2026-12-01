// 算子家族条目：从 `shared/operators.ts` 的单一表 `OPERATORS` 派生，不另存 id 列表。
// 条目形态（spec §3 家族表 operator）：`{ id, args, kind, domain, form, context, family }`；
// `args` 是该算子 args schema 的键名（参数面由 schema 派生，不再手写 `params`）。
import { OPERATORS } from '../../models/shared/operators.ts'

/** 单条算子登记 */
export interface OperatorEntry {
  id: string
  args: string[]
  kind: 'judge' | 'text'
  domain: 'scalar' | 'array' | 'record' | 'command'
  form: string
  context: 'value' | 'record' | 'flow'
  family: 'rule' | 'agent' | 'both'
}

const byId = (a: OperatorEntry, b: OperatorEntry) => (a.family === b.family ? a.id.localeCompare(b.id) : a.family.localeCompare(b.family))

/** 算子家族的全部条目（稳定排序：family → id） */
export function operatorEntries(): OperatorEntry[] {
  return Object.values(OPERATORS)
    .map((o) => ({
      id: o.id,
      args: Object.keys(o.args),
      kind: o.kind,
      domain: o.domain,
      form: o.form,
      context: o.context,
      family: o.family,
    }))
    .sort(byId)
}
