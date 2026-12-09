import { TIERS } from '../../../builders/agents/policy/definitions/tiers.ts'
import { renderAftermath } from '../../../builders/agents/components/renderBoundary.ts'
import { permissionViewOf, banViewOf } from '../../../builders/agents/policy/boundaryInterpreter.ts'
import { h1, h2, para, notes, bullets, blank, raw, tableLines } from '@seedhuang/retro-skills-utils/markdown'
import { OPERATORS, type Observable, type AgentOpCtx, type DutyView as DutyFacts, type ConflictView as ConflictFacts, type MustView as MustFacts } from '../../shared/operators.ts'
import { visit, type WalkCtx } from '../../shared/walk.ts'
import type { DocNode } from '../../shared/layouts.ts'
import { descriptionOf, sectionOf } from '../../../infra/render.ts'
import { writesOf } from '../verify/writes.ts'

// ── 类型面：只描述 agent 模型 / 共享层的形状（数据来自 jsons/*.json 与 _shared.json），渲染文案一字不动 ──
/** 观测点（observable / slot / guard）：接口定义已迁 `shared/operators.ts`（与算子表同源） */

/** 记录形态字段（`records[*].shape`） */
interface ShapeField {
  id: string
  label: string
}

/** 记录（`records[*]`）：本模块只读 `label` 与 `shape` */
interface RecordView {
  label: string
  shape: ShapeField[]
}

/** 形式（`forms[*]`）：`text` 必读，`path` 只在有落点的形态上存在 */
interface FormView {
  text: string
  path?: string
}

/** 谓词（`predicates[*]`）：正反短语 + 槽 + 例外 */
interface PredicateView {
  ok: string
  bad: string
  slots?: Observable[]
  guard?: Observable
}

/** 规则落点对象 */
interface RuleTarget {
  object: string
}

/** 规则条目（`must` / `never`）：判据名 + 落点对象（基础模型已强制两键齐备） */
interface RuleView {
  id?: string
  criterion: string
  targets: RuleTarget[]
}

/** 判定目标（`objective`）与残余（`residual`）：机器命令 / 抽检人二选一 */
interface ObjectiveView {
  target?: string
  machineCmd?: string
  reason?: string
}

interface ResidualView {
  who?: string
  objective?: ObjectiveView
}

/** 校验判据（`checkCriteria[*]`） */
interface CriterionView {
  action: string
  mode: string
  observable: Observable[]
  residual?: ResidualView
  objective?: ObjectiveView
}

