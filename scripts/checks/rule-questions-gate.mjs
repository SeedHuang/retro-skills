// ⑪ 段判定（spec §3.8 / plan S8）：把 rule-questions check 的退出码折成「是否判红」。
// 软门只豁免「未签署」（E_KEY_SIGN）；其它错误码（E_COVERAGE / E_GATE / E_FACT_* 等）一律判红。
// 硬门开关：RULE_QUESTIONS_HARD_GATE=1（签署后启用）。

const CODE_RE = /^([A-Z][A-Z_]*)\s/

/**
 * @param {{ status: number|null, stderr?: string, summary?: string, hard?: boolean, spawnError?: unknown }} input
 * @returns {{ failed: boolean, line: string }}
 */
export function judgeRuleQuestionsGate({ status, stderr = '', summary = '', hard = false, spawnError = null }) {
  const errors = stderr.split(/\r?\n/).map((l) => l.trim()).filter(Boolean)
  const codes = errors.map((l) => CODE_RE.exec(l)?.[1]).filter(Boolean)
  const detail = summary ? `（${summary}）` : ''

  if (spawnError || status === null) return { failed: true, line: '[rule-questions] 无法执行规则题库校验' }
  if (status === 0) return { failed: false, line: `[rule-questions] ${summary || 'check ok'}` }

  const onlyUnsigned = codes.length > 0 && codes.every((c) => c === 'E_KEY_SIGN')
  if (hard || !onlyUnsigned) {
    return { failed: true, line: `[rule-questions] ${errors[0] ?? summary}${errors.length ? detail : ''}` }
  }
  return {
    failed: false,
    line: `[rule-questions] 软门：${summary}（首条：${errors[0]}；仅未签署可豁免，其它错误照常判红；签署后设 RULE_QUESTIONS_HARD_GATE=1）`,
  }
}
