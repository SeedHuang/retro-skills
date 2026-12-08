// 词表门（spec S-5 / S-6 / S-9 / V-14）：入账六要素 + 未登记 id + G1 结论行。
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { isMainModule } from '@seedhuang/retro-skills-utils/cli/args'
import { parseArgs, finish, fail, seatsOf, modelOf } from './check-cli.mjs'

const KEYS = ['id', 'label', 'seat', 'proposedBy', 'approvedBy', 'date', 'carrier']

export function loadApprovals(root) {
  const p = join(root, 'data/docgen/models/vocab-approvals.jsonl')
  if (!existsSync(p)) throw Object.assign(new Error('data/docgen/models/vocab-approvals.jsonl 不存在'), { exitCode: 1 })
  return readFileSync(p, 'utf8').trim().split(/\r?\n/).filter(Boolean).map((line, i) => {
    try { return { line: i + 1, ...JSON.parse(line) } } catch { return { line: i + 1, parseError: true } }
  })
}

export function badRows(rows) {
  return rows.filter((r) => r.parseError || KEYS.some((k) => !r[k]) || r.label === r.id)
}

/** 合法 id 集 = `_shared.triggerPhrases` 键 ∪ 已入账 id（carrier 匹配）；两处都不在才算未登记 */
export function legalIds(root, carrier) {
  const ids = new Set()
  if (carrier === 'agent') {
    const shared = JSON.parse(readFileSync(join(root, 'data/docgen/models/agents/jsons/_shared.json'), 'utf8'))
    for (const k of Object.keys(shared.triggerPhrases ?? {})) ids.add(k)
  }
  for (const r of loadApprovals(root)) if (!r.parseError && r.carrier === carrier) ids.add(r.id)
  return ids
}

export function unknownIds(root, carrier) {
  const ids = legalIds(root, carrier)
  const out = []
  for (const seat of seatsOf(root, carrier)) {
    const m = modelOf(root, carrier, seat)
    const triggers = carrier === 'agent' ? (m.seat?.triggers ?? []) : (m.triggers ?? [])
    for (const t of triggers) if (t.id && !ids.has(t.id)) out.push(t.id)
  }
  return [...new Set(out)].sort()
}

if (isMainModule(import.meta.url)) {
  try {
    const a = parseArgs(process.argv.slice(2), { carrier: true, carrierDefault: 'agent', gate: true })
    const rows = loadApprovals(a.root)
    const bad = badRows(rows)
    const unk = unknownIds(a.root, a.carrier)
    const codes = { VOCAB_NOT_APPROVED: bad.length, TRIGGER_ID_UNREGISTERED: unk.length }
    const extra = a.gate === 'G1'
      ? [
        `G1 : ${bad.length > 0 ? 'fail' : (unk.length > 0 ? 'pass_with_log' : 'pass')}`,
        ...unk.map((id) => `NEW_WORD : ${id}`),
      ]
      : []
    finish({
      codes,
      required: ['VOCAB_NOT_APPROVED', 'TRIGGER_ID_UNREGISTERED'],
      report: a.report,
      seatCount: seatsOf(a.root, a.carrier).length,
      scope: 'data/docgen/models/vocab-approvals.jsonl',
      extra,
    })
  } catch (e) {
    fail(e)
  }
}
