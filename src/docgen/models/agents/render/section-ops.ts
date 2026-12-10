// section 算子表（spec §3.1 ④）：11 段各一个算子，键 = 节 id。
// 每项只含 `id` / `blocks`：`required` / `when` / `after` 属骨架，`slots` / `repeat` 已删不留。
// `blocks` 而不是 `render`：一个返回 `Block[]`、一个返回 `string`，刻意与句子算子区分。
// 本表**不并入** `OPERATORS`，也不出现 `kind: 'section'`（TC-027 / TC-033）。
import { h1, h2, para, bullets, raw, blank, tableLines, type Block } from '@seedhuang/retro-skills-utils/markdown'
import { sectionOf } from '../../../infra/render.ts'
import { renderAftermath } from '../../../builders/agents/components/renderBoundary.ts'
import { permissionViewOf, banViewOf } from '../../../builders/agents/policy/boundaryInterpreter.ts'
import { writesOf } from '../verify/writes.ts'
import { opText } from '../../shared/op-text.ts'
import type { DutyView as DutyFacts, ConflictView as ConflictFacts, MustView as MustFacts } from '../../shared/operators.ts'
import type { ModelView, SharedView, Helpers } from './section-types.ts'

const renderParts = (parts: readonly (string | { slot: string })[], fill: Record<string, string>) =>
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

function outputFormatFieldLines(o: NonNullable<ModelView['outputFormat']>): string[] {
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

export interface SectionOpSpec {
  id: string
  blocks: (M: ModelView, shared: SharedView, h: Helpers) => Block[]
}

/** 段标题词（标签而非散文）：模块级常量，段方法体内不写字面量（`SECTION_PROSE` 口径） */
const CARD_TITLE = '角色卡：'
const FIELD_HEAD = '必填字段：'
const CHECK_HEAD = '校验：'

export const SECTION_OPS: Record<string, SectionOpSpec> = {
  frontmatter: {
    id: 'frontmatter',
    blocks: (M, shared, h) => {
      const tree = M.sections?.frontmatter
      if (tree) {
        const text = sectionOf(M as never, shared as never, tree as never)
        return [raw(text.split('\n')), blank(), h1(`${CARD_TITLE}${M.seat.id}`)]
      }
      return [
        raw(['---']),
        para(`name: ${M.seat.id}`),
        para(`description: ${h.seatDesc}`),
        para(`tools: ${h.tools.join(', ')}`),
        raw(['---']),
        blank(),
        h1(`${CARD_TITLE}${M.seat.id}`),
      ]
    },
  },

  duty: {
    id: 'duty',
    blocks: (M, shared, h) => {
      const tree = M.sections?.duty
      if (!tree) return []
      const text = sectionOf(M as never, shared as never, tree as never, { dutyView: () => dutyViewOf(M, shared, h) })
      return [raw(text.split('\n'))]
    },
  },

  must: {
    id: 'must',
    blocks: (M, shared, h) => {
      if (!M.must?.length) return []
      const tree = M.sections?.must
      if (!tree) return []
      const text = sectionOf(M as never, shared as never, tree as never, { mustView: () => mustViewOf(M, h) })
      return [raw(text.split('\n'))]
    },
  },

  never: {
    id: 'never',
    blocks: (M, shared, h) => {
      if (!M.never?.length) return []
      const tree = M.sections?.never
      if (tree) {
        const text = sectionOf(M as never, shared as never, tree as never, { neverItems: () => neverItemsOf(M, h) })
        return [raw(text.split('\n'))]
      }
      return [h2('禁止'), bullets(neverItemsOf(M, h))]
    },
  },

  conflict: {
    id: 'conflict',
    blocks: (M, shared, h) => {
      const tree = M.sections?.conflict
      if (!tree) return []
      const text = sectionOf(M as never, shared as never, tree as never, { conflictView: () => conflictViewOf(M, h) })
      return [raw(text.split('\n'))]
    },
  },

  checklist: {
    id: 'checklist',
    blocks: (M, shared, h) => {
      const tree = M.sections?.checklist
      if (tree) {
        const text = sectionOf(M as never, shared as never, tree as never, {
          checklistTable: () => tableLines(checklistTableOf(M, h)).join('\n'),
        })
        return [raw(text.split('\n'))]
      }
      return [h2('本席清单'), ...tableLines(checklistTableOf(M, h)).map((l) => para(l))]
    },
  },

  outputFormat: {
    id: 'outputFormat',
    blocks: (M, shared, h) => {
      const o = M.outputFormat
      if (!o) return []
      const tree = M.sections?.outputFormat
      if (tree) {
        const text = sectionOf(M as never, shared as never, tree as never, { outputFormatBody: () => outputFormatBodyOf(M, h) })
        return [raw(text.split('\n'))]
      }
      return [
        h2(o.title),
        para(FIELD_HEAD), blank(),
        ...outputFormatFieldLines(o).map((l) => para(l)),
        blank(), para(CHECK_HEAD), blank(),
        ...outputFormatCheckLines(M, h).map((l) => para(l)),
      ]
    },
  },

  outputs: {
    id: 'outputs',
    blocks: (M, shared, h) => {
      if (!M.outputs.items.length) return []
      const tree = M.sections?.outputs
      if (tree) {
        const text = sectionOf(M as never, shared as never, tree as never, { outputsItems: () => outputsItemsOf(M, h) })
        return [raw(text.split('\n'))]
      }
      return [h2('产出'), bullets(outputsItemsOf(M, h))]
    },
  },

  permissions: {
    id: 'permissions',
    blocks: (M, shared, h) => {
      const tree = M.sections?.permissions
      if (!tree) return []
      const text = sectionOf(M as never, shared as never, tree as never, { permissionView: () => permissionViewOf(M as never, h.F) })
      return [raw(text.split('\n'))]
    },
  },

  ban: {
    id: 'ban',
    blocks: (M, shared, h) => {
      if (!writesOf(M)) return []
      const tree = M.sections?.ban
      if (!tree) return []
      const text = sectionOf(M as never, shared as never, tree as never, { banView: () => banViewOf(M as never) })
      void h
      return [raw(text.split('\n'))]
    },
  },

  escalation: {
    id: 'escalation',
    blocks: (M, shared, h) => {
      if (!writesOf(M)) return []
      const tree = M.sections?.escalation
      if (tree) {
        const text = sectionOf(M as never, shared as never, tree as never, {
          escalationSteps: () => escalationStepsOf(M, h),
          escalationAftermath: () => opText('statementTextEscalation', {
            text: renderAftermath(M.seat.id, M),
            modes: ['可复原', '不可复原'],
          }),
        })
        return [raw(text.split('\n'))]
      }
      const out = [h2('越界处置')]
      escalationStepsOf(M, h).forEach((line, i) => out.push(para(`${i + 1}. ${line}`)))
      out.push(para(opText('statementTextEscalation', {
        text: renderAftermath(M.seat.id, M),
        modes: ['可复原', '不可复原'],
      })))
      return out
    },
  },
}
