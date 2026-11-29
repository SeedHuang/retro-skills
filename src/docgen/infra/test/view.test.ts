// View 层契约：钉住外部库 `@seedhuang/retro-skills-utils/markdown` 的表格/切行/行内/文档行为
import test from 'node:test'
import assert from 'node:assert/strict'
import { table, tableLines, renderTableLines, toLines, RenderError } from '@seedhuang/retro-skills-utils/markdown'
import { text, bold, italic, inlineCode, link, code, hr, renderDocument, md, h1, para, blank } from '@seedhuang/retro-skills-utils/markdown'
import { splitRow } from '@seedhuang/retro-skills-utils/markdown/rows'

// 库抛错的形状（`assert.throws` 的断言回调只看这两项）
type LibError = { code: string; message: string }

test('table 缺省 compact、末尾单换行', () => {
  assert.equal(table({ headers: ['a', 'b'], rows: [['1', '2']] }), '| a | b |\n|---|---|\n| 1 | 2 |\n')
})
test('table spaced', () => {
  assert.equal(table({ headers: ['a', 'b'], rows: [], sep: 'spaced' }).split('\n')[1], '| --- | --- |')
})
test('列数守卫', () => {
  assert.throws(() => table({ headers: ['a', 'b'], rows: [['1']] }), (e) => e instanceof RenderError && e.code === 'TABLE_WIDTH')
})
test('非数组行提示「非数组」', () => {
  // 第 1 行故意不是数组（被测守卫的输入）：`as never` 只作用于类型，运行时仍是 null
  assert.throws(() => table({ headers: ['a'], rows: [null as never] }), (e) => (e as LibError).code === 'TABLE_WIDTH' && /非数组/.test((e as LibError).message))
})
test('raw 单元格破表守卫', () => {
  assert.throws(() => table({ headers: ['x'], rows: [[{ raw: 'a|b' }]] }), (e) => (e as LibError).code === 'TABLE_RAW_PIPE')
})
test('切行口径', () => {
  assert.deepEqual(toLines(''), [])
  assert.deepEqual(toLines('a\r\nb\n\n'), ['a', 'b'])
  assert.deepEqual(toLines(null), [])
  assert.deepEqual(tableLines({ headers: ['a'], rows: [] }), toLines(table({ headers: ['a'], rows: [] })))
  assert.deepEqual(renderTableLines(['a'], []), tableLines({ headers: ['a'], rows: [] }))
})
test('转义与 splitRow 互逆', () => {
  const cells = splitRow(tableLines({ headers: ['h'], rows: [['A|B']] })[2])
  assert.deepEqual(cells, ['A|B'])
})
test('raw 单元格保留行内语法（链接 / 反引号不被转义）', () => {
  const lines = tableLines({ headers: ['a'], rows: [[{ raw: '[x](y)' }], [{ raw: '`c`' }]] })
  assert.equal(lines[2], '| [x](y) |')
  assert.equal(lines[3], '| `c` |')
})

test('行内形态', () => {
  assert.equal(text('x'), 'x')
  assert.equal(bold('b'), '**b**')
  assert.equal(italic('i'), '*i*')
  assert.equal(inlineCode('c'), '`c`')
  assert.equal(inlineCode('a`b'), '`` a`b ``')
  assert.equal(link('L', 'u'), '[L](u)')
})
test('link 非法字符抛 INLINE_LINK', () => {
  for (const [l, u] of [['a]b', 'u'], ['a', 'u)v'], ['a', 'u\nv']]) {
    assert.throws(() => link(l, u), (e) => e instanceof RenderError && e.code === 'INLINE_LINK')
  }
})
test('code / hr', () => {
  assert.equal(code('js', 'const a=1'), '```js\nconst a=1\n```')
  assert.throws(() => code('js', 'a\n```\nb'), (e) => (e as LibError).code === 'CODE_FENCE')
  assert.equal(hr(), '---')
})
test('renderDocument 与 md 链', () => {
  assert.equal(renderDocument([para('x')]), 'x\n')
  assert.equal(renderDocument([]), '')
  assert.equal(renderDocument([para('x'), blank(), blank()]), 'x\n')
  assert.equal(md().toString(), '')
  assert.equal(md().h1('A').para('b').toString(), '# A\nb\n')
  assert.equal(md().h1('A').para('b').toString(), renderDocument([h1('A'), para('b')]))
  assert.ok(!md().h1('A').para('b').toString().includes('\n\n'))
})
