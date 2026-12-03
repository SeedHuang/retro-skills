// 产物句审计（spec §4.3 / §6 门 6/11 / §9 A-2、A-5）：逐句判定 `unattributed` / `logic-by-text`。
// 输入 = 归属表（算子级 carriers + span）+ 磁盘产物；自报 `sentences <scanned>/<total> files <found>/<disk>`，
// 两对数不等或扫 0 句即判据失能（exit 1）；`--check` 末行 `unattributed=<n> logic-by-text=<m>`。
//
// 用法：`node scripts/common/tools/sentence-audit.mjs [--root <dir>] [--check]`
// 产出：`<root>/output/registry/sentence-audit.json`。
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { isMainModule } from '@seedhuang/retro-skills-utils/cli/args'
import { OPERATORS } from '../../../src/docgen/models/shared/operators.ts'
import { ARTIFACTS_DIR_NAME } from '../../../src/layout.ts'
import { REPO } from '../lib/repo-root.mjs'
import { splitSentences } from '../checks/check-expressiveness.mjs'
import { isLayoutSentence } from './attribution.mjs'

export const AUDIT_OUT = 'output/registry/sentence-audit.json'
export const ATTRIBUTION_PATH = 'output/registry/attribution.json'

/** 产物清单：`output/agents/*.md` + `output/rules/*.md`（磁盘为准，不看归属表） */
export function listProductFiles(root = REPO) {
  const out = []
  for (const fam of ['agents', 'rules']) {
    const dir = join(root, ARTIFACTS_DIR_NAME, fam)
    if (!existsSync(dir)) continue
    for (const f of readdirSync(dir)) if (f.endsWith('.md')) out.push(`${ARTIFACTS_DIR_NAME}/${fam}/${f}`)
  }
  return out.sort()
}

const isTextOp = (op, ops) => ops[op]?.kind === 'text'
const isJudgePrimitive = (op, ops) => ops[op]?.kind === 'judge' && ops[op]?.group === 'judge'
const isLayout = (op) => String(op).startsWith('layout:')

/**
 * 门 11 口径扩（spec §6.8）：text 载体的 `judgedBy` 非空且每个 id 都是已登记 judge
 * → 该句背后有判定，记 `ok`；多载体时任一载体成立即算（如 `seatDescription` 外层包出句算子）。
 */
export const judgedByJudge = (op, ops = OPERATORS) => {
  const by = Array.isArray(ops[op]?.judgedBy) ? ops[op].judgedBy : []
  return by.length > 0 && by.every((id) => ops[id]?.kind === 'judge')
}

/** 单句判定：carriers → carries / primitiveResolved / primitiveUnresolved / verdict（spec §4.3） */
export function judgeRow(row, ops = OPERATORS) {
  const carriers = Array.isArray(row.carriers) ? row.carriers : []
  if (carriers.length === 0) {
    return { ...row, carries: null, primitiveResolved: null, primitiveUnresolved: [], verdict: 'unattributed' }
  }
  // 排版文本（标题 / 表头 / 分隔符 / 短标签）按名词计（PRD I6）：它不是「逻辑由文字承载」的证据
  const content = carriers.filter((c) => !isLayout(c.op))
  if (content.length === 0 || isLayoutSentence(row.sentence)) {
    return { ...row, carries: 'noun', primitiveResolved: null, primitiveUnresolved: [], verdict: 'ok' }
  }
  const allText = content.every((c) => isTextOp(c.op, ops))
  const carries = allText ? (content.some((c) => ops[c.op]?.carries === 'logic') ? 'logic' : 'noun') : 'logic'
  const judgeCarriers = content.filter((c) => isJudgePrimitive(c.op, ops))
  const resolved = judgeCarriers.map((c) => ops[c.op].primitive).filter(Boolean)
  const primitiveResolved = resolved.length === 0 ? null : [...new Set(resolved)]
  const primitiveUnresolved = judgeCarriers
    .filter((c) => !ops[c.op].primitive)
    .map((c) => ({ op: c.op, span: c.span, why: 'judge 且 group=judge 但未登记 primitive' }))
  const verdict = allText && carries === 'logic' && !content.some((c) => judgedByJudge(c.op, ops))
    ? 'logic-by-text'
    : 'ok'
  return { ...row, carries, primitiveResolved, primitiveUnresolved, verdict }
}

