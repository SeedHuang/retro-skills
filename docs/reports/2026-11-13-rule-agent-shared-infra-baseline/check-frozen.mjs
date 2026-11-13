// check-frozen.mjs —— A1–A5 冻结与只读比对（契约见 spec §8.1）
// 冻结只在 M0 执行一次（--freeze，已有冻结件且无 --force 即退出 2）；之后一律只读比对。
// 本文件只读写 docs/reports/2026-11-13-rule-agent-shared-infra-baseline/，不动任何被跟踪件。
import { readFileSync, writeFileSync, existsSync, readdirSync, mkdirSync } from 'node:fs'
import { join, resolve, dirname, relative } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'

const HERE = dirname(fileURLToPath(import.meta.url))
const REPO = resolve(HERE, '..', '..', '..')

const AGENTS_DIR = join(REPO, 'agents')
const AGENT_JSONS = join(REPO, 'tools', 'docgen', 'models', 'agents', 'jsons')
const RULE_DATA_CANDIDATES = [
  join(REPO, 'tools', 'docgen', 'models', 'rules', 'jsons'),
  join(REPO, 'tools', 'docgen', 'models', 'rules'),
]
const RULE_SCHEMA_CANDIDATES = [
  join(REPO, 'tools', 'docgen', 'builders', 'rules', 'schema.mjs'),
  join(REPO, 'tools', 'docgen', 'bak_rule_workflow', 'schema.mjs'),
]

const FROZEN_AGENTS = join(HERE, 'agents-frozen.json')
const FROZEN_LINES = join(HERE, 'rule-lines.json')
const FROZEN_CASES = join(HERE, 'rule-cases.json')
const FROZEN_SCORES = join(HERE, 'rule-scores.json')
const PROJECTIONS_DIR = join(HERE, 'projections')

const sha256 = (buf) => createHash('sha256').update(buf).digest('hex').toUpperCase()
const relPosix = (p) => relative(REPO, p).replace(/\\/g, '/')
const readJson = (p) => JSON.parse(readFileSync(p, 'utf8').replace(/^\uFEFF/, ''))
const writeJson = (p, v) => writeFileSync(p, JSON.stringify(v, null, 2) + '\n', 'utf8')
const sortBy = (arr, key) => [...arr].sort((a, b) => (a[key] < b[key] ? -1 : a[key] > b[key] ? 1 : 0))

// ---------- 取数（冻结与实算共用） ----------

/** 36 份 A1 对象：18 张 agent 卡 + 18 份 agent 基线 */
export function collectAgents() {
  const out = []
  for (const name of readdirSync(AGENTS_DIR).filter((n) => n.endsWith('.md'))) {
    const p = join(AGENTS_DIR, name)
    out.push({ path: relPosix(p), sha256: sha256(readFileSync(p)) })
  }
  for (const d of readdirSync(AGENT_JSONS, { withFileTypes: true }).filter((e) => e.isDirectory())) {
    const p = join(AGENT_JSONS, d.name, '_baseline.json')
    if (!existsSync(p)) continue
    out.push({ path: relPosix(p), sha256: sha256(readFileSync(p)) })
  }
  return sortBy(out, 'path')
}

function ruleDataDir() {
  const hit = RULE_DATA_CANDIDATES.find((d) => existsSync(join(d, 'rules.json')))
  if (!hit) throw new Error(`InvalidInputPath: 未找到 rule 数据目录（${RULE_DATA_CANDIDATES.map(relPosix).join(' / ')}）`)
  return hit
}

/** flat/nested 目录下的 rule id（排除 rules.json / *.testcase.json / *._baseline.json / _ 前缀） */
export function listRuleIds() {
  const dir = ruleDataDir()
  return readdirSync(dir)
    .filter((n) => n.endsWith('.json') && n !== 'rules.json' && !n.endsWith('.testcase.json') && !n.endsWith('._baseline.json') && !n.startsWith('_'))
    .map((n) => n.replace(/\.json$/, ''))
    .sort()
}

