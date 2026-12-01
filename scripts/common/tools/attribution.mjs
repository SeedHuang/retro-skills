// 归属表生成器（spec §7.3）：逐段渲染 → 每句带 origin，供 L3 覆盖门做「产物逐句反向归属」。
// 只产出归属表，不碰产物；产物由 `agents:generate` / `rules:generate` 负责。
// 归属粒度 = 段（`sections.<段名>`）：走与产物同一条段函数（`kind.sections`）+ 同一 `renderBlocks`，
// 不再自建第二套渲染——自建会把「段函数传入的 helpers（清单表、条目列表等）」漏掉，
// 使产物 80% 的句子被判「未归属」，缺口清单失真。
// 更细的算子级归属随数据迁移逐批下沉。
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { renderBlocks } from '@seedhuang/retro-skills-utils/markdown'
import { kind as agentKind } from '../../../src/docgen/models/agents/kind.ts'
import { kind as ruleKind } from '../../../src/docgen/models/rules/kind.ts'
import { listIds, loadModel, loadShared } from '../../../src/docgen/infra/load.ts'
import { detect } from '../../../src/docgen/infra/types.ts'
import { listSeats } from '../../../src/docgen/models/agents/source.ts'
import { ARTIFACTS_DIR_NAME } from '../../../src/layout.ts'
import { REPO } from '../lib/repo-root.mjs'
import { splitSentences } from '../checks/check-expressiveness.mjs'

/** 归属表：`{ "<产物相对路径>": [{ sentence, origin }] }` */
export function buildAttribution() {
  const table = {}
  const push = (rows, text, origin) => {
    if (typeof text !== 'string') return
    for (const s of splitSentences(text)) rows.push({ sentence: s, origin })
  }
  for (const seat of listSeats()) {
    const M = loadModel(agentKind, seat)
    const shared = loadShared(agentKind)
    const h = agentKind.makeHelpers(M, shared)
    const { type } = detect(agentKind, M)
    const rows = []
    for (const name of agentKind.layout(type)) {
      push(rows, renderBlocks(agentKind.sections[name](M, shared, h)), `sections.${name}`)
    }
    table[`${ARTIFACTS_DIR_NAME}/agents/${seat}.md`] = rows
  }
  for (const id of listIds(ruleKind)) {
    const M = loadModel(ruleKind, id)
    const rows = []
    for (const name of ruleKind.layout('RuleModel')) {
      push(rows, renderBlocks(ruleKind.sections[name](M)), `sections.${name}`)
    }
    table[`${ARTIFACTS_DIR_NAME}/rules/${id}.md`] = rows
  }
  return table
}

export function writeAttribution(root = REPO) {
  const out = join(root, ARTIFACTS_DIR_NAME, 'registry', 'attribution.json')
  mkdirSync(dirname(out), { recursive: true })
  writeFileSync(out, `${JSON.stringify(buildAttribution(), null, 2)}\n`)
  return out
}

if (process.argv[1] && process.argv[1].endsWith('attribution.mjs')) {
  const p = writeAttribution()
  const t = JSON.parse((await import('node:fs')).readFileSync(p, 'utf8'))
  const n = Object.values(t).reduce((a, rows) => a + rows.length, 0)
  console.log(`attribution ok（${Object.keys(t).length} 份产物 / ${n} 句；已写入 ${p}）`)
}
