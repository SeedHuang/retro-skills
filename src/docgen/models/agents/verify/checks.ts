// agent 领域校验体（自 verify-models.mjs 迁入）：富报告 + infra checks(ctx) 适配
import { readFileSync, existsSync } from 'node:fs'
import { join, dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { tierOfCapabilities, TIERS } from '../../../builders/agents/policy/definitions/tiers.ts'
import { SEAT_POLICY } from '../../../builders/agents/policy/seat-policy.ts'
import { ReviewerModel, AuditorModel, RespondentModel } from '../types/derived.ts'
import { BaseModel } from '../types/base.ts'
import { assertKnownOps } from './operators.ts'
import { expand, shared as defaultShared, skillsRoot } from './expand.ts'
import { AGENT_OPS, GUARD_POINT_AGENT, type ValueBase, type ValueRecord, type InputRecord, type RenderCtx } from '../../shared/operators.ts'
import { visit, type WalkCtx } from '../../shared/walk.ts'

const here = dirname(fileURLToPath(import.meta.url))
// 代码在 src/、模型数据在 data/docgen/（B2b-2）
const models = resolve(here, '../../../../../data/docgen/models/agents/jsons')
const load = <T>(p: string): T => JSON.parse(readFileSync(p, 'utf8')) as T

// ── 类型面：只描述模型 / 共享层 / 富报告的形状（数据来自 JSON），判定与文案一字不动 ──
/** 规则落点对象 */
interface RuleTarget {
  object?: string
}

/** 规则条目（`rules.must` / `rules.never`）：判据名 + 落点对象 + 适用席 */
interface RuleEntry {
  id?: string
  criterion?: string
  targets?: RuleTarget[]
  appliesWhen?: string | string[]
}

/** 权限组（`permissionGroups[*]`）：文案 + 可观测信号 / 残余 */
interface GroupEntry {
  label?: string
  signal?: ValueBase
  residual?: ValueBase
}

/** 共享层（`_shared.json`）：`expand` 要的五段 + 本模块读的文案映射 */
interface SharedView {
  rules: { must: RuleEntry[]; never: RuleEntry[] }
  predicates: Record<string, RuleEntry>
  records: Record<string, RuleEntry>
  forms: Record<string, FormEntry>
  timing: { default: ValueRecord }
  placeholders?: Record<string, string>
  permissionGroups?: Record<string, GroupEntry>
  actions?: Record<string, string>
  objectKinds?: Record<string, string>
  perspectives?: Record<string, string>
  schedules?: Record<string, string>
  triggerPhrases?: Record<string, string>
  /** 枚举表：`valuesRef` 指向这里，供 `fieldEnumIn` 取合法取值 */
  enums?: Record<string, { values?: string[] }>
}

/** 观测点（observable）：`op` 决定读哪些参数；模型侧枚举写作 `values` / `valuesRef` */
interface Observable {
  op: string
  /** 取值引用：`record.<id>` / `record.<id>.<field>` */
  of?: string
  values?: string[]
  valuesRef?: string
  within?: string
  withinField?: string
}

/** 谓词（`predicates[*]`）：正反短语 + 槽 + 例外 */
interface PredicateEntry {
  ok: string
  bad: string
  slots?: Observable[]
  guard?: Observable
}

/** 记录来源段（`records[*].source`）：描述式与模板式两型 */
interface SourceEntry {
  kind?: string
  template?: string
  text?: string
}

/** 记录（`records[*]`）：本模块只读来源段 */
interface RecordEntry {
  source?: SourceEntry
}

/** 形式（`forms[*]`）：落点模板 */
interface FormEntry {
  path?: string
}

/** 技能模板（`templates[*]`）：技能名 */
interface TemplateEntry {
  skill?: string
}

/** J1 案例（`positive` / `positives`）：输入夹具 + 期望 */
interface CaseEntry {
  input?: InputRecord
  expect?: string
}

/** 校验判据（`checkCriteria[*]`）：判定动作 + 观测点 + 正反例 */
interface CriterionEntry {
  action: string
  observable?: Observable[]
  positive?: CaseEntry
  positives?: CaseEntry[]
}

/** 产物条目（`outputs.items[*]`）：落点 artifact id */
interface OutputItem {
  artifact: string
}

/** 输出格式校验项（`outputFormat.checks[*]`）：带手写 `text` 即违规 */
interface OutputCheck {
  id?: string
  observable?: Observable
}

/** 输出格式（`outputFormat`） */
interface OutputFormatEntry {
  checks?: OutputCheck[]
  requiredFields?: { id?: string }[]
}

/** 权限槽（`permissions.*`）：允许清单 + 禁写形态 */
interface PermissionSlot {
  allow?: string[]
  forbid?: string[]
  forbidForms?: string[]
}

/** 权限（`permissions`）：动作 / 写 / 命令三面 */
interface PermissionsEntry {
  action?: PermissionSlot
  write?: PermissionSlot
  command?: PermissionSlot
}

/** 触发声明（`seat.triggers[*]`）：元素式或具名式 */
interface TriggerEntry {
  id: string
  text?: string
  objects?: string[]
  perspective?: string
  action?: string
  timing?: ValueBase
  schedule?: string
}

/** 席（`seat`）：本模块读 id / tier / artifacts / triggers */
interface SeatEntry {
  id: string
  tier?: string
  artifacts?: string[]
  triggers?: TriggerEntry[]
}

/** 落点模式（`duty.action`）：`file` 必须带 label */
interface LandingEntry {
  landingMode?: string
  landingLabel?: string
}

/** 职责（`duty`） */
interface DutyEntry {
  action: LandingEntry
}

/** 边界（`boundary`）：三型（policy / literal / default） */
interface BoundaryEntry {
  kind?: string
  text?: string
}

/** 本席清单条目（`checklist.items[*]`） */
interface ChecklistItemEntry {
  no?: number
  category: string
  criterion: string
}

/** 全局规则（`globalRules[*]`）：正文 + 观测点 */
interface GlobalRuleEntry {
  id?: string
  text?: string
  checks?: ValueBase
}

/** 越界处置（`escalation`）：本模块只读标题 */
interface EscalationEntry {
  title?: string
}

/** 展开后的本席模型（`expand()` 的产出）：必读七段 + 其余段按需取 */
interface ModelView {
  seat: SeatEntry
  must: RuleEntry[]
  never: RuleEntry[]
  predicates: Record<string, PredicateEntry>
  records: Record<string, RecordEntry>
  forms: Record<string, FormEntry>
  timing: ValueRecord
  permissions?: PermissionsEntry
  boundary?: BoundaryEntry | null
  duty?: DutyEntry
  outputs?: { items?: OutputItem[] }
  checklist?: { items?: ChecklistItemEntry[] }
  checkCriteria?: Record<string, CriterionEntry>
  templates?: Record<string, TemplateEntry>
  outputFormat?: OutputFormatEntry | null
  globalRules?: GlobalRuleEntry[]
  escalation?: EscalationEntry | null
  modelType?: string
  defaultLanding?: string | null
}

/** 基线快照（`_baseline.json`）：只比 4 段 */
interface BaselineView {
  must: RuleEntry[]
  never: RuleEntry[]
  predicates: Record<string, PredicateEntry>
  records: Record<string, RecordEntry>
}

/** `report()` 的选项：共享层 / 模型路径 / 是否跳过基线比对 */
interface ReportOptions {
  shared?: SharedView
  modelPath?: string
  baseline?: boolean
}

/** 富报告（键集合与旧 `verify()` 一致：CLI / 测试按此取数） */
export interface ReportView {
  name: string
  tier: string | undefined
  tierBad: string
  boundaryBad: string
  escalationTitleBad: string
  modelType: string | null
  typeErr: string
  landingBad: string
  writeTierBad: string
  must: number
  never: number
  pred: number
  rec: number
  errs: string[]
  ownFail: string[]
  policyDiff: boolean
  modelFiles: (string | null | undefined)[]
  policyFiles: string[]
  pathUndefined: string[]
  actionConflict: string[]
  unknownAction: string[]
  permOrphan: string[]
  permUnobservable: string[]
  titleDrifts: string[]
  pathBad: string[]
  skillBad: string[]
  triggerBad: string[]
  actionBad: string[]
  unknownOp: string[]
  unknownKey: string[]
  noCase: string[]
  outputTextHandwritten: (string | undefined)[]
  writeScopeBad: string
  outputUnwritable: (string | undefined)[]
  cardRuleLeak: (string | undefined)[]
}

/** 策略条目（`seat-policy`）：三键配置 */
interface PolicyEntry {
  capabilities: string[]
  allowGroups?: string[]
  artifacts?: string[]
}

/** infra checks(ctx) 的入参面：本模块只读 id / modelPath / shared（共享层按本域视图在入口收窄） */
interface VerifyContext {
  id: string
  modelPath: string
  shared?: object
}

// 索引视图：两张表的键在数据侧是字面量，运行期按席 slug / 档名（字符串）取用
const POLICY_TABLE: Record<string, PolicyEntry> = SEAT_POLICY
const TIER_TOOLS: Record<string, string[]> = TIERS

const MODEL_CLASSES = [ReviewerModel, AuditorModel, RespondentModel]

// 共享层默认值（`_shared.json`）：`expand` 的入参只声明五段，文案映射由本模块按需取用
const DEFAULT_SHARED: SharedView = defaultShared as SharedView
const PH: Record<string, string> = DEFAULT_SHARED.placeholders || {}
const PH_RE = /\{([a-zA-Z][\w-]*)\}/g

function collectOps(node: ValueBase | null | undefined): string[] {
  if (!node || typeof node !== 'object') return []
  const n = node as ValueRecord
  const ops: string[] = []
  if (typeof n.op === 'string') ops.push(n.op)
  for (const v of Object.values(n)) {
    if (Array.isArray(v)) v.forEach((x) => ops.push(...collectOps(x)))
    else if (v && typeof v === 'object') ops.push(...collectOps(v))
  }
  return ops
}

function checkTemplate(tpl: string | undefined, ph: Record<string, string> = PH) {
  const found = [...String(tpl).matchAll(PH_RE)].map((m) => m[1])
  if (found.some((p) => !ph[p])) return 'PlaceholderUndeclared'
  if (String(tpl).startsWith('/')) return 'PathAbsolute'
  if (String(tpl).includes('..')) return 'PathEscape'
  return null
}

const ACTION_OPS: Record<string, string[]> = {
  verify: ['fieldNonEmpty', 'fieldEmpty', 'fieldEnumIn', 'allExist', 'eachCarries', 'whenEmpty', 'fieldTrue', 'lineExists', 'quoteInLine', 'setSubset', 'coversAll', 'fieldMissing', 'fieldNeq', 'eachHas'],
  recount: ['fieldsEq', 'countGte'],
  spotCheck: ['lineExists'],
  replay: ['fieldsEq', 'quoteInLine'],
  compare: ['fieldsEq', 'quoteInLine', 'setSubset'],
}

// 观测算子全集已由 `shared/operators.ts` 的 `AGENT_OPS` 承载（渲染与登记同源，不再另存一份 id 列表）。

const TITLE_ASSERT: Record<string, string[]> = {
  可复算: ['quoteInLine', 'lineExists'],
  可理解: [],
  闭环: [],
  可判定: [],
  充分: ['countGte'],
  多源: ['distinctGte'],
  完整: ['fieldMissing', 'allExist', 'coversAll'],
}

function titleDrift(text: string, ops: string[]): string[] {
  const bad: string[] = []
  for (const [word, allowed] of Object.entries(TITLE_ASSERT)) {
    if (!text.includes(word)) continue
    if (!allowed.length || !allowed.some((o) => ops.includes(o))) bad.push(word)
  }
  return bad
}

const pick = (r: RuleEntry, id: string) => r.appliesWhen === '*' || (Array.isArray(r.appliesWhen) && r.appliesWhen.includes(id))
const policyOf = (id: string) => (Object.hasOwn(SEAT_POLICY, id) ? POLICY_TABLE[id] : SEAT_POLICY.__default__)
const baseName = (p: string | undefined) => String(p || '').split('/').pop()

/**
 * 观测点判定上下文：判定走 `walk` 的唯一入口（不再直调 `spec.judge`），
 * `input` 交给运行时入参守卫（spec §8.1）——否则 agent 侧的入参类型失败面在真实运行里永不触发。
 * 句面只借四个标签面（`AgentOpCtx`），不参与判定。
 */
function walkCtxOf(input: InputRecord): WalkCtx {
  const renderCtx: Partial<RenderCtx> = {
    recLabel: (id) => String(id ?? ''),
    fieldLabel: (_rec, f) => String(f ?? ''),
    vocab: (_t, k) => k,
  }
  const ctx: WalkCtx = {
    knownOp: (id) => !!AGENT_OPS[id],
    opSchema: (id) => AGENT_OPS[id]?.args,
    vocab: (_t, k) => k,
    refs: {},
    input,
    renderCtx,
  }
  // 嵌套观测点（`whenEq.then` / `whenEmpty.then`）仍走同一个 `visit`
  renderCtx.renderObs = (o) => {
    const { op, ...args } = o
    return visit({ op, args } as never, ctx).text
  }
  return ctx
}

/** 富报告：键集合与旧 verify() 一致（CLI / 测试按此取数） */
export function report(name: string, opts: ReportOptions = {}): ReportView {
  const sh = opts.shared || DEFAULT_SHARED
  const PGx = sh.permissionGroups || {}
  const PHx = sh.placeholders || {}
  const exp = expand<ModelView>(opts.modelPath || join(models, name, 'index.json'), sh)
  // 未知键（spec §5 / TC-07）：只认 BaseModel.fields 里登记过的顶层键。
  // 读原始模型而非展开结果：展开会注入 shared 的顶层键（vocab / triggerPhrases 等），那是派生量不是作者键。
  const knownKeys = new Set(Object.keys(BaseModel.fields))
  const unknownKey = Object.keys(load<ValueRecord>(opts.modelPath || join(models, name, 'index.json')))
    .filter((k) => !knownKeys.has(k))
  // baseline:false = 草稿模型没有基线，跳过比对（比对对象退化为自身，恒等）
  const base: BaselineView = opts.baseline === false
    ? { must: exp.must, never: exp.never, predicates: exp.predicates, records: exp.records }
    : load(join(models, name, '_baseline.json'))
  const eq = (a: object, b: object) => JSON.stringify(a) === JSON.stringify(b)
  const errs: string[] = []
  if (!eq(exp.must, base.must)) errs.push('must')
  if (!eq(exp.never, base.never)) errs.push('never')
  if (!eq(exp.predicates, base.predicates)) errs.push('predicates')
  for (const k of Object.keys(base.records)) {
    if (!exp.records[k]) errs.push('record-lost:' + k)
    else if (!eq(exp.records[k], base.records[k])) errs.push('record-diff:' + k)
  }

  const perm = exp.permissions || {}
  const pAction = perm.action || {}
  const actionConflict = (pAction.allow || []).filter((a) => (pAction.forbid || []).includes(a))
  const unknownAction = [...(pAction.allow || []), ...(pAction.forbid || [])].filter((a) => !sh.actions || !sh.actions[a])
  const permOrphan = (pAction.forbid || []).filter((a) => !PGx[a] && !sh.actions?.[a])
  const permUnobservable = (pAction.forbid || []).filter((a) => PGx[a] && !PGx[a].signal && !PGx[a].residual)

  const own = new Set(exp.seat.artifacts || [])
  const ownFail: string[] = []
  for (const id of perm.write?.allow || []) if (!own.has(id)) ownFail.push('write:' + id)
  const ids = [...(perm.write?.allow || []), ...(perm.command?.allow || []), ...(perm.write?.forbidForms || []), ...(perm.command?.forbidForms || [])]
  for (const id of ids) if (!exp.forms[id]) ownFail.push('form:' + id)

  const policy = policyOf(exp.seat.id)
  const tier = tierOfCapabilities(policy.capabilities)
  const modelTier = exp.seat?.tier
  const tierBad = modelTier === tier ? '' : `TIER_MISMATCH model=${modelTier} policy=${tier}`
  const b = exp.boundary || {}
  const boundaryBad =
    !['policy', 'literal', 'default'].includes(b.kind as string) ? `BOUNDARY_KIND_UNKNOWN ${b.kind}`
    : b.kind === 'literal' && (typeof b.text !== 'string' || b.text.trim() === '') ? 'BOUNDARY_TEXT_MISSING'
    : b.kind === 'literal' && b.text !== b.text!.trim() ? 'BOUNDARY_TEXT_WHITESPACE'
    : b.kind === 'policy' && !(TIER_TOOLS[tier as string] || []).includes('Write') ? 'BOUNDARY_POLICY_NONWRITER'
    : ''
  const pathUndefined: string[] = []
  const modelFiles = [...own].map((id) => {
    const p = exp.forms[id]?.path
    if (!p) { pathUndefined.push(id); return null }
    return baseName(p)
  }).filter(Boolean).sort()
  const policyFiles = [...(policy.artifacts || [])].sort()
  const policyDiff = JSON.stringify(modelFiles) !== JSON.stringify(policyFiles)

  const titleDrifts: string[] = []
  for (const [k, p] of Object.entries(exp.predicates)) {
    const ops = (p.slots || []).map((s) => s.op)
    for (const f of ['ok', 'bad'] as const) {
      const bad = titleDrift(p[f] || '', ops)
      if (bad.length) titleDrifts.push(`${k}.${f}:${bad.join('/')}`)
    }
  }
  for (const [k, g] of Object.entries(sh.permissionGroups || {})) {
    const bad = titleDrift(g.label || '', collectOps(g.signal))
    if (bad.length) titleDrifts.push(`perm.${k}:${bad.join('/')}`)
  }
  for (const g of exp.globalRules || []) {
    const bad = titleDrift(g.text || '', collectOps(g.checks))
    if (bad.length) titleDrifts.push(`rule.${g.id}:${bad.join('/')}`)
  }
  for (const it of exp.checklist?.items || []) {
    const c = exp.checkCriteria?.[it.criterion]
    const ops = (c?.observable || []).map((o) => o.op)
    const bad = titleDrift(it.category, ops)
    if (bad.length) titleDrifts.push(`item${it.no}:${bad.join('/')}`)
  }

  const pathBad: string[] = []
  for (const [id, f] of Object.entries(exp.forms)) {
    if (!f.path) continue
    const err = checkTemplate(f.path, PHx)
    if (err) pathBad.push(`${id}:${err}`)
  }
  for (const [id, r] of Object.entries(exp.records)) {
    const s = r.source
    if (!s || typeof s !== 'object' || !s.kind) { pathBad.push(`${id}:SourceUnstructured`); continue }
    if (s.kind === 'path') {
      const err = checkTemplate(s.template, PHx)
      if (err) pathBad.push(`${id}:${err}`)
    } else if (s.kind === 'description' && !s.text) {
      pathBad.push(`${id}:SourceTextMissing`)
    }
  }

  const skillBad: string[] = []
  for (const [id, t] of Object.entries(exp.templates || {})) {
    if (t.skill && !existsSync(join(skillsRoot(), t.skill))) skillBad.push(id + ':' + t.skill)
  }

  const triggerBad: string[] = []
  for (const t of exp.seat.triggers || []) {
    const isElement = t.objects || t.perspective || t.action || t.timing || t.schedule
    for (const o of t.objects || []) if (!sh.objectKinds?.[o]) triggerBad.push(`${t.id}:${o}`)
    if (t.perspective && !sh.perspectives?.[t.perspective]) triggerBad.push(`${t.id}:${t.perspective}`)
    if (t.schedule && !sh.schedules?.[t.schedule]) triggerBad.push(`${t.id}:${t.schedule}`)
    if (!isElement && !t.text && !sh.triggerPhrases?.[t.id]) triggerBad.push(`${t.id}:unregistered`)
  }

  const actionBad: string[] = []
  for (const [k, c] of Object.entries(exp.checkCriteria || {})) {
    const req = ACTION_OPS[c.action] || []
    if (req.length && !(c.observable || []).some((o) => req.includes(o.op))) actionBad.push(k + ':' + c.action)
  }

  // 未注册算子（spec §5 / TC-12）：登记检查的唯一实现在 `verify/operators.ts`，这里只并入报告。
  // 去掉码前缀：报告层已按字段名 `unknownOp` 映射成 `UNKNOWN_OPERATOR` 码，消息里只留路径:算子
  const unknownOp = assertKnownOps(exp).map((s) => s.replace(/^UNKNOWN_OPERATOR:/, ''))

  const outputTextHandwritten = (exp.outputFormat?.checks || []).filter((c) => 'text' in c).map((c) => c.id)

  const writeAllow = exp.permissions?.write?.allow || []
  const seatArts = exp.seat?.artifacts || []
  const writeScopeBad = JSON.stringify(writeAllow) === JSON.stringify(seatArts) ? '' : `WRITE_SCOPE_MISMATCH model=[${writeAllow.join(',')}] seat=[${seatArts.join(',')}]`
  const outputUnwritable = (exp.outputs?.items || []).filter((i) => !writeAllow.includes(i.artifact)).map((i) => i.artifact)
  // 有写落点就必须真有 Write 工具：否则「结论写回 X」是空头承诺，边界也无法由 policy 派生
  const writes = seatArts.length > 0 || writeAllow.length > 0 || Boolean(exp.defaultLanding) ||
    exp.duty?.action?.landingMode === 'file'
  const writeTierBad = writes && !(TIER_TOOLS[tier as string] || []).includes('Write')
    ? `WRITE_TIER_MISMATCH tier=${tier} footprint=${[seatArts.length ? `art=${seatArts.length}` : '', writeAllow.length ? `write=${writeAllow.length}` : '', exp.defaultLanding ? 'landing' : '', exp.duty?.action?.landingMode === 'file' ? 'file' : ''].filter(Boolean).join('+')}`
    : ''

  const hitClasses = MODEL_CLASSES.filter((C) => C.matches(exp))
  const explicitType = exp.modelType || null
  const inferred = hitClasses.length === 1 ? hitClasses[0].typeName : null
  const conflict = hitClasses.length > 1 ? hitClasses.map((c) => c.typeName).join(',') : (inferred && explicitType && inferred !== explicitType ? `${explicitType},${inferred}` : '')
  const modelType = explicitType || inferred
  const typeErr = conflict ? 'TYPE_CONFLICT:' + conflict
    : explicitType && !MODEL_CLASSES.some((C) => C.typeName === explicitType) ? 'TYPE_UNKNOWN:' + explicitType
    : !explicitType && hitClasses.length === 0 ? 'TYPE_UNKNOWN'
    : ''

  // 「出问题卡」按产物/输出格式判，不看借用类型：sdet/speaker 借 ReviewerModel 不得因此获得豁免
  const issuesCard = seatArts.includes('artifact.issueCard') ||
    (exp.outputFormat?.requiredFields || []).some((f) => f.id === 'suggestion')
  const cardTargetRules = [...(sh.rules.must || []), ...(sh.rules.never || [])]
    .filter((r) => (r.targets || []).some((t) => String(t.object || '').startsWith('issue.card.')))
  const cardRuleLeak = issuesCard ? [] : cardTargetRules.filter((r) => pick(r, exp.seat.id)).map((r) => r.id)

  // 落点模式是 display 语义，但仍要 fail-closed：未知值 / file 缺 label 都会渲染出错误文案
  const lm = exp.duty?.action?.landingMode
  const landingBad = lm !== undefined && lm !== 'file' ? `LANDINGMODE_UNKNOWN:${lm}`
    : lm === 'file' && !exp.duty!.action.landingLabel ? 'LANDING_LABEL_MISSING'
    : ''
  // 三段化（2026-11-13）：越界处置标题由渲染器硬编码，模型 title 必须与之一致，否则字段被静默忽略
  const escalationTitleBad = exp.escalation && exp.escalation.title !== '越界处置'
    ? `ESCALATION_TITLE_MISMATCH:${exp.escalation.title}`
    : ''

  // J1 夹具（spec §8.2）：每条 criterion 的每个 observable 都必须被至少一条 positive 实算通过。
  // 判定语义全在 `AGENT_OPS[*].judge`；本处只做两件机械事：按字段取值、把模型侧键名归一成 args 名。
  const noCase: string[] = []
  for (const [k, c] of Object.entries(exp.checkCriteria || {})) {
    const cases = [...(c.positive ? [c.positive] : []), ...(c.positives ?? [])]
      .filter((p) => p.expect === 'pass').map((p) => p.input ?? {})
    for (const o of c.observable ?? []) {
      const spec = AGENT_OPS[String(o.op)]
      if (!spec?.judge) { noCase.push(`${k}:${String(o.op)}:no-judge`); continue }
      const ok = cases.some((input) => {
        const args = { ...o }
        // 模型数据把枚举写作 `values` / `valuesRef`，judge 的 args 名同样是 `values`（`of` 只留取值引用）
        const ref = o.valuesRef
        if (typeof ref === 'string') args.values = sh.enums?.[ref]?.values ?? []
        else if (Array.isArray(o.values)) args.values = o.values
        // `setSubset` 在模型里用 `within` / `withinField` 指向允许集合：`within` 是 `record.<id>` 引用
        if (typeof o.within === 'string') {
          const within = o.within.split('.')
          const pool = (input[within[1] ?? ''] as ValueRecord[] | undefined) ?? []
          args.values = pool.map((x) => x[String(o.withinField)] as string)
        }
        // 判定过 `visit`（唯一入口）：取值与入参守卫都在那一处，观测值由 `args.of` 解析
        const res = visit({ op: String(o.op), args } as never, walkCtxOf(input))
        // 守卫 finding 带 agent 侧 point 标识，按标识识别（本处只转发，不复制 finding 码）
        const guarded = `:${GUARD_POINT_AGENT}:`
        for (const f of res.findings) if (f.includes(guarded)) noCase.push(`${k}:${String(o.op)}:${f}`)
        return res.verdict === true
      })
      if (!ok) noCase.push(`${k}:${String(o.op)}:no-case`)
    }
  }

  return { name, tier, tierBad, boundaryBad, escalationTitleBad, modelType, typeErr, landingBad, writeTierBad, must: exp.must.length, never: exp.never.length, pred: Object.keys(exp.predicates).length, rec: Object.keys(exp.records).length, errs, ownFail, policyDiff, modelFiles, policyFiles, pathUndefined, actionConflict, unknownAction, permOrphan, permUnobservable, titleDrifts, pathBad, skillBad, triggerBad, actionBad, unknownOp, unknownKey, noCase, outputTextHandwritten, writeScopeBad, outputUnwritable, cardRuleLeak }
}

const INFO_FIELDS = new Set(['name', 'tier', 'must', 'never', 'pred', 'rec', 'modelType', 'modelFiles', 'policyFiles'])

export function anyError(r: ReportView) {
  return r.errs.length || r.ownFail.length || r.policyDiff || r.pathUndefined.length ||
    r.actionConflict.length || r.unknownAction.length || r.permOrphan.length || r.permUnobservable.length ||
    r.titleDrifts.length || r.pathBad.length || r.skillBad.length || r.triggerBad.length || r.actionBad.length ||
    r.unknownOp.length || r.unknownKey.length || r.noCase.length ||
    r.outputTextHandwritten.length || r.typeErr || r.writeScopeBad || r.outputUnwritable.length || r.cardRuleLeak.length ||
    r.tierBad || r.boundaryBad || r.escalationTitleBad || r.landingBad || r.writeTierBad
}

/** infra checks(ctx)：富报告 → Finding[]（baseline 由 infra 单独比，这里跳过 errs） */
export function checks(ctx: VerifyContext) {
  const r = report(ctx.id, { modelPath: ctx.modelPath, shared: ctx.shared as SharedView, baseline: false })
  const out: { code: string; message: string }[] = []
  for (const [k, v] of Object.entries(r)) {
    if (INFO_FIELDS.has(k) || k === 'errs') continue
    if (Array.isArray(v) ? v.length : Boolean(v)) {
      // 未注册算子 / 未登记键是独立失败面（spec §5 码表），不并进泛化 ModelVerify
      const code = k === 'unknownOp' ? 'UNKNOWN_OPERATOR' : k === 'unknownKey' ? 'UNKNOWN_KEY' : 'ModelVerify'
      out.push({ code, message: `${ctx.id}: ${k}=${Array.isArray(v) ? v.join(';') : String(v)}` })
    }
  }
  return out
}
