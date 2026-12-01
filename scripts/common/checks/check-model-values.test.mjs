// 值形态检查：字符串叶子含「句末标点 + 谓语/情态词」即判整句（spec §5 整句散文 → PROSE_VALUE）。
// 判据只认形态，不按键名放行；`pattern` 是正则字面量，跳过。
import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { scanValue, scanModels } from './check-model-values.mjs'
import { applyWaivers } from './check-waivers.mjs'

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

// 方案乙：finding 结构体带文件身份，豁免才能按文件匹配
test('scanModels 返回结构体：file 为仓库相对路径、text 为 <CODE>:<path>', () => {
  const root = mkdtempSync(join(tmpdir(), 'model-values-'))
  try {
    const dir = join(root, 'data/docgen/models/rules/jsons/x')
    mkdirSync(dir, { recursive: true })
    writeFileSync(join(dir, 'index.json'), JSON.stringify({ assert: [{ label: '每行必答，缺答 = 不合格。' }] }))
    const r = scanModels(root)
    const prose = r.findings.find((f) => f.text.startsWith('PROSE_VALUE:'))
    assert.ok(prose, r.findings.map((f) => f.text).join(';'))
    assert.equal(prose.file, 'data/docgen/models/rules/jsons/x/index.json')
    assert.equal(r.scanned, 1)
    // 按文件豁免只吞本文件的 finding
    const w = [{ id: prose.text, rule: 'model-values', file: prose.file, owner: 'x', reason: 'r', expiresAt: '2999-01-01' }]
    assert.deepEqual(applyWaivers([prose.text], w, { file: prose.file }), [])
    assert.deepEqual(applyWaivers([prose.text], w, { file: 'data/docgen/models/rules/jsons/y/index.json' }), [prose.text])
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})
