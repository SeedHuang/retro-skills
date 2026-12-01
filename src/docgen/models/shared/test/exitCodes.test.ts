// 算子组合失败面新增码的映射回归：未登记的码会让 exitCodeFor 抛错、cli 兜底成 exit 2
import test from 'node:test'
import assert from 'node:assert/strict'
import { exitCodeFor } from '../../../builders/cli/exitCodes.ts'

const NEW_CODES = [
  'DEPRECATED_ARG_TYPE', 'BAD_OP_NODE', 'NEG_UNSUPPORTED', 'JUDGE_MISSING',
  'DEPTH_EXCEEDED', 'UNMAPPED_STRUCTURE', 'OPERATOR_UNJUDGED',
  'ATTRIBUTION_MISSING', 'STALE_ATTRIBUTION', 'UNATTRIBUTED_SENTENCE',
]

test('新增码全部映射 exit 1（共 10 个）', () => {
  for (const c of NEW_CODES) assert.equal(exitCodeFor(c), 1, c)
  assert.equal(NEW_CODES.length, 10)
})
