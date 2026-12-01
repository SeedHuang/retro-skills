// 表达能力覆盖门 L1 / L2（spec §7.1 / §7.2）。
// L1：产物里出现的每种结构，必须能在布局表里找到表达方式；找不到即 `UNMAPPED_STRUCTURE`。
// L2：登记过的算子要么带 `judge`（可判定），要么带非空 `textReason`（声明不参与判定），二者皆无即 `OPERATOR_UNJUDGED`。
//
// 码名口径（审计 P1-08，取方案①）：门内做映射——参数侧 `BAD_ARG:<id>.textReason`（`assertOrthogonal` 产出）
// 与 L2 的 `OPERATOR_UNJUDGED:<id>` 是同一件事的两种写法；门内比对两者，若一边有值另一边恒 0 即判「假绿」。
//
// 模式：默认 `--report`（退出码恒 0，只把计数打到 ok 行；仅「扫描 0 个」报红）。`--check` 在 Task 7 接入。
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { isMainModule } from '@seedhuang/retro-skills-utils/cli/args'
import { OPERATORS, assertOrthogonal } from '../../../src/docgen/models/shared/operators.ts'
import { loadCases } from '../../../src/docgen/models/shared/operator-cases.ts'
import { ARTIFACTS_DIR_NAME } from '../../../src/layout.ts'
import { REPO } from '../lib/repo-root.mjs'

/** L1 表外特征：整行或行内加粗。布局表里没有「加粗」这种结构（spec §7.1 六类特征不含它） */
const BOLD = /(?:\*\*|__)/

/** 产物清单：`output/agents/*.md` + `output/rules/*.md`；`file` 是仓库相对路径（posix 分隔） */
export function listProducts(root) {
  const out = []
  for (const fam of ['agents', 'rules']) {
    const dir = join(root, ARTIFACTS_DIR_NAME, fam)
    if (!existsSync(dir)) continue
    for (const f of readdirSync(dir)) {
      if (!f.endsWith('.md')) continue
      out.push({ file: `${ARTIFACTS_DIR_NAME}/${fam}/${f}`, text: readFileSync(join(dir, f), 'utf8') })
    }
  }
  return out
}

/** L1：逐行找表外特征，返回 `UNMAPPED_STRUCTURE:<file>:<line>`（行号从 1 起） */
export function scanStructure(products) {
  const out = []
  for (const { file, text } of products) {
    text.split(/\r?\n/).forEach((line, i) => {
      if (BOLD.test(line)) out.push(`UNMAPPED_STRUCTURE:${file}:${i + 1}`)
    })
  }
  return out
}

/** L2：`judge` 类必须有 judge 函数；`text` 类必须有非空 textReason */
export function scanOperators(ops = OPERATORS) {
  const out = []
  for (const [id, o] of Object.entries(ops)) {
    if (o.kind === 'judge' && typeof o.judge !== 'function') out.push(`OPERATOR_UNJUDGED:${id}`)
    else if (o.kind === 'text' && !(typeof o.textReason === 'string' && o.textReason.trim() !== '')) out.push(`OPERATOR_UNJUDGED:${id}`)
  }
  return out
}

/** 假绿护栏：参数侧有 textReason 失败而 L2 计数为 0（或反之），说明两侧码名脱钩 */
export function crossCheck(unjudged, orthoFindings) {
  const paramSide = orthoFindings.filter((f) => /textReason/.test(f)).length
  const l2Side = unjudged.filter((f) => f.startsWith('OPERATOR_UNJUDGED:')).length
  if (paramSide === l2Side) return []
  return [`OPERATOR_UNJUDGED:code-mismatch:${paramSide}`]
}

export function run(root = REPO) {
  const products = listProducts(root)
  if (products.length === 0) throw new Error(`expressiveness: 扫描 0 个产物（判据失能，root=${root}）`)
  const struct = scanStructure(products)
  const unjudged = scanOperators()
  const ortho = assertOrthogonal(OPERATORS, loadCases(root))
  const findings = [...struct, ...unjudged, ...crossCheck(unjudged, ortho)]
  const n = (k) => findings.filter((f) => f.startsWith(`${k}:`)).length
  // report 模式：findings 逐条打到 stderr（便于看缺口），ok 行照打，退出码由调用方决定
  for (const f of findings) console.error(f)
  return {
    products: products.length,
    findings,
    text: `expressiveness ok（report）UNMAPPED_STRUCTURE=${n('UNMAPPED_STRUCTURE')} OPERATOR_UNJUDGED=${n('OPERATOR_UNJUDGED')}`,
  }
}

if (isMainModule(import.meta.url)) {
  const argv = process.argv.slice(2)
  const ri = argv.indexOf('--root')
  const root = ri >= 0 ? argv[ri + 1] : REPO
  try {
    if (!root) throw new Error('--root 需要一个目录')
    const r = run(root)
    console.log(r.text)
  } catch (e) {
    console.error(e.message)
    process.exitCode = 1
  }
}
