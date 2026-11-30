// rule schema 层：字段白名单 + 18 算子 + 递归判定 + 结构校验 + 渲染原语
// 这是数据的唯一语义（基类）：判定实现只有这一份，任何解释器只消费、不定义判据
// 判据与测试分离：rule json 只装判据，cases 在 <id>.testcase.json
// 阶段 2b：逻辑组合（anyOf / allOf / oneOf / not）、18 算子、probe 判定动作、渲染常量表
import { renderClause, validateClause, type Clause } from '../../shared/clause.ts'
import { isProseValue } from '../../shared/prose.ts'

export const ALLOWED_KEYS = ['id', 'impl', 'type', 'scope', 'title', 'when', 'assert', 'renderMeta', 'residual', 'refs', 'landing']
export const RULE_MIN_CHARS = 100
export const RULE_MAX_CHARS = 700
export const DEFINITION_MAX_CHARS = 100
export const GLOSS_KINDS = ['exempt', 'report', 'scope', 'reportMethod', 'exemptState']
export const GLOSS_KEYS_BY_KIND: Record<string, string[]> = {
  exempt: ['term', 'kind', 'examples'],
  report: ['term', 'kind', 'parts', 'zeroCountsAsReport'],
  scope: ['term', 'kind', 'accepts', 'rejects'],
  reportMethod: ['term', 'kind', 'accepts', 'rejects'],
  exemptState: ['term', 'kind', 'state', 'wrongClaim'],
}
export const CRITERION_TYPES = ['持续适用', '条件触发', '模式门控']

// ---------- 类型面（只描述 rule json 的形状；判定与文案一字不动） ----------
// 值来自 rule json，故节点的键按「可缺」声明；读处已由控制流 / 算子表白名单保证存在，
// `as string` 只消可选性（键在但值显式 undefined 时行为不变），不带运行时语义。

/** schema 校验产物：finding 只有两键 */
interface Finding { code: string; message: string }

/**
 * 条件节点：组合键（anyOf / allOf / oneOf / not）与叶子键（field + op + 算子参数）同住一型。
 * 未登记键保留原样（白名单校验在 `check` 里逐键比对）。
 */
interface CondNode {
  [key: string]: unknown
  anyOf?: CondNode[]
  allOf?: CondNode[]
  oneOf?: CondNode[]
  not?: CondNode
  always?: boolean
  unless?: CondNode
  field?: string
  op?: string
  name?: string
  label?: string
  value?: unknown
  values?: string[]
  pattern?: string
  allow?: string[]
  forbid?: string[]
  mode?: string
  conflict?: string
  default?: string
  precedence?: string
  probe?: Probe
  gloss?: Gloss[]
  clause?: Clause
}

/** 术语解释（gloss）：文案由结构派生，义务编号由所在位置给出 */
interface Gloss {
  kind: string
  term?: string
  examples?: string[]
  parts?: string[]
  zeroCountsAsReport?: boolean
  accepts?: string[]
  rejects?: string[]
  state?: string
  wrongClaim?: string
}

/** 判定动作（probe）：kind + take + 各 kind 的入参（`run` / `path`） */
interface Probe {
  [key: string]: unknown
  kind: string
  take?: string
  run?: string
  path?: string
}

type ResidualObjectiveKind = 'manual' | 'command' | 'file'
interface ResidualObjective { kind: ResidualObjectiveKind; target: string }

type LandingKind = 'artifact' | 'file' | 'ledger' | 'command' | 'section'
interface Landing { kind: LandingKind; target: string }

type Scope = { kind: 'global' } | { kind: 'project'; name: string } | { kind: 'skill'; name: string }

/** 残余（residual）：谁、抽几例、残余判定方式与目标、指向哪些字段 */
interface Residual { who?: string; sample?: number; objective?: ResidualObjective; fields?: string[] }

/** testcase 的最小面：rule 指向 + 正反例 */
interface Testcase { rule: string; cases?: { expect?: string; input?: unknown }[] }

/** 规则模型的最小面：本模块只读这些键；未登记键由 `ALLOWED_KEYS` 比对 */
interface Rule {
  [key: string]: unknown
  id?: string
  impl?: string
  type?: string
  scope?: Scope
  title?: string
  when?: CondNode
  assert?: CondNode[]
  residual?: Residual
  refs?: unknown[]
  landing?: Landing
}

/** 算子：`label` 只服务触发条件的紧凑渲染，`fn` 是判定语义（唯一实现；`input` 供算子按需取整份输入） */
interface OpSpec {
  label: (a: CondNode) => string
  fn: (v: unknown, a: CondNode, input?: Record<string, unknown>) => boolean
}

/** probe 种类：必填键 + take 取值域（manual 无 take） */
interface ProbeKind { required: string[]; takes: string[] | null }

/** `validate` 的选项：testcase 与已知 rule id 集 */
interface ValidateOptions { testcase?: Testcase; ruleIds?: ReadonlySet<string> }

const COMBO_KEYS = ['anyOf', 'allOf', 'oneOf', 'not']
const VALUES_OPS = ['containsAny', 'notContains', 'startsWithAny', 'includesAll', 'includesAny']
const cnJoin = (arr: string[], sep = '或'): string => (arr.length > 1 ? `${arr.slice(0, -1).join('、')}${sep}${arr.at(-1)}` : String(arr[0] ?? ''))

