// 模型家族条目：从两侧模型类型的 `fields` 派生（spec §3 家族表 model）。
// 条目形态：`{ id, fields, family }`；id 即 `typeName`，fields 是该类型声明的顶层键。
import { RuleModel } from '../../models/rules/types/index.ts'
import { ReviewerModel, AuditorModel, RespondentModel } from '../../models/agents/types/derived.ts'

/** 字段表归一：rule 侧是字符串数组，agent 侧是 `{ 键: [类型, 必填] }` */
const fieldNames = (f: unknown): string[] =>
  Array.isArray(f) ? f.map(String) : Object.keys((f ?? {}) as Record<string, unknown>)

export interface ModelEntry {
  id: string
  fields: string[]
  family: 'model'
}

export function modelEntries(): ModelEntry[] {
  const out: ModelEntry[] = [
    { id: RuleModel.typeName, fields: fieldNames(RuleModel.fields), family: 'model' },
    ...[ReviewerModel, AuditorModel, RespondentModel].map((C) => ({ id: C.typeName, fields: fieldNames(C.fields), family: 'model' as const })),
  ]
  return out.sort((a, b) => a.id.localeCompare(b.id))
}
