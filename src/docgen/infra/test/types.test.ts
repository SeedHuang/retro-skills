// infra/types.mjs 单测：显式/推断五分支 + 字符串 finding 归一化（spec §4.2 / TC-54）
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { detect, normalizeFindings } from '../types.ts'
import type { ValueRecord } from '../../models/shared/operators.ts'

// 模型入参的最小面（与 `types.ts` 的 `ModelView` 同形；该声明未导出）
type ModelView = { modelType?: string | null }
// 注册类型的最小面（同上，与 `types.ts` 的 `RegisteredType` 同形）
type RegisteredType = { typeName: string; matches: (model?: object) => boolean }

const kOf = (m?: object): string | undefined => (m as ValueRecord | undefined)?.k as string | undefined

const TYPES: RegisteredType[] = [
  { typeName: 'A', matches: (m) => ['a', 'ab'].includes(kOf(m) as string) },
  { typeName: 'B', matches: (m) => ['b', 'ab'].includes(kOf(m) as string) },
]
const kind = { name: 'demo', types: TYPES }
const codes = (r: { findings: { code: string }[] }): string => r.findings.map((f) => f.code).join(',')

test('显式 modelType 未注册 → TYPE_UNKNOWN，message 为该值', () => {
  const r = detect(kind, { modelType: 'Z', k: 'a' })
  assert.equal(r.type, null)
  assert.equal(codes(r), 'TYPE_UNKNOWN')
  assert.equal(r.findings[0].message, 'Z')
})

test('显式 A + 唯一命中 B → TYPE_CONFLICT，message 含 A,B', () => {
  const r = detect(kind, { modelType: 'A', k: 'b' })
  assert.equal(r.type, null)
  assert.equal(codes(r), 'TYPE_CONFLICT')
  assert.equal(r.findings[0].message, 'A,B')
})

test('无显式 + 0 命中 → MODEL_TYPE_UNKNOWN', () => {
  const r = detect(kind, { k: 'z' })
  assert.equal(r.type, null)
  assert.equal(codes(r), 'MODEL_TYPE_UNKNOWN')
})

test('无显式 + 多命中 → MODEL_TYPE_CONFLICT，message 含类型名', () => {
  const r = detect(kind, { k: 'ab' })
  assert.equal(r.type, null)
  assert.equal(codes(r), 'MODEL_TYPE_CONFLICT')
  assert.equal(r.findings[0].message, 'A,B')
})

test('显式已注册 + 0 命中 → 接受显式类型，无 finding', () => {
  const r = detect(kind, { modelType: 'A', k: 'zz' })
  assert.equal(r.type, 'A')
  assert.deepEqual(r.findings, [])
})

test('显式与唯一命中同名 → 接受', () => {
  const r = detect(kind, { modelType: 'A', k: 'a' })
  assert.equal(r.type, 'A')
  assert.deepEqual(r.findings, [])
})

test('normalizeFindings：字符串 → ModelInvalid，对象原样', () => {
  const f = { code: 'X', message: 'm' }
  assert.deepEqual(normalizeFindings(['坏', f]), [{ code: 'ModelInvalid', message: '坏' }, f])
})