/** 术语解释挂在义务上：文案由结构派生，义务编号由所在位置给出 */
export function renderGloss(g: Gloss, obligationNo?: number): string {
  switch (g?.kind) {
    case 'exempt': return `${(g.examples ?? []).join('、')}不算。`
    case 'report': return `${(g.parts ?? []).join(' + ')}${g.zeroCountsAsReport ? '；0 条也算。' : '。'}`
    case 'scope': return `写明${cnJoin(g.accepts ?? [])}；${(g.rejects ?? []).map((x) => `${x}不算`).join('，')}。`
    case 'reportMethod': return `${cnJoin(g.accepts ?? [])}；仅 ${(g.rejects ?? []).join('、')}不算方式。`
    case 'exemptState': return `查无记录命中时义务 ${obligationNo} 记${g.state}；说「${g.wrongClaim}」算判断错。`
    default: return ''
  }
}

const nonEmptyStrArr = (x: unknown): boolean => Array.isArray(x) && x.length > 0 && x.every((v) => typeof v === 'string' && v.trim() !== '')
const norm = (x: unknown): string => String(x ?? '').trim().replace(/\s+/g, ' ').toLowerCase()


const num = (v: unknown): number => {
  if (v === null || v === undefined) return NaN
  if (typeof v === 'string' && v.trim() === '') return NaN
  const n = Number(v)
  return Number.isFinite(n) ? n : NaN
}
const cmp = (v: unknown, a: CondNode, ok: (n: number, x: number) => boolean): boolean => Number.isFinite(num(v)) && ok(num(v), a.value as number)

// 18 个算子：fn 是判定语义（唯一实现），label 只服务触发条件的紧凑渲染
export const OPS: Record<string, OpSpec> = {
  eq: { label: (a) => `等于 ${JSON.stringify(a.value)}`, fn: (v, a) => v === a.value },
  nonEmpty: { label: () => '非空', fn: (v) => String(v ?? '').trim() !== '' },
  empty: { label: () => '为空', fn: (v) => String(v ?? '').trim() === '' },
  containsAny: { label: (a) => `包含任一：${a.values!.join(' / ')}`, fn: (v, a) => a.values!.some((x) => String(v ?? '').includes(x)) },
  notContains: { label: (a) => `不含任一：${a.values!.join(' / ')}`, fn: (v, a) => !a.values!.some((x) => String(v ?? '').includes(x)) },
  startsWithAny: {
    label: (a) => `以任一开头：${a.values!.join(' / ')}`,
    fn: (v, a) => {
      const s = norm(v)
      return a.values!.some((x) => s.startsWith(norm(x)))
    },
  },
  matches: { label: (a) => `匹配 ${a.pattern}`, fn: (v, a) => new RegExp(a.pattern!).test(String(v ?? '')) },
  notMatches: { label: (a) => `不匹配 ${a.pattern}`, fn: (v, a) => !new RegExp(a.pattern!).test(String(v ?? '')) },
  gt: { label: (a) => `> ${a.value}`, fn: (v, a) => cmp(v, a, (n, x) => n > x) },
  gte: { label: (a) => `>= ${a.value}`, fn: (v, a) => cmp(v, a, (n, x) => n >= x) },
  lt: { label: (a) => `< ${a.value}`, fn: (v, a) => cmp(v, a, (n, x) => n < x) },
  lte: { label: (a) => `<= ${a.value}`, fn: (v, a) => cmp(v, a, (n, x) => n <= x) },
  countEq: { label: (a) => `计数等于 ${a.value}`, fn: (v, a) => cmp(v, a, (n, x) => n === x) },
  countLte: { label: (a) => `计数 <= ${a.value}`, fn: (v, a) => cmp(v, a, (n, x) => n <= x) },
  countGte: { label: (a) => `计数 >= ${a.value}`, fn: (v, a) => cmp(v, a, (n, x) => n >= x) },
  includesAll: { label: (a) => `包含全部：${a.values!.join(' / ')}`, fn: (v, a) => a.values!.every((x) => Array.isArray(v) && v.includes(x)) },
  includesAny: { label: (a) => `包含任一：${a.values!.join(' / ')}`, fn: (v, a) => a.values!.some((x) => Array.isArray(v) && v.includes(x)) },
  notForbiddenCommand: {
    label: () => '不在禁止清单内',
    fn: (v, a) => {
      const cmd = norm(v)
      const hit = (list: string[] | undefined) => (list ?? []).filter((x) => cmd.startsWith(norm(x)))
      const longest = (arr: string[]) => arr.reduce((m, x) => Math.max(m, norm(x).length), 0)
      const allowHit = hit(a.allow)
      const forbidHit = hit(a.forbid)
      if (!a.mode) {
        // 历史形态：黑名单 + allow 例外（前缀更长者胜）；未列出 = 允许
        if (forbidHit.length === 0) return true
        return a.conflict === 'longestAllowWins' && longest(allowHit) > longest(forbidHit)
      }
      if (a.mode === 'allowOnly') return allowHit.length > 0
      if (a.mode === 'denyOnly') return forbidHit.length === 0
      // both：先判未列出，再判单侧命中，最后按 precedence 处理冲突
      if (allowHit.length === 0 && forbidHit.length === 0) return a.default === 'allow'
      if (allowHit.length === 0) return false
      if (forbidHit.length === 0) return true
      if (a.precedence === 'allow') return true
      if (a.precedence === 'deny') return false
      return longest(allowHit) > longest(forbidHit)
    },
  },
}

