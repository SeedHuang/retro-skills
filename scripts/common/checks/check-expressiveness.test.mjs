// L1 / L2 覆盖门：①产物里的结构是否都有布局能表达；②登记算子是否都带得判定理由
import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, mkdirSync, rmSync, writeFileSync, copyFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { scanStructure, scanOperators, crossCheck } from './check-expressiveness.mjs'
import { LAYOUTS } from '../../../src/docgen/models/shared/layouts.ts'

test('加粗映射到已登记的 bold 布局 → 不报', () => {
  assert.deepEqual(scanStructure([{ file: 'x.md', text: '**整行加粗**' }]), [])
})

test('布局表缺 bold → 加粗即表外，报结构名', () => {
  const noBold = { ...LAYOUTS }
  delete noBold.bold
  assert.deepEqual(scanStructure([{ file: 'x.md', text: '**整行加粗**' }], noBold), ['UNMAPPED_STRUCTURE:x.md:1:bold'])
})

test('六类已映射特征不报', () => {
  const t = '# 标题\n\n- 项\n\n| a | b |\n| --- | --- |\n| 1 | 2 |\n\n> 引用\n'
  assert.deepEqual(scanStructure([{ file: 'y.md', text: t }]), [])
})

test('行内加粗同样按结构判（行号从 1 起）', () => {
  const noBold = { ...LAYOUTS }
  delete noBold.bold
  assert.deepEqual(scanStructure([{ file: 'z.md', text: '# 标题\n这一行有**加粗**片段\n' }], noBold), ['UNMAPPED_STRUCTURE:z.md:2:bold'])
})

test('kind=judge 无 judge → OPERATOR_UNJUDGED', () => {
  assert.deepEqual(scanOperators({ a: { kind: 'judge' }, b: { kind: 'text', textReason: 'formatting-only' } }),
    ['OPERATOR_UNJUDGED:a'])
})

test('kind=text 缺 textReason 或为空串 → OPERATOR_UNJUDGED', () => {
  assert.deepEqual(scanOperators({ a: { kind: 'text' }, b: { kind: 'text', textReason: '  ' } }),
    ['OPERATOR_UNJUDGED:a', 'OPERATOR_UNJUDGED:b'])
})

test('假绿护栏：门内 unjudged 为 0 但参数侧有 textReason 失败 → 报 code-mismatch', () => {
  assert.deepEqual(crossCheck([], ['BAD_ARG:ghost.textReason']), ['OPERATOR_UNJUDGED:code-mismatch:1'])
  assert.deepEqual(crossCheck(['OPERATOR_UNJUDGED:ghost'], ['BAD_ARG:ghost.textReason']), [])
})

test('扫描 0 个产物 → exit 1（判据失能）', () => {
  const root = mkdtempSync(join(tmpdir(), 'expr-'))
  try {
    const r = spawnSync(process.execPath, ['scripts/common/checks/check-expressiveness.mjs', '--root', root], { encoding: 'utf8' })
    assert.equal(r.status, 1, r.stdout + r.stderr)
    assert.match(`${r.stdout}${r.stderr}`, /扫描 0 个/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

/** 夹具根：产物 + doc-node.json + 可选归属表；返回 CLI 的 { code, out } */
const runGate = (opts, mode = '--check') => {
  const root = mkdtempSync(join(tmpdir(), 'expr-'))
  mkdirSync(join(root, 'data/docgen/schema'), { recursive: true })
  copyFileSync('data/docgen/schema/doc-node.json', join(root, 'data/docgen/schema/doc-node.json'))
  mkdirSync(join(root, 'data/docgen/registry'), { recursive: true })
  copyFileSync('data/docgen/registry/operator-cases.json', join(root, 'data/docgen/registry/operator-cases.json'))
  mkdirSync(join(root, 'output/agents'), { recursive: true })
  for (const [f, text] of Object.entries(opts.products)) writeFileSync(join(root, 'output/agents', f), text)
  if (opts.attribution !== null) {
    mkdirSync(join(root, 'output/registry'), { recursive: true })
    writeFileSync(join(root, 'output/registry/attribution.json'), JSON.stringify(opts.attribution))
  }
  const r = spawnSync(process.execPath, ['scripts/common/checks/check-expressiveness.mjs', mode, '--root', root], { encoding: 'utf8' })
  rmSync(root, { recursive: true, force: true })
  return { code: r.status, out: `${r.stdout}${r.stderr}` }
}

test('归属表缺失 → ATTRIBUTION_MISSING（两种模式都红）', () => {
  const r = runGate({ attribution: null, products: { 'a.md': '一句。' } })
  assert.equal(r.code, 1)
  assert.match(r.out, /ATTRIBUTION_MISSING/)
})

test('产物多一句 → UNATTRIBUTED_SENTENCE', () => {
  const r = runGate({
    attribution: { 'output/agents/a.md': [{ sentence: '一句', origin: 'x' }] },
    products: { 'a.md': '一句。多出来的一句。' },
  })
  assert.equal(r.code, 1)
  assert.match(r.out, /UNATTRIBUTED_SENTENCE:.*多出来的一句/)
})

test('归属表多一条 → STALE_ATTRIBUTION', () => {
  const r = runGate({
    attribution: { 'output/agents/a.md': [{ sentence: '一句', origin: 'x' }, { sentence: '已删句', origin: 'y' }] },
    products: { 'a.md': '一句。' },
  })
  assert.equal(r.code, 1)
  assert.match(r.out, /STALE_ATTRIBUTION:.*已删句/)
})

test('扫描 0 句 → exit 1（判据失能）', () => {
  const r = runGate({ attribution: { 'output/agents/a.md': [] }, products: { 'a.md': '' } })
  assert.equal(r.code, 1)
  assert.match(r.out, /扫描 0 句|ATTRIBUTION_MISSING/)
})

test('report 模式：缺口只记账不阻断；check 模式才阻断', () => {
  const opts = {
    attribution: { 'output/agents/a.md': [{ sentence: '一句', origin: 'x' }] },
    products: { 'a.md': '一句。多出来的一句。' },
  }
  const rep = runGate(opts, '--report')
  assert.equal(rep.code, 0, rep.out)
  assert.match(rep.out, /UNATTRIBUTED_SENTENCE=1/)
  assert.equal(runGate(opts, '--check').code, 1)
})
