// B3 出口（V-17 / S-28 / S-29）：债 4 整句与 banPart 两段散文不再在代码里，且已登记为词表 id。
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { REPO } from '../../../../../scripts/common/lib/repo-root.mjs'
import { renderModelFrom } from '../../../infra/render.ts'
import { kind as agentKind } from '../../agents/kind.ts'
import { MODELS_DIR } from '../../agents/source.ts'

const OPS = join(REPO, 'src/docgen/models/shared/operators.ts')
const SHARED = join(REPO, 'data/docgen/models/agents/jsons/_shared.json')
const VOCAB = join(REPO, 'data/docgen/models/vocab-approvals.jsonl')
const DEBT4 = '当需要通读长文并交出可核对的原文与行号'
const shared = JSON.parse(readFileSync(SHARED, 'utf8'))

test('V-17-1 operators.ts 不再含债 4 整句', () => {
  assert.equal(readFileSync(OPS, 'utf8').includes(DEBT4), false)
})

test('V-17-2 整句已登记为词表 id 且入账', () => {
  assert.equal(shared.triggerPhrases['full-read'], DEBT4)
  assert.match(readFileSync(VOCAB, 'utf8'), /"id":"full-read"/)
})

test('V-17-3 evidence-reader 触发行仍逐字保留该句（迁出不改产物）', () => {
  const text = renderModelFrom(agentKind, {
    modelPath: join(MODELS_DIR, 'evidence-reader', 'index.json'),
    shared,
  }).text
  assert.ok(text.includes(`${DEBT4}（交接取证、事实基线回核）`), '整句迁出后产物句子必须一字不变')
})

test('V-17-4 operators.ts 不再含 banPart 散文指纹「，逐条」', () => {
  assert.equal(readFileSync(OPS, 'utf8').includes('，逐条'), false)
})

test('V-17-5 banPart 两支句面已登记为 banPhrases 词表项', () => {
  assert.match(shared.banPhrases['allow-groups'], /^只跑本席策略 `commandGroups` 的 \{groups\} 白名单组，逐条命令见「权限」段。$/)
  assert.equal(shared.banPhrases['allow-groups-none'], '只跑本席策略 `commandGroups`（无白名单组 = 无白名单命令），逐条命令见「权限」段。')
})
