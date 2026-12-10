// 体系十三条门（spec §6 / §9 A-4）：每门一条判据 + 一个分母，可红可绿；门 6 以门 12 先绿为前提。
// 输入全部来自已落地的扫描器（operator-audit / sentence-audit / semantic-map）与算子元数据，不另建第二套取数。
//
// 用法：`node scripts/common/checks/check-operator-system.mjs [--root <dir>]`
// 末行：`gates <green>/<gates.length>`（加入门 15 后为 `gates 13/13`）；任一门红 → exit 1。
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { isMainModule } from '@seedhuang/retro-skills-utils/cli/args'
import { OPERATORS } from '../../../src/docgen/models/shared/operators.ts'
import { parseSkeleton, resolveSkeleton } from '../../../src/docgen/models/agents/render/parse-skeleton.ts'
import { loadWaivers } from './check-waivers.mjs'
import { auditOperators } from '../tools/operator-audit.mjs'
import { auditSentences } from '../tools/sentence-audit.mjs'
import { shapeTable } from '../tools/system-selfcheck.mjs'
import { validateRow } from '../tools/semantic-map.mjs'
import { REPO } from '../lib/repo-root.mjs'

export const SEMANTIC_MAP_PATH = 'data/docgen/registry/semantic-map.json'
export const COMPOSE_KINDS = ['allOf', 'anyOf', 'oneOf', 'not']
/** 门 7 判定词：按完整词匹配；`若 / 当` 只认词边界（spec §6 门 7） */
export const JUDGE_WORDS = ['不得', '必须', '出现即违反', '全部成立', '否则']
const WEAK_WORDS = /(?<![\u4e00-\u9fa5])[若当](?![$\u4e00-\u9fa5])/

const isL1 = (o) => !!o && o.kind === 'judge' && o.group === 'judge'
const textOps = (ops) => Object.entries(ops).filter(([, o]) => o.kind === 'text')

const done = (name, red, denominator, extra = {}) => ({ name, red, denominator, ok: red === 0 && denominator > 0, ...extra })

/** 门 1 PRIMITIVE_ENTRY:无入口且未豁免 = 0 */
export function gate1(ops = OPERATORS, waivers = []) {
  const out = auditOperators(ops, { waivers })
  const l1 = out.rows.filter((r) => r.kind === 'judge' && r.group === 'judge')
  const red = l1.filter((r) => r.verdict === 'primitive-entry-missing').length
  return done('PRIMITIVE_ENTRY', red, l1.length)
}

/**
 * 门 2 PRIMITIVE_ONE_JOB:参数 > 3 且拆分声明不合格 = 0。
 * 分母只取 L1（`judge`/`judge`）：`primitive-multi-job` 只在这一分支判得出，
 * 把 text 行计入分母会让「永不判红的行」稀释比率（gate2 之前 6 行里有 2 行是 text）。
 */
export function gate2(ops = OPERATORS) {
  const out = auditOperators(ops, { waivers: [] })
  const denom = out.rows.filter((r) => r.kind === 'judge' && r.group === 'judge' && r.args.length > 3)
  return done('PRIMITIVE_ONE_JOB', denom.filter((r) => r.verdict === 'primitive-multi-job').length, denom.length)
}

/** 门 3 PRIMITIVE_SHAPE:同类形状差异 = 0；空类未豁免按判据失能记红 */
export function gate3(ops = OPERATORS, waivers = []) {
  const r = shapeTable(ops, waivers)
  return done('PRIMITIVE_SHAPE', r.drift + r.empty, r.denominator, { drift: r.drift, empty: r.empty })
}

/**
 * 门 4 PRIMITIVE_COMPOSABLE:L1 × 4 组合拼接后结构失败 = 0。
 * 只看**拼接形状**（`allOf`/`anyOf`/`oneOf` 的 `args.of` 是算子列表，`not` 是单节点），
 * 不渲染、不判必填参数（后者由夹具与参数门负责，spec §6 门 4）。
 */
export function gate4(ops = OPERATORS) {
  const l1 = Object.keys(ops).filter((id) => isL1(ops[id]))
  let red = 0
  for (const _id of l1) {
    for (const kind of COMPOSE_KINDS) {
      const spec = ops[kind]
      const type = spec?.args?.of?.type
      const want = kind === 'not' ? 'opNode' : 'opNodeList'
      if (!spec || type !== want) red += 1
    }
  }
  return done('PRIMITIVE_COMPOSABLE', red, l1.length * COMPOSE_KINDS.length)
}

