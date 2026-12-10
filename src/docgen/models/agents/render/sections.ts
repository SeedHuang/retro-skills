import { TIERS } from '../../../builders/agents/policy/definitions/tiers.ts'
import type { Block } from '@seedhuang/retro-skills-utils/markdown'
import { OPERATORS, type Observable, type AgentOpCtx } from '../../shared/operators.ts'
import { visit, type WalkCtx } from '../../shared/walk.ts'
import type { DocNode } from '../../shared/layouts.ts'
import { descriptionOf } from '../../../infra/render.ts'
import { SECTION_OPS } from './section-ops.ts'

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

/** 触发声明（`seat.triggers[*]`）：元素式（objects / action / timing / schedule）或具名式（id + text） */
interface TriggerView {
  id: string
  text?: string
  objects?: string[]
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
export type SharedView = {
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
export type ModelView = {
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
export interface Helpers {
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

/** 段表只作转发：11 段实现已迁 `section-ops.ts`（`prose-scan` 的段定位随之切源） */
export const sections = Object.fromEntries(
  Object.entries(SECTION_OPS).map(([k, v]) => [k, v.blocks]),
) as Record<string, (M: ModelView, shared: SharedView, h: Helpers) => Block[]>
