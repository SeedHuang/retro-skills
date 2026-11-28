// rule-clean 测试：按模型裁 manifest 键与目录（spec 多模型 §4.4 / AC6）；预演不写盘
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { appendFileSync, existsSync, mkdirSync, mkdtempSync, writeFileSync, readFileSync, rmSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { GENERATOR_INPUTS, generatorFingerprint } from '../lib/generator-fingerprint.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
const CLI = join(HERE, 'rule-clean.mjs')

/** 双模型夹具：理解度 runs + 执行度 runs/submissions/replays 均为模型单层 + byModel manifest */
function fixture() {
  const root = mkdtempSync(join(tmpdir(), 'rule-clean-'))
  const write = (rel, obj) => {
    const p = join(root, rel)
    mkdirSync(dirname(p), { recursive: true })
    writeFileSync(p, JSON.stringify(obj, null, 2))
  }
  const base = 'data/docgen/models/rules/jsons/demo'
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
    write(`${base}/understanding/runs/${model}/C01-20261120-${s}.json`, { runId: `C01-20261120-${s}`, modelId: model })
    write(`${base}/execution/runs/${model}/T01-20261120-${s}.json`, { runId: `T01-20261120-${s}`, modelId: model })
    write(`${base}/execution/submissions/${model}/v8--T01-e1-${s}.json`, { submissionId: `T01-e1-${s}`, modelId: model, specVersion: 'v8' })
    write(`${base}/execution/replays/${model}/T01-20261120-${s}-R1.json`, { runId: `T01-20261120-${s}`, replayerId: 'R1', items: {} })
  }
  write(`${base}/understanding/runs/contexts.json`, { runId: 'C01-20261119-01' })
  write(`${base}/understanding/leaves.json`, { rule: 'demo', leaves: [] })
  write(`${base}/execution/replay-slim.json`, { used: true, checklistSha: 'abc', fallback: [] })
  write(`${base}/execution/ab-v8-v9.json`, { from: 'v8', to: 'v9', diffs: 0 })
  write(`${base}/execution/round-meta.json`, {
    rule: 'demo',
    models: {
      ModelA: { specVersion: 'v8', durationMs: 1000, measure: 'measure-command' },
      ModelB: { specVersion: 'v8', durationMs: 2000, measure: 'measure-command' },
    },
  })
  write('data/docgen/models/rules/evals/results/demo.json', { rule: 'demo', overall: 'pass' })
  mkdirSync(join(root, 'output', 'rules'), { recursive: true })
  writeFileSync(join(root, 'output', 'rules', 'demo.md'), '# demo\n')
  const sha = createHash('sha256').update(readFileSync(join(root, 'output', 'rules', 'demo.md'))).digest('hex')
  write(`${base}/rule-hash.json`, { rule: 'demo', rulesPath: 'output/rules/demo.md', sha256: sha, evaluatedAt: '2026-11-23T00:00:00Z' })
  return root
}

