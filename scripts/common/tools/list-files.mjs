// list-files.mjs —— 只读工具：列文件 / 数文件 / 按扩展名或基名过滤（M1，PRD §4.2–4.3）。
// 边界：只管文件系统，不读 JSON、不做业务判断；新用途新增第三个工具，不在这里加 --json / --field。
// 遍历复用 common/lib/scan.mjs 的 walkFiles（全仓「枚举文件」单源），不新写递归。
import { existsSync, readdirSync, statSync } from 'node:fs'
import { resolve } from 'node:path'
import { isMainModule } from '@seedhuang/retro-skills-utils/cli/args'
import { REPO } from '../lib/repo-root.mjs'
import { walkFiles } from '../lib/scan.mjs'

const USAGE = 'usage: node scripts/common/tools/list-files.mjs <dir> [--ext .md] [--recurse] [--dirs] [--count] [--name] [--basename-like <pattern>]'

const BOOL_FLAGS = { '--recurse': 'recurse', '--dirs': 'dirs', '--count': 'count', '--name': 'name' }
const VALUE_FLAGS = { '--ext': 'ext', '--basename-like': 'basenameLike' }

const usageError = (message) => {
  const e = new Error(`${message}\n${USAGE}`)
  e.exitCode = 2
  return e
}

function parseArgs(argv) {
  const out = { dir: '', ext: '', recurse: false, dirs: false, count: false, name: false, basenameLike: '' }
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i]
    if (BOOL_FLAGS[a]) {
      out[BOOL_FLAGS[a]] = true
      continue
    }
    const key = VALUE_FLAGS[a]
    if (key) {
      const v = argv[i + 1]
      if (v === undefined || v === '' || v.startsWith('--')) throw usageError(`${a} 缺值`)
      out[key] = v
      i += 1
      continue
    }
    if (a.startsWith('-')) throw usageError(`未知参数：${a}`)
    if (out.dir) throw usageError(`只接受一个目录参数（多余：${a}）`)
    out.dir = a
  }
  if (!out.dir) throw usageError('缺目录参数')
  return out
}

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** PowerShell `-like` 的通配只有 `*` / `?`，且大小写不敏感；其余字符按字面匹配 */
function likeToRegExp(pattern) {
  const body = [...pattern].map((ch) => (ch === '*' ? '.*' : ch === '?' ? '.' : escapeRe(ch))).join('')
  return new RegExp(`^${body}$`, 'i')
}

const byPath = (x, y) => x.toLowerCase().localeCompare(y.toLowerCase())

function listDirs(dir) {
  return readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort(byPath)
}

function listFiles(dir, { ext, recurse, name, basenameLike }) {
  const include = ext ? new RegExp(`${escapeRe(ext.startsWith('.') ? ext : `.${ext}`)}$`) : undefined
  let files = walkFiles(dir, { include, relativePaths: name, maxDepth: recurse ? Infinity : 0 })
  if (basenameLike) {
    const re = likeToRegExp(basenameLike)
    files = files.filter((p) => re.test(p.split(/[\\/]/).pop()))
  }
  return files.sort(byPath)
}

function main(argv) {
  const opt = parseArgs(argv)
  const target = resolve(REPO, opt.dir)
  if (!existsSync(target)) {
    console.error(`目录不存在：${opt.dir}`)
    return 1
  }
  if (!statSync(target).isDirectory()) {
    console.error(`不是目录：${opt.dir}`)
    return 1
  }

  const items = opt.dirs ? listDirs(target) : listFiles(target, opt)
  if (opt.count) {
    process.stdout.write(`${items.length}\n`)
    return 0
  }
  if (items.length) process.stdout.write(`${items.join('\n')}\n`)
  return 0
}

if (isMainModule(import.meta.url)) {
  try {
    process.exitCode = main(process.argv.slice(2))
  } catch (e) {
    console.error(e.message)
    process.exitCode = e.exitCode ?? 2
  }
}
