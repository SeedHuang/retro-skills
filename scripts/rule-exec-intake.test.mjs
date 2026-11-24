// rule-exec 入口层：semantic-only 批量 replay / --stability-file
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { resolveStability, semanticItems } from './rule-exec.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
const CLI = join(HERE, 'rule-exec.mjs')
const mkRoot = () => mkdtempSync(join(tmpdir(), 'rule-exec-intake-'))

function fixture() {
  const root = mkRoot()
  const R = join(root, 'tools', 'docgen', 'models', 'rules', 'jsons', 'demo', 'execution')
  mkdirSync(join(R, 'runs', 'M1'), { recursive: true })
  writeFileSync(join(R, 'tasks.json'), JSON.stringify({ rule: 'demo', version: 'v9', tasks: [{ id: 'T01' }] }))
  writeFileSync(join(R, 'runs', 'M1', 'T01-20260101-01.json'), JSON.stringify({ runId: 'T01-20260101-01', taskId: 'T01', modelId: 'M1', specVersion: 'v9', answer: {} }))
  writeFileSync(join(R, 'eval-run.json'), JSON.stringify({ reportDir: 'x', startedAt: new Date().toISOString(), specVersion: 'v9', finishedAt: null, abandoned: false }))
  return root
}

/** 预置复述开始时间（spec §5.3 replay 守卫）；批量用例直连 CLI，未经 replay-input */
function stampReplays(root, keys) {
  const dir = join(root, 'tools', 'docgen', 'models', 'rules', 'jsons', 'demo', 'execution', 'timing')
  mkdirSync(dir, { recursive: true })
  for (const key of keys) writeFileSync(join(dir, `${key}.json`), JSON.stringify({ key, startedAt: new Date().toISOString(), meta: {} }))
}

const replayCount = (root) => {
  const dir = join(root, 'tools', 'docgen', 'models', 'rules', 'jsons', 'demo', 'execution', 'replays')
  return existsSync(dir) ? readdirSync(dir, { recursive: true }).filter((n) => String(n).endsWith('.json')).length : 0
}

test('semanticItems：对象 / 字符串数组两种形态', () => {
  assert.deepEqual(semanticItems({ o2: { status: 'satisfied', where: 'applicability' }, o3: { status: 'missing' } }), {
    o2: { status: 'satisfied', where: 'applicability' },
    o3: { status: 'missing' },
  })
  assert.deepEqual(semanticItems(['o2:satisfied:applicability', 'o3:na:目标不适用']), {
    o2: { status: 'satisfied', where: 'applicability' },
    o3: { status: 'na', why: '目标不适用' },
  })
  assert.throws(() => semanticItems({ o1: { status: 'missing' } }), (e) => e.exitCode === 2)
})

test('resolveStability：文件读取；与 inline 互斥；坏文件 exit 2', () => {
  const root = mkRoot()
  try {
    const file = join(root, 'stability.json')
    const value = [{ variant: 'E1', verdict: 'pass' }, { variant: 'E2', verdict: 'pass' }, { variant: 'E3', verdict: 'pass' }]
    writeFileSync(file, JSON.stringify(value))
    assert.deepEqual(resolveStability({ 'stability-file': file }), value)
    assert.throws(() => resolveStability({ stability: '[]', 'stability-file': file }), (e) => e.exitCode === 2)
    assert.throws(() => resolveStability({ 'stability-file': join(root, 'missing.json') }), (e) => e.exitCode === 2)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('replay --file semantic-only：脚本四项派生，成功落盘', () => {
  const root = fixture()
  try {
    const batch = join(root, 'batch.json')
    writeFileSync(batch, JSON.stringify({
      defaults: { task: 'T01', sessionId: 'S1' },
      replays: [{ run: 'T01-20260101-01', replayer: 'R1', semantic: { o2: { status: 'satisfied', where: 'applicability' }, o3: { status: 'satisfied', where: 'target' } } }],
    }))
    stampReplays(root, ['T01-20260101-01-R1'])
    const r = spawnSync(process.execPath, [CLI, 'replay', '--rule', 'demo', '--file', batch, '--root', root], { encoding: 'utf8' })
    assert.equal(r.status, 0, r.stderr)
    assert.equal(replayCount(root), 1)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('replay --file：semantic 与 items 互斥；未知 o1 → 该项失败', () => {
  const root = fixture()
  try {
    const batch = join(root, 'batch.json')
    writeFileSync(batch, JSON.stringify({
      defaults: { task: 'T01', sessionId: 'S1' },
      replays: [
        { run: 'T01-20260101-01', replayer: 'R1', items: { o1: { status: 'missing' } }, semantic: { o2: { status: 'missing' } } },
        { run: 'T01-20260101-01', replayer: 'R2', semantic: { o1: { status: 'missing' } } },
      ],
    }))
    stampReplays(root, ['T01-20260101-01-R1', 'T01-20260101-01-R2'])
    const r = spawnSync(process.execPath, [CLI, 'replay', '--rule', 'demo', '--file', batch, '--root', root], { encoding: 'utf8' })
    assert.equal(r.status, 1)
    assert.equal(replayCount(root), 0)
  } finally { rmSync(root, { recursive: true, force: true }) }
})
