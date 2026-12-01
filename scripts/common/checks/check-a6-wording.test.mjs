// A-6 措辞门（方案 C：正向限定）：每处「已可判」须在触发词之前、同分句、近距带 J1 限定。
import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { filesOf, scanFiles, scanText } from './check-a6-wording.mjs'

test('仓库范围内（docs/prd + docs/guide + skills + README*）无未限定「已可判」', () => {
  const r = scanFiles()
  assert.ok(r.scanned > 0, '扫描范围为空 = 判据失能')
  assert.deepEqual(r.hits, [])
})

test('无前置限定 → 命中行号；紧接白名单短语 → 放行', () => {
  assert.deepEqual(scanText('第一行\n这里宣称产品已可判。\n', 'x.md', 'docs/guide/x.md').map((h) => h.line), [2])
  assert.deepEqual(scanText('这里宣称产品层已可判。', 'x.md', 'docs/prd/x.md').map((h) => h.line), [1])
  assert.deepEqual(scanText('到这里只有 J1 夹具层已可判。', 'y.md', 'skills/y.md'), [])
  assert.deepEqual(scanText('当前 J1 夹具层的判据已可判。', 'y.md', 'skills/y.md'), [])
  assert.deepEqual(scanText('只写到 J1 可判，未说产品层。', 'y.md', 'skills/y.md'), [])
})

test('先宣称后补限定（限定在触发词之后）→ 判红', () => {
  assert.deepEqual(scanText('产品层已可判（J1 仅评审夹具，另行立项）', 'x.md', 'docs/prd/x.md').map((h) => h.line), [1])
  assert.deepEqual(scanText('系统已可判，详见 J1 夹具说明。', 'x.md', 'docs/guide/x.md').map((h) => h.line), [1])
})

test('限定跨分句 / 非白名单搭配 / 非词边界 J1 → 判红（R3 收口）', () => {
  assert.deepEqual(scanText('J1 之外，产品层已可判。', 'x.md', 'docs/prd/x.md').map((h) => h.line), [1])
  assert.deepEqual(scanText('J10 层已可判。', 'x.md', 'docs/prd/x.md').map((h) => h.line), [1])
  assert.deepEqual(scanText('按 J1 夹具口径产品层已可判。', 'x.md', 'docs/prd/x.md').map((h) => h.line), [1])
})

test('空格式差异不算绕过：无空格 / 全角空格 / 「上的判据」都放行', () => {
  assert.deepEqual(scanText('J1夹具层已可判。', 'y.md', 'skills/y.md'), [])
  assert.deepEqual(scanText('J1　夹具层已可判。', 'y.md', 'skills/y.md'), [])
  assert.deepEqual(scanText('J1 夹具层上的判据已可判。', 'y.md', 'skills/y.md'), [])
})

test('范围词/否定词即便结尾命中白名单也判红', () => {
  assert.deepEqual(scanText('产品层不限于 J1 夹具已可判。', 'x.md', 'docs/prd/x.md').map((h) => h.line), [1])
  assert.deepEqual(scanText('系统超出 J1 夹具层已可判。', 'x.md', 'docs/prd/x.md').map((h) => h.line), [1])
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
