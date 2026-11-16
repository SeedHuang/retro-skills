// 出题 CLI 测试（spec §3.3 / §4.2）：leaves 只读、matrix 落盘、题按域挂叶子、覆盖率实算
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'
import { buildMatrix, loadLeaves, renderMatrixMd, writeMatrixArtifacts } from './rule-questions.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
const CLI = join(HERE, 'rule-questions.mjs')
const RULE = 'evidence-before-conclusion'

test('leaves 子命令：exit 0，输出叶子清单与未决词', () => {
  const r = spawnSync(process.execPath, [CLI, 'leaves', '--rule', RULE], { encoding: 'utf8' })
  assert.equal(r.status, 0, r.stderr)
  const doc = JSON.parse(r.stdout)
  assert.equal(doc.rule, RULE)
  assert.ok(doc.leaves.length > 0)
  assert.equal(doc.unresolvedWords.length, 4)
})

test('matrix 子命令：落 leaves.json / matrix.json / matrix-leaves.md，不碰 matrix.md', () => {
  const dir = mkdtempSync(join(tmpdir(), 'rule-questions-'))
  try {
    const { matrix } = writeMatrixArtifacts(RULE, dir)
    const leaves = JSON.parse(readFileSync(join(dir, 'leaves.json'), 'utf8'))
    const saved = JSON.parse(readFileSync(join(dir, 'matrix.json'), 'utf8'))
    const md = readFileSync(join(dir, 'matrix-leaves.md'), 'utf8')
    assert.equal(leaves.leaves.length, matrix.coverage.leaves)
    assert.deepEqual(saved.coverage, matrix.coverage)
    assert.match(md, /不替代/)
    assert.match(md, /## 一、叶子清单/)
    assert.equal(saved.rows.length, leaves.leaves.length)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('题按 dependsOn 的域挂到叶子；缺 dependsOn 记 unassigned，覆盖率实算', () => {
  const leavesDoc = {
    rule: 'r',
    leaves: [
      { leafId: 'L-A', domain: 'D-数字', path: 'assert[0]', kind: 'nonEmpty', manual: false },
      { leafId: 'L-B', domain: 'D-目标', path: 'assert[1]', kind: 'nonEmpty', manual: false },
      { leafId: 'L-C', domain: 'D-查无', path: 'assert[2]', kind: 'nonEmpty', manual: false },
    ],
    unresolvedWords: [],
  }
  const matrix = buildMatrix(leavesDoc, {
    cases: [
      { id: 'C01', dependsOn: ['D-数字'] },
      { id: 'C02', dependsOn: ['D-数字', 'D-目标'] },
    ],
  })
  assert.deepEqual(matrix.rows.map((r) => r.questionIds), [['C01', 'C02'], ['C02'], []])
  assert.deepEqual(matrix.rows.map((r) => r.covered), [true, true, false])
  assert.deepEqual(matrix.unassigned, ['L-C'])
  assert.deepEqual(matrix.coverage, { leaves: 3, covered: 2, rate: 0.6667 })
  assert.match(renderMatrixMd(leavesDoc, matrix), /\| L-C \| D-查无 \|/)
})

test('存量题没有 dependsOn 时全部叶子记未覆盖，不伪造题号', () => {
  const matrix = buildMatrix(loadLeaves(RULE), { cases: [{ id: 'C01' }] })
  assert.equal(matrix.coverage.covered, 0)
  assert.equal(matrix.unassigned.length, matrix.coverage.leaves)
  assert.ok(matrix.rows.every((r) => r.questionIds.length === 0))
})

test('未知子命令与缺参数均 exit 2', () => {
  const unknown = spawnSync(process.execPath, [CLI, 'check', '--rule', RULE], { encoding: 'utf8' })
  assert.equal(unknown.status, 2)
  assert.match(unknown.stderr, /NotImplemented/)
  const noRule = spawnSync(process.execPath, [CLI, 'leaves'], { encoding: 'utf8' })
  assert.equal(noRule.status, 2)
})
