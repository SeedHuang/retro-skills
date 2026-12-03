// rule kind（M1 flat）回归：5/5 渲染、13 义务、34 例、类型短路（Task 9 / TC-05–17、TC-43–52、TC-64）
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, existsSync, mkdirSync, writeFileSync, rmSync, mkdtempSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { kind } from '../kind.ts'
import { listIds, loadModel } from '../../../infra/load.ts'
import { renderText } from '../../../infra/render.ts'
import { verifyModel } from '../../../infra/verify.ts'
import { casesOf } from '../verify/checks.ts'
import type { Rule } from '../types/schema.ts'

const REPO = join(import.meta.dirname, '..', '..', '..', '..', '..')
const projectionOf = (id: string) => {
  for (const p of [join(REPO, 'output', 'rules', `${id}.md`), join(REPO, 'data', 'docgen', 'models', 'rules', 'golden', `${id}.md`)]) {
    if (existsSync(p)) return p
  }
  throw new Error(`no projection ${id}`)
}

test('5/5 渲染与迁移前投影逐字节相等', () => {
  for (const id of listIds(kind)) {
    assert.equal(renderText(kind, id), readFileSync(projectionOf(id), 'utf8'), `DIFF ${id}`)
  }
})

test('编号义务 = assert.length，合计 15', () => {
  let total = 0
  for (const id of listIds(kind)) {
    // 模型顶层 `assert`：数据侧是义务数组，`loadModel` 的视图按记录给出，故按数组视图取用
    const m = loadModel(kind, id) as Rule
    const n = (renderText(kind, id).match(/^\d+\. /gm) ?? []).length
    assert.equal(n, m.assert?.length ?? 0, id)
    total += m.assert?.length ?? 0
  }
  assert.equal(total, 15)
})

test('39 条 testcase 判定与冻结一致', () => {
  const counts = listIds(kind).map((id) => casesOf(kind, id).length)
  assert.deepEqual(counts, [18, 7, 7, 4, 3])
  for (const id of listIds(kind)) {
    for (const c of casesOf(kind, id)) assert.equal(c.got, c.expect, `${id}[${c.index}]`)
  }
})

test('verifyModel：5 条无 findings（基线已建，registered 过 A9）', () => {
  for (const id of listIds(kind)) assert.deepEqual(verifyModel(kind, id).findings, [], id)
})

test('type === null 短路：非法模型只报类型 finding，不跑 baseline/checks', () => {
  const dir = mkdtempSync(join(tmpdir(), 'rule-kind-'))
  mkdirSync(join(dir, 'output', 'rules'), { recursive: true })
  writeFileSync(join(dir, 'rules.json'), JSON.stringify({ rules: [] }))
  writeFileSync(join(dir, 'bad.json'), JSON.stringify({ id: 'bad' }))
  const k = { ...kind, dir, dataDir: '.', artifacts: { dir: 'output/rules', ext: '.md', register: { file: 'rules.json', key: 'rules', mode: 'read' } } }
  const r = verifyModel(k, 'bad')
  rmSync(dir, { recursive: true, force: true })
  assert.equal(r.type, null)
  assert.deepEqual(r.findings.map((f) => f.code), ['MODEL_TYPE_UNKNOWN'])
  assert.equal(r.findings[0].file, 'output/rules/bad.md')
})
