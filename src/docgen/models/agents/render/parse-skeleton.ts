// 骨架解析（spec §3.1 ③）：键白名单 + 合并前六条 + 合并后四条。全仓唯一实现（C9）。
// 解析期错误 `exitCode: 2`（SKELETON_VERSION / OP_UNKNOWN / WHEN_ON_REQUIRED / PATH_UNKNOWN /
// DUP_ID / EXTENDS_UNKNOWN / UNKNOWN_FIELD）；门 15 判出的错 `exitCode: 1`
// （REQUIRED_REMOVED / REMOVE_UNKNOWN / AFTER_UNKNOWN / CYCLE）。
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { SECTION_OPS } from './section-ops.ts'
import { writesOf } from '../verify/writes.ts'
import type { ValueRecord } from '../../shared/operators.ts'

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../../../..')
const SKELETON_REL = 'data/docgen/models/skeletons'
const SKELETON_KEYS = new Set(['version', 'carrier', 'type', 'extends', 'sections', 'id', 'required', 'when', 'after', 'remove'])
const WHEN_KEYS = new Set(['path', 'key', 'exists'])
const SUPPORTED_VERSIONS = [1]
/** `when.path` 首段闭集：字段表顶层键（`types/base.ts` 已登记的字段族） */
const PATH_ROOTS = new Set([
  'seat', 'duty', 'must', 'never', 'conflict', 'checklist', 'outputFormat', 'outputs',
  'permissions', 'ban', 'escalation', 'records', 'predicates', 'templates', 'sections',
])
/** `when.key` 闭集：派生位只有一种 */
const KEY_CLOSED = new Set(['writes'])

export interface WhenClause { path?: string; key?: 'writes'; exists?: true }
export interface SectionNode { id: string; required?: boolean; when?: WhenClause[]; after?: string; remove?: true }
export interface Skeleton { version: number; carrier: 'agent'; type?: string; extends?: string; sections: SectionNode[] }

/** `when` 路径求值可落的值域（`ValueRecord` 的键值并上记录本身） */
type WhenValue = ValueRecord | string | number | boolean | string[] | number[] | ValueRecord[] | null | undefined

interface SkeletonError extends Error { code: string; exitCode: number }
const fail = (code: string, detail: string, exitCode: number): SkeletonError => {
  const e = new Error(`${code}: ${detail}`) as SkeletonError
  e.code = code
  e.exitCode = exitCode
  return e
}

const isObj = (v: object | null | undefined): v is ValueRecord => !!v && typeof v === 'object' && !Array.isArray(v)

/** 解析期：键白名单 + 白名单外硬失败（散文在结构上写不进去） */
function assertKeys(s: Skeleton) {
  for (const k of Object.keys(s)) if (!SKELETON_KEYS.has(k)) throw fail('SKELETON_UNKNOWN_FIELD', k, 2)
  for (const sec of s.sections ?? []) {
    for (const k of Object.keys(sec)) if (!SKELETON_KEYS.has(k)) throw fail('SKELETON_UNKNOWN_FIELD', `${sec.id}.${k}`, 2)
    for (const w of sec.when ?? []) {
      if (!isObj(w)) throw fail('SKELETON_UNKNOWN_FIELD', `${sec.id}.when`, 2)
      for (const k of Object.keys(w)) if (!WHEN_KEYS.has(k)) throw fail('SKELETON_UNKNOWN_FIELD', `${sec.id}.when.${k}`, 2)
    }
  }
}

/** 合并前六条（spec §3.3）：version / OP_UNKNOWN / WHEN_ON_REQUIRED / PATH_UNKNOWN / DUP_ID */
function checkBeforeMerge(s: Skeleton, file: string) {
  if (!SUPPORTED_VERSIONS.includes(s.version)) throw fail('SKELETON_VERSION', `${file} version=${String(s.version)}`, 2)
  if (s.carrier !== 'agent') throw fail('SKELETON_PATH_UNKNOWN', `${file} carrier=${String(s.carrier)}`, 2)
  const seen = new Set<string>()
  for (const sec of s.sections ?? []) {
    if (!SECTION_OPS[sec.id]) throw fail('SKELETON_OP_UNKNOWN', `${file} ${sec.id}`, 2)
    if (seen.has(sec.id)) throw fail('SKELETON_DUP_ID', `${file} ${sec.id}`, 2)
    seen.add(sec.id)
    if (sec.required === true && sec.when !== undefined) throw fail('SKELETON_WHEN_ON_REQUIRED', `${file} ${sec.id}`, 2)
    for (const w of sec.when ?? []) {
      if (w.path !== undefined) {
        const root = String(w.path).split('.')[0]
        if (!PATH_ROOTS.has(root)) throw fail('SKELETON_PATH_UNKNOWN', `${file} ${sec.id}.when.path=${w.path}`, 2)
      }
      if (w.key !== undefined && !KEY_CLOSED.has(String(w.key))) throw fail('SKELETON_PATH_UNKNOWN', `${file} ${sec.id}.when.key=${String(w.key)}`, 2)
    }
  }
}

