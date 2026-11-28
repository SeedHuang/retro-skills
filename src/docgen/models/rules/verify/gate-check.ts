// 零追问门（spec §3.5）：followupCount / fourQuestions / aiFilterCalibrated / 未决词
// 只读 questions + leaves；输出 { ok, errors, warnings }，错误码统一 E_GATE。
import { UNRESOLVED_WORDS } from './predicates.ts'

const STATUSES = ['pass', 'blocked-gate']
const FOUR = ['when', 'action', 'target', 'doneValue']
const VAGUE = ['看情况', '合理', '适当']
const READER_CONTEXT = 'no-repo-context'

// ── 类型面：只描述题库 / leaves 的形状（数据来自 JSON），判据与文案一字不动 ──
/** 门的形状：四问 + 校准标记（缺 status 由 `!STATUSES.includes` 判红，故按必填声明） */
interface Gate {
  followupCount: number
  status: string
  readerContext?: string
  fourQuestions?: Record<string, string>
  aiFilterCalibrated?: boolean
}
/** 单题的最小面：本模块只读 id / dependsOn / gate */
interface QuestionCase { id?: string; dependsOn?: string[]; gate?: Gate }
/** 未决词：词 + 状态 + 影响域 */
interface UnresolvedWord { word: string; status?: string; affects?: string[] }
/** leaves.json 的最小面：本模块只读未决词段 */
interface LeavesDoc { unresolvedWords?: UnresolvedWord[] }
/** 校验产物：码 + 题号 + 文案 */
interface GateFinding { code: string; questionId: string; message: string }
interface GateResult { ok: boolean; errors: GateFinding[]; warnings: GateFinding[] }

/** 未决词 → 受影响域（已改的词不再冻结） */
export function blockingDomains(leavesDoc: LeavesDoc): Map<string, string> {
  const words = leavesDoc?.unresolvedWords ?? UNRESOLVED_WORDS
  const map = new Map<string, string>()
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
export function checkGates(questions: { cases?: QuestionCase[] }, leavesDoc: LeavesDoc): GateResult {
  const errors: GateFinding[] = []
  const warnings: GateFinding[] = []
  const blocked = blockingDomains(leavesDoc)
  const err = (id: string, message: string) => errors.push({ code: 'E_GATE', questionId: id, message })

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
