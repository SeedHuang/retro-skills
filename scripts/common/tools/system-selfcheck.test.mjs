// 自检表单测（spec §3.1 / §9 A-3 / §8 F-1）：逐表出数、空类判据失能、0 项报红。
import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { OPERATORS } from '../../../src/docgen/models/shared/operators.ts'
import { runTable, typeCoverage, shapeTable, orthogonalTable, sayableTable, parseArgs, TABLES } from './system-selfcheck.mjs'

/** 最小可用 root：有产物目录 + 有审计行（type-coverage / statement-passthrough 的输入） */function rootWithAudit() {
  const root = mkdtempSync(join(tmpdir(), 'selfcheck-tables-'))
  mkdirSync(join(root, 'output/agents'), { recursive: true })
  mkdirSync(join(root, 'output/registry'), { recursive: true })
  writeFileSync(join(root, 'output/registry/sentence-audit.json'), JSON.stringify({
    rows: [{ primitiveResolved: ['compare'] }, { primitiveResolved: ['compare'] }],
    layoutFallback: 0,
  }))
  return root
}

test('五张表都在册且各出一行计数', () => {
  assert.deepEqual(TABLES, ['type-coverage', 'shape', 'orthogonal', 'sayable', 'statement-passthrough'])
  const root = rootWithAudit()
  for (const t of TABLES) {
    const out = runTable(t, root)
    assert.ok(out.line.startsWith(`${t} `), out.line)
    assert.match(out.line, /\d/)
  }
})

test('type-coverage：缺审计行 → 判据失能（不再 0 缺口报绿）', () => {
  const root = mkdtempSync(join(tmpdir(), 'selfcheck-noaudit-'))
  mkdirSync(join(root, 'output/agents'), { recursive: true })
  assert.throws(() => runTable('type-coverage', root), /判据失能/)
})

test('statement-passthrough：计 judge 整句直通 args.text 的算子数（报告项）', () => {
  const r = runTable('statement-passthrough', rootWithAudit()).result
  assert.ok(r.statement >= 1)
  assert.equal(r.rows.length, r.statement)
  assert.ok(r.denominator >= r.statement)
})

test('type-coverage：八类分母 + 有语义无算子 = 0（现网）', () => {
  const r = typeCoverage(OPERATORS, [])
  assert.equal(r.denominator, 8)
  assert.equal(r.rows.length, 8)
  assert.equal(r.gaps, 0)
})

test('shape：空类未豁免 → 计入偏差（range / order）', () => {
  const r = shapeTable(OPERATORS, [])
  assert.ok(r.empty >= 1)
  assert.ok(r.rows.some((x) => x.type === 'range' && x.emptyClass))
  // 豁免登记后该类不再计入空类
  const waived = shapeTable(OPERATORS, [{ id: 'PRIMITIVE_SHAPE:range' }, { id: 'PRIMITIVE_SHAPE:order' }])
  assert.equal(waived.empty, 0)
})

test('shape：同类改参数名 → 偏差 +1（两例对照）', () => {
  const ops = {
    gt: { ...OPERATORS.gt },
    gte: { ...OPERATORS.gte, args: { threshold: { type: 'number', required: true } } },
  }
  const r = shapeTable(ops, [])
  assert.ok(r.drift >= 1)
  const same = { gt: { ...OPERATORS.gt }, gte: { ...OPERATORS.gte } }
  const r2 = shapeTable(same, [])
  assert.equal(r2.drift, 0)
})

test('orthogonal：同类两两 > 0 且现网无三维重复', () => {
  const r = orthogonalTable(OPERATORS)
  assert.ok(r.denominator > 0)
  assert.equal(r.dup, 0)
})

test('sayable：L1 分母 = judge 且 group=judge 的算子数，无陈述路径 0', () => {
  const expected = Object.values(OPERATORS).filter((o) => o.kind === 'judge' && o.group === 'judge').length
  const r = sayableTable(OPERATORS)
  assert.equal(r.denominator, expected)
  assert.equal(r.silent, 0)
})

test('空 root：四表均判据失能 exit 1（UnsupportedTable 之外不得报绿）', () => {
  const root = mkdtempSync(join(tmpdir(), 'selfcheck-'))
  mkdirSync(join(root, 'output'), { recursive: true })
  for (const t of TABLES) {
    assert.throws(() => runTable(t, root), /判据失能/)
  }
  assert.throws(() => runTable('semantic-map', root), /UnsupportedTable|判据失能/)
})

// M0：--table / --root 解析；缺值即退出码 2，缺 --table 由 main 返回 2
test('M0 参数：--table / --root 解析与缺值拒绝', () => {
  const parsed = parseArgs(['--table', 'shape', '--root', 'tmp/copy'])
  assert.equal(parsed.table, 'shape')
  assert.equal(parsed.root, 'tmp/copy')
  assert.equal(parseArgs(['--table', 'sayable']).root.length > 0, true)
  assert.throws(() => parseArgs(['--table']), (e) => e.exitCode === 2)
  assert.throws(() => parseArgs(['--root', '--table', 'shape']), (e) => e.exitCode === 2)
})
