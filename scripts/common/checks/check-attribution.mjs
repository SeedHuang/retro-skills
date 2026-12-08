// 归属门（spec S-13 / S-14 / V-13a / V-13b）：四码各有独立判据，只读不写盘。
import { isMainModule } from '@seedhuang/retro-skills-utils/cli/args'
import { parseArgs, finish, fail, seatsOf, modelOf, jsonsRel } from './check-cli.mjs'

// 结构字段名：只在 `duty` 前缀下算违规（节点树里的 layout / op 是结构该在的地方，不算）
const STRUCT_KEYS = new Set(['template', 'separators', 'layout', 'joiner', 'op', 'space', 'none'])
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

/** 单个字符串值是否形态实现；`key` 是该值所在键名（数组元素沿用父键） */
export function isFormImpl(v, key) {
  // `pattern` 是正则源：字符类里的 `；` 属正则语法，且该值从不参与渲染
  if (key !== 'pattern' && v.includes('；')) return true
  if (FORM_SLOTS.has(key) && JOIN_MARKS.some((m) => v.includes(m))) return true
  if ((v.match(PLACEHOLDER_RE) ?? []).length === 0) return false
  // 路径样式的值里那些占位是运行期替换（不可枚举成数据枚举），不算形态实现
  return !PATH_LIKE.test(v)
}

export function scan(root, carrier) {
  const codes = { STRUCT_FIELD_IN_DATA: 0, FORM_IMPL_IN_DATA: 0, CONTENT_NOT_ID: 0, DISPLAY_UNMARKED: 0 }
  for (const seat of seatsOf(root, carrier)) {
    const m = modelOf(root, carrier, seat)
    const declared = new Set(Array.isArray(m.display) ? m.display : [])
    const walk = (v, path, key) => {
      // 字符串值一律过形态判据——数组元素（如 `objects: ["spec、或 plan"]`）同样是「值」，
      // 只在对象键上判会漏掉形态实现（B1 夹具 `form` 就是这一形）；判据要知道自己在哪个槽里
      if (typeof v === 'string') {
        if (FORM_ENUMS.has(v) || isFormImpl(v, key)) codes.FORM_IMPL_IN_DATA += 1
        return
      }
      if (Array.isArray(v)) { v.forEach((x, i) => walk(x, `${path}[${i}]`, key)); return }
      if (!v || typeof v !== 'object') return
      for (const [k, x] of Object.entries(v)) {
        const p = path ? `${path}.${k}` : k
        if (STRUCT_KEYS.has(k) && p.startsWith('duty')) codes.STRUCT_FIELD_IN_DATA += 1
        if (DISPLAY_FIELDS.includes(k) && typeof x === 'string' && !declared.has(k)) codes.DISPLAY_UNMARKED += 1
        if (k === 'scope' && p.startsWith('duty.action') && typeof x === 'string' && x.length > 0) codes.CONTENT_NOT_ID += 1
        walk(x, p, k)
      }
    }
    walk(m, '', '')
  }
  return codes
}

if (isMainModule(import.meta.url)) {
  try {
    const a = parseArgs(process.argv.slice(2), { carrier: true })
    const seats = seatsOf(a.root, a.carrier)
    finish({
      codes: scan(a.root, a.carrier),
      required: ['STRUCT_FIELD_IN_DATA', 'FORM_IMPL_IN_DATA', 'CONTENT_NOT_ID', 'DISPLAY_UNMARKED'],
      report: a.report,
      seatCount: seats.length,
      scope: `${jsonsRel(a.carrier)}/**`,
    })
  } catch (e) {
    fail(e)
  }
}
