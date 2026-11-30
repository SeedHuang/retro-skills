import test from 'node:test'
import assert from 'node:assert/strict'
import { exitCodeFor } from '../exitCodes.ts'

// spec §5：模型契约的失败面一律是业务失败（exit 1），不得落成 exit 2 / 抛出「未知错误码」
test('业务错误码统一 exit 1', () => {
  const codes = ['UNKNOWN_KEY', 'UNKNOWN_OPERATOR', 'UNKNOWN_TYPE', 'UNKNOWN_NODE', 'PROSE_VALUE', 'DEF_DANGLING', 'DEF_ORPHAN', 'DEF_DUPLICATE', 'DEF_INDEX_STALE', 'INDEX_MISSING', 'INDEX_STALE', 'INDEX_EMPTY_FAMILY', 'OUTPUT_MISMATCH', 'SKILL_COPY', 'SKILL_POINTER', 'TERM_UNREGISTERED', 'BASELINE_NO_NOTE']
  for (const code of codes) assert.equal(exitCodeFor(code), 1, `${code} 未登记为 exit 1`)
})
