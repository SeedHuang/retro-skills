// B0b 出口（V-22 + spec D-10）：席数 14、speaker 三件不存在、调度标签保留、`'speaker'` 命中 ⊆ 白名单两形态。
import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'
import { REPO } from '../../../../../scripts/common/lib/repo-root.mjs'

const JSONS = join(REPO, 'data/docgen/models/agents/jsons')
// 判据自引用：本文件自身含 `'speaker'` 断言字面量（非写死点），扫面时排除自己
const SELF = 'src/docgen/models/agents/test/seat-retire.test.ts'

test('B0b-01 席目录 14 个且无 speaker', () => {
  const seats = readdirSync(JSONS, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name)
  assert.equal(seats.includes('speaker'), false)
  assert.equal(seats.length, 14)
})

test('B0b-02 三件删除 + 调度标签与 11 张 reviewer 卡保留', () => {
  assert.equal(existsSync(join(JSONS, 'speaker/index.json')), false)
  assert.equal(existsSync(join(REPO, 'output/agents/speaker.md')), false)
  const shared = readFileSync(join(JSONS, '_shared.json'), 'utf8')
  assert.equal(shared.includes('"speaker-round"'), false)
  assert.match(shared, /"speaker": "议长"/)
  const reviewers = readdirSync(JSONS, { withFileTypes: true })
    .filter((e) => e.isDirectory() && e.name.startsWith('reviewer-'))
    .map((e) => readFileSync(join(JSONS, e.name, 'index.json'), 'utf8'))
  assert.equal(reviewers.filter((t) => t.includes('shared.schedules.speaker')).length, 11)
})

test('B0b-03 `\'speaker\'` 命中文件 ⊆ 白名单两形态（schedule 标签 / 标 dummy 的测试数据）', () => {
  const files = spawnSync('rg', ['-l', "'speaker'", 'src'], { cwd: REPO, encoding: 'utf8' }).stdout
    .trim().split(/\r?\n/).filter(Boolean)
    .filter((f) => f.replace(/\\/g, '/') !== SELF)
  const outside = files.filter((f) => {
    const lines = readFileSync(join(REPO, f), 'utf8').split(/\r?\n/).filter((l) => l.includes("'speaker'"))
    return lines.some((l) => !/schedule:\s*'speaker'/.test(l) && !/dummy/.test(l))
  })
  assert.deepEqual(outside, [])
})

test('B0b-04 agents-frozen.json 两处写死点已清', () => {
  const p = join(REPO, 'src/eval-repro/rule-four-dim/data/doc-form-baseline/agents-frozen.json')
  assert.equal(readFileSync(p, 'utf8').includes('speaker'), false)
})
