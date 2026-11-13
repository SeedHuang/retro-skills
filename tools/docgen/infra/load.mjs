// infra/load.mjs —— 入口探测、id 列表、shared 展开、辅助文件（spec §4.1）
// 零领域分支：模式、目录、共享文件、扩展函数全部来自 kind 声明。
import { readFileSync, readdirSync, existsSync } from 'node:fs'
import { join, resolve } from 'node:path'

function fail(code, message, fields = {}) {
  const e = new Error(message ?? code)
  e.code = code
  e.exitCode = 2
  Object.assign(e, fields)
  return e
}

const stripBom = (t) => t.replace(/^\uFEFF/, '')

/** 读 JSON（PowerShell 5.1 可能写 BOM） */
export function readJson(p) {
  return JSON.parse(stripBom(readFileSync(p, 'utf8')))
}

export function dataRoot(kind) {
  return resolve(kind.dir, kind.dataDir)
}

const reservedOf = (kind) => new Set([kind.artifacts?.register?.file].filter(Boolean))

function flatIds(kind, root) {
  const reserved = reservedOf(kind)
  return readdirSync(root)
    .filter((n) => n.endsWith('.json') && !n.startsWith('_') && !n.endsWith('.testcase.json') && !n.endsWith('._baseline.json') && !reserved.has(n))
    .map((n) => n.slice(0, -'.json'.length))
}

function nestedIds(root) {
  return readdirSync(root, { withFileTypes: true })
    .filter((e) => e.isDirectory() && !e.name.startsWith('_') && existsSync(join(root, e.name, 'index.json')))
    .map((e) => e.name)
}

/** 模式扫描：同一 dataDir 内 nested 与 flat 并存 → InvalidInputPath（2） */
function scan(kind) {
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
function modeOf(kind, s) {
  const prefer = kind.entry?.prefer ?? 'nested'
  const fallback = kind.entry?.fallback ?? 'flat'
  if (s.mode) return s.mode
  return existsSync(s.root) ? prefer : fallback
}

export function listIds(kind) {
  const s = scan(kind)
  return (s.mode === 'nested' ? s.nested : s.mode === 'flat' ? s.flat : []).sort()
}

export function resolveEntry(kind, id) {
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

export function loadShared(kind) {
  if (kind.shared === null || kind.shared === undefined) return {}
  const p = join(dataRoot(kind), kind.shared)
  if (!existsSync(p)) throw fail('MissingComponentData', `${kind.name}: 缺共享层 → ${p}`, { path: p })
  return readJson(p)
}

export function loadModel(kind, id) {
  const entry = resolveEntry(kind, id)
  const own = readJson(entry.modelPath)
  const shared = loadShared(kind)
  return kind.expand ? kind.expand(own, shared) : { ...shared, ...own }
}

export function readAux(kind, id, name) {
  const s = scan(kind)
  const p = s.mode === 'nested' ? join(s.root, id, `${name}.json`) : join(s.root, `${id}.${name}.json`)
  return existsSync(p) ? readJson(p) : null
}
