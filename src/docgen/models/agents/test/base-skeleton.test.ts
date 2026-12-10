// B5（TC-034 / TC-035 / TC-038 / TC-075）：骨架四项计数 + 零派生 + 只有 agent/base.json。
import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '../../../../..')
const P = join(REPO, 'data/docgen/models/skeletons/agent/base.json')
const load = () => JSON.parse(readFileSync(P, 'utf8'))

test('TC-034 11 节 / 9 节带 when / 11 条条件 / 1 个 required', () => {
  const s = load()
  assert.equal(s.sections.length, 11)
  assert.equal(s.sections.filter((x: { when?: unknown[] }) => x.when).length, 9)
  assert.equal(s.sections.reduce((n: number, x: { when?: unknown[] }) => n + (x.when?.length ?? 0), 0), 11)
  assert.deepEqual(s.sections.filter((x: { required?: boolean }) => x.required).map((x: { id: string }) => x.id), ['frontmatter'])
})

test('TC-034 节序逐字等于装配口径（frontmatter 起、escalation 收）', () => {
  assert.deepEqual(load().sections.map((x: { id: string }) => x.id), [
    'frontmatter', 'duty', 'must', 'never', 'conflict', 'checklist',
    'outputFormat', 'outputs', 'permissions', 'ban', 'escalation',
  ])
})

test('TC-038 零派生：目录里只有 base.json，且骨架无 extends 键', () => {
  const dir = join(REPO, 'data/docgen/models/skeletons')
  const files = readdirSync(dir, { recursive: true }).filter((f) => String(f).endsWith('.json'))
  assert.deepEqual(files.map((f) => String(f).split('\\').join('/')), ['agent/base.json'])
  assert.equal('extends' in load(), false)
})

test('键白名单：只出现 10 个允许键（description / note 写不进去）', () => {
  const ALLOWED = new Set(['version', 'carrier', 'type', 'extends', 'sections', 'id', 'required', 'when', 'after', 'remove'])
  const WHEN = new Set(['path', 'key', 'exists'])
  const s = load()
  assert.deepEqual(Object.keys(s).filter((k) => !ALLOWED.has(k)), [])
  for (const sec of s.sections) {
    assert.deepEqual(Object.keys(sec).filter((k) => !ALLOWED.has(k)), [])
    for (const w of sec.when ?? []) assert.deepEqual(Object.keys(w).filter((k) => !WHEN.has(k)), [])
  }
})

test('TC-075 骨架目录只有 agent/base.json（rule / skill 本期不做）', () => {
  assert.equal(existsSync(join(REPO, 'data/docgen/models/skeletons/rule')), false)
  assert.equal(existsSync(join(REPO, 'data/docgen/models/skeletons/skill')), false)
})
