// 归属门（spec S-13 / S-14 / V-13a / V-13b）：四码各有独立判据，只读不写盘。
import { isMainModule } from '@seedhuang/retro-skills-utils/cli/args'
import { parseArgs, finish, fail, seatsOf, modelOf, jsonsRel } from './check-cli.mjs'

// 结构字段名：只在 `duty` 前缀下算违规（节点树里的 layout / op 是结构该在的地方，不算）。
// `join` / `lastJoiner` 是 D 批从契约值域删掉的连接符字段：数据里再出现即结构进了数据。
const STRUCT_KEYS = new Set(['template', 'separators', 'layout', 'joiner', 'join', 'lastJoiner', 'op', 'space', 'none'])
// 形态实现：标点 / 模板字面进了字符串值（口径 = PRD `docs/prd/20261208171501-core-rollout/index.md:163`：
// `；`、`、`、`或`、`{`）。三档分开判，避免把散文与路径模板算成形态：
// ① `；` 任何字符串都算（分号连接的分句就是形态）；**正则源（键名 `pattern`）除外**——字符类里的 `；`
//    是正则语法、不是分号连接的分句，且该值从不参与渲染，与 ③ 档对量词 `{2}` 的豁免同源；
// ② `、` / `或` 只在形态槽里算——散文/说明类槽（`gloss` `rejects` `parts` `note` `text`）一律不算；
// ③ `{标识符}` 只有「能被迁移成数据枚举」的才算：正则量词（`{2}`）、路径模板里的运行期替换（`{session}`）都不算。
const FORM_SLOTS = new Set(['joiner', 'lastJoiner', 'objects', 'emit', 'subjects', 'spec', 'scope', 'verb', 'manifest', 'paths', 'targets'])
const JOIN_MARKS = ['、', '或']
const PLACEHOLDER_RE = /\{[A-Za-z_][A-Za-z0-9_]*\}/g
const PATH_LIKE = /[\/\\]/
// 布局枚举按「整值等于」判，避免 workspace 这类词误伤
const FORM_ENUMS = new Set(['space', 'none'])
const DISPLAY_FIELDS = ['seatPrefix', 'category', 'landingLabel']

// 残余基线（裁定 D / T11 / D-15）：B2 期 agent 真件曾有 14 处 `FORM_IMPL_IN_DATA`
//   （10 处 `duty.action.objects` 单串内嵌 `、` + 4 处 `joiner`/`lastJoiner`）。
// D 批把连接符移出数据（objects 拆数组、短语算子固化石形）后已归零；基线不复存在，
//   任何一处形态实现进数据都直接计入 `FORM_IMPL_IN_DATA`，无容忍度。
// `baselineOf` 保留签名供调用方使用，恒返回 0。

/** 本次运行的残余基线：D 批已归零，任何载体、任何根都无容忍度 */
export function baselineOf(root, carrier) {
  return 0
}

/** 单个字符串值是否形态实现；`key` 是该值所在键名（数组元素沿用父键） */
export function isFormImpl(v, key) {
  // `pattern` 是正则源：字符类里的 `；` 属正则语法，且该值从不参与渲染
  if (key !== 'pattern' && v.includes('；')) return true
  if (FORM_SLOTS.has(key) && JOIN_MARKS.some((m) => v.includes(m))) return true
  if ((v.match(PLACEHOLDER_RE) ?? []).length === 0) return false
  // 路径样式的值里那些占位是运行期替换（不可枚举成数据枚举），不算形态实现
  return !PATH_LIKE.test(v)
}

/** 单点判据：该字符串值算不算 `FORM_IMPL_IN_DATA`（`inLayoutProps` = 落在布局节点 props 子树里） */
const isFormHit = (v, key, inLayoutProps) => (!inLayoutProps && FORM_ENUMS.has(v)) || isFormImpl(v, key)

/**
 * 模型树遍历单源：`onEntry(k, x, p)` 对每个键值对调一次，`onString(v, p, key, inLayoutProps)` 对每个
 * 字符串值调一次。`inLayoutProps`：某个对象含 `layout` 键即布局节点，只有它自己的 `props` 子树为 true。
 */
