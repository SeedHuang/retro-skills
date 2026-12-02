// 覆盖矩阵的两条新度量：`rendered`（空段格不参与分母）与 `consumed`（段函数是否真读树）
import test from 'node:test'
import assert from 'node:assert/strict'
import { raw } from '@seedhuang/retro-skills-utils/markdown'
import { statsOfSection, consumedOf, totals } from './coverage-matrix.mjs'

test('rendered：空正文为 false，非空为 true；legacy/tree 按树键存在判', () => {
  assert.equal(statsOfSection('', undefined).rendered, false)
  assert.equal(statsOfSection('   \n', undefined).rendered, false)
  assert.equal(statsOfSection('## 权限\n- 写文件', undefined).rendered, true)
  assert.equal(statsOfSection('## 禁止', { layout: 'section' }).mode, 'tree')
  assert.equal(statsOfSection('## 禁止', undefined).mode, 'legacy')
})

test('totals：空段格不计 legacy/tree 分母，unconsumed 只数有产出的格', () => {
  const m = {
    agents: [
      { cells: [{ section: 'ban', mode: 'legacy', rendered: false, sentences: 0, boldLines: 0, consumed: 'no' }] },
      { cells: [{ section: 'ban', mode: 'legacy', rendered: true, sentences: 3, boldLines: 1, consumed: '—' }] },
      { cells: [{ section: 'must', mode: 'tree', rendered: true, sentences: 2, boldLines: 0, consumed: 'no' }] },
    ],
    rules: [],
  }
  const t = totals(m)
  assert.deepEqual(t.ban, { legacy: 1, tree: 0, sentences: 3, boldLines: 1, unconsumed: 0 })
  assert.deepEqual(t.must, { legacy: 0, tree: 1, sentences: 2, boldLines: 0, unconsumed: 1 })
})

/** 合成段函数：`reads` 为真时读树，为假时完全忽略树 */
const fakeKind = (reads) => ({
  makeHelpers: () => ({}),
  sections: {
    demo: (M) => {
      const tree = reads ? M.sections?.demo : undefined
      return [raw([tree ? '## 来自树' : '## 来自代码'])]
    },
  },
})

test('consumed：段函数读树 → yes；忽略树 → no；无树 → —', () => {
  const M = { sections: { demo: { layout: 'para', children: [] } } }
  assert.equal(consumedOf(fakeKind(true), M, {}, 'demo'), 'yes')
  assert.equal(consumedOf(fakeKind(false), M, {}, 'demo'), 'no')
  assert.equal(consumedOf(fakeKind(true), { sections: {} }, {}, 'demo'), '—')
})