function ruleFile(id) {
  const dir = ruleDataDir()
  const p = join(dir, `${id}.json`)
  if (!existsSync(p)) throw new Error(`MissingComponentData: ${relPosix(p)}`)
  return p
}

function projectionFile(id) {
  const candidates = [
    join(REPO, 'rules', `${id}.md`),
    join(REPO, 'tools', 'docgen', 'builders', 'rules', `${id}.md`),
    join(REPO, 'tools', 'docgen', 'bak_rule_workflow', `${id}.md`),
  ]
  return candidates.find((p) => existsSync(p)) ?? null
}

function analyzeProjection(id) {
  const p = projectionFile(id)
  if (!p) return null
  const lines = readFileSync(p, 'utf8').replace(/^\uFEFF/, '').split(/\r?\n/)
  return {
    trigger: lines.find((l) => l.startsWith('> 触发：')) ?? '',
    landing: lines.find((l) => l.startsWith('落点：')) ?? '',
    numbered: lines.filter((l) => /^\d+\. /.test(l)).length,
    file: p,
  }
}

/** A2/A3 实算：asserts 取当前数据，编号行数与触发/落点取当前投影 */
export function collectLines() {
  const rules = {}
  let total = 0
  for (const id of listRuleIds()) {
    const rule = readJson(ruleFile(id))
    const proj = analyzeProjection(id)
    if (!proj) throw new Error(`MissingProjection: ${id}`)
    rules[id] = { asserts: rule.assert.length, numbered: proj.numbered, trigger: proj.trigger, landing: proj.landing }
    total += rule.assert.length
  }
  return { total, rules }
}

async function loadSchema() {
  const p = RULE_SCHEMA_CANDIDATES.find((x) => existsSync(x))
  if (!p) throw new Error(`InvalidInputPath: 未找到 rule schema（${RULE_SCHEMA_CANDIDATES.map(relPosix).join(' / ')}）`)
  const mod = await import(pathToFileURL(p).href)
  return { judge: mod.judge, path: p }
}

/** A4 实算：用现有 judge 跑 5 份 testcase，按 (rule,index) 升序 */
export async function collectCases() {
  const { judge } = await loadSchema()
  const dir = ruleDataDir()
  const out = []
  for (const id of listRuleIds()) {
    const rule = readJson(ruleFile(id))
    const tcFile = join(dir, `${id}.testcase.json`)
    if (!existsSync(tcFile)) throw new Error(`MissingTestcase: ${relPosix(tcFile)}`)
    const tc = readJson(tcFile)
    tc.cases.forEach((c, index) => out.push({ rule: rule.id, index, expect: c.expect, got: judge(rule, c.input) }))
  }
  return out.sort((a, b) => (a.rule === b.rule ? a.index - b.index : a.rule < b.rule ? -1 : 1))
}

// ---------- 纯比对（单测入口） ----------

export function compareAgents(frozen, actual) {
  const a = new Map(actual.map((x) => [x.path, x.sha256]))
  const f = new Map(frozen.map((x) => [x.path, x.sha256]))
  const out = []
  for (const { path, sha256: sha } of frozen) {
    if (!a.has(path)) out.push(`${path} frozen=${sha} actual=<absent>`)
    else if (a.get(path) !== sha) out.push(`${path} frozen=${sha} actual=${a.get(path)}`)
  }
  for (const { path, sha256: sha } of sortBy(actual, 'path')) {
    if (!f.has(path)) out.push(`${path} frozen=<absent> actual=${sha}`)
  }
  return out
}

