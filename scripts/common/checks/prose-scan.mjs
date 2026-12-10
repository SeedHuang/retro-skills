// prose-scan.mjs —— agent 卡「0 散文」七码扫描器（spec 2026-12-04-agent-card-prose-elimination-design §11.2）。
//
// 七个码（`ProseCode`）：
//   POLICY_PROSE      政策层字段含整句（白名单字段 + `forms.*`，仅 `commands...verbs` 数组元素豁免）
//   TEXT_PASSTHROUGH  透传句：①模型 `sections` 树里有 `TEXT_OPS` 算子带 `args.text`；②归属表整句只由 `TEXT_OPS` 承载
//   NO_CARRIER        归属表整句只由带 `fallback:true` 的 `layout:text` 兜底（无 `fallback` 的是合法排版句，不判红）
//   DERIVABLE_FIELD   模型 `boundary.kind` 存在但 ≠ `writesOf(model)` 派生值（不以 `tier` 判）
//   SECTION_PROSE     段算子表方法体内的整句字符串字面量（注释豁免；迁移前 warn）
//   LEGACY_SECTION    有产出（rendered）但该段没有节点树
//   DEAD_SECTION_TREE 段树存在但该格永不渲染（恒 warn）
//
// 单一实现两个壳：本文件的 `scan()` 是唯一实现；独立 CLI 只负责打印与退出码，
// `check-expressiveness.mjs` 的 `run()` 直接调 `scan()` 合并 findings（TC-015：两入口计数必须逐一相等）。
//
// 退出码（spec A8）：`--report` 有输入且判据未失能 → 0（red 只记账不阻断）；判据失能 → 1；
// `--check` 有 red → 1；用法错 / 路径越界 / `--facts` 缺顶层键 → 2。
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { dirname, isAbsolute, join, relative, resolve } from 'node:path'
import { isMainModule } from '@seedhuang/retro-skills-utils/cli/args'
import { OPERATORS } from '../../../src/docgen/models/shared/operators.ts'
import { isSentenceLiteral } from '../../../src/docgen/models/shared/sem.ts'
import { kind as agentKind } from '../../../src/docgen/models/agents/kind.ts'
import { loadModel } from '../../../src/docgen/infra/load.ts'
import { listSeats } from '../../../src/docgen/models/agents/source.ts'
import { writesOf } from '../../../src/docgen/models/agents/verify/writes.ts'
import { POLICY_FACTS } from '../../../src/docgen/builders/agents/policy/facts.ts'
import { buildMatrix } from '../tools/coverage-matrix.mjs'
import { REPO } from '../lib/repo-root.mjs'

export const PROSE_CODES = [
  'POLICY_PROSE', 'TEXT_PASSTHROUGH', 'NO_CARRIER', 'DERIVABLE_FIELD',
  'SECTION_PROSE', 'LEGACY_SECTION', 'DEAD_SECTION_TREE',
]

// 散文字段白名单（PRD:310 原文 `const PROSE_FIELDS = new Set(['label', 'location', 'hostRule', 'clause', 'purpose', 'reason', 'note', 'form'])`）。
// `forms` 不是末键白名单：按「路径任一段等于 forms」判（嵌套 `escalation.forms.record` 的末键是 `record`）。
export const PROSE_FIELDS = new Set(['label', 'location', 'hostRule', 'clause', 'purpose', 'reason', 'note', 'form'])

// `TEXT_OPS` 冻结清单（spec A11）：集合收缩会被「只降不升」读成迁移进展，故逐 id 写死并与运行时派生集合比对，
// 不等即记一条 `TEXT_PASSTHROUGH`（`detail: TEXT_OPS_DRIFT`）。
export const FROZEN_TEXT_OPS = [
  'statementTextEscalation', 'statementTextObligation', 'statementTextSequence', 'statementTextSeatRole',
  'statementTextGlobalRule', 'statementTextPermissionTier', 'statementTextBan', 'statementTextRuleTrigger',
]

// 11 段（spec §3.1 ⑤）：与 `SECTION_OPS` 键同集；口径从字符集判定改为 `isSentenceLiteral`（C10）
export const PROSE_SECTIONS = [
  'frontmatter', 'duty', 'must', 'never', 'conflict', 'checklist',
  'outputFormat', 'outputs', 'permissions', 'ban', 'escalation',
]

