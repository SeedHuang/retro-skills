import { TIERS } from '../../../builders/agents/policy/definitions/tiers.ts'
import { SEATS } from '../../../builders/agents/policy/definitions/seats.ts'
import { writeScopes } from '../../../builders/agents/policy/definitions/writeScopes.ts'
import { renderAuthority, renderBan, renderAftermath } from '../../../builders/agents/components/renderBoundary.ts'
import { h1, h2, para, notes, bullets, blank, raw, tableLines } from '@seedhuang/retro-skills-utils/markdown'
import { OPERATORS, type Observable, type AgentOpCtx } from '../../shared/operators.ts'
import { visit, type WalkCtx } from '../../shared/walk.ts'
import { descriptionOf, sectionOf } from '../../../infra/render.ts'

// ── 类型面：只描述 agent 模型 / 共享层的形状（数据来自 jsons/*.json 与 _shared.json），渲染文案一字不动 ──
/** 观测点（observable / slot / guard）：接口定义已迁 `shared/operators.ts`（与算子表同源） */

/** 记录形态字段（`records[*].shape`） */
interface ShapeField {
  [key: string]: unknown
  id: string
  label: string
}

/** 记录（`records[*]`）：本模块只读 `label` 与 `shape` */
interface RecordView {
  [key: string]: unknown
  label: string
  shape: ShapeField[]
}

/** 形式（`forms[*]`）：`text` 必读，`path` 只在有落点的形态上存在 */
interface FormView {
  [key: string]: unknown
  text: string
  path?: string
}

/** 谓词（`predicates[*]`）：正反短语 + 槽 + 例外 */
interface PredicateView {
  [key: string]: unknown
  ok: string
  bad: string
  slots?: Observable[]
  guard?: Observable
}

/** 规则落点对象 */
interface RuleTarget {
  [key: string]: unknown
  object: string
}

/** 规则条目（`must` / `never`）：判据名 + 落点对象（基础模型已强制两键齐备） */
interface RuleView {
  [key: string]: unknown
  id?: string
  criterion: string
  targets: RuleTarget[]
}

/** 判定目标（`objective`）与残余（`residual`）：机器命令 / 抽检人二选一 */
interface ObjectiveView {
  [key: string]: unknown
  target?: string
  machineCmd?: string
  reason?: string
}

interface ResidualView {
  [key: string]: unknown
  who?: string
  objective?: ObjectiveView
}

/** 校验判据（`checkCriteria[*]`） */
interface CriterionView {
  [key: string]: unknown
  action: string
  mode: string
  observable: Observable[]
  residual?: ResidualView
  objective?: ObjectiveView
}

/** 时机（`timing`）：场景 / 时点 / 频次三键都按词表取文案 */
interface TimingView {
  [key: string]: unknown
  scene: string
  moment: string
  repeat: string
}

/** 词表（`vocab`）：按 moment / repeat / object 键取显示文案 */
interface VocabView {
  repeat: Record<string, string>
  moment: Record<string, string>
  object: Record<string, string>
}

/** 触发声明（`seat.triggers[*]`）：元素式（objects / perspective / …）或具名式（id + text） */
interface TriggerView {
  [key: string]: unknown
  id: string
  text?: string
  objects?: string[]
  perspective?: string
  scope?: string
  action?: string
  timing?: TimingView
  schedule?: string
}

/** 席描述模板（`seat.description`）：`{triggers}` 由触发声明填入 */
type DescriptionPart = string | { slot: string }

interface DescriptionView {
  [key: string]: unknown
  parts: DescriptionPart[]
  joiner?: string
  lastJoiner?: string
}

/** 席（`seat`）：本模块读 id / tier / triggers / description */
interface SeatView {
  [key: string]: unknown
  id: string
  tier: string
  triggers: TriggerView[]
  description: DescriptionView
}

/** 职责动作（`duty.action`）：`landingSubject` 是字段名或 emit 下标 */
interface DutyActionView {
  [key: string]: unknown
  verb: string
  scope: string
  objects: string[]
  emit: string[]
  landingLabel?: string
  landingMode?: string
  landingJoiner?: string
  landingSubject: string | { index: number }
}