export function compareObligations(frozen, actual) {
  const out = []
  for (const [id, f] of Object.entries(frozen.rules ?? {})) {
    const a = actual.rules?.[id]
    if (!a) { out.push(`${id} asserts=<absent> frozen=${f.asserts}`); continue }
    if (a.asserts !== f.asserts) out.push(`${id} asserts=${a.asserts} frozen=${f.asserts}`)
    if (a.numbered !== f.numbered) out.push(`${id} numbered=${a.numbered} frozen=${f.numbered}`)
  }
  for (const [id, a] of Object.entries(actual.rules ?? {})) {
    if (!(id in (frozen.rules ?? {}))) out.push(`${id} asserts=${a.asserts} frozen=<absent>`)
  }
  if (frozen.total !== actual.total) out.push(`total asserts=${actual.total} frozen=${frozen.total}`)
  return out
}

export function compareLines(frozen, actual) {
  const out = []
  for (const [id, f] of Object.entries(frozen.rules ?? {})) {
    const a = actual.rules?.[id]
    if (!a) { out.push(`${id} projection missing`); continue }
    if (a.trigger !== f.trigger) out.push(`${id} trigger mismatch`)
    if (a.landing !== f.landing) out.push(`${id} landing mismatch`)
  }
  for (const id of Object.keys(actual.rules ?? {})) {
    if (!(id in (frozen.rules ?? {}))) out.push(`${id} unknown rule`)
  }
  return out
}

export function compareCases(frozen, actual) {
  const key = (x) => `${x.rule}[${x.index}]`
  const a = new Map(actual.map((x) => [key(x), x]))
  const f = new Map(frozen.map((x) => [key(x), x]))
  const out = []
  for (const x of frozen) {
    const y = a.get(key(x))
    if (!y) { out.push(`${key(x)} expect=${x.expect} got=<absent> frozen=${x.got}`); continue }
    if (y.got !== x.got || y.expect !== x.expect) out.push(`${key(x)} expect=${y.expect} got=${y.got} frozen=${x.got}`)
  }
  for (const y of actual) {
    if (!f.has(key(y))) out.push(`${key(y)} expect=${y.expect} got=${y.got} frozen=<absent>`)
  }
  return out
}

export function compareScores(frozen, actual) {
  const a = new Map(actual.map((x) => [x.ruleId, x]))
  const f = new Map(frozen.map((x) => [x.ruleId, x]))
  const out = []
  for (const x of frozen) {
    const y = a.get(x.ruleId)
    if (!y) { out.push(`${x.ruleId} score=<absent> frozen=${x.score}`); continue }
    if (y.score < x.score) out.push(`${x.ruleId} score=${y.score} frozen=${x.score}`)
    for (const red of y.reds ?? []) if (!(x.reds ?? []).includes(red)) out.push(`new red ${red}`)
  }
  for (const y of actual) if (!f.has(y.ruleId)) out.push(`new rule ${y.ruleId}`)
  return out
}

// ---------- CLI ----------

const FLAGS = ['--freeze', '--force', '--agents', '--obligations', '--lines', '--cases', '--scores']

function parseArgs(argv) {
  const out = { mode: null, force: false, file: null }
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i]
    if (!FLAGS.includes(a)) throw new Error(`InvalidArgs: 未知旗标 ${a}`)
    if (a === '--force') { out.force = true; continue }
    if (a === '--cases' || a === '--scores') {
      const v = argv[i + 1]
      if (!v || v.startsWith('--')) throw new Error(`InvalidArgs: ${a} 缺值`)
      if (out.mode) throw new Error(`InvalidArgs: 一次只许一个模式（${out.mode} + ${a}）`)
      out.mode = a.slice(2); out.file = v; i += 1; continue
    }
    if (out.mode) throw new Error(`InvalidArgs: 一次只许一个模式（${out.mode} + ${a}）`)
    out.mode = a.slice(2)
  }
  if (!out.mode) throw new Error('InvalidArgs: 必须给一个模式（--freeze / --agents / --obligations / --lines / --cases / --scores）')
  if (out.force && out.mode !== 'freeze') throw new Error('InvalidArgs: --force 只与 --freeze 同用')
  return out
}

