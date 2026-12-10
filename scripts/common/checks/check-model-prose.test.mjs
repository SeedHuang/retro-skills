// 自由文本防线：仓库现有模型必须 0 命中；说明键 / 说明字段夹带算子要被抓到。
import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { modelFiles, scanModelProse } from './check-model-prose.mjs'

test('仓库模型无自由文本判据', () => {
  assert.ok(modelFiles().length > 0)
  assert.deepEqual(scanModelProse(), [])
})

test('meaning / rationale 说明键 → ForbiddenProseKey', () => {
  const root = mkdtempSync(join(tmpdir(), 'model-prose-'))
  try {
    const dir = join(root, 'data/docgen/models/rules/jsons/x')
    mkdirSync(dir, { recursive: true })
    writeFileSync(join(dir, 'index.json'), JSON.stringify({ definitions: [{ term: 't', meaning: '版本号不算。' }], rationale: '因为' }))
    const codes = scanModelProse({ repoRoot: root }).map((f) => f.code)
    assert.deepEqual(codes.sort(), ['ForbiddenProseKey', 'ForbiddenProseKey'])
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('说明字段夹带算子 → ProseCarriesOperator；label 里的算子不报', () => {
  const root = mkdtempSync(join(tmpdir(), 'model-prose-'))
  try {
    const dir = join(root, 'data/docgen/models/rules/jsons/x')
    mkdirSync(dir, { recursive: true })
    writeFileSync(join(dir, 'index.json'), JSON.stringify({
      seat: { description: '这条描述里写了「不算」，应落字段。' },
      assert: [{ label: '不含统计数字' }],
    }))
    const findings = scanModelProse({ repoRoot: root })
    assert.deepEqual(findings.map((f) => f.code), ['ProseCarriesOperator'])
    assert.equal(findings[0].key, 'seat.description')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('skill 模型 root 也被扫描', () => {
  const root = mkdtempSync(join(tmpdir(), 'model-prose-'))
  try {
    const dir = join(root, 'data/docgen/models/skills/jsons/x')
    mkdirSync(dir, { recursive: true })
    writeFileSync(join(dir, 'index.json'), JSON.stringify({ definitions: [{ term: 't', meaning: '版本号不算。' }] }))
    assert.deepEqual(scanModelProse({ repoRoot: root }).map((f) => f.code), ['ForbiddenProseKey'])
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('TC-056 禁键集含 reason', async () => {
  const { FORBIDDEN_KEYS } = await import('./check-model-prose.mjs')
  assert.equal(FORBIDDEN_KEYS.has('reason'), true)
})

test('TC-056 reason 散文红、机器枚举码不误判', () => {
  const root = mkdtempSync(join(tmpdir(), 'model-prose-reason-'))
  try {
    const dir = join(root, 'data/docgen/models/agents/jsons/x')
    mkdirSync(dir, { recursive: true })
    writeFileSync(join(dir, 'index.json'), JSON.stringify({
      a: { reason: '这条是散文' },
      b: { objective: { reason: 'SCHEMA_UNFROZEN' } },
    }))
    assert.deepEqual(scanModelProse({ repoRoot: root }).map((f) => f.key), ['a.reason'])
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})