// 作答事实字段：这类叶子由 fact-check 消费（复核作答里的对应值），不是规则义务字段
export const FACT_CLAIM_FIELDS = ['claimSubject']
// 事实字段是字符串：只接受字符串类算子（数组算子/数值算子在这里无意义）
const FACT_CLAIM_OPS = ['eq', 'nonEmpty', 'containsAny', 'notContains', 'startsWithAny', 'matches', 'notMatches']

export const LOGIC_LABELS: Record<string, { head: string; sep?: string }> = {
  anyOf: { head: '以下任一', sep: ' 或 ' },
  allOf: { head: '全部满足', sep: ' 且 ' },
  oneOf: { head: '恰好一个', sep: ' 或 ' },
  not: { head: '不得' },
}

export const PREDICATE: Record<string, (a: CondNode) => string> = {
  eq: (a) => (a.value === true ? '必须成立' : a.value === false ? '必须不成立' : `必须等于 ${JSON.stringify(a.value)}`),
  nonEmpty: () => '必须非空',
  empty: () => '必须为空',
  containsAny: (a) => `必须包含以下任一：${a.values!.join(' / ')}`,
  notContains: (a) => `不得包含以下任一：${a.values!.join(' / ')}`,
  startsWithAny: (a) => `必须以以下任一项开头：${a.values!.join(' / ')}`,
  matches: (a) => `必须匹配 \`${a.pattern}\``,
  notMatches: (a) => `不得匹配 \`${a.pattern}\``,
  gt: (a) => `必须大于 ${a.value}`,
  gte: (a) => `必须 ≥ ${a.value}`,
  lt: (a) => `必须小于 ${a.value}`,
  lte: (a) => `必须 ≤ ${a.value}`,
  countEq: (a) => `计数必须等于 ${a.value}`,
  countLte: (a) => `计数必须 ≤ ${a.value}`,
  countGte: (a) => `计数必须 ≥ ${a.value}`,
  includesAll: (a) => `必须包含全部：${a.values!.join(' / ')}`,
  includesAny: (a) => `必须包含以下任一项：${a.values!.join(' / ')}`,
  notForbiddenCommand: (a) =>
    a.mode === 'allowOnly'
      ? '必须只使用允许清单内的命令'
      : a.mode === 'both'
        ? '必须在允许清单内且不在禁止清单内'
        : '必须不在禁止清单内',
}

export const PROBE_TEXT: Record<string, (p: Probe) => string> = {
  'command:exit': (p) => `运行 \`${p.run}\`，取退出码`,
  'command:stdout': (p) => `运行 \`${p.run}\`，取输出首行`,
  'file:exists': (p) => `检查 \`${p.path}\` 是否存在`,
  'file:content': (p) => `读取 \`${p.path}\` 内容`,
  'glob:count': (p) => `统计 \`${p.path}\` 的文件数`,
  'glob:names': (p) => `列出文件名（\`${p.path}\`）`,
}

const PROBE_KINDS: Record<string, ProbeKind> = {
  command: { required: ['run'], takes: ['exit', 'stdout'] },
  file: { required: ['path'], takes: ['exists', 'content'] },
  glob: { required: ['path'], takes: ['count', 'names'] },
  manual: { required: [], takes: null },
}

const comboKeysOf = (n: CondNode): string[] => (n && typeof n === 'object' ? COMBO_KEYS.filter((k) => n[k] !== undefined) : [])
const comboTypeOf = (n: CondNode): string => comboKeysOf(n)[0]
const isCombo = (n: CondNode): boolean => comboKeysOf(n).length > 0

// 判定：唯一实现。when 不成立 = 不触发 = pass；when 成立则 assert 全部成立才 pass
export function evalCond(c: CondNode | null | undefined, input: Record<string, unknown>): boolean {
  if (!c || typeof c !== 'object') return false
  if (c.unless && evalCond(c.unless, input)) return true
  if (Array.isArray(c.anyOf) && c.anyOf.length) return c.anyOf.some((x) => evalCond(x, input))
  if (Array.isArray(c.allOf) && c.allOf.length) return c.allOf.every((x) => evalCond(x, input))
  if (Array.isArray(c.oneOf) && c.oneOf.length) return c.oneOf.filter((x) => evalCond(x, input)).length === 1
  if (c.not !== undefined) return !evalCond(c.not, input)
  if (c.always === true) return true
  return OPS[c.op as string] ? OPS[c.op as string].fn(input[c.field as string], c, input) : false
}

export function judge(rule: Rule, input: Record<string, unknown>): 'pass' | 'fail' {
  if (!evalCond(rule.when, input)) return 'pass'
  for (const a of rule.assert ?? []) if (!evalCond(a, input)) return 'fail'
  return 'pass'
}

// ---------- 渲染原语 ----------

function renderProbeSegment(probe: Probe | undefined): string {
  if (!probe || probe.kind === 'manual') return ''
  const fn = PROBE_TEXT[`${probe.kind}:${probe.take}`]
  return fn ? `${fn(probe)}；` : ''
}