// 树范围六段：**维持现值**，改为 6 个字面量写死，不再由 `PROSE_SECTIONS` 派生（两集合自此不共享数组）
const TREE_SCOPE_SECTIONS = ['duty', 'must', 'conflict', 'permissions', 'ban', 'escalation']

// 段方法定位面切到 section 算子表（对象表条目键行 = `\n  <id>: {`）
const SECTION_SRC = 'src/docgen/models/agents/render/section-ops.ts'
const POLICY_DEF_DIR = 'src/docgen/builders/agents/policy/definitions'

/** 政策事实归一视图（唯一来源 `policy/facts.ts`；`--facts` 整份替换它） */
export function loadPolicyFacts() {
  return POLICY_FACTS
}

export const FACT_KEYS = ['writeScopes', 'seats', 'boundaryRules', 'commands', 'paths', 'artifacts']

/** 整句判定：字符数 > 24，或含中文标点（句号 / 分号 / 逗号任一），或含反引号（PRD:311） */
export function isProseValue(v) {
  if (typeof v !== 'string') return false
  return [...v].length > 24 || /[。；，]/.test(v) || v.includes('`')
}

/** 仅豁免 `commands` 下的 `verbs` 数组元素；`forbiddenVerbs` / `agentForbiddenVerbs` 不豁免（spec:193） */
function isCommandVerbsPath(path) {
  return path.length >= 2 && path[0] === 'commands' && path[path.length - 2] === 'verbs'
}

export function scanPolicyProse(facts) {
  const findings = []
  const walk = (node, path) => {
    if (typeof node === 'string') {
      const key = path[path.length - 1]
      const hitField = PROSE_FIELDS.has(key) || path.includes('forms')
      if (!hitField || isCommandVerbsPath(path)) return
      if (!isProseValue(node)) return
      findings.push({ code: 'POLICY_PROSE', level: 'red', sentence: node, detail: path.join('.') })
      return
    }
    if (Array.isArray(node)) {
      node.forEach((v, i) => walk(v, [...path, String(i)]))
      return
    }
    if (node && typeof node === 'object') {
      for (const [k, v] of Object.entries(node)) walk(v, [...path, k])
    }
  }
  walk(facts, [])
  return findings
}

/** 运行时派生集合：`args` 声明 `text` 且 `textReason === 'logic-carrier'`（`noun-only` 的标签不算散文） */
export function deriveTextOps(ops = OPERATORS) {
  const out = new Set()
  for (const [id, o] of Object.entries(ops)) {
    if (!o || !o.args || !Object.prototype.hasOwnProperty.call(o.args, 'text')) continue
    if (o.textReason === 'logic-carrier') out.add(id)
  }
  return out
}

/** 空集 = 判据失能（口径空集恒假会把 findings 恒 0 读成合格） */
export function textOpsOrThrow(ops = OPERATORS) {
  const set = deriveTextOps(ops)
  if (set.size === 0) throw codedError('PROSE_SCAN_EMPTY: TEXT_OPS 为空（判据失能）', 1)
  return set
}

/** 树侧：走模型 `sections`，`TEXT_OPS` 算子且 `args.text` 为字符串即命中；`nodes` 供失能判据 */
export function scanTreePassthrough(models, textOps) {
  const findings = []
  let nodes = 0
  const walk = (n, path, seat) => {
    if (!n || typeof n !== 'object') return
    if (Array.isArray(n)) {
      n.forEach((v, i) => walk(v, `${path}[${i}]`, seat))
      return
    }
    if (typeof n.op === 'string') {
      nodes += 1
      if (textOps.has(n.op) && typeof n.args?.text === 'string') {
        findings.push({ code: 'TEXT_PASSTHROUGH', level: 'red', seat, sentence: n.args.text, detail: `tree:${path}.args.text:${n.op}` })
      }
    }
    for (const [k, v] of Object.entries(n)) {
      if (k === 'args') continue
      walk(v, path ? `${path}.${k}` : k, seat)
    }
  }
  for (const { seat, model } of models) walk(model.sections ?? {}, 'sections', seat)
  return { findings, nodes }
}

/** 归属表：`{ "<file>": [{ sentence, carriers: [{ op, fallback? }] }] }`；缺失返回 null */
export function readAttribution(file) {
  if (!existsSync(file)) return null
  try {
    const t = JSON.parse(readFileSync(file, 'utf8'))
    return t && typeof t === 'object' && !Array.isArray(t) ? t : null
  } catch {
    return null
  }
}

