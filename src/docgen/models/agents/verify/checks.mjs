// agent 领域校验体（自 verify-models.mjs 迁入）：富报告 + infra checks(ctx) 适配
import { readFileSync, existsSync } from 'node:fs'
import { join, dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { tierOfCapabilities, TIERS } from '../../../builders/agents/policy/definitions/tiers.mjs'
import { SEAT_POLICY } from '../../../builders/agents/policy/seat-policy.mjs'
import { ReviewerModel, AuditorModel, RespondentModel } from '../types/derived.mjs'
import { expand, shared as defaultShared, skillsRoot } from './expand.mjs'

const here = dirname(fileURLToPath(import.meta.url))
// 代码在 src/、模型数据在 data/docgen/（B2b-2）
const models = resolve(here, '../../../../../data/docgen/models/agents/jsons')
const load = (p) => JSON.parse(readFileSync(p, 'utf8'))

const MODEL_CLASSES = [ReviewerModel, AuditorModel, RespondentModel]

const PH = defaultShared.placeholders || {}
const PH_RE = /\{([a-zA-Z][\w-]*)\}/g

function collectOps(node) {
  if (!node || typeof node !== 'object') return []
  const ops = []
  if (node.op) ops.push(node.op)
  for (const v of Object.values(node)) {
    if (Array.isArray(v)) v.forEach((x) => ops.push(...collectOps(x)))
    else if (v && typeof v === 'object') ops.push(...collectOps(v))
  }
  return ops
}

function checkTemplate(tpl, ph = PH) {
  const found = [...String(tpl).matchAll(PH_RE)].map((m) => m[1])
  if (found.some((p) => !ph[p])) return 'PlaceholderUndeclared'
  if (String(tpl).startsWith('/')) return 'PathAbsolute'
  if (String(tpl).includes('..')) return 'PathEscape'
  return null
}

const ACTION_OPS = {
  verify: ['fieldNonEmpty', 'fieldEmpty', 'fieldEnumIn', 'allExist', 'eachCarries', 'whenEmpty', 'fieldTrue', 'lineExists', 'quoteInLine', 'setSubset', 'coversAll', 'fieldMissing', 'fieldNeq', 'eachHas'],
  recount: ['fieldsEq', 'countGte'],
  spotCheck: ['lineExists'],
  replay: ['fieldsEq', 'quoteInLine'],
  compare: ['fieldsEq', 'quoteInLine', 'setSubset'],
}

const TITLE_ASSERT = {
  可复算: ['quoteInLine', 'lineExists'],
  可理解: [],
  闭环: [],
  可判定: [],
  充分: ['countGte'],
  多源: ['distinctGte'],
  完整: ['fieldMissing', 'allExist', 'coversAll'],
}

function titleDrift(text, ops) {
  const bad = []
  for (const [word, allowed] of Object.entries(TITLE_ASSERT)) {
    if (!text.includes(word)) continue
    if (!allowed.length || !allowed.some((o) => ops.includes(o))) bad.push(word)
  }
  return bad
}

const pick = (r, id) => r.appliesWhen === '*' || (Array.isArray(r.appliesWhen) && r.appliesWhen.includes(id))
const policyOf = (id) => (Object.hasOwn(SEAT_POLICY, id) ? SEAT_POLICY[id] : SEAT_POLICY.__default__)
const baseName = (p) => String(p || '').split('/').pop()

/** 富报告：键集合与旧 verify() 一致（CLI / 测试按此取数） */
export function report(name, opts = {}) {
  const sh = opts.shared || defaultShared
  const PGx = sh.permissionGroups || {}
  const PHx = sh.placeholders || {}
  const exp = expand(opts.modelPath || join(models, name, 'index.json'), sh)
  // baseline:false = 草稿模型没有基线，跳过比对（比对对象退化为自身，恒等）
  const base = opts.baseline === false
    ? { must: exp.must, never: exp.never, predicates: exp.predicates, records: exp.records }
    : load(join(models, name, '_baseline.json'))
  const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b)
  const errs = []
  if (!eq(exp.must, base.must)) errs.push('must')
  if (!eq(exp.never, base.never)) errs.push('never')
  if (!eq(exp.predicates, base.predicates)) errs.push('predicates')
  for (const k of Object.keys(base.records)) {
    if (!exp.records[k]) errs.push('record-lost:' + k)
    else if (!eq(exp.records[k], base.records[k])) errs.push('record-diff:' + k)
  }

  const perm = exp.permissions || {}
  const pAction = perm.action || {}
  const actionConflict = (pAction.allow || []).filter((a) => (pAction.forbid || []).includes(a))
  const unknownAction = [...(pAction.allow || []), ...(pAction.forbid || [])].filter((a) => !sh.actions || !sh.actions[a])
  const permOrphan = (pAction.forbid || []).filter((a) => !PGx[a] && !sh.actions?.[a])
  const permUnobservable = (pAction.forbid || []).filter((a) => PGx[a] && !PGx[a].signal && !PGx[a].residual)

  const own = new Set(exp.seat.artifacts || [])
  const ownFail = []
  for (const id of perm.write?.allow || []) if (!own.has(id)) ownFail.push('write:' + id)
  const ids = [...(perm.write?.allow || []), ...(perm.command?.allow || []), ...(perm.write?.forbidForms || []), ...(perm.command?.forbidForms || [])]
  for (const id of ids) if (!exp.forms[id]) ownFail.push('form:' + id)

  const policy = policyOf(exp.seat.id)
  const tier = tierOfCapabilities(policy.capabilities)
  const modelTier = exp.seat?.tier
  const tierBad = modelTier === tier ? '' : `TIER_MISMATCH model=${modelTier} policy=${tier}`
  const b = exp.boundary || {}
  const boundaryBad =
    !['policy', 'literal', 'default'].includes(b.kind) ? `BOUNDARY_KIND_UNKNOWN ${b.kind}`
    : b.kind === 'literal' && (typeof b.text !== 'string' || b.text.trim() === '') ? 'BOUNDARY_TEXT_MISSING'
    : b.kind === 'literal' && b.text !== b.text.trim() ? 'BOUNDARY_TEXT_WHITESPACE'
    : b.kind === 'policy' && !(TIERS[tier] || []).includes('Write') ? 'BOUNDARY_POLICY_NONWRITER'
    : ''
  const pathUndefined = []
  const modelFiles = [...own].map((id) => {
    const p = exp.forms[id]?.path
    if (!p) { pathUndefined.push(id); return null }
    return baseName(p)
  }).filter(Boolean).sort()
  const policyFiles = [...(policy.artifacts || [])].sort()
  const policyDiff = JSON.stringify(modelFiles) !== JSON.stringify(policyFiles)

  const titleDrifts = []
  for (const [k, p] of Object.entries(exp.predicates)) {
    const ops = (p.slots || []).map((s) => s.op)
    for (const f of ['ok', 'bad']) {
      const bad = titleDrift(p[f] || '', ops)
      if (bad.length) titleDrifts.push(`${k}.${f}:${bad.join('/')}`)
    }
  }
  for (const [k, g] of Object.entries(sh.permissionGroups || {})) {
    const bad = titleDrift(g.label || '', collectOps(g.signal))
    if (bad.length) titleDrifts.push(`perm.${k}:${bad.join('/')}`)
  }
  for (const g of exp.globalRules || []) {
    const bad = titleDrift(g.text || '', collectOps(g.checks))
    if (bad.length) titleDrifts.push(`rule.${g.id}:${bad.join('/')}`)
  }
  for (const it of exp.checklist?.items || []) {
    const c = exp.checkCriteria?.[it.criterion]
    const ops = (c?.observable || []).map((o) => o.op)
    const bad = titleDrift(it.category, ops)
    if (bad.length) titleDrifts.push(`item${it.no}:${bad.join('/')}`)
  }

  const pathBad = []
  for (const [id, f] of Object.entries(exp.forms)) {
    if (!f.path) continue
    const err = checkTemplate(f.path, PHx)
    if (err) pathBad.push(`${id}:${err}`)
  }
  for (const [id, r] of Object.entries(exp.records)) {
    const s = r.source
    if (!s || typeof s !== 'object' || !s.kind) { pathBad.push(`${id}:SourceUnstructured`); continue }
    if (s.kind === 'path') {
      const err = checkTemplate(s.template, PHx)
      if (err) pathBad.push(`${id}:${err}`)
    } else if (s.kind === 'description' && !s.text) {
      pathBad.push(`${id}:SourceTextMissing`)
    }
  }

  const skillBad = []
  for (const [id, t] of Object.entries(exp.templates || {})) {
    if (t.skill && !existsSync(join(skillsRoot(), t.skill))) skillBad.push(id + ':' + t.skill)
  }

  const triggerBad = []
  for (const t of exp.seat.triggers || []) {
    const isElement = t.objects || t.perspective || t.action || t.timing || t.schedule
    for (const o of t.objects || []) if (!sh.objectKinds?.[o]) triggerBad.push(`${t.id}:${o}`)
    if (t.perspective && !sh.perspectives?.[t.perspective]) triggerBad.push(`${t.id}:${t.perspective}`)
    if (t.schedule && !sh.schedules?.[t.schedule]) triggerBad.push(`${t.id}:${t.schedule}`)
    if (!isElement && !t.text && !sh.triggerPhrases?.[t.id]) triggerBad.push(`${t.id}:unregistered`)
  }

  const actionBad = []
  for (const [k, c] of Object.entries(exp.checkCriteria || {})) {
    const req = ACTION_OPS[c.action] || []
    if (req.length && !(c.observable || []).some((o) => req.includes(o.op))) actionBad.push(k + ':' + c.action)
  }

  const outputTextHandwritten = (exp.outputFormat?.checks || []).filter((c) => 'text' in c).map((c) => c.id)

  const writeAllow = exp.permissions?.write?.allow || []
  const seatArts = exp.seat?.artifacts || []
  const writeScopeBad = JSON.stringify(writeAllow) === JSON.stringify(seatArts) ? '' : `WRITE_SCOPE_MISMATCH model=[${writeAllow.join(',')}] seat=[${seatArts.join(',')}]`
  const outputUnwritable = (exp.outputs?.items || []).filter((i) => !writeAllow.includes(i.artifact)).map((i) => i.artifact)
  // 有写落点就必须真有 Write 工具：否则「结论写回 X」是空头承诺，边界也无法由 policy 派生
  const writes = seatArts.length > 0 || writeAllow.length > 0 || Boolean(exp.defaultLanding) ||
    exp.duty?.action?.landingMode === 'file'
  const writeTierBad = writes && !(TIERS[tier] || []).includes('Write')
    ? `WRITE_TIER_MISMATCH tier=${tier} footprint=${[seatArts.length ? `art=${seatArts.length}` : '', writeAllow.length ? `write=${writeAllow.length}` : '', exp.defaultLanding ? 'landing' : '', exp.duty?.action?.landingMode === 'file' ? 'file' : ''].filter(Boolean).join('+')}`
    : ''

  const hitClasses = MODEL_CLASSES.filter((C) => C.matches(exp))
  const explicitType = exp.modelType || null
  const inferred = hitClasses.length === 1 ? hitClasses[0].typeName : null
  const conflict = hitClasses.length > 1 ? hitClasses.map((c) => c.typeName).join(',') : (inferred && explicitType && inferred !== explicitType ? `${explicitType},${inferred}` : '')
  const modelType = explicitType || inferred
  const typeErr = conflict ? 'TYPE_CONFLICT:' + conflict
    : explicitType && !MODEL_CLASSES.some((C) => C.typeName === explicitType) ? 'TYPE_UNKNOWN:' + explicitType
    : !explicitType && hitClasses.length === 0 ? 'TYPE_UNKNOWN'
    : ''

  // 「出问题卡」按产物/输出格式判，不看借用类型：sdet/speaker 借 ReviewerModel 不得因此获得豁免
  const issuesCard = seatArts.includes('artifact.issueCard') ||
    (exp.outputFormat?.requiredFields || []).some((f) => f.id === 'suggestion')
  const cardTargetRules = [...(sh.rules.must || []), ...(sh.rules.never || [])]
    .filter((r) => (r.targets || []).some((t) => String(t.object || '').startsWith('issue.card.')))
  const cardRuleLeak = issuesCard ? [] : cardTargetRules.filter((r) => pick(r, exp.seat.id)).map((r) => r.id)

  // 落点模式是 display 语义，但仍要 fail-closed：未知值 / file 缺 label 都会渲染出错误文案
  const lm = exp.duty?.action?.landingMode
  const landingBad = lm !== undefined && lm !== 'file' ? `LANDINGMODE_UNKNOWN:${lm}`
    : lm === 'file' && !exp.duty.action.landingLabel ? 'LANDING_LABEL_MISSING'
    : ''
  // 三段化（2026-11-13）：越界处置标题由渲染器硬编码，模型 title 必须与之一致，否则字段被静默忽略
  const escalationTitleBad = exp.escalation && exp.escalation.title !== '越界处置'
    ? `ESCALATION_TITLE_MISMATCH:${exp.escalation.title}`
    : ''

  return { name, tier, tierBad, boundaryBad, escalationTitleBad, modelType, typeErr, landingBad, writeTierBad, must: exp.must.length, never: exp.never.length, pred: Object.keys(exp.predicates).length, rec: Object.keys(exp.records).length, errs, ownFail, policyDiff, modelFiles, policyFiles, pathUndefined, actionConflict, unknownAction, permOrphan, permUnobservable, titleDrifts, pathBad, skillBad, triggerBad, actionBad, outputTextHandwritten, writeScopeBad, outputUnwritable, cardRuleLeak }
}

