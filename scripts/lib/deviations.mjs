// 编排偏差账本：只记流程偏差，不进模型分数（spec §4.3）
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { basename, join } from 'node:path'

export function readDeviations(base) {
  const file = join(base, 'deviations.json')
  return existsSync(file)
    ? JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/, ''))
    : { rule: basename(base), items: [] }
}

export function appendDeviation(base, item) {
  const doc = readDeviations(base)
  doc.items.push({ at: new Date().toISOString(), ...item })
  writeFileSync(join(base, 'deviations.json'), `${JSON.stringify(doc, null, 2)}\n`)
}
