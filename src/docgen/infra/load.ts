// infra/load.mjs —— 入口探测、id 列表、shared 展开、辅助文件（spec §4.1）
// 零领域分支：模式、目录、共享文件、扩展函数全部来自 kind 声明。
import { readFileSync, readdirSync, existsSync } from 'node:fs'
import { join, resolve } from 'node:path'

// kind 声明的最小面（本模块只读这几项；其余字段归各领域）
interface KindDecl {
  name: string
  dir: string
  dataDir: string
  shared?: string | null
  artifacts?: { register?: { file?: string } | null }
  entry?: { prefer?: string; fallback?: string }
  expand?: (own: Record<string, unknown>, shared: Record<string, unknown>) => Record<string, unknown>
}

// 目录形态扫描结果：nested（子目录 index.json）/ flat（同名 .json）
interface ScanResult { root: string; mode: 'nested' | 'flat' | null; nested: string[]; flat: string[] }

interface EntryResult { mode: string; modelPath: string; dirPath: string }

// 带码错误：`code` 决定退出码归属，`fields` 由调用点补充（message 口径不变）
interface KindError extends Error { code: string; exitCode: number }

function fail(code: string, message?: string, fields: Record<string, unknown> = {}): KindError {
  const e = new Error(message ?? code) as KindError
  e.code = code
  e.exitCode = 2
  Object.assign(e, fields)
  return e
}

const stripBom = (t: string) => t.replace(/^\uFEFF/, '')

/** 读 JSON（PowerShell 5.1 可能写 BOM） */
export function readJson<T = Record<string, unknown>>(p: string): T {
  return JSON.parse(stripBom(readFileSync(p, 'utf8'))) as T
}

export function dataRoot(kind: KindDecl): string {
  return resolve(kind.dir, kind.dataDir)
}

const reservedOf = (kind: KindDecl) => new Set([kind.artifacts?.register?.file].filter(Boolean))

function flatIds(kind: KindDecl, root: string): string[] {
  const reserved = reservedOf(kind)
  return readdirSync(root)
    .filter((n) => n.endsWith('.json') && !n.startsWith('_') && !n.endsWith('.testcase.json') && !n.endsWith('._baseline.json') && !reserved.has(n))
    .map((n) => n.slice(0, -'.json'.length))
}

function nestedIds(root: string): string[] {
  return readdirSync(root, { withFileTypes: true })
    .filter((e) => e.isDirectory() && !e.name.startsWith('_') && existsSync(join(root, e.name, 'index.json')))
    .map((e) => e.name)
}

/** 模式扫描：同一 dataDir 内 nested 与 flat 并存 → InvalidInputPath（2） */
function scan(kind: KindDecl): ScanResult {
  const root = dataRoot(kind)
  if (!existsSync(root)) throw fail('InvalidInputPath', `数据目录不存在：${root}`)
  const nested = nestedIds(root)
  const flat = flatIds(kind, root)
  if (nested.length && flat.length) {
    const a = join(root, nested.sort()[0], 'index.json')
    const b = join(root, flat.sort()[0] + '.json')
    throw fail('InvalidInputPath', `${kind.name}: nested 与 flat 并存（${a} / ${b}）`, { paths: [a, b] })
  }
  return { root, mode: nested.length ? 'nested' : flat.length ? 'flat' : null, nested: nested.sort(), flat: flat.sort() }
}

/** 模式按 kind.entry 的 prefer/fallback 择路；只有一种存在时用它 */
function modeOf(kind: KindDecl, s: ScanResult): string {
  const prefer = kind.entry?.prefer ?? 'nested'
  const fallback = kind.entry?.fallback ?? 'flat'
  if (s.mode) return s.mode
  return existsSync(s.root) ? prefer : fallback
}

export function listIds(kind: KindDecl): string[] {
  const s = scan(kind)
  return (s.mode === 'nested' ? s.nested : s.mode === 'flat' ? s.flat : []).sort()
}

export function resolveEntry(kind: KindDecl, id: string): EntryResult {
  const s = scan(kind)
  const mode = modeOf(kind, s)
  if (mode === 'nested') {
    const modelPath = join(s.root, id, 'index.json')
    if (existsSync(modelPath)) return { mode, modelPath, dirPath: join(s.root, id) }
  } else {
    const modelPath = join(s.root, `${id}.json`)
    if (existsSync(modelPath)) return { mode, modelPath, dirPath: s.root }
  }
  throw fail('MissingComponentData', `${kind.name}: 无此 id → ${id}`, { id })
}

export function loadShared(kind: KindDecl): Record<string, unknown> {
  if (kind.shared === null || kind.shared === undefined) return {}
  const p = join(dataRoot(kind), kind.shared)
  if (!existsSync(p)) throw fail('MissingComponentData', `${kind.name}: 缺共享层 → ${p}`, { path: p })
  return readJson(p)
}

/** 领域侧共享层展开的唯一调用点：`kind.expand` 缺省为 `{ ...shared, ...own }` */
export function expandModel(kind: KindDecl, own: Record<string, unknown>, shared: Record<string, unknown>): Record<string, unknown> {
  return kind.expand ? kind.expand(own, shared) : { ...shared, ...own }
}

export function loadModel(kind: KindDecl, id: string): Record<string, unknown> {
  const entry = resolveEntry(kind, id)
  return expandModel(kind, readJson(entry.modelPath), loadShared(kind))
}

export function readAux(kind: KindDecl, id: string, name: string): Record<string, unknown> | null {
  const s = scan(kind)
  const p = s.mode === 'nested' ? join(s.root, id, `${name}.json`) : join(s.root, `${id}.${name}.json`)
  return existsSync(p) ? readJson(p) : null
}