interface DutyView {
  [key: string]: unknown
  action: DutyActionView
}

/** 冲突裁决短语（`conflict.phrases[*]`）：方向 + 动词 + 必带字段 */
interface ConflictPhrase {
  [key: string]: unknown
  label: string
  direction: string
  verb: string
  mustCarry: { record: string }
}

/** 冲突裁决（`conflict`）：优先级秩 + 裁决短语 + 判据分支 */
interface ConflictView {
  [key: string]: unknown
  order: string[]
  rankLabels: Record<string, string>
  phrases: Record<string, ConflictPhrase>
  decision: { cases: { result?: string }[] }
}

/** 判定三态（`verdicts`）：取值表 + 缺省原因文案 */
interface VerdictView {
  [key: string]: unknown
  id: string
  label: string
  requireReason?: boolean
  requireApplicability?: boolean
}

interface VerdictsView {
  [key: string]: unknown
  enum: VerdictView[]
  reasonField: string
  applicabilityPrompt: string
  onMissingReason: { label: string }
  note: { parts: DescriptionPart[] }
}

/** 本席清单条目（`checklist.items[*]`） */
interface ChecklistItem {
  [key: string]: unknown
  no: number
  seatPrefix: string
  category: string
  criterion: string
}

/** 输出格式（`outputFormat`）：标题 + 必填字段 + 校验项 */
interface OutputFormatView {
  [key: string]: unknown
  title: string
  requiredFields: { [key: string]: unknown; label: string }[]
  checks?: { [key: string]: unknown; observable: Observable }[]
}

/** 产物条目（`outputs.items[*]`） */
interface OutputItem {
  [key: string]: unknown
  phase: string
  artifact: string
  template: string
  action: string
}

/** 技能模板（`templates[*]`）：技能名 + 产物名 */
interface TemplateView {
  [key: string]: unknown
  skill: string
  label: string
}

/** 权限（`permissions`）：动作 / 写 / 命令三面的允许清单 */
interface PermissionsView {
  [key: string]: unknown
  action: { allow: string[]; forbid: string[] }
  write: { allow: string[] }
  command: { allow: string[] }
}

/** 越界处置步骤：halt 只有正文，report / voidRound 带收件人键 */
type EscalationStep =
  | { kind: 'halt'; text: string }
  | { kind: 'report'; to: string }
  | { kind: 'voidRound'; to: string }

/** 越界处置（`escalation`）：收件人表 + 上报字段 + 步骤 */
interface EscalationView {
  [key: string]: unknown
  title: string
  recipients: Record<string, string>
  report: { record: string; fields: string[] }
  steps: EscalationStep[]
}

/** 边界（`boundary`）：三型（policy / literal / default），`text` 只配 literal */
interface BoundaryView {
  [key: string]: unknown
  kind?: string
  text?: string
}

/** 席级声明（`SEATS`）：本模块读 writeScope / clause，其余键原样不看 */
interface SeatMeta {
  [key: string]: unknown
  display?: string
  writeScope?: string
  clause?: string
}

/** 写作用域（`writeScopes`）：本模块只读 location */
interface WriteScopeView {
  [key: string]: unknown
  location?: string
}

/** 共享层（`_shared.json`）的最小面：文案映射 + 词表 */
interface SharedView {
  [key: string]: unknown
  actions: Record<string, string>
  objectKinds?: Record<string, string>
  perspectives?: Record<string, string>
  schedules?: Record<string, string>
  triggerPhrases?: Record<string, string>
  timing: { scenes: Record<string, string> }
  vocab: { repeat: Record<string, string>; moment: Record<string, string> }
}

