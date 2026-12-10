// B5（TC-038 / TC-039 / TC-041 / TC-043…TC-053 的解析面）：白名单硬失败 exit 2、合并后四码 exit 1、环不挂死。
import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { parseSkeleton, resolveSkeleton, whenOk } from '../parse-skeleton.ts'

const BASE = join(import.meta.dirname, '../../../../../../data/docgen/models/skeletons/agent/base.json')

function copyBase(tag: string, mutate: (s: any) => void) {
  const dir = mkdtempSync(join(tmpdir(), `skel-${tag}-`))
  const s = JSON.parse(readFileSync(BASE, 'utf8'))
  mutate(s)
  const p = join(dir, 'base.json')
  writeFileSync(p, JSON.stringify(s, null, 2) + '\n', 'utf8')
  return { dir, p }
}
const codeOf = (fn: () => unknown) => {
  try { fn() } catch (e) { return { code: (e as { code?: string }).code, exit: (e as { exitCode?: number }).exitCode } }
  return { code: 'none', exit: 0 }
}

test('TC-038 三个类型均解析为 11 节（本期零派生，全指 base）', () => {
  for (const t of ['ReviewerModel', 'AuditorModel', 'RespondentModel']) {
    assert.equal(resolveSkeleton('agent', t).sections.length, 11)
  }
})

test('TC-041 可选节缺失静默跳过：删 checklist 后 10 节、不抛码', () => {
  const { dir, p } = copyBase('tc041', (s) => { s.sections = s.sections.filter((x: any) => x.id !== 'checklist') })
  try {
    assert.equal(parseSkeleton(p).sections.length, 10)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('TC-043 version 越界 → SKELETON_VERSION（exit 2）', () => {
  const { dir, p } = copyBase('tc043', (s) => { s.version = 99 })
  try { assert.deepEqual(codeOf(() => parseSkeleton(p)), { code: 'SKELETON_VERSION', exit: 2 }) }
  finally { rmSync(dir, { recursive: true, force: true }) }
})

test('TC-044 节 id 不在 SECTION_OPS → SKELETON_OP_UNKNOWN', () => {
  const { dir, p } = copyBase('tc044', (s) => { s.sections[1].id = 'dutyX' })
  try { assert.equal(codeOf(() => parseSkeleton(p)).code, 'SKELETON_OP_UNKNOWN') }
  finally { rmSync(dir, { recursive: true, force: true }) }
})

test('TC-045 required 节带 when → SKELETON_WHEN_ON_REQUIRED', () => {
  const { dir, p } = copyBase('tc045', (s) => { s.sections[0].when = [{ path: 'duty' }] })
  try { assert.equal(codeOf(() => parseSkeleton(p)).code, 'SKELETON_WHEN_ON_REQUIRED') }
  finally { rmSync(dir, { recursive: true, force: true }) }
})

test('TC-046 两条分支：path 首段越界与 key 闭集越界都报 SKELETON_PATH_UNKNOWN', () => {
  const a = copyBase('tc046a', (s) => { s.sections[2].when = [{ path: 'foo.bar' }] })
  const b = copyBase('tc046b', (s) => { s.sections[9].when = [{ key: 'reads' }] })
  try {
    assert.equal(codeOf(() => parseSkeleton(a.p)).code, 'SKELETON_PATH_UNKNOWN')
    assert.equal(codeOf(() => parseSkeleton(b.p)).code, 'SKELETON_PATH_UNKNOWN')
  } finally { rmSync(a.dir, { recursive: true, force: true }); rmSync(b.dir, { recursive: true, force: true }) }
})

test('TC-047 同骨架 id 重复 → SKELETON_DUP_ID', () => {
  const { dir, p } = copyBase('tc047', (s) => { s.sections.push({ id: 'duty' }) })
  try { assert.equal(codeOf(() => parseSkeleton(p)).code, 'SKELETON_DUP_ID') }
  finally { rmSync(dir, { recursive: true, force: true }) }
})

test('TC-053 键白名单外的键 → SKELETON_UNKNOWN_FIELD（exit 2）', () => {
  const { dir, p } = copyBase('tc053', (s) => { s.sections[0].description = '散文写不进来' })
  try { assert.deepEqual(codeOf(() => parseSkeleton(p)), { code: 'SKELETON_UNKNOWN_FIELD', exit: 2 }) }
  finally { rmSync(dir, { recursive: true, force: true }) }
})

test('when 两种原子：数组即全部满足', () => {
  assert.equal(whenOk([{ path: 'must', exists: true }], { must: [] }), false)
  assert.equal(whenOk([{ path: 'must', exists: true }], { must: [1] }), true)
  assert.equal(whenOk([{ key: 'writes' }], { seat: {}, duty: { action: { objects: [] } } }), false)
  assert.equal(whenOk(undefined, {}), true)
})