test('clean --model ModelA：裁 A 键与 A 目录，B 完好；全模型删光 → 整题置 null（AC6）', () => {
  const root = fixture()
  try {
    const r = spawnSync(process.execPath, [CLI, '--rule', 'demo', '--model', 'ModelA', '--yes', '--root', root], { encoding: 'utf8' })
    assert.equal(r.status, 0, r.stderr)
    const base = join(root, 'data/docgen/models/rules/jsons/demo')
    // A 的目录删除、B 的目录完好
    assert.equal(existsSync(join(base, 'understanding/runs/ModelA')), false)
    assert.equal(existsSync(join(base, 'understanding/runs/ModelB')), true)
    assert.equal(existsSync(join(base, 'execution/runs/ModelA')), false)
    assert.equal(existsSync(join(base, 'execution/submissions/ModelA')), false)
    assert.equal(existsSync(join(base, 'execution/replays/ModelA')), false)
    assert.equal(existsSync(join(base, 'execution/replays/ModelB')), true)
    // 派生文件在 --model 下保留
    assert.equal(existsSync(join(base, 'execution/replay-slim.json')), true)
    assert.equal(existsSync(join(base, 'execution/ab-v8-v9.json')), true)
    assert.equal(existsSync(join(base, 'rule-hash.json')), true)
    assert.equal(existsSync(join(root, 'data/docgen/models/rules/evals/results/demo.json')), true)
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
    assert.equal(existsSync(join(root, 'data/docgen/models/rules/jsons/demo/execution/round-meta.json')), false)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('clean --all：round-meta、标记与 evals results 整文件删除', () => {
  const root = fixture()
  try {
    const base = join(root, 'data/docgen/models/rules/jsons/demo')
    const r = spawnSync(process.execPath, [CLI, '--rule', 'demo', '--all', '--yes', '--root', root], { encoding: 'utf8' })
    assert.equal(r.status, 0, r.stderr)
    assert.equal(existsSync(join(base, 'execution/round-meta.json')), false)
    assert.equal(existsSync(join(base, 'rule-hash.json')), false)
    assert.equal(existsSync(join(base, 'understanding/runs/ModelA')), false)
    assert.equal(existsSync(join(base, 'understanding/runs/contexts.json')), true)
    assert.equal(existsSync(join(root, 'data/docgen/models/rules/evals/results/demo.json')), false)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('clean --all 与 --model 同给 → 退出 2，不删任何产物（TC-H3-07）', () => {
  const root = fixture()
  try {
    const base = join(root, 'data/docgen/models/rules/jsons/demo')
    const r = spawnSync(process.execPath, [CLI, '--rule', 'demo', '--all', '--model', 'ModelA', '--yes', '--root', root], { encoding: 'utf8' })
    assert.equal(r.status, 2)
    assert.match(r.stderr, /--all 与 --model 不能同时给/)
    assert.equal(existsSync(join(base, 'understanding/runs/ModelA')), true)
    assert.equal(existsSync(join(base, 'understanding/runs/ModelB')), true)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('clean --model 不存在的模型：零数据变更（TC-CLEAN-04）', () => {
  const root = fixture()
  try {
    const before = readFileSync(join(root, 'data/docgen/models/rules/jsons/demo/understanding/manifest.json'), 'utf8')
    const r = spawnSync(process.execPath, [CLI, '--rule', 'demo', '--model', 'NoSuchModel', '--yes', '--root', root], { encoding: 'utf8' })
    assert.equal(r.status, 0)
    const after = readFileSync(join(root, 'data/docgen/models/rules/jsons/demo/understanding/manifest.json'), 'utf8')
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
    assert.equal(existsSync(join(root, 'data/docgen/models/rules/jsons/demo/understanding/runs/ModelA')), true, '未真删')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('clean --all：A/B 证据（ab-*.json）一并删除', () => {
  const root = fixture()
  try {
    const ab = join(root, 'data/docgen/models/rules/jsons/demo/execution/ab-v8-v9.json')
    writeFileSync(ab, JSON.stringify({ from: 'v8', to: 'v9', diffs: 0 }))
    const r = spawnSync(process.execPath, [CLI, '--rule', 'demo', '--all', '--yes', '--root', root], { encoding: 'utf8' })
    assert.equal(r.status, 0, r.stderr)
    assert.equal(existsSync(ab), false)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('clean --model：A/B 证据保留（跨模型审计件）', () => {
  const root = fixture()
  try {
    const ab = join(root, 'data/docgen/models/rules/jsons/demo/execution/ab-v8-v9.json')
    writeFileSync(ab, JSON.stringify({ from: 'v8', to: 'v9', diffs: 0 }))
    const r = spawnSync(process.execPath, [CLI, '--rule', 'demo', '--model', 'ModelA', '--yes', '--root', root], { encoding: 'utf8' })
    assert.equal(r.status, 0, r.stderr)
    assert.equal(existsSync(ab), true)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

// ── rule hash 清空（spec §5）──
const markerOf = (root) => join(root, 'data/docgen/models/rules/jsons/demo/rule-hash.json')
const readMarkerOf = (root) => JSON.parse(readFileSync(markerOf(root), 'utf8'))

test('--if-rule-changed：hash 相同 → 跳过，退出 0', () => {
  const root = fixture()
  try {
    const before = readMarkerOf(root).sha256
    const r = spawnSync(process.execPath, [CLI, '--rule', 'demo', '--if-rule-changed', '--yes', '--root', root], { encoding: 'utf8' })
    assert.equal(r.status, 0, r.stderr)
    assert.match(r.stdout, /rule 未变/)
    assert.equal(existsSync(join(root, 'data/docgen/models/rules/jsons/demo/understanding/runs/ModelA')), true)
    assert.equal(readMarkerOf(root).sha256, before)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('--if-rule-changed：hash 不同 → 清模型目录，保留 authored，写新标记', () => {
  const root = fixture()
  try {
    const base = join(root, 'data/docgen/models/rules/jsons/demo')
    writeFileSync(join(root, 'output', 'rules', 'demo.md'), '# demo\nchanged\n')
    const r = spawnSync(process.execPath, [CLI, '--rule', 'demo', '--if-rule-changed', '--yes', '--root', root], { encoding: 'utf8' })
    assert.equal(r.status, 0, r.stderr)
    assert.equal(existsSync(join(base, 'understanding/runs/ModelA')), false)
    assert.equal(existsSync(join(base, 'execution/replays/superseded')), false)
    assert.equal(existsSync(join(base, 'understanding/questions.json')), true)
    assert.equal(existsSync(join(base, 'understanding/runs/contexts.json')), true)
    const marker = JSON.parse(readFileSync(join(base, 'rule-hash.json'), 'utf8'))
    assert.match(marker.sha256, /^[0-9a-f]{64}$/)
    assert.equal(typeof marker.evaluatedAt, 'string')
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('--if-rule-changed：dry-run 不写盘；S1 hash 不同打印清理计划', () => {
  const root = fixture()
  try {
    const base = join(root, 'data/docgen/models/rules/jsons/demo')
    const before = readFileSync(join(base, 'rule-hash.json'), 'utf8')
    writeFileSync(join(root, 'output', 'rules', 'demo.md'), '# demo\nchanged\n')
    const r = spawnSync(process.execPath, [CLI, '--rule', 'demo', '--if-rule-changed', '--root', root], { encoding: 'utf8' })
    assert.equal(r.status, 0, r.stderr)
    assert.match(r.stdout, /将清理 \d+ 项；将写标记 [0-9a-f]{64}/)
    assert.equal(existsSync(join(base, 'understanding/runs/ModelA')), true)
    assert.equal(readFileSync(join(base, 'rule-hash.json'), 'utf8'), before)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('--if-rule-changed：S0 有模型子目录 + dry-run → 只提示写标记，不删（AC7 预演）', () => {
  const root = fixture()
  try {
    const base = join(root, 'data/docgen/models/rules/jsons/demo')
    rmSync(join(base, 'rule-hash.json'), { force: true })
    const r = spawnSync(process.execPath, [CLI, '--rule', 'demo', '--if-rule-changed', '--root', root], { encoding: 'utf8' })
    assert.equal(r.status, 0, r.stderr)
    assert.match(r.stdout, /将写标记 [0-9a-f]{64}/)
    assert.doesNotMatch(r.stdout, /将清理/)
    assert.match(r.stdout, /未发现标记/)
    assert.equal(existsSync(join(base, 'understanding/runs/ModelA')), true)
    assert.equal(existsSync(join(base, 'rule-hash.json')), false)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('无标记但有产物：--if-rule-changed --yes 不删，只写标记（AC7）', () => {
  const root = fixture()
  try {
    const base = join(root, 'data/docgen/models/rules/jsons/demo')
    rmSync(join(base, 'rule-hash.json'), { force: true })
    const r = spawnSync(process.execPath, [CLI, '--rule', 'demo', '--if-rule-changed', '--yes', '--root', root], { encoding: 'utf8' })
    assert.equal(r.status, 0, r.stderr)
    assert.equal(existsSync(join(base, 'understanding/runs/ModelA')), true)
    assert.equal(existsSync(join(base, 'execution/runs/ModelA')), true)
    assert.equal(existsSync(join(base, 'rule-hash.json')), true)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('无标记但有产物：--if-rule-changed --yes --force 才清空（AC8）', () => {
  const root = fixture()
  try {
    const base = join(root, 'data/docgen/models/rules/jsons/demo')
    rmSync(join(base, 'rule-hash.json'), { force: true })
    const r = spawnSync(process.execPath, [CLI, '--rule', 'demo', '--if-rule-changed', '--yes', '--force', '--root', root], { encoding: 'utf8' })
    assert.equal(r.status, 0, r.stderr)
    assert.equal(existsSync(join(base, 'understanding/runs/ModelA')), false)
    assert.equal(existsSync(join(base, 'rule-hash.json')), true)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('--force 与 --all 同用 → exit 2，不删（spec §6）', () => {
  const root = fixture()
  try {
    const r = spawnSync(process.execPath, [CLI, '--rule', 'demo', '--all', '--force', '--yes', '--root', root], { encoding: 'utf8' })
    assert.equal(r.status, 2)
    assert.match(r.stdout + r.stderr, /--force 与 --all 不能同用/)
    assert.equal(existsSync(join(root, 'data/docgen/models/rules/jsons/demo/understanding/runs/ModelA')), true)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('--all 删除两个 timing 目录与 eval-run 指针；--if-rule-changed 不删（AC16）', () => {
  const root = fixture()
  try {
    const base = join(root, 'data/docgen/models/rules/jsons/demo')
    for (const p of ['execution/timing/T01-E1.json', 'understanding/timing/batch-1.json', 'execution/eval-run.json']) {
      mkdirSync(dirname(join(base, p)), { recursive: true })
      writeFileSync(join(base, p), '{}')
    }
    // hash 不同 → 真正走清理分支，但 --if-rule-changed 不碰 timing
    writeFileSync(join(root, 'output', 'rules', 'demo.md'), '# demo\nchanged\n')
    let r = spawnSync(process.execPath, [CLI, '--rule', 'demo', '--if-rule-changed', '--yes', '--root', root], { encoding: 'utf8' })
    assert.equal(r.status, 0, r.stderr)
    assert.equal(existsSync(join(base, 'execution/timing')), true)
    assert.equal(existsSync(join(base, 'understanding/timing')), true)
    assert.equal(existsSync(join(base, 'execution/eval-run.json')), true)

    r = spawnSync(process.execPath, [CLI, '--rule', 'demo', '--all', '--yes', '--root', root], { encoding: 'utf8' })
    assert.equal(r.status, 0, r.stderr)
    assert.equal(existsSync(join(base, 'execution/timing')), false)
    assert.equal(existsSync(join(base, 'understanding/timing')), false)
    assert.equal(existsSync(join(base, 'execution/eval-run.json')), false)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('--if-rule-changed：S0 无模型子目录 + dry-run → 只提示将写标记', () => {
  const root = fixture()
  try {
    const base = join(root, 'data/docgen/models/rules/jsons/demo')
    rmSync(join(base, 'rule-hash.json'), { force: true })
    for (const p of ['understanding/runs/ModelA', 'understanding/runs/ModelB', 'execution/runs/ModelA', 'execution/runs/ModelB', 'execution/submissions/ModelA', 'execution/submissions/ModelB', 'execution/replays/ModelA', 'execution/replays/ModelB']) {
      rmSync(join(base, p), { recursive: true, force: true })
    }
    const r = spawnSync(process.execPath, [CLI, '--rule', 'demo', '--if-rule-changed', '--root', root], { encoding: 'utf8' })
    assert.equal(r.status, 0, r.stderr)
    assert.match(r.stdout, /将写标记 [0-9a-f]{64}/)
    assert.equal(existsSync(join(base, 'understanding/manifest.json')), true)
    assert.equal(existsSync(join(base, 'rule-hash.json')), false)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('--if-rule-changed：hash 相同且产物目录缺失 → 退出 0，不报错', () => {
  const root = fixture()
  try {
    const base = join(root, 'data/docgen/models/rules/jsons/demo')
    for (const p of ['understanding/runs/ModelA', 'understanding/runs/ModelB', 'execution/runs/ModelA', 'execution/runs/ModelB', 'execution/submissions/ModelA', 'execution/submissions/ModelB', 'execution/replays/ModelA', 'execution/replays/ModelB']) {
      rmSync(join(base, p), { recursive: true, force: true })
    }
    const r = spawnSync(process.execPath, [CLI, '--rule', 'demo', '--if-rule-changed', '--yes', '--root', root], { encoding: 'utf8' })
    assert.equal(r.status, 0, r.stderr)
    assert.match(r.stdout, /rule 未变/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('--if-rule-changed：标记损坏 / 字段不符 → 退出 2，不删', () => {
  const cases = [
    ['{bad json', '标记不可解析'],
    [JSON.stringify({ rule: 'other', rulesPath: 'output/rules/demo.md', sha256: 'a'.repeat(64) }), 'rule=other'],
    [JSON.stringify({ rule: 'demo', rulesPath: 'output/rules/other.md', sha256: 'a'.repeat(64) }), 'rulesPath='],
    [JSON.stringify({ rule: 'demo', rulesPath: 'output/rules/demo.md', sha256: 'xyz' }), 'sha256'],
  ]
  for (const [text, msg] of cases) {
    const root = fixture()
    try {
      const base = join(root, 'data/docgen/models/rules/jsons/demo')
      writeFileSync(join(base, 'rule-hash.json'), text)
      const r = spawnSync(process.execPath, [CLI, '--rule', 'demo', '--if-rule-changed', '--yes', '--root', root], { encoding: 'utf8' })
      assert.equal(r.status, 2, `case=${msg}\n${r.stderr}`)
      assert.match(r.stdout + r.stderr, new RegExp(msg))
      assert.equal(existsSync(join(base, 'understanding/runs/ModelA')), true)
    } finally { rmSync(root, { recursive: true, force: true }) }
  }
})

test('--if-rule-changed：evaluatedAt 缺失仍有效；规则缺失 exit 2', () => {
  const root = fixture()
  try {
    const base = join(root, 'data/docgen/models/rules/jsons/demo')
    const j = readMarkerOf(root)
    delete j.evaluatedAt
    writeFileSync(join(base, 'rule-hash.json'), JSON.stringify(j))
    let r = spawnSync(process.execPath, [CLI, '--rule', 'demo', '--if-rule-changed', '--yes', '--root', root], { encoding: 'utf8' })
    assert.equal(r.status, 0, r.stderr)
    assert.match(r.stdout, /rule 未变/)

    rmSync(join(root, 'output', 'rules', 'demo.md'), { force: true })
    r = spawnSync(process.execPath, [CLI, '--rule', 'demo', '--if-rule-changed', '--yes', '--root', root], { encoding: 'utf8' })
    assert.equal(r.status, 2)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('--if-rule-changed 与 --all / --model 同给 → 退出 2', () => {
  for (const extra of [['--all'], ['--model', 'ModelA']]) {
    const root = fixture()
    try {
      const r = spawnSync(process.execPath, [CLI, '--rule', 'demo', '--if-rule-changed', ...extra, '--root', root], { encoding: 'utf8' })
      assert.equal(r.status, 2)
    } finally { rmSync(root, { recursive: true, force: true }) }
  }
})

test('--if-rule-changed：只改生成器文件 → 预演提示指纹已变，--yes 清理', () => {
  const root = fixture()
  try {
    for (const rel of GENERATOR_INPUTS) {
      const p = join(root, rel)
      mkdirSync(dirname(p), { recursive: true })
      writeFileSync(p, rel)
    }
    const marker = readMarkerOf(root)
    writeFileSync(markerOf(root), JSON.stringify({ ...marker, generatorSha256: generatorFingerprint(root).sha256 }))
    appendFileSync(join(root, 'scripts', 'rule-eval', 'eval', 'rule-questions.mjs'), '\n// drift\n')

    const dry = spawnSync(process.execPath, [CLI, '--rule', 'demo', '--if-rule-changed', '--root', root], { encoding: 'utf8' })
    assert.equal(dry.status, 0, dry.stderr)
    assert.match(dry.stdout, /生成器指纹已变/)
    assert.equal(existsSync(join(root, 'data/docgen/models/rules/jsons/demo/understanding/runs/ModelA')), true)

    const yes = spawnSync(process.execPath, [CLI, '--rule', 'demo', '--if-rule-changed', '--yes', '--root', root], { encoding: 'utf8' })
    assert.equal(yes.status, 0, yes.stderr)
    assert.equal(existsSync(join(root, 'data/docgen/models/rules/jsons/demo/understanding/runs/ModelA')), false)
    assert.equal(readMarkerOf(root).generatorSha256, generatorFingerprint(root).sha256)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('--if-rule-changed：marker 带非法 generatorSha256 → exit 2 不删', () => {
  const root = fixture()
  try {
    const marker = readMarkerOf(root)
    writeFileSync(markerOf(root), JSON.stringify({ ...marker, generatorSha256: 'XYZ' }))
    const r = spawnSync(process.execPath, [CLI, '--rule', 'demo', '--if-rule-changed', '--yes', '--root', root], { encoding: 'utf8' })
    assert.equal(r.status, 2)
    assert.match(r.stdout + r.stderr, /generatorSha256/)
    assert.equal(existsSync(join(root, 'data/docgen/models/rules/jsons/demo/understanding/runs/ModelA')), true)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('--if-rule-changed：legacy marker（无 generatorSha256）且正文未变 → 跳过，行为与旧一致', () => {
  const root = fixture()
  try {
    const r = spawnSync(process.execPath, [CLI, '--rule', 'demo', '--if-rule-changed', '--yes', '--root', root], { encoding: 'utf8' })
    assert.equal(r.status, 0, r.stderr)
    assert.match(r.stdout, /rule 未变/)
    assert.equal(readMarkerOf(root).generatorSha256, undefined)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('--if-rule-changed：仅 CRLF/LF 差异 → 哈希不同 → 清空', () => {
  const root = fixture()
  try {
    const base = join(root, 'data/docgen/models/rules/jsons/demo')
    const old = readMarkerOf(root).sha256
    writeFileSync(join(root, 'output', 'rules', 'demo.md'), '# demo\r\n')
    const r = spawnSync(process.execPath, [CLI, '--rule', 'demo', '--if-rule-changed', '--yes', '--root', root], { encoding: 'utf8' })
    assert.equal(r.status, 0, r.stderr)
    assert.equal(existsSync(join(base, 'understanding/runs/ModelA')), false)
    assert.notEqual(readMarkerOf(root).sha256, old)
  } finally { rmSync(root, { recursive: true, force: true }) }
})