export function attributionRows(table) {
  const out = []
  for (const [file, list] of Object.entries(table ?? {})) {
    for (const row of Array.isArray(list) ? list : []) out.push({ file, row })
  }
  return out
}

/** 渲染侧：整句承载者全是 `TEXT_OPS` 即 tombstone；`carriers` 为空（legacy 段）不算 */
export function scanRenderPassthrough(table, textOps) {
  const findings = []
  for (const { file, row } of attributionRows(table)) {
    const carriers = Array.isArray(row.carriers) ? row.carriers : []
    if (carriers.length === 0 || !carriers.every((c) => textOps.has(c.op))) continue
    findings.push({ code: 'TEXT_PASSTHROUGH', level: 'red', artifact: file, sentence: String(row.sentence ?? ''), detail: `render:${carriers.map((c) => c.op).join('+')}` })
  }
  return findings
}

/** 兜底：整句承载者全是带 `fallback:true` 的 `layout:text`；无 fallback 的是合法排版句（标题 / 表头 / 短标签） */
export function scanNoCarrier(table) {
  const findings = []
  for (const { file, row } of attributionRows(table)) {
    const carriers = Array.isArray(row.carriers) ? row.carriers : []
    if (carriers.length === 0) continue
    if (!carriers.every((c) => c.op === 'layout:text' && c.fallback === true)) continue
    findings.push({ code: 'NO_CARRIER', level: 'red', artifact: file, sentence: String(row.sentence ?? ''), detail: 'layout:text(fallback)' })
  }
  return findings
}

/** 单一源：`boundary.kind` 存在且 ≠ `writesOf(model)` 派生值即红（不以 `tier` 判，PRD:443） */
export function scanDerivableField(models) {
  const findings = []
  for (const { seat, model } of models) {
    const kind = model.boundary?.kind
    if (kind === undefined) continue
    const want = writesOf(model) ? 'policy' : 'default'
    if (kind !== want) findings.push({ code: 'DERIVABLE_FIELD', level: 'red', seat, detail: `boundary.kind=${kind} writes=${want}` })
  }
  return findings
}

/**
 * 剥注释、保留字符串与模板串（行号不变）：`SECTION_PROSE` 专用。
 * 不复用 `stripNonCode`（它连字符串一起剥，扫字面量会恒 0）。
 */
export function stripComments(src) {
  return lex(src, true)
}

/** 注释与字符串一律抹成空格（保留换行）：只用于方法体边界匹配 */
function stripCommentsAndStrings(src) {
  return lex(src, false)
}

function lex(src, keepStrings) {
  const out = []
  let i = 0
  while (i < src.length) {
    const c = src[i]
    if (c === '/' && src[i + 1] === '/') {
      while (i < src.length && src[i] !== '\n') { out.push(' '); i += 1 }
      continue
    }
    if (c === '/' && src[i + 1] === '*') {
      while (i < src.length && !(src[i] === '*' && src[i + 1] === '/')) { out.push(src[i] === '\n' ? '\n' : ' '); i += 1 }
      if (i < src.length) { out.push('  '); i += 2 }
      continue
    }
    if (c === "'" || c === '"' || c === '`') {
      const q = c
      out.push(q)
      i += 1
      while (i < src.length) {
        const ch = src[i]
        if (ch === '\\') { out.push(keepStrings ? src.slice(i, i + 2) : '  '); i += 2; continue }
        if (ch === q) { out.push(q); i += 1; break }
        out.push(keepStrings || ch === '\n' ? ch : ' ')
        i += 1
      }
      continue
    }
    out.push(c)
    i += 1
  }
  return out.join('')
}

/** 方法体范围：`\n  <name>: {` 起（对象表条目），到配对的 `}` 前一位（`masked` 已抹掉注释与字符串） */
export function methodRange(masked, name) {
  const re = new RegExp(`\\n  ${name}: \\{`)
  const m = re.exec(masked)
  if (!m) return null
  const open = masked.indexOf('{', m.index)
  if (open < 0) return null
  let depth = 0
  for (let i = open; i < masked.length; i += 1) {
    if (masked[i] === '{') depth += 1
    else if (masked[i] === '}') {
      depth -= 1
      if (depth === 0) return { start: open + 1, end: i }
    }
  }
  return null
}