function walkModel(m, { onEntry = () => {}, onString = () => {} }) {
  const walk = (v, path, key, inLayoutProps) => {
    if (typeof v === 'string') { onString(v, path, key, inLayoutProps); return }
    if (Array.isArray(v)) { v.forEach((x, i) => walk(x, `${path}[${i}]`, key, inLayoutProps)); return }
    if (!v || typeof v !== 'object') return
    const isLayoutNode = typeof v.layout === 'string'
    for (const [k, x] of Object.entries(v)) {
      const p = path ? `${path}.${k}` : k
      onEntry(k, x, p)
      walk(x, p, k, inLayoutProps || (isLayoutNode && k === 'props'))
    }
  }
  walk(m, '', '', false)
}

/**
 * 形态实现的命中明细（导出口，供测试钉住残余构成）：返回 `{ seat, path, key, value, inLayoutProps }[]`。
 * 与 `scan` 共用 `isFormHit`，不复制判据——只认总数会允许「修好 1 处再新增 1 处」的残余漂移（评审 I3）。
 */
export function formImplHits(root, carrier) {
  const hits = []
  for (const seat of seatsOf(root, carrier)) {
    walkModel(modelOf(root, carrier, seat), {
      onString: (v, path, key, inLayoutProps) => {
        if (isFormHit(v, key, inLayoutProps)) hits.push({ seat, path, key, value: v, inLayoutProps })
      },
    })
  }
  return hits
}

// 适用面：`STRUCT_FIELD_IN_DATA` / `CONTENT_NOT_ID` / `DISPLAY_UNMARKED` 只在带 duty / display 的
// agent 模型上可达；rule 模型没有这两类字段，rule 侧真正生效的是 `FORM_IMPL_IN_DATA`（全树字符串扫描）。
export function scan(root, carrier) {
  const codes = { STRUCT_FIELD_IN_DATA: 0, FORM_IMPL_IN_DATA: 0, CONTENT_NOT_ID: 0, DISPLAY_UNMARKED: 0 }
  for (const seat of seatsOf(root, carrier)) {
    const m = modelOf(root, carrier, seat)
    const declared = new Set(Array.isArray(m.display) ? m.display : [])
    walkModel(m, {
      onEntry: (k, x, p) => {
        // B1：`duty.action.objects` 已是算子节点（`{op:'objectList',args:{of:[...]}}`）；
        // 节点里的 `op` 是结构该在的地方，与节点树同口径豁免
        const inObjectsNode = k === 'op' && p === 'duty.action.objects.op'
        if (STRUCT_KEYS.has(k) && p.startsWith('duty') && !inObjectsNode) codes.STRUCT_FIELD_IN_DATA += 1
        if (DISPLAY_FIELDS.includes(k) && typeof x === 'string' && !declared.has(k)) codes.DISPLAY_UNMARKED += 1
        if (k === 'scope' && p.startsWith('duty.action') && typeof x === 'string' && x.length > 0) codes.CONTENT_NOT_ID += 1
      },
      // 数组元素（如 `objects: ["spec、或 plan"]`）同样是「值」，故在字符串层判、不在对象键上判
      onString: (v, path, key, inLayoutProps) => {
        if (isFormHit(v, key, inLayoutProps)) codes.FORM_IMPL_IN_DATA += 1
      },
    })
  }
  return codes
}

if (isMainModule(import.meta.url)) {
  try {
    const a = parseArgs(process.argv.slice(2), { carrier: true })
    const seats = seatsOf(a.root, a.carrier)
    const codes = scan(a.root, a.carrier)
    const baseline = baselineOf(a.root, a.carrier)
    finish({
      codes,
      // `FORM_IMPL_IN_DATA` 有登记残余基线，其判红口径在本器内另算（见下方），不交给 finish 的「>0 即红」
      required: ['STRUCT_FIELD_IN_DATA', 'CONTENT_NOT_ID', 'DISPLAY_UNMARKED'],
      // 残余不隐身：实际值单列一行，位置在四码行之后、scan_scope 之前
      extra: [`FORM_IMPL_RESIDUAL : ${codes.FORM_IMPL_IN_DATA}`],
      report: a.report,
      seatCount: seats.length,
      scope: `${jsonsRel(a.carrier)}/**`,
    })
    // delta 判：只有「超出本次基线的新增形态实现」才红（agent 真件 14 不红；rule、子集与副本基线 0，注入 1 处即红）
    if (!a.report && codes.FORM_IMPL_IN_DATA - baseline > 0) process.exitCode = 1
  } catch (e) {
    fail(e)
  }
}