/**
 * 全量审计：`{ files, diskFiles, total, scanned, rows, missing, layoutFallback }`。
 * `total` 由磁盘断句给出（自证分母），`scanned` 为实际判过的句数；缺归属的文件记入 `missing`。
 * `layoutFallback` 是被归属表**段级 layout 兜底**掩盖的散文句数（报告项，不计红）。
 */
export function auditSentences(root = REPO) {
  const diskFiles = listProductFiles(root)
  const attrPath = join(root, ATTRIBUTION_PATH)
  const table = existsSync(attrPath) ? JSON.parse(readFileSync(attrPath, 'utf8')) : null
  const rows = []
  const missing = []
  let total = 0
  let found = 0
  for (const file of diskFiles) {
    const text = readFileSync(join(root, file), 'utf8')
    const sentences = splitSentences(text)
    total += sentences.length
    const src = table?.[file]
    if (!Array.isArray(src)) { missing.push(file); continue }
    found += 1
    // 同一句可能出现多次（如 frontmatter 的 `---`）：按出现顺序排队取，不能以句子文本当唯一键
    const pending = new Map()
    for (const r of src) {
      const q = pending.get(r.sentence)
      if (q) q.push(r)
      else pending.set(r.sentence, [r])
    }
    for (const s of sentences) {
      const q = pending.get(s)
      const base = (q && q.shift()) ?? { sentence: s, span: null, carriers: [] }
      rows.push({ file, ...judgeRow(base) })
    }
  }
  const layoutFallback = rows.filter((r) => (r.carriers ?? []).some((c) => c.fallback === true)).length
  return { files: found, diskFiles: diskFiles.length, total, scanned: rows.length, rows, missing, layoutFallback }
}

const n = (rows, k) => rows.filter((r) => r.verdict === k).length

function main() {
  const argv = process.argv.slice(2)
  const ri = argv.indexOf('--root')
  const root = ri >= 0 ? argv[ri + 1] : REPO
  const check = argv.includes('--check')
  const out = auditSentences(root)
  if (out.missing.length > 0) {
    for (const f of out.missing) console.error(`ATTRIBUTION_MISSING:${f}`)
    console.error(`sentence-audit 未通过：${out.missing.length} 份产物缺归属行`)
    return 1
  }
  if (out.scanned === 0 || out.total !== out.scanned) {
    console.error(`sentence-audit 判据失能：扫描 ${out.scanned} 句 / 磁盘 ${out.total} 句`)
    return 1
  }
  const p = join(root, AUDIT_OUT)
  mkdirSync(dirname(p), { recursive: true })
  writeFileSync(p, `${JSON.stringify(out, null, 2)}\n`)
  console.log(`sentences ${out.scanned}/${out.total} files ${out.files}/${out.diskFiles}`)
  // 报告项（不阻断）：段级 layout 兜底掩盖的散文句数，见 attribution.rowsOf 的 `fallback`
  console.log(`layoutFallback=${out.layoutFallback}（报告项：段级兜底掩盖的散文句，待补算子）`)
  for (const r of out.rows) {
    if (r.verdict === 'unattributed') console.error(`unattributed:${r.file}: ${r.sentence}`)
  }
  for (const r of out.rows) {
    if (r.primitiveUnresolved.length > 0) {
      for (const u of r.primitiveUnresolved) console.error(`primitiveUnresolved:${r.file}:${u.op}${JSON.stringify(u.span)}`)
    }
  }
  const unattributed = n(out.rows, 'unattributed')
  const logicByText = n(out.rows, 'logic-by-text')
  if (check) {
    console.log(`unattributed=${unattributed} logic-by-text=${logicByText}`)
    if (logicByText > 200) {
      console.error(`logic-by-text=${logicByText} > 200：按段拆子批，不得降判据（spec §8 F-9）`)
      return 1
    }
    return unattributed + logicByText > 0 ? 1 : 0
  }
  return 0
}

if (isMainModule(import.meta.url)) {
  process.exitCode = main()
}
