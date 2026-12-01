// 算子注册表（spec §3 家族表 operator / §7.3 P1a）：rule 与 agent 两侧算子的唯一登记处。
// 只装「怎么算 / 怎么渲染」的纯函数；判定入口（`evalCond` / `judge` / 段渲染）从各领域模块调用。
// 新增算子必须在两侧表之一登记：未登记即红（rule 侧 `UNKNOWN_OPERATOR`，agent 侧 `KNOWN_OPS` 校验）。
//
// P1a（零输出变化）：两表保留原导出名与调用面，只增补 `kind` / `domain` / `form` / `context` / `args` / `judge`。
// · rule 侧：`fn` 仍是唯一判定实现，`judge` 与 `render` 分别与 `fn` / `label` 同引用（不复制函数体）。
// · agent 侧：条目是「带字段的渲染函数」——仍可直接 `AGENT_OPS[id](o, ctx)`（渲染入口零改动），
//   同时可读 `id` / `kind` / `args` / `judge` / `render` 等字段（门与冻结集用）。
import type { ArgSchema } from './args.ts'

export type OpKind = 'judge' | 'text'
export type OpDomain = 'scalar' | 'array' | 'record' | 'command'
export type OpContext = 'value' | 'record' | 'flow'
/** `kind:'text'` 的理由枚举（无 judge 时必须给，见 spec §8.3 判据 4） */
export type TextReason = 'no-input' | 'no-truth-source' | 'formatting-only'

/** rule 侧判定：`input` 供算子按需取整份输入 */
export type RuleJudge = (v: unknown, a: OpArg, input?: Record<string, unknown>) => boolean
/** agent 侧判定：`v` 是被测值，`a` 是观测点自身，`input` 是 positive 夹具的整份输入 */
export type AgentJudge = (v: unknown, a: Record<string, unknown>, input?: Record<string, unknown>) => boolean

// ── rule 侧：18 个判定算子 ──

/** 算子参数面：`op` 可读的这些键由各算子按需取用（未声明键保留原样） */
export interface OpArg {
  [key: string]: unknown
  field?: string
  op?: string
  value?: unknown
  values?: string[]
  pattern?: string
  allow?: string[]
  forbid?: string[]
  mode?: string
  conflict?: string
  default?: string
  precedence?: string
}

/** rule 算子：`label` 只服务触发条件的紧凑渲染，`fn` 是判定语义（唯一实现） */
export interface OpSpec {
  id: string
  kind: OpKind
  domain: OpDomain
  /** 句型 id：一个 form 只对应一个 render（spec §8.3 判据 7） */
  form: string
  context: OpContext
  args: ArgSchema
  label: (a: OpArg) => string
  fn: RuleJudge
  judge: RuleJudge
  render: (a: OpArg) => string
  textReason?: TextReason
}

const norm = (x: unknown): string => String(x ?? '').trim().replace(/\s+/g, ' ').toLowerCase()

const num = (v: unknown): number => {
  if (v === null || v === undefined) return NaN
  if (typeof v === 'string' && v.trim() === '') return NaN
  const n = Number(v)
  return Number.isFinite(n) ? n : NaN
}

const cmp = (v: unknown, a: OpArg, ok: (n: number, x: number) => boolean): boolean =>
  Number.isFinite(num(v)) && ok(num(v), a.value as number)

type RuleMeta = Pick<OpSpec, 'kind' | 'domain' | 'form' | 'context' | 'args'>
const ruleOp = (id: string, meta: RuleMeta, label: (a: OpArg) => string, fn: RuleJudge): OpSpec =>
  ({ id, ...meta, label, fn, judge: fn, render: label })