/** 字符串字面量（单 / 双 / 模板）：返回 `{ start, end, text }`，`start` 指向内容首字符 */
export function collectLiterals(masked) {
  const out = []
  let i = 0
  while (i < masked.length) {
    const c = masked[i]
    if (c !== "'" && c !== '"' && c !== '`') { i += 1; continue }
    const q = c
    const start = i + 1
    i += 1
    let text = ''
    while (i < masked.length) {
      const ch = masked[i]
      if (ch === '\\') { text += masked.slice(i, i + 2); i += 2; continue }
      if (ch === q) break
      text += ch
      i += 1
    }
    out.push({ start, end: i, text })
    i += 1
  }
  return out
}

const lineAt = (src, offset) => src.slice(0, offset).split('\n').length

/** 段条目内的整句字符串字面量：注释豁免，标题 / 连接词同算（spec A10 / C10） */
export function scanSectionProse(src, names = PROSE_SECTIONS) {
  const withStrings = stripComments(src)
  const masked = stripCommentsAndStrings(src)
  const literals = collectLiterals(withStrings)
  const findings = []
  for (const name of names) {
    const range = methodRange(masked, name)
    if (!range) continue
    for (const lit of literals) {
      if (lit.start < range.start || lit.end > range.end) continue
      if (!isSentenceLiteral(lit.text)) continue
      const line = lineAt(src, lit.start)
      findings.push({
        code: 'SECTION_PROSE', level: 'red',
        artifact: `${SECTION_SRC}:${line}`, sentence: lit.text, detail: `section:${name}:${line}`,
      })
    }
  }
  return findings
}

/**
 * 覆盖矩阵口径（与 `coverage-matrix.mjs` 同源，不另建第二套统计）。
 * T5 起五段只剩树分支：`rendered && mode === 'legacy'` 永不成立（缺树时函数直接返回空），
 * 故判据改为「**该席该段有数据却没树**」——与旧 legacy 分支的入口条件同源，缺树即红。
 * 范围仍收窄到六段（`TREE_SCOPE_SECTIONS`，spec §11.4 第 4 条「删 9 棵 `sections.escalation`」，基线 9）。
 */

/** 段「应有树」判据：谁能出这段内容（旧 legacy 分支的入口条件），谁就必须有树 */
function shouldHaveTree(section, model) {
  switch (section) {
    case 'must': return Array.isArray(model.must) && model.must.length > 0
    case 'ban': return writesOf(model)
    case 'escalation': return writesOf(model)
    case 'duty': case 'conflict': case 'permissions': return true
    default: return false
  }
}

export function scanCoverage(matrix, models, scope = TREE_SCOPE_SECTIONS) {
  const allow = new Set(scope)
  const bySeat = new Map((models ?? []).map((m) => [m.seat, m.model]))
  const legacy = []
  const dead = []
  for (const { seat, cells } of matrix.agents) {
    const model = bySeat.get(seat)
    for (const c of cells) {
      if (!allow.has(c.section)) continue
      if (c.mode === 'legacy' && model && shouldHaveTree(c.section, model)) legacy.push({ seat, section: c.section })
      if (!c.rendered && c.mode === 'tree') dead.push({ seat, section: c.section })
    }
  }
  return { legacy, dead }
}

function codedError(message, exitCode) {
  const e = new Error(message)
  e.exitCode = exitCode
  return e
}

/** 产物清单（与 check-expressiveness 同口径：`output/agents` + `output/rules`） */
function listProducts(root) {
  const out = []
  for (const fam of ['agents', 'rules']) {
    const dir = join(root, 'output', fam)
    if (!existsSync(dir)) continue
    for (const f of readdirSync(dir)) if (f.endsWith('.md')) out.push(`${'output'}/${fam}/${f}`)
  }
  return out
}

function readFactsFile(root, spec) {
  const abs = resolveInside(root, spec, '--facts')
  let raw
  try {
    raw = JSON.parse(readFileSync(abs, 'utf8'))
  } catch (e) {
    throw codedError(`prose-scan: --facts 不是合法 JSON（${abs}：${e.message}）`, 2)
  }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw codedError('prose-scan: --facts 必须是对象', 2)
  const missing = FACT_KEYS.filter((k) => !(k in raw))
  if (missing.length) throw codedError(`prose-scan: --facts 缺顶层键 [${missing.join(', ')}]（整份替换，须给全 6 键）`, 2)
  return raw
}

