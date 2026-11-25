// 编排偏差账本：只记流程偏差，不进模型分数（spec §4.3）
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'

export function readDeviations(base) {
  const file = join(base, 'deviations.json')
  return existsSync(file)
    ? JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/, ''))
    : { rule: basename(base), items: [] }
}

export function appendDeviation(base, item) {
  const doc = readDeviations(base)
  doc.items.push({ at: new Date().toISOString(), ...item })
  const file = join(base, 'deviations.json')
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, `${JSON.stringify(doc, null, 2)}\n`)
}

/** 仅在账本无同 kind+file 记录时追加（供每次 record 都会重扫的幂等偏差使用，避免重复膨胀） */
export function appendDeviationOnce(base, item) {
  if (readDeviations(base).items.some((x) => x.kind === item.kind && x.file === item.file)) return false
  appendDeviation(base, item)
  return true
}
