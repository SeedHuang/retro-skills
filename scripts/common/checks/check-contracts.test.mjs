// B0（TC-001/002/003/004）：契约卡六栏齐 + 正反例可跑 + 入参非法三档。
import test from 'node:test'
import assert from 'node:assert/strict'
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { spawnSync } from 'node:child_process'
import { REPO } from '../lib/repo-root.mjs'

const SCRIPT = join(REPO, 'scripts/common/checks/check-contracts.mjs')
const run = (args) => spawnSync(process.execPath, [SCRIPT, ...args], { cwd: REPO, encoding: 'utf8' })

function copyTree() {
  const dir = mkdtempSync(join(tmpdir(), 'b0-contracts-'))
  cpSync(join(REPO, 'data/docgen/models/contracts'), join(dir, 'data/docgen/models/contracts'), { recursive: true })
  cpSync(join(REPO, 'scripts/common/checks/fixtures/contracts'), join(dir, 'scripts/common/checks/fixtures/contracts'), { recursive: true })
  return dir
}

test('TC-001/002 九张卡六栏齐，CONTRACT_MISSING 为 0', () => {
  for (const [carrier, n] of [['agent', 4], ['rule', 5]]) {
    const r = run(['--carrier', carrier, '--report'])
    assert.equal(r.status, 0, r.stdout + r.stderr)
    assert.match(r.stdout, /^CONTRACT_MISSING : 0$/m)
    assert.match(r.stdout, new RegExp(`scan_scope=data/docgen/models/contracts/${carrier}/\\*\\* seats_scanned=${n}`))
  }
})

test('TC-003 副本删掉「必填空值」整行 → CONTRACT_MISSING : 1 且默认阻断 exit 1', () => {
  const dir = copyTree()
  try {
    const p = join(dir, 'data/docgen/models/contracts/agent/duty.md')
    writeFileSync(p, readFileSync(p, 'utf8').replace(/^\| 必填空值 \|.*\r?\n/m, ''), 'utf8')
    const r = run(['--carrier', 'agent', '--root', dir])
    assert.equal(r.status, 1, r.stdout + r.stderr)
    assert.match(r.stdout, /^CONTRACT_MISSING : 1$/m)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('TC-004 副本把 bad.json 换成 good 的等价体 → CONTRACT_EXAMPLE_FAIL : 1', () => {
  const dir = copyTree()
  try {
    const good = join(dir, 'scripts/common/checks/fixtures/contracts/agent/triggers/good.json')
    const bad = join(dir, 'scripts/common/checks/fixtures/contracts/agent/triggers/bad.json')
    writeFileSync(bad, readFileSync(good, 'utf8'), 'utf8')
    const r = run(['--carrier', 'agent', '--run', '--root', dir])
    assert.equal(r.status, 1, r.stdout + r.stderr)
    assert.match(r.stdout, /^CONTRACT_EXAMPLE_FAIL : 1$/m)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('TC-004b capability 一旦出现就必须 ≥1 项：`{capabilities:[]}` 与裸 `[]` 都判非法', () => {
  const dir = copyTree()
  try {
    const good = join(dir, 'scripts/common/checks/fixtures/contracts/agent/capability/good.json')
    const base = JSON.parse(readFileSync(good, 'utf8'))
    for (const value of [{ capabilities: [] }, []]) {
      writeFileSync(good, JSON.stringify({ ...base, value }), 'utf8')
      const r = run(['--carrier', 'agent', '--run', '--report', '--root', dir])
      assert.equal(r.status, 0, r.stdout + r.stderr)
      assert.match(r.stdout, /^CONTRACT_EXAMPLE_FAIL : 1$/m, JSON.stringify(value))
    }
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('TC-017b --carrier 枚举外值 → exit 2 且首行 CARRIER_INVALID', () => {
  const r = run(['--carrier', 'foo'])
  assert.equal(r.status, 2, r.stdout + r.stderr)
  assert.match((r.stderr || '').split(/\r?\n/)[0], /^CARRIER_INVALID: foo$/)
})
