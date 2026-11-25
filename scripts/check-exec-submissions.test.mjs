// check-exec-submissions 测试（提交留痕 spec §3.2）：双向闭合、计数对账、legacy 不追溯、目录一致性
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'
import { checkExecSubmissions } from './check-exec-submissions.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
const CLI = join(HERE, 'check-exec-submissions.mjs')

const RUN_ID = 'T01-20261117-01'
const SUB_ID = 'T01-e1-01'

const accepted = (over = {}) => ({
  submissionId: SUB_ID,
  taskId: 'T01',
  executorId: 'e1',
  attempt: 1,
  modelId: 'm',
  specVersion: 'v2',
  outcome: 'accepted',
  gate: 'precheck',
  reasons: [],
  answer: {},
  submittedAt: '2026-11-17T00:00:00Z',
  linkedRunId: RUN_ID,
  ...over,
})

const run = (over = {}) => ({ runId: RUN_ID, taskId: 'T01', executorId: 'e1', specVersion: 'v2', submissionId: SUB_ID, answer: {}, ...over })

function fixture({ runs = [run()], subs = [accepted()] } = {}) {
  const root = mkdtempSync(join(tmpdir(), 'exec-subs-'))
  const execDir = join(root, 'tools', 'docgen', 'models', 'rules', 'jsons', 'demo', 'execution')
  const write = (rel, obj) => {
    const p = join(execDir, rel)
    mkdirSync(dirname(p), { recursive: true })
    writeFileSync(p, JSON.stringify(obj))
  }
  for (const r of runs) write(join('runs', r.modelId ?? 'm', `${r.runId}.json`), r)
  for (const s of subs) write(join('submissions', s.modelId, `${s.submissionId}.json`), s)
  return { root, execDir }
}

