// md-table：渲染与 splitRow 互逆、列数守卫、对齐、CLI
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { splitRow } from '@seedhuang/retro-skills-utils/markdown/rows'
import { IntakeError } from '../lib/intake.mjs'
import { renderTable, tableLines } from '../lib/md-table.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
const CLI = join(HERE, 'md-table.mjs')
const mkRoot = () => mkdtempSync(join(tmpdir(), 'md-table-'))

test('renderTable 与 splitRow 互逆：竖线 / 反斜杠 / 反引号 / 换行', () => {
  const headers = ['项', '证据']
  const rows = [['A|B', 'c\\d'], ['`x`', '第一行\n第二行']]
  const lines = tableLines({ headers, rows, sep: 'spaced' })
  assert.deepEqual(splitRow(lines[0]), ['项', '证据'])
  assert.deepEqual(splitRow(lines[1]), ['---', '---'])
  assert.deepEqual(splitRow(lines[2]), ['A|B', 'c\\d'])
  assert.deepEqual(splitRow(lines[3]), ['`x`', '第一行<br>第二行'])
})

test('列数不一致 / 表头为空 / align 非法 → IntakeError(exit 2)', () => {
  assert.throws(() => renderTable(['a', 'b'], [['1']]), (e) => e instanceof IntakeError && e.exitCode === 2)
  assert.throws(() => renderTable([], []), IntakeError)
  assert.throws(() => renderTable(['a'], [['1']], { align: ['middle'] }), IntakeError)
})

test('align 分隔行按列生效', () => {
  const lines = tableLines({ headers: ['a', 'b', 'c'], rows: [], align: ['left', 'center', 'right'], sep: 'spaced' })
  assert.deepEqual(splitRow(lines[1]), [':---', ':---:', '---:'])
})

test('CLI：stdout 输出；--out 写文件；坏输入 exit 2', () => {
  const root = mkRoot()
  try {
    const json = join(root, 't.json')
    writeFileSync(json, JSON.stringify({ headers: ['项', '结果'], rows: [['A', 'pass']], align: ['left', 'left'] }))
    const r = spawnSync(process.execPath, [CLI, '--json', json], { encoding: 'utf8' })
    assert.equal(r.status, 0, r.stderr)
    assert.match(r.stdout, /^\| 项 \| 结果 \|$/m)
    const out = join(root, 't.md')
    const w = spawnSync(process.execPath, [CLI, '--json', json, '--out', out], { encoding: 'utf8' })
    assert.equal(w.status, 0, w.stderr)
    assert.match(readFileSync(out, 'utf8'), /\| A \| pass \|/)
    const bad = join(root, 'bad.json')
    writeFileSync(bad, JSON.stringify({ headers: ['a', 'b'], rows: [['1']] }))
    assert.equal(spawnSync(process.execPath, [CLI, '--json', bad], { encoding: 'utf8' }).status, 2)
    assert.equal(spawnSync(process.execPath, [CLI], { encoding: 'utf8' }).status, 2)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('--json 缺值 → exit 2 且文案逐字保留', () => {
  const r = spawnSync(process.execPath, [CLI, '--json', '--out', 'x'], { encoding: 'utf8' })
  assert.equal(r.status, 2)
  assert.match(r.stderr, /--json 缺值/)
})
