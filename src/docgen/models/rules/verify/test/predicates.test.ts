// 叶子提取器测试（spec §3.1 / §4.1）：叶子形状、域、manual 例外、未决词
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { DOMAINS, UNRESOLVED_WORDS, buildLeavesDocument, extractLeaves } from '../predicates.ts'

const HERE = dirname(fileURLToPath(import.meta.url))
const REPO = resolve(HERE, '../../../../../..')
const MODEL = join(REPO, 'data/docgen/models/rules/jsons/evidence-before-conclusion/index.json')
const model = JSON.parse(readFileSync(MODEL, 'utf8'))
const doc = buildLeavesDocument(model, { sourceText: readFileSync(MODEL, 'utf8'), sourceFile: 'index.json' })

test('叶子清单覆盖模型谓词树：when / allOf 子条件 / 每条 assert / unless / 手动例外', () => {
  const ids = doc.leaves.map((l) => l.leafId)
  assert.equal(doc.rule, 'evidence-before-conclusion')
  assert.equal(new Set(ids).size, ids.length, 'leafId 必须唯一')
  for (const id of [
    'L-WHEN',
    'L-R1-FORM-SINGLE',
    'L-R1-FORM-PATH',
    'L-R1-FORM-CMD',
    'L-R1-FORM-REF',
    'L-R1-CONTENT',
    'L-R2-SCOPE',
    'L-R3-TARGET',
    'L-R4-NUM',
    'L-R4-EXEMPT-NUM',
    'L-R5-MISS',
    'L-R5-EXEMPT-HIT',
    'L-R5-EXEMPT-EXIST',
  ]) {
    assert.ok(ids.includes(id), `缺叶子 ${id}`)
  }
})

test('叶子形状与域取自模型字段，且域不越出 PRD §5 取值域', () => {
  for (const leaf of doc.leaves) {
    assert.ok(DOMAINS.includes(leaf.domain), `${leaf.leafId} 域越界：${leaf.domain}`)
    assert.equal(typeof leaf.path, 'string')
    assert.equal(typeof leaf.kind, 'string')
    assert.equal(typeof leaf.manual, 'boolean')
    assert.match(leaf.source, /^index\.json:\d+$|\.md:\d+$/)
  }
  const formCmd = doc.leaves.find((l) => l.leafId === 'L-R1-FORM-CMD')!
  assert.deepEqual(
    { domain: formCmd.domain, path: formCmd.path, kind: formCmd.kind, form: formCmd.form, manual: formCmd.manual },
    { domain: 'D-锚形态', path: 'assert[0].allOf[1]', kind: 'matches', form: 'command', manual: false },
  )
})

test('unless 子句单独成叶：不含统计数字 / 已查到结果', () => {
  const exemptNum = doc.leaves.find((l) => l.leafId === 'L-R4-EXEMPT-NUM')!
  const exemptHit = doc.leaves.find((l) => l.leafId === 'L-R5-EXEMPT-HIT')!
  assert.equal(exemptNum.path, 'assert[3].unless')
  assert.equal(exemptNum.kind, 'exemption')
  assert.equal(exemptNum.domain, 'D-数字')
  assert.equal(exemptHit.path, 'assert[4].unless')
  assert.equal(exemptHit.kind, 'exemption')
  assert.equal(exemptHit.domain, 'D-查无')
})

test('模型没有的例外标 manual，不伪造谓词', () => {
  const manual = doc.leaves.filter((l) => l.manual)
  assert.deepEqual(manual.map((l) => l.leafId), ['L-R5-EXEMPT-EXIST'])
  assert.equal(manual[0].path, 'manual')
})

test('unresolvedWords 从 PRD §3.0 初始化：四词、状态合法、含影响域', () => {
  assert.equal(doc.unresolvedWords.length, 4)
  assert.deepEqual(doc.unresolvedWords.map((w) => w.word), ['支撑', '统计数字', '查无记录', '触发'])
  for (const w of doc.unresolvedWords) {
    assert.ok(['未决', '已改', '留人工'].includes(w.status))
    assert.ok(w.followupQuote.length > 0)
    assert.ok(w.disposition.length > 0)
    assert.ok(w.affects.length > 0)
    for (const d of w.affects) assert.ok(DOMAINS.includes(d), `未决词影响域越界：${d}`)
  }
  assert.equal(UNRESOLVED_WORDS.length, 4)
})

test('手动例外可由调用方替换；未登记字段直接报错', () => {
  const out = extractLeaves(model, { manualLeaves: [] })
  assert.equal(out.leaves.filter((l) => l.manual).length, 0)
  assert.throws(() => extractLeaves({ id: 'x', assert: [{ label: '未知', field: 'unknownField', op: 'nonEmpty' }] }), /未登记字段的域/)
})
