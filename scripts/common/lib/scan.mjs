// scripts/common/lib/scan.mjs —— 全项目扫描的单源实现：枚举文件 / 读文本 / 按词或正则匹配
// 只负责「找文件、读行、匹配」；判据（三态、表格、JSON 语义）留在各脚本，不在此层。
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'

// 唯一定义处（check-all.mjs / doc-rename.mjs 从这里导入）；改这里等于改全仓默认扫描边界
export const DEFAULT_SKIP_DIRS = new Set(['.git', '.superpowers', '.session', 'lessons', '.trae', 'node_modules', 'tmp'])

export const toPosix = (p) => p.replace(/\\/g, '/')

/** 递归枚举文件；默认不跟随 symlink（防环、防扫到仓外）；include 对文件名匹配；maxDepth=0 表示只收根层文件，不下钻子目录 */
export function walkFiles(root, { include, includePath = false, skipDirs = DEFAULT_SKIP_DIRS, skipDirPrefixes = [], skipNames = [], followSymlinks = false, relativePaths = false, maxDepth = Infinity } = {}) {
  const out = []
  const skipNameSet = skipNames instanceof Set ? skipNames : new Set(skipNames)
  const walk = (dir, depth) => {
    let entries
    try {
      entries = readdirSync(dir, { withFileTypes: true })
    } catch (e) {
      if (e && (e.code === 'ENOENT' || e.code === 'ENOTDIR')) return
      throw e
    }
    for (const entry of entries) {
      if (!followSymlinks && entry.isSymbolicLink()) continue
      if (skipNameSet.has(entry.name)) continue
      const p = join(dir, entry.name)
      if (entry.isDirectory()) {
        if (skipDirs.has(entry.name)) continue
        if (skipDirPrefixes.some((prefix) => entry.name.startsWith(prefix))) continue
        if (depth >= maxDepth) continue
        walk(p, depth + 1)
      } else if (!include || include.test(includePath ? toPosix(relative(root, p)) : entry.name)) {
        out.push(relativePaths ? toPosix(relative(root, p)) : p)
      }
    }
  }
  if (root && existsSync(root)) walk(root, 0)
  return out
}

/** 评测数据区常用：递归取 JSON，默认跳过 round.json */
export function listJsonFiles(dir, { skipNames = ['round.json'] } = {}) {
  return walkFiles(dir, { include: /\.json$/, skipNames })
}

/** 读文本并剥 BOM（仓内 PowerShell 事故的主要来源） */
export function readTextFile(p) {
  return readFileSync(p, 'utf8').replace(/^\uFEFF/, '')
}

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const normalizeRe = (re) => new RegExp(re.source, re.flags.replace(/[gy]/g, ''))

/** 按词（默认）或正则逐行匹配；返回 { file, line, text } */
export function grepFiles(files, patterns, { regex = false, ignoreCase = false } = {}) {
  const matchers = patterns.map((p) => {
    if (p instanceof RegExp) return normalizeRe(p)
    if (regex) return new RegExp(p, ignoreCase ? 'i' : '')
    return new RegExp(escapeRe(p), ignoreCase ? 'i' : '')
  })
  const hits = []
  for (const file of files) {
    let text
    try {
      text = readTextFile(file)
    } catch {
      continue
    }
    text.split(/\r?\n/).forEach((line, i) => {
      if (matchers.some((re) => re.test(line))) hits.push({ file, line: i + 1, text: line })
    })
  }
  return hits
}
