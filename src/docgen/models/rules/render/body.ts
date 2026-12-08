// rule 正文装配（spec §7.3）：返回 Block[]；尾换行由末尾 blank() 承载（D5 / I4）
import { h1, blank, para, notes, bullets, raw, renderBlocks, type Block } from '@seedhuang/retro-skills-utils/markdown'
import { renderTrigger, renderObligation, renderGloss, type Rule } from '../types/schema.ts'
import { sectionOf } from '../../../infra/render.ts'
import { opText } from '../../shared/op-text.ts'
import type { ValueRecord } from '../../shared/operators.ts'

/** 另见条目（批 4：字符串 → { kind, target } 对象；过渡期兼容两者） */
interface RefView { kind?: string; target?: string }
function refTarget(r: string | ValueRecord): string {
  if (typeof r === 'string') return r
  const obj = r as RefView
  return obj?.target ?? ''
}

// 框架句单源（B4）：义务句与定义句各只此一处字面量，正文两处引用点皆取常量
const OBLIGATION_HEAD = '义务（全部成立才合规；缺一件 = 不合格）：'
const GLOSS_HEAD = '定义（读判据前先看）：'

// infra 侧按 kind 声明的最小面调段函数；渲染只读 rule 模型的几个键
export function renderBody(M: Rule): Block[] {
  const rule = M
  const obligations = rule.assert ?? []
  // P4 rule 段：模型带 `sections.body` 节点树时走 walk（标题/引用/各块由布局与段级算子给）
  const sections = M.sections
  const tree = !!sections && typeof sections === 'object' && !Array.isArray(sections) ? sections.body : undefined
  if (tree) {
    const text = sectionOf(M as never, {}, tree as never, {
      ruleTitle: () => String(rule.title ?? ''),
      // X4：触发与义务由陈述算子出句（attribution 记 judge carrier）
      ruleTriggerLine: () => opText('statementTextRuleTrigger', {
        text: `触发：${renderTrigger(rule)}`,
      }),
      ruleObligationsBlock: () => opText('statementTextObligation', {
        text: [OBLIGATION_HEAD, ...obligations.map((a, i) => renderObligation(a, i))].join('\n'),
        markers: ['全部成立', '缺一件'],
      }),
      ruleGlossBlock: () => {
        const glosses = obligations.flatMap((a, i) => (a.gloss ?? []).map((g) => ({ g, no: i + 1 })))
        if (!glosses.length) return ''
        return [GLOSS_HEAD, renderBlocks([bullets(glosses.map(({ g, no }) => `${g.term}：${renderGloss(g, no)}`))])].join('\n')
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
  const glosses = obligations.flatMap((a, i) => (a.gloss ?? []).map((g) => ({ g, no: i + 1 })))
  const blocks = [
    h1(String(rule.title ?? '')),
    blank(),
    notes(`触发：${renderTrigger(rule)}`),
    blank(),
    para(OBLIGATION_HEAD),
    ...obligations.map((a, i) => para(renderObligation(a, i))),
    ...(glosses.length
      ? [blank(), para(GLOSS_HEAD), bullets(glosses.map(({ g, no }) => `${g.term}：${renderGloss(g, no)}`))]
      : []),
    ...(rule.renderMeta === false
      ? []
      : [blank(), ...(rule.refs?.length ? [para(`另见：${rule.refs.map(refTarget).join('、')}`)] : []), para(`落点：${rule.landing?.target ?? ''}`)]),
    blank(),
  ]
  return blocks
}
