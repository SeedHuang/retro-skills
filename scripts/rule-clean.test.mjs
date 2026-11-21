// rule-clean 测试：按模型裁 manifest 键与目录（spec 多模型 §4.4 / AC6）；预演不写盘
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, writeFileSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const CLI = join(HERE, 'rule-clean.mjs')

/** 双模型夹具：理解度 runs 两级 + 执行度 runs/submissions 两级 + replays 两级 + byModel manifest */
function fixture() {
  const root = mkdtempSync(join(tmpdir(), 'rule-clean-'))
  const write = (rel, obj) => {
    const p = join(root, rel)
    mkdirSync(dirname(p), { recursive: true })
    writeFileSync(p, JSON.stringify(obj, null, 2))
  }
  const base = 'tools/docgen/models/rules/jsons/demo'
  const uEntry = { status: 'pass', runIds: [], attempts: 3, reasons: [] }
  write(`${base}/understanding/manifest.json`, {
    rule: 'demo', version: 'v2', overall: 'pass', skipped: [], nodes: {},
    questions: { C01: { models: { ModelA: { ...uEntry }, ModelB: { ...uEntry } } } },
    models: { ModelA: { statusCounts: { pass: 1 }, understandingScore: { passed: 1, applicable: 1, rate: 1 } } },
  })
  write(`${base}/execution/manifest.json`, {
    rule: 'demo', version: 'v8', overall: 'pass', skipped: [],
    tasks: { T01: { models: { ModelA: { status: 'pass', runIds: [], runs: [], firstPass: true }, ModelB: { status: 'pass', runIds: [], runs: [], firstPass: true } } } },
    models: { ModelA: { statusCounts: { pass: 1 }, executionScore: { passed: 5, applicable: 5, rate: 1 } } },
  })
  write(`${base}/understanding/questions.json`, { rule: 'demo', cases: [{ id: 'C01' }] })
  write(`${base}/execution/tasks.json`, { rule: 'demo', version: 'v8', tasks: [{ id: 'T01' }] })
  for (const model of ['ModelA', 'ModelB']) {
    const s = model === 'ModelA' ? '01' : '02'
    write(`${base}/understanding/runs/20261120-v2/${model}/C01-20261120-${s}.json`, { runId: `C01-20261120-${s}`, modelId: model })
    write(`${base}/execution/runs/20261120/${model}/T01-20261120-${s}.json`, { runId: `T01-20261120-${s}`, modelId: model })
    write(`${base}/execution/submissions/20261120-v8/${model}/T01-e1-01.json`, { submissionId: 'T01-e1-01', modelId: model })
    write(`${base}/execution/replays/20261120-v8/${model}/T01-20261120-${s}-R1.json`, { runId: `T01-20261120-${s}`, replayerId: 'R1', items: {} })
  }
  write(`${base}/understanding/leaves.json`, { rule: 'demo', leaves: [] })
  write(`${base}/execution/round-meta.json`, {
    rule: 'demo',
    models: {
      ModelA: { specVersion: 'v8', durationMs: 1000, measure: 'measure-command' },
      ModelB: { specVersion: 'v8', durationMs: 2000, measure: 'measure-command' },
    },
  })
  return root
}