function resolveInside(root, spec, flag) {
  const abs = resolve(root, spec)
  const rel = relative(root, abs)
  if (rel.startsWith('..') || isAbsolute(rel)) throw codedError(`prose-scan: ${flag} 越出 --root（${abs}）`, 2)
  return abs
}

/**
 * 七码扫描（唯一实现）。
 * @param {{root?: string, facts?: string, attribution?: string}} [opts]
 *   `root` 默认仓库根；`facts` / `attribution` 为 root 内相对路径（越界即用法错）
 */
export function scan(opts = {}) {
  const root = resolve(opts.root ?? REPO)
  const facts = opts.facts ? readFactsFile(root, opts.facts) : loadPolicyFacts()
  const attributionPath = opts.attribution
    ? resolveInside(root, opts.attribution, '--attribution')
    : join(root, 'output', 'registry', 'attribution.json')

  const products = listProducts(root)
  if (products.length === 0) throw codedError(`PROSE_SCAN_EMPTY: 扫描 0 个产物（判据失能，root=${root}）`, 1)

  const textOps = textOpsOrThrow()
  const models = listSeats().map((seat) => ({ seat, model: loadModel(agentKind, seat) }))
  if (models.length === 0) throw codedError(`PROSE_SCAN_EMPTY: 扫描 0 个模型（判据失能，root=${root}）`, 1)

  const table = readAttribution(attributionPath)
  const rows = attributionRows(table)
  if (table && rows.length === 0) throw codedError('PROSE_SCAN_NO_SENTENCE: 扫描 0 句（判据失能，归属表没有可核对对象）', 1)

  const drift = deriveTextOps().size === FROZEN_TEXT_OPS.length
    && FROZEN_TEXT_OPS.every((id) => deriveTextOps().has(id)) ? [] : [{
    code: 'TEXT_PASSTHROUGH', level: 'red', detail: 'TEXT_OPS_DRIFT',
    sentence: `derived=[${[...deriveTextOps()].join(',')}] frozen=[${FROZEN_TEXT_OPS.join(',')}]`,
  }]

  const tree = scanTreePassthrough(models, textOps)
  const renderFindings = scanRenderPassthrough(table, textOps)
  const noCarrier = scanNoCarrier(table)
  const derivable = scanDerivableField(models)
  const sectionSrc = readFileSync(repoSource(root, SECTION_SRC), 'utf8')
  const sectionProse = scanSectionProse(sectionSrc)
  const scannedSections = PROSE_SECTIONS.filter((s) => methodRange(stripCommentsAndStrings(sectionSrc), s) !== null).length
  const coverage = scanCoverage(buildMatrix(), models)

  const findings = [
    ...scanPolicyProse(facts),
    ...drift, ...tree.findings, ...renderFindings, ...noCarrier, ...derivable, ...sectionProse,
    ...coverage.legacy.map((c) => ({ code: 'LEGACY_SECTION', level: 'red', seat: c.seat, detail: `section:${c.section}` })),
    ...coverage.dead.map((c) => ({ code: 'DEAD_SECTION_TREE', level: 'warn', seat: c.seat, detail: `section:${c.section}` })),
  ].sort(compareFindings)

  const counts = Object.fromEntries(PROSE_CODES.map((code) => [code, 0]))
  for (const code of ['POLICY_PROSE', 'NO_CARRIER', 'DERIVABLE_FIELD', 'SECTION_PROSE']) {
    counts[code] = findings.filter((f) => f.code === code).length
  }
  // 树侧与渲染侧不跨单位相加（spec §6）：TEXT_PASSTHROUGH 记渲染侧，树侧单列
  counts.TEXT_PASSTHROUGH = renderFindings.length + drift.length
  counts.LEGACY_SECTION = coverage.legacy.length
  counts.DEAD_SECTION_TREE = coverage.dead.length

  return {
    findings,
    counts,
    scannedSections,
    stats: {
      root,
      factsSource: opts.facts ? `--facts:${opts.facts}` : 'policy/definitions',
      products: products.length,
      models: models.length,
      policyFiles: policyFileCount(root),
      attributionSentences: rows.length,
      textOps: textOps.size,
      textOpsTree: tree.nodes,
      treePassthrough: tree.findings.length,
    },
  }
}

