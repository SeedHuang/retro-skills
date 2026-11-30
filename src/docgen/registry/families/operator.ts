// 算子家族条目：从 `shared/operators.ts` 的两张表派生，不另存 id 列表。
// 条目形态（spec §3 家族表 operator）：`{ id, params, mode, family }`；`params` 描述该算子读哪些键。
import { RULE_OPS, AGENT_OPS } from '../../models/shared/operators.ts'

/** 单条算子登记：`mode` 区分判定（rule）与渲染（agent） */
export interface OperatorEntry {
  id: string
  params: string[]
  mode: 'judge' | 'render'
  family: 'rule' | 'agent'
}

// rule 算子按 op 名读的键（未列 = 不读额外参数）
const RULE_PARAMS: Record<string, string[]> = {
  eq: ['value'], nonEmpty: [], empty: [],
  containsAny: ['values'], notContains: ['values'], startsWithAny: ['values'],
  matches: ['pattern'], notMatches: ['pattern'],
  gt: ['value'], gte: ['value'], lt: ['value'], lte: ['value'],
  countEq: ['value'], countLte: ['value'], countGte: ['value'],
  includesAll: ['values'], includesAny: ['values'],
  notForbiddenCommand: ['allow', 'forbid', 'mode', 'conflict', 'default', 'precedence'],
}

// agent 算子按 op 名读的键
const AGENT_PARAMS: Record<string, string[]> = {
  fieldNonEmpty: ['ofRef', 'field'], fieldEmpty: ['ofRef', 'field'], fieldEnumIn: ['ofRef', 'field'],
  fieldsEq: ['ofRef', 'left', 'right'], eachCarries: ['ofRef', 'carries'], allExist: ['ofRef', 'field'],
  coversAll: ['ofRef', 'field'], setSubset: ['ofRef', 'field'], lineExists: ['ofRef'],
  lineAbsent: ['ofRef'], quoteInLine: ['ofRef'], countGte: ['ofRef', 'value'],
  distinctGte: ['ofRef', 'value', 'by', 'byLabel'], whenEq: ['ofRef', 'field', 'value', 'then'],
  whenEmpty: ['ofRef', 'then'], eachHas: ['ofRef', 'field', 'hint', 'pattern'],
  fieldMissing: ['ofRef', 'field'], fieldNeq: ['ofRef', 'left', 'right'], fieldTrue: ['ofRef', 'field'],
  fieldNotIn: ['ofRef', 'field'], textMatches: ['ofRef'], refExists: ['ofRef', 'field'],
}

const byId = (a: OperatorEntry, b: OperatorEntry) => (a.family === b.family ? a.id.localeCompare(b.id) : a.family.localeCompare(b.family))

/** 算子家族的全部条目（稳定排序：family → id） */
export function operatorEntries(): OperatorEntry[] {
  const out: OperatorEntry[] = []
  for (const id of Object.keys(RULE_OPS)) out.push({ id, params: RULE_PARAMS[id] ?? [], mode: 'judge', family: 'rule' })
  for (const id of Object.keys(AGENT_OPS)) out.push({ id, params: AGENT_PARAMS[id] ?? [], mode: 'render', family: 'agent' })
  return out.sort(byId)
}
