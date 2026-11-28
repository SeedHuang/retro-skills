// 统一 CLI 契约：严格参数、别名、baseline 往返（Task 7 / TC-02、TC-23、TC-57）
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, existsSync, rmSync, readFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { tmpdir } from 'node:os'
import { fileURLToPath } from 'node:url'

const CLI = 'src/docgen/builders/cli.mjs'
const REPO = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..', '..')
const run = (args: string[], env: Record<string, string> = {}) => spawnSync(process.execPath, [CLI, ...args], { encoding: 'utf8', env: { ...process.env, ...env } })

test('package.json：agent / rule 的通用子命令脚本镜像', () => {
  const s = JSON.parse(readFileSync(join(REPO, 'package.json'), 'utf8')).scripts
  for (const sub of ['gate', 'check', 'preview', 'generate', 'baseline:check', 'baseline:update']) {
    assert.equal(typeof s[`agents:${sub}`], 'string', `缺 agents:${sub}`)
    assert.equal(typeof s[`rules:${sub}`], 'string', `缺 rules:${sub}`)
  }
  assert.equal(typeof s['rules:score'], 'string')
})

test('gate：三行计数（agents 18/18 + rules 5/5 + baseline 19/19）', () => {
  const r = run(['gate'])
  assert.equal(r.status, 0, r.stdout + r.stderr)
  assert.equal(r.stdout.trim(), 'agents 18/18\nrules 5/5\nbaseline 19/19')
})

test('未知旗标 / 缺值 → InvalidArgs exit 2', () => {
  const a = run(['generate', '--bogus'])
  assert.equal(a.status, 2)
  assert.match(a.stderr, /^InvalidArgs: /)
  const b = run(['generate', '--kind', '--name', 'x'])
  assert.equal(b.status, 2)
  assert.match(b.stderr, /缺值/)
})

test('check-agents 别名 = gate --kind agent 的检查面', () => {
  const r = run(['check-agents'])
  assert.equal(r.status, 0, r.stderr)
  assert.match(r.stdout, /^OK：18 个 agent 已检查（全部由模型渲染）$/m)
})

test('gate --json：ids 全量、cases 39、exit 0', () => {
  const r = run(['gate', '--json'])
  assert.equal(r.status, 0, r.stderr)
  const j = JSON.parse(r.stdout)
  assert.deepEqual(j.kinds.agent.ids.length, 18)
  assert.deepEqual(j.kinds.rule.ids, ['evidence-before-conclusion', 'import-guard', 'no-git-write', 'no-unverified-number', 'observable-criteria'])
  assert.equal(j.kinds.rule.cases.length, 39)
  assert.equal(j.exit, 0)
})

test('gate --kind bogus → InvalidKind exit 2', () => {
  const r = run(['gate', '--kind', 'bogus'])
  assert.equal(r.status, 2)
  assert.match(r.stderr, /^InvalidKind: /)
})

test('scs 不可用 → gate --json 输出 {"kinds":{},"exit":2} 且退出 2', () => {
  const dir = mkdtempSync(join(tmpdir(), 'cli-noscs-'))
  try {
    const r = spawnSync(process.execPath, [CLI, 'gate', '--json'], { encoding: 'utf8', env: { ...process.env, PATH: dir } })
    assert.equal(r.status, 2, r.stderr)
    assert.deepEqual(JSON.parse(r.stdout), { kinds: {}, exit: 2 })
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('baseline --write / --check 往返（DOCGEN_BASELINE_PATH 重定向）', () => {
  const dir = mkdtempSync(join(tmpdir(), 'cli-base-'))
  const target = join(dir, 'baseline.json')
  try {
    const w = run(['baseline', '--write'], { DOCGEN_BASELINE_PATH: target })
    assert.equal(w.status, 0, w.stderr)
    assert.equal(existsSync(target), true)
    const c = run(['baseline', '--check'], { DOCGEN_BASELINE_PATH: target })
    assert.equal(c.status, 0, c.stderr)
    assert.match(c.stdout, /baseline\.json 一致（19 条）/)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})