/** 单席模型（expand 展开后的视图）：本模块只读这些段 */
interface ModelView {
  [key: string]: unknown
  seat: SeatView
  duty: DutyView
  timing: TimingView
  vocab: VocabView
  records: Record<string, RecordView>
  forms: Record<string, FormView>
  predicates: Record<string, PredicateView>
  must?: RuleView[]
  never?: RuleView[]
  globalRules: { [key: string]: unknown; text: string }[]
  conflict: ConflictView
  verdicts: VerdictsView
  checklist: { items: ChecklistItem[] }
  checkCriteria: Record<string, CriterionView>
  outputFormat?: OutputFormatView | null
  outputs: { items: OutputItem[] }
  templates: Record<string, TemplateView>
  enums: { action: { labels: Record<string, string> } }
  outputKeys: string[]
  permissions: PermissionsView
  permissionGroups: Record<string, { label?: string }>
  boundary?: BoundaryView | null
  escalation?: EscalationView | null
  defaultLanding?: string | null
  /** P4 段节点树：键 = 段名（`frontmatter` …）；存在即走 walk，缺省走旧段函数 */
  sections?: Record<string, unknown>
}

/** 渲染辅助（`makeHelpers` 的产出）：段函数与模板共用同一份派生文案 */
interface Helpers {
  R: Record<string, RecordView>
  F: Record<string, FormView>
  fieldLabel: (rec: string, f?: string) => string | undefined
  recLabel: (id: string) => string
  cn: (a: string, b: string) => string
  renderObs: (o: Observable) => string
  renderCriterion: (c: CriterionView) => string
  judgeOf: (c: CriterionView) => string
  renderRule: (rule: RuleView, isMust: boolean) => string
  timingText: string
  seatDesc: string
  tools: string[]
}

// 索引视图：三张表的键在数据侧是字面量，运行期按席 slug / 档名 / scope 名（字符串）取用
const SEAT_TABLE: Record<string, SeatMeta> = SEATS
const SCOPE_TABLE: Record<string, WriteScopeView> = writeScopes
const TIER_TABLE: Record<string, string[]> = TIERS

const cn = (a: string, b: string) => (/[A-Za-z0-9)]$/.test(a) ? a + ' ' + b : a + b)

const renderParts = (parts: DescriptionPart[], fill: Record<string, string>) =>
  parts.map((p) => (typeof p === 'string' ? p : (fill[p.slot] ?? ''))).join('')

// 落点单源：artifact（有 defaultLanding）/ file（真写盘但无 artifact id）/ ledger（只记入账本）
function landingOf(M: ModelView, h: Helpers, subject = '判定') {
  if (M.defaultLanding) return { kind: 'artifact', text: h.F[M.defaultLanding].text }
  const a = M.duty.action
  const label = a.landingLabel || subject
  return { kind: a.landingMode === 'file' ? 'file' : 'ledger', text: label }
}

