// L1 / L2 覆盖门：①产物里的结构是否都有布局能表达；②登记算子是否都带得判定理由
import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { scanStructure, scanOperators, crossCheck } from './check-expressiveness.mjs'

test('产物含加粗整行 → UNMAPPED_STRUCTURE', () => {
  assert.deepEqual(scanStructure([{ file: 'x.md', text: '**整行加粗**' }]), ['UNMAPPED_STRUCTURE:x.md:1'])
})

test('六类已映射特征不报', () => {
  const t = '# 标题\n\n- 项\n\n| a | b |\n| --- | --- |\n| 1 | 2 |\n\n> 引用\n'
  assert.deepEqual(scanStructure([{ file: 'y.md', text: t }]), [])
})

test('行内加粗也算表外特征（行号从 1 起）', () => {
  assert.deepEqual(scanStructure([{ file: 'z.md', text: '# 标题\n这一行有**加粗**片段\n' }]), ['UNMAPPED_STRUCTURE:z.md:2'])
})

test('kind=judge 无 judge → OPERATOR_UNJUDGED', () => {
  assert.deepEqual(scanOperators({ a: { kind: 'judge' }, b: { kind: 'text', textReason: 'formatting-only' } }),
    ['OPERATOR_UNJUDGED:a'])
})

test('kind=text 缺 textReason 或为空串 → OPERATOR_UNJUDGED', () => {
  assert.deepEqual(scanOperators({ a: { kind: 'text' }, b: { kind: 'text', textReason: '  ' } }),
    ['OPERATOR_UNJUDGED:a', 'OPERATOR_UNJUDGED:b'])
})

test('假绿护栏：门内 unjudged 为 0 但参数侧有 textReason 失败 → 报 code-mismatch', () => {
  assert.deepEqual(crossCheck([], ['BAD_ARG:ghost.textReason']), ['OPERATOR_UNJUDGED:code-mismatch:1'])
  assert.deepEqual(crossCheck(['OPERATOR_UNJUDGED:ghost'], ['BAD_ARG:ghost.textReason']), [])
})

test('扫描 0 个产物 → exit 1（判据失能）', () => {
  const root = mkdtempSync(join(tmpdir(), 'expr-'))
  try {
    const r = spawnSync(process.execPath, ['scripts/common/checks/check-expressiveness.mjs', '--root', root], { encoding: 'utf8' })
    assert.equal(r.status, 1, r.stdout + r.stderr)
    assert.match(`${r.stdout}${r.stderr}`, /扫描 0 个/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})
