import { readdirSync } from 'node:fs'
import { join, dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { expand } from '../verify-models.mjs'
import { ReviewerModel, AuditorModel, RespondentModel } from './derived.mjs'

export const MODELS = [ReviewerModel, AuditorModel, RespondentModel]

export function detectAll(m) {
  return MODELS.filter((C) => C.matches(m))
}

export function validateModel(m) {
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
    console.log(`${m.id.padEnd(22)} [${type}] ${errors.length ? 'ERR ' + errors.slice(0, 3).join(';') : 'OK'}`)
  }
}
