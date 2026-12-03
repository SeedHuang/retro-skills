// 技能单一来源检查（spec §5「技能复制 / 悬空指针 / 术语未登记」）：
// - SKILL_COPY:<file>：同一段判据（≥3 行连续、含判据词、够长）出现在两个技能里
// - SKILL_POINTER:<name>：正文里「按 <x> 执行 / 走 <x>」指向不存在的技能
// - TERM_UNREGISTERED:<term>：给了术语登记表时，正文里「xxx」引号术语必须已登记
// - VOCAB_NO_ANCHOR:<file>:<line>：值域术语字面量同行无 `operators.ts` 指针（spec §6.6 / R4）
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { isMainModule } from '@seedhuang/retro-skills-utils/cli/args'
import { REPO } from '../lib/repo-root.mjs'

const COPY_MIN_LINES = 3
const COPY_MIN_CHARS = 80
const COPY_SIGNAL = /不算|必须|不得|只许|禁止|一律/

const POINTER_RE = /(?:按|走|见|参考)\s*([a-z][a-z0-9-]{2,})\s*(?:执行|技能|处理|的)/g
const TERM_RE = /「([^」]{2,12})」/g

/** 从路径取技能名（`<skill>/SKILL.md` 或 `<skill>/references/x.md`） */
const skillOf = (path) => String(path).replace(/\\/g, '/').split('/')[0]

/**
 * 纯函数扫描：`files` 为 `{ 相对路径: 正文 }`。
 * @param {Record<string,string>} files
 * @param {{skills?: string[], terms?: string[]}} [opts] skills 缺省 = 从 files 的顶层目录名推
 * @returns {string[]} 错误码数组
 */
export function scanSkills(files, opts = {}) {
  const out = []
  const entries = Object.entries(files)
  const knownSkills = new Set(opts.skills ?? entries.map(([p]) => skillOf(p)))

  // 1) 复制：连续行块**跨技能**重复（同技能 SKILL.md 与 references 的摘要重复是正常结构，不算）
  const seen = new Map()
  for (const [file, text] of entries) {
    const lines = String(text).split(/\r?\n/).map((l) => l.trim()).filter(Boolean)
    for (let i = 0; i + COPY_MIN_LINES <= lines.length; i += 1) {
      const block = lines.slice(i, i + COPY_MIN_LINES).join('\n')
      if (block.length < COPY_MIN_CHARS || !COPY_SIGNAL.test(block)) continue
      const prev = seen.get(block)
      if (prev === undefined) seen.set(block, file)
      else if (prev !== file && skillOf(prev) !== skillOf(file)) out.push(`SKILL_COPY:${file}`)
    }
  }

  // 2) 悬空指针
  for (const [file, text] of entries) {
    for (const m of String(text).matchAll(POINTER_RE)) {
      const name = m[1]
      if (!knownSkills.has(name)) out.push(`SKILL_POINTER:${name}（${file}）`)
    }
  }

  // 3) 术语未登记（给了登记表才查）
  if (Array.isArray(opts.terms)) {
    const registered = new Set(opts.terms)
    for (const [file, text] of entries) {
      for (const m of String(text).matchAll(TERM_RE)) {
        if (!registered.has(m[1])) out.push(`TERM_UNREGISTERED:${m[1]}（${file}）`)
      }
    }
  }

  // 4) 值域术语无锚（spec §6.6 / R4）：出现 ValueBase / AcceptForm 字面量的行必须同行给出 operators.ts 指针
  for (const [file, text] of entries) {
    String(text).split(/\r?\n/).forEach((line, i) => {
      if (VOCAB_RE.test(line) && !ANCHOR_RE.test(line)) out.push(`VOCAB_NO_ANCHOR:${file}:${i + 1}`)
    })
  }

  return [...new Set(out)]
}

const VOCAB_RE = /\b(ValueBase|AcceptForm)\b/
const ANCHOR_RE = /operators\.ts/