export function makeHelpers(M: ModelView, shared: SharedView): Helpers {
  const R = M.records
  const F = M.forms
  const fieldLabel = (rec: string, f?: string) => {
    const s = (R[rec]?.shape || []).find((x) => x.id === f)
    return s ? s.label : f
  }
  const recLabel = (id: string) => R[id]?.label || id

  // 观测点渲染算子已迁 `shared/operators.ts`（唯一登记处）；这里只提供上下文（字段名解析 + 递归渲染）。
  // 未注册算子：渲染不抛错、也不把代号写进产物（代号泄漏由校验层的 UNKNOWN_OPERATOR 报）。
  const ctx: AgentOpCtx = { fieldLabel, recLabel, renderObs: (o) => renderObs(o), vocab: (t, k) => ((shared.vocab as Record<string, Record<string, string>> | undefined)?.[t]?.[k] ?? k) }
  // 观测点也走唯一遍历：旧数据把 args 平铺在 op 同级，这里拆成 `{op, args}` 交给 `visit`（不加 `op` 进 args）
  const walkCtx: WalkCtx = {
    knownOp: (id) => !!OPERATORS[id],
    opSchema: (id) => OPERATORS[id]?.args,
    vocab: ctx.vocab,
    renderCtx: ctx as unknown as Record<string, unknown>,
    refs: {},
  }
  const renderObs = (o: Observable): string => {
    const { op, ...args } = o as unknown as Record<string, unknown>
    return visit({ op, args } as never, walkCtx).text
  }

  const ACTION: Record<string, string> = { verify: '核对', recount: '复算', spotCheck: '抽查', replay: '重放', compare: '比对' }
  const renderCriterion = (c: CriterionView): string => {
    const obs = c.observable.map(renderObs).join('、')
    const mode = c.mode === 'any' ? '任一成立' : '全部成立'
    return `${ACTION[c.action] || c.action}：${obs}（${mode} = hit）`
  }
  // 执行主体具名：命令 → 写命令；manual → 抽检人；其余 → 本席
  const judgeOf = (c: CriterionView): string => {
    const r = c.residual || {}
    const o = c.objective || r.objective || {}
    if (o.target === 'manual') return r.who ? `抽检：${r.who}` : '抽检'
    if (o.machineCmd) return '`' + o.machineCmd + '`'
    return '本席'
  }
  const renderRule = (rule: RuleView, isMust: boolean): string => {
    const p = M.predicates[rule.criterion]
    const phrase = isMust ? p.ok : p.bad
    const slots = (p.slots || []).map((s) => renderObs(s)).join('、')
    const guard = p.guard ? `（和${renderObs(p.guard)}）` : ''
    return isMust ? `要求${phrase}——${slots}${guard}` : `不得${phrase}——${slots}${guard}`
  }

  const t = M.timing
  const timingText = `${M.vocab.repeat[t.repeat]}${M.vocab.moment[t.moment]}时，针对${shared.timing.scenes[t.scene] || t.scene}`

  // 版本分流只发生在 `descriptionOf`（spec §5.1）：v1 读 parts，v2 走 walk
  const seatDesc = descriptionOf(M as never, shared as never)

  const tools = TIER_TABLE[M.seat.tier] || []

  return { R, F, fieldLabel, recLabel, cn, renderObs, renderCriterion, judgeOf, renderRule, timingText, seatDesc, tools }
}

/** 本席清单表的数据面（表头 + 数据行）：旧段与 P4 段级算子共用同一份派生 */
function checklistTableOf(M: ModelView, h: Helpers) {
  const v = M.verdicts
  const enumText = v.enum.map((x) => `${x.id}（${x.label}）`).join('、')
  const requireReason = v.enum.filter((x) => x.requireReason).map((x) => x.id).join(' 与 ')
  const requireApp = v.enum.filter((x) => x.requireApplicability).map((x) => x.id).join(' 与 ')
  const note = renderParts(v.note.parts, {
    enum: enumText,
    requireReason,
    reasonField: v.reasonField,
    onMissingReasonLabel: v.onMissingReason.label,
    requireApplicability: requireApp,
    applicabilityPrompt: v.applicabilityPrompt,
  })
  const headers = ['#', '条目', `判据（${note}）`, '判定方']
  const rows = M.checklist.items.map((it) => {
    const c = M.checkCriteria[it.criterion]
    return [String(it.no), `${it.seatPrefix}：${it.category}`, h.renderCriterion(c), h.judgeOf(c)]
  })
  return { headers, rows }
}

/** 禁止项（每行一项，`- ` 由布局给） */
function neverItemsOf(M: ModelView, h: Helpers): string[] {
  const items: string[] = []
  let n = 0
  for (const rule of M.never ?? []) {
    for (const target of rule.targets) {
      n += 1
      items.push(`${n}｜${h.renderRule({ ...rule, targets: [target] }, false)}（针对${M.vocab.object[target.object]}）；出现即违反。`)
    }
  }
  return items
}

/** 产出项（每行一项，`- ` 由布局给） */
function outputsItemsOf(M: ModelView, h: Helpers): string[] {
  const out = M.outputs.items.map((o) => {
    const tpl = M.templates[o.template]
    return `${o.phase}：按 \`${tpl.skill}\` 技能的${tpl.label}${M.enums.action.labels[o.action]}，写回 \`${h.F[o.artifact].path}\``
  })
  out.push(`字段名只用 ${M.outputKeys.join(' / ')}；自造键不合规`)
  return out
}

function outputFormatFieldLines(o: OutputFormatView): string[] {
  return tableLines({ headers: ['#', '字段'], rows: o.requiredFields.map((f, i) => [String(i + 1), f.label]) })
}