export function parseSkeleton(path: string): Skeleton {
  if (!existsSync(path)) throw fail('SKELETON_PATH_UNKNOWN', `文件不存在：${path}`, 2)
  const s = JSON.parse(readFileSync(path, 'utf8')) as Skeleton
  if (!Array.isArray(s.sections)) throw fail('SKELETON_UNKNOWN_FIELD', `${path} sections 不是数组`, 2)
  assertKeys(s)
  checkBeforeMerge(s, path)
  return s
}

/** 派生合并：`extends` 递归合并（显式访问集判环，不靠递归深度兜底——否则 TC-052 会挂死） */
function mergeOf(carrier: string, type: string, root: string): Skeleton {
  const dir = join(root, SKELETON_REL, carrier)
  const base = join(dir, 'base.json')
  if (!existsSync(base)) throw fail('SKELETON_EXTENDS_UNKNOWN', `缺 base：${base}`, 1)
  const index = new Map<string, string>()
  for (const f of readdirSync(dir).filter((x) => x.endsWith('.json') && x !== 'base.json')) {
    const s = parseSkeleton(join(dir, f))
    if (s.type) index.set(String(s.type), join(dir, f))
  }
  const visit = new Set<string>()
  const chain: Skeleton[] = []
  let cur: string | undefined = index.get(type)
  while (cur) {
    if (visit.has(cur)) throw fail('SKELETON_CYCLE', `extends 成环：${cur}`, 1)
    visit.add(cur)
    const s = parseSkeleton(cur)
    chain.unshift(s)
    if (s.extends === undefined || s.extends === 'base') break
    const next = index.get(String(s.extends))
    if (!next) throw fail('SKELETON_EXTENDS_UNKNOWN', `${cur} extends=${String(s.extends)}`, 1)
    cur = next
  }
  const merged = parseSkeleton(base)
  const out: SectionNode[] = merged.sections.map((x) => ({ ...x }))
  for (const s of chain) {
    for (const sec of s.sections) {
      const i = out.findIndex((x) => x.id === sec.id)
      if (sec.remove === true) {
        if (i < 0) throw fail('SKELETON_REMOVE_UNKNOWN', `${sec.id}`, 1)
        const wasRequired = out[i].required === true
        out.splice(i, 1)
        if (wasRequired) throw fail('SKELETON_REQUIRED_REMOVED', `${sec.id}`, 1)
        continue
      }
      if (i >= 0) {
        const prev = out[i]
        if (prev.required === true && sec.required === false) throw fail('SKELETON_REQUIRED_REMOVED', `${sec.id}`, 1)
        out[i] = { ...prev, ...sec }
        if (sec.after !== undefined) {
          const j = out.findIndex((x) => x.id === sec.after)
          if (j < 0) throw fail('SKELETON_AFTER_UNKNOWN', `${sec.id} after=${sec.after}`, 1)
          const [moved] = out.splice(i, 1)
          // 删除被移动节后，位于其后的目标节下标左移一位（j > i 时必须先减一再插）
          const target = j > i ? j - 1 : j
          out.splice(target + 1, 0, moved)
        }
      } else {
        if (sec.after !== undefined && !out.some((x) => x.id === sec.after)) throw fail('SKELETON_AFTER_UNKNOWN', `${sec.id} after=${sec.after}`, 1)
        out.push({ ...sec })
      }
    }
  }
  if (!out.some((x) => x.required === true)) throw fail('SKELETON_REQUIRED_REMOVED', '合并结果无必填节', 1)
  return { ...merged, sections: out }
}

/**
 * 解析并合并某载体的骨架。
 * `root` 缺省仓根：门 15 在 `--root` 副本上复跑合并后四码时必须把根传进来，
 * 否则副本里的派生文件永远不会被读到（`SKELETON_EXTENDS_UNKNOWN` 等四码恒 0）。
 */
export function resolveSkeleton(carrier: string, type: string, { root = REPO_ROOT } = {}): Skeleton {
  return mergeOf(String(carrier), String(type), root)
}

/** `when` 求值：两种原子，数组即全部满足（不做表达式求值） */
export function whenOk(when: WhenClause[] | undefined, model: ValueRecord): boolean {
  if (!when || when.length === 0) return true
  for (const w of when) {
    if (w.key === 'writes') {
      if (!writesOf(model as never)) return false
      continue
    }
    const [ns, ...rest] = String(w.path ?? '').split('.')
    const root: WhenValue = ns === 'trigger'
      ? ((model.seat as { triggers?: ValueRecord[] } | undefined)?.triggers ?? [])[0]
      : ns === 'seat' ? model.seat : model[ns]
    const v = rest.reduce<WhenValue>((o, k) => (
      o && typeof o === 'object' && !Array.isArray(o) ? (o as ValueRecord)[k] as WhenValue : undefined
    ), root)
    // 数组 / 字符串按非空判，其余按非 null 判
    if (Array.isArray(v) ? v.length === 0 : typeof v === 'string' ? v === '' : v === null || v === undefined) return false
  }
  return true
}