/** 值域契约载体必须覆盖的 9 个 finding 码（spec §6.7） */
export const VOCAB_ANCHOR_CODES = [
  'INPUT_TYPE_MISMATCH', 'INPUT_CONTRACT_UNRESOLVED', 'ACCEPTS_DOMAIN_MISMATCH',
  'TYPE_BOUNDARY_OVER_BASELINE', 'WAIVER_ORPHAN', 'JUDGE_TEXT_PASSTHROUGH',
  'JUDGE_HOLDS_TEXT', 'STATEMENT_INCOMPLETE', 'VOCAB_NO_ANCHOR',
]

/**
 * 载体门（spec §6.6 / TC-029）：`model-contract.md` 必须有「值域契约」小节，
 * 且「规范句 ↔ finding 码」对照表覆盖 9 个码；无表 = 缺载体，exit 1（不以人工通过代替）。
 */
export function checkAnchorTable(files) {
  const hit = Object.entries(files).find(([p]) => /(^|\/)model-contract\.md$/.test(p))
  if (!hit) return ['VOCAB_NO_ANCHOR:model-contract.md:missing-anchor-table']
  const text = String(hit[1])
  const hasSection = /^##\s+值域契约/m.test(text)
  const missing = VOCAB_ANCHOR_CODES.filter((c) => !text.includes(c))
  return hasSection && missing.length === 0 ? [] : [`VOCAB_NO_ANCHOR:${hit[0]}:missing-anchor-table`]
}

/** 读仓库内全部技能正文（SKILL.md + references/*.md） */
export function loadSkillFiles(root = REPO) {
  const files = {}
  const skillsDir = join(root, 'skills')
  if (!existsSync(skillsDir)) return files
  for (const e of readdirSync(skillsDir, { withFileTypes: true })) {
    if (!e.isDirectory()) continue
    const base = join(skillsDir, e.name)
    const skillMd = join(base, 'SKILL.md')
    if (existsSync(skillMd)) files[`${e.name}/SKILL.md`] = readFileSync(skillMd, 'utf8')
    const refDir = join(base, 'references')
    if (existsSync(refDir)) {
      for (const f of readdirSync(refDir)) {
        if (f.endsWith('.md')) files[`${e.name}/references/${f}`] = readFileSync(join(refDir, f), 'utf8')
      }
    }
  }
  return files
}

/** 术语登记表：`data/docgen/terms/*.json` 摊平成字符串数组；空表 / 缺目录 = 暂不启用术语门（返回 null） */
export function loadTerms(root = REPO) {
  const dir = join(root, 'data', 'docgen', 'terms')
  if (!existsSync(dir)) return null
  const terms = []
  for (const f of readdirSync(dir)) {
    if (!f.endsWith('.json')) continue
    const j = JSON.parse(readFileSync(join(dir, f), 'utf8'))
    if (Array.isArray(j.terms)) terms.push(...j.terms.map(String))
  }
  return terms.length === 0 ? null : terms
}

/** 参数解析（M0）：`--root <dir>` 缺省仓库根；技能正文与术语表都按 `root` 解析 */
export function parseArgs(argv = []) {
  const out = { root: REPO }
  for (let i = 0; i < argv.length; i += 1) {
    const name = argv[i]
    if (name !== '--root') continue
    const value = argv[i + 1]
    if (value === undefined || value.startsWith('--')) {
      const e = new Error(`${name} 缺值`)
      e.exitCode = 2
      throw e
    }
    out.root = value
    i += 1
  }
  return out
}

function main(argv = process.argv.slice(2)) {
  const { root } = parseArgs(argv)
  const files = loadSkillFiles(root)
  const count = Object.keys(files).length
  if (count === 0) {
    console.error('check-skill-single-source 扫描 0 个技能文件（判据失能）')
    return 1
  }
  const terms = loadTerms(root)
  const findings = terms === null ? scanSkills(files) : scanSkills(files, { terms })
  findings.push(...checkAnchorTable(files))
  if (findings.length > 0) {
    for (const f of findings) console.error(f)
    console.error(`check-skill-single-source 未通过：${findings.length} 处`)
    return 1
  }
  console.log(`check-skill-single-source ok（${count} 个技能文件${terms === null ? '' : ` / 术语 ${terms.length} 条`}）`)
  return 0
}

if (isMainModule(import.meta.url)) {
  try {
    process.exitCode = main()
  } catch (e) {
    console.error(String(e.message ?? e))
    process.exitCode = e.exitCode ?? 1
  }
}