/** 门 5 PRIMITIVE_SAYABLE:L1 既无 render 又无 sayBy = 0 */
export function gate5(ops = OPERATORS) {
  const l1 = Object.entries(ops).filter(([, o]) => isL1(o))
  const red = l1.filter(([, o]) => typeof o.render !== 'function' && !(typeof o.sayBy === 'string' && o.sayBy.trim() !== '')).length
  return done('PRIMITIVE_SAYABLE', red, l1.length)
}

/** 门 6 PRIMITIVE_CLASSIFIED:含 judge carrier 的句里 primitiveUnresolved 非空 = 0（compose 不入分母） */
export function gate6(rows = [], ops = OPERATORS) {
  const l1 = (r) => (r.carriers ?? []).filter((c) => isL1(ops[c.op]))
  const denom = rows.filter((r) => l1(r).length > 0)
  const red = denom.filter((r) => (r.primitiveUnresolved ?? []).length > 0)
  return done('PRIMITIVE_CLASSIFIED', red.length, denom.length)
}

/** 门 7 TEXT_NO_LITERAL:text 的 render 源码含判定词 = 0（按完整词 + 词边界） */
export function gate7(ops = OPERATORS) {
  const list = textOps(ops)
  const red = list.filter(([, o]) => {
    const src = typeof o.render === 'function' ? o.render.toString() : ''
    return JUDGE_WORDS.some((w) => src.includes(w)) || WEAK_WORDS.test(src)
  })
  return done('TEXT_NO_LITERAL', red.length, list.length, { ops: red.map(([id]) => id) })
}

/** 门 8 TEXT_CARRIES_REQUIRED:text 的 carries / carriesWhat / nounSource / textReason 齐备 = 0 缺 */
export function gate8(ops = OPERATORS) {
  const list = textOps(ops)
  const red = list.filter(([, o]) => {
    if (!['noun', 'logic'].includes(o.carries) || !o.carriesWhat) return true
    if (o.carries === 'logic') return false
    return !o.nounSource || o.textReason !== 'noun-only'
  })
  return done('TEXT_CARRIES_REQUIRED', red.length, list.length)
}

/** 门 9 LOGIC_HAS_JUDGE:text 三向一致（carries=logic ⇔ judgedBy 非空 ⇔ textReason=logic-carrier；名词 side 同） */
export function gate9(ops = OPERATORS) {
  const list = textOps(ops)
  const bad = ([, o]) => {
    const hasJudge = Array.isArray(o.judgedBy) && o.judgedBy.length > 0
    if (o.carries === 'logic') return !hasJudge || o.textReason !== 'logic-carrier'
    if (o.carries === 'noun') return hasJudge || o.textReason !== 'noun-only'
    return true
  }
  return done('LOGIC_HAS_JUDGE', list.filter(bad).length, list.length)
}

/**
 * 门 10 SEMANTIC_MAP_COMPLETE：逐行判据与 `--check` 同源（复用 `semantic-map.validateRow`：
 * kind / batch / beforeRef 的 sha 与文件 / 三类行各自的必填字段）；无行 = 判据失能。
 * 不在此重复一套更弱的校验——两份实现必然会漂移（门绿而 `--check` 红）。
 */
export function gate10(map) {
  const batches = Array.isArray(map?.batches) ? map.batches : []
  const rows = Array.isArray(map?.rows) ? map.rows : []
  if (rows.length === 0 || batches.length === 0) return done('SEMANTIC_MAP_COMPLETE', 1, 0)
  return done('SEMANTIC_MAP_COMPLETE', rows.filter((r) => validateRow(r, batches) !== null).length, rows.length)
}

/**
 * 门 11 LOGIC_NOT_BY_TEXT:unattributed + logic-by-text = 0（同一分母：产物句）。
 * `logic-by-text` 的口径含 §6.8 扩展：text 载体的 `judgedBy` 全指向已登记 judge 时不算红（见 sentence-audit）。
 */
export function gate11(rows = []) {
  const red = rows.filter((r) => r.verdict === 'unattributed' || r.verdict === 'logic-by-text').length
  return done('LOGIC_NOT_BY_TEXT', red, rows.length)
}

/** 门 12 GROUP_VALID:group 非法 = 0；门 6 以本门先绿为前提 */
export function gate12(ops = OPERATORS) {
  const out = auditOperators(ops, { waivers: [] })
  return done('GROUP_VALID', out.rows.filter((r) => r.verdict === 'group-invalid').length, out.rows.length)
}

