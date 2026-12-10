// 算子注册表（spec §3 家族表 operator / §8.3 正交门）：rule 与 agent 两侧算子的唯一登记处。
// 只装「怎么算 / 怎么渲染」的纯函数；判定入口（`evalCond` / `judge` / 段渲染）从各领域模块调用。
// 新增算子必须进 `OPERATORS`：未登记即红（rule 侧 `UNKNOWN_OPERATOR`，agent 侧 `KNOWN_OPS` 校验）。
//
// P1a（零输出变化）：两表补 `kind` / `domain` / `form` / `context` / `args` / `judge`。
// P1b：合并为单表 `OPERATORS`（带 `family`），`RULE_OPS` / `AGENT_OPS` 改为同引用子集；
//     按 spec §8.4 删 `empty` / `notMatches` / rule 侧 `countGte` / `countLte`，其余重复声明 `equivalentTo`。
// · rule 侧：`fn` 仍是唯一判定实现，`judge` 与 `render` 分别与 `fn` / `label` 同引用（不复制函数体）。
// · agent 侧：条目是「带字段的渲染函数」——仍可直接 `AGENT_OPS[id](o, ctx)`（渲染入口零改动），
//   同时可读 `id` / `kind` / `args` / `judge` / `render` 等字段（门与冻结集用）。
// B0：语义类型面（`argsIn` / `out`）挂在本表条目上，由 `sem.ts` 单向读取（运行期不成环）。
import { createHash } from 'node:crypto'
import type { ArgSchema } from './args.ts'
import type { SemType } from './sem.ts'
import { verifyCases, type CaseTable } from './operator-cases.ts'

type OpKind = 'judge' | 'text'
type OpDomain = 'scalar' | 'array' | 'record' | 'command'

/**
 * 入参基类（spec §6.1 / PRD §3.1）：`judge` 实际收到的值必须落在这一族的形态里。
 * 细到标量内部（`gte('5')` 与 `gte('abc')` 只声明 `scalar` 拦不住）；不细到 int/float。
 * 记录数组（`ValueRecord[]`）是实测补充：`eachCarries` / `distinctGte` 收到的是记录数组。
 */
/** 标量原子（P5：值域不再用无类型兜底） */
type Scalar = string | number | boolean
type ScalarList = string[] | number[]
export type ValueBase = Scalar | ScalarList | ValueRecord | ValueRecord[]
/** 记录基类：值可以是标量 / 标量数组 / 嵌套记录（P5 具名递归，不再用无类型袋；`null` 是模型里的空值形态） */
export interface ValueRecord { [key: string]: Scalar | ScalarList | ValueRecord | ValueRecord[] | null | undefined }
/** 判定输入：record id → 记录（或记录数组）；单列命名以避免与值域袋混淆 */
export type InputSlot = ValueBase | ValueBase[]
export interface InputRecord { [key: string]: InputSlot | undefined }
/** `accepts` 的可声明形态（与 `ValueBase` 一一对应） */
export type AcceptForm = 'string' | 'number' | 'boolean' | 'string[]' | 'number[]' | 'record' | 'record[]'
/** 单条声明：单值，或并列（同一算子在调用点收到不同基类时用） */
type Accepts = AcceptForm | readonly AcceptForm[]
/**
 * `domain` → 允许的 `accepts`（桶级宽松，2026-12-03 按实测 v 类型裁决）：
 * `domain` 只做分类与分桶（PRD §3.1），`record` 域算子实际收到的是字段值，可以是任意 `ValueBase`。
 */
export const DOMAIN_TO_ACCEPTS: Readonly<Record<OpDomain, readonly AcceptForm[]>> = {
  scalar: ['string', 'number', 'boolean'],
  // array 域允许标量形态：`fieldEnumIn` / `eachHas` 等把单值按一元数组处理（`Array.isArray(v) ? v : [v]`）
  array: ['string[]', 'number[]', 'record[]', 'string', 'number', 'record'],
  record: ['string', 'number', 'boolean', 'string[]', 'number[]', 'record', 'record[]'],
  command: ['string'],
}
/** 归一成数组：未声明返回 `[]`（由门判「缺 accepts」） */
export const acceptsOf = (o: { accepts?: Accepts }): AcceptForm[] =>
  (o.accepts === undefined ? [] : Array.isArray(o.accepts) ? [...o.accepts] : [o.accepts as AcceptForm])

/**
 * 运行时入参不符（spec §6.1 / §8.1）：只装「校验点 + 字段」，
 * finding 码由两个校验点各记一处（TC-006：`INPUT_TYPE_MISMATCH` 的抛出/记录点恰 2 处）。
 */
export class InputTypeError extends Error {
  readonly point: string
  readonly field: string
  constructor(point: string, field: string, detail: string) {
    super(`${point}:${field} ${detail}`)
    this.name = 'InputTypeError'
    this.point = point
    this.field = field
  }
}

const VALUE_FORMS: readonly AcceptForm[] = ['string', 'number', 'boolean', 'string[]', 'number[]', 'record', 'record[]']
// 形参一律用 `ValueBase | null | undefined`（PRD §4.4「入口声明，不做无类型扩散」）：
// 校验点把 `input[field]` 断言成本族后传入，运行时按实际值判形态，不符即抛。
const isFiniteNumber = (v: ValueBase | null | undefined): boolean => typeof v === 'number' && Number.isFinite(v)
// 记录内的 `null` / `undefined` 是模型里的空值形态（见 `ValueRecord` 的声明），不参与形态判定：
// 否则「记录当成值」的算子（`fieldMissing` / `quoteInLine` 等）会把含空字段的合法记录误判成类型不符。
const isRecord = (v: ValueBase | null | undefined): boolean =>
  !!v && typeof v === 'object' && !Array.isArray(v) &&
  Object.values(v).every((x) => x === null || x === undefined || VALUE_FORMS.some((f) => matchesForm(x, f)))

/** 形态判定：细到标量内部、记录值递归；`undefined` / `null` / `NaN` / 混型数组一律不符（spec §8.3） */
function matchesForm(v: ValueBase | null | undefined, form: AcceptForm): boolean {
  if (form === 'string') return typeof v === 'string'
  if (form === 'number') return isFiniteNumber(v)
  if (form === 'boolean') return typeof v === 'boolean'
  if (form === 'string[]') return Array.isArray(v) && v.every((x) => typeof x === 'string')
  if (form === 'number[]') return Array.isArray(v) && v.every(isFiniteNumber)
  if (form === 'record') return isRecord(v)
  return Array.isArray(v) && v.every(isRecord)
}

/** 实得形态（只进 message，不进码） */
const formOf = (v: ValueBase | null | undefined): string => {
  if (v === null) return 'null'
  if (v === undefined) return 'undefined'
  if (typeof v === 'number') return Number.isFinite(v) ? 'number' : 'NaN'
  if (Array.isArray(v)) return `array(${v.length})`
  if (typeof v === 'object') return 'record'
  return typeof v
}

/**
 * `finding` 的 `<point>` 段：两个**稳定校验点标识**（`<模块>.<函数>`），
 * 用来区分 rule / agent 两处并列的校验点——不随代码行号漂移（原 `file:line` 口径 2026-12-03 退役）。
 */
export const GUARD_POINT_RULE = 'schema.evalCond'
export const GUARD_POINT_AGENT = 'walk.visit'

/**
 * 运行时守卫（spec §8.1）：声明与实际值不符即抛 `InputTypeError`。
 * 缺 `accepts` 不得放行（TC-007：删声明后运行时仍须红），归同一种失败。
 */
export function guardValue(v: ValueBase | null | undefined, accepts: Accepts | undefined, point: string, field: string): void {
  const forms = acceptsOf({ accepts })
  if (forms.length === 0) throw new InputTypeError(point, field, '缺 accepts 声明')
  if (!forms.some((f) => matchesForm(v, f))) throw new InputTypeError(point, field, `期望 ${forms.join(' / ')}，实得 ${formOf(v)}`)
}

type OpContext = 'value' | 'record' | 'flow'
/** 算子归属（spec §8.3 判据 1 的派生视图）：`both` = 两族共用同一实现（现只有 `eq`） */
type OpFamily = 'rule' | 'agent' | 'both'
/** 算子功能组（PRD Q5 五组）：取值 / 判定 / 组合 / 过程 / 呈现 */
type OpGroup = 'value' | 'judge' | 'compose' | 'process' | 'render'
/** 基础原语八类（PRD §3.2）：仅 `kind:'judge' && group==='judge'` 必填；`group==='compose'` 必须为空 */
type PrimitiveType = 'compare' | 'range' | 'set' | 'exist' | 'count' | 'enum' | 'order' | 'scope'
/** `kind:'text'` 的理由枚举（无 judge 时必须给，见 spec §8.3 判据 4；四值口径见本 spec §4.1） */
type TextReason = 'no-input' | 'no-truth-source' | 'noun-only' | 'logic-carrier'
/** 已声明的重复：指向保留的那一份 + 文档指针 + 冻结集 id（spec §8.3 判据 2） */
interface OpEquivalence { id: string; spec: string; cases: string }

/** 体系维度（spec §4.1）：每条登记项必带，扫描器由 `OPERATORS` 推导，不由人工写产物 */
interface OpSystemMeta {
  group: OpGroup
  /** 仅 `kind==='judge' && group==='judge'`；`group==='compose'` 显式置空 */
  primitive?: PrimitiveType
  /** 取值入口参数名（如 `of`）：只是登记信息，不再作为判定或豁免依据（P4 起改判 `accepts` 声明） */
  entry?: string
  /** 仅 text：承载物是名词还是逻辑 */
  carries?: 'noun' | 'logic'
  carriesWhat?: string
  /** 名词来源（仅 `carries==='noun'`） */
  nounSource?: string
  /** 逻辑承载者由哪些判定负责（仅 `carries==='logic'`，非空） */
  judgedBy?: string[]
  /** 陈述路径：该判定被说成话时所用的算子 id（门 5 用） */
  sayBy?: string
  /** 参数 > 3 时的拆分声明：子算子必须存在且自身参数 ≤ 3；`spec` 是指向文档节的指针 */
  jobSplit?: { spec: string; subOps: string[] }
  /** 入参基类声明（仅 L1 48 条必填；text / compose 不声明） */
  accepts?: Accepts
  /** 语义类型：参数位 → 期望类型（组合位才给；缺省 = 不判） */
  argsIn?: Record<string, SemType>
  /** 语义类型：本算子产出的类型（B0 白名单内必填） */
  out?: SemType
}


/**
 * 判定输入：值域基类 + 组合层的子真值数组（`walk` 对 `compose` 算子传 `kids.map(verdict)`，
 * 那一路没有模型值可给，故单独并入这一族；不进 `accepts` 的可声明形态）。
 */
type JudgeInput = ValueBase | boolean[]
/** rule 侧判定：`input` 供算子按需取整份输入 */
type RuleJudge = (v: JudgeInput, a: OpArg, input?: InputRecord) => boolean
/** agent 侧判定：`v` 是被测值，`a` 是观测点自身，`input` 是 positive 夹具的整份输入 */
type AgentJudge = (v: JudgeInput, a: OpArg, input?: InputRecord) => boolean

// ── rule 侧：判定算子（spec §8.4 删后 14 条） ──

/** 算子参数值：标量 / 标量数组 / 条件节点 / 观测点（P5：去无类型袋） */
export type OpArgValue = Scalar | ScalarList | OpArg | OpArg[] | Observable | Observable[] | undefined
/** 算子参数面：`op` 可读的这些键由各算子按需取用（未声明键保留原样） */
export interface OpArg {
  [key: string]: OpArgValue
  field?: string
  op?: string
  value?: OpArgValue
  values?: string[]
  pattern?: string
  allow?: string[]
  forbid?: string[]
  mode?: string
  conflict?: string
  default?: string
  precedence?: string
}

/** 组合种类（spec §4.5）：四个组合算子靠它声明「聚合语义」，`visit` 据此收 `kids` 并判 `JUDGE_MISSING` */
type ComposeKind = 'all' | 'any' | 'one' | 'not'

/** rule 算子：`label` 只服务触发条件的紧凑渲染，`fn` 是判定语义（唯一实现） */
export interface OpSpec extends OpSystemMeta {
  id: string
  kind: OpKind
  domain: OpDomain
  /** 句型 id：一个 form 只对应一个 render（spec §8.3 判据 7） */
  form: string
  context: OpContext
  args: ArgSchema
  family: OpFamily
  equivalentTo?: OpEquivalence
  compose?: ComposeKind
  label: (a: OpArg) => string
  fn: RuleJudge
  judge: RuleJudge
  render: (a: OpArg, ctx: RenderCtx) => string
  /** 否定文案（spec §4.5）：`not` 组合时由子算子给出；缺省 = 该算子不可否定 */
  renderNeg?: (a: OpArg, ctx: RenderCtx) => string
  textReason?: TextReason
}

