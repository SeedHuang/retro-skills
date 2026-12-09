import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const CLI = fileURLToPath(new URL('./check-l1.mjs', import.meta.url))
function fixture(body) {
  const dir = mkdtempSync(join(tmpdir(), 'l1-'))
  const p = join(dir, 'target.mjs')
  writeFileSync(p, body)
  return { dir, p }
}

test('透传非零退出码并保留首行', () => {
  const { dir, p } = fixture(`console.log('check-x ok'); process.exit(3)`)
  const file = join(dir, 'runs.jsonl')
  const r = spawnSync(process.execPath, [CLI, '--cmd', 'check:x', '--targets', p], {
    encoding: 'utf8', env: { ...process.env, CHECK_RUN_LOG_FILE: file },
  })
  assert.equal(r.status, 3)
  assert.match(r.stdout, /^check-x ok/)
  const end = readFileSync(file, 'utf8').trim().split('\n').map(JSON.parse).find((x) => x.kind === 'end')
  assert.equal(end.tier, 'L1')
  assert.equal(end.exit, 3)
})

test('缺 --cmd exit 2', () => {
  const r = spawnSync(process.execPath, [CLI, '--targets', 'x.mjs'], { encoding: 'utf8' })
  assert.equal(r.status, 2)
  assert.match(r.stderr, /--cmd/)
})

test('目标不存在 exit 2', () => {
  const r = spawnSync(process.execPath, [CLI, '--cmd', 'check:x', '--targets', 'no/such.mjs'], { encoding: 'utf8' })
  assert.equal(r.status, 2)
  assert.match(r.stderr, /目标不存在/)
})

test('-- <bin> 形态透传退出码与首行', () => {
  const { dir, p } = fixture(`console.log('bin ok'); process.exit(4)`)
  const file = join(dir, 'runs.jsonl')
  const r = spawnSync(process.execPath, [CLI, '--cmd', 'check:x', '--', process.execPath, p], {
    encoding: 'utf8', env: { ...process.env, CHECK_RUN_LOG_FILE: file },
  })
  assert.equal(r.status, 4, r.stderr)
  assert.match(r.stdout, /^bin ok/)
  const end = readFileSync(file, 'utf8').trim().split('\n').map(JSON.parse).find((x) => x.kind === 'end')
  assert.equal(end.tier, 'L1')
  assert.equal(end.exit, 4)
})
