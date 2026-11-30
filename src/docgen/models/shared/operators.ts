// 算子注册表（spec §3 家族表 operator）：rule 与 agent 两侧算子的唯一登记处。
// 只装「怎么算 / 怎么渲染」的纯函数；判定入口（`evalCond` / `judge` / 段渲染）从各领域模块调用。
// 新增算子必须在两侧表之一登记：未登记即红（rule 侧 `UNKNOWN_OPERATOR`，agent 侧 `KNOWN_OPS` 校验）。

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

/** 算子：`label` 只服务触发条件的紧凑渲染，`fn` 是判定语义（唯一实现；`input` 供算子按需取整份输入） */
export interface OpSpec {
  label: (a: OpArg) => string
  fn: (v: unknown, a: OpArg, input?: Record<string, unknown>) => boolean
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

export const RULE_OPS: Record<string, OpSpec> = {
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

// ── agent 侧：观测点渲染算子 ──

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

// 中英混排空格：英文/数字/右括号结尾时补一个空格，中文直接连写
const cn = (a: string, b: string) => (/[A-Za-z0-9)]$/.test(a) ? a + ' ' + b : a + b)

export const AGENT_OPS: Record<string, (o: Observable, ctx: AgentOpCtx) => string> = {
  fieldNonEmpty: (o, c) => `${c.fieldLabel(o.ofRef, o.field)}非空`,
  fieldEmpty: (o, c) => `${c.fieldLabel(o.ofRef, o.field)}为空`,
  fieldEnumIn: (o, c) => `${c.fieldLabel(o.ofRef, o.field)}取值`,
  fieldsEq: (o, c) => `${c.fieldLabel(o.ofRef, o.left)} = ${c.fieldLabel(o.ofRef, o.right)}`,
  eachCarries: (o, c) => cn(c.recLabel(o.ofRef), `各带${c.fieldLabel(o.ofRef, o.carries)}`),
  allExist: (o, c) => `${o.field ? c.fieldLabel(o.ofRef, o.field) : c.recLabel(o.ofRef)}全在`,
  coversAll: (o, c) => `${c.fieldLabel(o.ofRef, o.field)}覆盖必填`,
  setSubset: (o, c) => `${c.fieldLabel(o.ofRef, o.field)}全部在本轮清单`,
  lineExists: (o, c) => (o.ofRef === 'allPass' ? '该行必须存在' : cn(c.recLabel(o.ofRef), '行存在')),
  lineAbsent: (o, c) => cn(c.recLabel(o.ofRef), '无声明行'),
  quoteInLine: (o, c) => cn(c.recLabel(o.ofRef), '摘句行号'),
  countGte: (o, c) => cn(c.recLabel(o.ofRef), ` 计数 ≥ ${o.value}`),
  distinctGte: (o, c) => cn(c.recLabel(o.ofRef), ` 来自 ≥ ${o.value} 个不同${o.byLabel || o.by}`),
  whenEq: (o, c) => `${c.fieldLabel(o.ofRef, o.field)} = ${o.value} 时${o.then ? `，${c.renderObs(o.then)}` : ''}`,
  whenEmpty: (o, c) => cn(c.recLabel(o.ofRef), `为空时，${o.then ? c.renderObs(o.then) : ''}`),
  eachHas: (o, c) => `${c.fieldLabel(o.ofRef, o.field)}每项含 ${o.hint || o.pattern}`,
  fieldMissing: (o, c) => `${c.fieldLabel(o.ofRef, o.field)}缺项`,
  fieldNeq: (o, c) => `${c.fieldLabel(o.ofRef, o.left)} ≠ ${c.fieldLabel(o.ofRef, o.right)}`,
  fieldTrue: (o, c) => `${c.fieldLabel(o.ofRef, o.field)}为真`,
  fieldNotIn: (o, c) => `${c.fieldLabel(o.ofRef, o.field)}取值越界`,
  textMatches: (o, c) => cn(c.recLabel(o.ofRef), ' 出现评审结论词'),
  refExists: (o, c) => `${c.fieldLabel(o.ofRef, o.field)}存在`,
}

/** 算子 id 的联合类型（新增算子后自动收进来） */
export type RuleOpId = keyof typeof RULE_OPS
export type AgentOpId = keyof typeof AGENT_OPS