/** 门 15 SKELETON_*：骨架十条（spec §3.3）。合并前六条解析期 exit 2，合并后四条 exit 1；本期零派生 → 合并后四码记 n/a */
export function gate15(root = REPO) {
  const dir = join(root, 'data/docgen/models/skeletons/agent')
  const codes = Object.fromEntries([
    'SKELETON_VERSION', 'SKELETON_OP_UNKNOWN', 'SKELETON_WHEN_ON_REQUIRED', 'SKELETON_PATH_UNKNOWN',
    'SKELETON_DUP_ID', 'SKELETON_EXTENDS_UNKNOWN', 'SKELETON_REQUIRED_REMOVED', 'SKELETON_REMOVE_UNKNOWN',
    'SKELETON_AFTER_UNKNOWN', 'SKELETON_CYCLE',
  ].map((c) => [c, 0]))
  const base = join(dir, 'base.json')
  if (!existsSync(base)) return { name: 'SKELETON', red: 1, denominator: 0, ok: false, codes: [] }
  const files = [base, ...readdirSync(dir).filter((f) => f.endsWith('.json') && f !== 'base.json').map((f) => join(dir, f))]
  let derived = 0
  // 解析成功的结果留用：第二轮不再重解析（十码内错误已在第一轮计数，重解析会二次抛出 exit 2）
  const parsed = new Map()
  for (const f of files) {
    try {
      parsed.set(f, parseSkeleton(f))
    } catch (e) {
      // 十码之外的解析错误（如 SKELETON_UNKNOWN_FIELD）直通：exit 2 不得被吞成 1
      if (codes[e.code] === undefined) throw e
      codes[e.code] += 1
    }
  }
  // 合并后四条：分母 = 派生骨架数；本期 0 → n/a（不判失能红，只记一行 skeleton-derived 0）
  for (const [f, s] of parsed) {
    if (f === base) continue
    if (s.type) { derived += 1; try { resolveSkeleton('agent', String(s.type), { root }) } catch (e) { if (codes[e.code] !== undefined) codes[e.code] += 1 } }
  }
  const red = Object.values(codes).reduce((n, v) => n + v, 0)
  const lines = Object.entries(codes).map(([c, n]) => `${c} : ${n}`)
  lines.push(`skeleton-derived ${derived}`)
  return { name: 'SKELETON', red, denominator: files.length, ok: red === 0, codes: lines }
}

/** 全量：return `{ gates, green, text }`；门 12 红时门 6 不判绿（前提未绿） */
export function runGates(root = REPO) {
  // 缺登记文件时按空表（缺文件由 `check-waivers` 单独判红，这里不替它判）
  const waivers = loadWaivers(root) ?? []
  const audit = auditSentences(root)
  const mapPath = join(root, SEMANTIC_MAP_PATH)
  const map = existsSync(mapPath) ? JSON.parse(readFileSync(mapPath, 'utf8')) : null
  const g12 = gate12()
  const g6 = gate6(audit.rows)
  const g15 = gate15(root)
  const gates = [
    gate1(OPERATORS, waivers),
    gate2(),
    gate3(OPERATORS, waivers),
    gate4(),
    gate5(),
    { ...g6, ok: g12.ok ? g6.ok : false },
    gate7(),
    gate8(),
    gate9(),
    gate10(map),
    gate11(audit.rows),
    g12,
    g15,
  ]
  const green = gates.filter((g) => g.ok).length
  return { gates, green, text: `gates ${green}/${gates.length}` }
}

function main() {
  const argv = process.argv.slice(2)
  const ri = argv.indexOf('--root')
  const root = ri >= 0 ? argv[ri + 1] : REPO
  let out
  try {
    out = runGates(root)
  } catch (e) {
    console.error(String(e.message ?? e))
    return e.exitCode ?? 1          // 解析期 SKELETON_UNKNOWN_FIELD 的 exit 2 不得被吞成 1
  }
  for (const g of out.gates) {
    const extra = g.ok ? '' : ` red=${g.red}`
    console.log(`${g.ok ? 'ok ' : 'RED'} ${g.name} ${g.red}/${g.denominator}${extra}`)
    for (const line of g.codes ?? []) console.log(line)
  }
  console.log(out.text)
  return out.green === out.gates.length ? 0 : 1
}

if (isMainModule(import.meta.url)) {
  process.exitCode = main()
}
