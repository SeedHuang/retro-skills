// B0（TC-001…TC-005）：类型面三档 + 首行路径 + 集合外只记观察码。
import test from 'node:test'
import assert from 'node:assert/strict'
import { cpSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { spawnSync } from 'node:child_process'
import { REPO } from '../lib/repo-root.mjs'

const SCRIPT = join(REPO, 'scripts/common/checks/check-semantic-types.mjs')
const run = (args) => spawnSync(process.execPath, [SCRIPT, ...args], { cwd: REPO, encoding: 'utf8' })

/** 副本只复制判据真正读到的子树（spec §3.3：约 80 文件 / 份） */
function copyRoot(tag) {
  const dir = mkdtempSync(join(tmpdir(), `tc-lego-${tag}-`))
  for (const rel of ['src/docgen/models/shared', 'src/docgen/models/agents', 'data/docgen/registry', 'data/docgen/models/agents/jsons']) {
    cpSync(join(REPO, rel), join(dir, rel), { recursive: true })
  }
  return dir
}
const readJson = (p) => JSON.parse(readFileSync(p, 'utf8'))
const writeJson = (p, v) => writeFileSync(p, JSON.stringify(v, null, 2) + '\n', 'utf8')

test('TC-001 干净树：首行 TYPE_MISSING : 0，exit 0', () => {
  const r = run([])
  assert.equal(r.status, 0, r.stdout + r.stderr)
  assert.match(r.stdout.split('\n')[0], /^TYPE_MISSING : 0$/)
  assert.match(r.stdout, /^TYPE_MISMATCH : 0$/m)
  assert.match(r.stdout, /^AMBIGUOUS : 0$/m)
})

test('TC-001 sem-scope.json 初值 8 个（B1 后 10 个）', () => {
  const n = readJson(join(REPO, 'data/docgen/registry/sem-scope.json')).ops.length
  assert.ok(n === 8 || n === 10, `实际 ${n}`)
})

test('TC-002 副本删 allOf 的 out → TYPE_MISSING : 1，exit 1', () => {
  const dir = copyRoot('tc002')
  try {
    const p = join(dir, 'src/docgen/models/shared/operators.ts')
    writeFileSync(p, readFileSync(p, 'utf8').replace(/, out: 'judge' \}\)\n/, ' })\n'), 'utf8')
    const r = run(['--root', dir])
    assert.equal(r.status, 1, r.stdout + r.stderr)
    assert.equal(readFileSync(p, 'utf8').includes("out: 'judge' })\n"), false)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('TC-003 副本把文本位换成判定值算子 → TYPE_MISMATCH : 1 且首行含路径', () => {
  const dir = copyRoot('tc003')
  try {
    const p = join(dir, 'data/docgen/models/agents/jsons/evidence-reader/index.json')
    const m = readJson(p)
    m.seat.description.children[0].args.path = { op: 'capabilityAction' }
    writeJson(p, m)
    const r = run(['--root', dir])
    assert.equal(r.status, 1, r.stdout + r.stderr)
    const first = r.stdout.split('\n')[0]
    assert.match(first, /^TYPE_MISMATCH : 1 {2}@ /)
    assert.match(first, /evidence-reader\/sections|seat\.description/)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('TC-004 集合外算子作子节点 → TYPE_PENDING ≥ 1 且 exit 0', () => {
  const dir = copyRoot('tc004')
  try {
    const p = join(dir, 'data/docgen/models/agents/jsons/reviewer-backend/index.json')
    const m = readJson(p)
    m.sections.frontmatter.children[0].args.path = { op: 'checklistTable' }
    writeJson(p, m)
    const r = run(['--root', dir])
    assert.equal(r.status, 0, r.stdout + r.stderr)
    const n = Number(/^TYPE_PENDING : (\d+)$/m.exec(r.stdout)[1])
    assert.ok(n >= 1, `TYPE_PENDING ${n}`)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('TC-005 两向：文本退化为列表位通过、文本塞列表位报错', () => {
  const ok = copyRoot('tc005a')
  const bad = copyRoot('tc005b')
  try {
    const pa = join(ok, 'data/docgen/models/agents/jsons/reviewer-backend/index.json')
    const ma = readJson(pa)
    ma.sections.frontmatter.children[0].args.path = { op: 'sdetBrief', args: { path: 'seat.triggers' } }
    writeJson(pa, ma)
    const ra = run(['--root', ok])
    assert.equal(ra.status, 0, ra.stdout + ra.stderr)
    assert.match(ra.stdout, /^TYPE_MISMATCH : 0$/m)

    const pb = join(bad, 'data/docgen/models/agents/jsons/evidence-reader/index.json')
    const mb = readJson(pb)
    mb.seat.description.children[0].args.path = { op: 'sdetBrief', args: { path: 'seat.triggers' } }
    writeJson(pb, mb)
    const rb = run(['--root', bad])
    assert.equal(rb.status, 1, rb.stdout + rb.stderr)
    assert.match(rb.stdout, /^TYPE_MISMATCH : 1$/m)
  } finally {
    rmSync(ok, { recursive: true, force: true })
    rmSync(bad, { recursive: true, force: true })
  }
})

test('TC-006 rule 载体同一器：exit 0，且校验实现只在 scripts/', () => {
  const r = run(['--carrier', 'rule'])
  assert.equal(r.status, 0, r.stdout + r.stderr)
  const g = spawnSync('rg', ['-l', 'check-semantic-types', 'src'], { cwd: REPO, encoding: 'utf8' })
  assert.equal((g.stdout || '').trim(), '')
})

test('用法错三档：--root 含 .. / 非目录 / --carrier 越界 → exit 2', () => {
  assert.equal(run(['--root', 'tmp/../src']).status, 2)
  assert.equal(run(['--root', 'no-such-dir-xyz']).status, 2)
  assert.equal(run(['--carrier', 'skill']).status, 2)
})

test('分母失能：jsons 下只剩 _shared.json（无席位目录）→ exit 1，不得报绿', () => {
  const dir = copyRoot('tc-empty')
  try {
    const jsons = join(dir, 'data/docgen/models/agents/jsons')
    for (const name of readdirSync(jsons)) if (name !== '_shared.json') rmSync(join(jsons, name), { recursive: true, force: true })
    const r = run(['--root', dir])
    assert.equal(r.status, 1, r.stdout + r.stderr)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