function outputFormatCheckLines(M: ModelView, h: Helpers): string[] {
  return (M.outputFormat?.checks || []).map((c) => `- ${h.renderObs(c.observable)}`)
}

/** 越界处置步骤（每行一步，序号由布局给；无 escalation 时为空） */
function escalationStepsOf(M: ModelView, h: Helpers): string[] {
  const esc = M.escalation
  if (!esc) return []
  const out: string[] = []
  for (const s of esc.steps) {
    if (s.kind === 'halt') out.push(s.text)
    if (s.kind === 'report') out.push(`越权信息报${esc.recipients[s.to]}：${esc.report.fields.map((f) => h.R[esc.report.record].shape.find((x) => x.id === f)!.label).join('、')}。`)
    if (s.kind === 'voidRound') out.push(`本轮结论作废，报${esc.recipients[s.to]}。`)
  }
  return out
}

/** 输出格式段正文（标题由 `section` 布局给） */
function outputFormatBodyOf(M: ModelView, h: Helpers): string {
  const o = M.outputFormat!
  return ['必填字段：', '', ...outputFormatFieldLines(o), '', '校验：', '', ...outputFormatCheckLines(M, h)].join('\n')
}

/** X4：legacy 段出句走算子（scope 类），attribution 才拿得到 judge carrier（实现见 shared/op-text.ts） */
import { opText } from '../../shared/op-text.ts'

