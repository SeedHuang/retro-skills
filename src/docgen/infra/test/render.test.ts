// infra/render.mjs 单测：段装配 → Block[] → 文本（spec §4.3）
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { renderModel, renderText } from '../render.ts'
import { h1, para, type Block } from '@seedhuang/retro-skills-utils/markdown'
import type { ValueRecord } from '../../models/shared/operators.ts'

// 模型入参的最小面（`render.ts` 的 `KindDecl` 未导出，测试按同形构造）
type ModelView = ValueRecord
// kind 声明的最小面（同上；`types` / `artifacts` / `entry` 只在本夹具里出现，函数侧不读）
interface KindShape {
  name: string
  dir: string
  dataDir: string
  layout: (type: string) => string[]
  shared?: string | null
  types?: { typeName: string; matches: (m?: object) => boolean }[]
  makeHelpers?: (M: ModelView, shared: ModelView) => ModelView
  sections?: Record<string, (M: ModelView, shared: ModelView, helpers: ModelView) => Block[]>
  artifacts?: { dir: string; ext: string; register: null }
  entry?: { prefer: string; fallback: string }
}
// 带码错误的最小面（`render.ts` 抛的 `RenderError` 未导出，测试只读这两项）
interface CodedError { code?: string; exitCode?: number }

function fixture(model: ModelView, over: Partial<KindShape> = {}): { dir: string; kind: KindShape; done: () => void } {
  const dir = mkdtempSync(join(tmpdir(), 'infra-render-'))
  mkdirSync(join(dir, 'jsons'), { recursive: true })
  writeFileSync(join(dir, 'jsons', 'a.json'), JSON.stringify(model))
  return {
    dir,
    kind: {
      name: 'demo',
      dir,
      dataDir: 'jsons',
      shared: null,
      types: [{ typeName: 'D', matches: (m) => (m as ModelView | undefined)?.kind === 'd' }],
      sections: { body: () => [h1('标题'), para('正文')] },
      layout: () => ['body'],
      artifacts: { dir: 'out', ext: '.md', register: null },
      entry: { prefer: 'nested', fallback: 'flat' },
      ...over,
    },
    done: () => rmSync(dir, { recursive: true, force: true }),
  }
}

test('渲染：段返回 Block[] → 文本，文末恰好一个换行', () => {
  const f = fixture({ kind: 'd' })
  try {
    const r = renderModel(f.kind, 'a')
    assert.equal(r.type, 'D')
    assert.equal(r.text, '# 标题\n正文\n')
    assert.equal(r.lines, 3)
    assert.equal(renderText(f.kind, 'a'), '# 标题\n正文\n')
  } finally { f.done() }
})

test('段必须返回数组 → InvalidArgs（2）', () => {
  // 段函数故意返回非数组（被测守卫的输入）：`as never` 只作用于类型，运行时仍是字符串
  const f = fixture({ kind: 'd' }, { sections: { body: (() => 'not-array') as never } })
  try {
    let err: CodedError | undefined
    try { renderModel(f.kind, 'a') } catch (e) { err = e as CodedError }
    assert.equal(err?.code, 'InvalidArgs')
    assert.equal(err.exitCode, 2)
  } finally { f.done() }
})

test('layout 指向未注册段 → MissingComponentData（2）', () => {
  const f = fixture({ kind: 'd' }, { layout: () => ['nope'] })
  try {
    let err: CodedError | undefined
    try { renderModel(f.kind, 'a') } catch (e) { err = e as CodedError }
    assert.equal(err?.code, 'MissingComponentData')
  } finally { f.done() }
})

test('type === null → 抛 detect 首码，不兜底渲染', () => {
  const f = fixture({ kind: 'z' })
  try {
    let err: CodedError | undefined
    try { renderModel(f.kind, 'a') } catch (e) { err = e as CodedError }
    assert.equal(err?.code, 'MODEL_TYPE_UNKNOWN')
    assert.equal(err.exitCode, 1)
  } finally { f.done() }
})

test('shared 与 makeHelpers 传入段函数', () => {
  const dir = mkdtempSync(join(tmpdir(), 'infra-render-'))
  try {
    mkdirSync(join(dir, 'jsons'), { recursive: true })
    writeFileSync(join(dir, 'jsons', '_shared.json'), JSON.stringify({ tag: 'S' }))
    writeFileSync(join(dir, 'jsons', 'a.json'), JSON.stringify({ kind: 'd' }))
    const kind = {
      name: 'demo',
      dir,
      dataDir: 'jsons',
      shared: '_shared.json',
      types: [{ typeName: 'D', matches: () => true }],
      makeHelpers: (M: ModelView, shared: ModelView) => ({ label: `${shared.tag}:${M.kind}` }),
      sections: { body: (M: ModelView, shared: ModelView, h: ModelView) => [para(h.label)] },
      layout: () => ['body'],
      artifacts: { dir: 'out', ext: '.md', register: null },
      entry: { prefer: 'nested', fallback: 'flat' },
    }
    assert.equal(renderText(kind, 'a'), 'S:d\n')
  } finally { rmSync(dir, { recursive: true, force: true }) }
})