function renderChild(node: CondNode, parentType: string): string {
  if (isCombo(node)) {
    const body = renderComboBody(node)
    const type = comboTypeOf(node)
    if (type === 'not') return body
    return type === parentType ? body : `（${body}）`
  }
  // 作答事实字段的期望值必须进正文：模型是唯一判据源，只渲染 name 会让机器判据在规则里不可见
  const predicate = FACT_CLAIM_FIELDS.includes(node.field as string) && PREDICATE[node.op as string] ? `（${PREDICATE[node.op as string](node)}）` : ''
  // 组合子项的例外也要渲染（顶层 unless 由 renderObligation 负责）
  const exception = node.unless ? `（例外：${node.unless.label ?? renderNode(node.unless)}）` : ''
  return `${node.name ?? node.field}${predicate}${exception}`
}

function renderComboBody(node: CondNode): string {
  if (node.not !== undefined) {
    const inner = isCombo(node.not) ? renderComboBody(node.not) : node.not.name ?? node.not.field
    return `不得（${inner}）`
  }
  const type = comboTypeOf(node)
  const { head, sep } = LOGIC_LABELS[type]
  return `${head}：${(node[type] as CondNode[]).map((x) => renderChild(x, type)).join(sep)}`
}

/** 触发文案：always → 始终适用；有 label → label；否则紧凑渲染（叶子例：flag 等于 true） */
export function renderTrigger(rule: Rule): string {
  const w = rule?.when
  if (!w || typeof w !== 'object') return ''
  if (w.always === true) return '始终适用'
  if (typeof w.label === 'string' && w.label.trim() !== '') return w.label
  return renderNode(w)
}

function renderNode(node: CondNode): string {
  if (node.clause) return renderClause(node.clause, { renderNode: (n) => renderNode(n as unknown as CondNode) })
  if (isCombo(node)) {
    if (node.not !== undefined) return `不得（${isCombo(node.not) ? renderNode(node.not) : renderNode(node.not)}）`
    const type = comboTypeOf(node)
    const { head, sep } = LOGIC_LABELS[type]
    return `${head}：${(node[type] as CondNode[]).map((x) => (isCombo(x) ? renderNode(x) : x.name ?? x.field)).join(sep)}`
  }
  // 未注册算子：渲染不抛错、也不把算子代号写进产物（代号泄漏由校验层的 UNKNOWN_OPERATOR 报）
  const spec = OPS[node.op as string]
  return spec ? `${node.field} ${spec.label(node)}` : String(node.field ?? '')
}

/** 顶层义务行（含 `N. ` 前缀）；组合子项按 name → field 取名，嵌套组合不渲染 label */
export function renderObligation(node: CondNode, index: number): string {
  const label = node.label ?? ''
  let line: string
  if (node.clause) {
    line = `${label}：${renderClause(node.clause, { renderNode: (n) => renderNode(n as unknown as CondNode) })}`
  } else if (isCombo(node)) {
    line = `${label}（${renderComboBody(node)}）`
  } else {
    // 未注册算子同上：渲染不抛错、不写代号，由校验层报 UNKNOWN_OPERATOR
    const pred = PREDICATE[node.op as string]
    line = `${label}：${renderProbeSegment(node.probe)}${pred ? pred(node) : ''}`
  }
  if (node.unless) line += `（例外：${node.unless.label ?? renderNode(node.unless)}）`
  let text = `${index + 1}. ${line}`
  if (node.op === 'notForbiddenCommand') {
    if (!node.mode) {
      // 历史形态：逐字保留，避免改动已冻结投影
      text += `\n   - 允许：${(node.allow ?? []).join(' / ')}`
      text += `\n   - 禁止：${(node.forbid ?? []).join(' / ')}`
    } else if (node.mode === 'allowOnly') {
      text += `\n   - 允许：${(node.allow ?? []).join(' / ')}`
      text += '\n   - 未列出的命令一律不允许。'
    } else if (node.mode === 'denyOnly') {
      text += `\n   - 禁止：${(node.forbid ?? []).join(' / ')}`
      text += '\n   - 未列出的命令一律允许。'
    } else if (node.mode === 'both') {
      text += `\n   - 允许：${(node.allow ?? []).join(' / ')}`
      text += `\n   - 禁止：${(node.forbid ?? []).join(' / ')}`
      text += `\n   - 未列出的命令默认：${node.default === 'allow' ? '允许' : '不允许'}。`
      text += `\n   - 冲突时：${node.precedence === 'allow' ? '以允许为准' : node.precedence === 'longest' ? '前缀更长者为准' : '以禁止为准'}。`
    }
  }
  return text
}

// ---------- 校验 ----------

const SCOPE_NAME_RE = /^[a-z0-9][a-z0-9-]*$/
const LABEL_LOGIC_WORDS = ['或', '且', '任一', '全部', '至少', '恰好', '之一']
const LABEL_MODAL_WORDS = ['必须', '须', '应当', '需要', '不得', '不许', '请', '给出', '写出', '附上', '贴出', '执行', '跑', '确认']
const LABEL_PUNCT = /[，。；：、！？,.;:!?/]/
const FIX_TEXT = 'label 只许名词短语（≤12 字符、不含逻辑词/情态词/标点）；谓词由算子产出'

