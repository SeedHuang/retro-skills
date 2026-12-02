// 产物句审计单测（spec §4.3 / §9 A-2）：多承载者、无承载者、全文字承载逻辑、缺归属四态。
import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { rowsOf } from './attribution.mjs'
import { auditSentences, judgeRow } from './sentence-audit.mjs'
import { OPERATORS } from '../../../src/docgen/models/shared/operators.ts'

test('一句两算子拼接 → carriers.length === 2 且 span 可回切', () => {
  const text = '由主 agent 调度做评审'
  const rows = rowsOf(text, [
    { op: 'dispatch', text: '由主 agent 调度' },
    { op: 'fieldValue', text: '做评审' },
  ], 'sections.duty')
  const row = rows.find((r) => r.sentence === text) ?? rows[0]
  assert.equal(row.carriers.length, 2)
  for (const c of row.carriers) {
    assert.ok(c.op && c.span[1] > c.span[0])
    assert.equal(text.slice(c.span[0], c.span[1]), row.carriers.indexOf(c) === 0 ? '由主 agent 调度' : '做评审')
  }
})

test('carriers 为空 → unattributed（不适用全 text 豁免）', () => {
  assert.equal(judgeRow({ sentence: '一句', carriers: [] }).verdict, 'unattributed')
})

test('全 text 且承载逻辑 → logic-by-text；全 text 名词 → ok', () => {
  assert.equal(judgeRow({ sentence: 'x', carriers: [{ op: 'neverItems', span: [0, 1] }] }).verdict, 'logic-by-text')
  assert.equal(judgeRow({ sentence: 'x', carriers: [{ op: 'toolsList', span: [0, 1] }] }).verdict, 'ok')
})

test('judge carrier 缺 primitive → primitiveUnresolved 非空且 primitiveResolved 只由 judge 推出', () => {
  const ops = { ...OPERATORS, gt: { ...OPERATORS.gt, primitive: undefined } }
  const r = judgeRow({ sentence: 'x', carriers: [{ op: 'gt', span: [0, 1] }] }, ops)
  assert.equal(r.primitiveResolved, null)
  assert.equal(r.primitiveUnresolved.length, 1)
  assert.equal(r.primitiveUnresolved[0].op, 'gt')
})

test('排版句（表格行 / 短标签）按名词计：即便由逻辑文字算子承载也不判 logic-by-text', () => {
  for (const s of ['| 1 | 卡号 |', '|---|---|', '## 职责', '必填字段：']) {
    assert.equal(judgeRow({ sentence: s, carriers: [{ op: 'outputFormatBody', span: [0, 20] }] }).verdict, 'ok', s)
  }
  // 对照：同样承载者的散文句仍判 logic-by-text
  assert.equal(judgeRow({ sentence: '不得写任何文件', carriers: [{ op: 'outputFormatBody', span: [0, 20] }] }).verdict, 'logic-by-text')
})

test('产物份数与归属表不等 → 报缺哪份', () => {
  const root = mkdtempSync(join(tmpdir(), 'sentence-audit-'))
  mkdirSync(join(root, 'output/agents'), { recursive: true })
  mkdirSync(join(root, 'output/registry'), { recursive: true })
  writeFileSync(join(root, 'output/agents/a.md'), '一句话。\n')
  writeFileSync(join(root, 'output/registry/attribution.json'), JSON.stringify({}))
  const out = auditSentences(root)
  assert.deepEqual(out.missing, ['output/agents/a.md'])
  assert.equal(out.files, 0)
  assert.equal(out.diskFiles, 1)
})
