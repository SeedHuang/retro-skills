import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, writeFileSync, existsSync, readFileSync, rmSync } from 'node:fs'
import { join, resolve, dirname } from 'node:path'
import { tmpdir } from 'node:os'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'

const HERE = dirname(fileURLToPath(import.meta.url))
const SCRIPT = resolve(HERE, '..', 'scaffold-seat.ts')
// 代码（SEAT_ORDER / SEAT_POLICY）固定在 src/，--root 只改数据根，因此登记态用真实席名
const REGISTERED = 'speaker'
const UNREGISTERED = 'ghost-seat'

function makeRoot() {
  const root = mkdtempSync(join(tmpdir(), 'sc-'))
  const jsons = join(root, 'data', 'docgen', 'models', 'agents', 'jsons')
  mkdirSync(jsons, { recursive: true })
  writeFileSync(join(jsons, '_shared.json'), '{}\n')
  return { root, jsons }
}
const run = (root: string, args: string[]) => spawnSync(process.execPath, [SCRIPT, '--root', root, ...args], { encoding: 'utf8' })

test('已登记席：直接写 jsons/<name>/index.json', () => {
  const { root, jsons } = makeRoot()
  try {
    const r = run(root, ['--seat', REGISTERED])
    assert.equal(r.status, 0, r.stderr)
    assert.ok(existsSync(join(jsons, REGISTERED, 'index.json')))
    assert.ok(!existsSync(join(jsons, '_drafts')))
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('未登记席：拒绝且不建目录', () => {
  const { root, jsons } = makeRoot()
  try {
    const r = run(root, ['--seat', UNREGISTERED])
    assert.equal(r.status, 1)
    assert.match(r.stderr, /未登记/)
    assert.ok(!existsSync(join(jsons, UNREGISTERED)))
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('已存在：拒绝且不覆盖', () => {
  const { root, jsons } = makeRoot()
  try {
    assert.equal(run(root, ['--seat', REGISTERED]).status, 0)
    const p = join(jsons, REGISTERED, 'index.json')
    const before = readFileSync(p, 'utf8')
    assert.notEqual(run(root, ['--seat', REGISTERED]).status, 0)
    assert.equal(readFileSync(p, 'utf8'), before)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('非法席名：非零退出', () => {
  const { root } = makeRoot()
  try {
    assert.notEqual(run(root, ['--seat', 'Bad_Name']).status, 0)
    assert.notEqual(run(root, ['--seat', '_lead']).status, 0)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('缺参数：exit 2', () => {
  const { root } = makeRoot()
  try {
    assert.equal(run(root, []).status, 2)
  } finally { rmSync(root, { recursive: true, force: true }) }
})
