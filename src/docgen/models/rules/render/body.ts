// rule 正文装配（spec §7.3）：返回 Block[]；尾换行由末尾 blank() 承载（D5 / I4）
import { h1, blank, para, notes, bullets, raw, renderBlocks, type Block } from '@seedhuang/retro-skills-utils/markdown'
import { renderTrigger, renderObligation, renderGloss } from '../types/schema.ts'
import { sectionOf } from '../../../infra/render.ts'
import { opText } from '../../shared/op-text.ts'

// ── 类型面：只描述 rule 模型的形状（数据来自 index.json），渲染文案一字不动 ──
/** 术语解释（`assert[*].gloss`）：文案由 `renderGloss` 按结构派生 */
interface Gloss {
  [key: string]: unknown
  kind: string
  term?: string
}

/** 义务节点（`assert[*]`）：本模块只读 `gloss` */
interface Obligation {
  [key: string]: unknown
  gloss?: Gloss[]
}

/** 另见条目（批 4：字符串 → { kind, target } 对象；过渡期兼容两者） */
interface RefView { [key: string]: unknown; kind?: string; target?: string }
function refTarget(r: unknown): string {
  if (typeof r === 'string') return r
  const obj = r as RefView
  return obj?.target ?? ''
}

/** 规则模型：本模块只读标题 / 义务 / 另见 / 落点 / 是否渲染另见与落点 */
interface RuleView {
  [key: string]: unknown
  title: string
  assert: Obligation[]
  refs?: unknown[]
  landing?: { kind: 'artifact' | 'file' | 'ledger' | 'command' | 'section'; target: string }
  renderMeta?: boolean
}

// infra 侧按 kind 声明的最小面调段函数（M 为 `Record<string, unknown>`）；渲染只读 rule 模型的几个键
export function renderBody(M: Record<string, unknown>): Block[] {
  const rule = M as RuleView
  // P4 rule 段：模型带 `sections.body` 节点树时走 walk（标题/引用/各块由布局与段级算子给）
  const tree = (M.sections as Record<string, unknown> | undefined)?.body
  if (tree) {
    const text = sectionOf(M as never, {}, tree as never, {
      ruleTitle: () => rule.title,
      // X4：触发与义务由陈述算子出句（attribution 记 judge carrier）
      ruleTriggerLine: () => opText('ruleTriggerStatement', {
        text: `触发：${renderTrigger(rule as never)}`,
        trigger: renderTrigger(rule as never),
      }),
      ruleObligationsBlock: () => opText('ruleObligationStatement', {
        text: ['义务（全部成立才合规；缺一件 = 不合格）：', ...rule.assert.map((a, i) => renderObligation(a as never, i))].join('\n'),
        markers: ['全部成立', '缺一件'],
      }),
      ruleGlossBlock: () => {
        const glosses = rule.assert.flatMap((a, i) => (a.gloss ?? []).map((g) => ({ g, no: i + 1 })))
        if (!glosses.length) return ''
        return ['定义（读判据前先看）：', renderBlocks([bullets(glosses.map(({ g, no }) => `${g.term}：${renderGloss(g as never, no)}`))])].join('\n')
      },
      ruleMetaBlock: () => {
        if (rule.renderMeta === false) return ''
        const lines: string[] = []
        if (rule.refs?.length) lines.push(`另见：${rule.refs.map(refTarget).join('、')}`)
        lines.push(`落点：${rule.landing?.target ?? ''}`)
        return lines.join('\n')
      },
    })
    return [raw(text.split('\n')), blank()]
  }
  const glosses = rule.assert.flatMap((a, i) => (a.gloss ?? []).map((g) => ({ g, no: i + 1 })))
  const blocks = [
    h1(rule.title),
    blank(),
    notes(`触发：${renderTrigger(rule)}`),
    blank(),
    para('义务（全部成立才合规；缺一件 = 不合格）：'),
    ...rule.assert.map((a, i) => para(renderObligation(a, i))),
    ...(glosses.length
      ? [blank(), para('定义（读判据前先看）：'), bullets(glosses.map(({ g, no }) => `${g.term}：${renderGloss(g, no)}`))]
      : []),
    ...(rule.renderMeta === false
      ? []
      : [blank(), ...(rule.refs?.length ? [para(`另见：${rule.refs.map(refTarget).join('、')}`)] : []), para(`落点：${rule.landing?.target ?? ''}`)]),
    blank(),
  ]
  return blocks
}
