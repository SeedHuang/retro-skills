// 体系必填项（spec §6.2）：新增任务目录五项规定，历史目录 grandfather。
import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { checkSystemItems, parseSystemItems, SYSTEM_ITEMS_SINCE } from './check-gate-record.mjs'

const HEADER = '## 体系必填项\n\n| 项 | 值 |\n|---|---|\n'
const row = (k, v) => `| ${k} | ${v} |\n`
const ledger = (over = {}) => HEADER
  + row('批次号', over.id ?? 'T0-boundary')
  + row('子批', over.sub ?? '80217e4e..fd8ca1f5')
  + row('映射行数', over.rows ?? '1')
  + row('申报人', over.by ?? '开发')
  + row('语义签字人', over.sign ?? '审计')
  + row('拒签记录', over.rej ?? '无')

const MAP = {
  batches: [{ id: 'T0-boundary', base: '80217e4e', tip: 'fd8ca1f5' }],
  rows: [{ kind: 'delete', file: 'output/agents/a.md', batch: 'T0-boundary', beforeRef: 'gen:80217e4e:output/agents/a.md:1' }],
}

function rootWithMap() {
  const root = mkdtempSync(join(tmpdir(), 'gate-sys-'))
  mkdirSync(join(root, 'data/docgen/registry'), { recursive: true })
  writeFileSync(join(root, 'data/docgen/registry/semantic-map.json'), JSON.stringify(MAP))
  return root
}

const run = (text, root, taskDir = `${SYSTEM_ITEMS_SINCE}-x`) => checkSystemItems(text, { root, taskDir })

test('解析：两列表按项名取值', () => {
  assert.equal(parseSystemItems(ledger()).get('批次号'), 'T0-boundary')
})

test('历史目录 grandfather：时间戳 < 阈值不校验', () => {
  assert.deepEqual(run('', rootWithMap(), '20260101000000-old'), [])
})

test('批次号与 semantic-map 不等 → 红（报期望与实际）', () => {
  const r = run(ledger({ id: 'X4-other' }), rootWithMap())
  assert.ok(r.some((x) => x.includes('X4-other') && x.includes('T0-boundary')))
})

test('base..tip 断链 → 红（报断链处两个 sha）', () => {
  const r = run(ledger({ sub: '80217e4e..fd8ca1f5, fd8ca1ff..aaaaaaaa' }), rootWithMap())
  assert.ok(r.some((x) => x.includes('断链') && x.includes('fd8ca1ff') && x.includes('fd8ca1f5')))
})

test('映射行数声明 ≠ 实算 → 红（不拿自报数当分母）', () => {
  const r = run(ledger({ rows: '2' }), rootWithMap())
  assert.ok(r.some((x) => x.includes('2') && x.includes('1')))
})

test('申报人与语义签字人同名 → 红', () => {
  const r = run(ledger({ by: '审计' }), rootWithMap())
  assert.ok(r.some((x) => x.includes('同名')))
})

test('拒签记录缺第二审计 / 未终审 → 红', () => {
  const r = run(ledger({ rej: '审计拒签' }), rootWithMap())
  assert.ok(r.some((x) => x.includes('第二审计')))
  assert.ok(r.some((x) => x.includes('未终审')))
})

test('五项齐备且对账一致 → 0 红', () => {
  assert.deepEqual(run(ledger(), rootWithMap()), [])
})