test('clean --model ModelA：裁 A 键与 A 目录，B 完好；全模型删光 → 整题置 null（AC6）', () => {
  const root = fixture()
  try {
    const r = spawnSync(process.execPath, [CLI, '--rule', 'demo', '--model', 'ModelA', '--yes', '--root', root], { encoding: 'utf8' })
    assert.equal(r.status, 0, r.stderr)
    const base = join(root, 'tools/docgen/models/rules/jsons/demo')
    // A 的目录删除、B 的目录完好
    assert.equal(existsSync(join(base, 'understanding/runs/20261120-v2/ModelA')), false)
    assert.equal(existsSync(join(base, 'understanding/runs/20261120-v2/ModelB')), true)
    assert.equal(existsSync(join(base, 'execution/runs/20261120/ModelA')), false)
    assert.equal(existsSync(join(base, 'execution/submissions/20261120-v8/ModelA')), false)
    assert.equal(existsSync(join(base, 'execution/replays/20261120-v8/ModelA')), false)
    assert.equal(existsSync(join(base, 'execution/replays/20261120-v8/ModelB')), true)
    // manifest：A 键裁掉、B 保留；顶层 models.<A> 也裁掉
    const u = JSON.parse(readFileSync(join(base, 'understanding/manifest.json'), 'utf8'))
    assert.equal(u.questions.C01.models.ModelA, undefined)
    assert.equal(u.questions.C01.models.ModelB.status, 'pass')
    assert.equal(u.models.ModelA, undefined)
    const e = JSON.parse(readFileSync(join(base, 'execution/manifest.json'), 'utf8'))
    assert.equal(e.tasks.T01.models.ModelA, undefined)
    assert.equal(e.tasks.T01.models.ModelB.status, 'pass')
    assert.equal(e.models.ModelA, undefined)
    // round-meta：只裁 A 键，B 保留，文件不删
    const rm = JSON.parse(readFileSync(join(base, 'execution/round-meta.json'), 'utf8'))
    assert.equal(rm.models.ModelA, undefined)
    assert.equal(rm.models.ModelB.durationMs, 2000)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('clean --model 裁光全部模型：round-meta 删空 → 整文件删除', () => {
  const root = fixture()
  try {
    const r = spawnSync(process.execPath, [CLI, '--rule', 'demo', '--model', 'ModelA,ModelB', '--yes', '--root', root], { encoding: 'utf8' })
    assert.equal(r.status, 0, r.stderr)
    assert.match(r.stdout, /round-meta：已清空并删除/)
    assert.equal(existsSync(join(root, 'tools/docgen/models/rules/jsons/demo/execution/round-meta.json')), false)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('clean --all：round-meta 整文件删除', () => {
  const root = fixture()
  try {
    const r = spawnSync(process.execPath, [CLI, '--rule', 'demo', '--all', '--yes', '--root', root], { encoding: 'utf8' })
    assert.equal(r.status, 0, r.stderr)
    assert.equal(existsSync(join(root, 'tools/docgen/models/rules/jsons/demo/execution/round-meta.json')), false)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('clean --model 不存在的模型：零数据变更（TC-CLEAN-04）', () => {
  const root = fixture()
  try {
    const before = readFileSync(join(root, 'tools/docgen/models/rules/jsons/demo/understanding/manifest.json'), 'utf8')
    const r = spawnSync(process.execPath, [CLI, '--rule', 'demo', '--model', 'NoSuchModel', '--yes', '--root', root], { encoding: 'utf8' })
    assert.equal(r.status, 0)
    const after = readFileSync(join(root, 'tools/docgen/models/rules/jsons/demo/understanding/manifest.json'), 'utf8')
    assert.equal(after, before, '清单零变更')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('clean 预演（无 --yes）：不写盘（TC-MIG-08 同口径）', () => {
  const root = fixture()
  try {
    const r = spawnSync(process.execPath, [CLI, '--rule', 'demo', '--model', 'ModelA', '--root', root], { encoding: 'utf8' })
    assert.equal(r.status, 0)
    assert.match(r.stdout, /预演/)
    assert.equal(existsSync(join(root, 'tools/docgen/models/rules/jsons/demo/understanding/runs/20261120-v2/ModelA')), true, '未真删')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('clean --all：A/B 证据（ab-*.json）一并删除', () => {
  const root = fixture()
  try {
    const ab = join(root, 'tools/docgen/models/rules/jsons/demo/execution/ab-v8-v9.json')
    writeFileSync(ab, JSON.stringify({ from: 'v8', to: 'v9', diffs: 0 }))
    const r = spawnSync(process.execPath, [CLI, '--rule', 'demo', '--all', '--yes', '--root', root], { encoding: 'utf8' })
    assert.equal(r.status, 0, r.stderr)
    assert.equal(existsSync(ab), false)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('clean --model：A/B 证据保留（跨模型审计件）', () => {
  const root = fixture()
  try {
    const ab = join(root, 'tools/docgen/models/rules/jsons/demo/execution/ab-v8-v9.json')
    writeFileSync(ab, JSON.stringify({ from: 'v8', to: 'v9', diffs: 0 }))
    const r = spawnSync(process.execPath, [CLI, '--rule', 'demo', '--model', 'ModelA', '--yes', '--root', root], { encoding: 'utf8' })
    assert.equal(r.status, 0, r.stderr)
    assert.equal(existsSync(ab), true)
  } finally { rmSync(root, { recursive: true, force: true }) }
})
