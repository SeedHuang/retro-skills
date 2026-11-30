// 值形态检查：字符串叶子含「句末标点 + 谓语/情态词」即判整句（spec §5 整句散文 → PROSE_VALUE）。
// 判据只认形态，不按键名放行；`pattern` 是正则字面量，跳过。
import test from 'node:test'
import assert from 'node:assert/strict'
import { scanValue } from './check-model-values.mjs'

test('整句即红，纯名词放行', () => {
  assert.deepEqual(scanValue({ text: '每行必答，缺答 = 不合格。' }, '$'), ['PROSE_VALUE:$.text'])
  assert.deepEqual(scanValue({ term: '好学生' }, '$'), [])
})

test('无句末标点的短语不判整句（含情态词也不算）', () => {
  assert.deepEqual(scanValue({ label: '必须非空' }, '$'), [])
  assert.deepEqual(scanValue({ note: '停手。' }, '$'), [], '只有句末标点、没有谓语词，不判整句')
})

test('嵌套数组与对象逐层报路径；pattern 跳过', () => {
  assert.deepEqual(
    scanValue({ a: [{ b: '如果缺答就判不合格。' }] }, '$'),
    ['PROSE_VALUE:$.a[0].b'],
  )
  assert.deepEqual(scanValue({ pattern: '^(命令[:：][^；]+；输出首行)' }, '$'), [], '正则字面量不是散文')
})
