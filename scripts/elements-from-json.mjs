// 把执行者的 JSON 要素转成 `record --elements` 要的要素文本：自动补 format-spec-sha 首行并按白名单校验。
// 目的：消灭「多余键 / 缺指纹行 / key：value 形态错」三类格式毛刺，代理只负责填值。
// 用法：
//   node scripts/elements-from-json.mjs --json <single.json>
//   node scripts/elements-from-json.mjs --json <batch.json>        # {"items":[{out,elements}, ...]}
//   可选：--out <path>（单条输入且 JSON 未给 out 时）、--drop-unknown（只丢弃未知键并告警）
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { ELEMENT_KEYS, formatSpecSha } from './wrap-answer.mjs'
import { IntakeError, normalizeEnvelope, pickKnown, readJsonDoc, renderKeyValue } from './lib/intake.mjs'

const fail = (code, message) => {
  const e = new Error(message)
  e.exitCode = code
  return e
}

/** JSON 要素 → 要素文本；未知键默认报错，dropUnknown 时丢弃并返回名单 */
export function renderElements(elements, { dropUnknown = false } = {}) {
  const { known, unknown } = pickKnown(elements, ELEMENT_KEYS)
  if (unknown.length && !dropUnknown) throw new IntakeError(`未知要素：${unknown.join(', ')}（可用：${ELEMENT_KEYS.join(' / ')}）`)
  return { text: renderKeyValue([`format-spec-sha: ${formatSpecSha()}`], known), unknown }
}

function parseArgs(argv) {
  const o = { json: null, out: null, dropUnknown: false }
  const valueOf = (i, flag) => {
    const v = argv[i + 1]
    if (v === undefined || v === '' || v.startsWith('--')) throw fail(2, `${flag} 缺值`)
    return v
  }
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i]
    if (a === '--json') o.json = valueOf(i++, '--json')
    else if (a === '--out') o.out = valueOf(i++, '--out')
    else if (a === '--drop-unknown') o.dropUnknown = true
    else throw fail(2, `未知参数：${a}`)
  }
  if (!o.json) throw fail(2, '必须给 --json <文件>')
  return o
}

export function main(argv = process.argv.slice(2)) {
  try {
    const o = parseArgs(argv)
    const doc = readJsonDoc(o.json)
    const items = normalizeEnvelope(doc, { batchKey: 'items' })
    // --out 只用于单条：多项共用同一路径会静默互相覆盖，且计数虚报
    if (items.length > 1 && o.out) throw new IntakeError('--out 只能用于单条输入；多项输入请给每项 out')
    let written = 0
    for (const [i, item] of items.entries()) {
      const out = item?.out ? resolve(item.out) : (o.out ? resolve(o.out) : null)
      if (!out) throw new IntakeError(`第 ${i + 1} 项缺 out（或用 --out 指定单条输出）`)
      const { text, unknown } = renderElements(item.elements ?? item, { dropUnknown: o.dropUnknown })
      if (unknown.length) console.error(`警告：第 ${i + 1} 项丢弃未知键：${unknown.join(', ')}`)
      mkdirSync(dirname(out), { recursive: true })
      writeFileSync(out, text, 'utf8')
      written += 1
    }
    console.log(`elements ok：${written} 份`)
    return 0
  } catch (e) {
    console.error(`${e.exitCode === 2 ? 'InvalidInput' : 'Error'}: ${e.message}`)
    return e.exitCode ?? 1
  }
}

const isMain = (() => {
  try { return resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url)) } catch { return false }
})()
if (isMain) process.exit(main())
