// 归属表生成器（spec §5.2 / §7.3）：逐段渲染 → 每句带 origin / span / carriers，供 L3 与句级审计核。
// 只产出归属表，不碰产物；产物由 `agents:generate` / `rules:generate` 负责。
// 归属粒度 = 算子：段函数走与产物同一条路径（`kind.sections` + `renderBlocks`），
// 渲染期用 `collectOpTexts` 收集每个 op 节点的文本，再按字符区间回切句子（spec §4.3）。
// 段内没有节点树（legacy 段）时 carriers 为空 —— 这正是「无承载者」要暴露的缺口，不静默补源。
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { renderBlocks } from '@seedhuang/retro-skills-utils/markdown'
import { kind as agentKind } from '../../../src/docgen/models/agents/kind.ts'
import { kind as ruleKind } from '../../../src/docgen/models/rules/kind.ts'
import { listIds, loadModel, loadShared } from '../../../src/docgen/infra/load.ts'
import { detect } from '../../../src/docgen/infra/types.ts'
import { listSeats } from '../../../src/docgen/models/agents/source.ts'
import { collectOpTexts } from '../../../src/docgen/models/shared/walk.ts'
import { ARTIFACTS_DIR_NAME } from '../../../src/layout.ts'
import { REPO } from '../lib/repo-root.mjs'

/**
 * 断句并给区间：断句口径与 `check-expressiveness.splitSentences` 相同（`[。！？\n]`，空串与单字不算），
 * `[start, end)` 是句子在整段文本中的区间（不含句末标点）。
 */
export function sentencesWithSpan(text) {
  const out = []
  let offset = 0
  for (const chunk of String(text ?? '').split(/(?<=[。！？\n])/)) {
    const lead = chunk.length - chunk.trimStart().length
    const sentence = chunk.trim().replace(/[。！？\n]+$/, '').trim()
    if (sentence.length >= 2) {
      const start = offset + lead
      out.push({ sentence, start, end: start + sentence.length })
    }
    offset += chunk.length
  }
  return out
}

/** 在整段文本里按出现顺序定位算子文本；找不到的算子不产生 carrier（只记缺口，不猜区间） */
export function carrierSpans(text, leaves) {
  const spans = []
  let cursor = 0
  for (const leaf of leaves) {
    const t = leaf.text
    if (!t) continue
    let i = text.indexOf(t, cursor)
    if (i < 0) i = text.indexOf(t)
    if (i < 0) continue
    spans.push({ op: leaf.op, span: [i, i + t.length] })
    cursor = i + t.length
  }
  return spans
}

/** 排版类句子（PRD I6 按名词计）：表格行 / 分隔行 / 标题行 / 短标签 */
export const isLayoutSentence = (s) => {
  const t = String(s ?? '').trim()
  if (/^(\||#{1,6}\s|-{3,})/.test(t)) return true
  return /^[^。！？]{1,12}：$/.test(t) && !/[，、；]/.test(t)
}

/**
 * 单段 → 句子行：`{ sentence, origin, span, carriers }`；一句可有多个承载者（spec §1.2 T-2）。
 * `layout:true`（该段有节点树）时，没被任何算子覆盖的句子挂 `layout:text` 载体：
 * 标题 / 表头 / 分隔符属排版文本，按名词计（PRD I6），不是「无承载」。
 * 无节点树的 legacy 段只给**排版句**挂该载体，散文仍记无承载 —— 那正是 X4 要暴露的缺口。
 */
export function rowsOf(text, leaves, fallbackOrigin, { layout = false } = {}) {
  const spans = carrierSpans(text, leaves)
  return sentencesWithSpan(text).map(({ sentence, start, end }) => {
    const carriers = spans.filter((s) => s.span[1] > start && s.span[0] < end)
    if (carriers.length === 0 && (layout || isLayoutSentence(sentence))) carriers.push({ op: 'layout:text', span: [start, end] })
    return { sentence, origin: carriers[0]?.op ?? fallbackOrigin, span: [start, end], carriers }
  })
}

/** 归属表：`{ "<产物相对路径>": [{ sentence, origin, span, carriers }] }` */
export function buildAttribution() {
  const table = {}
  for (const seat of listSeats()) {
    const M = loadModel(agentKind, seat)
    const shared = loadShared(agentKind)
    const h = agentKind.makeHelpers(M, shared)
    const { type } = detect(agentKind, M)
    const rows = []
    for (const name of agentKind.layout(type)) {
      const leaves = []
      const text = collectOpTexts(
        () => renderBlocks(agentKind.sections[name](M, shared, h)),
        (op, origin, t) => { if (t !== '') leaves.push({ op, origin, text: t }) },
      )
      rows.push(...rowsOf(text, leaves, `sections.${name}`, { layout: !!M.sections?.[name] }))
    }
    table[`${ARTIFACTS_DIR_NAME}/agents/${seat}.md`] = rows
  }
  for (const id of listIds(ruleKind)) {
    const M = loadModel(ruleKind, id)
    const rows = []
    for (const name of ruleKind.layout('RuleModel')) {
      const leaves = []
      const text = collectOpTexts(
        () => renderBlocks(ruleKind.sections[name](M)),
        (op, origin, t) => { if (t !== '') leaves.push({ op, origin, text: t }) },
      )
      rows.push(...rowsOf(text, leaves, `sections.${name}`, { layout: !!M.sections?.[name] }))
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
  const withCarrier = Object.values(t).reduce((a, rows) => a + rows.filter((r) => r.carriers.length > 0).length, 0)
  console.log(`attribution ok（${Object.keys(t).length} 份产物 / ${n} 句 / ${withCarrier} 句有承载者；已写入 ${p}）`)
}
