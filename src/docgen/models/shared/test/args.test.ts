// spec §4.4 参数 schema 语言：收敛后的参数类型 + opNode 递归 + 深度上限
import test from 'node:test'
import assert from 'node:assert/strict'
import { checkArgs, checkOpNode, MAX_DEPTH, type ArgSchema } from '../args.ts'
import { OPERATORS, type OpArg } from '../operators.ts'

const refCtx = {
  seat: new Set(['reviewer-audit']),
  record: new Set(['r']),
  shared: new Map([['actions.verify', true]] as [string, true][]),
  vocabSet: new Set(['标题', '字段']),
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

test('enum 越界、ref 段数与实体校验（shared 三段 / record 二段或三段）', () => {
  const e = { a: { type: 'enum' as const, of: ['x', 'y'] } }
  assert.match(checkArgs(e, { a: 'z' }, '$', refCtx)[0], /^BAD_ARG:\$\.a/)
  const r1 = { a: { type: 'ref' as const, namespace: 'seat' as const } }
  assert.deepEqual(checkArgs(r1, { a: 'seat.reviewer-audit' }, '$', refCtx), [])
  assert.match(checkArgs(r1, { a: 'seat.ghost' }, '$', refCtx)[0], /^BAD_ARG:\$\.a/)
  assert.match(checkArgs(r1, { a: 'seat.a.b' }, '$', refCtx)[0], /^BAD_ARG:\$\.a/)
  const r2 = { a: { type: 'ref' as const, namespace: 'shared' as const } }
  assert.deepEqual(checkArgs(r2, { a: 'shared.actions.verify' }, '$', refCtx), [])
  assert.match(checkArgs(r2, { a: 'shared.verify' }, '$', refCtx)[0], /^BAD_ARG:\$\.a/)
})

test('ref（record）：二段 = 整条记录、三段 = 记录 + 字段；第 2 段必须在 record 集里', () => {
  const r = { a: { type: 'ref' as const, namespace: 'record' as const } }
  assert.deepEqual(checkArgs(r, { a: 'record.r' }, '$', refCtx), [])
  assert.deepEqual(checkArgs(r, { a: 'record.r.verdict' }, '$', refCtx), [])
  assert.match(checkArgs(r, { a: 'record.ghost' }, '$', refCtx)[0], /^BAD_ARG:\$\.a/)
  assert.match(checkArgs(r, { a: 'record.ghost.verdict' }, '$', refCtx)[0], /^BAD_ARG:\$\.a/)
  // 段数仍受限：一段 / 四段都不是合法引用
  assert.match(checkArgs(r, { a: 'record' }, '$', refCtx)[0], /^BAD_ARG:\$\.a/)
  assert.match(checkArgs(r, { a: 'record.r.a.b' }, '$', refCtx)[0], /^BAD_ARG:\$\.a/)
})

test('ref[]：逐项按同一 namespace 校验', () => {
  const r = { a: { type: 'ref[]' as const, namespace: 'seat' as const } }
  assert.deepEqual(checkArgs(r, { a: ['seat.reviewer-audit'] }, '$', refCtx), [])
  assert.match(checkArgs(r, { a: ['seat.reviewer-audit', 'seat.ghost'] }, '$', refCtx)[0], /^BAD_ARG:\$\.a\[1\]/)
  assert.match(checkArgs(r, { a: 'seat.reviewer-audit' }, '$', refCtx)[0], /^BAD_ARG:\$\.a/)
})

test('literal：只收标量字面量，对象/数组/空值一律拒', () => {
  const r = { value: { type: 'literal' as const, required: true } }
  assert.deepEqual(checkArgs(r, { value: 0 }, '$', refCtx), [])
  assert.deepEqual(checkArgs(r, { value: true }, '$', refCtx), [])
  assert.deepEqual(checkArgs(r, { value: 'miss' }, '$', refCtx), [])
  assert.deepEqual(checkArgs(r, {}, '$', refCtx), ['BAD_ARG:$.value:missing'])
  assert.match(checkArgs(r, { value: { deep: [1] } }, '$', refCtx)[0], /^BAD_ARG:\$\.value/)
  assert.match(checkArgs(r, { value: [1] }, '$', refCtx)[0], /^BAD_ARG:\$\.value/)
  assert.match(checkArgs(r, { value: null }, '$', refCtx)[0], /^BAD_ARG:\$\.value/)
})

test('term / term[]：只接受词表 key', () => {
  assert.deepEqual(checkArgs({ h: { type: 'term[]' } }, { h: ['标题'] }, '$', refCtx), [])
  assert.match(checkArgs({ h: { type: 'term[]' } }, { h: ['裸中文'] }, '$', refCtx)[0], /^BAD_ARG:\$\.h\[0\]/)
  assert.match(checkArgs({ t: { type: 'term' } }, { t: '裸中文' }, '$', refCtx)[0], /^BAD_ARG:\$\.t/)
})

test('opNode 位放非算子对象 → BAD_OP_NODE', () => {
  const out = checkArgs({ of: { type: 'opNode' as const } }, { of: { foo: 1 } }, '$', {} as never)
  assert.deepEqual(out, ['BAD_OP_NODE:$.of'])
})

test('opNode 顶层只许 op / args，op 未登记 → UNKNOWN_OPERATOR', () => {
  const c = { knownOp: (id: string) => id === 'nonEmpty', opSchema: () => ({}) }
  assert.deepEqual(checkArgs({ of: { type: 'opNode' as const } }, { of: { op: 'nonEmpty' } }, '$', c), [])
  assert.deepEqual(checkArgs({ of: { type: 'opNode' as const } }, { of: { op: 'nonEmpty', args: {} } }, '$', c), [])
  assert.deepEqual(checkArgs({ of: { type: 'opNode' as const } }, { of: { op: 'nonEmpty', args: {}, extra: 1 } }, '$', c), ['BAD_OP_NODE:$.of.extra'])
  assert.deepEqual(checkArgs({ of: { type: 'opNode' as const } }, { of: { op: 'ghost', args: {} } }, '$', c), ['UNKNOWN_OPERATOR:$.of:ghost'])
})

test('opNodeList 递归校验子算子 args，多余键 → UNKNOWN_KEY', () => {
  const c = {
    knownOp: (id: string) => id === 'countGte',
    opSchema: () => ({ of: { type: 'ref' as const, namespace: 'record' as const }, value: { type: 'number' as const } }),
  }
  const out = checkArgs({ of: { type: 'opNodeList' as const } }, { of: [{ op: 'countGte', args: { of: 'record.x', value: 1, extra: 2 } }] }, '$', c)
  assert.ok(out.some((f) => f.startsWith('UNKNOWN_KEY:$.of[0].args.extra')), out.join('|'))
})

test('legacy 模式遇到 raw → DEPRECATED_ARG_TYPE；strict 模式 → BAD_ARG', () => {
  const leg = checkArgs({ x: { type: 'raw' as never } }, { x: 1 }, '$', { paramMode: 'legacy' })
  assert.deepEqual(leg, ['DEPRECATED_ARG_TYPE:$.x'])
  const str = checkArgs({ x: { type: 'args' as never } }, { x: 1 }, '$', { paramMode: 'strict' })
  assert.deepEqual(str, ['BAD_ARG:$.x'])
})

test('fields：只收 {key} 键行，op 子递归已删（多余键 → UNKNOWN_KEY）', () => {
  const f = { fields: { type: 'fields' as const } }
  assert.deepEqual(checkArgs(f, { fields: [{ key: 'a' }] }, '$', refCtx), [])
  assert.ok(checkArgs(f, { fields: [{ op: { op: 'eq' } }] }, '$', refCtx).includes('BAD_ARG:$.fields[0].key:missing'))
  assert.ok(checkArgs(f, { fields: [{ key: 'a', op: { op: 'eq' } }] }, '$', refCtx).includes('UNKNOWN_KEY:$.fields[0].op'))
})

test('path：只接受模型内已存在的字段路径（trigger.timing 这类）', () => {
  const p = { a: { type: 'path' as const } }
  const c = { ...refCtx, paths: new Set(['trigger.timing', 'trigger.objects']) }
  assert.deepEqual(checkArgs(p, { a: 'trigger.timing' }, '$', c), [])
  assert.match(checkArgs(p, { a: 'trigger.nope' }, '$', c)[0], /^BAD_ARG:\$\.a/)
})

test('judge 子集两两组合：位置形状失败 = 0（S-06）', () => {
  const fullCtx = {
    knownOp: (id: string) => !!OPERATORS[id],
    opSchema: (id: string) => OPERATORS[id]?.args,
    record: new Set(['x', 'exceedAction', 'deliverableText']),
    seat: new Set<string>(), trigger: new Set<string>(), duty: new Set<string>(),
    shared: new Map<string, true>(), vocabSet: new Set<string>(),
    paths: new Set<string>(), paramMode: 'strict' as const,
  }
  const ids = Object.keys(OPERATORS).filter((id) => OPERATORS[id].kind === 'judge')
  const shapeFail = (out: string[]) => out.filter((f) =>
    f.startsWith('BAD_OP_NODE') || /^BAD_ARG:\$\.of(\[\d+\])?$/.test(f))
  for (const a of ids) for (const b of ids) {
    const out = checkArgs({ of: { type: 'opNodeList' as const } }, { of: [{ op: a, args: {} }, { op: b, args: {} }] }, '$', fullCtx)
    assert.deepEqual(shapeFail(out), [], `${a}+${b}`)
  }
})

test('33 层 → DEPTH_EXCEEDED；32 层通过（schema 侧）', () => {
  // 用测试内合成 schema：深度是结构性质，不依赖 Task 4 才注册的真实组合算子
  const c = {
    knownOp: (id: string) => id === 'allOf' || id === 'countGte',
    opSchema: (id: string): ArgSchema | undefined => (id === 'allOf'
      ? { of: { type: 'opNodeList' } }
      : { of: { type: 'ref', namespace: 'record' }, value: { type: 'number' } }),
  }
  const deep = (n: number): OpArg => n === 1
    ? { op: 'countGte', args: { of: 'record.x', value: 1 } }
    : { op: 'allOf', args: { of: [deep(n - 1)] } }
  assert.equal(MAX_DEPTH, 32)
  assert.match(checkArgs({ of: { type: 'opNode' as const } }, { of: deep(33) }, '$', c).join('|'), /DEPTH_EXCEEDED/)
  assert.equal(checkArgs({ of: { type: 'opNode' as const } }, { of: deep(32) }, '$', c).filter((f) => f.startsWith('DEPTH_EXCEEDED')).length, 0)
  assert.match(checkOpNode(deep(33), '$', c, 1).join('|'), /DEPTH_EXCEEDED/)
})
