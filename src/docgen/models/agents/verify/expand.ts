// agent 模型的 shared 展开（原 verify-models.mjs 的加载/展开段，拆出供 checks 与门面共用）
import { readFileSync, existsSync } from 'node:fs'
import { join, dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { ValueBase, ValueRecord } from '../../shared/operators.ts'

const here = dirname(fileURLToPath(import.meta.url))
// 代码在 src/、模型数据在 data/docgen/（B2b-2）
const models = resolve(here, '../../../../../data/docgen/models/agents/jsons')

/**
 * 共享层 / 单席模型里的规则与谓词条目：`appliesWhen` 标明适用席（`'*'` = 全部）。
 * 用类型别名（不是 interface）：JSON 视图要能按松散模型面透传（隐式索引签名）。
 */
export type SharedEntry = { appliesWhen?: string | string[]; id?: string }

/** 共享层（`_shared.json`）的最小面：展开只读这几段（T2 起含 `sections`：共享段树与本席合并） */
type SharedModel = {
  rules: { must: SharedEntry[]; never: SharedEntry[] }
  predicates: Record<string, SharedEntry>
  records: Record<string, SharedEntry>
  forms: Record<string, SharedEntry>
  timing: { default: Record<string, SharedEntry> }
  sections?: Record<string, ValueRecord>
}

/** 单席模型（`jsons/<seat>/index.json`）的最小面；其余键原样透传 */
type SeatModel = {
  seat: { id: string; triggers?: ValueBase; description?: ValueBase }
  must?: SharedEntry[]
  never?: SharedEntry[]
  predicates?: Record<string, SharedEntry>
  records?: Record<string, SharedEntry>
  forms?: Record<string, SharedEntry>
  timing?: Record<string, SharedEntry>
}

const load = <T>(p: string): T => JSON.parse(readFileSync(p, 'utf8')) as T

export const shared = load<SharedModel>(join(models, '_shared.json'))

const pick = (r: SharedEntry, id: string): boolean => r.appliesWhen === '*' || (Array.isArray(r.appliesWhen) && r.appliesWhen.includes(id))
const strip = (x: SharedEntry): SharedEntry => { const c = { ...x }; delete c.appliesWhen; return c }

/** 展开后的本席视图（不含 shared 顶层键；基线文件与渲染合并共用这一份语义） */
export function expandOwn(own: SeatModel, sh: object = shared) {
  const sharedModel = sh as SharedModel
  const id = own.seat.id
  const must = [...sharedModel.rules.must.filter((r) => pick(r, id)), ...(own.must || [])].map(strip)
  const never = [...sharedModel.rules.never.filter((r) => pick(r, id)), ...(own.never || [])].map(strip)
  const predicates: Record<string, SharedEntry> = {}
  for (const [k, p] of Object.entries(sharedModel.predicates)) if (pick(p, id)) predicates[k] = strip(p)
  for (const [k, p] of Object.entries(own.predicates || {})) predicates[k] = p
  const records = { ...sharedModel.records }
  for (const [k, r] of Object.entries(own.records || {})) records[k] = { ...(sharedModel.records[k] || {}), ...r }
  const forms = { ...sharedModel.forms, ...(own.forms || {}) }
  const timing = { ...sharedModel.timing.default, ...(own.timing || {}) }
  // T2：段树合并——共享层给同构段（permissions），本席给专属段（ban 只有 policy 9 席）；同键本席优先
  const ownSections = (own as { sections?: Record<string, ValueRecord> }).sections
  const sharedSections = sharedModel.sections
  const sections = sharedSections || ownSections
    ? { ...(sharedSections || {}), ...(ownSections || {}) }
    : undefined
  return { ...own, must, never, predicates, records, forms, timing, ...(sections ? { sections } : {}) }
}

/** 本席展开（默认返回展开后的松散视图；调用方可按消费侧视图收窄） */
export function expand<T = ReturnType<typeof expandOwn>>(seatFile: string, sh: object = shared): T {
  return expandOwn(load<SeatModel>(seatFile), sh) as T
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
