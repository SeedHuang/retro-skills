// B3（TC-022 / TC-023 / TC-026）：形态统一是等价变换——空行与文末换行归装配器。
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '../../../../..')
const SRC = join(REPO, 'src/docgen/models/agents/render/sections.ts')

test('TC-023 11 段不再以空串收尾', () => {
  const t = readFileSync(SRC, 'utf8')
  assert.equal(t.match(/,\s*''\]/g)?.length ?? 0, 0)
})

test('TC-022 旧 ban 签名消失（补了 h 第三参）', () => {
  const t = readFileSync(SRC, 'utf8')
  assert.equal(t.includes('ban(M: ModelView, shared: SharedView) {'), false)
  // B4：段实现迁到 `section-ops.ts`，签名统一为对象表条目 `(M, shared, h)`
  const ops = readFileSync(join(REPO, 'src/docgen/models/agents/render/section-ops.ts'), 'utf8')
  assert.match(ops, /ban: \{\n\s+id: 'ban',\n\s+blocks: \(M, shared, h\) => \{/)
})

test('TC-026 每份产物：无连续空行、文末恰好一个换行', () => {
  const dir = join(REPO, 'output/agents')
  const bad: string[] = []
  for (const f of readdirSync(dir).filter((x) => x.endsWith('.md'))) {
    const t = readFileSync(join(dir, f), 'utf8')
    if ((t.match(/\n\n\n/g) ?? []).length !== 0) bad.push(`${f} 有空行残留`)
    if (!t.endsWith('\n') || t.endsWith('\n\n')) bad.push(`${f} 文末换行不是 1`)
  }
  assert.deepEqual(bad, [])
})