test('一致性守卫：run ↔ accepted 双向闭合、计数相等 → ok', () => {
  const { root } = fixture()
  try {
    const res = checkExecSubmissions(root)
    assert.deepEqual(res.findings, [])
    assert.equal(res.ok, true)
    assert.equal(res.runCount, 1)
    assert.equal(res.acceptedCount, 1)
    assert.equal(res.legacy, 0)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('人为删一条 accepted → 红（run 无对应提交账 + 计数不平）', () => {
  const { root } = fixture({ subs: [] })
  try {
    const res = checkExecSubmissions(root)
    assert.equal(res.ok, false)
    assert.ok(res.findings.some((f) => f.includes('无对应提交账')))
    assert.ok(res.findings.some((f) => f.includes('计数对账不平')))
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('legacy run（无 specVersion）不追溯，计 legacy 不判错', () => {
  const { root } = fixture({
    runs: [{ runId: 'T01-20261116-01', taskId: 'T01', executorId: 'e9', answer: {} }],
    subs: [],
  })
  try {
    const res = checkExecSubmissions(root)
    assert.equal(res.ok, true)
    assert.equal(res.legacy, 1)
    assert.equal(res.runCount, 0)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('双向链不闭合 / 指向不存在的 run → 红', () => {
  const cases = [
    { runs: [run({ submissionId: 'T01-e1-02' })], subs: [accepted()] },
    { runs: [run()], subs: [accepted({ linkedRunId: 'T01-20990101-01' })] },
  ]
  for (const c of cases) {
    const { root } = fixture(c)
    try {
      const res = checkExecSubmissions(root)
      assert.equal(res.ok, false, JSON.stringify(c))
      assert.ok(res.findings.length > 0)
    } finally {
      rmSync(root, { recursive: true, force: true })
    }
  }
})

test('提交账目录模型与字段不一致 → 红；跨轮同 submissionId 允许', () => {
  const { root, execDir } = fixture()
  try {
    const from = join(execDir, 'submissions', 'm', `${SUB_ID}.json`)
    const to = join(execDir, 'submissions', 'other', `${SUB_ID}.json`)
    mkdirSync(dirname(to), { recursive: true })
    renameSync(from, to)
    const res = checkExecSubmissions(root)
    assert.equal(res.ok, false)
    assert.ok(res.findings.some((f) => f.includes('目录模型 other 与 modelId m 不一致')))
    assert.ok(!res.findings.some((f) => f.includes('与 specVersion')))
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('三级提交账目录 → 报「当前 3 级」', () => {
  const root = mkdtempSync(join(tmpdir(), 'exec-subs-'))
  try {
    const execDir = join(root, 'tools', 'docgen', 'models', 'rules', 'jsons', 'demo', 'execution')
    mkdirSync(join(execDir, 'submissions', '20261117-v2', 'm'), { recursive: true })
    writeFileSync(join(execDir, 'submissions', '20261117-v2', 'm', `${SUB_ID}.json`), JSON.stringify(accepted()))
    const res = checkExecSubmissions(root)
    assert.ok(res.findings.some((f) => f.includes('（当前 3 级）')))
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('文件名与字段不一致 → 报逐字文案', () => {
  const root = mkdtempSync(join(tmpdir(), 'exec-subs-'))
  try {
    const execDir = join(root, 'tools', 'docgen', 'models', 'rules', 'jsons', 'demo', 'execution')
    mkdirSync(join(execDir, 'submissions', 'm'), { recursive: true })
    writeFileSync(join(execDir, 'submissions', 'm', 'weird.json'), JSON.stringify(accepted()))
    const res = checkExecSubmissions(root)
    assert.ok(res.findings.some((f) => f.includes('文件名 weird.json 与 T01-e1-01.json 不一致')))
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('跨轮同名 submissionId 不算重复（attempt 换轮重置）', () => {
  const v2run = run({ runId: 'T01-20261117-01', specVersion: 'v2', submissionId: 'T01-e1-01', modelId: 'm' })
  const v3run = run({ runId: 'T01-20261118-01', specVersion: 'v3', submissionId: 'T01-e1-01', modelId: 'm2' })
  const { root } = fixture({
    runs: [v2run, v3run],
    subs: [
      accepted({ specVersion: 'v2', modelId: 'm', linkedRunId: v2run.runId }),
      accepted({ specVersion: 'v3', modelId: 'm2', linkedRunId: v3run.runId }),
    ],
  })
  try {
    const res = checkExecSubmissions(root)
    assert.deepEqual(res.findings, [])
    assert.equal(res.runCount, 2)
    assert.equal(res.acceptedCount, 2)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('accepted 与所链 run 的 specVersion 不一致 → 红', () => {
  const v2run = run({ runId: 'T01-20261117-01', specVersion: 'v2', submissionId: 'T01-e1-01' })
  const { root } = fixture({ runs: [v2run], subs: [accepted({ specVersion: 'v3', linkedRunId: v2run.runId })] })
  try {
    const res = checkExecSubmissions(root)
    assert.equal(res.ok, false)
    assert.ok(res.findings.some((f) => f.includes('specVersion v3 与 run')))
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('rejected 必须给非空 reasons 且 linkedRunId=null；accepted reasons 必须为空', () => {
  const { root } = fixture({
    runs: [run()],
    subs: [
      accepted(),
      accepted({ submissionId: 'T01-e1-02', attempt: 2, outcome: 'rejected', reasons: [], linkedRunId: null, specVersion: 'v2' }),
    ],
  })
  try {
    const res = checkExecSubmissions(root)
    assert.equal(res.ok, false)
    assert.ok(res.findings.some((f) => f.includes('rejected 必须给非空 reasons')))
    assert.equal(res.rejectedCount, 1)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('CLI 首行格式与 check-all 契约一致', () => {
  const { root } = fixture()
  try {
    const r = spawnSync(process.execPath, [CLI, '--root', root], { encoding: 'utf8' })
    const first = (r.stdout || '').split(/\r?\n/)[0]
    assert.equal(r.status, 0, r.stderr)
    assert.match(first, /^exec-submissions ok（\d+ run \/ \d+ accepted；legacy \d+）$/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})
