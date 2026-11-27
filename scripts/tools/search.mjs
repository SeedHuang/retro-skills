// scripts/tools/search.mjs —— 给关键词扫全仓（只读）
// 用法：
//   node scripts/tools/search.mjs TODO [FIXME ...]              # 多个词为「或」
//   node scripts/tools/search.mjs 'a\\d+' --regex
//   node scripts/tools/search.mjs TODO --include '*.md' --fail-on-hit
//   node scripts/tools/search.mjs xxx --json --limit 20
//   node scripts/tools/search.mjs msg --include 'rules/*.md'          # 带目录的 glob 按仓库相对路径匹配
//   node scripts/tools/search.mjs --include '*.md' -- '--model <m>'   # -- 之后全部当关键词（选项写在 -- 前）
// 默认只扫文本类扩展名，默认跳过 .git / node_modules / tmp 等（见 lib/scan.mjs）
import { existsSync } from 'node:fs'
import { dirname, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { grepFiles, toPosix, walkFiles } from '../lib/scan.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
const REPO = resolve(HERE, '..', '..')
const TEXT_EXT = /\.(md|mjs|cjs|js|json|ya?ml|txt|ps1|sh|toml)$/i

function parseArgs(argv) {
  const o = { terms: [], regex: false, ignoreCase: false, include: null, root: REPO, json: false, failOnHit: false, limit: 0 }
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i]
    if (a === '--') {
      o.terms.push(...argv.slice(i + 1))
      break
    }
    const needValue = () => {
      const v = argv[i + 1]
      if (v === undefined || v.startsWith('--')) throw new Error(`${a} 缺值`)
      i += 1
      return v
    }
    if (a === '--regex') o.regex = true
    else if (a === '--ignore-case') o.ignoreCase = true
    else if (a === '--include') o.include = needValue()
    else if (a === '--root') o.root = resolve(needValue())
    else if (a === '--json') o.json = true
    else if (a === '--fail-on-hit') o.failOnHit = true
    else if (a === '--limit') o.limit = Number(needValue()) || 0
    else if (a.startsWith('--')) throw new Error(`未知参数：${a}`)
    else o.terms.push(a)
  }
  if (!o.terms.length) throw new Error('至少给一个关键词')
  return o
}

const globToRe = (g) => new RegExp(`^${g.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*')}$`, 'i')

function main() {
  const o = parseArgs(process.argv.slice(2))
  if (!existsSync(o.root)) throw new Error(`root 不存在：${o.root}`)
  const includePath = Boolean(o.include && o.include.includes('/'))
  const include = o.include ? globToRe(o.include) : TEXT_EXT
  const files = walkFiles(o.root, { include, includePath })
  const hits = grepFiles(files, o.terms, { regex: o.regex, ignoreCase: o.ignoreCase })
  const shown = o.limit > 0 ? hits.slice(0, o.limit) : hits
  const rel = (p) => toPosix(relative(o.root, p))
  if (o.json) {
    console.log(JSON.stringify({ root: toPosix(o.root), terms: o.terms, total: hits.length, hits: shown.map((h) => ({ ...h, file: rel(h.file) })) }, null, 2))
  } else {
    for (const h of shown) console.log(`${rel(h.file)}:${h.line}: ${h.text}`)
    console.log(`hits=${hits.length} files=${new Set(hits.map((h) => h.file)).size}`)
  }
  if (o.failOnHit && hits.length) process.exitCode = 1
}

main()