function requireFrozen(file) {
  if (!existsSync(file)) throw new Error(`MissingFrozen: ${relPosix(file)}`)
  return readJson(file)
}

async function freeze() {
  const existing = [FROZEN_AGENTS, FROZEN_LINES, FROZEN_CASES, FROZEN_SCORES].find((p) => existsSync(p))
  if (existing) throw new Error(`FrozenExists: ${relPosix(existing)}（无 --force 不得覆盖）`)

  const agents = collectAgents()
  const lines = collectLines()
  const cases = await collectCases()

  mkdirSync(PROJECTIONS_DIR, { recursive: true })
  for (const id of listRuleIds()) {
    const p = projectionFile(id)
    if (!p) throw new Error(`MissingProjection: ${id}`)
    writeFileSync(join(PROJECTIONS_DIR, `${id}.md`), readFileSync(p))
  }

  writeJson(FROZEN_AGENTS, agents)
  writeJson(FROZEN_LINES, lines)
  writeJson(FROZEN_CASES, cases)

  const r = spawnSync(process.execPath, [join(REPO, 'scripts', 'rule-baseline.mjs'), '--check-only', '--out', HERE], { cwd: REPO, encoding: 'utf8' })
  if (r.status !== 0) throw new Error(`BaselineFailed: rule-baseline 退出 ${r.status}${r.stderr ? `：${r.stderr.trim()}` : ''}`)
  writeFileSync(FROZEN_SCORES, readFileSync(join(HERE, 'baseline.json')))
  return 'freeze ok'
}

function report(okLine, failures) {
  if (failures.length === 0) { console.log(okLine); return 0 }
  console.log(`failed ${failures.length}`)
  for (const f of failures) console.log(f)
  return 1
}

async function main() {
  const args = parseArgs(process.argv.slice(2))
  try {
    if (args.mode === 'freeze') { console.log(await freeze()); return 0 }
    if (args.mode === 'agents') {
      const frozen = requireFrozen(FROZEN_AGENTS)
      return report(`agents ${frozen.length}/${frozen.length} bad 0`, compareAgents(frozen, collectAgents()))
    }
    if (args.mode === 'obligations') {
      const frozen = requireFrozen(FROZEN_LINES)
      return report(`obligations ${frozen.total}/${frozen.total} bad 0`, compareObligations(frozen, collectLines()))
    }
    if (args.mode === 'lines') {
      const frozen = requireFrozen(FROZEN_LINES)
      const n = Object.keys(frozen.rules ?? {}).length * 2
      return report(`lines ${n}/${n} bad 0`, compareLines(frozen, collectLines()))
    }
    if (args.mode === 'cases') {
      const frozen = requireFrozen(FROZEN_CASES)
      let actual
      try { actual = readJson(resolve(process.cwd(), args.file)) } catch (e) { throw new Error(`InvalidJson: ${args.file}（${e.message}）`) }
      const list = Array.isArray(actual) ? actual : actual.cases
      if (!Array.isArray(list)) throw new Error(`InvalidJson: ${args.file} 缺 cases 数组`)
      return report(`cases ${frozen.length}/${frozen.length} bad 0`, compareCases(frozen, list))
    }
    const frozen = requireFrozen(FROZEN_SCORES)
    let actual
    try { actual = readJson(resolve(process.cwd(), args.file)) } catch (e) { throw new Error(`InvalidJson: ${args.file}（${e.message}）`) }
    if (!Array.isArray(actual)) throw new Error(`InvalidJson: ${args.file} 必须是数组`)
    return report(`scores ${frozen.length}/${frozen.length} bad 0`, compareScores(frozen, actual))
  } catch (e) {
    console.error(e.message)
    return 2
  }
}

const isMain = (() => {
  try { return resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url)) } catch { return false }
})()
if (isMain) process.exit(await main())
