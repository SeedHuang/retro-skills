// 定义结构体与四条门（spec §4 定义状态 / §5 失败面）。
// 定义 = `{ id, term, body }`，body 是结构化块（不是散文）；引用只写 id，渲染时 inline 正文。
// 四条门：悬空（refs 有、defs 无）/ 孤儿（defs 有、refs 无）/ 重复（id 撞车）/ 过期（body 指纹与索引不符）。
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { basename, join } from 'node:path'
import type { ValueBase, ValueRecord } from './operators.ts'

/** 定义条目：`body` 由结构块组成（渲染层决定怎么 inline） */
export interface Definition {
  id: string
  term: string
  body: ValueBase[]
}

/** body 指纹：结构序列化后取 sha256 前 16 位（与索引文件比对用） */
export function fingerprint(body: ValueBase | ValueBase[]): string {
  return createHash('sha256').update(JSON.stringify(body ?? [])).digest('hex').slice(0, 16)
}

/**
 * 四条门：返回错误码数组（空数组 = 全过）。
 * @param defs 已加载的定义
 * @param refs 被引用的 id（模型里出现的 `ref` / `id`）
 * @param fingerprints 索引里的指纹表（缺省不判过期）
 */
export function validateDefinitions(
  defs: Definition[],
  refs: string[],
  fingerprints: Record<string, string> = {},
): string[] {
  const out: string[] = []
  const ids = defs.map((d) => d.id)
  const seen = new Set<string>()
  for (const id of ids) {
    if (seen.has(id)) out.push(`DEF_DUPLICATE:${id}`)
    seen.add(id)
  }
  const refSet = new Set(refs)
  for (const r of refSet) if (!seen.has(r)) out.push(`DEF_DANGLING:${r}`)
  for (const id of seen) if (!refSet.has(id)) out.push(`DEF_ORPHAN:${id}`)
  for (const d of defs) {
    const fp = fingerprints[d.id]
    if (fp !== undefined && fp !== fingerprint(d.body)) out.push(`DEF_INDEX_STALE:${d.id}`)
  }
  return out
}

// 定义的三个作用域目录（common / rule / agent）：目录名即 id 前缀
export const DEFINITION_SCOPES = ['common', 'rule', 'agent']

const readJson = (p: string): ValueRecord => JSON.parse(readFileSync(p, 'utf8').replace(/^\uFEFF/, ''))

/** 加载 `data/docgen/definitions/<scope>/*.json`：id = `<scope>.<文件名>`；`_index.json` 提供指纹表 */
export function loadDefinitions(root: string): { defs: Definition[]; fingerprints: Record<string, string> } {
  const defs: Definition[] = []
  const fingerprints: Record<string, string> = {}
  for (const scope of DEFINITION_SCOPES) {
    const dir = join(root, 'data', 'docgen', 'definitions', scope)
    if (!existsSync(dir)) continue
    for (const name of readdirSync(dir)) {
      if (!name.endsWith('.json')) continue
      const id = `${scope}.${basename(name, '.json')}`
      if (name === '_index.json') {
        Object.assign(fingerprints, readJson(join(dir, name)))
        continue
      }
      const j = readJson(join(dir, name))
      defs.push({ id, term: typeof j.term === 'string' ? j.term : id, body: Array.isArray(j.body) ? j.body : [] })
    }
  }
  return { defs, fingerprints }
}
