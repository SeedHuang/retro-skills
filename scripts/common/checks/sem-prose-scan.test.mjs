// B4（TC-030 / TC-031 / TC-060）：切源后分母非 0，且两集合不再共享数组。
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { REPO } from '../lib/repo-root.mjs'
import { PROSE_SECTIONS, scan } from './prose-scan.mjs'

test('TC-030 PROSE_SECTIONS 11 项，与 SECTION_OPS 键同集', async () => {
  const m = await import(pathToFileURL(join(REPO, 'src/docgen/models/agents/render/section-ops.ts')).href)
  assert.equal(PROSE_SECTIONS.length, 11)
  assert.deepEqual([...PROSE_SECTIONS].sort(), Object.keys(m.SECTION_OPS).sort())
})

test('TC-030 SECTION_SRC 切到 section-ops.ts', () => {
  const t = readFileSync(join(REPO, 'scripts/common/checks/prose-scan.mjs'), 'utf8')
  assert.match(t, /const SECTION_SRC = 'src\/docgen\/models\/agents\/render\/section-ops\.ts'/)
  assert.equal(t.includes("render/sections.ts'"), false)
})

test('TC-060 旧口径已删：不再出现「CJK」字面量口径', () => {
  const t = readFileSync(join(REPO, 'scripts/common/checks/prose-scan.mjs'), 'utf8')
  assert.equal(t.includes('CJK'), false)
})

test('TC-031 分母非 0：真件 scan() 能扫到段方法', () => {
  const r = scan()
  assert.ok(r.scannedSections >= 11, `scannedSections=${r.scannedSections}`)
})
