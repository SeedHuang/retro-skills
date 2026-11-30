// 索引引擎（spec §3 家族表 / §4 索引状态）：按家族表生成 `output/registry/index.json` 并做新鲜度校验。
// `--write` 原子写、稳定排序、无时间戳（两次生成必须同字节）；`--check` 重算比对。
// 错误码：INDEX_MISSING（缺文件）/ INDEX_STALE（内容与源不一致）/ INDEX_EMPTY_FAMILY（家族 0 条）。
import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { isMainModule } from '@seedhuang/retro-skills-utils/cli/args'
import { writeFileAtomic } from '@seedhuang/retro-skills-utils/fs/atomic-write'
import { buildIndex } from '../../../src/docgen/registry/manifest.ts'
import { SPECS } from '../../common/lib/cli-specs.mjs'
import { REPO } from '../../common/lib/repo-root.mjs'

const DEFAULT_OUT = resolve(REPO, 'output', 'registry', 'index.json')

// cli 家族：命令名是数据侧字面量，运行期按 `SPECS` 的键取用（spec §3 家族表 cli）
const cliEntries = () =>
  Object.keys(SPECS).sort().map((id) => ({ id, group: SPECS[id].group, family: 'cli' }))

/** 全量索引：manifest 的家族 + cli 家族，家族名统一排序（保证两次生成同字节） */
export function fullIndex() {
  const base = buildIndex()
  const merged = { ...base.families, cli: { entries: cliEntries() } }
  const families = {}
  for (const name of Object.keys(merged).sort()) families[name] = merged[name]
  return { families }
}

/** 稳定序列化：2 空格缩进 + 末尾单换行（无时间戳、无版本号） */
export const serializeIndex = (idx) => `${JSON.stringify(idx, null, 2)}\n`

/** 空家族：任何家族 0 条都算失能，不得当成「没有问题」 */
export function emptyFamilies(idx) {
  return Object.entries(idx.families)
    .filter(([, f]) => !Array.isArray(f.entries) || f.entries.length === 0)
    .map(([name]) => name)
}

/**
 * 三方差集（spec §3）：`used`（实际用到）/ `discovered`（源表扫出）/ `registered`（索引文件）。
 * - used 有、registered 无 → MISSING_IN_REGISTRY（用了未登记）
 * - registered 有、discovered 无 → MISSING_IN_DISCOVERY（索引里有源表没有的）
 * - discovered 有、used 无 → UNUSED（警告，不红）
 * 只在 operator 家族上做（其余家族的 id 与算子不同域）。
 */
export function reconcile({ discovered, registered, used }) {
  const errs = []
  const warns = []
  const reg = new Set(registered)
  const disc = new Set(discovered)
  for (const id of used) if (!reg.has(id)) errs.push(`MISSING_IN_REGISTRY:${id}`)
  for (const id of reg) if (!disc.has(id)) errs.push(`MISSING_IN_DISCOVERY:${id}`)
  for (const id of disc) if (!used.includes(id)) warns.push(`UNUSED:${id}`)
  return { errs, warns }
}

function parseArgs(argv) {
  const out = { write: false, check: false, path: DEFAULT_OUT, used: null }
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i]
    if (a === '--write') out.write = true
    else if (a === '--check') out.check = true
    else if (a === '--out') {
      const v = argv[++i]
      if (!v) throw new Error('--out 需要路径')
      out.path = resolve(v)
    } else if (a === '--used') {
      const v = argv[++i]
      if (!v) throw new Error('--used 需要文件路径')
      out.used = resolve(v)
    } else throw new Error(`未知参数：${a}`)
  }
  if (out.write === out.check) throw new Error('必须且只能给 --write / --check 之一')
  return out
}

function main(argv) {
  let args
  try {
    args = parseArgs(argv)
  } catch (e) {
    console.error(`registry-index 用法错：${e.message}`)
    return 2
  }

  let idx
  try {
    idx = fullIndex()
  } catch (e) {
    console.error(`registry-index 构建失败：${e.message}`)
    return 2
  }
  const total = Object.values(idx.families).reduce((n, f) => n + f.entries.length, 0)

  const empty = emptyFamilies(idx)
  if (empty.length > 0) {
    for (const name of empty) console.error(`INDEX_EMPTY_FAMILY:${name}`)
  }

  if (args.write) {
    if (empty.length > 0) {
      console.error('registry-index 未写入：存在空家族')
      return 1
    }
    mkdirSync(dirname(args.path), { recursive: true })
    writeFileAtomic(args.path, serializeIndex(idx))
    console.log(`index ok（${Object.keys(idx.families).length} 个家族 / ${total} 条；已写入 ${args.path}）`)
    return 0
  }

  // --check
  if (!existsSync(args.path)) {
    console.error(`INDEX_MISSING:${args.path}`)
    console.error('registry-index 未生成：先跑 `npm run index:write`')
    return 1
  }
  const actual = readFileSync(args.path, 'utf8')
  if (actual !== serializeIndex(idx)) {
    console.error(`INDEX_STALE:${args.path}`)
    console.error('registry-index 与源不一致：重跑 `npm run index:write`')
    return 1
  }
  if (empty.length > 0) return 1

  // 三方差集：只在给了 --used 时比（生产默认 = 自洽，不引入后门）
  if (args.used) {
    let usedIds
    try {
      usedIds = JSON.parse(readFileSync(args.used, 'utf8'))
      if (!Array.isArray(usedIds)) throw new Error('--used 文件必须是字符串数组')
    } catch (e) {
      console.error(`registry-index 读 --used 失败：${e.message}`)
      return 2
    }
    const discovered = idx.families.operator.entries.map((e) => e.id)
    const registered = JSON.parse(actual).families.operator.entries.map((e) => e.id)
    const { errs, warns } = reconcile({ discovered, registered, used: usedIds })
    for (const w of warns) console.error(w)
    if (errs.length > 0) {
      for (const e of errs) console.error(e)
      return 1
    }
  }

  console.log(`index ok（${Object.keys(idx.families).length} 个家族 / ${total} 条）`)
  return 0
}

if (isMainModule(import.meta.url)) {
  process.exitCode = main(process.argv.slice(2))
}