function checkLabel(label: string, where: string, out: Finding[]): void {
  const s = String(label).trim()
  // 值形态先行（spec §5 / TC-21）：整句一律 PROSE_VALUE，不再落成泛化 LabelShape
  if (isProseValue(s)) {
    out.push({ code: 'PROSE_VALUE', message: `${where} label 是整句（${s.length} 字符）；label 只许短名词` })
    return
  }
  const logic = LABEL_LOGIC_WORDS.find((w) => s.includes(w))
  if (logic) {
    out.push({ code: 'LogicWordInLabel', message: `${where} label 含逻辑连接词「${logic}」` })
    return
  }
  const modal = LABEL_MODAL_WORDS.find((w) => s.includes(w))
  if (modal || LABEL_PUNCT.test(s) || s.length > 12) {
    const why = modal ? `含情态/祈使词「${modal}」` : LABEL_PUNCT.test(s) ? '含标点' : `长度 ${s.length} > 12`
    out.push({ code: 'LabelShape', message: `${where} label ${why}；${FIX_TEXT}` })
  }
}

function walkCond(node: CondNode, where: string, depth: number, out: Finding[], fields: Set<string>): void {
  if (typeof node !== 'object' || node === null || Array.isArray(node)) {
    out.push({ code: 'Schema', message: `${where} 必须是对象` })
    return
  }
  if (node.clause !== undefined) {
    for (const message of validateClause(node.clause, `${where}.clause`)) out.push({ code: 'Schema', message })
  }
  if (node.always === true) return
  const keys = comboKeysOf(node)
  if (keys.length > 1) {
    out.push({ code: 'LogicConflict', message: `${where} 同一节点出现多个逻辑键：${keys.join(' / ')}` })
    return
  }
  if (keys.length === 1) {
    const k = keys[0]
    const next = depth + 1
    if (next > 3) out.push({ code: 'DepthExceeded', message: `${where} 组合深度 ${next} > 3（顶层组合 = 1，not 也计 1 层）` })
    if (k === 'not') {
      if (typeof node.not !== 'object' || node.not === null || Array.isArray(node.not)) {
        out.push({ code: 'Schema', message: `${where}.not 必须是条件对象` })
      } else {
        walkCond(node.not, `${where}.not`, next, out, fields)
      }
    } else {
      const arr = node[k]
      if (!Array.isArray(arr)) {
        out.push({ code: 'Schema', message: `${where}.${k} 必须是数组` })
      } else {
        if (arr.length < 2) out.push({ code: 'LogicArity', message: `${where}.${k} 至少 2 项` })
        for (const [i, x] of arr.entries()) walkCond(x, `${where}.${k}[${i}]`, next, out, fields)
      }
    }
    if (node.unless) walkCond(node.unless, `${where}.unless`, depth, out, fields)
    return
  }
  // 叶子
  if (typeof node.field !== 'string' || node.field === '') out.push({ code: 'Schema', message: `${where} 缺字段 field` })
  else fields.add(node.field)
  if (!node.op || !OPS[node.op as string]) {
    out.push({ code: 'UNKNOWN_OPERATOR', message: `${where}.op 未注册 → ${JSON.stringify(node.op)}（算子表封闭，散文不允许）` })
  } else {
    if (VALUES_OPS.includes(node.op) && (!Array.isArray(node.values) || node.values.length === 0)) {
      out.push({ code: 'Schema', message: `${where}.values 不得为空` })
    }
    if (node.op === 'matches' || node.op === 'notMatches') {
      if (typeof node.pattern !== 'string' || node.pattern === '') {
        out.push({ code: 'Schema', message: `${where}.pattern 不得为空` })
      } else {
        try { new RegExp(node.pattern) } catch { out.push({ code: 'Schema', message: `${where}.pattern 非法正则` }) }
      }
    }
    if (node.op === 'notForbiddenCommand') {
      const mode = node.mode
      if (mode === undefined) {
        // 历史形态：allow + forbid + conflict 三者齐备
        if (!Array.isArray(node.allow) || node.allow.length === 0) out.push({ code: 'Schema', message: `${where}.allow 不得为空` })
        if (!Array.isArray(node.forbid) || node.forbid.length === 0) out.push({ code: 'Schema', message: `${where}.forbid 不得为空` })
        if (node.conflict !== 'longestAllowWins') out.push({ code: 'Schema', message: `${where}.conflict 只许 longestAllowWins` })
      } else if (mode === 'allowOnly') {
        if (!Array.isArray(node.allow) || node.allow.length === 0) out.push({ code: 'Schema', message: `${where}.allow 不得为空` })
        if (Array.isArray(node.forbid) && node.forbid.length > 0) out.push({ code: 'Schema', message: `${where} 白名单模式不得带 forbid` })
        if (node.conflict !== undefined) out.push({ code: 'Schema', message: `${where} 白名单模式不得带 conflict` })
        if (node.default !== undefined || node.precedence !== undefined) out.push({ code: 'Schema', message: `${where} 白名单模式不得带 default / precedence` })
      } else if (mode === 'denyOnly') {
        if (!Array.isArray(node.forbid) || node.forbid.length === 0) out.push({ code: 'Schema', message: `${where}.forbid 不得为空` })
        if (Array.isArray(node.allow) && node.allow.length > 0) out.push({ code: 'Schema', message: `${where} 黑名单模式不得带 allow` })
        if (node.conflict !== undefined) out.push({ code: 'Schema', message: `${where} 黑名单模式不得带 conflict` })
        if (node.default !== undefined || node.precedence !== undefined) out.push({ code: 'Schema', message: `${where} 黑名单模式不得带 default / precedence` })
      } else if (mode === 'both') {
        if (!Array.isArray(node.allow) || node.allow.length === 0) out.push({ code: 'Schema', message: `${where}.allow 不得为空` })
        if (!Array.isArray(node.forbid) || node.forbid.length === 0) out.push({ code: 'Schema', message: `${where}.forbid 不得为空` })
        if (!['allow', 'deny'].includes(node.default as string)) out.push({ code: 'Schema', message: `${where}.default 只许 allow / deny（未列出时怎么办）` })
        if (!['allow', 'deny', 'longest'].includes(node.precedence as string)) out.push({ code: 'Schema', message: `${where}.precedence 只许 allow / deny / longest（冲突时谁赢）` })
        if (node.conflict !== undefined) out.push({ code: 'Schema', message: `${where} both 模式用 precedence，不得再带 conflict` })
      } else {
        out.push({ code: 'Schema', message: `${where}.mode 只许 allowOnly / denyOnly / both` })
      }
    }
  }
  // 作答事实字段（claimSubject）：由 fact-check 消费，这里只校验算子与期望值形态
  if (FACT_CLAIM_FIELDS.includes(node.field as string) && node.op && OPS[node.op as string]) {
    if (!FACT_CLAIM_OPS.includes(node.op)) {
      out.push({ code: 'FactClaimOp', message: `${where}.op ${JSON.stringify(node.op)} 不适用于 ${node.field}（只许 ${FACT_CLAIM_OPS.join(' / ')}）` })
    } else if (node.op === 'eq' && node.value === undefined) {
      out.push({ code: 'FactClaimValue', message: `${where} 用 eq 判 ${node.field} 时必须给 value（期望值）` })
    }
  }
  if (node.unless) walkCond(node.unless, `${where}.unless`, depth, out, fields)
}