const INFO_FIELDS = new Set(['name', 'tier', 'must', 'never', 'pred', 'rec', 'modelType', 'modelFiles', 'policyFiles'])

export function anyError(r) {
  return r.errs.length || r.ownFail.length || r.policyDiff || r.pathUndefined.length ||
    r.actionConflict.length || r.unknownAction.length || r.permOrphan.length || r.permUnobservable.length ||
    r.titleDrifts.length || r.pathBad.length || r.skillBad.length || r.triggerBad.length || r.actionBad.length ||
    r.outputTextHandwritten.length || r.typeErr || r.writeScopeBad || r.outputUnwritable.length || r.cardRuleLeak.length ||
    r.tierBad || r.boundaryBad || r.escalationTitleBad || r.landingBad || r.writeTierBad
}

/** infra checks(ctx)：富报告 → Finding[]（baseline 由 infra 单独比，这里跳过 errs） */
export function checks(ctx) {
  const r = report(ctx.id, { modelPath: ctx.modelPath, shared: ctx.shared, baseline: false })
  const out = []
  for (const [k, v] of Object.entries(r)) {
    if (INFO_FIELDS.has(k) || k === 'errs') continue
    if (Array.isArray(v) ? v.length : Boolean(v)) {
      out.push({ code: 'ModelVerify', message: `${ctx.id}: ${k}=${Array.isArray(v) ? v.join(';') : String(v)}` })
    }
  }
  return out
}
