// 运行时入参守卫（spec §6.1 / §8）：两处校验点 = `schema.evalCond`（`evalCond`）与 `walk.visit`（`visit`）。
// 失败面：值缺失（undefined / null 同码，A-12）、标量不细（'5' 喂 gte 也红）、数组混型、NaN、record 收数组；
// 正常值零误报；缺 `accepts` 不得放行（TC-007）。
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { evalCond, judge } from '../../rules/types/schema.ts'
import { OPERATORS, guardValue, InputTypeError, type InputRecord, type ValueBase } from '../operators.ts'
import { visit } from '../walk.ts'

const gte = (v: ValueBase | null | undefined, findings: string[]) =>
  evalCond({ field: 'score', op: 'gte', value: 1 }, { score: v as ValueBase }, { findings })

test('标量不细：gte 声明 number，喂 "abc" 与 "5" 都红（Number 强转过关不算过）', () => {
  for (const v of ['abc', '5']) {
    const findings: string[] = []
    assert.equal(gte(v, findings), false, JSON.stringify(v))
    assert.deepEqual(findings, ['INPUT_TYPE_MISMATCH:schema.evalCond:score'])
  }
})

test('值缺失：undefined 与 null 同码同 field（A-12）；正常值零误报', () => {
  const miss: string[] = []
  assert.equal(gte(undefined, miss), false)
  const nil: string[] = []
  assert.equal(gte(null, nil), false)
  assert.deepEqual(miss, ['INPUT_TYPE_MISMATCH:schema.evalCond:score'])
  assert.deepEqual(nil, miss)

  const ok: string[] = []
  assert.equal(gte(5, ok), true)
  assert.deepEqual(ok, [])
})

test('数组混型：countEq 声明三种数组，["a", 1] 谁都不符 → 红', () => {
  const findings: string[] = []
  assert.equal(evalCond({ field: 'xs', op: 'countEq', value: 2 }, { xs: ['a', 1] }, { findings }), false)
  assert.deepEqual(findings, ['INPUT_TYPE_MISMATCH:schema.evalCond:xs'])
})

test('NaN：gte 声明 number，NaN 不是 number → 红', () => {
  const findings: string[] = []
  assert.equal(gte(Number.NaN, findings), false)
  assert.deepEqual(findings, ['INPUT_TYPE_MISMATCH:schema.evalCond:score'])
})

test('record 收数组 → 红；记录与记录内数组 → 过', () => {
  assert.throws(() => guardValue([], 'record', 'p', 'f'), (e) => e instanceof InputTypeError)
  assert.throws(() => guardValue(['a'], 'record', 'p', 'f'), (e) => e instanceof InputTypeError)
  assert.doesNotThrow(() => guardValue({ a: 1, b: ['x'], c: { d: true } }, 'record', 'p', 'f'))
})

test('缺 accepts 不得放行（TC-007 运行时半）', () => {
  assert.throws(() => guardValue('abc', undefined, 'p', 'f'), (e) => e instanceof InputTypeError)
})

test('分支级：anyOf 一支不符不中断另一支', () => {
  const findings: string[] = []
  const node = { anyOf: [{ field: 'score', op: 'gte', value: 1 }, { field: 'flag', op: 'eq', value: true }] }
  assert.equal(evalCond(node, { score: 'abc', flag: true }, { findings }), true)
  assert.deepEqual(findings, ['INPUT_TYPE_MISMATCH:schema.evalCond:score'])
})

test('agent 侧 walk.visit：of 第 3 段进 field，观测点记 false', () => {
  const ctx = (input: InputRecord) => ({
    knownOp: (id: string) => !!OPERATORS[id],
    opSchema: (id: string) => OPERATORS[id]?.args,
    vocab: (_t: string, k: string) => k,
    renderCtx: {
      recLabel: (id: string) => String(id ?? ''),
      fieldLabel: (_r: string, f?: string) => String(f ?? ''),
      vocab: (_t: string, k: string) => k,
    },
    input,
    refs: { record: new Set(['r']) },
  })
  const bad = visit({ op: 'fieldNonEmpty', args: { of: 'record.r.f' } }, ctx({ r: { f: 42 } }))
  assert.equal(bad.verdict, false)
  assert.deepEqual(bad.findings, ['INPUT_TYPE_MISMATCH:walk.visit:f'])

  const good = visit({ op: 'fieldNonEmpty', args: { of: 'record.r.f' } }, ctx({ r: { f: 'x' } }))
  assert.equal(good.verdict, true)
  assert.deepEqual(good.findings, [])
})

test('judge 只经 ctx 收集 finding，出口仍是 pass / fail', () => {
  const rule = {
    when: { always: true },
    assert: [{ label: '分数', field: 'score', op: 'gte', value: 1, probe: { kind: 'manual' } }],
  }
  const findings: string[] = []
  assert.equal(judge(rule as never, { score: 'abc' }, { findings }), 'fail')
  assert.deepEqual(findings, ['INPUT_TYPE_MISMATCH:schema.evalCond:score'])
  const ok: string[] = []
  assert.equal(judge(rule as never, { score: 2 }, { findings: ok }), 'pass')
  assert.deepEqual(ok, [])
})

// TC-006：码的抛出 / 记录点只许两处（src 内、排除测试）；`exitCodes.ts` 的登记表不算
test('INPUT_TYPE_MISMATCH 的抛出/记录点恰 2 处：schema.ts 与 walk.ts', () => {
  const SRC = join(import.meta.dirname, '../../../..')
  const files = (dir: string): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(join(dir, e.name)) : [join(dir, e.name)]))
  const hits: string[] = []
  for (const f of files(SRC)) {
    if (!f.endsWith('.ts')) continue
    const rel = f.slice(SRC.length + 1).split('\\').join('/')
    if (rel.includes('/test/')) continue
    readFileSync(f, 'utf8').split('\n').forEach((line, i) => {
      if (!line.includes('INPUT_TYPE_MISMATCH')) return
      if (!/push\(|throw/.test(line)) return
      hits.push(`${rel}:${i + 1}`)
    })
  }
  assert.equal(hits.length, 2, hits.join(', '))
  assert.deepEqual(hits.map((h) => h.split(':')[0]).sort(),
    ['docgen/models/rules/types/schema.ts', 'docgen/models/shared/walk.ts'])
})
