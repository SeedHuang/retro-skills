// check-tristate-header 的判据单测：只测纯函数（渲染与 18 席真数据由总门禁的 spawn 覆盖）
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { verdictNote, firstTableHeader } from '../check-tristate-header.ts'

test('verdictNote：按 id（label）用顿号拼接', () => {
  assert.equal(
    verdictNote([{ id: 'hit', label: '命中' }, { id: 'miss', label: '未命中' }, { id: 'na', label: '不适用' }]),
    '判定取值：hit（命中）、miss（未命中）、na（不适用）',
  )
})

test('firstTableHeader：取「本席清单」段内的第一行表格行', () => {
  const text = ['## 别的段', '| 不该取 |', '', '## 本席清单', '', '说明行', '| 项 | 结果 |', '|---|---|'].join('\n')
  assert.equal(firstTableHeader(text), '| 项 | 结果 |')
})

test('firstTableHeader：段缺失 → 空串（负例：整卡别处的表格不算）', () => {
  assert.equal(firstTableHeader('## 输出格式\n| a | b |'), '')
})

test('firstTableHeader：段在但无表行 → 空串', () => {
  assert.equal(firstTableHeader('## 本席清单\n\n只有说明，没有表格'), '')
})

test('firstTableHeader：段标题带尾随空格也算命中', () => {
  assert.equal(firstTableHeader('## 本席清单   \n| x | y |'), '| x | y |')
})