const norm = (x: JudgeInput | null): string => String(x ?? '').trim().replace(/\s+/g, ' ').toLowerCase()

const num = (v: JudgeInput | null): number => {
  if (v === null || v === undefined) return NaN
  if (typeof v === 'string' && v.trim() === '') return NaN
  const n = Number(v)
  return Number.isFinite(n) ? n : NaN
}

const cmp = (v: JudgeInput | null, a: OpArg, ok: (n: number, x: number) => boolean): boolean =>
  Number.isFinite(num(v)) && ok(num(v), a.value as number)

type RuleMeta = Pick<OpSpec, 'kind' | 'domain' | 'form' | 'context' | 'args' | 'group' | 'primitive' | 'entry' | 'jobSplit' | 'accepts'>
  & { family?: OpFamily; equivalentTo?: OpEquivalence; renderNeg?: (a: OpArg, ctx: RenderCtx) => string }
const ruleOp = (id: string, meta: RuleMeta, label: (a: OpArg) => string, fn: RuleJudge): OpSpec =>
  ({ id, family: 'rule', ...meta, label, fn, judge: fn, render: label })

const RULE_TABLE: Record<string, OpSpec> = {
  // 两族共用同一实现（spec §8.4 行 4）：agent 侧若引用，登记为 `both`
  eq: ruleOp('eq', {
    kind: 'judge', domain: 'scalar', form: 'eq', context: 'value', family: 'both',
    group: 'judge', primitive: 'compare',
    args: { value: { type: 'literal', required: true } },
    renderNeg: (a) => `≠ ${JSON.stringify(a.value)}`,
  },
    (a) => `等于 ${JSON.stringify(a.value)}`, (v, a) => v === a.value),
  nonEmpty: ruleOp('nonEmpty', { kind: 'judge', domain: 'scalar', form: 'nonEmpty', context: 'value', args: {}, group: 'judge', primitive: 'exist' },
    () => '非空', (v) => String(v ?? '').trim() !== ''),
  containsAny: ruleOp('containsAny', {
    kind: 'judge', domain: 'array', form: 'containsAny', context: 'value',
    group: 'judge', primitive: 'set',
    args: { values: { type: 'string[]', required: true } },
  }, (a) => `包含任一：${a.values!.join(' / ')}`, (v, a) => a.values!.some((x) => String(v ?? '').includes(x))),
  notContains: ruleOp('notContains', {
    kind: 'judge', domain: 'array', form: 'notContains', context: 'value',
    group: 'judge', primitive: 'set',
    args: { values: { type: 'string[]', required: true } },
    // 否定语义应由组合层的 `not` 表达，agent 侧暂无 `not`（spec §8.4 行 2）
    equivalentTo: { id: 'containsAny', spec: 'docs/prd/20261209094559-operator-lego-foundation/index.md:§5.2', cases: 'notContains' },
  }, (a) => `不含任一：${a.values!.join(' / ')}`, (v, a) => !a.values!.some((x) => String(v ?? '').includes(x))),
  startsWithAny: ruleOp('startsWithAny', {
    kind: 'judge', domain: 'array', form: 'startsWithAny', context: 'value',
    group: 'judge', primitive: 'set',
    args: { values: { type: 'string[]', required: true } },
  }, (a) => `以任一开头：${a.values!.join(' / ')}`, (v, a) => {
    const s = norm(v)
    return a.values!.some((x) => s.startsWith(norm(x)))
  }),
  matches: ruleOp('matches', {
    kind: 'judge', domain: 'scalar', form: 'matches', context: 'value',
    group: 'judge', primitive: 'enum',
    args: { pattern: { type: 'string', required: true } },
  }, (a) => `匹配 ${a.pattern}`, (v, a) => new RegExp(a.pattern!).test(String(v ?? ''))),
  gt: ruleOp('gt', { kind: 'judge', domain: 'scalar', form: 'gt', context: 'value', args: { value: { type: 'number', required: true } }, group: 'judge', primitive: 'compare' },
    (a) => `> ${a.value}`, (v, a) => cmp(v, a, (n, x) => n > x)),
  gte: ruleOp('gte', { kind: 'judge', domain: 'scalar', form: 'gte', context: 'value', args: { value: { type: 'number', required: true } }, group: 'judge', primitive: 'compare' },
    (a) => `>= ${a.value}`, (v, a) => cmp(v, a, (n, x) => n >= x)),
  lt: ruleOp('lt', { kind: 'judge', domain: 'scalar', form: 'lt', context: 'value', args: { value: { type: 'number', required: true } }, group: 'judge', primitive: 'compare' },
    (a) => `< ${a.value}`, (v, a) => cmp(v, a, (n, x) => n < x)),
  lte: ruleOp('lte', { kind: 'judge', domain: 'scalar', form: 'lte', context: 'value', args: { value: { type: 'number', required: true } }, group: 'judge', primitive: 'compare' },
    (a) => `<= ${a.value}`, (v, a) => cmp(v, a, (n, x) => n <= x)),
  countEq: ruleOp('countEq', { kind: 'judge', domain: 'array', form: 'countEq', context: 'value', args: { value: { type: 'number', required: true } }, group: 'judge', primitive: 'count' },
    (a) => `数量等于 ${a.value}`, (v, a) => cmp(v, a, (n, x) => n === x)),
  includesAll: ruleOp('includesAll', {
    kind: 'judge', domain: 'array', form: 'includesAll', context: 'value',
    group: 'judge', primitive: 'set',
    args: { values: { type: 'string[]', required: true } },
  }, (a) => `包含全部：${a.values!.join(' / ')}`, (v, a) => a.values!.every((x) => Array.isArray(v) && v.some((e) => e === x))),
  includesAny: ruleOp('includesAny', {
    kind: 'judge', domain: 'array', form: 'includesAny', context: 'value',
    group: 'judge', primitive: 'set',
    args: { values: { type: 'string[]', required: true } },
  }, (a) => `包含任一：${a.values!.join(' / ')}`, (v, a) => a.values!.some((x) => Array.isArray(v) && v.some((e) => e === x))),
  notForbiddenCommand: ruleOp('notForbiddenCommand', {
    kind: 'judge', domain: 'command', form: 'notForbiddenCommand', context: 'value',
    group: 'judge', primitive: 'scope',
    jobSplit: {
      spec: 'docs/prd/20261209094559-operator-lego-foundation/index.md:§3.2',
      subOps: ['startsWithAny', 'includesAll', 'nonEmpty'],
    },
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

/** 观测点值：标量 / 标量数组 / 嵌套观测点（P5：去无类型袋） */
type ObservableValue = Scalar | ScalarList | Observable | Observable[] | undefined
/** 观测点（observable / slot / guard）：`op` 决定读哪些参数；`op` + `of` 由基础模型强制齐备 */
export interface Observable {
  [key: string]: ObservableValue
  op: string
  /** 取值引用：`record.<id>` / `record.<id>.<field>`（唯一一条 ref，字段已并入第 3 段） */
  of: string
  left?: string
  right?: string
  value?: number | string
  by?: string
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
  /** 展示词表（`vocab.quantifier` 等）：量词一律从这里取，不写死在算子源码里 */
  vocab: (table: string, key: string) => string
}

/** agent 算子：既是渲染函数（`AGENT_OPS[id](o, ctx)` 调用面不变），又带登记字段 */
interface AgentOpSpec extends OpSystemMeta {
  (o: Observable, ctx: AgentOpCtx): string
  id: string
  kind: OpKind
  domain: OpDomain
  form: string
  context: OpContext
  args: ArgSchema
  family: OpFamily
  equivalentTo?: OpEquivalence
  compose?: ComposeKind
  judge?: AgentJudge
  render: (o: Observable, ctx: AgentOpCtx) => string
  renderNeg?: (o: Observable, ctx: AgentOpCtx) => string
  textReason?: TextReason
}

// 中英混排空格：英文/数字/右括号结尾时补一个空格，中文直接连写
const cn = (a: string, b: string) => (/[A-Za-z0-9)]$/.test(a) ? a + ' ' + b : a + b)

const EMPTY = (v: JudgeInput | null) => String(v ?? '').trim() === ''

const OF_REF: ArgSchema = { of: { type: 'ref', namespace: 'record', required: true } }
const withField = (extra: ArgSchema = {}): ArgSchema => ({ ...OF_REF, ...extra })

/** `of` 的段解析：`record.<id>` / `record.<id>.<field>` → 记录 id + 字段名（两段即整条记录，无字段名） */
const ofParts = (of: OpArgValue): { id: string; field?: string } => {
  const parts = typeof of === 'string' ? of.split('.') : []
  const id = parts[1] ?? ''
  const field = parts[2] ?? ''
  return field === '' ? { id } : { id, field }
}
/** `of` 指向的记录 id（`lineExists` 的 `allPass` 特判用） */
const recId = (of: OpArgValue): string => ofParts(of).id
/** 记录标签：`of` 的记录 id → 中文名 */
const recOf = (c: AgentOpCtx, of: OpArgValue): string => c.recLabel(recId(of))
/** 字段标签：显式字段子键（left / right / carries 这类）优先，否则取 `of` 的第 3 段 */
const fieldOf = (c: AgentOpCtx, of: OpArgValue, f?: string): string | undefined =>
  c.fieldLabel(recId(of), f ?? ofParts(of).field)

/** `then` 里的嵌套观测点按同表递归求值 */
const evalNested = (then: OpArgValue, input?: InputRecord): boolean => {
  const t = then as { op: string; args?: OpArg } | undefined
  const a = t?.args ?? {}
  const { id, field } = ofParts(a.of)
  const rec = input?.[id]
  const v = (field === undefined ? rec : (rec as ValueRecord | undefined)?.[field]) as ValueBase
  return AGENT_OPS[(t as { op: string }).op].judge!(v, a, input)
}

type AgentMeta = Pick<AgentOpSpec, 'kind' | 'domain' | 'form' | 'context' | 'args' | 'group' | 'primitive' | 'entry' | 'jobSplit' | 'accepts'> & {
  judge: AgentJudge
  textReason?: TextReason
  equivalentTo?: OpEquivalence
  renderNeg?: (o: Observable, ctx: AgentOpCtx) => string
}
const agentOp = (id: string, meta: AgentMeta, render: (o: Observable, ctx: AgentOpCtx) => string): AgentOpSpec =>
  Object.assign(render, { id, family: 'agent', render, ...meta }) as AgentOpSpec

const AGENT_TABLE: Record<string, AgentOpSpec> = {
  fieldNonEmpty: agentOp('fieldNonEmpty', {
    kind: 'judge', domain: 'record', form: 'fieldNonEmpty', context: 'record', args: withField(),
    group: 'judge', primitive: 'exist', entry: 'of',
    judge: (v) => !EMPTY(v),
  }, (o, c) => `${fieldOf(c, o.of)}非空`),
  fieldEmpty: agentOp('fieldEmpty', {
    kind: 'judge', domain: 'record', form: 'fieldEmpty', context: 'record', args: withField(),
    group: 'judge', primitive: 'exist', entry: 'of',
    // 否定语义靠组合层 `not`（agent 侧暂无），保留一份实现 + 冻结集证据（spec §8.4 行 3）
    equivalentTo: { id: 'fieldNonEmpty', spec: 'docs/superpowers/specs/2026-12-10-operator-lego-foundation-design.md:§3.1', cases: 'fieldEmpty' },
    // 否定文案由组合层 `not` 调用（spec §4.5）；agent 侧暂无 not 组合的旧渲染入口
    judge: (v) => EMPTY(v),
    renderNeg: (o, c) => `${fieldOf(c, o.of)}非空`,
  }, (o, c) => `${fieldOf(c, o.of)}为空`),
  fieldEnumIn: agentOp('fieldEnumIn', {
    kind: 'judge', domain: 'record', form: 'fieldEnumIn', context: 'record',
    group: 'judge', primitive: 'enum', entry: 'of',
    args: withField({ values: { type: 'string[]', required: true } }),
    judge: (v, a) => {
      const values = (a.values ?? []) as string[]
      // 数组记录（如 `signature[*]`）的同一字段：逐项都必须在枚举内
      return (Array.isArray(v) ? v : [v]).every((x) => values.includes(String(x)))
    },
  }, (o, c) => `${fieldOf(c, o.of)}取值`),
  fieldsEq: agentOp('fieldsEq', {
    kind: 'judge', domain: 'record', form: 'fieldsEq', context: 'record',
    group: 'judge', primitive: 'compare', entry: 'of',
    args: { ...OF_REF, left: { type: 'string', required: true }, right: { type: 'string', required: true } },
    judge: (_v, a, input) => {
      const rec = (input?.[recId(a.of)] ?? {}) as ValueRecord
      return rec[String(a.left)] === rec[String(a.right)]
    },
  }, (o, c) => `${fieldOf(c, o.of, o.left)} = ${fieldOf(c, o.of, o.right)}`),
  eachCarries: agentOp('eachCarries', {
    kind: 'judge', domain: 'array', form: 'eachCarries', context: 'record',
    group: 'judge', primitive: 'set', entry: 'of',
    // 集合类公共形状 = 取值入口 + 值集（PRD §3.2 I3）：`values` 是每项必带的字段名列表
    args: { ...OF_REF, values: { type: 'string[]', required: true }, count: { type: 'number' } },
    judge: (v, a) => Array.isArray(v) && v.every((x) => !!x && (a.values as string[]).every((f) => f in (x as object))),
  }, (o, c) => cn(recOf(c, o.of), `各带${((o.values as string[]) ?? []).map((f) => fieldOf(c, o.of, f)).join('、')}`)),
  allExist: agentOp('allExist', {
    kind: 'judge', domain: 'array', form: 'allExist', context: 'record', args: withField(),
    group: 'judge', primitive: 'exist', entry: 'of',
    judge: (v, _a, input) => Array.isArray(v) && v.every((x) => String(x) in (input ?? {})),
  }, (o, c) => `${ofParts(o.of).field ? fieldOf(c, o.of) : recOf(c, o.of)}全在`),
  coversAll: agentOp('coversAll', {
    kind: 'judge', domain: 'array', form: 'coversAll', context: 'record',
    group: 'judge', primitive: 'set', entry: 'of',
    args: withField({ values: { type: 'string[]', required: true } }),
    judge: (v, a) => (a.values as string[]).every((x) => (v as string[]).includes(x)),
  }, (o, c) => `${fieldOf(c, o.of)}覆盖必填`),
  setSubset: agentOp('setSubset', {
    kind: 'judge', domain: 'array', form: 'setSubset', context: 'record',
    group: 'judge', primitive: 'set', entry: 'of',
    jobSplit: { spec: 'docs/prd/20261209094559-operator-lego-foundation/index.md:§3.2', subOps: ['coversAll', 'fieldValue'] },
    args: withField({
      values: { type: 'string[]', required: true },
      // 允许集合来自另一条记录：`within` 是 `record.<id>` 引用，字段名仍由 `withinField` 给
      within: { type: 'ref', namespace: 'record' },
      withinField: { type: 'string' },
    }),
    equivalentTo: { id: 'coversAll', spec: 'docs/prd/20261209094559-operator-lego-foundation/index.md:§5.2', cases: 'setSubset' },
    judge: (v, a) => (v as string[]).every((x) => ((a.values as string[]) ?? []).includes(x)),
  }, (o, c) => `${fieldOf(c, o.of)}全部在本轮清单`),
  lineExists: agentOp('lineExists', {
    kind: 'judge', domain: 'record', form: 'lineExists', context: 'record', args: withField(),
    group: 'judge', primitive: 'exist', entry: 'of',
    judge: (v) => typeof v === 'string' && v.trim() !== '',
    renderNeg: (o, c) => (recId(o.of) === 'allPass' ? '该行不得存在' : cn(recOf(c, o.of), '无声明行')),
  }, (o, c) => (recId(o.of) === 'allPass' ? '该行必须存在' : cn(recOf(c, o.of), '行存在'))),
  lineAbsent: agentOp('lineAbsent', {
    kind: 'judge', domain: 'record', form: 'lineAbsent', context: 'record', args: withField(),
    group: 'judge', primitive: 'exist', entry: 'of',
    equivalentTo: { id: 'lineExists', spec: 'docs/superpowers/specs/2026-12-10-operator-lego-foundation-design.md:§3.1', cases: 'lineAbsent' },
    judge: (v) => !(typeof v === 'string' && v.trim() !== ''),
  }, (o, c) => cn(recOf(c, o.of), '无声明行')),
  quoteInLine: agentOp('quoteInLine', {
    kind: 'judge', domain: 'record', form: 'quoteInLine', context: 'record',
    group: 'judge', primitive: 'exist', entry: 'of',
    jobSplit: { spec: 'docs/prd/20261209094559-operator-lego-foundation/index.md:§3.2', subOps: ['lineExists', 'fieldNonEmpty'] },
    args: withField({ path: { type: 'string' }, line: { type: 'string' }, quote: { type: 'string' } }),
    judge: (v) => {
      const o = (v ?? {}) as ValueRecord
      return typeof o.quote === 'string' && o.quote.trim() !== '' && Number(o.line) > 0
    },
  }, (o, c) => cn(recOf(c, o.of), '摘句行号')),
  countGte: agentOp('countGte', {
    kind: 'judge', domain: 'array', form: 'countGte', context: 'record',
    group: 'judge', primitive: 'count', entry: 'of',
    args: { ...OF_REF, value: { type: 'number', required: true } },
    judge: (v, a) => Array.isArray(v) && v.length >= Number(a.value),
  }, (o, c) => cn(recOf(c, o.of), ` ${c.vocab('quantifier', 'items')} ≥ ${o.value}`)),
  distinctGte: agentOp('distinctGte', {
    kind: 'judge', domain: 'array', form: 'distinctGte', context: 'record',
    group: 'judge', primitive: 'count', entry: 'of',
    // 计数类形状 = 取值入口 + 阈值 + 可选分组（PRD §3.2）：`by` 可省，省时按整项去重
    args: { ...OF_REF, value: { type: 'number', required: true }, by: { type: 'string' } },
    judge: (v, a) => new Set((v as ValueRecord[]).map((x) => (a.by ? x[String(a.by)] : JSON.stringify(x)))).size >= Number(a.value),
  }, (o, c) => cn(recOf(c, o.of), ` 来自 ≥ ${o.value} 个不同${o.by ? c.vocab('quantifier', String(o.by)) : ''}`)),
  whenEq: agentOp('whenEq', {
    kind: 'judge', domain: 'record', form: 'whenEq', context: 'flow',
    group: 'judge', primitive: 'compare', entry: 'of',
    args: withField({ value: { type: 'literal' }, then: { type: 'opNode' } }),
    judge: (v, a, input) => String(v) === String(a.value) && (a.then === undefined || evalNested(a.then, input)),
  }, (o, c) => `${fieldOf(c, o.of)} = ${o.value} 时${o.then ? `，${c.renderObs(o.then)}` : ''}`),
  whenEmpty: agentOp('whenEmpty', {
    kind: 'judge', domain: 'record', form: 'whenEmpty', context: 'flow',
    group: 'judge', primitive: 'exist', entry: 'of',
    args: { ...OF_REF, then: { type: 'opNode' } },
    judge: (v, a, input) => EMPTY(v) && (a.then === undefined || evalNested(a.then, input)),
  }, (o, c) => cn(recOf(c, o.of), `为空时，${o.then ? c.renderObs(o.then) : ''}`)),
  eachHas: agentOp('eachHas', {
    kind: 'judge', domain: 'array', form: 'eachHas', context: 'record',
    group: 'judge', primitive: 'exist', entry: 'of',
    args: withField({ hint: { type: 'string' }, pattern: { type: 'string' } }),
    judge: (v, a) => {
      // 单项字段（如 `issueCardFull.suggestion`）与数组字段同一判据：每项都要命中
      const list = Array.isArray(v) ? v : [v]
      return list.every((x) => new RegExp(String(a.pattern ?? a.hint ?? '.')).test(String(x)))
    },
  }, (o, c) => `${fieldOf(c, o.of)}每项含 ${o.hint || o.pattern}`),
  fieldMissing: agentOp('fieldMissing', {
    kind: 'judge', domain: 'record', form: 'fieldMissing', context: 'record', args: withField(),
    group: 'judge', primitive: 'exist', entry: 'of',
    judge: (v) => v === undefined || v === null,
  }, (o, c) => `${fieldOf(c, o.of)}缺项`),
  fieldNeq: agentOp('fieldNeq', {
    kind: 'judge', domain: 'record', form: 'fieldNeq', context: 'record',
    group: 'judge', primitive: 'compare', entry: 'of',
    args: { ...OF_REF, left: { type: 'string', required: true }, right: { type: 'string', required: true } },
    equivalentTo: { id: 'fieldsEq', spec: 'docs/superpowers/specs/2026-12-10-operator-lego-foundation-design.md:§3.1', cases: 'fieldNeq' },
    judge: (_v, a, input) => {
      const rec = (input?.[recId(a.of)] ?? {}) as ValueRecord
      return rec[String(a.left)] !== rec[String(a.right)]
    },
  }, (o, c) => `${fieldOf(c, o.of, o.left)} ≠ ${fieldOf(c, o.of, o.right)}`),
  fieldTrue: agentOp('fieldTrue', {
    kind: 'judge', domain: 'record', form: 'fieldTrue', context: 'record', args: withField(),
    group: 'judge', primitive: 'exist', entry: 'of',
    judge: (v) => v === true,
  }, (o, c) => `${fieldOf(c, o.of)}为真`),
  fieldNotIn: agentOp('fieldNotIn', {
    kind: 'judge', domain: 'record', form: 'fieldNotIn', context: 'record',
    group: 'judge', primitive: 'enum', entry: 'of',
    args: withField({ values: { type: 'string[]', required: true } }),
    equivalentTo: { id: 'fieldEnumIn', spec: 'docs/superpowers/specs/2026-12-10-operator-lego-foundation-design.md:§3.1', cases: 'fieldNotIn' },
    judge: (v, a) => !((a.values ?? []) as string[]).includes(String(v)),
  }, (o, c) => `${fieldOf(c, o.of)}取值越界`),
  textMatches: agentOp('textMatches', {
    kind: 'judge', domain: 'scalar', form: 'textMatches', context: 'record', args: withField({ pattern: { type: 'string' } }),
    group: 'judge', primitive: 'enum', entry: 'of',
    judge: (v) => /通过|不通过|有条件通过/.test(String(v ?? '')),
  }, (o, c) => cn(recOf(c, o.of), ' 出现评审结论词')),
  refExists: agentOp('refExists', {
    kind: 'judge', domain: 'record', form: 'refExists', context: 'record', args: withField(),
    group: 'judge', primitive: 'exist', entry: 'of',
    // 与 `lineExists` 判定实现逐字相同（spec §8.3 判据 6 命中）：保留渲染文案差异，声明等价
    equivalentTo: { id: 'lineExists', spec: 'docs/superpowers/specs/2026-12-10-operator-lego-foundation-design.md:§2', cases: 'refExists' },
    judge: (v) => typeof v === 'string' && v.trim() !== '',
  }, (o, c) => `${fieldOf(c, o.of)}存在`),
}

// ── P3 试点算子（spec §7.3 / Task 11A）：布局/句子位的 text 与两条标量 judge ──

/** 试点算子的出句上下文：由 `infra/render.ts` 的 `opRenderOf` 注入 */
/** 「权限」段结构化视图（T2）：零参算子按它出句，视图由 `sections.permissions` 注入（无整句） */
export interface PermissionView {
  policy: boolean
  roleKind: string
  display: string
  tier: string
  tools: string[]
  writeAllow: string[]
  canWrite: boolean
  scopeLabel: string
  commandLabels: string[]
}

/** 「禁止事项」段结构化视图（T2）：同上；四组只拿 id / 路径 / 短标签 */
export interface BanView {
  fixed: { id: string; label: string }[]
  hostRule: { artifact: string; mode: string; hostNoun: string }
  protectedPaths: { mode: 'signoff-ledger' | 'data-root'; template: string }[]
  deny: { exclusions: string[] }
  fallbackExceptions: boolean
  allowGroups: string[]
  hasAllowGroups: boolean
}

/** 「职责」段结构化视图（T3）：三句全部由段函数注入的可判值拼装 */
export interface DutyView {
  trigger: string
  action: {
    /** 动作对象：字符串，或「主词 + 括号内举例」（如 `长文（对话记录、评审账、规范原文）`） */
    objects: (string | { text: string; examples: string[] })[]
    /** 动作限定语：由 `duty.action.scope` / `manner.qualifier` / `seat.dimension` 三处按面取值（B2） */
    scope: string
    verb: string
    emit: string[]
    /** 方式（B2 债 1）：`kind` 取 `shared.mannerPhrases` 的键，句面由词表出 */
    manner: { kind: string }
    subject: string
    landing: {
      kind: 'outputs' | 'artifact' | 'file' | 'ledger'
      text?: string
      items?: { text: string; phase: string }[]
      joiner?: string
    }
  }
  constraint: { allow: string[]; forbid: string[] }
}

/** 「冲突裁决」段结构化视图（T3）：优先级链 + 每条裁决的结构化片段 */
export interface ConflictView {
  ranks: string[]
  cases: { label: string; direction: string; verb: string; record: string }[]
}

/** 「一定会」段结构化视图（T4）：时机 / 全局规则 / 落点 / 编号项 */
export interface MustView {
  timing: string
  globalRules: string[]
  landing: { kind: 'ledger' | 'text'; text: string }
  items: string[]
}

interface PilotCtx {
  resolve: (p: string) => ValueBase | undefined
  vocab: (t: string, k: string) => string
  label: (kind: string, id: string) => string
  /** 整份模型（只读）：句子位算子取 `duty.*` 这类不在路径白名内的字段时用 */
  model?: () => ValueRecord
  /** 席描述全文（`descriptionOf` 的产出）；缺省时返回空串 */
  seatDescription?: () => string
  /** 本席档位的工具清单；缺省时为空数组 */
  tools?: () => string[]
  /** 本席清单整表（表头 + 分隔行 + 数据行）；由 `sections.ts` 的段实现注入 */
  checklistTable?: () => string
  /** 禁止项 / 产出项（每行一项，`- ` 由 `bullets` 布局给） */
  neverItems?: () => string[]
  outputsItems?: () => string[]
  /** 输出格式段的正文（必填字段表 + 校验列表） */
  outputFormatBody?: () => string
  /** 越界处置：有序步骤（每行一步，序号由 `steps` 布局给）与边界后处理正文 */
  escalationSteps?: () => string[]
  escalationAftermath?: () => string
  /** 权限 / 禁止事项两段的结构化视图（T2）：零参算子取数面，由段函数注入 */
  permissionView?: () => PermissionView
  banView?: () => BanView
  /** 职责 / 冲突裁决两段的结构化视图（T3）：同上 */
  dutyView?: () => DutyView
  conflictView?: () => ConflictView
  /** 「一定会」段的结构化视图（T4） */
  mustView?: () => MustView
  /** rule 卡面（`sections.body`）：标题 / 触发行 / 义务块 / 定义块 / 另见落点块 */
  ruleTitle?: () => string
  ruleTriggerLine?: () => string
  ruleObligationsBlock?: () => string
  ruleGlossBlock?: () => string
  ruleMetaBlock?: () => string
}

/** 组合算子注入的子节点（`visit` 把 kids 附在渲染上下文上，组合层只做连接） */
interface Kid { text: string; verdict?: boolean }

/**
 * 算子渲染上下文（`render` / `renderNeg` 的第二参）：`visit` 注入的 `kids`
 * 与两条注入面（`AgentOpCtx` 的标签面、`PilotCtx` 的取值面）的合并型。
 */
export interface RenderCtx extends AgentOpCtx, PilotCtx { kids?: Kid[] }

/** 句子位算子：无判定（`textReason` 必填），只负责把模型字段拼成一句中文 */
export interface TextOpSpec extends OpSystemMeta {
  id: string
  kind: OpKind
  domain: OpDomain
  form: string
  context: OpContext
  args: ArgSchema
  family: OpFamily
  equivalentTo?: OpEquivalence
  compose?: ComposeKind
  judge?: AgentJudge
  /** 句面由算子自己拼；B 类降级后允许缺省，改由 `sayBy` 指向独立出句算子（门 5 认两者之一） */
  render?: (a: OpArg, ctx: RenderCtx) => string
  renderNeg?: (a: OpArg, ctx: RenderCtx) => string
  textReason?: TextReason
}

/** 禁写源指针句（T2）：`pathGroups` + spec / plan + 本席排除项；供 `writeForbid` 的零参形态用 */
const denySourcesText = (b: BanView | null): string => (b
  ? `\`pathGroups\` 与 spec / plan 的写法项${b.deny.exclusions.length ? `（本席按写作用域排除${b.deny.exclusions.map((t) => `「${t}」`).join('、')}）` : ''}`
  : '')

/** 动作对象单项：字符串，或「主词 + 括号内举例」 */
type ObjectItem = string | { text: string; examples: string[] }
/** `duty.action.objects` 两种合法形态（节点身份 / 单元素数组）取回原数组：迁移不改字形 */
const objectsOf = (v: ObjectItem[] | { op?: string; args?: { of?: ObjectItem[] } }): ObjectItem[] =>
  Array.isArray(v) ? v : v?.op === 'objectList' && Array.isArray(v.args?.of) ? v.args.of : []

const PILOT_TABLE: Record<string, TextOpSpec> = {
  timingPhrase: {
    id: 'timingPhrase', kind: 'text', domain: 'record', form: 'timing', context: 'record',
    family: 'agent',
    group: 'render', carries: 'logic', carriesWhat: '触发时机', judgedBy: ['trigger:timing'],
    args: { timing: { type: 'path', required: true } }, // trigger.timing 这类模型字段路径
    textReason: 'logic-carrier',
    render: (o, c) => {
      const ctx = c as PilotCtx
      const t = ctx.resolve(String(o.timing)) as { repeat: string; scene: string; moment: string }
      return `${ctx.vocab('repeat', t.repeat)}${ctx.vocab('scenes', t.scene)}${ctx.vocab('moment', t.moment)}后`
    },
  },
  dispatch: {
    id: 'dispatch', kind: 'text', domain: 'record', form: 'dispatch', context: 'record',
    family: 'agent',
    group: 'render', carries: 'logic', carriesWhat: '调度关系', judgedBy: ['trigger:schedules'],
    args: { by: { type: 'ref', namespace: 'shared', required: true }, do: { type: 'ref', namespace: 'shared', required: true } },
    textReason: 'logic-carrier',
    render: (o, c) => {
      const ctx = c as PilotCtx
      return `由${ctx.label('schedules', String(o.by))}调度做${ctx.label('actions', String(o.do))}`
    },
  },
  dispatchReview: {
    id: 'dispatchReview', kind: 'text', domain: 'record', form: 'dispatchReview', context: 'record',
    family: 'agent',
    group: 'render', carries: 'logic', carriesWhat: '调度评审对象与视角', judgedBy: ['trigger:objects', 'seat:dimension'],
    jobSplit: { spec: 'docs/prd/20261209094559-operator-lego-foundation/index.md:§3.2', subOps: ['dispatch', 'fieldValue'] },
    args: {
      by: { type: 'ref', namespace: 'shared', required: true },
      objects: { type: 'path', required: true }, // trigger.objects
      dimension: { type: 'path', required: true }, // seat.dimension
    },
    argsIn: { objects: 'andList', dimension: 'text', by: 'text' },
    textReason: 'logic-carrier',
    render: (o, c) => {
      const ctx = c as PilotCtx
      const objs = (ctx.resolve(String(o.objects)) as string[]).map((x) => ctx.label('objectKinds', x)).join('、')
      const pre = (s: string) => (/^[A-Za-z0-9]/.test(s) ? ' ' : '') + s
      return `当${ctx.label('schedules', String(o.by))}调度对${pre(objs)}做${pre(ctx.label('dimensions', String(ctx.resolve(String(o.dimension)))))}评审`
    },
  },
  workKind: {
    id: 'workKind', kind: 'judge', domain: 'scalar', form: 'workKind', context: 'value',
    family: 'agent',
    group: 'judge', primitive: 'compare',
    // 比较类形状 = 取值入口（豁免）+ 阈值：把「工作类型」当作被比较的枚举值
    args: { value: { type: 'enum', of: ['code-edit', 'write-spec', 'readonly'], required: true } },
    // 与 `eq` 判定实现逐字相同（正交门判据 6）：保留「工作类型」的句面，按设计登记等价
    equivalentTo: { id: 'eq', spec: 'docs/superpowers/specs/2026-12-10-operator-lego-foundation-design.md:§2', cases: 'workKind' },
    judge: (v, a) => v === a.value,
    render: () => '工作类型',
  },
  reviewKind: {
    id: 'reviewKind', kind: 'judge', domain: 'scalar', form: 'reviewKind', context: 'value',
    family: 'agent',
    group: 'judge', primitive: 'exist',
    args: {}, // 只判「是否只读评审」，不带比较值
    judge: (v) => v === 'readonly',
    render: () => '只读评审',
  },
  // ── X4 批 1：「权限」段由判定算子出句（scope 类）──
  permissionTier: {
    id: 'permissionTier', kind: 'judge', domain: 'record', form: 'permissionTier', context: 'value',
    family: 'agent',
    group: 'judge', primitive: 'scope',
    // S4：删 `args.text` / `render`，句面交出句算子；参数全可选（required=[]，与 permissionWrite 同形）
    args: {
      tier: { type: 'string' },
      tools: { type: 'string[]' },
    },
    sayBy: 'statementTextPermissionTier',
    // 判「该工具是否在本席档位内」：档位整档授予，超出即越权
    judge: (v, a) => ((a.tools as string[]) ?? []).includes(String(v)),
  },
  permissionWrite: {
    id: 'permissionWrite', kind: 'judge', domain: 'record', form: 'permissionWrite', context: 'value',
    family: 'agent',
    group: 'judge', primitive: 'scope',
    // 句面由算子自己拼（不再收 `text`）：白名单 + 档位 + 落点三件结构化参数即够
    args: {
      allow: { type: 'string[]' },
      canWrite: { type: 'literal' },
      scope: { type: 'string' },
    },
    // 判「该写落点是否被本席允许」：`canWrite=false` 时任何写都越权；`allow` 为空 = 只限本席作用域
    judge: (v, a) => a.canWrite !== false
      && (!((a.allow as string[]) ?? []).length || (a.allow as string[]).includes(String(v))),
    // T2：树里可零参调用（取 `permissionView`）；args 仍优先，供夹具与旧调用点
    render: (o, ctx) => {
      const v = ctx?.permissionView?.() ?? null
      const allow = Array.isArray(o.allow) ? o.allow as string[] : (v?.writeAllow ?? [])
      const canWrite = o.canWrite === false ? false : (o.canWrite === true ? true : (v?.canWrite ?? true))
      const scope = String(o.scope ?? v?.scopeLabel ?? '本轮账本目录')
      if (allow.length) return `写文件：只许 ${allow.join('、')}（落点：${scope}）`
      return canWrite ? `写文件：只限${scope}` : '写文件：不得写任何文件'
    },
  },
  permissionCommand: {
    id: 'permissionCommand', kind: 'judge', domain: 'record', form: 'permissionCommand', context: 'value',
    family: 'agent',
    group: 'judge', primitive: 'scope',
    // 句面由算子自己拼（不再收 `text`）：白名单是唯一输入
    args: {
      allow: { type: 'string[]' },
    },
    // 判「该命令是否在白名单内」：按前缀命中（命令清单本身就是前缀组）
    judge: (v, a) => ((a.allow as string[]) ?? []).some((x) => String(v).startsWith(String(x))),
    // T2：零参调用取 `permissionView.commandLabels`；单行输出（`- ` 由 bullets 布局给）
    render: (o, ctx) => {
      const v = ctx?.permissionView?.() ?? null
      const allow = Array.isArray(o.allow) ? o.allow as string[] : (v?.commandLabels ?? [])
      return allow.length ? `跑命令：只许跑 ${allow.join(' / ')}` : '跑命令：不跑任何命令'
    },
  },
  // ── X4 批 2：「禁止事项」段由判定算子出句（scope 类）──
  banStatement: {
    id: 'banStatement', kind: 'judge', domain: 'record', form: 'banStatement', context: 'value',
    family: 'agent',
    group: 'judge', primitive: 'scope',
    // S4：删 `args.text` / `render`，句面交出句算子；参数全可选（required=[]）
    args: {
      forbid: { type: 'string[]' },
    },
    sayBy: 'statementTextBan',
    // 判「该动作/路径是否落在禁止面」：命中任一禁写/禁跑形态即违规
    judge: (v, a) => ((a.forbid as string[]) ?? []).some((x) => String(v).includes(String(x))),
  },
  // ── X4 批 3：「一定会」段（时机 / 全局规则 / 落点） ──
  mustTiming: {
    id: 'mustTiming', kind: 'text', domain: 'record', form: 'mustTiming', context: 'record',
    family: 'agent',
    group: 'value', carries: 'noun', carriesWhat: '本席时机标签', nounSource: 'trigger.timing',
    args: { text: { type: 'string', required: true } },
    textReason: 'noun-only',
    render: (o) => String(o.text ?? ''),
  },
  landingNote: {
    id: 'landingNote', kind: 'text', domain: 'record', form: 'landingNote', context: 'record',
    family: 'agent',
    group: 'value', carries: 'noun', carriesWhat: '判定落点标签', nounSource: 'duty.action.landingMode',
    args: { text: { type: 'string', required: true } },
    textReason: 'noun-only',
    render: (o) => String(o.text ?? ''),
  },
  // ── X4：全局规则陈述算子（S3 降级：原 JSON 串入参拆成模型里的 allOf 条件节点数组，走 visit/compose 唯一求值入口；删 args.text / statement） ──
  globalRuleStatement: {
    id: 'globalRuleStatement', kind: 'judge', domain: 'record', form: 'globalRuleStatement', context: 'value',
    family: 'agent',
    group: 'judge', primitive: 'scope',
    // checks 以 `{ allOf: [...] }` 住在模型（_shared.json globalRules[*].checks），求值走共享 visit；
    // 这里只判「子判定是否声明」的结构，不再自起 JSON.parse + OPERATORS[ 第二求值入口（S-4 / R2）。
    // 参数全可选：required=[] 与 permissionWrite / permissionCommand / B 类同形（门 3 PRIMITIVE_SHAPE 不漂移）
    args: { checks: { type: 'opNodeList' } },
    sayBy: 'statementTextGlobalRule',
    judge: (_v, a) => {
      const checks = (a.checks as OpArg[] | undefined) ?? []
      return checks.length > 0 && checks.every((c) => !!c && typeof c.op === 'string' && c.op !== '')
    },
  },
  // ── X4 批 4：越界处置 / 规则卡陈述算子（S2 降级：判结构，句面交出句算子） ──
  escalationStatement: {
    id: 'escalationStatement', kind: 'judge', domain: 'record', form: 'escalationStatement', context: 'value',
    family: 'agent',
    group: 'judge', primitive: 'scope',
    // 参数全可选：`required=[]` 与 `permissionWrite` / `permissionCommand` 同形（门 3 不漂移）
    args: { modes: { type: 'string[]' } },
    sayBy: 'statementTextEscalation',
    // 判「复原口径是否声明了」：只判结构化参数，不再自校文本
    judge: (_v, a) => ((a.modes as string[]) ?? []).length > 0,
  },
  ruleTriggerStatement: {
    id: 'ruleTriggerStatement', kind: 'judge', domain: 'record', form: 'ruleTriggerStatement', context: 'value',
    // 规则卡陈述算子不进 rule 求值面（RULE_OPS 仍 14）：family 标 agent 只表示「卡面句算子」
    family: 'agent',
    group: 'judge', primitive: 'scope',
    // S4：删 `args.text` / `render`，句面交出句算子；参数全可选（required=[]）
    args: { trigger: { type: 'string' } },
    sayBy: 'statementTextRuleTrigger',
    // 判「该陈述是否落在本规则的触发面内」
    judge: (v, a) => {
      const tr = String(a.trigger ?? '')
      return tr !== '' && String(v).includes(tr)
    },
  },
  ruleObligationStatement: {
    id: 'ruleObligationStatement', kind: 'judge', domain: 'record', form: 'ruleObligationStatement', context: 'value',
    // 同上：卡面句算子，不进 RULE_OPS
    family: 'agent',
    group: 'judge', primitive: 'scope',
    args: { markers: { type: 'string[]' } },
    sayBy: 'statementTextObligation',
    // 判「义务块是否声明了合规口径（全部成立 / 缺一件）」：只判结构化标记
    judge: (_v, a) => {
      const ms = (a.markers as string[]) ?? []
      return ms.length > 0 && ms.every((m) => typeof m === 'string' && m !== '')
    },
  },
  // ── T1（2026-12-04）：政策层固定句式算子（judge + render；args 结构化，无 args.text） ──
  // 句面模板住算子，数据侧只给枚举 / 路径 / 标签；五个算子覆盖「禁止写 / 固定禁令 / 检测盲区 / 禁写默认 / 兜底」。
  writeOwnerRule: {
    id: 'writeOwnerRule', kind: 'judge', domain: 'record', form: 'writeOwnerRule', context: 'value',
    family: 'agent',
    group: 'judge', primitive: 'scope',
    // `mode` 同时表达「谁写」与「怎么留档」，故不再单列 owner（参数 ≤ 3，门 2 不漂移）
    args: {
      artifact: { type: 'string' },
      mode: { type: 'enum', of: ['host-transcript', 'main-agent', 'no-fill-others'] },
      hostNoun: { type: 'string' },
    },
    // 判「禁止写句的参数是否足以出句」：主 agent 直写只看 artifact；主持席转录必须给称谓
    judge: (_v, a) => {
      const art = String(a.artifact ?? '')
      const mode = String(a.mode ?? '')
      if (art === '') return false
      if (mode === 'main-agent') return true
      if (mode === 'host-transcript') return String(a.hostNoun ?? '') !== ''
      return mode === 'no-fill-others'
    },
    render: (o, ctx) => {
      const b = ctx?.banView?.() ?? null
      const art = String(o.artifact ?? b?.hostRule.artifact ?? '')
      const host = String(o.hostNoun ?? b?.hostRule.hostNoun ?? '')
      const mode = String(o.mode ?? b?.hostRule.mode ?? '')
      if (mode === 'main-agent') return `不得写 \`${art}\`（只由主 agent 写）。`
      if (mode === 'no-fill-others') return `不得替他席填写${art}（${art}只由${host}填写）。`
      return `不得写 \`${art}\`（只由${host}写，内容由${host}从责任席的产出转录）。`
    },
  },
  fixedProhibition: {
    id: 'fixedProhibition', kind: 'judge', domain: 'record', form: 'fixedProhibition', context: 'value',
    family: 'agent',
    group: 'judge', primitive: 'scope',
    args: { id: { type: 'enum', of: ['adjudicate', 'interrupt'] }, label: { type: 'string' } },
    // 判「固定禁令的两件参数是否齐备」：id 决定句式，label 是唯一的可变量
    judge: (_v, a) => (a.id === 'adjudicate' || a.id === 'interrupt') && String(a.label ?? '') !== '',
    // T2：零参调用输出全部固定禁令（以 `；` 连接）；带 id 时只出一条
    render: (o, ctx) => {
      const b = ctx?.banView?.() ?? null
      const one = (id: string, label: string) => (id === 'interrupt' ? `无${label}的权力` : `不${label}`)
      if (o.id === undefined || o.id === null) return b ? `${b.fixed.map((p) => one(p.id, p.label)).join('；')}。` : ''
      return one(String(o.id), String(o.label ?? ''))
    },
  },
  detectionBlindText: {
    id: 'detectionBlindText', kind: 'judge', domain: 'record', form: 'detectionBlindText', context: 'value',
    family: 'agent',
    group: 'judge', primitive: 'scope',
    args: {
      ignored: { type: 'string' },
      committed: { type: 'string' },
      restored: { type: 'string' },
    },
    // 判「三个隐式状态的标签是否齐备」：缺任一即无法出完整盲区句
    judge: (_v, a) => String(a.ignored ?? '') !== '' && String(a.committed ?? '') !== '' && String(a.restored ?? '') !== '',
    render: (o) => `${String(o.ignored ?? '')}、${String(o.committed ?? '')}与${String(o.restored ?? '')}都看不见——检测门强化留待后续任务。`,
  },
  writeForbid: {
    id: 'writeForbid', kind: 'judge', domain: 'record', form: 'writeForbid', context: 'value',
    family: 'agent',
    group: 'judge', primitive: 'scope',
    // 三种句式：默认拒绝（看 sources）/ 签字账禁写 / 模型数据源禁写（后两者看 template）
    args: {
      mode: { type: 'enum', of: ['deny-by-default', 'signoff-ledger', 'data-root'] },
      sources: { type: 'string' },
      template: { type: 'string' },
    },
    judge: (_v, a) => {
      const mode = String(a.mode ?? '')
      if (mode === 'deny-by-default') return String(a.sources ?? '') !== ''
      if (mode === 'signoff-ledger' || mode === 'data-root') return String(a.template ?? '') !== ''
      return false
    },
    render: (o, ctx) => {
      const b = ctx?.banView?.() ?? null
      const mode = String(o.mode ?? '')
      if (mode === 'signoff-ledger' || mode === 'data-root') {
        const tpl = String(o.template ?? b?.protectedPaths.find((p) => p.mode === mode)?.template ?? '')
        return mode === 'signoff-ledger'
          ? `不得写 \`${tpl}\`（签字原文由申报人转录）。`
          : `不得写 \`${tpl}\`（只经 docgen 生成流程改，手改即与单一源漂移）。`
      }
      const sources = String(o.sources ?? denySourcesText(b))
      return `除「权限」段所列落点外，任何写文件或重定向一律禁止（禁写集合 = 策略源 ${sources}）。`
    },
  },
  writeFallback: {
    id: 'writeFallback', kind: 'judge', domain: 'record', form: 'writeFallback', context: 'value',
    family: 'agent',
    group: 'judge', primitive: 'scope',
    args: { exceptions: { type: 'boolean' } },
    // 判「是否声明了例外分支」：布尔即够，句面由 render 给
    judge: (_v, a) => typeof a.exceptions === 'boolean',
    // T2：零参调用取 `banView.fallbackExceptions`
    render: (o, ctx) => {
      const b = ctx?.banView?.() ?? null
      const exceptions = typeof o.exceptions === 'boolean' ? o.exceptions : Boolean(b?.fallbackExceptions)
      return `兜底：凡 \`.gitignore\` 覆盖的路径一律视为禁止写入${exceptions ? '（「权限」段允许的产物除外）。' : '。'}`
    },
  },
  // spec §11.3：检测手段两句改由本算子出（有命令 → 指明 `git status` 的可见面；无命令 → 明写读不到）
  detectionCmd: {
    id: 'detectionCmd', kind: 'judge', domain: 'record', form: 'detectionCmd', context: 'value',
    family: 'agent',
    group: 'judge', primitive: 'scope',
    args: { hasCommand: { type: 'boolean' }, command: { type: 'string' } },
    // 判「分支参数是否足以出句」：有命令必须给命令原文；无命令不看 command
    judge: (_v, a) => typeof a.hasCommand === 'boolean'
      && (a.hasCommand === false || String(a.command ?? '') !== ''),
    render: (o) => (o.hasCommand === true
      ? `\`${String(o.command ?? '')}\` 只能看 tracked 工作区。`
      : '本席未授任何命令，无法读取 tracked 工作区。'),
  },
  // ── T2：「权限」「禁止事项」两段的固定句式（零参 / 单枚举参；取数面 = 段函数注入的结构化视图） ──
  permissionPart: {
    id: 'permissionPart', kind: 'judge', domain: 'record', form: 'permissionPart', context: 'value',
    family: 'agent',
    group: 'judge', primitive: 'scope',
    args: { part: { type: 'enum', of: ['role', 'tier-head', 'tier-body', 'platform-head', 'platform-body'] } },
    // 判「part 是否在枚举内」：句面切换唯一依据
    judge: (_v, a) => ['role', 'tier-head', 'tier-body', 'platform-head', 'platform-body'].includes(String(a.part ?? '')),
    // 非写落点席（readOnly）不出档位事实三行
    render: (o, ctx) => {
      const v = ctx?.permissionView?.() ?? null
      if (!v || !v.policy) return ''
      switch (String(o.part ?? '')) {
        case 'role': return `你是${v.roleKind}（${v.display}）。`
        case 'tier-head': return '档位事实'
        case 'tier-body': return `：本卡实际权限 = \`${v.tier}\` 档（${v.tools.join(' / ')} 整档授予）。`
        case 'platform-head': return '平台无参数级授权，不假装白名单'
        case 'platform-body': return '；写入范围以「权限」段为准。'
        default: return ''
      }
    },
  },
  banPart: {
    id: 'banPart', kind: 'judge', domain: 'record', form: 'banPart', context: 'value',
    family: 'agent',
    group: 'judge', primitive: 'scope',
    args: { part: { type: 'enum', of: ['write-head', 'command-head', 'default-head', 'denied-groups', 'env-assign', 'allow-groups'] } },
    // 判「part 是否在枚举内」
    judge: (_v, a) => ['write-head', 'command-head', 'default-head', 'denied-groups', 'env-assign', 'allow-groups'].includes(String(a.part ?? '')),
    render: (o, ctx) => {
      const b = ctx?.banView?.() ?? null
      if (!b) return ''
      switch (String(o.part ?? '')) {
        case 'write-head': return '禁止写'
        case 'command-head': return '禁止命令'
        case 'default-head': return '命令默认拒绝'
        case 'denied-groups': return '策略源 `forbiddenGroups` 的全部命令组。'
        case 'env-assign': return '任何形式的环境变量赋值（该组内的 env 形态项；`DOCGEN_*` 只是举例）。'
        case 'allow-groups': {
          // 句面取 `banPhrases`（顶层词表）：有白名单组 / 无白名单组两支各一句
          const groups = b.allowGroups.map((g) => `\`${g}\``).join(' / ')
          const tpl = String(ctx?.label('banPhrases', b.hasAllowGroups ? 'allow-groups' : 'allow-groups-none') ?? '')
          return tpl.replace('{groups}', groups)
        }
        default: return ''
      }
    },
  },
  // ── T3：「职责」「冲突裁决」两段的固定句式（零参；取数面 = 段函数注入的结构化视图） ──
  dutyTrigger: {
    id: 'dutyTrigger', kind: 'judge', domain: 'record', form: 'dutyTrigger', context: 'value',
    family: 'agent',
    group: 'judge', primitive: 'scope',
    args: {},
    // 判「陈述句是否以触发标记开头」：句子由视图出，判定只看陈述形态
    judge: (v) => String(v).startsWith('触发：') && String(v).trim().length > 3,
    render: (_o, ctx) => {
      const v = ctx?.dutyView?.() ?? null
      return v && v.trigger !== '' ? `触发：${v.trigger}` : ''
    },
  },
  capabilityAction: {
    id: 'capabilityAction', kind: 'judge', domain: 'record', form: 'capabilityAction', context: 'value',
    family: 'agent',
    group: 'judge', primitive: 'scope',
    args: {},
    out: 'judge',
    // 判「陈述句是否以动作标记开头」
    judge: (v) => String(v).startsWith('动作：'),
    render: (_o, ctx) => {
      const v = ctx?.dutyView?.() ?? null
      if (!v) return ''
      const a = v.action
      const objsRaw = objectsOf(a.objects)
      if (objsRaw.length === 0) return ''
      const land = a.landing
      const manner = String(ctx?.label('mannerPhrases', a.manner.kind) ?? '')
      const landing = land.kind === 'outputs'
        ? (land.items ?? []).map((i) => `${i.text}（${i.phase}）`).join(land.joiner || '与 ')
        : land.kind === 'ledger' ? `${land.text ?? ''}${String(ctx?.label('landingNotes', 'ledger') ?? '')}` : String(land.text ?? '')
      const objs = objsRaw
        .map((o) => (typeof o === 'string' ? o : `${o.text}（${o.examples.join('、')}）`))
        .join('、')
      return `动作：对${objs}做${a.scope}${a.verb}${manner}给出${a.emit.join('与')}，${a.subject}${String(ctx?.label('landingVerbs', land.kind) ?? '')}${landing}。`
    },
  },
  dutyConstraint: {
    id: 'dutyConstraint', kind: 'judge', domain: 'record', form: 'dutyConstraint', context: 'value',
    family: 'agent',
    group: 'judge', primitive: 'scope',
    args: {},
    // 判「陈述句是否以约束标记开头」
    judge: (v) => String(v).startsWith('约束：'),
    render: (_o, ctx) => {
      const v = ctx?.dutyView?.() ?? null
      if (!v) return ''
      const allow = v.constraint.allow.join('、')
      const forbid = v.constraint.forbid.map((x) => `不${x}`).join('，')
      return `约束：只${allow}，${forbid}。`
    },
  },
  conflictPriority: {
    id: 'conflictPriority', kind: 'judge', domain: 'record', form: 'conflictPriority', context: 'value',
    family: 'agent',
    group: 'judge', primitive: 'scope',
    args: {},
    // 判「陈述句是否以优先级标记开头」
    judge: (v) => String(v).startsWith('优先级：'),
    render: (_o, ctx) => {
      const v = ctx?.conflictView?.() ?? null
      return v && v.ranks.length > 0 ? `优先级：${v.ranks.join(' > ')}。` : ''
    },
  },
  conflictCase: {
    id: 'conflictCase', kind: 'judge', domain: 'record', form: 'conflictCase', context: 'value',
    family: 'agent',
    group: 'judge', primitive: 'scope',
    // `index` 让树按条引用（一条一算子节点，归属表才能逐句记 carrier）；缺省时输出全部（兼容旧调用）
    args: { index: { type: 'number' } },
    // 判「裁决句是否带标签与内容」
    judge: (v) => String(v).includes('：'),
    render: (o, ctx) => {
      const v = ctx?.conflictView?.() ?? null
      const one = (c: { label: string; direction: string; verb: string; record: string }) =>
        `${c.label}：${c.direction}判断与本席冲突时${c.verb}，并写明${c.record}。`
      const cases = v?.cases ?? []
      if (typeof o.index === 'number') {
        const c = cases[o.index]
        return c ? one(c) : ''
      }
      return cases.map(one).join('\n')
    },
  },
  // ── T4：「一定会」段的固定句式（零参；取数面 = `mustView`） ──
  mustTimingLine: {
    id: 'mustTimingLine', kind: 'judge', domain: 'record', form: 'mustTimingLine', context: 'value',
    family: 'agent',
    group: 'judge', primitive: 'scope',
    args: {},
    // 判「陈述句是否以时机标记开头」
    judge: (v) => String(v).startsWith('时机：'),
    render: (_o, ctx) => {
      const v = ctx?.mustView?.() ?? null
      return v && v.timing !== '' ? `时机：${v.timing}。` : ''
    },
  },
  globalRuleLine: {
    id: 'globalRuleLine', kind: 'judge', domain: 'record', form: 'globalRuleLine', context: 'value',
    family: 'agent',
    group: 'judge', primitive: 'scope',
    // `index` 让树按条引用（一条一节点，归属表逐句记 carrier）；缺省时输出全部
    args: { index: { type: 'number' } },
    // 判「该行是否有内容」：index 形态下还要求 index 是数字
    judge: (v, a) => String(v).trim() !== '' && (a.index === undefined || typeof a.index === 'number'),
    render: (o, ctx) => {
      const v = ctx?.mustView?.() ?? null
      const rules = v?.globalRules ?? []
      if (typeof o.index === 'number') return rules[o.index] ?? ''
      return rules.join('\n')
    },
  },
  landingLine: {
    id: 'landingLine', kind: 'judge', domain: 'record', form: 'landingLine', context: 'value',
    family: 'agent',
    group: 'judge', primitive: 'scope',
    args: {},
    // 判「陈述句是否以判定落点标记开头」
    judge: (v) => String(v).startsWith('判定'),
    render: (_o, ctx) => {
      const v = ctx?.mustView?.() ?? null
      if (!v) return ''
      return v.landing.kind === 'ledger' ? '判定只记入本轮评审账本，不写盘。' : `判定${String(ctx?.label('landingVerbs', 'text') ?? '')}${v.landing.text}。`
    },
  },
  mustItems: {
    id: 'mustItems', kind: 'judge', domain: 'record', form: 'mustItems', context: 'value',
    family: 'agent',
    group: 'judge', primitive: 'scope',
    args: {},
    // 判「有编号项可出」：空串即不出句（段级空块由 section 过滤）
    judge: (v) => String(v).trim() !== '',
    render: (_o, ctx) => {
      const v = ctx?.mustView?.() ?? null
      return (v?.items ?? []).map((t, i) => `${i + 1}｜${t}。`).join('\n')
    },
  },
  // ── T5：越权处置义务句（结构化 id + vars；替代 `boundaryRules.escalation.forms`） ──
  obligationLine: {
    id: 'obligationLine', kind: 'judge', domain: 'record', form: 'obligationLine', context: 'value',
    family: 'agent',
    group: 'judge', primitive: 'scope',
    args: { id: { type: 'enum', of: ['record', 'recompute', 'restore', 'baseline'] }, vars: { type: 'string[]' } },
    // 判「义务 id 合法，且 record / restore 两式带齐变量」
    judge: (_v, a) => ['record', 'recompute', 'restore', 'baseline'].includes(String(a.id ?? ''))
      && (a.id === 'recompute' || a.id === 'baseline' || ((a.vars as string[]) ?? []).length > 0),
    render: (o) => {
      const vars = (o.vars as string[]) ?? []
      switch (String(o.id ?? '')) {
        case 'record':
          return `越权清单（${vars[0] ?? ''}）**由越权者写进本人产物**（只限「权限」段所列产物）。${vars[1] ?? ''}`
        case 'recompute':
          return '复算由独立于越权者的另一席完成（不得自证），复算结论随该席产物一并留档。'
        case 'restore':
          return `可复原（tracked）→ 复原命令由你给出、用户执行（禁 agent 自跑 ${vars.map((v) => `\`${v}\``).join(' / ')}）。`
        case 'baseline':
          return '不可复原（gitignored）→ 以轮初快照（本轮开始时记录的原文）为基线，能比对就比对，不能就明写「不可复原 + 缺失基线」。'
        default:
          return ''
      }
    },
  },
  // ── X3 申请 + X4 批 5：`order`（时序）类首个算子 —— 职责与冲突的「先后」陈述 ──
  sequenceStatement: {
    id: 'sequenceStatement', kind: 'judge', domain: 'record', form: 'sequenceStatement', context: 'value',
    family: 'agent',
    group: 'judge', primitive: 'order',
    args: { steps: { type: 'string[]' } },
    sayBy: 'statementTextSequence',
    // 判「步骤是否按声明先后给出」：只判结构化步骤表（非空）
    judge: (_v, a) => ((a.steps as string[]) ?? []).length > 0,
  },
  // ── X4 批 6：席描述（职责陈述）由判定算子出句 ──
  seatRoleStatement: {
    id: 'seatRoleStatement', kind: 'judge', domain: 'record', form: 'seatRoleStatement', context: 'value',
    family: 'agent',
    group: 'judge', primitive: 'scope',
    args: { markers: { type: 'string[]' } },
    sayBy: 'statementTextSeatRole',
    // 判「职责陈述是否声明了触发面或排除面」：只判结构化标记（至少一个）
    judge: (_v, a) => ((a.markers as string[]) ?? []).some((m) => typeof m === 'string' && m !== ''),
  },
  // ── S2：B 类降级后的 4 条出句算子（一句一算子；门 11 读 `judgedBy` 判载体有判定） ──
  statementTextEscalation: {
    id: 'statementTextEscalation', kind: 'text', domain: 'record', form: 'statementTextEscalation', context: 'record',
    family: 'agent',
    group: 'render', carries: 'logic', carriesWhat: '越界处置后处理句', judgedBy: ['escalationStatement'],
    args: { text: { type: 'string' }, modes: { type: 'string[]' } },
    textReason: 'logic-carrier',
    render: (o) => String(o.text ?? ''),
  },
  statementTextObligation: {
    id: 'statementTextObligation', kind: 'text', domain: 'record', form: 'statementTextObligation', context: 'record',
    family: 'agent',
    group: 'render', carries: 'logic', carriesWhat: '规则义务句', judgedBy: ['ruleObligationStatement'],
    args: { text: { type: 'string' }, markers: { type: 'string[]' } },
    textReason: 'logic-carrier',
    render: (o) => String(o.text ?? ''),
  },
  statementTextSequence: {
    id: 'statementTextSequence', kind: 'text', domain: 'record', form: 'statementTextSequence', context: 'record',
    family: 'agent',
    group: 'render', carries: 'logic', carriesWhat: '时序陈述句', judgedBy: ['sequenceStatement'],
    args: { text: { type: 'string' }, steps: { type: 'string[]' } },
    textReason: 'logic-carrier',
    render: (o) => String(o.text ?? ''),
  },
  statementTextSeatRole: {
    id: 'statementTextSeatRole', kind: 'text', domain: 'record', form: 'statementTextSeatRole', context: 'record',
    family: 'agent',
    group: 'render', carries: 'logic', carriesWhat: '职责陈述句', judgedBy: ['seatRoleStatement'],
    args: { text: { type: 'string' }, markers: { type: 'string[]' } },
    textReason: 'logic-carrier',
    render: (o) => String(o.text ?? ''),
  },
  // ── S3：C 类降级后的出句算子（全局规则句；判定在 globalRuleStatement，checks 走模型 allOf） ──
  statementTextGlobalRule: {
    id: 'statementTextGlobalRule', kind: 'text', domain: 'record', form: 'statementTextGlobalRule', context: 'record',
    family: 'agent',
    group: 'render', carries: 'logic', carriesWhat: '全局规则句', judgedBy: ['globalRuleStatement'],
    args: { text: { type: 'string' } },
    textReason: 'logic-carrier',
    render: (o) => String(o.text ?? ''),
  },
  // ── S4：A 类 3 条降级后的出句算子（句面由段取数后交此出句；判定留各 judge） ──
  statementTextPermissionTier: {
    id: 'statementTextPermissionTier', kind: 'text', domain: 'record', form: 'statementTextPermissionTier', context: 'record',
    family: 'agent',
    group: 'render', carries: 'logic', carriesWhat: '档位授权句', judgedBy: ['permissionTier'],
    args: { text: { type: 'string' } },
    textReason: 'logic-carrier',
    render: (o) => String(o.text ?? ''),
  },
  statementTextBan: {
    id: 'statementTextBan', kind: 'text', domain: 'record', form: 'statementTextBan', context: 'record',
    family: 'agent',
    group: 'render', carries: 'logic', carriesWhat: '禁止事项句', judgedBy: ['banStatement'],
    args: { text: { type: 'string' } },
    textReason: 'logic-carrier',
    render: (o) => String(o.text ?? ''),
  },
  statementTextRuleTrigger: {
    id: 'statementTextRuleTrigger', kind: 'text', domain: 'record', form: 'statementTextRuleTrigger', context: 'record',
    family: 'agent',
    group: 'render', carries: 'logic', carriesWhat: '规则触发句', judgedBy: ['ruleTriggerStatement'],
    args: { text: { type: 'string' } },
    textReason: 'logic-carrier',
    render: (o) => String(o.text ?? ''),
  },
  // ── frontmatter 段（P4 第一段）：三个取值算子，值全部来自模型字段或已有派生 ──
  fieldValue: {
    id: 'fieldValue', kind: 'text', domain: 'record', form: 'fieldValue', context: 'record',
    family: 'agent',
    group: 'value', carries: 'noun', carriesWhat: '字段值', nounSource: 'args.path',
    argsIn: { path: 'text', field: 'text' },
    args: { path: { type: 'path', required: true } },
    textReason: 'noun-only',
    render: (o, c) => String((c as PilotCtx).resolve(String(o.path)) ?? ''),
  },
  seatDescription: {
    id: 'seatDescription', kind: 'text', domain: 'record', form: 'seatDescription', context: 'record',
    family: 'agent',
    group: 'render', carries: 'logic', carriesWhat: '席职责描述', judgedBy: ['seat:description'],
    args: {},
    textReason: 'logic-carrier',
    render: (_o, c) => (c as PilotCtx).seatDescription?.() ?? '',
  },
  toolsList: {
    id: 'toolsList', kind: 'text', domain: 'record', form: 'toolsList', context: 'record',
    family: 'agent',
    group: 'value', carries: 'noun', carriesWhat: '工具清单', nounSource: 'seat.tools',
    args: {},
    textReason: 'noun-only',
    render: (_o, c) => ((c as PilotCtx).tools?.() ?? []).join(', '),
  },
  // ── 表格类段（P4 第二段）：结构在数据（section + table 头），行内容仍从 checklist / checkCriteria 派生 ──
  checklistTable: {
    id: 'checklistTable', kind: 'text', domain: 'array', form: 'checklistTable', context: 'record',
    family: 'agent',
    group: 'process', carries: 'logic', carriesWhat: '本席清单（判定项与取值）', judgedBy: ['checklist:items'],
    args: {},
    textReason: 'logic-carrier',
    render: (_o, c) => (c as PilotCtx).checklistTable?.() ?? '',
  },
  // ── 列表类段（P4 第三段）：每行一项，前缀由 `bullets` 布局给 ──
  neverItems: {
    id: 'neverItems', kind: 'text', domain: 'array', form: 'neverItems', context: 'record',
    family: 'agent',
    group: 'process', carries: 'logic', carriesWhat: '禁止项清单（含写权限禁令）', judgedBy: ['never'],
    args: {},
    textReason: 'logic-carrier',
    render: (_o, c) => ((c as PilotCtx).neverItems?.() ?? []).join('\n'),
  },
  outputsItems: {
    id: 'outputsItems', kind: 'text', domain: 'array', form: 'outputsItems', context: 'record',
    family: 'agent',
    group: 'value', carries: 'noun', carriesWhat: '产出清单', nounSource: 'model.outputs',
    args: {},
    textReason: 'noun-only',
    render: (_o, c) => ((c as PilotCtx).outputsItems?.() ?? []).join('\n'),
  },
  outputFormatBody: {
    id: 'outputFormatBody', kind: 'text', domain: 'record', form: 'outputFormatBody', context: 'record',
    family: 'agent',
    group: 'process', carries: 'logic', carriesWhat: '输出格式与校验项', judgedBy: ['outputFormat:checks'],
    args: {},
    textReason: 'logic-carrier',
    render: (_o, c) => (c as PilotCtx).outputFormatBody?.() ?? '',
  },
  // ── escalation 段（P4 第四段）：步骤与后处理正文，序号由 `steps` 布局给 ──
  escalationSteps: {
    id: 'escalationSteps', kind: 'text', domain: 'array', form: 'escalationSteps', context: 'record',
    family: 'agent',
    group: 'process', carries: 'logic', carriesWhat: '越界处置步骤', judgedBy: ['sequenceStatement'],
    args: {},
    textReason: 'logic-carrier',
    render: (_o, c) => ((c as PilotCtx).escalationSteps?.() ?? []).join('\n'),
  },
  escalationAftermath: {
    id: 'escalationAftermath', kind: 'text', domain: 'record', form: 'escalationAftermath', context: 'record',
    family: 'agent',
    group: 'process', carries: 'logic', carriesWhat: '越界处置后处理', judgedBy: ['escalationStatement'],
    args: {},
    textReason: 'logic-carrier',
    render: (_o, c) => (c as PilotCtx).escalationAftermath?.() ?? '',
  },
  // ── 席描述（P4 收尾段）：把 16 席的 `parts` 模板迁到节点树，句框在算子、填槽取模型字段 ──
  // 列表节点身份（B1）：类型写进身份（`out`），不写参数——这是「两种合法读法」的收敛点
  objectList: {
    id: 'objectList', kind: 'text', domain: 'record', form: 'objectList', context: 'record',
    family: 'agent',
    group: 'render', carries: 'logic', carriesWhat: '并列列举', judgedBy: ['trigger:id'],
    // 两种来源形态：`path` 指向触发表；`of` 收裸字符串列举（B1 迁移的 `duty.action.objects`）
    args: { path: { type: 'path' }, of: { type: 'string[]' } },
    out: 'andList',
    textReason: 'logic-carrier',
    render: (o, c) => listTextsOf(o, c as PilotCtx).join('、'),
  },
  choiceList: {
    id: 'choiceList', kind: 'text', domain: 'record', form: 'choiceList', context: 'record',
    family: 'agent',
    group: 'render', carries: 'logic', carriesWhat: '择一列举', judgedBy: ['trigger:id'],
    // 两种来源形态：`path` 指向触发表；`of` 收裸字符串列举（与 `objectList` 同口径）
    args: { path: { type: 'path' }, of: { type: 'string[]' } },
    out: 'orList',
    textReason: 'logic-carrier',
    // 「前段顿号 + 末位或」的唯一实现入口（切片本体在 `orJoin`）
    render: (o, c) => orJoin(listTextsOf(o, c as PilotCtx)),
  },
  // 具名式触发的短语表：`trigger.id` → `shared.triggerPhrases`（缺表项时退回 id）
  triggerPhrases: {
    id: 'triggerPhrases', kind: 'text', domain: 'record', form: 'triggerPhrases', context: 'record',
    family: 'agent',
    group: 'render', carries: 'logic', carriesWhat: '触发短语', judgedBy: ['trigger:id'],
    args: {
      path: { type: 'path', required: true },
    },
    textReason: 'logic-carrier',
    render: (o, c) => orJoin(listTextsOf(o, c as PilotCtx)),
  },
  // 取证通读席：句式取 `triggerPhrases` 的 `full-read`，括号内为本席触发短语
  readingBrief: {
    id: 'readingBrief', kind: 'text', domain: 'record', form: 'readingBrief', context: 'record',
    family: 'agent',
    group: 'render', carries: 'logic', carriesWhat: '取证通读触发', judgedBy: ['trigger:id'],
    argsIn: { path: 'andList' }, out: 'text',
    args: { path: { type: 'path', required: true } },
    textReason: 'logic-carrier',
    render: (o, c) => {
      const ctx = c as PilotCtx
      const ts = (ctx.resolve(String(o.path)) as { id: string; text?: string }[] | undefined) ?? []
      const phrases = ts.map((x) => String(x.text || ctx.label('triggerPhrases', String(x.id))))
      const sentence = ctx.label('triggerPhrases', 'full-read')
      return `${sentence}（${phrases.join('、')}）`
    },
  },
  // 评议席：句框唯一承载整句，列举来自子节点（`choiceList` 或 `objectList`），整句字形不变
  occasionBrief: {
    id: 'occasionBrief', kind: 'text', domain: 'record', form: 'occasionBrief', context: 'flow',
    family: 'agent',
    group: 'render', carries: 'logic', carriesWhat: '评议触发', judgedBy: ['trigger:id'],
    args: { of: { type: 'opNode', required: true } },
    argsIn: { of: 'orList' },
    out: 'text',
    textReason: 'logic-carrier',
    render: (_o, c) => `当议会评审需要${kidTexts(c as RenderCtx).join('')}`,
  },
  // 测试设计席：`{触发短语}` + 不用于范围（边界话由 `duty.notFor` 出，触发短语仍取数据）
  sdetBrief: {
    id: 'sdetBrief', kind: 'text', domain: 'record', form: 'sdetBrief', context: 'record',
    family: 'agent',
    group: 'render', carries: 'logic', carriesWhat: '测试设计触发与不用于范围', judgedBy: ['trigger:id', 'duty:notFor'],
    argsIn: { path: 'andList' }, out: 'text',
    args: { path: { type: 'path', required: true } },
    textReason: 'logic-carrier',
    render: (o, c) => {
      const ctx = c as PilotCtx
      const ts = (ctx.resolve(String(o.path)) as { id: string; text?: string }[] | undefined) ?? []
      const phrases = ts.map((x) => String(x.text || ctx.label('triggerPhrases', String(x.id))))
      const head = phrases.join('、')
      const notFor = ((ctx.model?.()?.duty ?? {}) as { notFor?: { items?: string[]; routeTo?: string } }).notFor
      if (!notFor || !Array.isArray(notFor.items) || notFor.items.length === 0) return head
      const items = notFor.items.map((id) => ctx.label('notForPhrases', String(id))).join('、')
      return [head, `${ctx.label('notForPhrases', 'lead')}${items}（那走 ${String(notFor.routeTo)}）`].join('；')
    },
  },
  // ── rule 卡面（P4 rule 段）：标题 / 触发行 / 义务块 / 定义块 / 另见落点块 ──
  ruleTitle: {
    id: 'ruleTitle', kind: 'text', domain: 'record', form: 'ruleTitle', context: 'record',
    family: 'rule',
    group: 'value', carries: 'noun', carriesWhat: '规则标题', nounSource: 'rule.title',
    args: {},
    textReason: 'noun-only',
    render: (_o, c) => (c as PilotCtx).ruleTitle?.() ?? '',
  },
  ruleTriggerLine: {
    id: 'ruleTriggerLine', kind: 'text', domain: 'record', form: 'ruleTriggerLine', context: 'record',
    family: 'rule',
    group: 'process', carries: 'logic', carriesWhat: '规则触发行', judgedBy: ['rule:trigger'],
    args: {},
    textReason: 'logic-carrier',
    render: (_o, c) => (c as PilotCtx).ruleTriggerLine?.() ?? '',
  },
  ruleObligationsBlock: {
    id: 'ruleObligationsBlock', kind: 'text', domain: 'array', form: 'ruleObligationsBlock', context: 'record',
    family: 'rule',
    group: 'process', carries: 'logic', carriesWhat: '规则义务块', judgedBy: ['rule:obligations'],
    args: {},
    textReason: 'logic-carrier',
    render: (_o, c) => (c as PilotCtx).ruleObligationsBlock?.() ?? '',
  },
  ruleGlossBlock: {
    id: 'ruleGlossBlock', kind: 'text', domain: 'array', form: 'ruleGlossBlock', context: 'record',
    family: 'rule',
    group: 'value', carries: 'noun', carriesWhat: '规则定义块', nounSource: 'rule.gloss',
    args: {},
    textReason: 'noun-only',
    render: (_o, c) => (c as PilotCtx).ruleGlossBlock?.() ?? '',
  },
  ruleMetaBlock: {
    id: 'ruleMetaBlock', kind: 'text', domain: 'record', form: 'ruleMetaBlock', context: 'record',
    family: 'rule',
    group: 'value', carries: 'noun', carriesWhat: '规则另见落点块', nounSource: 'rule.meta',
    args: {},
    textReason: 'noun-only',
    render: (_o, c) => (c as PilotCtx).ruleMetaBlock?.() ?? '',
  },
}

// ── 组合算子（spec §4.5 / PRD §3.3 R1–R4）：只聚合真值、只出连接词，可任意嵌套 ──

const kidsOf = (ctx: RenderCtx): Kid[] => ctx.kids ?? []
const kidTexts = (ctx: RenderCtx): string[] => kidsOf(ctx).map((k) => k.text).filter((t) => t !== '')
/** 子文本按连接词相连；空子文本不参与（避免「且 且」这类幽灵连接） */
const joinKids = (ctx: RenderCtx, sep: string): string => kidTexts(ctx).join(sep)

/** 列表节点取词（唯一实现）：`of` 裸列举直取；`path` 指向的触发表 → 文本，`text` 缺省时退回词表标签 */
const listTextsOf = (o: OpArg, ctx: PilotCtx): string[] => {
  if (Array.isArray(o.of)) return o.of.map(String)
  const ts = (ctx.resolve(String(o.path)) as { id: string; text?: string }[] | undefined) ?? []
  return ts.map((x) => String(x.text || ctx.label('triggerPhrases', String(x.id))))
}

/** 「前段顿号 + 末位或」唯一实现：`triggerPhrases` 与 `choiceList` 共用，切片只此一处 */
const orJoin = (phrases: string[]): string =>
  phrases.length > 1 ? `${phrases.slice(0, -1).join('、')}或${phrases.at(-1)}` : String(phrases[0] ?? '')

const composeOp = (
  id: string,
  compose: ComposeKind,
  args: ArgSchema,
  render: (a: OpArg, ctx: RenderCtx) => string,
  judge: (v: JudgeInput) => boolean,
): OpSpec => ({ id, kind: 'judge', domain: 'array', context: 'flow', form: id, args, family: 'both', group: 'compose', primitive: undefined, compose, label: () => '', fn: judge, judge, render, argsIn: { of: 'judge' }, out: 'judge' })

// 四个聚合实现各自独立：判据 6 用 `judge.toString()` 做指纹，共用一个闭包会被判成重复实现。
// 形参按 `JudgeInput` 收（组合层的实参恒为 `walk` 的 `kids.map(verdict)`）；非数组即不成立。
const allJudge = (v: JudgeInput): boolean => Array.isArray(v) && v.every((x) => x === true)
const anyJudge = (v: JudgeInput): boolean => Array.isArray(v) && v.some((x) => x === true)
const oneJudge = (v: JudgeInput): boolean => Array.isArray(v) && v.filter((x) => x === true).length === 1
const notJudge = (v: JudgeInput): boolean => !(Array.isArray(v) && v[0] === true)

const COMPOSE_TABLE: Record<string, OpSpec> = {
  allOf: composeOp('allOf', 'all', { of: { type: 'opNodeList', required: true } }, (_a, ctx) => joinKids(ctx, '且'), allJudge),
  anyOf: composeOp('anyOf', 'any', { of: { type: 'opNodeList', required: true } }, (_a, ctx) => joinKids(ctx, '或'), anyJudge),
  oneOf: composeOp('oneOf', 'one', { of: { type: 'opNodeList', required: true } }, (_a, ctx) => {
    const ts = kidTexts(ctx)
    return ts.length ? `只能其一：${ts.join('、')}` : ''
  }, oneJudge),
  // 子算子的否定文案由它自己给（`renderNeg`）；自身不产生字面量否定词
  not: composeOp('not', 'not', { of: { type: 'opNode', required: true } }, (a, ctx) => {
    const kid = a.of as OpArg | undefined
    const spec = kid?.op ? (OPERATORS[kid.op] as { renderNeg?: (x: never, c: RenderCtx) => string } | undefined) : undefined
    const neg = spec?.renderNeg?.(kid?.args as never, ctx)
    return typeof neg === 'string' ? neg : ''
  }, notJudge),
}

// ── 单表与派生视图（spec §8.3 / §9.3 P1b-E1） ──

/** 两侧条目的联合面：门只读两侧共有的登记字段 */
export type OpEntry = OpSpec | AgentOpSpec | TextOpSpec

/** 唯一算子表：`eq` 标 `both`，其余各归一族 */
export const OPERATORS: Record<string, OpEntry> = { ...RULE_TABLE, ...AGENT_TABLE, ...PILOT_TABLE, ...COMPOSE_TABLE }

/**
 * L1 48 条的入参基类（spec §6.1）：逐条按**实测 v 类型**声明（`resolveValue` 取到的是字段值，不是整记录）。
 * 分母 = `kind==='judge' && group==='judge' && !compose`；text 28 条与 compose 4 条不声明。
 * 并列形态用于同一算子在调用点收到不同基类的情况（如 `fieldEnumIn` 既收单值也收数组）。
 */
export const ACCEPTS_BY_OP: Readonly<Record<string, Accepts>> = {
  // rule 侧 14
  eq: ['string', 'number', 'boolean'],
  nonEmpty: 'string',
  // rule 侧实测 v 类型：`containsAny` / `notContains` 收的是命令串与锚串（标量），
  // `startsWithAny` 对单值按 `norm()` 归一，故三种并列声明（M4 运行时守卫按此判）。
  containsAny: ['string', 'string[]'],
  notContains: ['string', 'string[]'],
  startsWithAny: ['string', 'string[]'],
  matches: 'string',
  gt: 'number',
  gte: 'number',
  lt: 'number',
  lte: 'number',
  countEq: ['string[]', 'number[]', 'record[]'],
  includesAll: ['string[]', 'number[]'],
  includesAny: ['string[]', 'number[]'],
  notForbiddenCommand: 'string',
  // agent 侧 34
  fieldNonEmpty: 'string',
  fieldEmpty: 'string',
  fieldEnumIn: ['string', 'string[]'],
  fieldsEq: 'record',
  eachCarries: 'record[]',
  allExist: 'string[]',
  coversAll: 'string[]',
  setSubset: 'string[]',
  lineExists: 'string',
  lineAbsent: 'string',
  quoteInLine: 'record',
  countGte: ['string[]', 'number[]', 'record[]'],
  distinctGte: 'record[]',
  whenEq: ['string', 'number', 'boolean'],
  whenEmpty: 'string',
  eachHas: ['string', 'string[]'],
  fieldMissing: ['string', 'number', 'boolean', 'record'],
  fieldNeq: 'record',
  fieldTrue: 'boolean',
  fieldNotIn: ['string', 'number', 'boolean'],
  textMatches: 'string',
  refExists: 'string',
  workKind: 'string',
  reviewKind: 'string',
  permissionTier: 'string',
  permissionWrite: 'string',
  permissionCommand: 'string',
  banStatement: 'string',
  globalRuleStatement: 'record',
  escalationStatement: 'record',
  ruleTriggerStatement: 'string',
  ruleObligationStatement: 'record',
  sequenceStatement: 'record',
  seatRoleStatement: 'record',
  // T1 政策层固定句式（判的是句子串，故收 string；writeFallback 判布尔参数）
  writeOwnerRule: 'string',
  fixedProhibition: 'string',
  detectionBlindText: 'string',
  writeForbid: 'string',
  writeFallback: 'boolean',
  detectionCmd: 'string',
  permissionPart: 'string',
  banPart: 'string',
  dutyTrigger: 'string',
  capabilityAction: 'string',
  dutyConstraint: 'string',
  conflictPriority: 'string',
  conflictCase: 'string',
  mustTimingLine: 'string',
  globalRuleLine: 'string',
  landingLine: 'string',
  mustItems: 'string',
  obligationLine: 'string',
}

// 装配：写回算子自身（保持 agent 侧仍可直接调用；`AGENT_OPS[id] === OPERATORS[id]` 不变）
for (const [id, form] of Object.entries(ACCEPTS_BY_OP)) {
  const spec = OPERATORS[id]
  if (spec) spec.accepts = form
}

const pickOps = <T>(f: (o: OpEntry) => boolean): Record<string, T> =>
  Object.fromEntries(Object.entries(OPERATORS).filter(([, o]) => f(o))) as Record<string, T>

/** rule 侧视图：同一批对象（`RULE_OPS[k] === OPERATORS[k]`），导出名与调用面不变；组合算子不进 rule 求值面 */
export const RULE_OPS = pickOps<OpSpec>((o) => o.family !== 'agent' && o.kind === 'judge' && !o.compose)
/** agent 侧渲染视图：22 条 agent 算子，保持可调用（`AGENT_OPS[id](o, ctx)`）；试点 text 不进渲染面 */
export const AGENT_OPS = pickOps<AgentOpSpec>((o) => o.family === 'agent' && o.kind === 'judge' && typeof o === 'function')

/** 算子 id 的联合类型（新增算子后自动收进来） */
type RuleOpId = keyof typeof RULE_OPS
type AgentOpId = keyof typeof AGENT_OPS

/** 实现指纹：抓「函数逐字相同、form 不同」的重复（spec §8.3 判据 6） */
const fp = (f: (...a: never[]) => JudgeInput): string =>
  'sha256:' + createHash('sha256').update(f.toString()).digest('hex').slice(0, 16)

/**
 * 正交门 8 条判据（spec §8.3）：context 枚举 / text 理由 / 等价证据 / 三维重复 / 实现指纹重复 / form→render 一对一。
 * 只判结构重复，不声称语义等价（spec §8.3 能力边界）。
 */
export function assertOrthogonal(ops: Record<string, OpEntry> = OPERATORS, cases: CaseTable = {}): string[] {
  const out: string[] = []
  const list = Object.entries(ops)
  for (let i = 0; i < list.length; i++) {
    const [ai, a] = list[i]
    if (!['value', 'record', 'flow'].includes(a.context)) out.push(`BAD_ARG:${ai}.context`)
    if (a.kind === 'text' && !a.textReason) out.push(`BAD_ARG:${ai}.textReason`)
    if (a.equivalentTo && verifyCases(cases, a.equivalentTo.cases).length) out.push(`BAD_ARG:${ai}.equivalentTo`)
    for (let j = i + 1; j < list.length; j++) {
      const [bi, b] = list[j]
      if (a.equivalentTo?.id === bi || b.equivalentTo?.id === ai) continue
      if (a.kind === 'text' || b.kind === 'text') continue
      if (a.domain === b.domain && a.context === b.context && a.form === b.form) out.push(`OP_DUPLICATE:${ai},${bi}`)
      else if (a.domain === b.domain && a.context === b.context && a.judge && b.judge && fp(a.judge) === fp(b.judge)) {
        out.push(`OP_DUPLICATE:${ai},${bi}`)
      } else if (a.form === b.form) {
        // 判据 7：一个 form 只能对应一个 render；同 form 同 render = 重复，同 form 异 render = 登记错
        if (fp(a.render as (...x: never[]) => JudgeInput) === fp(b.render as (...x: never[]) => JudgeInput)) out.push(`OP_DUPLICATE:${ai},${bi}`)
        else out.push(`BAD_ARG:${bi}.form`)
      }
    }
  }
  return out
}

/** 判据 8 的观测位读取面：只看 `op` 一个键 */
interface ObsSite { op?: string }
/** 判据 8 的模型视图：四类观测位（criterion / 谓词槽 / 输出格式 / 记录形态） */
interface ObsModelView {
  checkCriteria?: Record<string, { observable?: ObsSite[] }>
  predicates?: Record<string, { slots?: ObsSite[]; guard?: ObsSite }>
  outputFormat?: { checks?: { observable?: ObsSite }[] }
  records?: Record<string, { shape?: { when?: ObsSite }[] }>
}

/** 判据 8：四类 observable 路径只许 judge 算子（`kind:'text'` 出现在观测位置即红） */
export function assertObsOnlyJudge(model: ObsModelView, ops: Record<string, OpEntry> = OPERATORS): string[] {
  const out: string[] = []
  const seen = (o: ObsSite, path: string) => {
    const op = o.op
    if (op && ops[op]?.kind === 'text') out.push(`BAD_ARG:${path}:text-op`)
  }
  for (const [k, c] of Object.entries(model.checkCriteria ?? {})) (c.observable ?? []).forEach((o, i) => seen(o, `checkCriteria.${k}.observable[${i}]`))
  for (const [k, p] of Object.entries(model.predicates ?? {})) {
    ;(p.slots ?? []).forEach((o, i) => seen(o, `predicates.${k}.slots[${i}]`))
    if (p.guard) seen(p.guard, `predicates.${k}.guard`)
  }
  ;(model.outputFormat?.checks ?? []).forEach((c, i) => { if (c.observable) seen(c.observable, `outputFormat.checks[${i}].observable`) })
  for (const [k, r] of Object.entries(model.records ?? {})) (r.shape ?? []).forEach((s, i) => { if (s.when) seen(s.when, `records.${k}.shape[${i}].when`) })
  return out
}
