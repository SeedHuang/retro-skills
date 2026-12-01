// spec §4.4 参数 schema 语言：14 种 ArgType 的校验器
import test from 'node:test'
import assert from 'node:assert/strict'
import { checkArgs } from '../args.ts'

const refCtx = {
  seat: new Set(['speaker']),
  shared: new Map([['actions.verify', true]] as [string, true][]),
  vocab: new Set(['标题', '字段']),
}

test('string / number 不做隐式转换', () => {
  const s = { a: { type: 'string' as const, required: true } }
  assert.deepEqual(checkArgs(s, { a: 'ok' }, '$', refCtx), [])
  assert.match(checkArgs(s, { a: 42 }, '$', refCtx)[0], /^BAD_ARG:\$\.a/)
  const n = { b: { type: 'number' as const } }
  assert.match(checkArgs(n, { b: '3' }, '$', refCtx)[0], /^BAD_ARG:\$\.b/)
})

test('必填缺失是 BAD_ARG:missing，未声明键是 UNKNOWN_KEY', () => {
  const s = { a: { type: 'string' as const, required: true } }
  assert.match(checkArgs(s, {}, '$', refCtx)[0], /^BAD_ARG:\$\.a:missing$/)
  assert.match(checkArgs(s, { a: 'x', extra: 1 }, '$', refCtx)[0], /^UNKNOWN_KEY:\$\.extra/)
})

test('enum 越界、ref 段数与实体校验（shared 三段）', () => {
  const e = { a: { type: 'enum' as const, of: ['x', 'y'] } }
  assert.match(checkArgs(e, { a: 'z' }, '$', refCtx)[0], /^BAD_ARG:\$\.a/)
  const r1 = { a: { type: 'ref' as const, namespace: 'seat' as const } }
  assert.deepEqual(checkArgs(r1, { a: 'seat.speaker' }, '$', refCtx), [])
  assert.match(checkArgs(r1, { a: 'seat.ghost' }, '$', refCtx)[0], /^BAD_ARG:\$\.a/)
  assert.match(checkArgs(r1, { a: 'seat.a.b' }, '$', refCtx)[0], /^BAD_ARG:\$\.a/)
  const r2 = { a: { type: 'ref' as const, namespace: 'shared' as const } }
  assert.deepEqual(checkArgs(r2, { a: 'shared.actions.verify' }, '$', refCtx), [])
  assert.match(checkArgs(r2, { a: 'shared.verify' }, '$', refCtx)[0], /^BAD_ARG:\$\.a/)
})

test('raw：任意 JSON 值都通过（eq 的比较值）', () => {
  const r = { value: { type: 'raw' as const } }
  assert.deepEqual(checkArgs(r, { value: 0 }, '$', refCtx), [])
  assert.deepEqual(checkArgs(r, { value: { deep: [1] } }, '$', refCtx), [])
  assert.deepEqual(checkArgs(r, {}, '$', refCtx), [])
})
test('term / term[]：只接受词表 key', () => {
  assert.deepEqual(checkArgs({ h: { type: 'term[]' } }, { h: ['标题'] }, '$', refCtx), [])
  assert.match(checkArgs({ h: { type: 'term[]' } }, { h: ['裸中文'] }, '$', refCtx)[0], /^BAD_ARG:\$\.h\[0\]/)
  assert.match(checkArgs({ t: { type: 'term' } }, { t: '裸中文' }, '$', refCtx)[0], /^BAD_ARG:\$\.t/)
})

test('args：按 schema 递归；未给 schema 时只要求是对象', () => {
  const nested = { a: { type: 'args' as const, schema: { b: { type: 'number' as const, required: true } } } }
  assert.deepEqual(checkArgs(nested, { a: { b: 1 } }, '$', refCtx), [])
  assert.match(checkArgs(nested, { a: { b: '1' } }, '$', refCtx)[0], /^BAD_ARG:\$\.a\.b/)
  assert.deepEqual(checkArgs(nested, { a: [] }, '$', refCtx)[0] !== undefined, true)
})

test('op 位未登记 → UNKNOWN_OPERATOR', () => {
  const o = { a: { type: 'op' as const } }
  const c = { ...refCtx, knownOp: (id: string) => id === 'eq' }
  assert.match(checkArgs(o, { a: 'ghost' }, '$', c)[0], /^UNKNOWN_OPERATOR:\$\.a/)
})

test('path：只接受模型内已存在的字段路径（trigger.timing 这类）', () => {
  const p = { a: { type: 'path' as const } }
  const c = { ...refCtx, paths: new Set(['trigger.timing', 'trigger.objects']) }
  assert.deepEqual(checkArgs(p, { a: 'trigger.timing' }, '$', c), [])
  assert.match(checkArgs(p, { a: 'trigger.nope' }, '$', c)[0], /^BAD_ARG:\$\.a/)
})

test('fields：key 必填、op/args 按算子 schema 递归（不把 op/args 误判为未知键）', () => {
  const f = { fields: { type: 'fields' as const } }
  const c = {
    ...refCtx,
    knownOp: (id: string) => id === 'eq',
    opSchema: (id: string) => (id === 'eq' ? { value: { type: 'raw' as const } } : undefined),
  }
  assert.deepEqual(checkArgs(f, { fields: [{ key: 'a', op: { op: 'eq', args: { value: 1 } } }] }, '$', c), [])
  assert.match(checkArgs(f, { fields: [{ op: { op: 'eq' } }] }, '$', c)[0], /^BAD_ARG:\$\.fields\[0\]\.key:missing$/)
  assert.match(checkArgs(f, { fields: [{ key: 'a', op: { op: 'ghost' } }] }, '$', c)[0], /^UNKNOWN_OPERATOR:/)
  assert.match(checkArgs(f, { fields: [{ key: 'a', op: { op: 'eq', args: { nope: 1 } } }] }, '$', c)[0], /^UNKNOWN_KEY:\$\.fields\[0\]\.op\.args\.nope/)
})
