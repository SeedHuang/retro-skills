// 算子扫描器单测（spec §4.2 / §9 A-1）：自证、判据、检索、形状偏差各一条最小输入。
import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { auditOperators, verdictOf, shapeDrift, argCount, loadOpsFile } from './operator-audit.mjs'
import { OPERATORS } from '../../../src/docgen/models/shared/operators.ts'

test('A-1：扫描自证——scanned === total === 登记条数', () => {
  const out = auditOperators(OPERATORS, { waivers: [] })
  assert.equal(out.total, Object.keys(OPERATORS).length)
  assert.equal(out.scanned, out.total)
  assert.equal(out.rows.length, out.total)
})

test('PRIMITIVE_ENTRY：gt 无取值入口且空豁免 → primitive-entry-missing', () => {
  const out = auditOperators(OPERATORS, { waivers: [] })
  const row = out.rows.find((r) => r.id === 'gt')
  assert.equal(row.verdict, 'primitive-entry-missing')
  assert.ok(out.rows.filter((r) => r.verdict === 'primitive-entry-missing').length >= 1)
})

test('PRIMITIVE_ENTRY：同一算子登记 PRIMITIVE_ENTRY:<id> 豁免后不再判红', () => {
  const v = verdictOf('gt', OPERATORS.gt, OPERATORS, [{ id: 'PRIMITIVE_ENTRY:gt' }])
  assert.equal(v, 'ok')
})

test('PRIMITIVE_ONE_JOB：参数 > 3 且无合法 jobSplit → primitive-multi-job', () => {
  const ops = { ...OPERATORS, notForbiddenCommand: { ...OPERATORS.notForbiddenCommand, jobSplit: undefined } }
  assert.ok(argCount(OPERATORS.notForbiddenCommand) > 3)
  assert.equal(verdictOf('notForbiddenCommand', ops.notForbiddenCommand, ops, []), 'primitive-multi-job')
})

test('PRIMITIVE_ONE_JOB：jobSplit 子算子不存在 → 仍判 primitive-multi-job', () => {
  const ops = { ...OPERATORS, notForbiddenCommand: { ...OPERATORS.notForbiddenCommand, jobSplit: { reason: 'x', subOps: ['ghost'] } } }
  assert.equal(verdictOf('notForbiddenCommand', ops.notForbiddenCommand, ops, []), 'primitive-multi-job')
})

test('PRIMITIVE_SHAPE：同类改参数名 → 1 条 primitive-shape-drift（两例对照）', () => {
  // 同形：两条都 {value} → 0 偏差
  assert.equal(shapeDrift([{ id: 'gt', group: 'judge', primitive: 'compare', domain: 'scalar', context: 'value', required: ['value'] },
    { id: 'gte', group: 'judge', primitive: 'compare', domain: 'scalar', context: 'value', required: ['value'] }]).size, 0)
  // 改一条的参数名 → 该条判偏差
  const drift = shapeDrift([
    { id: 'gt', group: 'judge', primitive: 'compare', domain: 'scalar', context: 'value', required: ['value'] },
    { id: 'gte', group: 'judge', primitive: 'compare', domain: 'scalar', context: 'value', required: ['threshold'] },
  ])
  assert.deepEqual([...drift], ['gte'])
})

test('--primitive compare 的条数 = 元数据登记数（不写死）', () => {
  const expected = Object.values(OPERATORS).filter((o) => o.primitive === 'compare').length
  const out = auditOperators(OPERATORS, { waivers: [] })
  assert.equal(out.rows.filter((r) => r.primitive === 'compare').length, expected)
})

test('--search 写权限 命中 ≥ 1 条（承载物 / 判定依据可检索）', () => {
  const out = auditOperators(OPERATORS, { waivers: [] })
  const hit = out.rows.filter((r) => [r.id, r.group, r.primitive, r.carries, r.carriesWhat, r.nounSource, ...(r.judgedBy ?? []), r.entry].filter(Boolean).join(' ').includes('写权限'))
  assert.ok(hit.length >= 1, JSON.stringify(out.rows.map((r) => r.carriesWhat)))
})

test('GROUP_VALID：group 非法 → group-invalid', () => {
  const ops = { ...OPERATORS, gt: { ...OPERATORS.gt, group: 'permission' } }
  assert.equal(verdictOf('gt', ops.gt, ops, []), 'group-invalid')
})

// M0：--ops 注入夹具；缺文件 / 非对象一律退出码 2，不静默回退真实表
test('M0 参数：--ops 夹具解析与非法输入拒绝', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ops-fixture-'))
  const bare = join(dir, 'bare.json')
  writeFileSync(bare, JSON.stringify({ eq: { kind: 'judge', group: 'judge', primitive: 'compare', domain: 'scalar', context: 'value', args: {} } }))
  assert.deepEqual(Object.keys(loadOpsFile(bare)), ['eq'])

  const wrapped = join(dir, 'wrapped.json')
  writeFileSync(wrapped, JSON.stringify({ operators: { eq: { kind: 'judge', group: 'judge' } } }))
  assert.deepEqual(Object.keys(loadOpsFile(wrapped)), ['eq'])

  const arrayLike = join(dir, 'array.json')
  writeFileSync(arrayLike, JSON.stringify([1, 2]))
  assert.throws(() => loadOpsFile(arrayLike), (e) => e.exitCode === 2)
  assert.throws(() => loadOpsFile(join(dir, 'missing.json')), (e) => e.exitCode === 2)
  assert.throws(() => loadOpsFile(), (e) => e.exitCode === 2)
})
