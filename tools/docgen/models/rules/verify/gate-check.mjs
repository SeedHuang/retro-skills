// 零追问门（spec §3.5）：followupCount / fourQuestions / aiFilterCalibrated / 未决词
// 只读 questions + leaves；输出 { ok, errors, warnings }，错误码统一 E_GATE。
import { UNRESOLVED_WORDS } from './predicates.mjs'

const STATUSES = ['pass', 'blocked-gate']
const FOUR = ['when', 'action', 'target', 'doneValue']
const VAGUE = ['看情况', '合理', '适当']
const READER_CONTEXT = 'no-repo-context'

/** 未决词 → 受影响域（已改的词不再冻结） */
export function blockingDomains(leavesDoc) {
  const words = leavesDoc?.unresolvedWords ?? UNRESOLVED_WORDS
  const map = new Map()
  for (const w of words) {
    if (w.status === '已改') continue
    for (const d of w.affects ?? []) map.set(d, w.word)
  }
  return map
}

/**
 * 校验每题的门字段。
 * aiFilterCalibrated=false 时四问只作快筛（记 warning），不单独判红（spec §3.5）。
 */
export function checkGates(questions, leavesDoc) {
  const errors = []
  const warnings = []
  const blocked = blockingDomains(leavesDoc)
  const err = (id, message) => errors.push({ code: 'E_GATE', questionId: id, message })

  for (const c of questions.cases ?? []) {
    const id = c.id ?? '(无 id)'
    const gate = c.gate
    if (!gate) {
      err(id, '缺 gate')
      continue
    }
    if (!Number.isInteger(gate.followupCount)) err(id, 'followupCount 必须是整数')
    else if (gate.followupCount > 0) err(id, `零追问门未过：followupCount=${gate.followupCount}`)
    if (!STATUSES.includes(gate.status)) err(id, `gate.status 非法：${gate.status}`)
    if (gate.readerContext !== READER_CONTEXT) err(id, `readerContext 须为 ${READER_CONTEXT}`)

    const badFour = FOUR.filter((k) => {
      const v = gate.fourQuestions?.[k]
      return typeof v !== 'string' || v.trim() === '' || VAGUE.some((w) => v.includes(w))
    })
    if (badFour.length) {
      const msg = `规范性四问不合格：${badFour.join('、')}`
      if (gate.aiFilterCalibrated === false) warnings.push({ code: 'W_GATE', questionId: id, message: msg })
      else err(id, msg)
    }

    const hits = [...new Set((c.dependsOn ?? []).filter((d) => blocked.has(d)).map((d) => blocked.get(d)))]
    if (hits.length && gate.status === 'pass') err(id, `引用未决词却标 pass：${hits.join('、')}`)
  }
  return { ok: errors.length === 0, errors, warnings }
}