/** 源码面（政策定义 / 段函数）属仓内静态源：夹具 root 没有时回落到仓库根 */
function repoSource(root, rel) {
  const local = join(root, rel)
  return existsSync(local) ? local : join(REPO, rel)
}

function policyFileCount(root) {
  const dir = repoSource(root, POLICY_DEF_DIR)
  if (!existsSync(dir) || !statSync(dir).isDirectory()) return 0
  return readdirSync(dir).filter((f) => f.endsWith('.ts')).length
}

function compareFindings(a, b) {
  const ka = `${a.code}\u0000${a.seat ?? ''}\u0000${a.artifact ?? ''}\u0000${a.detail}`
  const kb = `${b.code}\u0000${b.seat ?? ''}\u0000${b.artifact ?? ''}\u0000${b.detail}`
  return ka < kb ? -1 : ka > kb ? 1 : 0
}

export function findingLine(f) {
  return [f.code, f.seat, f.artifact, f.detail].filter(Boolean).join(':')
}

export function formatCounts(counts, stats) {
  return `POLICY_PROSE=${counts.POLICY_PROSE} TEXT_PASSTHROUGH=${counts.TEXT_PASSTHROUGH} `
    + `TEXT_PASSTHROUGH_TREE=${stats.treePassthrough} NO_CARRIER=${counts.NO_CARRIER} `
    + `DERIVABLE_FIELD=${counts.DERIVABLE_FIELD} SECTION_PROSE=${counts.SECTION_PROSE} `
    + `LEGACY_SECTION=${counts.LEGACY_SECTION} DEAD_SECTION_TREE=${counts.DEAD_SECTION_TREE}`
}

const USAGE = 'prose-scan: 用法 node scripts/common/checks/prose-scan.mjs [--report|--check] [--root <dir>] [--facts <path>] [--attribution <path>] [--json]'

if (isMainModule(import.meta.url)) {
  const argv = process.argv.slice(2)
  const opts = { mode: 'report', root: REPO, facts: null, attribution: null, json: false }
  try {
    for (let i = 0; i < argv.length; i += 1) {
      const tok = argv[i]
      if (tok === '--report') opts.mode = 'report'
      else if (tok === '--check') opts.mode = 'check'
      else if (tok === '--json') opts.json = true
      else if (tok === '--root' || tok === '--facts' || tok === '--attribution') {
        const v = argv[i + 1]
        if (v === undefined || v.startsWith('--')) throw codedError(`${USAGE}（缺 ${tok} 的值）`, 2)
        if (tok === '--root') {
          if (v.split(/[\\/]/).includes('..')) throw codedError(`prose-scan: --root 不得含路径穿越段（${v}）`, 2)
          const abs = resolve(v)
          if (!existsSync(abs) || !statSync(abs).isDirectory()) throw codedError(`prose-scan: --root 不是目录（${abs}）`, 2)
          opts.root = abs
        } else if (tok === '--facts') opts.facts = v
        else opts.attribution = v
        i += 1
      } else {
        throw codedError(`${USAGE}（不认识的参数：${tok}）`, 2)
      }
    }
    const r = scan(opts)
    const red = r.findings.filter((f) => f.level === 'red')
    for (const f of r.findings) console.error(findingLine(f))
    console.log(`prose-scan ok（${formatCounts(r.counts, r.stats)}；root=${r.stats.root}；facts=${r.stats.factsSource}；`
      + `products=${r.stats.products} models=${r.stats.models} policyFiles=${r.stats.policyFiles} `
      + `attribution=${r.stats.attributionSentences} textOps=${r.stats.textOps} treeNodes=${r.stats.textOpsTree}${opts.mode === 'check' ? '；check' : '；report'}）`)
    if (opts.json) {
      const out = join(opts.root, 'tmp', 'prose-scan.json')
      mkdirSync(dirname(out), { recursive: true })
      writeFileSync(out, `${JSON.stringify({ counts: r.counts, stats: r.stats, findings: r.findings }, null, 2)}\n`)
    }
    if (opts.mode === 'check' && red.length > 0) process.exitCode = 1
  } catch (e) {
    console.error(e.message)
    process.exitCode = typeof e.exitCode === 'number' ? e.exitCode : 1
  }
}
