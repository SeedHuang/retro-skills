// B4 出口（V-20 / S-36 / S-37）：框架句各只 1 处；5 张 rule 产物齐；
// `clauses` 形态的连接符由代码补（模型只装分句，不装 `；`）。
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { REPO } from '../../../../../scripts/common/lib/repo-root.mjs'
import { renderGloss } from '../types/schema.ts'

const RENDER = join(REPO, 'src/docgen/models/rules/render')
const count = (needle: string) => readdirSync(RENDER)
  .map((f) => readFileSync(join(RENDER, f), 'utf8').split(needle).length - 1)
  .reduce((a, b) => a + b, 0)

test('V-20-1 义务句 ≤ 1 处', () => {
  assert.ok(count('义务（全部成立才合规；缺一件 = 不合格）') <= 1, String(count('义务（全部成立才合规；缺一件 = 不合格）')))
})

test('V-20-2 定义句 ≤ 1 处（独立命令口径）', () => {
  assert.ok(count('定义（读判据前先看）') <= 1, String(count('定义（读判据前先看）')))
})

test('V-15-1 output/rules 1 份产物', () => {
  const files = readdirSync(join(REPO, 'output/rules')).filter((f) => f.endsWith('.md'))
  assert.equal(files.length, 1)
})

test('V-20-3 clauses 形态：分号连接符由 renderGloss 补（模型只装分句）', () => {
  assert.equal(renderGloss({ term: 'x', kind: 'clauses', parts: ['甲', '乙', '丙'] }, 1), '甲；乙；丙。')
})
