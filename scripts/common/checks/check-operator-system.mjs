// 体系十二条门（spec §6 / §9 A-4）：每门一条判据 + 一个分母，可红可绿；门 6 以门 12 先绿为前提。
// 输入全部来自已落地的扫描器（operator-audit / sentence-audit / semantic-map）与算子元数据，不另建第二套取数。
//
// 用法：`node scripts/common/checks/check-operator-system.mjs [--root <dir>]`
// 末行：`gates <green>/12`；任一门红 → exit 1。
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { isMainModule } from '@seedhuang/retro-skills-utils/cli/args'
import { OPERATORS } from '../../../src/docgen/models/shared/operators.ts'
import { auditOperators, PRIMITIVES } from '../tools/operator-audit.mjs'
import { auditSentences } from '../tools/sentence-audit.mjs'
import { shapeTable } from '../tools/system-selfcheck.mjs'
import { REPO } from '../lib/repo-root.mjs'

export const WAIVERS_PATH = 'data/docgen/registry/waivers.json'
export const SEMANTIC_MAP_PATH = 'data/docgen/registry/semantic-map.json'
export const COMPOSE_KINDS = ['allOf', 'anyOf', 'oneOf', 'not']
/** 门 7 判定词：按完整词匹配；`若 / 当` 只认词边界（spec §6 门 7） */
export const JUDGE_WORDS = ['不得', '必须', '出现即违反', '全部成立', '否则']
const WEAK_WORDS = /(?<![\u4e00-\u9fa5])[若当](?![$\u4e00-\u9fa5])/

const isL1 = (o) => !!o && o.kind === 'judge' && o.group === 'judge'
const textOps = (ops) => Object.entries(ops).filter(([, o]) => o.kind === 'text')

export function loadWaivers(root = REPO) {
  const p = join(root, WAIVERS_PATH)
  if (!existsSync(p)) return []
  const json = JSON.parse(readFileSync(p, 'utf8'))
  return Array.isArray(json) ? json : (json?.waivers ?? [])
}
const waivedIds = (waivers) => new Set((waivers ?? []).map((w) => String(w?.id ?? '')))

const done = (name, red, denominator, extra = {}) => ({ name, red, denominator, ok: red === 0 && denominator > 0, ...extra })

/** 门 1 PRIMITIVE_ENTRY:无入口且未豁免 = 0 */
export function gate1(ops = OPERATORS, waivers = []) {
  const out = auditOperators(ops, { waivers })
  const l1 = out.rows.filter((r) => r.kind === 'judge' && r.group === 'judge')
  const red = l1.filter((r) => r.verdict === 'primitive-entry-missing').length
  return done('PRIMITIVE_ENTRY', red, l1.length)
}

/** 门 2 PRIMITIVE_ONE_JOB:参数 > 3 且拆分声明不合格 = 0 */
export function gate2(ops = OPERATORS) {
  const out = auditOperators(ops, { waivers: [] })
  const denom = out.rows.filter((r) => r.args.length > 3)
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

const BEFORE_REF_RE = /^gen:([0-9a-f]{7,40}):([^:]+):(\d+)$/
const ROW_KINDS = ['rewrite', 'delete', 'move']

/** 门 10 SEMANTIC_MAP_COMPLETE：三类行齐、beforeRef 可解析且 sha = 该批 base；无行 = 判据失能 */
export function gate10(map) {
  const batches = Array.isArray(map?.batches) ? map.batches : []
  const rows = Array.isArray(map?.rows) ? map.rows : []
  if (rows.length === 0 || batches.length === 0) return done('SEMANTIC_MAP_COMPLETE', 1, 0)
  const byId = new Map(batches.map((b) => [b.id, b]))
  let red = 0
  for (const r of rows) {
    if (!ROW_KINDS.includes(r.kind)) { red += 1; continue }
    const batch = byId.get(r.batch)
    if (!batch) { red += 1; continue }
    const m = BEFORE_REF_RE.exec(String(r.beforeRef ?? ''))
    if (!m || m[1] !== batch.base || m[2] !== (r.kind === 'move' ? r.fromFile : r.file)) red += 1
  }
  return done('SEMANTIC_MAP_COMPLETE', red, rows.length)
}

/** 门 11 LOGIC_NOT_BY_TEXT:unattributed + logic-by-text = 0（同一分母：产物句） */
export function gate11(rows = []) {
  const red = rows.filter((r) => r.verdict === 'unattributed' || r.verdict === 'logic-by-text').length
  return done('LOGIC_NOT_BY_TEXT', red, rows.length)
}

/** 门 12 GROUP_VALID:group 非法 = 0；门 6 以本门先绿为前提 */
export function gate12(ops = OPERATORS) {
  const out = auditOperators(ops, { waivers: [] })
  return done('GROUP_VALID', out.rows.filter((r) => r.verdict === 'group-invalid').length, out.rows.length)
}

/** 全量：return `{ gates, green, text }`；门 12 红时门 6 不判绿（前提未绿） */
export function runGates(root = REPO) {
  const waivers = loadWaivers(root)
  const audit = auditSentences(root)
  const mapPath = join(root, SEMANTIC_MAP_PATH)
  const map = existsSync(mapPath) ? JSON.parse(readFileSync(mapPath, 'utf8')) : null
  const g12 = gate12()
  const g6 = gate6(audit.rows)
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
  ]
  const green = gates.filter((g) => g.ok).length
  return { gates, green, text: `gates ${green}/12` }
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
    return 1
  }
  for (const g of out.gates) {
    const extra = g.ok ? '' : ` red=${g.red}`
    console.log(`${g.ok ? 'ok ' : 'RED'} ${g.name} ${g.red}/${g.denominator}${extra}`)
  }
  console.log(out.text)
  return out.green === 12 ? 0 : 1
}

if (isMainModule(import.meta.url)) {
  process.exitCode = main()
}