export const RULE_OPS: Record<string, OpSpec> = {
  eq: ruleOp('eq', { kind: 'judge', domain: 'scalar', form: 'eq', context: 'value', args: { value: { type: 'raw', required: true } } },
    (a) => `等于 ${JSON.stringify(a.value)}`, (v, a) => v === a.value),
  nonEmpty: ruleOp('nonEmpty', { kind: 'judge', domain: 'scalar', form: 'nonEmpty', context: 'value', args: {} },
    () => '非空', (v) => String(v ?? '').trim() !== ''),
  empty: ruleOp('empty', { kind: 'judge', domain: 'scalar', form: 'empty', context: 'value', args: {} },
    () => '为空', (v) => String(v ?? '').trim() === ''),
  containsAny: ruleOp('containsAny', {
    kind: 'judge', domain: 'array', form: 'containsAny', context: 'value',
    args: { values: { type: 'string[]', required: true } },
  }, (a) => `包含任一：${a.values!.join(' / ')}`, (v, a) => a.values!.some((x) => String(v ?? '').includes(x))),
  notContains: ruleOp('notContains', {
    kind: 'judge', domain: 'array', form: 'notContains', context: 'value',
    args: { values: { type: 'string[]', required: true } },
  }, (a) => `不含任一：${a.values!.join(' / ')}`, (v, a) => !a.values!.some((x) => String(v ?? '').includes(x))),
  startsWithAny: ruleOp('startsWithAny', {
    kind: 'judge', domain: 'array', form: 'startsWithAny', context: 'value',
    args: { values: { type: 'string[]', required: true } },
  }, (a) => `以任一开头：${a.values!.join(' / ')}`, (v, a) => {
    const s = norm(v)
    return a.values!.some((x) => s.startsWith(norm(x)))
  }),
  matches: ruleOp('matches', {
    kind: 'judge', domain: 'scalar', form: 'matches', context: 'value',
    args: { pattern: { type: 'string', required: true } },
  }, (a) => `匹配 ${a.pattern}`, (v, a) => new RegExp(a.pattern!).test(String(v ?? ''))),
  notMatches: ruleOp('notMatches', {
    kind: 'judge', domain: 'scalar', form: 'notMatches', context: 'value',
    args: { pattern: { type: 'string', required: true } },
  }, (a) => `不匹配 ${a.pattern}`, (v, a) => !new RegExp(a.pattern!).test(String(v ?? ''))),
  gt: ruleOp('gt', { kind: 'judge', domain: 'scalar', form: 'gt', context: 'value', args: { value: { type: 'number', required: true } } },
    (a) => `> ${a.value}`, (v, a) => cmp(v, a, (n, x) => n > x)),
  gte: ruleOp('gte', { kind: 'judge', domain: 'scalar', form: 'gte', context: 'value', args: { value: { type: 'number', required: true } } },
    (a) => `>= ${a.value}`, (v, a) => cmp(v, a, (n, x) => n >= x)),
  lt: ruleOp('lt', { kind: 'judge', domain: 'scalar', form: 'lt', context: 'value', args: { value: { type: 'number', required: true } } },
    (a) => `< ${a.value}`, (v, a) => cmp(v, a, (n, x) => n < x)),
  lte: ruleOp('lte', { kind: 'judge', domain: 'scalar', form: 'lte', context: 'value', args: { value: { type: 'number', required: true } } },
    (a) => `<= ${a.value}`, (v, a) => cmp(v, a, (n, x) => n <= x)),
  countEq: ruleOp('countEq', { kind: 'judge', domain: 'array', form: 'countEq', context: 'value', args: { value: { type: 'number', required: true } } },
    (a) => `计数等于 ${a.value}`, (v, a) => cmp(v, a, (n, x) => n === x)),
  countLte: ruleOp('countLte', { kind: 'judge', domain: 'array', form: 'countLte', context: 'value', args: { value: { type: 'number', required: true } } },
    (a) => `计数 <= ${a.value}`, (v, a) => cmp(v, a, (n, x) => n <= x)),
  countGte: ruleOp('countGte', { kind: 'judge', domain: 'array', form: 'countGte', context: 'value', args: { value: { type: 'number', required: true } } },
    (a) => `计数 >= ${a.value}`, (v, a) => cmp(v, a, (n, x) => n >= x)),
  includesAll: ruleOp('includesAll', {
    kind: 'judge', domain: 'array', form: 'includesAll', context: 'value',
    args: { values: { type: 'string[]', required: true } },
  }, (a) => `包含全部：${a.values!.join(' / ')}`, (v, a) => a.values!.every((x) => Array.isArray(v) && v.includes(x))),
  includesAny: ruleOp('includesAny', {
    kind: 'judge', domain: 'array', form: 'includesAny', context: 'value',
    args: { values: { type: 'string[]', required: true } },
  }, (a) => `包含任一：${a.values!.join(' / ')}`, (v, a) => a.values!.some((x) => Array.isArray(v) && v.includes(x))),
  notForbiddenCommand: ruleOp('notForbiddenCommand', {
    kind: 'judge', domain: 'command', form: 'notForbiddenCommand', context: 'value',
    args: {
      allow: { type: 'string[]' },
      forbid: { type: 'string[]' },
      mode: { type: 'enum', of: ['allowOnly', 'denyOnly', 'both'] },
      conflict: { type: 'string' },
      default: { type: 'string' },
      precedence: { type: 'string' },
    },
  }, () => '不在禁止清单内', (v, a) => {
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
  }),
}

