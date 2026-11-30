import { maybePrintHelp } from '../../common/lib/cli-entry.mjs';
import { SPECS } from '../../common/lib/cli-specs.mjs';
if (maybePrintHelp(SPECS['verify'], import.meta.url)) process.exit(0);

import { readFileSync, existsSync } from 'node:fs'
import { basename, dirname, join, resolve } from 'node:path'
import { parseArgs } from './args.mjs'
// 校验体与展开的单源：与生产门禁（`verify` / `checks`）同一实现，不在此另写一份
import { report, anyError } from '../../../src/docgen/models/agents/verify/checks.ts'
import { expand } from '../../../src/docgen/models/agents/verify/expand.ts'
import { kind as agentKind } from '../../../src/docgen/models/agents/kind.ts'
import { resolveEntry, loadShared } from '../../../src/docgen/infra/load.ts'
// 位置参数 = 模型文件；--ref <file> 追加等价比对；--shared <file> 覆盖共享层
const { positional, flags } = parseArgs(process.argv.slice(2), ['ref', 'shared'])
const modelPath = positional[0]
if (!modelPath) {
  console.error('用法：node scripts/agent-modeling/lib/verify.mjs <model.json> [--ref <model.json>] [--shared <shared.json>]')
  process.exit(1)
}
const base = basename(modelPath)
const id = base === 'index.json' ? basename(dirname(modelPath)) : base.replace(/-model\.json$/, '')
let shared
try {
  // 共享层缺省取 kind 声明的单源（`_shared.json`），不再拼裸路径
  shared = flags.shared ? JSON.parse(readFileSync(resolve(flags.shared), 'utf8')) : loadShared(agentKind)
} catch (e) {
  console.error(`共享层不可用：${flags.shared ?? '_shared.json'}（${e.message}）`)
  process.exit(1)
}
// 缺基线默认判失败：不许静默退成「只判 19 类码」；草稿模式须显式 --allow-no-baseline
// 基线位置由 kind 声明的目录形态决定（`resolveEntry`），不再硬编码 jsons/<id>/ 路径
const allowNoBaseline = Boolean(flags['allow-no-baseline'])
// 模型可以不在本 kind 的数据根下（草稿）：resolveEntry 找不到 id 时按「无基线」处理，不升级成 exit 2
let hasBaseline = false
try { hasBaseline = existsSync(join(resolveEntry(agentKind, id).dirPath, '_baseline.json')) } catch { hasBaseline = false }
if (!hasBaseline && !allowNoBaseline) {
  console.error(`缺基线：${id}/_baseline.json（草稿模式请显式传 --allow-no-baseline）`)
  process.exit(1)
}
const r = report(id, { modelPath: resolve(modelPath), baseline: hasBaseline, shared })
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