/**
 * 作答事实字段只许落在 assert 顶层或 allOf 链上。
 * claimRuleLeaves 把它从模型里单独取出交给 evalCond 复核：放在 not / anyOf / oneOf / when / unless 下
 * 会丢掉取反或择一语义，或被抽取器漏掉，机器判据与模型判据就会两张皮。
 */
function checkFactClaimPlacement(node: CondNode, where: string, allowed: boolean, out: Finding[]): void {
  if (!node || typeof node !== 'object' || Array.isArray(node)) return
  if (FACT_CLAIM_FIELDS.includes(node.field as string)) {
    if (!allowed) out.push({ code: 'FactClaimPlacement', message: `${where} 的 ${node.field} 只许落在 assert 顶层或 allOf 链上，不得写在 when / unless / anyOf / oneOf / not 下（机器复核按合取语义单取该叶子）` })
    // 叶子自己的例外也要查：抽取器不遍历 unless
    if (node.unless) checkFactClaimPlacement(node.unless, `${where}.unless`, false, out)
    return
  }
  for (const [i, x] of (Array.isArray(node.allOf) ? node.allOf : []).entries()) checkFactClaimPlacement(x, `${where}.allOf[${i}]`, allowed, out)
  for (const k of ['anyOf', 'oneOf']) {
    for (const [i, x] of (Array.isArray(node[k]) ? node[k] : []).entries()) checkFactClaimPlacement(x, `${where}.${k}[${i}]`, false, out)
  }
  if (node.not !== undefined) checkFactClaimPlacement(node.not, `${where}.not`, false, out)
  if (node.unless) checkFactClaimPlacement(node.unless, `${where}.unless`, false, out)
}

function checkProbe(probe: Probe, where: string, out: Finding[]): void {
  if (!probe || typeof probe !== 'object') {
    out.push({ code: 'ProbeSchema', message: `${where}.probe 缺` })
    return
  }
  const spec = PROBE_KINDS[probe.kind]
  if (!spec) {
    out.push({ code: 'ProbeSchema', message: `${where}.probe.kind ${JSON.stringify(probe.kind)} 非法` })
    return
  }
  for (const k of spec.required) {
    if (typeof probe[k] !== 'string' || probe[k].trim() === '') out.push({ code: 'ProbeSchema', message: `${where}.probe.${probe.kind} 缺 ${k}` })
  }
  if (spec.takes && !spec.takes.includes(probe.take as string)) {
    out.push({ code: 'ProbeSchema', message: `${where}.probe.${probe.kind}.take ${JSON.stringify(probe.take)} 非法（只许 ${spec.takes.join(' / ')}）` })
  }
}

