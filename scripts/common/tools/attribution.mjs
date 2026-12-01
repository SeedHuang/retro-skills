// 归属表生成器（spec §7.3）：逐节点渲染 → 每句带 origin，供 L3 覆盖门做「产物逐句反向归属」。
// 只产出归属表，不碰产物；产物由 `agents:generate` / `rules:generate` 负责。
// 归属粒度 = 节点（`seat.description` / `sections.<段名>`）；更细的算子级归属随数据迁移逐批下沉。
import { mkdirSync, writeFileSync, readdirSync, existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { listSeats, modelWithShared } from '../../../src/docgen/models/agents/source.ts'
import { sectionOf, descriptionOf } from '../../../src/docgen/infra/render.ts'
import { loadModel } from '../../../src/docgen/infra/load.ts'
import { kind as ruleKind } from '../../../src/docgen/models/rules/kind.ts'
import { renderTrigger, renderObligation } from '../../../src/docgen/models/rules/types/schema.ts'
import { ARTIFACTS_DIR_NAME } from '../../../src/layout.ts'
import { REPO } from '../lib/repo-root.mjs'
import { splitSentences } from '../checks/check-expressiveness.mjs'

/** rule 侧 model id：`data/docgen/models/rules/jsons/<id>/index.json` 的目录名 */
const ruleIds = () => {
  const dir = join(REPO, 'data/docgen/models/rules/jsons')
  if (!existsSync(dir)) return []
  return readdirSync(dir).filter((id) => existsSync(join(dir, id, 'index.json')))
}

/** 归属表：`{ "<产物相对路径>": [{ sentence, origin }] }` */
export function buildAttribution() {
  const table = {}
  for (const seat of listSeats()) {
    const m = modelWithShared(seat)
    const file = `${ARTIFACTS_DIR_NAME}/agents/${seat}.md`
    const rows = []
    const push = (text, origin) => {
      if (typeof text !== 'string') return
      for (const s of splitSentences(text)) rows.push({ sentence: s, origin })
    }
    push(descriptionOf(m, m), 'seat.description')
    for (const [name, tree] of Object.entries(m.sections ?? {})) {
      push(sectionOf(m, m, tree), `sections.${name}`)
    }
    table[file] = rows
  }
  for (const id of ruleIds()) {
    const rule = loadModel(ruleKind, id)
    const rows = []
    const push = (text, origin) => {
      if (typeof text !== 'string') return
      for (const s of splitSentences(text)) rows.push({ sentence: s, origin })
    }
    push(`触发：${renderTrigger(rule)}`, 'rule.trigger')
    const assert = (rule.assert ?? [])
    assert.forEach((a, i) => push(renderObligation(a, i), `rule.obligation[${i}]`))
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
