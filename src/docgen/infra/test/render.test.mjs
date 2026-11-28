// infra/render.mjs 单测：段装配 → Block[] → 文本（spec §4.3）
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { renderModel, renderText } from '../render.mjs'
import { h1, para } from '@seedhuang/retro-skills-utils/markdown'

function fixture(model, over = {}) {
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
      types: [{ typeName: 'D', matches: (m) => m.kind === 'd' }],
      sections: { body: () => [h1('标题'), para('正文')] },
      layout: () => ['body'],
      artifacts: { dir: 'out', ext: '.md', register: null },
      entry: { prefer: 'nested', fallback: 'flat' },
      ...over,
    },
    done: () => rmSync(dir, { recursive: true, force: true }),
  }
}

test('渲染：段返回 Block[] → 文本，不补尾换行', () => {
  const f = fixture({ kind: 'd' })
  try {
    const r = renderModel(f.kind, 'a')
    assert.equal(r.type, 'D')
    assert.equal(r.text, '# 标题\n正文')
    assert.equal(r.lines, 2)
    assert.equal(renderText(f.kind, 'a'), '# 标题\n正文')
  } finally { f.done() }
})

test('段必须返回数组 → InvalidArgs（2）', () => {
  const f = fixture({ kind: 'd' }, { sections: { body: () => 'not-array' } })
  try {
    let err
    try { renderModel(f.kind, 'a') } catch (e) { err = e }
    assert.equal(err?.code, 'InvalidArgs')
    assert.equal(err.exitCode, 2)
  } finally { f.done() }
})

test('layout 指向未注册段 → MissingComponentData（2）', () => {
  const f = fixture({ kind: 'd' }, { layout: () => ['nope'] })
  try {
    let err
    try { renderModel(f.kind, 'a') } catch (e) { err = e }
    assert.equal(err?.code, 'MissingComponentData')
  } finally { f.done() }
})

test('type === null → 抛 detect 首码，不兜底渲染', () => {
  const f = fixture({ kind: 'z' })
  try {
    let err
    try { renderModel(f.kind, 'a') } catch (e) { err = e }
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
      makeHelpers: (M, shared) => ({ label: `${shared.tag}:${M.kind}` }),
      sections: { body: (M, shared, h) => [para(h.label)] },
      layout: () => ['body'],
      artifacts: { dir: 'out', ext: '.md', register: null },
      entry: { prefer: 'nested', fallback: 'flat' },
    }
    assert.equal(renderText(kind, 'a'), 'S:d')
  } finally { rmSync(dir, { recursive: true, force: true }) }
})
