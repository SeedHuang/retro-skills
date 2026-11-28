// infra/artifacts.mjs —— 产物清单、逐字节比对、未登记扫描、原子写（spec §4.6）
import { existsSync, readFileSync, readdirSync, writeFileSync, renameSync, mkdirSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { dataRoot, listIds, readJson } from './load.mjs'
import { renderModel } from './render.mjs'

function fail(code, message) {
  const e = new Error(message ?? code)
  e.code = code
  e.exitCode = 2
  return e
}

export function publishedIds(kind) {
  const register = kind.artifacts?.register
  if (!register) return listIds(kind)
  const p = join(dataRoot(kind), register.file)
  if (!existsSync(p)) throw fail('InvalidInputPath', `${kind.name}: 缺注册清单 ${p}`)
  const json = readJson(p)
  const ids = register.key ? json[register.key] : json
  if (!Array.isArray(ids)) throw fail('InvalidInputPath', `${kind.name}: 注册清单形状非法 ${p}`)
  return [...ids].sort()
}

export function inventory(kind) {
  const ext = kind.artifacts.ext
  return publishedIds(kind).map((id) => {
    const name = `${id}${ext}`
    return { id, name, path: `${kind.artifacts.dir}/${name}`, bytes: renderModel(kind, id).text }
  })
}

export function compare(kind) {
  const out = []
  for (const item of inventory(kind)) {
    const disk = join(kind.repoRoot, item.path)
    if (!existsSync(disk)) { out.push({ code: 'DanglingBaselineEntry', path: item.path, message: '盘上缺投影' }); continue }
    if (!readFileSync(disk).equals(Buffer.from(item.bytes, 'utf8'))) {
      out.push({ code: 'Mismatch', path: item.path, message: '渲染文本与盘上投影不一致' })
    }
  }
  return out
}

export function unregistered(kind) {
  const dir = join(kind.repoRoot, kind.artifacts.dir)
  if (!existsSync(dir)) return []
  const known = new Set(inventory(kind).map((x) => x.name))
  const ext = kind.artifacts.ext
  return readdirSync(dir)
    .filter((n) => n.endsWith(ext) && !known.has(n))
    .sort()
    .map((n) => ({ code: 'UnregisteredHandwritten', path: `${kind.artifacts.dir}/${n}`, message: '未登记手写件' }))
}

/** 原子写：先落同目录临时文件再 rename（产物目录可缺，如首次生成 `output/rules`） */
export function writeArtifact(kind, id, text) {
  const path = join(kind.repoRoot, `${kind.artifacts.dir}/${id}${kind.artifacts.ext}`)
  mkdirSync(dirname(path), { recursive: true })
  const tmp = `${path}.tmp-${process.pid}`
  writeFileSync(tmp, text, 'utf8')
  renameSync(tmp, path)
  return path
}
