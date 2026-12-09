import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { REPO } from '../lib/repo-root.mjs'

const all = readFileSync(join(REPO, 'scripts', 'check-all.mjs'), 'utf8')
const impact = readFileSync(join(REPO, 'scripts', 'common', 'tools', 'check-impact.mjs'), 'utf8')

test('check-all 在入口调用写方并记测试段与子门', () => {
  assert.match(all, /startCheckRun\(\{ tier: skipTests \? 'sub' : 'L4'/)
  assert.match(all, /logGateRun\('tests'/)
  assert.match(all, /logGateRun\(label/)
})

test('SESSION_ALLOWED 放行 log', () => {
  assert.match(all, /new Set\(\[[^\]]*'log'[^\]]*\]\)/)
})

test('check-impact 记入口、影响面与父标记', () => {
  assert.match(impact, /startCheckRun\(\{ tier: quick \? 'L2' : 'L3'/)
  assert.match(impact, /setRunMeta\(\{ changed/)
  assert.match(impact, /CHECK_LOG_PARENT: 'impact'/)
})
