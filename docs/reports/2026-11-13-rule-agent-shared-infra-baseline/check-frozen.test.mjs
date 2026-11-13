// A1–A5 纯比对函数单测：全等 → []，差一项 → 点名（spec §8.1 契约）
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { compareAgents, compareObligations, compareLines, compareCases, compareScores } from './check-frozen.mjs'

const frozenAgents = [
  { path: 'agents/a.md', sha256: 'AAA' },
  { path: 'tools/docgen/models/agents/jsons/a/_baseline.json', sha256: 'BBB' },
]

test('compareAgents：36/36 全等 → []', () => {
  assert.deepEqual(compareAgents(frozenAgents, structuredClone(frozenAgents)), [])
})

test('compareAgents：改一字节 → 点名 path 与两侧哈希', () => {
  const actual = structuredClone(frozenAgents)
  actual[1].sha256 = 'CCC'
  const out = compareAgents(frozenAgents, actual)
  assert.equal(out.length, 1)
  assert.match(out[0], /jsons\/a\/_baseline\.json/)
  assert.match(out[0], /frozen=BBB/)
  assert.match(out[0], /actual=CCC/)
})

test('compareAgents：缺一份 / 多一份 → 点名', () => {
  const missing = [frozenAgents[0]]
  assert.match(compareAgents(frozenAgents, missing)[0], /frozen=BBB/)
  const extra = [...structuredClone(frozenAgents), { path: 'agents/z.md', sha256: 'ZZZ' }]
  const out = compareAgents(frozenAgents, extra)
  assert.equal(out.length, 1)
  assert.match(out[0], /agents\/z\.md/)
  assert.match(out[0], /actual=ZZZ/)
})

const frozenObligations = {
  total: 13,
  rules: {
    'rule-a': { asserts: 5, numbered: 5 },
    'rule-b': { asserts: 4, numbered: 4 },
  },
}

test('compareObligations：全等 → []', () => {
  assert.deepEqual(compareObligations(frozenObligations, structuredClone(frozenObligations)), [])
})

test('compareObligations：少一条 assert → 点名且总量变化', () => {
  const actual = structuredClone(frozenObligations)
  actual.rules['rule-a'].asserts = 4
  actual.rules['rule-a'].numbered = 4
  actual.total = 12
  const out = compareObligations(frozenObligations, actual)
  assert.ok(out.some((x) => /rule-a asserts=4 frozen=5/.test(x)), out.join('\n'))
  assert.ok(out.some((x) => /total asserts=12 frozen=13/.test(x)), out.join('\n'))
})

test('compareObligations：asserts 与渲染编号行数不等 → 点名', () => {
  const actual = structuredClone(frozenObligations)
  actual.rules['rule-b'].numbered = 3
  const out = compareObligations(frozenObligations, actual)
  assert.equal(out.length, 1)
  assert.match(out[0], /rule-b numbered=3 frozen=4/)
})

const frozenLines = {
  rules: {
    'rule-a': { trigger: '> 触发：输出结论前', landing: '落点：答案 / 交付账' },
    'rule-b': { trigger: '> 触发：始终适用', landing: '落点：check-observable 输出' },
  },
}

test('compareLines：10/10 全等 → []', () => {
  assert.deepEqual(compareLines(frozenLines, structuredClone(frozenLines)), [])
})

test('compareLines：改落点 1 字 → 点名 landing mismatch', () => {
  const actual = structuredClone(frozenLines)
  actual.rules['rule-a'].landing = '落点：答案 / 交付记录'
  const out = compareLines(frozenLines, actual)
  assert.deepEqual(out, ['rule-a landing mismatch'])
})

test('compareLines：缺投影 → 点名', () => {
  const out = compareLines(frozenLines, { rules: { 'rule-b': frozenLines.rules['rule-b'] } })
  assert.equal(out.length, 1)
  assert.match(out[0], /rule-a/)
})

const frozenCases = [
  { rule: 'rule-a', index: 0, expect: 'pass', got: 'pass' },
  { rule: 'rule-a', index: 1, expect: 'fail', got: 'fail' },
]

test('compareCases：34/34 全等 → []', () => {
  assert.deepEqual(compareCases(frozenCases, structuredClone(frozenCases)), [])
})

test('compareCases：任一 got 变化 → 点名 expect/got/frozen', () => {
  const actual = structuredClone(frozenCases)
  actual[1].got = 'pass'
  const out = compareCases(frozenCases, actual)
  assert.equal(out.length, 1)
  assert.match(out[0], /rule-a\[1\] expect=fail got=pass frozen=fail/)
})

test('compareCases：缺条 / 多条 → 点名', () => {
  assert.match(compareCases(frozenCases, [frozenCases[0]])[0], /frozen=fail/)
  const extra = [...structuredClone(frozenCases), { rule: 'rule-a', index: 2, expect: 'pass', got: 'pass' }]
  assert.match(compareCases(frozenCases, extra)[0], /rule-a\[2\].*frozen=<absent>/)
})

const frozenScores = [
  { ruleId: 'evidence-before-conclusion', score: 13, max: 23, reds: ['头部规范/来源行三字段（类型/日期/落地）', '标题/含极性 + 动作 + 对象'] },
]

test('compareScores：scores 1/1 全等 → []', () => {
  assert.deepEqual(compareScores(frozenScores, structuredClone(frozenScores)), [])
})

test('compareScores：score 降 1 → 点名', () => {
  const actual = structuredClone(frozenScores)
  actual[0].score = 12
  const out = compareScores(frozenScores, actual)
  assert.equal(out.length, 1)
  assert.match(out[0], /score=12 frozen=13/)
})

test('compareScores：新增红点 → 点名 new red', () => {
  const actual = structuredClone(frozenScores)
  actual[0].reds.push('执行力度/⑦触发机制')
  const out = compareScores(frozenScores, actual)
  assert.deepEqual(out, ['new red 执行力度/⑦触发机制'])
})

test('compareScores：新增 rule / 缺 rule → 点名', () => {
  const extra = [...structuredClone(frozenScores), { ruleId: 'rule-x', score: 5, max: 23, reds: [] }]
  assert.deepEqual(compareScores(frozenScores, extra), ['new rule rule-x'])
  const out = compareScores(frozenScores, [])
  assert.match(out[0], /score=<absent> frozen=13/)
})
