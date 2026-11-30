// 基线变更说明门单测：纯函数判据 + 装配侧注入（不碰磁盘、不依赖 git）
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { scanBaselineNote, scanBaselines } from './check-baseline-note.mjs'

test('基线变了但没有说明即红', () => {
  assert.deepEqual(scanBaselineNote({ id: 'reviewer-audit', changed: true, note: '' }), ['BASELINE_NO_NOTE:reviewer-audit'])
  assert.deepEqual(scanBaselineNote({ id: 'reviewer-audit', changed: true, note: 'M6 batch 1' }), [])
})

test('基线没变时不要求说明', () => {
  assert.deepEqual(scanBaselineNote({ id: 'reviewer-audit', changed: false, note: '' }), [])
})

test('说明为纯空白等于没写', () => {
  assert.deepEqual(scanBaselineNote({ id: 'x', changed: true, note: '  \n\t ' }), ['BASELINE_NO_NOTE:x'])
})

test('装配：内容同 HEAD 即绿；不同且 gate-record 未提该 id 即红', () => {
  const files = [
    { id: 'same', kind: 'rule', rel: 'a/same.json' },
    { id: 'drift', kind: 'rule', rel: 'a/drift.json' },
    { id: 'documented', kind: 'agent', rel: 'b/documented.json' },
  ]
  const work = { 'a/same.json': 'S', 'a/drift.json': 'NEW', 'b/documented.json': 'NEW2' }
  const head = { 'a/same.json': 'S', 'a/drift.json': 'OLD', 'b/documented.json': 'OLD2' }
  const notes = '| ② | 基线重签 documented 已写说明 | ... |'
  const r = scanBaselines({
    files,
    read: (rel) => work[rel],
    gitShow: (rel) => head[rel],
    notes,
  })
  assert.deepEqual(r.findings, ['BASELINE_NO_NOTE:drift'])
  assert.equal(r.checked, 3)
  assert.equal(r.changed, 2)
})

test('装配：HEAD 里没有该文件（新增 baseline）按变更处理', () => {
  const r = scanBaselines({
    files: [{ id: 'brand-new', kind: 'agent', rel: 'c/new.json' }],
    read: () => 'X',
    gitShow: () => null,
    notes: '',
  })
  assert.deepEqual(r.findings, ['BASELINE_NO_NOTE:brand-new'])
})

test('装配：id 只按整词命中，不被前缀相同的别 id 冒充', () => {
  const r = scanBaselines({
    files: [{ id: 'reviewer-audit', kind: 'agent', rel: 'd/ra.json' }],
    read: () => 'NEW',
    gitShow: () => 'OLD',
    notes: '| reviewer-auditor 的重签说明 |',
  })
  assert.deepEqual(r.findings, ['BASELINE_NO_NOTE:reviewer-audit'])
})