export const sections = {
  frontmatter(M: ModelView, shared: SharedView, h: Helpers) {
    // P4 第一段：模型带 `sections.frontmatter` 节点树时走 walk（按存在性分流，不读 schemaVersion）
    const tree = M.sections?.frontmatter
    if (tree) {
      const text = sectionOf(M as never, shared as never, tree as never)
      return [raw(text.split('\n')), blank(), h1(`角色卡：${M.seat.id}`), blank()]
    }
    return [
      raw(['---']),
      para(`name: ${M.seat.id}`),
      para(`description: ${h.seatDesc}`),
      para(`tools: ${h.tools.join(', ')}`),
      raw(['---']),
      blank(),
      h1(`角色卡：${M.seat.id}`),
      blank(),
    ]
  },

  duty(M: ModelView, shared: SharedView, h: Helpers) {
    const tree = M.sections?.duty
    if (tree) {
      const text = sectionOf(M as never, shared as never, tree as never)
      // `duty` 属 BLOCK_SECTIONS：树分支返回 Block[]（与 never 同形）
      return [raw(text.split('\n')), blank()]
    }
    const a = M.duty.action
    const subject = typeof a.landingSubject === 'string' ? a.landingSubject : a.emit[a.landingSubject.index]
    // 有 outputs 时按 artifact 列表；无 outputs 时走 landingOf（file = 真写盘，ledger = 只记入账本）
    const land = landingOf(M, h, subject)
    const landingText = M.outputs.items.length
      ? M.outputs.items.map((i) => `${h.F[i.artifact].text}（${i.phase}）`).join(a.landingJoiner || '与 ')
      : land.kind === 'ledger' ? `${land.text}（只记入评审账本，不写文件）` : land.text
    const pm = M.permissions
    const allow = pm.action.allow.map((x) => shared.actions[x]).join('、')
    const forbids = pm.action.forbid.map((x) => '不' + (M.permissionGroups[x]?.label || shared.actions[x] || x)).join('，')
    // X4 批 5：职责三句由 `sequenceStatement`（order 类）出句，判定「触发 → 动作 → 约束」的先后
    const body = opText('sequenceStatement', {
      text: [
        `触发：${h.seatDesc}`,
        `动作：对${a.objects.join('与')}做${a.scope}${a.verb}，逐条给出${a.emit.join('与')}，${subject}写回 ${landingText}。`,
        `约束：只${allow}，${forbids}。`,
      ].join('\n'),
      steps: ['触发：', '动作：', '约束：'],
    })
    return [h2('职责'), raw(body.split('\n')), blank()]
  },

  must(M: ModelView, shared: SharedView, h: Helpers) {
    const tree = M.sections?.must
    if (tree) {
      const text = sectionOf(M as never, shared as never, tree as never)
      return [raw(text.split('\n')), blank()]
    }
    if (!M.must?.length) return []
    const blocks = [h2('一定会'), notes(opText('mustTiming', { text: `时机：${h.timingText}。` }))]
    for (const g of M.globalRules) {
      const checks = (g as { checks?: Record<string, unknown>[] }).checks ?? []
      blocks.push(notes(opText('globalRuleStatement', { text: g.text, checksJson: JSON.stringify(checks) })))
    }
    const land = landingOf(M, h)
    blocks.push(notes(opText('landingNote', {
      text: land.kind === 'ledger'
        ? '判定只记入本轮评审账本，不写盘。'
        : `判定写回 ${land.text}。`,
    })), blank())
    const items = []
    let n = 0
    for (const rule of M.must) {
      for (const target of rule.targets) {
        n += 1
        items.push(`${n}｜${M.vocab.object[target.object]}｜${h.renderRule({ ...rule, targets: [target] }, true)}。`)
      }
    }
    blocks.push(bullets(items), blank())
    return blocks
  },

  never(M: ModelView, shared: SharedView, h: Helpers) {
    if (!M.never?.length) return []
    const tree = M.sections?.never
    if (tree) {
      const text = sectionOf(M as never, shared as never, tree as never, { neverItems: () => neverItemsOf(M, h) })
      // `never` 属 BLOCK_SECTIONS：必须返回 Block[]
      return [raw(text.split('\n')), blank()]
    }
    return [h2('禁止'), bullets(neverItemsOf(M, h)), blank()]
  },

  conflict(M: ModelView, shared: SharedView, h: Helpers) {
    const tree = M.sections?.conflict
    if (tree) {
      const text = sectionOf(M as never, shared as never, tree as never)
      // 不在 BLOCK_SECTIONS：返回行数组，由适配层包 raw
      return [...text.split('\n'), '']
    }
    // X4 批 5：优先级链与裁决句由 `sequenceStatement`（order 类）出句
    const ranks = M.conflict.order.map((r) => M.conflict.rankLabels[r])
    const lines = [`- 优先级：${ranks.join(' > ')}。`]
    for (const c of M.conflict.decision.cases) {
      if (!c.result) continue
      const p = M.conflict.phrases[c.result]
      lines.push(`- ${p.label}：${p.direction}判断与本席冲突时${p.verb}，并写明${h.recLabel(p.mustCarry.record)}。`)
    }
    const body = opText('sequenceStatement', { text: lines.join('\n'), steps: ranks })
    return ['## 冲突裁决', ...body.split('\n'), '']
  },

  checklist(M: ModelView, shared: SharedView, h: Helpers) {
    // P4 第二段：结构（标题 + 表格头）在数据里，行内容仍由本段派生
    const tree = M.sections?.checklist
    if (tree) {
      const text = sectionOf(M as never, shared as never, tree as never, {
        checklistTable: () => tableLines(checklistTableOf(M, h)).join('\n'),
      })
      // 段契约与旧段一致：返回行数组（raw 垫片），不混用 Block[]
      return [...text.split('\n'), '']
    }
    return ['## 本席清单', ...tableLines(checklistTableOf(M, h)), '']
  },

  outputFormat(M: ModelView, shared: SharedView, h: Helpers) {
    const o = M.outputFormat
    if (!o) return []
    const tree = M.sections?.outputFormat
    if (tree) {
      const text = sectionOf(M as never, shared as never, tree as never, { outputFormatBody: () => outputFormatBodyOf(M, h) })
      return [...text.split('\n'), '']
    }
    return [`## ${o.title}`, '必填字段：', '', ...outputFormatFieldLines(o), '', '校验：', '', ...outputFormatCheckLines(M, h), '']
  },
  outputs(M: ModelView, shared: SharedView, h: Helpers) {
    if (!M.outputs.items.length) return []
    const tree = M.sections?.outputs
    if (tree) {
      const text = sectionOf(M as never, shared as never, tree as never, { outputsItems: () => outputsItemsOf(M, h) })
      return [...text.split('\n'), '']
    }
    const out = ['## 产出']
    for (const line of outputsItemsOf(M, h)) out.push(`- ${line}`)
    out.push('')
    return out
  },

  permissions(M: ModelView, shared: SharedView, h: Helpers) {
    const tree = M.sections?.permissions
    if (tree) {
      const text = sectionOf(M as never, shared as never, tree as never)
      return [...text.split('\n'), '']
    }
    const pm = M.permissions
    // 事实归属（2026-11-12）：允许写什么、允许跑什么只在「权限」段展开；边界段只给指针。
    const meta = SEAT_TABLE[M.seat.id] ?? {}
    const scope = SCOPE_TABLE[meta.writeScope ?? 'review.ledger'] ?? {}
    const loc = scope.location ?? '本轮账本目录'
    const canWrite = (TIER_TABLE[M.seat.tier] || []).includes('Write')
    const out: string[] = []
    // 三段化（2026-11-13）：policy 席的身份 / 档位 / 平台限制归「权限」段首
    if (M.boundary?.kind === 'policy') {
      out.push(opText('permissionTier', {
        text: renderAuthority(M.seat.id, M),
        tier: M.seat.tier,
        tools: TIER_TABLE[M.seat.tier] || [],
      }), '')
    }
    const writeLabels = pm.write.allow.map((id) => h.F[id].text)
    const writeText = writeLabels.length
      ? `- 写文件：只许 ${writeLabels.join('、')}（落点：${loc}）`
      : canWrite ? `- 写文件：只限${loc}` : '- 写文件：不得写任何文件'
    out.push(opText('permissionWrite', { text: writeText, allow: writeLabels, canWrite, scope: loc }))
    // 「职责」句按 PRD §5「删重复优先」删除：内容已由本席清单 / 记录承载
    const cmdLabels = pm.command.allow.map((id) => h.F[id].text)
    const cmdText = cmdLabels.length
      ? `- 跑命令：只许跑\n${cmdLabels.map((x) => `  - ${x}`).join('\n')}`
      : '- 跑命令：不跑任何命令'
    out.push(opText('permissionCommand', { text: cmdText, allow: cmdLabels }))
    out.push('')
    return ['## 权限', ...out]
  },

  ban(M: ModelView, shared: SharedView) {
    if (M.boundary?.kind !== 'policy') return []
    const tree = M.sections?.ban
    if (tree) {
      const text = sectionOf(M as never, shared as never, tree as never)
      return [...text.split('\n'), '']
    }
    const forbid = [
      ...((M.permissions?.write as { forbidForms?: string[] } | undefined)?.forbidForms ?? []),
      ...((M.permissions?.command as { forbidForms?: string[] } | undefined)?.forbidForms ?? []),
    ]
    return ['## 禁止事项', opText('banStatement', { text: renderBan(M.seat.id, M), forbid }), '']
  },

  escalation(M: ModelView, shared: SharedView, h: Helpers) {
    // 三段化（2026-11-13）：policy 恒出「越界处置」= 模型步骤（有则加）+ 边界后处理正文
    if (M.boundary?.kind !== 'policy') return []
    const esc = M.escalation
    const tree = M.sections?.escalation
    if (tree) {
      const text = sectionOf(M as never, shared as never, tree as never, {
        escalationSteps: () => escalationStepsOf(M, h),
        // X4：后处理正文由 `escalationStatement` 出句（判据：两条复原口径都须声明）
        escalationAftermath: () => opText('escalationStatement', {
          text: renderAftermath(M.seat.id, M),
          modes: ['可复原', '不可复原'],
        }),
      })
      return [...text.split('\n'), '']
    }
    const out = ['## 越界处置']
    for (const [i, line] of escalationStepsOf(M, h).entries()) out.push(`${i + 1}. ${line}`)
    out.push(opText('escalationStatement', {
      text: renderAftermath(M.seat.id, M),
      modes: ['可复原', '不可复原'],
    }), '')
    return out
  },
}
