import { readdirSync } from 'node:fs'
import { join, dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { expand } from '../verify-models.ts'
import { ReviewerModel, AuditorModel, RespondentModel } from './derived.ts'

// ── 类型面：模型视图取类型类 `matches` 的入参（形状随类型类走，不另写第二份）──
/** 模型视图：三张类型表的 `matches` 共用同一份视图 */
type ModelView = NonNullable<Parameters<typeof ReviewerModel.matches>[0]>

export const MODELS = [ReviewerModel, AuditorModel, RespondentModel]

export function detectAll(m: ModelView) {
  return MODELS.filter((C) => C.matches(m))
}

export function validateModel(m: ModelView) {
  const hits = detectAll(m)
  if (hits.length === 0) return { type: null, errors: ['MODEL_TYPE_UNKNOWN'] }
  if (hits.length > 1) return { type: null, errors: ['MODEL_TYPE_CONFLICT:' + hits.map((c) => c.typeName).join(',')] }
  const C = hits[0]
  return { type: C.typeName, errors: C.validate(m) }
}

const here = dirname(fileURLToPath(import.meta.url))
// 代码在 src/、模型数据在 data/docgen/（B2b-2）
const dir = resolve(here, '../../../../../data/docgen/models/agents/jsons')

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  for (const f of readdirSync(dir, { withFileTypes: true })) {
    if (!f.isDirectory() || f.name.startsWith('_')) continue
    const m = expand(join(dir, f.name, 'index.json'))
    const { type, errors } = validateModel(m)
    // 顶层 `id`：数据侧是字符串（`SeatModel` 视图未声明该键，故按记录视图取）
    const id = (m as Record<string, unknown>).id as string
    console.log(`${id.padEnd(22)} [${type}] ${errors.length ? 'ERR ' + errors.slice(0, 3).join(';') : 'OK'}`)
  }
}
