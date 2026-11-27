// 偏差账本：只记编排偏差，不进模型分数（spec §4.3）
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, join } from 'node:path'
import { appendDeviation, readDeviations } from './deviations.mjs'

const tempBase = () => mkdtempSync(join(tmpdir(), 'dev-'))

test('无文件时返回空账本，rule 取目录名', () => {
  const base = tempBase()
  try {
    const doc = readDeviations(base)
    assert.deepEqual(doc, { rule: basename(base), items: [] })
  } finally {
    rmSync(base, { recursive: true, force: true })
  }
})

test('appendDeviation 追加且可读回，自动补 at', () => {
  const base = tempBase()
  try {
    appendDeviation(base, { kind: 'missing-start', next: 'exec-prompt' })
    const doc = readDeviations(base)
    assert.equal(doc.items.length, 1)
    assert.equal(doc.items[0].kind, 'missing-start')
    assert.equal(doc.items[0].next, 'exec-prompt')
    assert.match(doc.items[0].at, /^\d{4}-\d{2}-\d{2}T/)
  } finally {
    rmSync(base, { recursive: true, force: true })
  }
})

test('多次追加按顺序累积，不覆盖已有条目', () => {
  const base = tempBase()
  try {
    appendDeviation(base, { kind: 'a' })
    appendDeviation(base, { kind: 'b' })
    assert.deepEqual(readDeviations(base).items.map((x) => x.kind), ['a', 'b'])
  } finally {
    rmSync(base, { recursive: true, force: true })
  }
})

test('带 BOM 的账本可解析', () => {
  const base = tempBase()
  try {
    writeFileSync(join(base, 'deviations.json'), `\uFEFF${JSON.stringify({ rule: 'demo', items: [{ kind: 'x' }] })}`)
    assert.equal(readDeviations(base).items[0].kind, 'x')
  } finally {
    rmSync(base, { recursive: true, force: true })
  }
})
