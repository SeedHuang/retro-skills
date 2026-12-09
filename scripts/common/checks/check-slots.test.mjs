// B1（TC-018 / TC-017）：自由文本 trigger id 报 SLOT_UNREGISTERED，正常数据全 0。
import test from 'node:test'
import assert from 'node:assert/strict'
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { spawnSync } from 'node:child_process'
import { REPO } from '../lib/repo-root.mjs'

const SCRIPT = join(REPO, 'scripts/common/checks/check-slots.mjs')
const run = (args) => spawnSync(process.execPath, [SCRIPT, ...args], { cwd: REPO, encoding: 'utf8' })
const num = (out, code) => Number(new RegExp(`^${code} : (\\d+)$`, 'm').exec(out)[1])

function copyModels() {
  const dir = mkdtempSync(join(tmpdir(), 'b1-slots-'))
  cpSync(join(REPO, 'data/docgen/models/agents/jsons'), join(dir, 'data/docgen/models/agents/jsons'), { recursive: true })
  cpSync(join(REPO, 'data/docgen/models/vocab-approvals.jsonl'), join(dir, 'data/docgen/models/vocab-approvals.jsonl'))
  return dir
}

test('TC-017 真件四码全 0（真件 --report 只报不拦）', () => {
  const r = run(['--carrier', 'agent', '--report'])
  assert.equal(r.status, 0, r.stdout + r.stderr)
  assert.match(r.stdout, /^SLOT_UNREGISTERED : 0$/m)
  assert.match(r.stdout, /^VALUE_NOT_IN_VOCAB : 0$/m)
  assert.match(r.stdout, /^TRIGGER_UNKNOWN : 0$/m)
  assert.match(r.stdout, /^SOURCE_NOT_WHITELISTED : 0$/m)
})

test('TC-018 副本把 trigger id 换成自由文本 → SLOT_UNREGISTERED 增 1 且默认阻断 exit 1', () => {
  const base = num(run(['--carrier', 'agent', '--report']).stdout, 'SLOT_UNREGISTERED')
  const dir = copyModels()
  try {
    const p = join(dir, 'data/docgen/models/agents/jsons/reviewer-qa/index.json')
    const m = JSON.parse(readFileSync(p, 'utf8'))
    m.seat.triggers[0].id = '随便写一句'
    writeFileSync(p, `${JSON.stringify(m, null, 2)}\n`, 'utf8')
    const r = run(['--carrier', 'agent', '--root', dir])
    assert.equal(r.status, 1, r.stdout + r.stderr)
    assert.equal(num(r.stdout, 'SLOT_UNREGISTERED') - base, 1)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('B1-slots-03 --tier T1 末行带 scan_scope 与 seats_scanned（含实际读入的辅助词表）', () => {
  const r = run(['--carrier', 'agent', '--tier', 'T1', '--report'])
  assert.equal(r.status, 0, r.stdout + r.stderr)
  // 目录名咬死成真实路径（agent → agents）：写成 \S+ 时假锚无法被任何断言抓住
  assert.match(r.stdout, /^scan_scope=data\/docgen\/models\/agents\/jsons\/\*\/index\.json\+_shared\.json\+vocab-approvals\.jsonl seats_scanned=14$/m)
})
