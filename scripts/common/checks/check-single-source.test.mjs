// B1（TC-019 / TC-027 / V-4…V-6）：两处同源 / 内容在代码 / 跨席同义副本 + T1 字段。
import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { join } from 'node:path'
import { REPO } from '../lib/repo-root.mjs'

const SCRIPT = join(REPO, 'scripts/common/checks/check-single-source.mjs')
const run = (args, cwd = REPO) => spawnSync(process.execPath, [SCRIPT, ...args], { cwd, encoding: 'utf8' })

test('TC-027 T1 增量扫末行带 scan_scope 与 seats_scanned=14（含实际读入面）', () => {
  const r = run(['--carrier', 'agent', '--tier', 'T1', '--report'])
  assert.equal(r.status, 0, r.stdout + r.stderr)
  // 目录名咬死成真实路径（agent → agents）：写成 \S+ 时假锚无法被任何断言抓住
  assert.match(r.stdout, /^scan_scope=data\/docgen\/models\/agents\/jsons\/\*\/index\.json\+src\/docgen\/models\/shared\/operators\.ts\+generate:--check seats_scanned=14$/m)
})

test('V-4 真件 RENDER_DRIFT 为 0（渲染与盘上产物逐字节一致）', () => {
  const r = run(['--carrier', 'agent', '--report'])
  assert.equal(r.status, 0, r.stdout + r.stderr)
  assert.match(r.stdout, /^RENDER_DRIFT : 0$/m)
})

test('V-6 跨席同义副本计数为 0', () => {
  const r = run(['--carrier', 'agent', '--report'])
  assert.match(r.stdout, /^SAME_TEXT_ACROSS_SEATS : 0$/m)
})

test('V-5 内容在代码：B3 后为 0（债 1…5 已全部迁出）', () => {
  const r = run(['--carrier', 'agent', '--report'])
  assert.match(r.stdout, /^CONTENT_IN_CODE : 0$/m)
})
