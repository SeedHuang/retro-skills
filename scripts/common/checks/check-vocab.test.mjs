// B0（TC-007/008/009）：词表入账六要素 + 未登记 id + G1 结论行。
import test from 'node:test'
import assert from 'node:assert/strict'
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { spawnSync } from 'node:child_process'
import { REPO } from '../lib/repo-root.mjs'

const SCRIPT = join(REPO, 'scripts/common/checks/check-vocab.mjs')
const run = (args) => spawnSync(process.execPath, [SCRIPT, ...args], { cwd: REPO, encoding: 'utf8' })

function copyModels() {
  const dir = mkdtempSync(join(tmpdir(), 'b0-vocab-'))
  cpSync(join(REPO, 'data/docgen/models/agents/jsons'), join(dir, 'data/docgen/models/agents/jsons'), { recursive: true })
  cpSync(join(REPO, 'data/docgen/models/vocab-approvals.jsonl'), join(dir, 'data/docgen/models/vocab-approvals.jsonl'))
  return dir
}

test('TC-007 入账 11 行，两码为 0', () => {
  const r = run(['--carrier', 'agent'])
  assert.equal(r.status, 0, r.stdout + r.stderr)
  assert.match(r.stdout, /^VOCAB_NOT_APPROVED : 0$/m)
  assert.match(r.stdout, /^TRIGGER_ID_UNREGISTERED : 0$/m)
})

test('TC-008 副本引用未入账新词 → G1 : pass_with_log 且默认阻断 exit 1', () => {
  const dir = copyModels()
  try {
    const p = join(dir, 'data/docgen/models/agents/jsons/reviewer-qa/index.json')
    const model = JSON.parse(readFileSync(p, 'utf8'))
    model.seat.triggers.push({ id: 'shadow-review', objects: ['spec'], kind: 'dispatch' })
    writeFileSync(p, `${JSON.stringify(model, null, 2)}\n`, 'utf8')
    const r = run(['--carrier', 'agent', '--gate', 'G1', '--root', dir])
    assert.equal(r.status, 1, r.stdout + r.stderr)
    assert.match(r.stdout, /^G1 : pass_with_log$/m)
    assert.match(r.stdout, /^NEW_WORD : shadow-review$/m)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('TC-009 label 等于 id → VOCAB_NOT_APPROVED : 1', () => {
  const dir = copyModels()
  try {
    const p = join(dir, 'data/docgen/models/vocab-approvals.jsonl')
    const lines = readFileSync(p, 'utf8').trim().split(/\r?\n/)
    lines[0] = JSON.stringify({ ...JSON.parse(lines[0]), label: JSON.parse(lines[0]).id })
    writeFileSync(p, `${lines.join('\n')}\n`, 'utf8')
    const r = run(['--carrier', 'agent', '--root', dir])
    assert.equal(r.status, 1, r.stdout + r.stderr)
    assert.match(r.stdout, /^VOCAB_NOT_APPROVED : 1$/m)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