/** 时机（`timing`）：场景 / 时点 / 频次三键都按词表取文案 */
interface TimingView {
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

/** 触发声明（`seat.triggers[*]`）：元素式（objects / dimension / …）或具名式（id + text） */
interface TriggerView {
  id: string
  text?: string
  objects?: string[]
  dimension?: string
  scope?: string
  action?: string
  timing?: TimingView
  schedule?: string
}

/** 席描述模板（`seat.description`）：`{triggers}` 由触发声明填入 */
type DescriptionPart = string | { slot: string }

interface DescriptionView {
  parts: DescriptionPart[]
  joiner?: string
  lastJoiner?: string
}

/** 席（`seat`）：本模块读 id / tier / triggers / description / artifacts（T5：写落点派生用） */
interface SeatView {
  id: string
  tier: string
  triggers: TriggerView[]
  description: DescriptionView
  artifacts?: string[]
  /** 归属维度（B2）：`shared.dimensions` 的键 */
  dimension?: string
}

/** 职责动作（`duty.action`）：`landingSubject` 是字段名或 emit 下标 */
interface DutyActionView {
  verb: string
  /** 动作限定语（B2 后仅 `evidence-reader` 还带，B3c 清零） */
  scope?: string
  /** 方式槽（B2 债 1）：`kind` 出「，逐条」；`qualifier` 存归位来的限定语（`reviewer-audit`） */
  manner?: { kind?: string; qualifier?: string }
  /** 动作对象：字符串，或「主词 + 括号内举例」（如 `长文（对话记录、评审账、规范原文）`） */
  objects: (string | { text: string; examples: string[] })[]
  emit: string[]
  landingLabel?: string
  landingMode?: string
  landingJoiner?: string
  landingSubject: string | { index: number }
}

interface DutyView {
  action: DutyActionView
}

/** 冲突裁决短语（`conflict.phrases[*]`）：方向 + 动词 + 必带字段 */
interface ConflictPhrase {
  label: string
  direction: string
  verb: string
  mustCarry: { record: string }
}

/** 冲突裁决（`conflict`）：优先级秩 + 裁决短语 + 判据分支 */
interface ConflictView {
  order: string[]
  rankLabels: Record<string, string>
  phrases: Record<string, ConflictPhrase>
  decision: { cases: { result?: string }[] }
}

/** 判定三态（`verdicts`）：取值表 + 缺省原因文案 */
interface VerdictView {
  id: string
  label: string
  requireReason?: boolean
  requireApplicability?: boolean
}

interface VerdictsView {
  enum: VerdictView[]
  reasonField: string
  applicabilityPrompt: string
  onMissingReason: { label: string }
  note: { parts: DescriptionPart[] }
}

/** 本席清单条目（`checklist.items[*]`） */
interface ChecklistItem {
  no: number
  seatPrefix: string
  category: string
  criterion: string
}

/** 输出格式（`outputFormat`）：标题 + 必填字段 + 校验项 */
interface OutputFormatView {
  title: string
  requiredFields: { label: string }[]
  checks?: { observable: Observable }[]
}

/** 产物条目（`outputs.items[*]`） */
interface OutputItem {
  phase: string
  artifact: string
  template: string
  action: string
}

/** 技能模板（`templates[*]`）：技能名 + 产物名 */
interface TemplateView {
  skill: string
  label: string
}

/** 权限（`permissions`）：动作 / 写 / 命令三面的允许清单 */
interface PermissionsView {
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
  title: string
  recipients: Record<string, string>
  report: { record: string; fields: string[] }
  steps: EscalationStep[]
}

/** 边界（`boundary`）：三型（policy / literal / default），`text` 只配 literal */
interface BoundaryView {
  kind?: string
  text?: string
}

/** 共享层（`_shared.json`）的最小面：文案映射 + 词表 */
type SharedView = {
  actions: Record<string, string>
  objectKinds?: Record<string, string>
  dimensions?: Record<string, string>
  schedules?: Record<string, string>
  triggerPhrases?: Record<string, string>
  timing: { scenes: Record<string, string> }
  vocab: { repeat: Record<string, string>; moment: Record<string, string> }
}

/** 段节点树（`sections.<段名>`）：值是该段的文档节点树，渲染交给 `sectionOf`（唯一遍历入口） */
type SectionsView = Record<string, DocNode>

/** 单席模型（expand 展开后的视图）：本模块只读这些段 */
type ModelView = {
  seat: SeatView
  duty: DutyView
  timing: TimingView
  vocab: VocabView
  records: Record<string, RecordView>
  forms: Record<string, FormView>
  predicates: Record<string, PredicateView>
  must?: RuleView[]
  never?: RuleView[]
  globalRules: { text: string }[]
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
  sections?: SectionsView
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

// 索引视图：表的键在数据侧是字面量，运行期按席 slug / 组名 / 能力名（字符串）取用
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

/** 「职责」段视图（T3）：只产结构化值（六槽 + 落点 + 约束两面），整句由算子出 */
function dutyViewOf(M: ModelView, shared: SharedView, h: Helpers): DutyFacts {
  const a = M.duty.action
  const subject = typeof a.landingSubject === 'string' ? a.landingSubject : a.emit[a.landingSubject.index]
  const land = landingOf(M, h, subject)
  const items = M.outputs.items
  // B2：`scope` 删槽后，动作限定语按面取值——保留的 `scope`（evidence-reader）> 归位来的
  // `manner.qualifier`（reviewer-audit）> 归属维度词（11 席；值留给 B3d 去后缀）
  const dim = M.seat.dimension ? shared.dimensions?.[M.seat.dimension] ?? M.seat.dimension : ''
  const scope = String(a.scope ?? '') || String(a.manner?.qualifier ?? '') || dim
  return {
    trigger: h.seatDesc,
    action: {
      objects: a.objects,
      scope,
      verb: a.verb,
      emit: a.emit,
      manner: { kind: String(a.manner?.kind ?? '') },
      subject,
      landing: items.length
        ? { kind: 'outputs', items: items.map((i) => ({ text: h.F[i.artifact].text, phase: i.phase })), joiner: a.landingJoiner }
        : { kind: land.kind === 'file' ? 'file' : land.kind === 'artifact' ? 'artifact' : 'ledger', text: land.text },
    },
    constraint: {
      allow: M.permissions.action.allow.map((x) => shared.actions[x]),
      forbid: M.permissions.action.forbid.map((x) => M.permissionGroups[x]?.label || shared.actions[x] || x),
    },
  }
}

/** 「冲突裁决」段视图（T3）：优先级链 + 每条裁决的结构化片段 */
function conflictViewOf(M: ModelView, h: Helpers): ConflictFacts {
  const ranks = M.conflict.order.map((r) => M.conflict.rankLabels[r])
  const cases = M.conflict.decision.cases
    .filter((c): c is { result: string } => typeof c.result === 'string' && c.result !== '')
    .map((c) => {
      const p = M.conflict.phrases[c.result]
      return { label: p.label, direction: p.direction, verb: p.verb, record: h.recLabel(p.mustCarry.record) }
    })
  return { ranks, cases }
}

/** 「一定会」段视图（T4）：时机 / 全局规则 / 落点 / 编号项；整句由算子出 */
function mustViewOf(M: ModelView, h: Helpers): MustFacts {
  const land = landingOf(M, h)
  const items: string[] = []
  for (const rule of M.must ?? []) {
    for (const target of rule.targets) {
      items.push(`${M.vocab.object[target.object]}｜${h.renderRule({ ...rule, targets: [target] }, true)}`)
    }
  }
  return {
    timing: h.timingText,
    globalRules: M.globalRules.map((g) => g.text),
    landing: { kind: land.kind === 'ledger' ? 'ledger' : 'text', text: land.text },
    items,
  }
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
    renderCtx: ctx,
    refs: {},
  }
  const renderObs = (o: Observable): string => {
    const { op, ...args } = o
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
    if (!tree) return []
    const text = sectionOf(M as never, shared as never, tree as never, {
      dutyView: () => dutyViewOf(M, shared, h),
    })
    // `duty` 属 BLOCK_SECTIONS：树分支返回 Block[]（与 never 同形）
    return [raw(text.split('\n')), blank()]
  },

  must(M: ModelView, shared: SharedView, h: Helpers) {
    if (!M.must?.length) return []
    const tree = M.sections?.must
    if (!tree) return []
    const text = sectionOf(M as never, shared as never, tree as never, {
      mustView: () => mustViewOf(M, h),
    })
    return [raw(text.split('\n')), blank()]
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
    if (!tree) return []
    const text = sectionOf(M as never, shared as never, tree as never, {
      conflictView: () => conflictViewOf(M, h),
    })
    // 不在 BLOCK_SECTIONS：返回行数组，由适配层包 raw
    return [...text.split('\n'), '']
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
    // T2：树是唯一出口；视图只给结构化值（档位 / 白名单 / 短标签），句面由算子出
    const tree = M.sections?.permissions
    if (!tree) return []
    const text = sectionOf(M as never, shared as never, tree as never, {
      permissionView: () => permissionViewOf(M as never, h.F),
    })
    return [...text.split('\n'), '']
  },

  ban(M: ModelView, shared: SharedView) {
    // T5：分型由写落点四条件派生（`boundary.kind` 已删）
    if (!writesOf(M)) return []
    const tree = M.sections?.ban
    if (!tree) return []
    const text = sectionOf(M as never, shared as never, tree as never, {
      banView: () => banViewOf(M as never),
    })
    return [...text.split('\n'), '']
  },

  escalation(M: ModelView, shared: SharedView, h: Helpers) {
    // 三段化（2026-11-13）：policy 恒出「越界处置」= 模型步骤（有则加）+ 边界后处理正文
    if (!writesOf(M)) return []
    const esc = M.escalation
    const tree = M.sections?.escalation
    if (tree) {
      const text = sectionOf(M as never, shared as never, tree as never, {
        escalationSteps: () => escalationStepsOf(M, h),
        // X4：后处理正文由 `statementTextEscalation` 出句（判定在 `escalationStatement`：两条复原口径都须声明）
        escalationAftermath: () => opText('statementTextEscalation', {
          text: renderAftermath(M.seat.id, M),
          modes: ['可复原', '不可复原'],
        }),
      })
      return [...text.split('\n'), '']
    }
    const out = ['## 越界处置']
    for (const [i, line] of escalationStepsOf(M, h).entries()) out.push(`${i + 1}. ${line}`)
    out.push(opText('statementTextEscalation', {
      text: renderAftermath(M.seat.id, M),
      modes: ['可复原', '不可复原'],
    }), '')
    return out
  },
}