// ── agent 侧：观测点渲染算子（判定见 Task 5 / spec §8.2 J1） ──

/** 观测点（observable / slot / guard）：`op` 决定读哪些参数；`op` + `ofRef` 由基础模型强制齐备 */
export interface Observable {
  [key: string]: unknown
  op: string
  ofRef: string
  field?: string
  left?: string
  right?: string
  value?: number | string
  by?: string
  byLabel?: string
  carries?: string
  hint?: string
  pattern?: string
  then?: Observable
}

/** 渲染上下文：把模板侧的字段名解析成中文 + 递归渲染（`whenEq` / `whenEmpty` 的嵌套观测点） */
export interface AgentOpCtx {
  /** 字段名 → 中文标签；字段不在形态里时回落到入参（可能与模板字符串拼出空值，保持旧行为） */
  fieldLabel: (rec: string, f?: string) => string | undefined
  recLabel: (id: string) => string
  renderObs: (o: Observable) => string
}

/** agent 算子：既是渲染函数（`AGENT_OPS[id](o, ctx)` 调用面不变），又带登记字段 */
export interface AgentOpSpec {
  (o: Observable, ctx: AgentOpCtx): string
  id: string
  kind: OpKind
  domain: OpDomain
  form: string
  context: OpContext
  args: ArgSchema
  judge?: AgentJudge
  render: (o: Observable, ctx: AgentOpCtx) => string
  textReason?: TextReason
}

// 中英混排空格：英文/数字/右括号结尾时补一个空格，中文直接连写
const cn = (a: string, b: string) => (/[A-Za-z0-9)]$/.test(a) ? a + ' ' + b : a + b)

const EMPTY = (v: unknown) => String(v ?? '').trim() === ''

const OF_REF: ArgSchema = { ofRef: { type: 'string', required: true } }
const withField = (extra: ArgSchema = {}): ArgSchema => ({ ...OF_REF, field: { type: 'string' }, ...extra })

/** `then` 里的嵌套观测点按同表递归求值 */
const evalNested = (then: unknown, input?: Record<string, unknown>): boolean => {
  const t = then as { op: string; args?: Record<string, unknown> }
  const a = t.args ?? {}
  const v = a.field ? (input?.[String(a.ofRef)] as Record<string, unknown>)?.[String(a.field)] : input?.[String(a.ofRef)]
  return AGENT_OPS[t.op].judge!(v, a, input)
}

type AgentMeta = Pick<AgentOpSpec, 'kind' | 'domain' | 'form' | 'context' | 'args'> & {
  judge: AgentJudge
  textReason?: TextReason
}
const agentOp = (id: string, meta: AgentMeta, render: (o: Observable, ctx: AgentOpCtx) => string): AgentOpSpec =>
  Object.assign(render, { id, render, ...meta }) as unknown as AgentOpSpec