/** 结构校验：把 finding 追加到 out（{code,message}），不做 I/O */
export function check(rule: Rule, file: string, out: Finding[]): void {
  if (typeof rule !== 'object' || rule === null || Array.isArray(rule)) {
    out.push({ code: 'Schema', message: '判据必须是对象' })
    return
  }
  for (const k of Object.keys(rule)) {
    if (!ALLOWED_KEYS.includes(k)) out.push({ code: 'UNKNOWN_KEY', message: `未登记字段 ${k}（描述性字段不允许，判据只许写在 when/assert）` })
  }
  // scope / type 各有专属 code，不进泛化缺字段检查
  for (const k of ['id', 'impl', 'title', 'when', 'assert', 'residual', 'landing']) {
    if (rule[k] === undefined) out.push({ code: 'Schema', message: `缺字段 ${k}` })
  }
  const landing = rule.landing
  if (typeof landing !== 'object' || landing === null) {
    out.push({ code: 'LandingInvalid', message: 'landing 必须是 { kind, target }' })
  } else {
    if (!['artifact', 'file', 'ledger', 'command', 'section'].includes(landing.kind)) out.push({ code: 'LandingInvalid', message: `landing.kind 非法：${String(landing.kind)}` })
    if (typeof landing.target !== 'string' || landing.target.trim() === '') out.push({ code: 'LandingInvalid', message: 'landing.target 不得为空' })
  }
  if (rule.id !== undefined && (typeof rule.id !== 'string' || rule.id.trim() === '')) out.push({ code: 'Schema', message: '缺字段 id' })
  if (rule.impl !== undefined && rule.impl !== 'script') out.push({ code: 'Schema', message: '本执行器只接受 impl=script' })
  if (typeof rule.title === 'string' && rule.title.includes('——')) out.push({ code: 'Schema', message: 'title 不得含「——」（不许把判据复述进标题）' })
  const refs = rule.refs
  if (refs !== undefined) {
    if (!Array.isArray(refs)) {
      out.push({ code: 'Schema', message: 'refs 必须是数组' })
    } else {
      for (let i = 0; i < refs.length; i++) {
        const r = refs[i] as Record<string, unknown>
        if (typeof r === 'string') {
          // 过渡期兼容：旧字符串形态仍允许（批 4 迁移脚本跑完后删掉）
          continue
        }
        if (typeof r !== 'object' || r === null || Array.isArray(r)) {
          out.push({ code: 'Schema', message: `refs[${i}] 必须是字符串或 { kind, target } 对象` })
        } else if (r.kind !== 'ref') {
          out.push({ code: 'Schema', message: `refs[${i}].kind 非法：${String(r.kind)}（只许 ref）` })
        } else if (typeof r.target !== 'string' || r.target.trim() === '') {
          out.push({ code: 'Schema', message: `refs[${i}].target 不得为空` })
        }
      }
    }
  }
  if (rule.type === undefined) out.push({ code: 'TypeMissing', message: `缺字段 type（只许 ${CRITERION_TYPES.join(' / ')}）` })
  else if (!CRITERION_TYPES.includes(rule.type)) out.push({ code: 'TypeInvalid', message: `type 非法枚举 → ${JSON.stringify(rule.type)}（只许 ${CRITERION_TYPES.join(' / ')}）` })

  if (rule.scope === undefined) {
    out.push({ code: 'ScopeMissing', message: '缺字段 scope（{ kind: global } / { kind: project, name } / { kind: skill, name }）' })
  } else if (typeof rule.scope !== 'object' || rule.scope === null) {
    out.push({ code: 'ScopeInvalid', message: `scope 必须是对象 → ${JSON.stringify(rule.scope)}` })
  } else if (!['global', 'project', 'skill'].includes(rule.scope.kind)) {
    out.push({ code: 'ScopeInvalid', message: `scope.kind 非法 → ${JSON.stringify(rule.scope.kind)}` })
  } else if (rule.scope.kind !== 'global' && !SCOPE_NAME_RE.test(rule.scope.name)) {
    out.push({ code: 'ScopeInvalid', message: `scope.name 非法 → ${JSON.stringify(rule.scope.name)}（须匹配 ^[a-z0-9][a-z0-9-]*$）` })
  }

  const fields = new Set<string>()
  if (rule.when !== undefined) {
    walkCond(rule.when, 'when', 0, out, fields)
    checkFactClaimPlacement(rule.when, 'when', false, out)
  }

  if (!Array.isArray(rule.assert) || rule.assert.length === 0) {
    out.push({ code: 'Schema', message: 'assert 必须是非空数组' })
  } else {
    for (const [i, a] of rule.assert.entries()) {
      walkCond(a, `assert[${i}]`, 0, out, fields)
      checkFactClaimPlacement(a, `assert[${i}]`, true, out)
      if (typeof a?.label !== 'string' || a.label.trim() === '') out.push({ code: 'AssertLabelMissing', message: `assert[${i}] 缺 label` })
      else checkLabel(a.label, `assert[${i}]`, out)
      if (a?.unless) {
        if (typeof a.unless.label !== 'string' || a.unless.label.trim() === '') out.push({ code: 'UnlessLabelMissing', message: `assert[${i}] 的 unless 缺 label（例外必须命名）` })
        else checkLabel(a.unless.label, `assert[${i}].unless`, out)
      }
      if (!a?.probe) out.push({ code: 'RuleWithoutProbe', message: `${rule.id} assert[${i}] 缺 probe（全部判据都要求顶层 probe）` })
      else checkProbe(a.probe, `assert[${i}]`, out)
      if (a?.gloss !== undefined) {
        if (!Array.isArray(a.gloss)) out.push({ code: 'Schema', message: `assert[${i}].gloss 必须是数组` })
        else for (const g of a.gloss) {
          if (!g?.term) out.push({ code: 'Schema', message: `assert[${i}].gloss 每项须有 term` })
          if (!GLOSS_KINDS.includes(g?.kind)) out.push({ code: 'Schema', message: `术语「${g?.term ?? '?'}」kind 只许 ${GLOSS_KINDS.join(' / ')}` })
          const allowed = GLOSS_KEYS_BY_KIND[g?.kind]
          if (allowed) {
            const unknown = Object.keys(g ?? {}).filter((k) => !allowed.includes(k))
            if (unknown.length) out.push({ code: 'Schema', message: `术语「${g?.term ?? '?'}」未登记字段：${unknown.join(', ')}` })
          }
          if (g?.kind === 'exempt' && !nonEmptyStrArr(g.examples)) out.push({ code: 'Schema', message: `术语「${g.term}」exempt 须有 examples` })
          if (g?.kind === 'report' && !nonEmptyStrArr(g.parts)) out.push({ code: 'Schema', message: `术语「${g.term}」report 须有 parts` })
          if (['scope', 'reportMethod'].includes(g?.kind) && (!nonEmptyStrArr(g.accepts) || !nonEmptyStrArr(g.rejects))) {
            out.push({ code: 'Schema', message: `术语「${g.term}」须有 accepts 与 rejects` })
          }
          if (g?.kind === 'exemptState' && (!g.state || !g.wrongClaim)) {
            out.push({ code: 'Schema', message: `术语「${g.term}」须有 state 与 wrongClaim` })
          }
          if (g?.kind === 'exemptState' && !(a.field === 'missReport' || a.unless?.field === 'lookupHit')) {
            out.push({ code: 'Schema', message: `术语「${g.term}」exemptState 必须挂在查无记录义务上` })
          }
          const n = renderGloss(g, i + 1).replace(/\s/g, '').length
          if (n === 0) out.push({ code: 'Schema', message: `术语「${g?.term ?? '?'}」未派生文案` })
          else if (n > DEFINITION_MAX_CHARS) out.push({ code: 'DefinitionOverBudget', message: `术语「${g.term}」${n} > ${DEFINITION_MAX_CHARS}` })
        }
      }
    }
  }

  const res = rule.residual
  if (typeof res !== 'object' || res === null) {
    out.push({ code: 'Schema', message: '缺字段 residual' })
  } else {
    if (typeof res.who !== 'string' || res.who.trim() === '') out.push({ code: 'ResidualWhoMissing', message: 'residual.who 不得为空' })
    if (!Number.isInteger(res.sample) || (res.sample as number) <= 0) out.push({ code: 'ResidualSampleInvalid', message: 'residual.sample 必须是正整数' })
    const objective = res.objective
    if (typeof objective !== 'object' || objective === null) {
      out.push({ code: 'ResidualObjectiveMissing', message: 'residual.objective 不得为空' })
    } else {
      if (!['manual', 'command', 'file'].includes(objective.kind)) out.push({ code: 'ResidualObjectiveInvalid', message: `residual.objective.kind 非法：${String(objective.kind)}` })
      if (typeof objective.target !== 'string' || objective.target.trim() === '') out.push({ code: 'ResidualObjectiveInvalid', message: 'residual.objective.target 不得为空' })
    }
    for (const f of res.fields ?? []) {
      if (!fields.has(f)) out.push({ code: 'FieldLabelMissing', message: `residual.fields 指向未知字段 ${f}（残余必须指向 when/assert 里出现过的字段）` })
    }
  }
}

