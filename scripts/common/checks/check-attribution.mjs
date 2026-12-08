// 归属门（spec S-13 / S-14 / V-13a / V-13b）：四码各有独立判据，只读不写盘。
import { isMainModule } from '@seedhuang/retro-skills-utils/cli/args'
import { parseArgs, finish, fail, seatsOf, modelOf, jsonsRel } from './check-cli.mjs'

// 结构字段名：只在 `duty` 前缀下算违规（节点树里的 layout / op 是结构该在的地方，不算）
const STRUCT_KEYS = new Set(['template', 'separators', 'layout', 'joiner', 'op', 'space', 'none'])
// 形态实现：标点 / 模板字面进了字符串值（口径 = PRD `docs/prd/20261208171501-core-rollout/index.md:163`：
// `；`、`、`、`或`、`{`），单字级判——`、或` / `{items}` 是它的子集，不再另列
const FORM_MARKS = ['；', '、', '或', '{']
// 布局枚举按「整值等于」判，避免 workspace 这类词误伤
const FORM_ENUMS = new Set(['space', 'none'])
const DISPLAY_FIELDS = ['seatPrefix', 'category', 'landingLabel']

export function scan(root, carrier) {
  const codes = { STRUCT_FIELD_IN_DATA: 0, FORM_IMPL_IN_DATA: 0, CONTENT_NOT_ID: 0, DISPLAY_UNMARKED: 0 }
  for (const seat of seatsOf(root, carrier)) {
    const m = modelOf(root, carrier, seat)
    const declared = new Set(Array.isArray(m.display) ? m.display : [])
    const walk = (v, path) => {
      // 字符串值一律过形态判据——数组元素（如 `objects: ["spec、或 plan"]`）同样是「值」，
      // 只在对象键上判会漏掉形态实现（B1 夹具 `form` 就是这一形）
      if (typeof v === 'string') {
        if (FORM_MARKS.some((f) => v.includes(f)) || FORM_ENUMS.has(v)) codes.FORM_IMPL_IN_DATA += 1
        return
      }
      if (Array.isArray(v)) { v.forEach((x, i) => walk(x, `${path}[${i}]`)); return }
      if (!v || typeof v !== 'object') return
      for (const [k, x] of Object.entries(v)) {
        const p = path ? `${path}.${k}` : k
        if (STRUCT_KEYS.has(k) && p.startsWith('duty')) codes.STRUCT_FIELD_IN_DATA += 1
        if (DISPLAY_FIELDS.includes(k) && typeof x === 'string' && !declared.has(k)) codes.DISPLAY_UNMARKED += 1
        if (k === 'scope' && p.startsWith('duty.action') && typeof x === 'string' && x.length > 0) codes.CONTENT_NOT_ID += 1
        walk(x, p)
      }
    }
    walk(m, '')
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
