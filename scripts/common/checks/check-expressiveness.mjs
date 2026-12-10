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
import { LAYOUTS } from '../../../src/docgen/models/shared/layouts.ts'
import { loadCases } from '../../../src/docgen/models/shared/operator-cases.ts'
import { ARTIFACTS_DIR_NAME } from '../../../src/layout.ts'
import { REPO } from '../lib/repo-root.mjs'
import { scan as scanProse, findingLine as proseFindingLine } from './prose-scan.mjs'

/**
 * L1 结构 → 布局映射表（spec §7.1）：产物里出现的每种结构特征都映射到一个布局 id，
 * 映射到的布局没在 `LAYOUTS` 登记 → 该结构即「表外」，报 `UNMAPPED_STRUCTURE`。
 * 判据是「映射表无空格」，不是「每处出现都校验来源」；后者要逐节点 origin，属算子级归属范畴。
 */
export const STRUCTURES = [
  { id: 'title', layout: 'title', test: (line) => /^#{1,6} /.test(line) },
  { id: 'quote', layout: 'quote', test: (line) => /^> /.test(line) },
  { id: 'list', layout: 'list', test: (line) => /^- /.test(line) },
  { id: 'steps', layout: 'steps', test: (line) => /^\d+\. /.test(line) },
  { id: 'table', layout: 'table', test: (line) => /^\|/.test(line) },
  { id: 'frontmatter', layout: 'frontmatter', test: (line) => /^---$/.test(line) },
  { id: 'bold', layout: 'bold', test: (line) => /(?:\*\*|__)/.test(line) },
]


/** 断句并给区间：`[start, end)` 是句子在整段文本中的区间（不含句末标点与首尾空白） */
export function sentencesWithSpan(text) {
  const out = []
  let offset = 0
  for (const chunk of String(text ?? '').split(/(?<=[。！？\n])/)) {
    const lead = chunk.length - chunk.trimStart().length
    const sentence = chunk.trim().replace(/[。！？\n]+$/, '').trim()
    if (sentence.length >= 2) out.push({ sentence, start: offset + lead, end: offset + lead + sentence.length })
    offset += chunk.length
  }
  return out
}

/** 断句：句末标点与换行都算边界；空串与单字不算一句（避免把序号、表头碎片当句子） */
export function splitSentences(text) {
  return sentencesWithSpan(text).map((r) => r.sentence)
}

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

/** L1：逐行找结构特征，映射到的布局未登记 → `UNMAPPED_STRUCTURE:<file>:<line>:<结构>`（行号从 1 起） */
export function scanStructure(products, layouts = LAYOUTS) {
  const out = []
  for (const { file, text } of products) {
    text.split(/\r?\n/).forEach((line, i) => {
      for (const s of STRUCTURES) {
        if (s.test(line) && !(s.layout in layouts)) out.push(`UNMAPPED_STRUCTURE:${file}:${i + 1}:${s.id}`)
      }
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

/** L3：逐句反向归属——产物每个句子都要能在归属表里找到出处；归属表里多出来的句子算过期 */
export function scanAttribution(products, table) {
  if (!table) return { findings: ['ATTRIBUTION_MISSING:output/registry/attribution.json'], total: 0 }
  const findings = []
  let total = 0
  for (const { file, text } of products) {
    const rows = table[file]
    if (!Array.isArray(rows)) { findings.push(`ATTRIBUTION_MISSING:${file}`); continue }
    const attributed = new Set(rows.map((r) => r.sentence))
    const sentences = splitSentences(text)
    total += sentences.length
    const actual = new Set(sentences)
    for (const s of sentences) if (!attributed.has(s)) findings.push(`UNATTRIBUTED_SENTENCE:${file}:${s}`)
    for (const s of attributed) if (!actual.has(s)) findings.push(`STALE_ATTRIBUTION:${file}:${s}`)
  }
  return { findings, total }
}

/** 归属表：`output/registry/attribution.json`；缺失返回 null（判据失能，不是缺口） */
export function loadAttribution(root) {
  const p = join(root, ARTIFACTS_DIR_NAME, 'registry', 'attribution.json')
  if (!existsSync(p)) return null
  try { return JSON.parse(readFileSync(p, 'utf8')) } catch { return null }
}

export function run(root = REPO, mode = 'report') {
  const products = listProducts(root)
  if (products.length === 0) throw new Error(`expressiveness: 扫描 0 个产物（判据失能，root=${root}）`)
  const struct = scanStructure(products)
  const unjudged = scanOperators()
  const ortho = assertOrthogonal(OPERATORS, loadCases(root))
  const l3 = scanAttribution(products, loadAttribution(root))
  if (l3.total === 0 && !l3.findings.some((f) => f.startsWith('ATTRIBUTION_MISSING'))) {
    throw new Error('expressiveness: 扫描 0 句（判据失能，归属表没有可核对对象）')
  }
  const findings = [...struct, ...unjudged, ...crossCheck(unjudged, ortho), ...l3.findings]
  // 散文七码：唯一实现在 `prose-scan.mjs` 的 `scan()`；本处是唯一合并点（TC-015：两入口计数逐一相等）。
  // T5 起并入 `findings`：`--check` 有 red 即阻断（`check-all` 以 `--check` 调用本脚本）。
  const prose = scanProse({ root })
  if (!prose.scannedSections) throw new Error('expressiveness: 段方法扫描 0 段（判据失能，PROSE_SCAN_EMPTY）')
  const proseFindings = prose.findings.map(proseFindingLine)
  findings.push(...proseFindings)
  const n = (k) => findings.filter((f) => f.startsWith(`${k}:`)).length
  // report 模式：findings 逐条打到 stderr（便于看缺口），ok 行照打；是否阻断由 main 决定
  for (const f of findings) console.error(f)
  return {
    products: products.length,
    findings,
    proseFindings,
    proseCounts: prose.counts,
    mode,
    text: `expressiveness ok（${mode}）UNMAPPED_STRUCTURE=${n('UNMAPPED_STRUCTURE')} OPERATOR_UNJUDGED=${n('OPERATOR_UNJUDGED')} `
      + `UNATTRIBUTED_SENTENCE=${n('UNATTRIBUTED_SENTENCE')} STALE_ATTRIBUTION=${n('STALE_ATTRIBUTION')} ATTRIBUTION_MISSING=${n('ATTRIBUTION_MISSING')} `
      + `POLICY_PROSE=${prose.counts.POLICY_PROSE} TEXT_PASSTHROUGH=${prose.counts.TEXT_PASSTHROUGH} `
      + `NO_CARRIER=${prose.counts.NO_CARRIER} DERIVABLE_FIELD=${prose.counts.DERIVABLE_FIELD}`,
  }
}

if (isMainModule(import.meta.url)) {
  const argv = process.argv.slice(2)
  const ri = argv.indexOf('--root')
  const root = ri >= 0 ? argv[ri + 1] : REPO
  const mode = argv.includes('--check') ? 'check' : 'report'
  try {
    if (!root) throw new Error('--root 需要一个目录')
    const r = run(root, mode)
    console.log(r.text)
    // ATTRIBUTION_MISSING 两种模式都红（文件缺失 = 判据失能）；其余只在 --check 下阻断
    const hard = r.findings.some((f) => f.startsWith('ATTRIBUTION_MISSING')) && r.findings.length > 0
    if (hard || (mode === 'check' && r.findings.length > 0)) process.exitCode = 1
  } catch (e) {
    console.error(e.message)
    process.exitCode = 1
  }
}
