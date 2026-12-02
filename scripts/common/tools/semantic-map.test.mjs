// 语义映射单测（spec §4.4 / §5.1 / §6 门 10）：beforeRef 解析、三类行判据、多重集差。
import test from 'node:test'
import assert from 'node:assert/strict'
import { checkMap, parseBeforeRef, sentenceDiff, validateRow } from './semantic-map.mjs'

const BATCHES = [{ id: 'X4', date: '2026-12-02', gateRecord: 'docs/devworkflows/x/gate-record.md', base: 'aaaaaaa', tip: 'bbbbbbb' }]
const ROWS = [
  { kind: 'rewrite', file: 'output/agents/a.md', before: '旧', beforeRef: 'gen:aaaaaaa:output/agents/a.md:1', after: '新', batch: 'X4' },
  { kind: 'delete', file: 'output/agents/a.md', before: '删', beforeRef: 'gen:aaaaaaa:output/agents/a.md:2', afterAbsentReason: '已由权限段承载', batch: 'X4' },
  { kind: 'move', fromFile: 'output/agents/a.md', toFile: 'output/agents/b.md', before: '搬', after: '搬', beforeRef: 'gen:aaaaaaa:output/agents/a.md:3', batch: 'X4' },
]

test('beforeRef：三段式可解析；非三段式返回 null', () => {
  assert.deepEqual(parseBeforeRef('gen:aaaaaaa:output/agents/a.md:75'), { sha: 'aaaaaaa', file: 'output/agents/a.md', line: 75 })
  assert.equal(parseBeforeRef('output/agents/a.md:75'), null)
  assert.equal(parseBeforeRef(''), null)
})

test('SEMANTIC_MAP_COMPLETE：三类行齐备 → rows 3/3', () => {
  const out = checkMap({ batches: BATCHES, rows: ROWS })
  assert.equal(out.text, 'rows 3/3')
  assert.equal(out.ok, true)
})

test('SEMANTIC_MAP_COMPLETE：beforeRef 的 sha ≠ 该批 base → 分子少一', () => {
  const bad = { ...ROWS[0], beforeRef: 'gen:0000000:output/agents/a.md:1' }
  const out = checkMap({ batches: BATCHES, rows: [bad, ROWS[1], ROWS[2]] })
  assert.equal(out.text, 'rows 2/3')
  assert.match(out.reasons[0], /beforeRef-sha-mismatch/)
})

test('SEMANTIC_MAP_COMPLETE：空表 → rows 0/0 且判据失能（不得报绿）', () => {
  const out = checkMap({ batches: [], rows: [] })
  assert.equal(out.text, 'rows 0/0')
  assert.equal(out.ok, false)
})

test('move 行的 beforeRef 必须指 fromFile', () => {
  const bad = { ...ROWS[2], fromFile: 'output/agents/c.md' }
  assert.match(validateRow(bad, BATCHES), /beforeRef-file-mismatch/)
})

test('多重集差：同文件改写计 2 句，删除计 1 句，跨文件搬运计 2 句', () => {
  const base = { 'output/agents/a.md': ['甲', '乙', '丙'] }
  const rewrite = sentenceDiff(base, { 'output/agents/a.md': ['甲', '丁', '丙'] })
  assert.equal(rewrite.changed, 2)
  assert.equal(rewrite.removed.length, 1)
  assert.equal(rewrite.added.length, 1)
  const del = sentenceDiff(base, { 'output/agents/a.md': ['甲', '乙'] })
  assert.equal(del.changed, 1)
  const move = sentenceDiff(base, { 'output/agents/a.md': ['甲', '乙'], 'output/agents/b.md': ['丙'] })
  assert.equal(move.changed, 2)
  assert.equal(move.moved.length, 1)
})
