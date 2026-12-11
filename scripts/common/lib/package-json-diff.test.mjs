// isScriptsOnlyChange 的判定边界：只有「两边都是合法对象，且去掉 scripts 后完全相等」才放行；
// 其余一律 false（调用方按全局输入处理，宁可多跑）
import test from 'node:test'
import assert from 'node:assert/strict'
import { isScriptsOnlyChange } from './package-json-diff.mjs'

const pkg = (over = {}) => JSON.stringify({ name: 'demo', version: '1.0.0', scripts: { check: 'node a.mjs' }, dependencies: { x: '1.0.0' }, ...over }, null, 2)
const noScripts = JSON.stringify({ name: 'demo', version: '1.0.0', dependencies: { x: '1.0.0' } })

test('只改 scripts → true', () => {
  const head = pkg()
  assert.equal(isScriptsOnlyChange({ head, work: head }), true)
  // 新增一条 script
  assert.equal(isScriptsOnlyChange({ head, work: pkg({ scripts: { check: 'node a.mjs', test: 'node b.mjs' } }) }), true)
  // 改一条 script
  assert.equal(isScriptsOnlyChange({ head, work: pkg({ scripts: { check: 'node other.mjs' } }) }), true)
  // 删掉 scripts 键，或 head 没有、work 新增
  assert.equal(isScriptsOnlyChange({ head, work: noScripts }), true)
  assert.equal(isScriptsOnlyChange({ head: noScripts, work: pkg() }), true)
  // 键序与缩进不同不算差异
  assert.equal(isScriptsOnlyChange({ head, work: JSON.stringify({ scripts: {}, dependencies: { x: '1.0.0' }, version: '1.0.0', name: 'demo' }) }), true)
})

test('改 dependencies 等 scripts 之外的键 → false', () => {
  assert.equal(isScriptsOnlyChange({ head: pkg(), work: pkg({ dependencies: { x: '2.0.0' } }) }), false)
  assert.equal(isScriptsOnlyChange({ head: pkg(), work: pkg({ dependencies: {} }) }), false)
  assert.equal(isScriptsOnlyChange({ head: pkg(), work: pkg({ version: '1.0.1' }) }), false)
  assert.equal(isScriptsOnlyChange({ head: pkg(), work: pkg({ engines: { node: '>=22' } }) }), false)
  // scripts 与其它键一起改
  assert.equal(isScriptsOnlyChange({ head: pkg(), work: pkg({ name: 'other', scripts: { check: 'node b.mjs' } }) }), false)
})

test('任一方不是合法 JSON → false', () => {
  assert.equal(isScriptsOnlyChange({ head: '{', work: pkg() }), false)
  assert.equal(isScriptsOnlyChange({ head: pkg(), work: 'not json' }), false)
  // 截断的 JSON
  assert.equal(isScriptsOnlyChange({ head: pkg(), work: pkg().slice(0, 12) }), false)
})

test('任一方不是对象 → false', () => {
  for (const bad of ['null', '[]', '"text"', '42']) {
    assert.equal(isScriptsOnlyChange({ head: bad, work: pkg() }), false, `head=${bad}`)
    assert.equal(isScriptsOnlyChange({ head: pkg(), work: bad }), false, `work=${bad}`)
  }
})

test('work 缺失 → false', () => {
  assert.equal(isScriptsOnlyChange({ head: pkg() }), false)
  assert.equal(isScriptsOnlyChange({ head: pkg(), work: undefined }), false)
  assert.equal(isScriptsOnlyChange({ head: pkg(), work: null }), false)
  assert.equal(isScriptsOnlyChange({}), false)
  assert.equal(isScriptsOnlyChange(), false)
  // head 缺失同理
  assert.equal(isScriptsOnlyChange({ work: pkg() }), false)
})

test('入参非法或读取时抛异常 → false，不抛错', () => {
  // 传入 null 时解构参数会抛 TypeError
  assert.equal(isScriptsOnlyChange(null), false)
  for (const bad of [0, false, [], 'text']) assert.equal(isScriptsOnlyChange(bad), false, `入参=${JSON.stringify(bad)}`)
  // 读取属性时抛错同理
  const throwing = { get head() { throw new Error('读不到 HEAD 版') }, work: pkg() }
  assert.equal(isScriptsOnlyChange(throwing), false)
})
