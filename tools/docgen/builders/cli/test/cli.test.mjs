// 统一 CLI 契约：严格参数、别名、baseline 往返（Task 7 / TC-02、TC-23、TC-57）
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, existsSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'

const CLI = 'tools/docgen/builders/cli.mjs'
const run = (args, env = {}) => spawnSync(process.execPath, [CLI, ...args], { encoding: 'utf8', env: { ...process.env, ...env } })

test('gate：两行计数（agents 18/18 + baseline 19/19）', () => {
  const r = run(['gate'])
  assert.equal(r.status, 0, r.stdout + r.stderr)
  assert.equal(r.stdout.trim(), 'agents 18/18\nbaseline 19/19')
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
