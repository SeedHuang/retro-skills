import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { GENERATOR_INPUTS, generatorFingerprint } from './generator-fingerprint.mjs'

const put = (root, rel, text) => { const p = join(root, rel); mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, text) }
const fixture = () => { const root = mkdtempSync(join(tmpdir(), 'gfp-')); for (const rel of GENERATOR_INPUTS) put(root, rel, `${rel}\n`); return root }

test('指纹稳定：同内容两次一致，且为 64 位小写十六进制', () => {
  const root = fixture()
  try {
    const a = generatorFingerprint(root)
    const b = generatorFingerprint(root)
    assert.match(a.sha256, /^[0-9a-f]{64}$/)
    assert.equal(a.sha256, b.sha256)
    assert.deepEqual(a.files, [...GENERATOR_INPUTS].sort())
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('任一项内容变化 → 指纹变化（含只加空行）', () => {
  const root = fixture()
  try {
    const before = generatorFingerprint(root).sha256
    put(root, GENERATOR_INPUTS[2], `${GENERATOR_INPUTS[2]}\n\n`)
    assert.notEqual(generatorFingerprint(root).sha256, before)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('缺文件 → 抛错并点名', () => {
  const root = fixture()
  try {
    rmSync(join(root, GENERATOR_INPUTS[0]))
    assert.throws(() => generatorFingerprint(root), new RegExp(GENERATOR_INPUTS[0]))
  } finally { rmSync(root, { recursive: true, force: true }) }
})
