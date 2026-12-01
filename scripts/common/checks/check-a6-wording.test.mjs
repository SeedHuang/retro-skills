// A-6 措辞门：范围内 0 命中；范围外的判据载体不计（口径见 gate-record §4.1）。
import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { filesOf, scanFiles, scanText } from './check-a6-wording.mjs'

test('仓库范围内（docs/prd + docs/guide + skills + README*）0 命中', () => {
  const r = scanFiles()
  assert.ok(r.scanned > 0, '扫描范围为空 = 判据失能')
  assert.deepEqual(r.hits, [])
})

test('范围内出现该措辞 → 命中行号', () => {
  assert.deepEqual(scanText('第一行\n这里宣称产品已可判。\n', 'x.md', 'docs/guide/x.md').map((h) => h.line), [2])
  assert.deepEqual(scanText('只写到 J1 夹具层可判。', 'y.md', 'skills/y.md'), [])
  assert.deepEqual(scanText('不得宣称产品层已可判。', 'z.md', 'docs/prd/z.md'), [])
})

test('filesOf 收 docs/prd 与对外表述，不收判据/审计/台账载体', () => {
  const root = mkdtempSync(join(tmpdir(), 'a6-wording-'))
  try {
    for (const rel of ['docs/prd', 'docs/guide', 'skills/s', 'docs/superpowers/specs', 'docs/reports', 'docs/devworkflows/t']) {
      mkdirSync(join(root, rel), { recursive: true })
      writeFileSync(join(root, rel, 'a.md'), '-')
    }
    writeFileSync(join(root, 'README.md'), '-')
    const rels = filesOf(root).map((p) => p.slice(root.length + 1).replace(/\\/g, '/')).sort()
    assert.deepEqual(rels, ['README.md', 'docs/guide/a.md', 'docs/prd/a.md', 'skills/s/a.md'])
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})
