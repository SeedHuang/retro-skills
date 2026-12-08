// 槽门（spec S-11 / S-12 / V-3）：模型槽名与算子参数两层白名单 + 枚举值词表校验。只读，不写盘。
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { isMainModule } from '@seedhuang/retro-skills-utils/cli/args'
import { OPERATORS } from '../../../src/docgen/models/shared/operators.ts'
import { parseArgs, finish, fail, seatsOf, modelOf, jsonsRel } from './check-cli.mjs'

const ID_RE = /^[a-z][a-z0-9-]*$/
const REF_RE = /^(shared|seat|trigger|duty|action|landing|refs|outputs|records|checklist|timing|sections)\.[A-Za-z0-9_.]+$/
const JOINS = new Set(['anyOf', 'list'])
const MANNERS = new Set(['criteria'])

const operatorIds = (v, out = []) => {
  if (Array.isArray(v)) { for (const x of v) operatorIds(x, out); return out }
  if (v && typeof v === 'object') {
    if (typeof v.op === 'string') out.push(v.op)
    for (const x of Object.values(v)) operatorIds(x, out)
  }
  return out
}

const stringsOf = (v, out = []) => {
  if (typeof v === 'string') out.push(v)
  else if (Array.isArray(v)) for (const x of v) stringsOf(x, out)
  else if (v && typeof v === 'object') for (const x of Object.values(v)) stringsOf(x, out)
  return out
}

export function scan(root, carrier) {
  const codes = { SLOT_UNREGISTERED: 0, VALUE_NOT_IN_VOCAB: 0, TRIGGER_UNKNOWN: 0, SOURCE_NOT_WHITELISTED: 0 }
  const shared = carrier === 'agent'
    ? JSON.parse(readFileSync(join(root, 'data/docgen/models/agents/jsons/_shared.json'), 'utf8'))
    : { triggerPhrases: {}, dimensions: {} }
  const vocab = new Set(Object.keys(shared.triggerPhrases ?? {}))
  const approvals = join(root, 'data/docgen/models/vocab-approvals.jsonl')
  if (existsSync(approvals)) {
    for (const line of readFileSync(approvals, 'utf8').trim().split(/\r?\n/).filter(Boolean)) {
      const row = JSON.parse(line)
      if (row.carrier === carrier) vocab.add(row.id)
    }
  }
  const dims = new Set(Object.keys(shared.dimensions ?? {}))
  for (const seat of seatsOf(root, carrier)) {
    const m = modelOf(root, carrier, seat)
    const triggers = carrier === 'agent' ? (m.seat?.triggers ?? []) : (m.triggers ?? [])
    for (const t of triggers) {
      if (!ID_RE.test(String(t.id ?? ''))) codes.SLOT_UNREGISTERED += 1
      else if (!vocab.has(t.id)) codes.TRIGGER_UNKNOWN += 1
    }
    for (const op of operatorIds({ seat: m.seat, sections: m.sections })) {
      if (!OPERATORS[op]) codes.SLOT_UNREGISTERED += 1
    }
    if (m.seat?.dimension !== undefined && !dims.has(String(m.seat.dimension))) codes.VALUE_NOT_IN_VOCAB += 1
    const join = m.duty?.action?.join ?? m.join
    if (join !== undefined && !JOINS.has(String(join))) codes.VALUE_NOT_IN_VOCAB += 1
    const manner = m.duty?.action?.manner?.kind
    if (manner !== undefined && !MANNERS.has(String(manner))) codes.VALUE_NOT_IN_VOCAB += 1
    // `manner.qualifier`（B2 归位来的动作限定语）：自由文本，无词表可查，只断值形态——出现即须非空字符串
    const qualifier = m.duty?.action?.manner?.qualifier
    if (qualifier !== undefined && (typeof qualifier !== 'string' || qualifier.trim() === '')) codes.VALUE_NOT_IN_VOCAB += 1
    for (const s of stringsOf({ duty: m.duty, refs: m.refs, landing: m.landing })) {
      const looksRef = s.includes('.') && !s.includes('/') && !/[\u4e00-\u9fa5]/.test(s)
      if (looksRef && !REF_RE.test(s)) codes.SOURCE_NOT_WHITELISTED += 1
    }
  }
  return codes
}

if (isMainModule(import.meta.url)) {
  try {
    const a = parseArgs(process.argv.slice(2), { carrier: true, tier: true, gate: true })
    const seats = seatsOf(a.root, a.carrier)
    const codes = scan(a.root, a.carrier)
    finish({
      codes,
      required: ['SLOT_UNREGISTERED', 'VALUE_NOT_IN_VOCAB', 'TRIGGER_UNKNOWN', 'SOURCE_NOT_WHITELISTED'],
      report: a.report,
      seatCount: seats.length,
      scope: a.tier === 'T1'
        ? `${jsonsRel(a.carrier)}/*/index.json`
        : `${jsonsRel(a.carrier)}/**`,
    })
  } catch (e) {
    fail(e)
  }
}
