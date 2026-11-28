// agent 模型的 shared 展开（原 verify-models.mjs 的加载/展开段，拆出供 checks 与门面共用）
import { readFileSync, existsSync } from 'node:fs'
import { join, dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
// 代码在 src/、模型数据在 data/docgen/（B2b-2）
const models = resolve(here, '../../../../../data/docgen/models/agents/jsons')

/** 共享层 / 单席模型里的规则与谓词条目：`appliesWhen` 标明适用席（`'*'` = 全部） */
export interface SharedEntry { appliesWhen?: string | string[]; [key: string]: unknown }

/** 共享层（`_shared.json`）的最小面：展开只读这几段 */
interface SharedModel {
  rules: { must: SharedEntry[]; never: SharedEntry[] }
  predicates: Record<string, SharedEntry>
  records: Record<string, SharedEntry>
  forms: Record<string, unknown>
  timing: { default: Record<string, unknown> }
}

/** 单席模型（`jsons/<seat>/index.json`）的最小面；其余键原样透传 */
interface SeatModel {
  seat: { id: string; [key: string]: unknown }
  must?: SharedEntry[]
  never?: SharedEntry[]
  predicates?: Record<string, SharedEntry>
  records?: Record<string, SharedEntry>
  forms?: Record<string, unknown>
  timing?: Record<string, unknown>
  [key: string]: unknown
}

const load = <T>(p: string): T => JSON.parse(readFileSync(p, 'utf8')) as T

export const shared = load<SharedModel>(join(models, '_shared.json'))

const pick = (r: SharedEntry, id: string): boolean => r.appliesWhen === '*' || (Array.isArray(r.appliesWhen) && r.appliesWhen.includes(id))
const strip = (x: SharedEntry): SharedEntry => { const c = { ...x }; delete c.appliesWhen; return c }

/** 展开后的本席视图（不含 shared 顶层键；基线文件与渲染合并共用这一份语义） */
export function expandOwn(own: SeatModel, sh: SharedModel = shared) {
  const id = own.seat.id
  const must = [...sh.rules.must.filter((r) => pick(r, id)), ...(own.must || [])].map(strip)
  const never = [...sh.rules.never.filter((r) => pick(r, id)), ...(own.never || [])].map(strip)
  const predicates: Record<string, SharedEntry> = {}
  for (const [k, p] of Object.entries(sh.predicates)) if (pick(p, id)) predicates[k] = strip(p)
  for (const [k, p] of Object.entries(own.predicates || {})) predicates[k] = p
  const records = { ...sh.records }
  for (const [k, r] of Object.entries(own.records || {})) records[k] = { ...(sh.records[k] || {}), ...r }
  const forms = { ...sh.forms, ...(own.forms || {}) }
  const timing = { ...sh.timing.default, ...(own.timing || {}) }
  return { ...own, must, never, predicates, records, forms, timing }
}

export function expand(seatFile: string, sh: SharedModel = shared) {
  return expandOwn(load<SeatModel>(seatFile), sh)
}

/** 仓根定位：技能目录被复制到临时目录时也要能找到 <repo>/skills */
export function skillsRoot() {
  if (process.env.MODEL_SKILLS_ROOT) return process.env.MODEL_SKILLS_ROOT
  let d = here
  for (let i = 0; i < 8; i++) {
    d = join(d, '..')
    if (existsSync(join(d, 'package.json')) && existsSync(join(d, 'skills'))) return join(d, 'skills')
  }
  throw new Error(`SKILLS_ROOT_UNRESOLVED from ${here}（可用 MODEL_SKILLS_ROOT 指定）`)
}