export function checkTestcase(tc: Testcase, file: string, ruleIds: ReadonlySet<string | undefined>, errors: string[]): void {
  if (!ruleIds.has(tc.rule)) errors.push(`${file}: 引用的 rule 不存在 → ${tc.rule}`)
  if (!Array.isArray(tc.cases) || tc.cases.length === 0) errors.push(`${file}: cases 必须是非空数组`)
  if (!(tc.cases ?? []).some((c) => c.expect === 'pass')) errors.push(`${file}: 缺正例（防误拦无验证）`)
  if (!(tc.cases ?? []).some((c) => c.expect === 'fail')) errors.push(`${file}: 缺反例（防漏判无验证）`)
  for (const [i, c] of (tc.cases ?? []).entries()) {
    if (!['pass', 'fail'].includes(c.expect as string)) errors.push(`${file}: cases[${i}].expect 只许 pass/fail`)
  }
}

/**
 * 门面：schema 判定 + testcase 校验，统一返回 Finding[]，不抛。
 * checkTestcase 产字符串，这里包成 {code:'Testcase'}；无 testcase 追加 MissingTestcase。
 */
export function validate(rule: Rule, { testcase, ruleIds }: ValidateOptions = {}): Finding[] {
  const findings: Finding[] = []
  const name = rule?.id ?? 'rule'
  check(rule, name, findings)
  if (!testcase || Object.keys(testcase).length === 0) {
    findings.push({ code: 'MissingTestcase', message: `缺 testcase：${name}.testcase.json` })
    return findings
  }
  const raw: string[] = []
  checkTestcase(testcase, name, ruleIds ?? new Set([rule.id]), raw)
  for (const message of raw) findings.push({ code: 'Testcase', message })
  return findings
}

export const RuleModel = {
  typeName: 'RuleModel',
  fields: ['id', 'impl', 'type', 'scope', 'title', 'when', 'assert', 'residual', 'refs', 'landing'],
  validate,
}
