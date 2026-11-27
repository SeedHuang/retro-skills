// rule-report-index：index.md 的模型表由共用渲染器生成（列数对齐）
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { splitRow } from '../../../tools/execution-matrix/markdown-rows.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
const CLI = join(HERE, 'rule-report-index.mjs')

test('3 个模型时生成 index.md，模型表 4 列对齐', () => {
  const root = mkdtempSync(join(tmpdir(), 'report-index-'))
  try {
    for (const m of ['A', 'B', 'C']) writeFileSync(join(root, `rule-four-dim-report-${m}.md`), '# r\n')
    writeFileSync(join(root, 'cross-model.json'), JSON.stringify({
      models: [
        { model: 'A', rows: [{ match: true }, { match: false }] },
        { model: 'B', rows: [{ match: true }] },
        { model: 'C', rows: [] },
      ],
    }))
    const r = spawnSync(process.execPath, [CLI, '--dir', root], { encoding: 'utf8' })
    assert.equal(r.status, 0, r.stderr)
    const lines = readFileSync(join(root, 'index.md'), 'utf8').split('\n')
    const table = lines.filter((l) => l.startsWith('|'))
    assert.ok(table.length >= 5)
    for (const line of table) assert.equal(splitRow(line).length, 4, line)
    assert.ok(lines.some((l) => l.includes('| B |')))
    assert.ok(lines.includes('- [rule-four-dim-report-A.md](rule-four-dim-report-A.md)'), '四维报告链接不能丢')
  } finally { rmSync(root, { recursive: true, force: true }) }
})
