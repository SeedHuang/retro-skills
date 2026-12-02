// 算子体系扫描（spec §4.1 数据结构 / §4.2 `operator-audit.json` / §9 A-1）。
// 枚举 `OPERATORS`（禁止白名单），由元数据推导 group / primitive / entry / carries / jobSplit 五类判据；
// 首行自报 `operators <scanned>/<total>`，两数不等或扫 0 条即判据失能（exit 1），不得报绿。
//
// 用法：`node scripts/common/tools/operator-audit.mjs [--root <dir>] [--group <g>] [--primitive <p>] [--search <kw>]`
// 产出：`<root>/output/registry/operator-audit.json`。
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { isMainModule } from '@seedhuang/retro-skills-utils/cli/args'
import { OPERATORS } from '../../../src/docgen/models/shared/operators.ts'
import { REPO } from '../lib/repo-root.mjs'

/** 产出路径（相对仓库根） */
export const AUDIT_OUT = 'output/registry/operator-audit.json'
/** 豁免登记（六字段，唯一源；spec §6 门 1/3/7） */
export const WAIVERS_PATH = 'data/docgen/registry/waivers.json'

export const GROUPS = ['value', 'judge', 'compose', 'process', 'render']
export const PRIMITIVES = ['compare', 'range', 'set', 'exist', 'count', 'enum', 'order', 'scope']
/** text 可用的三组（L0 取值 / 过程 / 呈现） */
export const TEXT_GROUPS = ['value', 'process', 'render']
/** 旧值：四值口径迁移前用过；出现即记 missing-meta（spec §4.1 枚举四值行） */
const LEGACY_REASONS = ['formatting-only']

/** 读豁免表：缺文件按空表（缺文件由 check-waivers 判红，本扫描器不替它判） */
export function loadWaivers(root = REPO) {
  const p = join(root, WAIVERS_PATH)
  if (!existsSync(p)) return []
  const json = JSON.parse(readFileSync(p, 'utf8'))
  return Array.isArray(json) ? json : (json?.waivers ?? [])
}

const waiverIds = (waivers) => new Set((waivers ?? []).map((w) => String(w?.id ?? '')))

/** 参数数：`args` 自有键数（嵌套不算第二个参数） */
export const argCount = (o) => Object.keys(o.args ?? {}).length
const argNames = (o) => Object.keys(o.args ?? {}).sort()
const requiredNames = (o) => Object.entries(o.args ?? {}).filter(([, v]) => v?.required).map(([k]) => k).sort()

/** 拆分声明是否可核：子算子存在、自身参数 ≤ 3、且不是自己 */
export function jobSplitBad(id, o, ops) {
  const sub = o.jobSplit?.subOps
  if (!Array.isArray(sub) || sub.length === 0) return true
  return sub.some((sid) => sid === id || !ops[sid] || argCount(ops[sid]) > 3)
}

/** 单条判据（优先级：group-invalid > missing-meta > primitive-multi-job > primitive-entry-missing > ok） */
export function verdictOf(id, o, ops, waivers = []) {
  const waived = waiverIds(waivers)
  if (!GROUPS.includes(o.group)) return 'group-invalid'
  if (o.kind === 'judge' && o.group === 'compose') return o.primitive ? 'group-invalid' : 'ok'
  if (o.kind === 'judge' && o.group === 'judge') {
    if (!PRIMITIVES.includes(o.primitive)) return 'missing-meta'
    // 多职责优先于「无入口」：参数 > 3 且拆分声明不合格时，先判职责不唯一（spec §8 F-8）
    if (argCount(o) > 3 && jobSplitBad(id, o, ops)) return 'primitive-multi-job'
    if (!o.entry && !waived.has(`PRIMITIVE_ENTRY:${id}`)) return 'primitive-entry-missing'
    return 'ok'
  }
  if (o.kind === 'judge') return 'group-invalid'
  // text：组必须是取值 / 过程 / 呈现
  if (!TEXT_GROUPS.includes(o.group)) return 'group-invalid'
  if (!['noun', 'logic'].includes(o.carries) || !o.carriesWhat) return 'missing-meta'
  if (LEGACY_REASONS.includes(o.textReason)) return 'missing-meta'
  if (o.carries === 'logic') {
    return Array.isArray(o.judgedBy) && o.judgedBy.length > 0 && o.textReason === 'logic-carrier' ? 'ok' : 'logic-no-judge'
  }
  return o.nounSource && o.textReason === 'noun-only' ? 'ok' : 'missing-meta'
}

