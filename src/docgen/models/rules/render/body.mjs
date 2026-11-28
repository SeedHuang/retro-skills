// rule 正文装配（spec §7.3）：返回 Block[]；尾换行由末尾 blank() 承载（D5 / I4）
import { h1, blank, para, notes, bullets } from '@seedhuang/retro-skills-utils/markdown'
import { renderTrigger, renderObligation, renderGloss } from '../types/schema.mjs'

export function renderBody(rule) {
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
      : [blank(), ...(rule.refs?.length ? [para(`另见：${rule.refs.join('、')}`)] : []), para(`落点：${rule.landing}`)]),
    blank(),
  ]
  return blocks
}
