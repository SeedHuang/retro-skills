// B5（TC-024 / TC-036 / TC-037）：节序唯一来源是骨架；kind.ts 只从 resolveSkeleton 取。
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { kind } from '../kind.ts'
import { resolveSkeleton } from '../render/parse-skeleton.ts'

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '../../../../..')

test('TC-024 layout(type) 返回合并后 11 个 id，逐字等于骨架 sections 顺序', () => {
  const want = resolveSkeleton('agent', 'ReviewerModel').sections.map((s) => s.id)
  assert.deepEqual(kind.layout('ReviewerModel'), want)
  assert.equal(want.length, 11)
})

test('TC-024 / TC-036 代码里不再有段序表', () => {
  const src = readFileSync(join(REPO, 'src/docgen/models/agents/kind.ts'), 'utf8')
  assert.equal(src.includes('TYPE_TABLE'), false)
  assert.match(src, /resolveSkeleton/)
})

test('TC-036 全仓 TYPE_SECTIONS 0 命中（排除测试文件自身引用）', () => {
  const g = spawnSync('rg', ['-n', 'TYPE_SECTIONS', 'src', '--glob', '!**/test/**'], { cwd: REPO, encoding: 'utf8' })
  assert.equal((g.stdout || '').trim(), '')
})
