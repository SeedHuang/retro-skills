import { maybePrintHelp } from '../../../scripts/common/lib/cli-entry.mjs';
import { SPECS } from '../../../scripts/common/lib/cli-specs.mjs';
if (maybePrintHelp(SPECS['verify'], import.meta.url)) process.exit(0);

import { readFileSync, existsSync } from 'node:fs'
import { basename, dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from './args.mjs'
import { expand, verify, anyError } from '../../../src/docgen/models/agents/verify-models.mjs'
const here = dirname(fileURLToPath(import.meta.url))
const ENGINE = resolve(here, '..', '..', '..', 'data', 'docgen', 'models', 'agents')
// 位置参数 = 模型文件；--ref <file> 追加等价比对；--shared <file> 覆盖共享层
const { positional, flags } = parseArgs(process.argv.slice(2), ['ref', 'shared'])
const modelPath = positional[0]
if (!modelPath) {
  console.error('用法：node scripts/verify.mjs <model.json> [--ref <model.json>] [--shared <shared.json>]')
  process.exit(1)
}
const base = basename(modelPath)
const id = base === 'index.json' ? basename(dirname(modelPath)) : base.replace(/-model\.json$/, '')
const sharedPath = resolve(flags.shared || join(ENGINE, 'jsons', '_shared.json'))
let shared
try {
  shared = JSON.parse(readFileSync(sharedPath, 'utf8'))
} catch (e) {
  console.error(`共享层不可用：${sharedPath}（${e.message}）`)
  process.exit(1)
}
// 缺基线默认判失败：不许静默退成「只判 19 类码」；草稿模式须显式 --allow-no-baseline
const allowNoBaseline = Boolean(flags['allow-no-baseline'])
const hasBaseline = existsSync(join(ENGINE, 'jsons', id, '_baseline.json'))
if (!hasBaseline && !allowNoBaseline) {
  console.error(`缺基线：jsons/${id}/_baseline.json（草稿模式请显式传 --allow-no-baseline）`)
  process.exit(1)
}
const r = verify(id, { modelPath: resolve(modelPath), baseline: hasBaseline, shared })
const ok = !anyError(r)
// 错误字段的通用投影：只列非空的错误位，不在此另写一份码表（码义见 references/checks.md）
const INFO = new Set(['name', 'tier', 'must', 'never', 'pred', 'rec', 'modelType', 'modelFiles', 'policyFiles'])
const codes = Object.fromEntries(
  Object.entries(r).filter(([k, v]) => !INFO.has(k) && (Array.isArray(v) ? v.length > 0 : Boolean(v)))
)
let refOk = true
let refNote = ''
if (flags.ref) {
  refOk = JSON.stringify(expand(resolve(modelPath), shared)) === JSON.stringify(expand(resolve(flags.ref), shared))
  refNote = refOk ? ' REF_EQUIVALENT' : ` REF_DIFF:${flags.ref}`
}
const status = ok ? (hasBaseline ? 'EQUIVALENT' : 'CHECKS_PASS') : 'FAIL'
const codesText = ok ? '' : ` codes:${JSON.stringify(codes)}`
console.log(`${id} [${r.modelType || '-'}] ${status}${refNote}${codesText}`)
process.exitCode = ok && refOk ? 0 : 1