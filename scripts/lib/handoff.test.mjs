// 交接件单源与预检测试（spec 2026-11-25-rule-eval-handoff-contract 的 TC-HAND-05/12/14、TC-CHK-01～12 纯函数面）
import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { ELEMENT_KEYS, formatSpecSha } from '../wrap-answer.mjs'
import { OBLIGATIONS } from './obligations.mjs'
import { BAN_READ_LINE, checkSkeleton, renderSkeleton, renderTaskBook, skeletonKeys } from './handoff.mjs'

const tmp = () => mkdtempSync(join(tmpdir(), 'handoff-'))
const REPO = join(fileURLToPath(import.meta.url), '..', '..', '..')

const fillExec = () => Object.fromEntries([['_hint', 'x'], ['formatSpecSha', formatSpecSha()], ...ELEMENT_KEYS.map((k) => [k, ['hasNumbers', 'lookupHit'].includes(k) ? false : 'v'])])
const fillReplay = () => Object.fromEntries(OBLIGATIONS.map((id) => [id, id === 'o2' || id === 'o3' ? { status: 'satisfied', where: id === 'o2' ? 'applicability' : 'target' } : { status: 'na', why: '机器项' }]))

test('TC-HAND-05：三种骨架键集合等于单源常量，除例外外全 null', () => {
  const dir = tmp()
  try {
    const exec = renderSkeleton({ kind: 'exec', outDir: dir })
    const data = JSON.parse(readFileSync(exec.file, 'utf8'))
    assert.deepEqual(Object.keys(data).sort(), [...ELEMENT_KEYS, 'formatSpecSha', '_hint'].sort())
    for (const k of ELEMENT_KEYS) assert.equal(data[k], null)
    assert.equal(data.formatSpecSha, formatSpecSha())

    const replay = renderSkeleton({ kind: 'replay', outDir: dir })
    assert.deepEqual(Object.keys(JSON.parse(readFileSync(replay.file, 'utf8'))), OBLIGATIONS)

    const und = renderSkeleton({ kind: 'understanding', outDir: dir, questions: ['C01', 'C02'] })
    assert.deepEqual(JSON.parse(readFileSync(und.file, 'utf8')).runs, [
      { question: 'C01', answer: [] },
      { question: 'C02', answer: [] },
    ])
    assert.deepEqual(skeletonKeys('stability'), skeletonKeys('exec'))
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('TC-HAND-12：四类任务书禁读行逐字相同，且任务原文在前 5 行', () => {
  const dir = tmp()
  try {
    const seen = []
    for (const kind of ['exec', 'replay', 'stability', 'understanding']) {
      const { file } = renderTaskBook({ kind, outDir: join(dir, kind), task: '跑一个任务', requirements: ['r1'] })
      const lines = readFileSync(file, 'utf8').split(/\r?\n/)
      assert.ok(lines.slice(0, 5).includes('跑一个任务'))
      seen.push(lines[lines.indexOf('## 禁读') + 1])
    }
    assert.equal(new Set(seen).size, 1)
    assert.equal(seen[0], BAN_READ_LINE)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('TC-HAND-09：任务原文为空 → exitCode 2', () => {
  const dir = tmp()
  try {
    assert.throws(() => renderTaskBook({ kind: 'exec', outDir: dir, task: '  ' }), (e) => e.exitCode === 2)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('TC-CHK-01/02/03/04：elements 预检四种形态', () => {
  assert.deepEqual(checkSkeleton('exec', fillExec()), [])

  const empty = Object.fromEntries([['_hint', 'x'], ['formatSpecSha', formatSpecSha()], ...ELEMENT_KEYS.map((k) => [k, null])])
  assert.match(checkSkeleton('exec', empty).join('；'), /未填：.*anchor/)

  assert.match(checkSkeleton('exec', { ...fillExec(), extraKey: 'x' }).join('；'), /未知键：extraKey/)

  assert.match(checkSkeleton('exec', { ...fillExec(), hasNumbers: 'true' }).join('；'), /hasNumbers 类型必须是布尔/)

  assert.match(checkSkeleton('exec', { ...fillExec(), formatSpecSha: 'deadbeef' }).join('；'), /format-spec-sha 与当前格式规范不一致/)
})

test('TC-CHK-08/09/10：replay 预检键集合与三态', () => {
  assert.deepEqual(checkSkeleton('replay', fillReplay()), [])

  assert.match(checkSkeleton('replay', { ...fillReplay(), o1: { status: 'done' } }).join('；'), /o1.status/)

  const missing = fillReplay()
  delete missing.o6
  assert.match(checkSkeleton('replay', missing).join('；'), /缺键：o6/)

  assert.match(checkSkeleton('replay', { ...fillReplay(), o7: { status: 'na', why: 'x' } }).join('；'), /未知键：o7/)
})

test('TC-CHK-11/12：understanding 预检要求非空字符串数组', () => {
  assert.deepEqual(checkSkeleton('understanding', { runs: [{ question: 'C01', answer: ['C', 'E'] }] }), [])

  assert.match(checkSkeleton('understanding', { runs: [{ question: 'C01', answer: [] }] }).join('；'), /非空字符串数组/)

  assert.match(checkSkeleton('understanding', { runs: [{ question: 'C01', answer: [1] }] }).join('；'), /非空字符串数组/)

  assert.match(checkSkeleton('understanding', { runs: [], extra: 1 }).join('；'), /未知键：extra/)
})

test('TC-HAND-14：模板串在 scripts 生产文件中只出现在 handoff.mjs', () => {
  const markers = ['你要写', '只回一行：done ', '只填 null 处']
  const files = readdirSync(join(REPO, 'scripts'), { recursive: true })
    .map((f) => String(f))
    .filter((f) => f.endsWith('.mjs') && !f.endsWith('.test.mjs'))
  for (const marker of markers) {
    const hits = files.filter((f) => readFileSync(join(REPO, 'scripts', f), 'utf8').includes(marker))
    assert.deepEqual(hits.map((f) => f.replace(/\\/g, '/')), ['lib/handoff.mjs'])
  }
})
