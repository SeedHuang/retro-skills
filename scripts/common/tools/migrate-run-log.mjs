// migrate-run-log.mjs —— 把旧单文件账本 runs.jsonl 按行内本地日期拆进 runs-YYYY-MM-DD.jsonl，再把原文件改名成 .bak。
// 用法：node scripts/common/tools/migrate-run-log.mjs [--dry-run] [--root <dir>]
// 为什么必须拆：写方已按日分片，旧单文件 460 KB 既不进分片正则（报告统计不到），也不会被 archive() 打包。
// 行内容原样搬运，只改文件归属；日期优先取该行的 `at`，旧 gate 行没有 `at` 时回落到 `atMs`（Task 2 之前写的行）。
// 幂等：旧文件不存在 → 「无旧账本，跳过」exit 0；runs-legacy.jsonl.bak 已存在 → 报错 exit 1（绝不覆盖历史备份）。
// 二次跑不产生重复：目标分片里已有的同内容行不再追加；无法定位日期的坏行会让整次迁移中止且不落盘（宁可不动，不丢账）。
import { appendFileSync, existsSync, mkdirSync, readFileSync, renameSync } from 'node:fs'
import { join, relative, resolve, sep } from 'node:path'
import { REPO } from '../lib/repo-root.mjs'
import { RUN_LOG_DIR_REL, RUN_LOG_REL, dayFileName } from '../lib/check-run-log.mjs'

const argv = process.argv.slice(2)
const dryRun = argv.includes('--dry-run')
// --root：把「搬哪本账」指到临时目录（测试用），缺省仓根；显式给了但缺值必须报错，不得静默回落真账本
const rootIdx = argv.indexOf('--root')
if (rootIdx >= 0 && (!argv[rootIdx + 1] || argv[rootIdx + 1].startsWith('--'))) {
  console.error('--root 缺值：请给出账本根目录')
  process.exit(2)
}
const root = rootIdx >= 0 ? resolve(argv[rootIdx + 1]) : REPO

const dirPath = join(root, RUN_LOG_DIR_REL)
const srcPath = join(root, RUN_LOG_REL)
const bakPath = join(dirPath, 'runs-legacy.jsonl.bak')
const rel = (p) => relative(root, p).split(sep).join('/')

const pad2 = (n) => String(n).padStart(2, '0')
const ymd = (d) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`

if (!existsSync(srcPath)) {
  console.log('无旧账本，跳过')
  process.exit(0)
}
if (existsSync(bakPath)) {
  console.error(`已有备份 ${rel(bakPath)}：上一次迁移未清理，先人工确认再跑（不覆盖历史备份）`)
  process.exit(1)
}

// 一行的归属日期：`at` 是写方新加的（本地日语义），旧 gate 行只有 `atMs`
function dateOf(row) {
  const at = typeof row.at === 'string' ? Date.parse(row.at) : NaN
  if (Number.isFinite(at)) return ymd(new Date(at))
  if (typeof row.atMs === 'number' && Number.isFinite(row.atMs)) return ymd(new Date(row.atMs))
  return null
}

const byDay = new Map()
let lineNo = 0
let total = 0
for (const raw of readFileSync(srcPath, 'utf8').split('\n')) {
  lineNo += 1
  const line = raw.trim()
  if (!line) continue
  let row
  try {
    row = JSON.parse(line)
  } catch {
    console.error(`runs.jsonl 第 ${lineNo} 行不是合法 JSON：迁移中止（未改动任何文件）`)
    process.exit(1)
  }
  const day = dateOf(row)
  if (day === null) {
    console.error(`runs.jsonl 第 ${lineNo} 行既无 at 也无 atMs：无法定位日分片，迁移中止（未改动任何文件）`)
    process.exit(1)
  }
  total += 1
  const lines = byDay.get(day) ?? []
  lines.push(line)
  byDay.set(day, lines)
}

if (total === 0) {
  console.log(`旧账本 ${rel(srcPath)} 没有可迁移的行；跳过`)
  process.exit(0)
}

// 目标分片里已有的同内容行不重复追加：上一次迁移中途失败后重跑不会造出重复行
function pendingOf(day, lines) {
  const target = join(dirPath, dayFileName(new Date(`${day}T00:00:00`)))
  const existing = new Set(
    existsSync(target) ? readFileSync(target, 'utf8').split('\n').map((s) => s.trim()).filter(Boolean) : [],
  )
  return { target, add: lines.filter((l) => !existing.has(l)), existed: existing.size > 0 }
}

const days = [...byDay.keys()].sort()
if (dryRun) {
  let added = 0
  for (const day of days) {
    const { target, add } = pendingOf(day, byDay.get(day))
    added += add.length
    console.log(`[dry-run] ${rel(target)}  将追加 ${add.length} 行（源 ${byDay.get(day).length} 行）`)
  }
  console.log(`[dry-run] 共 ${total} 行 / ${days.length} 个日分片，其中 ${added} 行待写入；不落盘，原文件保持 ${rel(srcPath)}`)
  process.exit(0)
}

mkdirSync(dirPath, { recursive: true })
for (const day of days) {
  const lines = byDay.get(day)
  const { target, add, existed } = pendingOf(day, lines)
  if (add.length === 0) {
    console.log(`${rel(target)}  无新增（同内容行已存在）`)
    continue
  }
  // 目标已有内容且末行没换行时先补一个：直接拼会把两条 JSON 粘成一行
  const prev = existed ? readFileSync(target, 'utf8') : ''
  const lead = prev && !prev.endsWith('\n') ? '\n' : ''
  appendFileSync(target, `${lead}${add.join('\n')}\n`)
  console.log(`${rel(target)}  追加 ${add.length} 行（源 ${lines.length} 行${lines.length - add.length > 0 ? `，重复 ${lines.length - add.length} 行` : ''}）`)
}
renameSync(srcPath, bakPath)
console.log(`共迁移 ${total} 行 / ${days.length} 个日分片；原文件已改名为 ${rel(bakPath)}`)
