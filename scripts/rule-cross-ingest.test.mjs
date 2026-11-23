// rule-cross ingest：形状错误显式拒绝（不再把任意对象当单条）
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { splitRow } from '../tools/execution-matrix/markdown-rows.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
const CLI = join(HERE, 'rule-cross.mjs')
const mkRoot = () => mkdtempSync(join(tmpdir(), 'rule-cross-'))
const runCli = (args) => spawnSync(process.execPath, [CLI, ...args], { encoding: 'utf8' })

test('ingest 形状不对 → exit 1，不写 cross-model.json', () => {
  const root = mkRoot()
  try {
    const file = join(root, 'bad.json')
    writeFileSync(file, JSON.stringify({ id: 'C01', answer: ['A'] }))
    const r = runCli(['ingest', '--model', 'M1', '--file', file, '--out', root])
    assert.equal(r.status, 1)
    assert.match(r.stderr, /形状不对/)
    assert.equal(existsSync(join(root, 'cross-model.json')), false)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('ingest answers 为空 → exit 1', () => {
  const root = mkRoot()
  try {
    const file = join(root, 'empty.json')
    writeFileSync(file, JSON.stringify({ answers: [] }))
    const r = runCli(['ingest', '--model', 'M1', '--file', file, '--out', root])
    assert.equal(r.status, 1)
    assert.match(r.stderr, /没有任何作答/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('ingest {"answers":[...]} 合法 → exit 0 并写 cross-model.json', () => {
  const root = mkRoot()
  try {
    const file = join(root, 'ok.json')
    writeFileSync(file, JSON.stringify({ answers: [{ id: 'C01', answer: ['A'], confidence: '确定' }] }))
    const r = runCli(['ingest', '--model', 'M1', '--file', file, '--out', root])
    assert.equal(r.status, 0, r.stderr)
    assert.equal(existsSync(join(root, 'cross-model.json')), true)
    // 顺带生成的报告表：所有表格行列数与表头一致
    const report = readFileSync(join(root, 'cross-model-report.md'), 'utf8')
    let width = 0
    for (const line of report.split(/\r?\n/)) {
      if (!line.startsWith('|')) { width = 0; continue }
      const n = splitRow(line).length
      if (width === 0) width = n
      assert.equal(n, width, line)
    }
  } finally { rmSync(root, { recursive: true, force: true }) }
})
