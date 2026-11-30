// M6 Task 4：把 agent 的句子模板拆成结构 parts。
// 只做机械拆分，不判断语义；--dry-run 只报告，--write 才落盘。
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { REPO } from '../lib/repo-root.mjs'

const AGENTS_DIR = join(REPO, 'data', 'docgen', 'models', 'agents', 'jsons')

/** `a{b}c` → ['a', { slot: 'b' }, 'c'] */
export function splitTemplate(template) {
  const text = String(template)
  const parts = []
  let last = 0
  for (const m of text.matchAll(/\{([a-zA-Z0-9_]+)\}/g)) {
    if (m.index > last) parts.push(text.slice(last, m.index))
    parts.push({ slot: m[1] })
    last = m.index + m[0].length
  }
  if (last < text.length) parts.push(text.slice(last))
  return parts
}

/** 描述模板 → parts；保留原 joiner */
export function migrateDescription(template, joiner = '') {
  return { parts: splitTemplate(template), joiner }
}

/** note 模板 → parts */
export function migrateNote(template) {
  return { parts: splitTemplate(template) }
}

/** 扫描并可选写入；返回每处改动 */
export function migrateModels({ dryRun = true } = {}) {
  const changes = []

  const sharedPath = join(AGENTS_DIR, '_shared.json')
  const shared = JSON.parse(readFileSync(sharedPath, 'utf8'))
  if (shared.verdicts && typeof shared.verdicts.noteTemplate === 'string') {
    const next = migrateNote(shared.verdicts.noteTemplate)
    delete shared.verdicts.noteTemplate
    shared.verdicts.note = next
    changes.push({ file: sharedPath, field: 'verdicts.noteTemplate' })
    if (!dryRun) writeFileSync(sharedPath, `${JSON.stringify(shared, null, 2)}\n`)
  }

  for (const ent of readdirSync(AGENTS_DIR, { withFileTypes: true })) {
    if (!ent.isDirectory() || ent.name.startsWith('_')) continue
    const modelPath = join(AGENTS_DIR, ent.name, 'index.json')
    if (!existsSync(modelPath)) continue
    const model = JSON.parse(readFileSync(modelPath, 'utf8'))
    const desc = model.seat && model.seat.description
    if (!desc || typeof desc.template !== 'string') continue
    const next = migrateDescription(desc.template, desc.joiner || '')
    delete desc.template
    desc.parts = next.parts
    changes.push({ file: modelPath, field: 'seat.description.template' })
    if (!dryRun) writeFileSync(modelPath, `${JSON.stringify(model, null, 2)}\n`)
  }

  return changes
}

const isMain = process.argv[1] && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url))
if (isMain) {
  const args = process.argv.slice(2)
  const dryRun = !args.includes('--write')
  const changes = migrateModels({ dryRun })
  for (const c of changes) console.log(`${dryRun ? 'DRY' : 'WRITE'} ${c.file} ${c.field}`)
  console.log(`${dryRun ? 'dry-run' : 'write'} done：${changes.length} 处`)
}
