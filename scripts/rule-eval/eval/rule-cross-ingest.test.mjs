// rule-cross ingest：形状错误显式拒绝（不再把任意对象当单条）
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { splitRow } from '../../../tools/execution-matrix/markdown-rows.mjs'
import { REPO } from '../../common/lib/repo-root.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))

const CLI = join(HERE, 'rule-cross.mjs')
const RULE = 'evidence-before-conclusion'

/** 临时 root：复制题库（packet 需要 question.md，ingest/report 需要 questions.json） */
function mkRoot() {
  const root = mkdtempSync(join(tmpdir(), 'rule-cross-'))
  const und = join(root, 'tools', 'docgen', 'models', 'rules', 'jsons', RULE, 'understanding')
  mkdirSync(und, { recursive: true })
  for (const f of ['question.md', 'questions.json']) {
    copyFileSync(join(REPO, 'tools', 'docgen', 'models', 'rules', 'jsons', RULE, 'understanding', f), join(und, f))
  }
  return root
}
const runCli = (args) => spawnSync(process.execPath, [CLI, ...args], { encoding: 'utf8' })
/** packet 先写 cross-<model> 开始时间；ingest 只认它（spec §5.3 / AC14） */
const packet = (root, model = 'M1') => {
  const r = runCli(['packet', '--rule', RULE, '--model', model, '--out', join(root, `p-${model}.md`), '--root', root])
  if (r.status !== 0) throw new Error(r.stderr)
  return r
}

test('ingest 形状不对 → exit 1，不写 cross-model.json', () => {
  const root = mkRoot()
  try {
    packet(root)
    const file = join(root, 'bad.json')
    writeFileSync(file, JSON.stringify({ id: 'C01', answer: ['A'] }))
    const r = runCli(['ingest', '--rule', RULE, '--model', 'M1', '--file', file, '--out', root, '--root', root])
    assert.equal(r.status, 1)
    assert.match(r.stderr, /形状不对/)
    assert.equal(existsSync(join(root, 'cross-model.json')), false)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('ingest answers 为空 → exit 1', () => {
  const root = mkRoot()
  try {
    packet(root)
    const file = join(root, 'empty.json')
    writeFileSync(file, JSON.stringify({ answers: [] }))
    const r = runCli(['ingest', '--rule', RULE, '--model', 'M1', '--file', file, '--out', root, '--root', root])
    assert.equal(r.status, 1)
    assert.match(r.stderr, /没有任何作答/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('ingest {"answers":[...]} 合法 → exit 0 并写 cross-model.json（含正数 durationMs）', () => {
  const root = mkRoot()
  try {
    packet(root)
    const file = join(root, 'ok.json')
    writeFileSync(file, JSON.stringify({ answers: [{ id: 'C01', answer: ['A'], confidence: '确定' }] }))
    const r = runCli(['ingest', '--rule', RULE, '--model', 'M1', '--file', file, '--out', root, '--root', root])
    assert.equal(r.status, 0, r.stderr)
    assert.equal(existsSync(join(root, 'cross-model.json')), true)
    const doc = JSON.parse(readFileSync(join(root, 'cross-model.json'), 'utf8'))
    assert.ok(doc.models.find((m) => m.model === 'M1').durationMs > 0)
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

test('未 packet 直接 ingest → exit 2 且不写 cross-model.json（AC14）', () => {
  const root = mkRoot()
  try {
    const file = join(root, 'ok.json')
    writeFileSync(file, JSON.stringify({ answers: [{ id: 'C01', answer: ['A'], confidence: '确定' }] }))
    const r = runCli(['ingest', '--rule', RULE, '--model', 'M1', '--file', file, '--out', root, '--root', root])
    assert.equal(r.status, 2, `${r.stdout}${r.stderr}`)
    assert.match(r.stderr, /缺跨模型开始时间/)
    assert.match(r.stderr, /packet --model M1/)
    assert.equal(existsSync(join(root, 'cross-model.json')), false)
    const dev = JSON.parse(readFileSync(join(root, 'tools', 'docgen', 'models', 'rules', 'jsons', RULE, 'execution', 'deviations.json'), 'utf8'))
    assert.equal(dev.items.at(-1).kind, 'missing-start')
  } finally { rmSync(root, { recursive: true, force: true }) }
})