/**
 * 同类形状偏差（spec §6 门 3）：同类（primitive + domain + context）的必填参数名集合必须一致。
 * 以该类桶内出现最多的签名作基准（并列取先出现者），其余成员记 `primitive-shape-drift`。
 */
export function shapeDrift(rows) {
  const buckets = new Map()
  for (const r of rows) {
    if (!r.primitive || r.group !== 'judge') continue
    const key = `${r.primitive}|${r.domain}|${r.context}`
    if (!buckets.has(key)) buckets.set(key, [])
    buckets.get(key).push(r)
  }
  const drift = new Set()
  for (const list of buckets.values()) {
    const sig = (r) => r.required.join(',')
    const freq = new Map()
    for (const r of list) freq.set(sig(r), (freq.get(sig(r)) ?? 0) + 1)
    let best = ''
    let bestN = -1
    for (const [s, n] of freq) if (n > bestN) { best = s; bestN = n }
    for (const r of list) if (sig(r) !== best) drift.add(r.id)
  }
  return drift
}

/** 全量扫描：返回 `{ total, scanned, rows }`；不筛不藏，分母由枚举给出 */
export function auditOperators(ops = OPERATORS, { waivers = [] } = {}) {
  const rows = Object.entries(ops).map(([id, o]) => ({
    id,
    kind: o.kind,
    group: o.group,
    primitive: o.primitive ?? null,
    entry: o.entry ?? null,
    domain: o.domain,
    context: o.context,
    args: argNames(o),
    required: requiredNames(o),
    jobSplit: o.jobSplit ?? null,
    carries: o.carries ?? null,
    carriesWhat: o.carriesWhat ?? null,
    nounSource: o.nounSource ?? null,
    judgedBy: o.judgedBy ?? null,
    textReason: o.textReason ?? null,
    verdict: verdictOf(id, o, ops, waivers),
    evidence: `args: { ${argNames(o).join(', ')} }`,
  }))
  const drift = shapeDrift(rows)
  for (const r of rows) if (r.verdict === 'ok' && drift.has(r.id)) r.verdict = 'primitive-shape-drift'
  return { total: Object.keys(ops).length, scanned: rows.length, rows }
}

/** 关键词检索串：id / form / 组 / 类型 / 承载物 / 来源（只读元数据，不渲染） */
const haystack = (r) =>
  [r.id, r.group, r.primitive, r.carries, r.carriesWhat, r.nounSource, ...(r.judgedBy ?? []), r.entry]
    .filter(Boolean).join(' ')

function main() {
  const argv = process.argv.slice(2)
  const ri = argv.indexOf('--root')
  const root = ri >= 0 ? argv[ri + 1] : REPO
  const gi = argv.indexOf('--group')
  const pi = argv.indexOf('--primitive')
  const si = argv.indexOf('--search')
  const group = gi >= 0 ? argv[gi + 1] : null
  const primitive = pi >= 0 ? argv[pi + 1] : null
  const search = si >= 0 ? argv[si + 1] : null

  const out = auditOperators(OPERATORS, { waivers: loadWaivers(root) })
  if (out.scanned === 0 || out.total !== out.scanned) {
    console.error(`operator-audit 判据失能：扫描 ${out.scanned} 条 / 登记 ${out.total} 条`)
    return 1
  }
  const p = join(root, AUDIT_OUT)
  mkdirSync(dirname(p), { recursive: true })
  writeFileSync(p, JSON.stringify(out, null, 2) + '\n')
  console.log(`operators ${out.scanned}/${out.total}`)
  let rows = out.rows
  if (group) rows = rows.filter((r) => r.group === group)
  if (primitive) rows = rows.filter((r) => r.primitive === primitive)
  if (search) rows = rows.filter((r) => haystack(r).includes(search))
  for (const r of rows) console.log(`${r.id}\t${r.group}\t${r.primitive ?? '-'}\t${r.verdict}`)
  if (group || primitive || search) console.log(`matched ${rows.length}`)
  const red = out.rows.filter((r) => r.verdict !== 'ok').length
  console.log(`verdicts ok=${out.rows.length - red} red=${red}`)
  return 0
}

if (isMainModule(import.meta.url)) {
  process.exitCode = main()
}
