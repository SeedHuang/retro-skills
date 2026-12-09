// agent 校验门面：领域校验体已迁 `verify/checks.mjs`；本文件保留既有导出与单席 CLI。
import { fileURLToPath } from 'node:url'
import { report, anyError } from './verify/checks.ts'
import { expand, expandOwn, shared } from './verify/expand.ts'

export { expand, expandOwn, anyError }

// `report` 的选项类型不另写第二份：直接取校验体的参数类型（形态随 `report` 走）
type VerifyOptions = Parameters<typeof report>[1]

export function verify(name: string, opts: VerifyOptions = {}) {
  return report(name, opts)
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]
let failed = false
if (isMain) {
  const names = process.argv.slice(2).length
    ? process.argv.slice(2)
    : ['evidence-reader', 'reviewer-actuary', 'reviewer-ai', 'reviewer-audit', 'reviewer-product', 'reviewer-interaction', 'reviewer-ui', 'reviewer-frontend', 'reviewer-backend', 'reviewer-reader', 'reviewer-security', 'reviewer-qa', 'reviewer-ops', 'senior-sdet']

  for (const n of names) {
    const r = verify(n)
    const ok = r.errs.length === 0 ? 'EQUIVALENT' : 'FAIL ' + r.errs.join(';')
    const own = r.ownFail.length ? '  PERM_TARGET ' + r.ownFail.join(';') : ''
    const pol = r.policyDiff ? `  POLICY_DIFF model=[${r.modelFiles}] policy=[${r.policyFiles}]` : ''
    const undef = r.pathUndefined.length ? '  PATH_UNDEFINED ' + r.pathUndefined.join(';') : ''
    const act = r.actionConflict.length ? '  ACTION_CONFLICT ' + r.actionConflict.join(';') : ''
    const unk = r.unknownAction.length ? '  UNKNOWN_ACTION ' + r.unknownAction.join(';') : ''
    const por = r.permOrphan.length ? '  PERM_ORPHAN ' + r.permOrphan.join(';') : ''
    const pun = r.permUnobservable.length ? '  PERM_UNOBSERVABLE ' + r.permUnobservable.join(';') : ''
    const td = r.titleDrifts.length ? '  TITLE_DRIFT ' + r.titleDrifts.join(';') : ''
    const pb = r.pathBad.length ? '  PATH_INVALID ' + r.pathBad.join(';') : ''
    const sb = r.skillBad.length ? '  SKILL_MISSING ' + r.skillBad.join(';') : ''
    const tb = r.triggerBad.length ? '  TRIGGER_UNKNOWN ' + r.triggerBad.join(';') : ''
    const dm = r.dimensionBad.length ? '  VALUE_NOT_IN_VOCAB ' + r.dimensionBad.join(';') : ''
    const ab = r.actionBad.length ? '  ACTION_MISMATCH ' + r.actionBad.join(';') : ''
    const ot = r.outputTextHandwritten.length ? '  OUTPUT_TEXT_HANDWRITTEN ' + r.outputTextHandwritten.join(';') : ''
    const ty = r.typeErr ? '  ' + r.typeErr : ''
    const ws = r.writeScopeBad ? '  ' + r.writeScopeBad : ''
    const ou = r.outputUnwritable.length ? '  OUTPUT_UNWRITABLE ' + r.outputUnwritable.join(';') : ''
    const cl = r.cardRuleLeak.length ? '  ISSUE_RULE_ON_NON_ISSUER ' + r.cardRuleLeak.join(';') : ''
    const tj = r.tierBad ? '  ' + r.tierBad : ''
    const bj = r.boundaryBad ? '  ' + r.boundaryBad : ''
    const lb = r.landingBad ? '  ' + r.landingBad : ''
    const wt = r.writeTierBad ? '  ' + r.writeTierBad : ''
    console.log(`${r.name}  [${r.modelType}]  must=${r.must} never=${r.never} pred=${r.pred} rec=${r.rec}  ${ok}${own}${pol}${undef}${act}${unk}${por}${pun}${td}${pb}${sb}${tb}${dm}${ab}${ot}${ty}${ws}${ou}${cl}${tj}${bj}${lb}${wt}`)
    failed ||= Boolean(anyError(r))
  }
  if (failed) process.exitCode = 1
}

export { shared }
