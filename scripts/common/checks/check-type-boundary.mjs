// 类型边界门（spec §6.3）：两档两形写死。`--zero` 自 P5-4 起注册进 `check-all` 并阻断（五项全 0）；
// `--baseline` 档保留作历史对照（其基线文件 `docs/reports/baseline/type-boundary.json` 已随 P5-4 退役，
// 缺文件时 `compareBaseline` 报「基线缺该项」；`--zero` 路径不读该文件）。
// 计数口径：n = 逐文件全量匹配后求和；files = 命中文件数。
//
// 用法：`node scripts/common/checks/check-type-boundary.mjs --baseline|--zero [--root <dir>]`
// `--baseline` 首行：`type-boundary-baseline record <n>/<f> as <n>/<f> models <n>/<f> infra <n>/<f>`
// `--zero`     首行：`type-boundary-zero record <n>/<f> as <n>/<f> models <n>/<f> infra <n>/<f> builders <n>/<f>`
// 产物：`<root>/output/registry/type-boundary.json`（mode / counts / findings）
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { dirname, join, relative, sep } from 'node:path'
import { isMainModule } from '@seedhuang/retro-skills-utils/cli/args'
import { REPO } from '../lib/repo-root.mjs'

export const BASELINE_REL = 'docs/reports/baseline/type-boundary.json'
export const BOUNDARY_OUT = 'output/registry/type-boundary.json'
const SRC_REL = 'src/docgen'
const CODE_FILE = /\.(ts|mjs|js)$/

const PATTERNS = {
  record: /Record<string, unknown>/g,
  as: /as unknown as/g,
  unknown: /\bunknown\b/g,
  // `--zero` 的防改名伪装：别名/索引签名换成 Json / ValueBase 也算同一项
  recordDisguise: /Record<string, (Json|ValueBase)>|\[\w+:\s*string\]:\s*(Json|ValueBase)/g,
  bareAlias: /type\s+\w+\s*=\s*unknown\b/g,
}

const toPosix = (p) => String(p).split(sep).join('/')

function walkFiles(dir) {
  if (!existsSync(dir)) return []
  return readdirSync(dir, { withFileTypes: true })
    .flatMap((e) => (e.isDirectory() ? walkFiles(join(dir, e.name)) : [join(dir, e.name)]))
    .filter((f) => CODE_FILE.test(f))
}

/** 计一组文件：返回 { n, files, hits } */
export function countIn(files, re) {
  let n = 0
  const hit = []
  for (const f of files) {
    const c = (readFileSync(f, 'utf8').match(re) ?? []).length
    if (c > 0) { n += c; hit.push(f) }
  }
  return { n, files: hit.length, hits: hit }
}

/** 四个计数项（口径与基线文件一致）：record / as / models / infra（+ zero 档的 builders） */
export function countBoundary(root = REPO, mode = 'baseline') {
  const base = join(root, SRC_REL)
  const all = walkFiles(base)
  const under = (seg) => all.filter((f) => toPosix(relative(base, f)).startsWith(`${seg}/`))
  const out = {
    record: countIn(all, PATTERNS.record),
    as: countIn(all, PATTERNS.as),
    models: countIn(under('models'), PATTERNS.unknown),
    infra: countIn(under('infra'), PATTERNS.unknown),
    scanned: all.length,
    zero: null,
  }
  if (mode === 'zero') {
    out.zero = {
      builders: countIn(under('builders'), PATTERNS.unknown),
      disguise: countIn(all, PATTERNS.recordDisguise),
      bareAlias: countIn(all, PATTERNS.bareAlias),
    }
  }
  return out
}

const fmt = (c) => `${c.n}/${c.files}`
const headOf = (mode, c) =>
  mode === 'baseline'
    ? `type-boundary-baseline record ${fmt(c.record)} as ${fmt(c.as)} models ${fmt(c.models)} infra ${fmt(c.infra)}`
    : `type-boundary-zero record ${fmt(c.record)} as ${fmt(c.as)} models ${fmt(c.models)} infra ${fmt(c.infra)} builders ${fmt(c.zero.builders)}`

export function readBaseline(root = REPO) {
  const p = join(root, BASELINE_REL)
  if (!existsSync(p)) return null
  return JSON.parse(readFileSync(p, 'utf8'))
}

/** 判据：超基线（处数或文件数任一项 +1）即 `TYPE_BOUNDARY_OVER_BASELINE:<item>` */
export function compareBaseline(counts, baseline) {
  const findings = []
  for (const item of ['record', 'as', 'models', 'infra']) {
    const cur = counts[item]
    const b = baseline?.counts?.[item]
    if (!b) { findings.push(`TYPE_BOUNDARY_OVER_BASELINE:${item}（基线缺该项）`); continue }
    if (cur.n > b.n) findings.push(`TYPE_BOUNDARY_OVER_BASELINE:${item}（${cur.n} > ${b.n}）`)
    if (cur.files > b.files) findings.push(`TYPE_BOUNDARY_OVER_BASELINE:${item}-files（${cur.files} > ${b.files}）`)
  }
  return findings
}

/** `--zero`：五项全 0（含 builders、别名伪装、裸别名）才过 */
export function checkZero(counts) {
  const findings = []
  for (const item of ['record', 'as', 'models', 'infra']) {
    if (counts[item].n > 0) findings.push(`TYPE_BOUNDARY_OVER_BASELINE:${item}（${fmt(counts[item])} ≠ 0）`)
  }
  for (const item of ['builders', 'disguise', 'bareAlias']) {
    if (counts.zero[item].n > 0) findings.push(`TYPE_BOUNDARY_OVER_BASELINE:${item}（${fmt(counts.zero[item])} ≠ 0）`)
  }
  return findings
}

function parseArgs(argv) {
  const mode = argv.includes('--zero') ? 'zero' : argv.includes('--baseline') ? 'baseline' : null
  const ri = argv.indexOf('--root')
  let root = REPO
  if (ri >= 0) {
    const v = argv[ri + 1]
    if (!v || v.startsWith('--')) throw Object.assign(new Error('--root 缺目录'), { exitCode: 2 })
    root = v
  }
  return { mode, root }
}

function main(argv = process.argv.slice(2)) {
  const { mode, root } = parseArgs(argv)
  if (!mode) {
    console.error('用法：check-type-boundary.mjs --baseline|--zero [--root <dir>]')
    return 2
  }
  const counts = countBoundary(root, mode)
  const findings = mode === 'baseline'
    ? compareBaseline(counts, readBaseline(root))
    : checkZero(counts)

  const p = join(root, BOUNDARY_OUT)
  mkdirSync(dirname(p), { recursive: true })
  writeFileSync(p, `${JSON.stringify({ mode, counts, findings }, null, 2)}\n`)

  if (counts.scanned === 0) {
    console.error(`check-type-boundary 判据失能：扫描文件为 0（root=${root}）`)
    return 1
  }
  console.log(headOf(mode, counts))
  if (mode === 'zero') console.log(`type-boundary-zero disguise ${fmt(counts.zero.disguise)} bare-alias ${fmt(counts.zero.bareAlias)}`)
  for (const f of findings) console.error(f)
  return findings.length === 0 ? 0 : 1
}

if (isMainModule(import.meta.url)) {
  try {
    process.exitCode = main()
  } catch (e) {
    console.error(String(e.message ?? e))
    process.exitCode = e.exitCode ?? 1
  }
}
