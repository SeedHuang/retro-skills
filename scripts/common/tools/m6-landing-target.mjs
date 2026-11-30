// M6 Task 5 批 2：landing 字符串 → { kind, target }。
// 只做机械归类；target 保留原字符串，正文渲染仍只打印 target。
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { REPO } from '../lib/repo-root.mjs'

const ROOTS = [
  join(REPO, 'data', 'docgen', 'models', 'rules', 'jsons'),
  join(REPO, 'data', 'docgen', 'models', 'skills'),
]

export function toLanding(value) {
  const target = String(value)
  const kind = target.startsWith('docs-placement /')
    ? 'section'
    : /-record$/.test(target)
      ? 'ledger'
      : target.includes('输出')
        ? 'command'
        : 'artifact'
  return { kind, target }
}

export function migrateTree(node) {
  if (!node || typeof node !== 'object') return 0
  if (Array.isArray(node)) return node.reduce((n, x) => n + migrateTree(x), 0)
  let count = 0
  if (typeof node.landing === 'string') {
    node.landing = toLanding(node.landing)
    count += 1
  }
  for (const v of Object.values(node)) count += migrateTree(v)
  return count
}

function jsonFiles(root) {
  if (!existsSync(root)) return []
  const out = []
  for (const ent of readdirSync(root, { withFileTypes: true })) {
    const p = join(root, ent.name)
    if (ent.isDirectory()) out.push(...jsonFiles(p))
    else if (ent.name.endsWith('.json') && !ent.name.endsWith('.testcase.json') && !ent.name.endsWith('_baseline.json')) out.push(p)
  }
  return out
}

export function migrateAll({ dryRun = true } = {}) {
  const changes = []
  for (const root of ROOTS) {
    for (const file of jsonFiles(root)) {
      const data = JSON.parse(readFileSync(file, 'utf8'))
      const count = migrateTree(data)
      if (!count) continue
      changes.push({ file, count })
      if (!dryRun) writeFileSync(file, `${JSON.stringify(data, null, 2)}\n`)
    }
  }
  return changes
}

const isMain = process.argv[1] && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url))
if (isMain) {
  const dryRun = !process.argv.slice(2).includes('--write')
  const changes = migrateAll({ dryRun })
  for (const c of changes) console.log(`${dryRun ? 'DRY' : 'WRITE'} ${c.file} ${c.count}`)
  console.log(`${dryRun ? 'dry-run' : 'write'} done：${changes.length} 个文件 / ${changes.reduce((n, c) => n + c.count, 0)} 处`)
}