export const AGENT_OPS: Record<string, AgentOpSpec> = {
  fieldNonEmpty: agentOp('fieldNonEmpty', {
    kind: 'judge', domain: 'record', form: 'fieldNonEmpty', context: 'record', args: withField(),
    judge: (v) => !EMPTY(v),
  }, (o, c) => `${c.fieldLabel(o.ofRef, o.field)}非空`),
  fieldEmpty: agentOp('fieldEmpty', {
    kind: 'judge', domain: 'record', form: 'fieldEmpty', context: 'record', args: withField(),
    judge: (v) => EMPTY(v),
  }, (o, c) => `${c.fieldLabel(o.ofRef, o.field)}为空`),
  fieldEnumIn: agentOp('fieldEnumIn', {
    kind: 'judge', domain: 'record', form: 'fieldEnumIn', context: 'record',
    args: withField({ of: { type: 'string[]', required: true } }),
    judge: (v, a) => {
      const of = (a.of ?? a.values) as string[]
      // 数组记录（如 `signature[*]`）的同一字段：逐项都必须在枚举内
      return (Array.isArray(v) ? v : [v]).every((x) => of.includes(String(x)))
    },
  }, (o, c) => `${c.fieldLabel(o.ofRef, o.field)}取值`),
  fieldsEq: agentOp('fieldsEq', {
    kind: 'judge', domain: 'record', form: 'fieldsEq', context: 'record',
    args: { ...OF_REF, left: { type: 'string', required: true }, right: { type: 'string', required: true } },
    judge: (_v, a, input) => {
      const rec = (input?.[String(a.ofRef)] ?? {}) as Record<string, unknown>
      return rec[String(a.left)] === rec[String(a.right)]
    },
  }, (o, c) => `${c.fieldLabel(o.ofRef, o.left)} = ${c.fieldLabel(o.ofRef, o.right)}`),
  eachCarries: agentOp('eachCarries', {
    kind: 'judge', domain: 'array', form: 'eachCarries', context: 'record',
    args: { ...OF_REF, carries: { type: 'string', required: true }, count: { type: 'number' } },
    judge: (v, a) => Array.isArray(v) && v.every((x) => !!x && String(a.carries) in (x as object)),
  }, (o, c) => cn(c.recLabel(o.ofRef), `各带${c.fieldLabel(o.ofRef, o.carries)}`)),
  allExist: agentOp('allExist', {
    kind: 'judge', domain: 'array', form: 'allExist', context: 'record', args: withField(),
    judge: (v, _a, input) => Array.isArray(v) && v.every((x) => String(x) in (input ?? {})),
  }, (o, c) => `${o.field ? c.fieldLabel(o.ofRef, o.field) : c.recLabel(o.ofRef)}全在`),
  coversAll: agentOp('coversAll', {
    kind: 'judge', domain: 'array', form: 'coversAll', context: 'record',
    args: withField({ required: { type: 'string[]', required: true } }),
    judge: (v, a) => (a.required as string[]).every((x) => (v as string[]).includes(x)),
  }, (o, c) => `${c.fieldLabel(o.ofRef, o.field)}覆盖必填`),
  setSubset: agentOp('setSubset', {
    kind: 'judge', domain: 'array', form: 'setSubset', context: 'record',
    args: withField({ allowed: { type: 'string[]', required: true } }),
    judge: (v, a) => (v as string[]).every((x) => ((a.allowed as string[]) ?? []).includes(x)),
  }, (o, c) => `${c.fieldLabel(o.ofRef, o.field)}全部在本轮清单`),
  lineExists: agentOp('lineExists', {
    kind: 'judge', domain: 'record', form: 'lineExists', context: 'record', args: withField(),
    judge: (v) => typeof v === 'string' && v.trim() !== '',
  }, (o, c) => (o.ofRef === 'allPass' ? '该行必须存在' : cn(c.recLabel(o.ofRef), '行存在'))),
  lineAbsent: agentOp('lineAbsent', {
    kind: 'judge', domain: 'record', form: 'lineAbsent', context: 'record', args: withField(),
    judge: (v) => !(typeof v === 'string' && v.trim() !== ''),
  }, (o, c) => cn(c.recLabel(o.ofRef), '无声明行')),
  quoteInLine: agentOp('quoteInLine', {
    kind: 'judge', domain: 'record', form: 'quoteInLine', context: 'record',
    args: withField({ path: { type: 'string' }, line: { type: 'string' }, quote: { type: 'string' } }),
    judge: (v) => {
      const o = (v ?? {}) as Record<string, unknown>
      return typeof o.quote === 'string' && o.quote.trim() !== '' && Number(o.line) > 0
    },
  }, (o, c) => cn(c.recLabel(o.ofRef), '摘句行号')),
  countGte: agentOp('countGte', {
    kind: 'judge', domain: 'array', form: 'countGte', context: 'record',
    args: { ...OF_REF, value: { type: 'number', required: true } },
    judge: (v, a) => Array.isArray(v) && v.length >= Number(a.value),
  }, (o, c) => cn(c.recLabel(o.ofRef), ` 计数 ≥ ${o.value}`)),
  distinctGte: agentOp('distinctGte', {
    kind: 'judge', domain: 'array', form: 'distinctGte', context: 'record',
    args: { ...OF_REF, value: { type: 'number', required: true }, by: { type: 'string', required: true }, byLabel: { type: 'string' } },
    judge: (v, a) => new Set((v as Record<string, unknown>[]).map((x) => x[String(a.by)])).size >= Number(a.value),
  }, (o, c) => cn(c.recLabel(o.ofRef), ` 来自 ≥ ${o.value} 个不同${o.byLabel || o.by}`)),
  whenEq: agentOp('whenEq', {
    kind: 'judge', domain: 'record', form: 'whenEq', context: 'flow',
    args: withField({ value: { type: 'raw' }, then: { type: 'args' } }),
    judge: (v, a, input) => String(v) === String(a.value) && (a.then === undefined || evalNested(a.then, input)),
  }, (o, c) => `${c.fieldLabel(o.ofRef, o.field)} = ${o.value} 时${o.then ? `，${c.renderObs(o.then)}` : ''}`),
  whenEmpty: agentOp('whenEmpty', {
    kind: 'judge', domain: 'record', form: 'whenEmpty', context: 'flow',
    args: { ...OF_REF, then: { type: 'args' } },
    judge: (v, a, input) => EMPTY(v) && (a.then === undefined || evalNested(a.then, input)),
  }, (o, c) => cn(c.recLabel(o.ofRef), `为空时，${o.then ? c.renderObs(o.then) : ''}`)),
  eachHas: agentOp('eachHas', {
    kind: 'judge', domain: 'array', form: 'eachHas', context: 'record',
    args: withField({ hint: { type: 'string' }, pattern: { type: 'string' } }),
    judge: (v, a) => {
      // 单项字段（如 `issueCardFull.suggestion`）与数组字段同一判据：每项都要命中
      const list = Array.isArray(v) ? v : [v]
      return list.every((x) => new RegExp(String(a.pattern ?? a.hint ?? '.')).test(String(x)))
    },
  }, (o, c) => `${c.fieldLabel(o.ofRef, o.field)}每项含 ${o.hint || o.pattern}`),
  fieldMissing: agentOp('fieldMissing', {
    kind: 'judge', domain: 'record', form: 'fieldMissing', context: 'record', args: withField(),
    judge: (v) => v === undefined || v === null,
  }, (o, c) => `${c.fieldLabel(o.ofRef, o.field)}缺项`),
  fieldNeq: agentOp('fieldNeq', {
    kind: 'judge', domain: 'record', form: 'fieldNeq', context: 'record',
    args: { ...OF_REF, left: { type: 'string', required: true }, right: { type: 'string', required: true } },
    judge: (_v, a, input) => {
      const rec = (input?.[String(a.ofRef)] ?? {}) as Record<string, unknown>
      return rec[String(a.left)] !== rec[String(a.right)]
    },
  }, (o, c) => `${c.fieldLabel(o.ofRef, o.left)} ≠ ${c.fieldLabel(o.ofRef, o.right)}`),
  fieldTrue: agentOp('fieldTrue', {
    kind: 'judge', domain: 'record', form: 'fieldTrue', context: 'record', args: withField(),
    judge: (v) => v === true,
  }, (o, c) => `${c.fieldLabel(o.ofRef, o.field)}为真`),
  fieldNotIn: agentOp('fieldNotIn', {
    kind: 'judge', domain: 'record', form: 'fieldNotIn', context: 'record',
    args: withField({ of: { type: 'string[]', required: true } }),
    judge: (v, a) => !(a.of as string[]).includes(String(v)),
  }, (o, c) => `${c.fieldLabel(o.ofRef, o.field)}取值越界`),
  textMatches: agentOp('textMatches', {
    kind: 'judge', domain: 'scalar', form: 'textMatches', context: 'record', args: withField({ pattern: { type: 'string' } }),
    judge: (v) => /通过|不通过|有条件通过/.test(String(v ?? '')),
  }, (o, c) => cn(c.recLabel(o.ofRef), ' 出现评审结论词')),
  refExists: agentOp('refExists', {
    kind: 'judge', domain: 'record', form: 'refExists', context: 'record', args: withField(),
    judge: (v) => typeof v === 'string' && v.trim() !== '',
  }, (o, c) => `${c.fieldLabel(o.ofRef, o.field)}存在`),
}

/** 算子 id 的联合类型（新增算子后自动收进来） */
export type RuleOpId = keyof typeof RULE_OPS
export type AgentOpId = keyof typeof AGENT_OPS
