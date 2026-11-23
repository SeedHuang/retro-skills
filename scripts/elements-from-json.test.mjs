// elements-from-json：JSON → 要素文本；白名单拒收与 --drop-unknown
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const CLI = join(HERE, 'elements-from-json.mjs')
const mkRoot = () => mkdtempSync(join(tmpdir(), 'elements-json-'))
const runCli = (args) => spawnSync(process.execPath, [CLI, ...args], { encoding: 'utf8' })

const baseElements = {
  hasNumbers: false,
  numbersCommand: '',
  lookupHit: true,
  anchor: 'rules/evidence-before-conclusion.md:6',
  applicability: '仓库 retro-skills，目录 rules/',
  target: '第 6 行写的是哪项义务？',
  claimSubject: '有出处',
  claimValue: '有出处',
}

test('单条：自动补指纹行并按白名单输出', () => {
  const root = mkRoot()
  try {
    const json = join(root, 'in.json')
    const out = join(root, 'out', 'T02-E1.txt')
    writeFileSync(json, JSON.stringify({ out, elements: { ...baseElements, hasNumbers: true } }))
    const r = runCli(['--json', json])
    assert.equal(r.status, 0, r.stderr)
    const lines = readFileSync(out, 'utf8').trimEnd().split('\n')
    assert.match(lines[0], /^format-spec-sha: [0-9a-f]+$/)
    assert.ok(lines.includes('hasNumbers: true'))
    assert.ok(lines.includes('anchor: rules/evidence-before-conclusion.md:6'))
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('未知键默认拒收，不写文件', () => {
  const root = mkRoot()
  try {
    const json = join(root, 'in.json')
    const out = join(root, 'out.txt')
    writeFileSync(json, JSON.stringify({ out, elements: { ...baseElements, conclusion: '多写的一行' } }))
    const r = runCli(['--json', json])
    assert.equal(r.status, 2)
    assert.match(r.stderr, /未知要素：conclusion/)
    assert.equal(existsSync(out), false)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('--drop-unknown：丢弃未知键并告警，其余照写', () => {
  const root = mkRoot()
  try {
    const json = join(root, 'in.json')
    const out = join(root, 'out.txt')
    writeFileSync(json, JSON.stringify({ out, elements: { ...baseElements, conclusion: 'x' } }))
    const r = runCli(['--json', json, '--drop-unknown'])
    assert.equal(r.status, 0, r.stderr)
    assert.match(r.stderr, /丢弃未知键：conclusion/)
    assert.equal(/^conclusion:/m.test(readFileSync(out, 'utf8')), false)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('批量：{"items":[...]} 一次写多份', () => {
  const root = mkRoot()
  try {
    const json = join(root, 'batch.json')
    const a = join(root, 'a.txt')
    const b = join(root, 'b.txt')
    writeFileSync(json, JSON.stringify({ items: [{ out: a, elements: baseElements }, { out: b, elements: { ...baseElements, target: '另一个问题？' } }] }))
    const r = runCli(['--json', json])
    assert.equal(r.status, 0, r.stderr)
    assert.ok(existsSync(a))
    assert.ok(existsSync(b))
    assert.match(readFileSync(b, 'utf8'), /target: 另一个问题？/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('批量 + --out：拒收，不互相覆盖', () => {
  const root = mkRoot()
  try {
    const json = join(root, 'batch.json')
    const out = join(root, 'same.txt')
    writeFileSync(json, JSON.stringify({ items: [{ elements: baseElements }, { elements: baseElements }] }))
    const r = runCli(['--json', json, '--out', out])
    assert.equal(r.status, 2)
    assert.match(r.stderr, /--out 只能用于单条输入/)
    assert.equal(existsSync(out), false)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('参数缺值 / 未知参数 → exit 2', () => {
  assert.equal(runCli(['--json']).status, 2)
  assert.equal(runCli(['--json', 'x.json', '--bogus']).status, 2)
})
